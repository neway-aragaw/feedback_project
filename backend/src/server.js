const pino = require('pino');
const { loadConfig } = require('./config');
const { createApp } = require('./app');
const { createDynamoRepo } = require('./dynamoRepo');
const { createMemoryRepo } = require('./memoryRepo');

const config = loadConfig();
// JSON logs on stdout: collected by the cluster's log pipeline (e.g. Fluent Bit / CloudWatch / Loki).
const logger = pino({ level: config.logLevel, base: { app: 'feedback-backend', version: config.appVersion } });

async function main() {
  if (config.storage === 'memory') logger.warn('STORAGE=memory: feedback is kept in memory and lost on restart');
  const repo = config.storage === 'memory' ? createMemoryRepo() : createDynamoRepo({
    region: config.awsRegion,
    tableName: config.tableName,
    endpoint: config.dynamoEndpoint,
    logger,
  });

  if (config.storage !== 'memory' && config.autoCreateTable) {
    // Retry while DynamoDB Local is still starting.
    for (let attempt = 1; ; attempt += 1) {
      try {
        await repo.ensureTable();
        break;
      } catch (err) {
        if (attempt >= 10) throw err;
        logger.warn({ attempt, err: err.message }, 'database not reachable yet, retrying');
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }

  const app = createApp({ repo, logger, corsOrigins: config.corsOrigins, version: config.appVersion });
  const server = app.listen(config.port, () => logger.info({ port: config.port, table: config.tableName }, 'server listening'));

  // Graceful shutdown: Kubernetes sends SIGTERM before killing the pod during rollouts.
  const shutdown = (signal) => {
    logger.info({ signal }, 'shutting down');
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  logger.fatal({ err }, 'failed to start');
  process.exit(1);
});
