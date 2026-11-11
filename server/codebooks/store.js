'use strict';

// Codebook database reads shared with other modules (codings, exports).
const db = require('../db');
const { parseJson } = require('../utils/json');
const { notFound } = require('../utils/httpError');
const { codeFromRow } = require('./service');

async function codebookStudy(codebookId) {
  const [[row]] = await db.query('SELECT id, study_id AS studyId, name, description FROM codebooks WHERE id = ?', [codebookId]);
  if (!row) throw notFound('Codebook not found');
  return row;
}

async function versionWithStudy(versionId) {
  const [[row]] = await db.query(
    `SELECT v.id, v.codebook_id AS codebookId, v.version_number AS versionNumber, v.status, v.notes,
            v.created_at AS createdAt, v.published_at AS publishedAt, c.study_id AS studyId, c.name AS codebookName
       FROM codebook_versions v JOIN codebooks c ON c.id = v.codebook_id WHERE v.id = ?`,
    [versionId]
  );
  if (!row) throw notFound('Codebook version not found');
  return row;
}

async function versionsOf(codebookId) {
  const [rows] = await db.query(
    `SELECT v.id, v.version_number AS versionNumber, v.status, v.notes, v.created_at AS createdAt, v.published_at AS publishedAt,
            (SELECT COUNT(*) FROM codes c WHERE c.version_id = v.id) AS codeCount,
            (SELECT COUNT(*) FROM codings g WHERE g.codebook_version_id = v.id) AS codingCount
       FROM codebook_versions v WHERE v.codebook_id = ? ORDER BY v.version_number DESC`,
    [codebookId]
  );
  return rows;
}

async function loadCodes(versionId) {
  const [rows] = await db.query('SELECT * FROM codes WHERE version_id = ? ORDER BY sort_order, id', [versionId]);
  return rows.map((r) => codeFromRow(r, parseJson));
}

module.exports = { codebookStudy, versionWithStudy, versionsOf, loadCodes };
