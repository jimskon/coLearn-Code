import { get, put } from './client';

export const getMyCoding = (unitId, versionId) => get(`/codings/unit/${unitId}?versionId=${versionId}`);
export const saveMyCoding = (unitId, coding) => put(`/codings/unit/${unitId}`, coding);
