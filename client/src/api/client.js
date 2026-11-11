// One fetch wrapper for every API call: same-origin, cookies included, JSON
// in and out. Errors carry the server's message and any details list.

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details || null;
  }
}

export async function request(method, path, body, { form = false } = {}) {
  const options = { method, credentials: 'include', headers: {} };
  if (body !== undefined) {
    if (form) options.body = body; // FormData: the browser sets the content type
    else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }
  const res = await fetch(`/api${path}`, options);
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : await res.text();
  if (!res.ok) {
    throw new ApiError(res.status, (isJson && data?.error) || `Request failed (${res.status})`, isJson ? data?.details : null);
  }
  return data;
}

export const get = (path) => request('GET', path);
export const post = (path, body) => request('POST', path, body ?? {});
export const put = (path, body) => request('PUT', path, body ?? {});
export const patch = (path, body) => request('PATCH', path, body ?? {});
export const del = (path, body) => request('DELETE', path, body);
export const upload = (path, formData) => request('POST', path, formData, { form: true });
