'use strict';

// Dataset database reads shared with other modules (units, exports).
const db = require('../db');
const { parseJson } = require('../utils/json');
const { notFound } = require('../utils/httpError');

async function datasetWithStudy(id) {
  const [[row]] = await db.query(
    `SELECT id, study_id AS studyId, name, source_format AS sourceFormat, unit_kind AS unitKind, file_name AS fileName,
            record_count AS recordCount, unit_count AS unitCount, warnings, imported_at AS importedAt
       FROM datasets WHERE id = ?`,
    [id]
  );
  if (!row) throw notFound('Dataset not found');
  return { ...row, warnings: parseJson(row.warnings, []) };
}

module.exports = { datasetWithStudy };
