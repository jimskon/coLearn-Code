'use strict';

const { HttpError } = require('../utils/httpError');

function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// Errors thrown as HttpError carry their status and message to the client;
// anything else is logged and reported as a generic 500.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err?.type === 'entity.too.large' || err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File or request too large' });
  }
  if (err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'That already exists' });
  }
  console.error(`❌ ${req.method} ${req.originalUrl}:`, err);
  return res.status(500).json({ error: 'Server error' });
}

module.exports = { notFound, errorHandler };
