const { randomUUID } = require('node:crypto');
const { DynamoDBClient, DescribeTableCommand, CreateTableCommand, waitUntilTableExists } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');

const MAX_ITEMS = 500;

// Credentials come from the default AWS chain:
// in EKS that is the pod's IAM role (IRSA), so no access keys live in the app or the cluster.
function createDynamoRepo({ region, tableName, endpoint, logger }) {
  const client = new DynamoDBClient({ region, ...(endpoint ? { endpoint } : {}) });
  const doc = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });

  return {
    async ping() {
      await client.send(new DescribeTableCommand({ TableName: tableName }));
    },

    async create(data) {
      const item = { id: randomUUID(), ...data, createdAt: new Date().toISOString() };
      await doc.send(new PutCommand({ TableName: tableName, Item: item, ConditionExpression: 'attribute_not_exists(id)' }));
      return item;
    },

    async list() {
      const items = [];
      let ExclusiveStartKey;
      do {
        const page = await doc.send(new ScanCommand({ TableName: tableName, ExclusiveStartKey }));
        items.push(...(page.Items || []));
        ExclusiveStartKey = page.LastEvaluatedKey;
      } while (ExclusiveStartKey && items.length < MAX_ITEMS);
      return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, MAX_ITEMS);
    },

    // Local development only: create the table in DynamoDB Local if it is missing.
    async ensureTable() {
      try {
        await client.send(new DescribeTableCommand({ TableName: tableName }));
        return;
      } catch (err) {
        if (err.name !== 'ResourceNotFoundException') throw err;
      }
      logger.info({ tableName }, 'creating table');
      await client.send(
        new CreateTableCommand({
          TableName: tableName,
          BillingMode: 'PAY_PER_REQUEST',
          AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
          KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
        }),
      );
      await waitUntilTableExists({ client, maxWaitTime: 30 }, { TableName: tableName });
    },
  };
}

module.exports = { createDynamoRepo };
