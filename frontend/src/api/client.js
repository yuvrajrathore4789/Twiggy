let accessToken = null;
let refreshing = null;

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (data?.accessToken) accessToken = data.accessToken;
  return { res, data };
}

// Only one refresh at a time, even across tabs: a reused token ends the session
export function refresh() {
  const run = () => request('/auth/refresh', { method: 'POST' });
  refreshing ||= (navigator.locks ? navigator.locks.request('refresh', run) : run())
    .finally(() => (refreshing = null));
  return refreshing;
}

export async function api(path, options) {
  let { res, data } = await request(path, options);
  if (res.status === 401 && accessToken && !path.startsWith('/auth/login')) {
    if ((await refresh()).res.ok) ({ res, data } = await request(path, options));
  }
  if (!res.ok) throw new Error(data?.error || 'Request failed. Is the backend running?');
  return data;
}

export async function logout() {
  await request('/auth/logout', { method: 'POST' });
  accessToken = null;
}

// Reads a server-sent event stream. fetch is used so the token can go in a header.
export async function stream(path, { body, signal } = {}, onEvent) {
  const open = () =>
    fetch(`/api${path}`, {
      method: body ? 'POST' : 'GET',
      signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: body && JSON.stringify(body),
    });
  let res = await open();
  if (res.status === 401 && (await refresh()).res.ok) res = await open();
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Request failed');

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    const events = (buffer + value).split('\n\n');
    buffer = events.pop();
    for (const e of events) {
      const [name, data] = e.split('\n');
      onEvent(name.slice(7), JSON.parse(data.slice(6)));
    }
  }
}