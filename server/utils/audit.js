'use strict';

// Append-only record of who changed what. Failures are logged, never thrown:
// an audit write must not break the action it records.
const db = require('../db');

async function audit(req, action, entity = null, entityId = null, details = null) {
  try {
    await db.query(
      'INSERT INTO audit_log (user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)',
      [req?.user?.id ?? null, action, entity, entityId == null ? null : String(entityId), details ? JSON.stringify(details) : null]
    );
  } catch (err) {
    console.error('❌ audit:', err.message);
  }
}

module.exports = { audit };
