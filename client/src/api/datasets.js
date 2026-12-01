import { del, get, upload } from './client';

export const listFormats = () => get('/datasets/formats');
export const listDatasets = (studyId) => get(`/datasets/study/${studyId}`);
export const getDataset = (id) => get(`/datasets/${id}`);
export const deleteDataset = (id, deleteCodings = false) => del(`/datasets/${id}`, { deleteCodings });

export function importDataset(studyId, { file, name, unitKind, format, allowDuplicate, sentBackOnly }) {
  const form = new FormData();
  form.append('file', file);
  if (name) form.append('name', name);
  form.append('unitKind', unitKind);
  if (format) form.append('format', format);
  if (allowDuplicate) form.append('allowDuplicate', 'true');
  if (sentBackOnly) form.append('sentBackOnly', 'true');
  return upload(`/datasets/study/${studyId}`, form);
}
