import pino from 'pino'

// Structured JSON logger. Level comes from LOG_LEVEL; tests are silent so the
// request logger doesn't flood the test output. In production, ship these JSON
// lines to your log aggregator.
const level =
  process.env.NODE_ENV === 'test'
    ? 'silent'
    : process.env.LOG_LEVEL || 'info'

// Session cookies and API keys must never reach the logs: anyone who can read
// them could reuse a session.
export const REDACTED_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]'
]

export const logger = pino({
  level,
  redact: { paths: REDACTED_PATHS, censor: '[redacted]' }
})
