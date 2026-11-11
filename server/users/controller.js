'use strict';

const bcrypt = require('bcryptjs');
const db = require('../db');
const { audit } = require('../utils/audit');
const { badRequest, notFound, idParam } = require('../utils/httpError');
const { validateUserInput } = require('./service');

async function list(req, res) {
  const [rows] = await db.query(
    'SELECT id, name, email, role, active, created_at AS createdAt, last_login_at AS lastLoginAt FROM users ORDER BY name'
  );
  res.json({ users: rows.map((u) => ({ ...u, active: !!u.active })) });
}

async function directory(req, res) {
  const [rows] = await db.query('SELECT id, name, email FROM users WHERE active = 1 ORDER BY name');
  res.json({ users: rows });
}

async function create(req, res) {
  const { value, errors } = validateUserInput({ role: 'researcher', ...req.body }, { requirePassword: true });
  if (errors.length) throw badRequest(errors.join('. '));
  const hash = await bcrypt.hash(value.password, 12);
  const [result] = await db.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [value.name, value.email, hash, value.role]
  );
  await audit(req, 'user_created', 'user', result.insertId, { email: value.email, role: value.role });
  res.status(201).json({ user: { id: result.insertId, name: value.name, email: value.email, role: value.role, active: true } });
}

async function update(req, res) {
  const id = idParam(req.params.id);
  const { value, errors } = validateUserInput(req.body || {});
  if (errors.length) throw badRequest(errors.join('. '));
  if (id === req.user.id && (value.active === 0 || (value.role && value.role !== 'admin'))) {
    throw badRequest('You cannot deactivate yourself or remove your own admin role');
  }
  const sets = [];
  const params = [];
  for (const key of ['name', 'email', 'role', 'active']) {
    if (value[key] !== undefined) {
      sets.push(`${key} = ?`);
      params.push(value[key]);
    }
  }
  if (value.password) {
    sets.push('password_hash = ?');
    params.push(await bcrypt.hash(value.password, 12));
  }
  if (!sets.length) throw badRequest('Nothing to change');
  const [result] = await db.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  if (!result.affectedRows) throw notFound('User not found');
  await audit(req, 'user_updated', 'user', id, { fields: Object.keys(value).map((k) => (k === 'password' ? 'password' : k)) });
  res.json({ ok: true });
}

module.exports = { list, directory, create, update };
