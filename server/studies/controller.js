'use strict';

const db = require('../db');
const { audit } = require('../utils/audit');
const { badRequest, idParam, notFound } = require('../utils/httpError');
const { assertMember, assertLead } = require('../middleware/studyAccess');

const MEMBER_ROLES = ['lead', 'coder'];

function studyInput(body, { partial = false } = {}) {
  const value = {};
  if (!partial || body.name !== undefined) {
    value.name = String(body.name || '').trim();
    if (!value.name) throw badRequest('Study name is required');
  }
  if (body.description !== undefined) value.description = String(body.description || '').trim() || null;
  if (body.irbNumber !== undefined) value.irb_number = String(body.irbNumber || '').trim() || null;
  if (body.status !== undefined) {
    if (!['active', 'closed'].includes(body.status)) throw badRequest('Status must be active or closed');
    value.status = body.status;
  }
  return value;
}

async function list(req, res) {
  const all = req.user.role === 'admin';
  const [rows] = await db.query(
    `SELECT s.id, s.name, s.description, s.irb_number AS irbNumber, s.status, s.created_at AS createdAt,
            ${all ? "COALESCE(m.role, 'lead')" : 'm.role'} AS myRole,
            (SELECT COUNT(*) FROM study_members sm WHERE sm.study_id = s.id) AS members,
            (SELECT COUNT(*) FROM datasets d WHERE d.study_id = s.id) AS datasets
       FROM studies s
       ${all ? 'LEFT' : ''} JOIN study_members m ON m.study_id = s.id AND m.user_id = ?
      ORDER BY s.status, s.created_at DESC`,
    [req.user.id]
  );
  res.json({ studies: rows });
}

async function create(req, res) {
  const value = studyInput(req.body || {});
  const id = await db.withTransaction(async (conn) => {
    const [result] = await conn.query(
      'INSERT INTO studies (name, description, irb_number, created_by) VALUES (?, ?, ?, ?)',
      [value.name, value.description ?? null, value.irb_number ?? null, req.user.id]
    );
    await conn.query('INSERT INTO study_members (study_id, user_id, role) VALUES (?, ?, ?)', [result.insertId, req.user.id, 'lead']);
    return result.insertId;
  });
  await audit(req, 'study_created', 'study', id, { name: value.name });
  res.status(201).json({ study: { id, ...value, status: 'active', myRole: 'lead' } });
}

async function get(req, res) {
  const id = idParam(req.params.id);
  const { role } = await assertMember(req.user, id);
  const [[study]] = await db.query(
    'SELECT id, name, description, irb_number AS irbNumber, status, created_at AS createdAt FROM studies WHERE id = ?',
    [id]
  );
  const [codebooks] = await db.query(
    `SELECT c.id, c.name, c.description,
            (SELECT MAX(version_number) FROM codebook_versions v WHERE v.codebook_id = c.id AND v.status = 'published') AS publishedVersion
       FROM codebooks c WHERE c.study_id = ? ORDER BY c.created_at`,
    [id]
  );
  const [datasets] = await db.query(
    `SELECT d.id, d.name, d.unit_kind AS unitKind, d.unit_count AS unitCount, d.imported_at AS importedAt,
            (SELECT COUNT(DISTINCT cg.unit_id) FROM codings cg JOIN units u ON u.id = cg.unit_id
              JOIN coders cd ON cd.id = cg.coder_id
              WHERE u.dataset_id = d.id AND cd.user_id = ?) AS codedByMe
       FROM datasets d WHERE d.study_id = ? ORDER BY d.imported_at`,
    [req.user.id, id]
  );
  res.json({ study: { ...study, myRole: role }, codebooks, datasets });
}

async function update(req, res) {
  const id = idParam(req.params.id);
  await assertLead(req.user, id);
  const value = studyInput(req.body || {}, { partial: true });
  const keys = Object.keys(value);
  if (!keys.length) throw badRequest('Nothing to change');
  await db.query(`UPDATE studies SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...keys.map((k) => value[k]), id]);
  await audit(req, 'study_updated', 'study', id, { fields: keys });
  res.json({ ok: true });
}

async function listMembers(req, res) {
  const id = idParam(req.params.id);
  await assertMember(req.user, id);
  const [rows] = await db.query(
    `SELECT u.id, u.name, u.email, m.role, m.added_at AS addedAt
       FROM study_members m JOIN users u ON u.id = m.user_id
      WHERE m.study_id = ? ORDER BY m.role, u.name`,
    [id]
  );
  res.json({ members: rows });
}

// Adds a member or changes their role.
async function setMember(req, res) {
  const id = idParam(req.params.id);
  const userId = idParam(req.params.userId, 'user id');
  await assertLead(req.user, id);
  const role = String(req.body?.role || 'coder');
  if (!MEMBER_ROLES.includes(role)) throw badRequest('Role must be lead or coder');
  const [[user]] = await db.query('SELECT id FROM users WHERE id = ? AND active = 1', [userId]);
  if (!user) throw notFound('User not found');
  await db.query(
    'INSERT INTO study_members (study_id, user_id, role) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role)',
    [id, userId, role]
  );
  await audit(req, 'member_set', 'study', id, { userId, role });
  res.json({ ok: true });
}

async function removeMember(req, res) {
  const id = idParam(req.params.id);
  const userId = idParam(req.params.userId, 'user id');
  await assertLead(req.user, id);
  const [[{ leads }]] = await db.query(
    "SELECT COUNT(*) AS leads FROM study_members WHERE study_id = ? AND role = 'lead' AND user_id <> ?",
    [id, userId]
  );
  if (!Number(leads)) throw badRequest('A study needs at least one lead');
  await db.query('DELETE FROM study_members WHERE study_id = ? AND user_id = ?', [id, userId]);
  await audit(req, 'member_removed', 'study', id, { userId });
  res.json({ ok: true });
}

module.exports = { list, create, get, update, listMembers, setMember, removeMember };
