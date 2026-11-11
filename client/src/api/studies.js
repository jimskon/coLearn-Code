import { del, get, patch, post, put } from './client';

export const listStudies = () => get('/studies');
export const createStudy = (study) => post('/studies', study);
export const getStudy = (id) => get(`/studies/${id}`);
export const updateStudy = (id, changes) => patch(`/studies/${id}`, changes);
export const listMembers = (id) => get(`/studies/${id}/members`);
export const setMember = (id, userId, role) => put(`/studies/${id}/members/${userId}`, { role });
export const removeMember = (id, userId) => del(`/studies/${id}/members/${userId}`);
