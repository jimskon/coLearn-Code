'use strict';

function csvCell(value) {
  if (value == null) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows (objects) -> CSV text, columns in the given order (default: first row's keys). */
function toCsv(rows, columns = rows[0] ? Object.keys(rows[0]) : []) {
  return [columns.map(csvCell).join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
}

module.exports = { toCsv, csvCell };
