/**
 * Client HTTP de l'API Baraka : jetons JWT (accès court + rafraîchissement),
 * renouvellement automatique sur 401 et erreurs de validation normalisées.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api";
const ACCESS_KEY = "baraka.access";
const REFRESH_KEY = "baraka.refresh";

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  data: unknown;
  fields: FieldErrors;

  constructor(status: number, data: unknown) {
    const fields = flattenErrors(data);
    if (!fields.detail && fields.non_field_errors) fields.detail = fields.non_field_errors;
    super(fields.detail || Object.values(fields)[0] || `Erreur ${status}`);
    this.status = status;
    this.data = data;
    this.fields = fields;
  }
}

function flattenErrors(data: unknown): FieldErrors {
  const out: FieldErrors = {};
  if (!data || typeof data !== "object") return out;
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (Array.isArray(value)) out[key] = value.map(String).join(" ");
    else if (value && typeof value === "object") Object.assign(out, flattenErrors(value));
    else if (value != null) out[key] = String(value);
  }
  return out;
}

export const tokens = {
  get access() {
    return safeGet(ACCESS_KEY);
  },
  get refresh() {
    return safeGet(REFRESH_KEY);
  },
  set(access: string, refresh?: string) {
    safeSet(ACCESS_KEY, access);
    if (refresh) safeSet(REFRESH_KEY, refresh);
  },
  clear() {
    safeSet(ACCESS_KEY, null);
    safeSet(REFRESH_KEY, null);
  },
};

function safeGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible : la session reste en mémoire */
  }
}

type Query = Record<string, string | number | boolean | undefined | null | string[]>;

export function buildQuery(query?: Query) {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

let refreshing: Promise<boolean> | null = null;

async function refreshAccess(): Promise<boolean> {
  const refresh = tokens.refresh;
  if (!refresh) return false;
  refreshing ??= fetch(`${BASE}/auth/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  })
    .then(async (res) => {
      if (!res.ok) return false;
      const data = await res.json();
      tokens.set(data.access, data.refresh);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Query;
  auth?: boolean;
}

export async function request<T>(path: string, { method = "GET", body, query, auth = true }: Options = {}, retry = true): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  const access = tokens.access;
  if (auth && access) headers.Authorization = `Bearer ${access}`;
  const lang = document.documentElement.lang;
  if (lang) headers["Accept-Language"] = lang;

  const res = await fetch(`${BASE}${path}${buildQuery(query)}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });

  if (res.status === 401 && auth && retry && tokens.refresh) {
    if (await refreshAccess()) return request<T>(path, { method, body, query, auth }, false);
    tokens.clear();
    window.dispatchEvent(new Event("baraka:logout"));
  }
  if (res.status === 204) return undefined as T;
  const data = res.headers.get("content-type")?.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>(path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: body ?? {} }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body }),
};
