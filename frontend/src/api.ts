const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api";
const TOKEN_KEY = "ashanik_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

interface Opts { method?: string; json?: unknown; form?: FormData }
export interface Full<T> { data: T; meta?: import("./types").Meta; unread?: number }

export async function apiFull<T>(path: string, { method = "GET", json, form }: Opts = {}): Promise<Full<T>> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (form) body = form;
  else if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  const res = await fetch(BASE + path, { method, headers, body });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error ?? "حدث خطأ غير متوقع");
  return payload as Full<T>;
}
export const api = async <T,>(path: string, o: Opts = {}): Promise<T> => (await apiFull<T>(path, o)).data;

export const imgUrl = (name?: string | null) => (name ? `/uploads/${name}` : null);
export const waLink = (phone?: string | null, text = "") =>
  phone ? `https://wa.me/${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null;

/** يبني FormData من كائن بسيط (يتجاهل null/undefined). */
export function toForm(obj: Record<string, unknown>, files: Record<string, File[]> = {}) {
  const f = new FormData();
  Object.entries(obj).forEach(([k, v]) => { if (v !== null && v !== undefined) f.append(k, String(v)); });
  Object.entries(files).forEach(([k, list]) => list.forEach((file) => f.append(k, file)));
  return f;
}
