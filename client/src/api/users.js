import { get, patch, post } from './client';

export const listUsers = () => get('/users');
export const directory = () => get('/users/directory');
export const createUser = (user) => post('/users', user);
export const updateUser = (id, changes) => patch(`/users/${id}`, changes);
