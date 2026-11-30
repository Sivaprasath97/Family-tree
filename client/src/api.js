const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function request(method, url, body, attempt = 0) {
  let res;
  try {
    res = await fetch(`/api${url}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    res = null; // network error
  }
  // Reads are safe to repeat: retry once if the server is briefly unavailable
  // (e.g. the dev server restarting). Writes are never retried automatically.
  const unavailable = !res || res.status >= 500;
  if (unavailable && method === 'GET' && attempt < 2) {
    await sleep(800 * (attempt + 1));
    return request(method, url, body, attempt + 1);
  }
  if (!res) throw new Error('Cannot reach the server');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

export const api = {
  listTrees: () => request('GET', '/trees'),
  getTree: (id) => request('GET', `/trees/${id}`),
  createTree: (data) => request('POST', '/trees', data),
  updateTree: (id, data) => request('PUT', `/trees/${id}`, data),
  deleteTree: (id) => request('DELETE', `/trees/${id}`),

  addPerson: (data) => request('POST', '/people', data),
  updatePerson: (id, data) => request('PUT', `/people/${id}`, data),
  deletePerson: (id) => request('DELETE', `/people/${id}`),
};
