// All settings come from environment variables (12-factor app).
function list(value) {
  return (value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 5000,
    logLevel: env.LOG_LEVEL || 'info',
    awsRegion: env.AWS_REGION || 'us-east-1',
    // 'dynamodb' (default) or 'memory' (no database needed: quick local demo, data lost on restart).
    storage: env.STORAGE === 'memory' ? 'memory' : 'dynamodb',
    tableName: env.DYNAMO_TABLE || 'feedback',
    // Only set for local development (DynamoDB Local); in AWS the real endpoint is used.
    dynamoEndpoint: env.DYNAMO_ENDPOINT || undefined,
    autoCreateTable: env.AUTO_CREATE_TABLE === 'true',
    // The UI calls the API on the same origin through Nginx/Ingress, so CORS is off by default.
    corsOrigins: list(env.CORS_ORIGINS),
    appVersion: env.APP_VERSION || 'dev',
  };
}

module.exports = { loadConfig };
