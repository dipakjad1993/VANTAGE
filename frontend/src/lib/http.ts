export const API_BASE = '/api/v1';

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('/api/')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

export async function getJson<T = any>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    headers: { Accept: 'application/json' },
    ...init,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      detail = body?.detail || body?.reason || detail;
    } catch {
      /* ignore non-json */
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export async function postJson<T = any>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...init,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as any)?.detail || (json as any)?.reason || `Request failed (${res.status})`);
  return json as T;
}

export async function patchJson<T = any>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as any)?.detail || (json as any)?.reason || `Request failed (${res.status})`);
  return json as T;
}

export async function deleteJson<T = any>(path: string): Promise<T> {
  const res = await fetch(apiUrl(path), { method: 'DELETE', headers: { Accept: 'application/json' } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as any)?.detail || (json as any)?.reason || `Request failed (${res.status})`);
  return json as T;
}

export async function safeGet<T = any>(path: string): Promise<T | null> {
  try {
    return await getJson<T>(path);
  } catch {
    return null;
  }
}

export function formatNumber(v: unknown, digits = 0): string {
  if (v === null || v === undefined || v === '') return '\u2014';
  if (typeof v === 'number') {
    return v % 1 === 0 ? v.toLocaleString() : v.toFixed(digits || 2);
  }
  return String(v);
}

export function formatValue(v: unknown): string {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (v === null || v === undefined || v === '') return '\u2014';
  if (typeof v === 'number') return formatNumber(v);
  return String(v);
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
