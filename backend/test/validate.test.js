const { validateFeedback } = require('../src/validate');
const { loadConfig } = require('../src/config');

describe('validateFeedback', () => {
  const ok = { name: ' Abebe ', email: 'A@B.COM', category: 'Bug', rating: '5', message: ' hi ' };

  test('trims text, lowercases email and accepts a numeric string rating', () => {
    expect(validateFeedback(ok).value).toEqual({ name: 'Abebe', email: 'a@b.com', category: 'Bug', rating: 5, message: 'hi' });
  });

  test.each([
    ['name too long', { name: 'x'.repeat(81) }, 'name'],
    ['message too long', { message: 'x'.repeat(301) }, 'message'],
    ['rating not whole', { rating: 3.5 }, 'rating'],
    ['rating zero', { rating: 0 }, 'rating'],
    ['bad email', { email: 'a@b' }, 'email'],
  ])('rejects %s', (_label, patch, field) => {
    expect(validateFeedback({ ...ok, ...patch }).errors).toHaveProperty(field);
  });

  test('handles a missing body', () => {
    expect(Object.keys(validateFeedback(undefined).errors)).toHaveLength(5);
  });
});

describe('loadConfig', () => {
  test('reads values and defaults from the environment', () => {
    const c = loadConfig({ PORT: '8080', DYNAMO_TABLE: 't', CORS_ORIGINS: 'https://a.com, https://b.com', AUTO_CREATE_TABLE: 'true' });
    expect(c).toMatchObject({ port: 8080, tableName: 't', corsOrigins: ['https://a.com', 'https://b.com'], autoCreateTable: true });
    expect(loadConfig({ STORAGE: 'memory' }).storage).toBe('memory');
    expect(loadConfig({})).toMatchObject({ storage: 'dynamodb', port: 5000, awsRegion: 'us-east-1', corsOrigins: [], autoCreateTable: false });
  });
});
