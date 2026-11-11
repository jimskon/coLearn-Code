'use strict';

// Session -> req.user. The user row is reloaded on every request so that a
// deactivated account or a role change takes effect immediately.
const db = require('../db');
const { HttpError } = require('../utils/httpError');

async function loadUser(req, res, next) {
  const id = req.session?.userId;
  if (!id) return next();
  try {
    const [[user]] = await db.query('SELECT id, name, email, role, active FROM users WHERE id = ?', [id]);
    if (user && user.active) req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    else req.session.userId = null;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) return next(new HttpError(401, 'Please sign in'));
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return next(new HttpError(401, 'Please sign in'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Admins only'));
  return next();
}

module.exports = { loadUser, requireAuth, requireAdmin };
