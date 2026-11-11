'use strict';

// Registry of import formats. To support a new data source, add an importer
// module with { FORMAT, UNIT_KINDS, label, parse(text, { unitKind }) } and list it here.
const IMPORTERS = [require('./colearnResponseHistory')];

const byFormat = new Map(IMPORTERS.map((imp) => [imp.FORMAT, imp]));

function getImporter(format) {
  return byFormat.get(format) || null;
}

function listImporters() {
  return IMPORTERS.map((imp) => ({ format: imp.FORMAT, label: imp.label, unitKinds: imp.UNIT_KINDS }));
}

module.exports = { getImporter, listImporters };
