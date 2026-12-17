const client = require('prom-client');

// One registry per app instance keeps tests isolated.
function createMetrics({ version = 'dev' } = {}) {
  const register = new client.Registry();
  register.setDefaultLabels({ app: 'feedback-backend', version });
  client.collectDefaultMetrics({ register });

  const httpRequests = new client.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status'],
    registers: [register],
  });

  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register],
  });

  const feedbackSubmitted = new client.Counter({
    name: 'feedback_submitted_total',
    help: 'Feedback items saved, by category and rating',
    labelNames: ['category', 'rating'],
    registers: [register],
  });

  const dbErrors = new client.Counter({
    name: 'feedback_db_errors_total',
    help: 'Database operations that failed',
    labelNames: ['operation'],
    registers: [register],
  });

  // Records count + latency for every request, labelled by route template (not raw URL) to keep cardinality low.
  function middleware(req, res, next) {
    const end = httpDuration.startTimer();
    res.on('finish', () => {
      const route = req.route && req.route.path ? req.route.path : 'unmatched';
      const labels = { method: req.method, route, status: String(res.statusCode) };
      httpRequests.inc(labels);
      end(labels);
    });
    next();
  }

  return { register, middleware, feedbackSubmitted, dbErrors };
}

module.exports = { createMetrics };
