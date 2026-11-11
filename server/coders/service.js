'use strict';

// Coders: a person (one row per study member who codes) or an AI.
const db = require('../db');

/** The human coder row for this user in this study, created on first use. */
async function humanCoderFor(studyId, user) {
  const [[existing]] = await db.query('SELECT id FROM coders WHERE study_id = ? AND user_id = ?', [studyId, user.id]);
  if (existing) return existing.id;
  const [result] = await db.query(
    "INSERT INTO coders (study_id, kind, user_id, label) VALUES (?, 'human', ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
    [studyId, user.id, user.name]
  );
  return result.insertId;
}

module.exports = { humanCoderFor };
