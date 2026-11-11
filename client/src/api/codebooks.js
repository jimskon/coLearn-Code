import { del, get, post, put } from './client';

export const listCodebooks = (studyId) => get(`/codebooks/study/${studyId}`);
export const createCodebook = (studyId, codebook) => post(`/codebooks/study/${studyId}`, codebook);
export const getCodebook = (id) => get(`/codebooks/${id}`);
export const newDraft = (id) => post(`/codebooks/${id}/versions`);
export const getVersion = (versionId) => get(`/codebooks/versions/${versionId}`);
export const saveCodes = (versionId, codes, notes) => put(`/codebooks/versions/${versionId}/codes`, { codes, notes });
export const publishVersion = (versionId) => post(`/codebooks/versions/${versionId}/publish`);
export const deleteDraft = (versionId) => del(`/codebooks/versions/${versionId}`);
