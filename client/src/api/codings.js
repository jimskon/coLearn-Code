import { get, post, put } from './client';

export const getMyCoding = (unitId, versionId) => get(`/codings/unit/${unitId}?versionId=${versionId}`);
export const saveMyCoding = (unitId, coding) => put(`/codings/unit/${unitId}`, coding);
export const getAiStatus = () => get('/codings/ai');
export const suggestCoding = (unitId, versionId) => post(`/codings/unit/${unitId}/suggest`, { versionId });
