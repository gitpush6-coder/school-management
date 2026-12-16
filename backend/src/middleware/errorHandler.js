import env from '../config/env.js';

export default function errorHandler(err, req, res, next) {
  const isJsonSyntaxError = err?.type === 'entity.parse.failed';
  const statusCode = isJsonSyntaxError ? 400 : err?.statusCode || 500;

  const message = isJsonSyntaxError
    ? 'Invalid JSON payload'
    : statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err?.message || 'Internal server error';

  if (env.nodeEnv !== 'production') {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    status: 'error',
    message,
  });
}
