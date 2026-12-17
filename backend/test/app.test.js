const request = require('supertest');
const pino = require('pino');
const { createApp } = require('../src/app');
const { createMemoryRepo } = require('../src/memoryRepo');

const logger = pino({ level: 'silent' });
const valid = { name: 'Abebe', email: 'Abebe@Example.com', category: 'Suggestion', rating: 4, message: 'Great app!' };

function build(opts = {}) {
  return createApp({ repo: createMemoryRepo(opts), logger, version: 'test' });
}

describe('health endpoints', () => {
  test('GET /healthz returns ok with the version', async () => {
    const res = await request(build()).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', version: 'test' });
  });

  test('GET /readyz returns 200 when the database answers', async () => {
    const res = await request(build()).get('/readyz');
    expect(res.status).toBe(200);
  });

  test('GET /readyz returns 503 when the database is down', async () => {
    const res = await request(build({ failPing: true })).get('/readyz');
    expect(res.status).toBe(503);
  });
});

describe('POST /api/feedback', () => {
  test('saves valid feedback and returns its id', async () => {
    const res = await request(build()).post('/api/feedback').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.id).toMatch(/[0-9a-f-]{36}/);
  });

  test('rejects invalid feedback with a message per field', async () => {
    const res = await request(build()).post('/api/feedback').send({ name: '', email: 'nope', category: 'Other', rating: 9, message: '' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(['category', 'email', 'message', 'name', 'rating']);
  });

  test('rejects malformed JSON', async () => {
    const res = await request(build()).post('/api/feedback').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/feedback', () => {
  test('lists feedback newest first without emails', async () => {
    const app = build();
    await request(app).post('/api/feedback').send(valid);
    await request(app).post('/api/feedback').send({ ...valid, name: 'Hana', category: 'Bug', rating: 2 });
    const res = await request(app).get('/api/feedback');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).not.toHaveProperty('email');
    expect(res.body.map((f) => f.name).sort()).toEqual(['Abebe', 'Hana']);
  });

  test('stats summarise count, average rating and categories', async () => {
    const app = build();
    await request(app).post('/api/feedback').send(valid);
    await request(app).post('/api/feedback').send({ ...valid, category: 'Bug', rating: 2 });
    const res = await request(app).get('/api/feedback/stats');
    expect(res.body).toEqual({ total: 2, averageRating: 3, byCategory: { Suggestion: 1, Bug: 1 } });
  });
});

describe('observability', () => {
  test('GET /metrics exposes request and business metrics', async () => {
    const app = build();
    await request(app).post('/api/feedback').send(valid);
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('feedback_submitted_total{category="Suggestion",rating="4"');
    expect(res.text).toContain('http_requests_total{method="POST",route="/api/feedback",status="201"');
  });

  test('unknown routes return 404 JSON', async () => {
    const res = await request(build()).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  test('database errors return 500 without leaking details', async () => {
    const repo = createMemoryRepo();
    repo.list = async () => {
      throw new Error('secret connection string');
    };
    const res = await request(createApp({ repo, logger })).get('/api/feedback');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
