'use strict';

const bcrypt = require('bcryptjs');
const db = require('../db');
const { audit } = require('../utils/audit');
const { HttpError, badRequest } = require('../utils/httpError');
const { validatePassword } = require('../users/service');

async function login(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) throw badRequest('Email and password are required');

  const [[user]] = await db.query('SELECT id, name, email, role, active, password_hash FROM users WHERE email = ?', [email]);
  const ok = user && user.active && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Wrong email or password');

  await new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
  req.session.userId = user.id;
  await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  req.user = user;
  await audit(req, 'login', 'user', user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}

async function logout(req, res) {
  if (!req.session) return res.json({ ok: true });
  await new Promise((resolve) => req.session.destroy(() => resolve()));
  res.clearCookie('colearn_code.sid');
  return res.json({ ok: true });
}

async function me(req, res) {
  res.json({ user: req.user || null });
}

async function changePassword(req, res) {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  const problem = validatePassword(next);
  if (problem) throw badRequest(problem);
  const [[row]] = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!row || !(await bcrypt.compare(current, row.password_hash))) throw badRequest('Current password is wrong');
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(next, 12), req.user.id]);
  await audit(req, 'password_changed', 'user', req.user.id);
  res.json({ ok: true });
}

module.exports = { login, logout, me, changePassword };
