import "server-only";
// Klien kecil PostgREST (Supabase) tanpa dependensi tambahan. Hanya dipakai di server.
// Env: SUPABASE_URL (https://<ref>.supabase.co) dan SUPABASE_SECRET_KEY (secret / service_role key).

export const supaReady = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

export class SupaError extends Error {}

async function call<T>(method: string, path: string, body?: unknown, prefer?: string): Promise<T> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new SupaError("Database produksi belum disambungkan (SUPABASE_URL / SUPABASE_SECRET_KEY).");
  // Kunci publishable/anon tidak bisa membaca tabel (RLS aktif, tanpa policy) -> hasil selalu kosong tanpa error.
  if (/^sb_publishable_/.test(key)) throw new SupaError("SUPABASE_SECRET_KEY berisi kunci publishable. Ganti dengan Secret key (sb_secret_...) di Vercel.");
  const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new SupaError(`Database: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const txt = await res.text();
  return (txt ? JSON.parse(txt) : null) as T;
}

/** select: path berisi tabel + query PostgREST, mis. "mesin?proses=eq.press&order=kode". */
export const sel = <T>(path: string) => call<T[]>("GET", path);
export const ins = <T>(table: string, rows: unknown, extra = "") => call<T[]>("POST", `${table}${extra}`, rows, "return=representation");
export const ups = <T>(table: string, rows: unknown, onConflict: string) =>
  call<T[]>("POST", `${table}?on_conflict=${onConflict}`, rows, "resolution=merge-duplicates,return=representation");
export const upd = <T>(pathWithFilter: string, patch: unknown) => call<T[]>("PATCH", pathWithFilter, patch, "return=representation");

export async function audit(oleh: string, tabel: string, ref: string, aksi: string, lama: unknown, baru: unknown) {
  await ins("audit_log", [{ oleh, tabel, ref, aksi, lama: lama ?? null, baru: baru ?? null }]);
}
export const del = (pathWithFilter: string) => call<null>("DELETE", pathWithFilter);
