import { get } from './client';

export function listUnits(datasetId, { versionId, status = 'all', activity = '', offset = 0, limit = 100 } = {}) {
  const q = new URLSearchParams({ versionId: String(versionId || 0), status, offset: String(offset), limit: String(limit) });
  if (activity) q.set('activity', activity);
  return get(`/units/dataset/${datasetId}?${q}`);
}

export const getUnit = (id, versionId) => get(`/units/${id}?versionId=${versionId || 0}`);
