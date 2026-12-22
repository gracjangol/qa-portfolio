const BASE = process.env.REACT_APP_API_URL || '/api';
const TOKEN_KEY = 'rd_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  return res;
}

export async function api(path, opts) {
  const res = await request(path, opts);
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && getToken()) {
      setToken(null);
      window.dispatchEvent(new Event('rd-logout'));
    }
    throw new ApiError(res.status, data.error || 'Błąd', data.details);
  }
  return data;
}

/** Pobiera plik (CSV, PDF, załącznik) z nagłówkiem Authorization i zapisuje go w przeglądarce. */
export async function download(path, filename) {
  const res = await request(path);
  if (!res.ok) throw new ApiError(res.status, 'Nie udało się pobrać pliku');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== '' && v !== undefined && v !== null && p.append(k, v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Zamienia błąd API na tekst do wyświetlenia (z listą pól, gdy są). */
export function errorText(err) {
  if (!(err instanceof ApiError)) return 'Błąd połączenia z serwerem';
  if (Array.isArray(err.details)) {
    const parts = err.details.map((d) => (typeof d === 'string' ? d : `${d.field}: ${d.message}`));
    return `${err.message}: ${parts.join(', ')}`;
  }
  return err.message;
}
