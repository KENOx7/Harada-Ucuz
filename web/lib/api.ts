// Brauzerdə sorğular eyni ünvana gedir (next.config.mjs backend-ə yönləndirir); serverdə tam ünvan lazımdır.
const ORIGIN = typeof window === "undefined" ? (process.env.API_ORIGIN ?? "https://harada-ucuz-api.vercel.app") : "";

export async function api(path: string, { method = "GET", body, token }: { method?: string; body?: any; token?: string | null } = {}) {
  const res = await fetch(`${ORIGIN}${path}`, {
    method,
    headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error?.message ?? "Xəta"), { status: res.status });
  return data;
}
