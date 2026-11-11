import { get, post } from './client';

export const me = () => get('/auth/me');
export const login = (email, password) => post('/auth/login', { email, password });
export const logout = () => post('/auth/logout');
export const changePassword = (currentPassword, newPassword) => post('/auth/password', { currentPassword, newPassword });
