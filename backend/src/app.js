const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pinoHttp = require('pino-http');
const { validateFeedback } = require('./validate');
const { createMetrics } = require('./metrics');

const QUIET_PATHS = new Set(['/healthz', '/readyz', '/metrics']);

// What the public list shows: never the submitter's email.
function publicView(item) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    rating: item.rating,
    message: item.message,
    createdAt: item.createdAt,
  };
}

function createApp({ repo, logger, corsOrigins = [], version = 'dev' }) {
  const app = express();
  const metrics = createMetrics({ version });

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  if (corsOrigins.length) app.use(cors({ origin: corsOrigins }));
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => QUIET_PATHS.has(req.url) } }));
  app.use(metrics.middleware);

  // Liveness: the process is up. Kubernetes restarts the pod if this fails.
  app.get('/healthz', (req, res) => res.json({ status: 'ok', version }));

  // Readiness: the database answers. Kubernetes stops sending traffic while this fails.
  app.get('/readyz', async (req, res) => {
    try {
      await repo.ping();
      res.json({ status: 'ready' });
    } catch (err) {
      req.log.warn({ err }, 'readiness check failed');
      res.status(503).json({ status: 'not ready' });
    }
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', metrics.register.contentType);
    res.end(await metrics.register.metrics());
  });

  app.post('/api/feedback', async (req, res, next) => {
    const { value, errors } = validateFeedback(req.body);
    if (errors) return res.status(400).json({ success: false, errors });
    try {
      const item = await repo.create(value);
      metrics.feedbackSubmitted.inc({ category: item.category, rating: String(item.rating) });
      req.log.info({ feedbackId: item.id, category: item.category }, 'feedback saved');
      return res.status(201).json({ success: true, id: item.id });
    } catch (err) {
      metrics.dbErrors.inc({ operation: 'create' });
      return next(err);
    }
  });

  app.get('/api/feedback', async (req, res, next) => {
    try {
      const items = await repo.list();
      res.json(items.map(publicView));
    } catch (err) {
      metrics.dbErrors.inc({ operation: 'list' });
      next(err);
    }
  });

  app.get('/api/feedback/stats', async (req, res, next) => {
    try {
      const items = await repo.list();
      const byCategory = {};
      for (const it of items) byCategory[it.category] = (byCategory[it.category] || 0) + 1;
      const avg = items.length ? items.reduce((s, it) => s + Number(it.rating || 0), 0) / items.length : 0;
      res.json({ total: items.length, averageRating: Math.round(avg * 10) / 10, byCategory });
    } catch (err) {
      metrics.dbErrors.inc({ operation: 'stats' });
      next(err);
    }
  });

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
    req.log.error({ err }, 'request failed');
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp, publicView };
