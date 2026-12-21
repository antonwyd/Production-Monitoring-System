import "server-only";
import { audit, ins, sel, upd, ups } from "../db/supa";
import { daysOfMonth, ringkas, type Hasil, type Mesin, type PlanCell } from "./logic";
import type { ParsedPlan } from "./planXlsx";

const P = "press";
type Proses = { kode: string; nama: string; jam_normal: number };
export type Upload = { id: number; bulan: string; revisi: number; alasan: string | null; nama_file: string | null; diunggah_oleh: string; diunggah_pada: string };

export async function prosesPress(): Promise<Proses> {
  const [p] = await sel<Proses>(`proses?kode=eq.${P}&select=kode,nama,jam_normal`);
  return p ?? { kode: P, nama: "Press", jam_normal: 8 };
}

export const daftarMesin = () => sel<Mesin>(`mesin?proses=eq.${P}&order=kode&select=id,kode,jenis,type_utama,std_pcs_jam,berat_pcs_gram,aktif,operator`);

export const daftarUpload = (bulan: string) =>
  sel<Upload>(`plan_upload?proses=eq.${P}&bulan=eq.${bulan}&order=revisi.asc&select=id,bulan,revisi,alasan,nama_file,diunggah_oleh,diunggah_pada`);

async function planCells(uploadId: number): Promise<PlanCell[]> {
  // PostgREST membatasi 1000 baris per permintaan; 20 MC x 31 hari = 620, aman. Tetap dipaging untuk proses lain.
  const out: PlanCell[] = [];
  for (let off = 0; ; off += 1000) {
    const part = await sel<PlanCell>(`plan_harian?upload_id=eq.${uploadId}&select=mesin_id,tanggal,qty,type&order=mesin_id,tanggal&limit=1000&offset=${off}`);
    out.push(...part);
    if (part.length < 1000) return out;
  }
}

export async function hasilBulan(bulan: string): Promise<Hasil[]> {
  const days = daysOfMonth(bulan);
  return sel<Hasil>(
    `hasil_harian?proses=eq.${P}&tanggal=gte.${days[0]}&tanggal=lte.${days.at(-1)}&select=mesin_id,tanggal,type,pcs_ok,material_kg,jam_jalan,jam_ot,operator,mc_status,penyebab,kategori_4m,catatan,diinput_oleh&limit=5000`,
  );
}

export async function dashboard(bulan: string, asOf: string) {
  const [proses, mesin, uploads, hasil] = await Promise.all([prosesPress(), daftarMesin(), daftarUpload(bulan), hasilBulan(bulan)]);
  const original = uploads[0];
  const exec = uploads.at(-1);
  const [o, e] = await Promise.all([original ? planCells(original.id) : [], exec && exec !== original ? planCells(exec.id) : null]);
  const rows = ringkas(bulan, asOf, Number(proses.jam_normal) || 8, mesin, e ?? o, o, hasil);
  return { proses, uploads, rows, hasil };
}

export type PlanBaris = { mesin_id: number; type: string | null; harian: Record<string, number> };

/** Simpan plan sebagai revisi baru (0 = Original Plan). Rencana lama tidak diubah. */
async function simpanRevisi(bulan: string, rows: PlanBaris[], oleh: string, alasan: string, sumber: string) {
  const lama = await daftarUpload(bulan);
  const revisi = lama.length ? lama.at(-1)!.revisi + 1 : 0;
  if (revisi > 0 && !alasan.trim()) throw new Error("Revisi plan wajib diisi alasannya.");
  const [u] = await ins<Upload>("plan_upload", [{ proses: P, bulan, revisi, alasan: alasan.trim() || null, nama_file: sumber, diunggah_oleh: oleh }]);
  const cells = rows.flatMap((r) =>
    Object.entries(r.harian)
      .filter(([tanggal, qty]) => tanggal.startsWith(bulan) && qty > 0)
      .map(([tanggal, qty]) => ({ upload_id: u.id, mesin_id: r.mesin_id, type: r.type || null, tanggal, qty: Math.round(qty) })),
  );
  for (let i = 0; i < cells.length; i += 500) await ins("plan_harian", cells.slice(i, i + 500));
  await audit(oleh, "plan_upload", String(u.id), revisi ? "revisi plan" : "plan original", null, { bulan, revisi, alasan, mc: rows.length, sumber });
  return { revisi, id: u.id };
}

/** Plan dari file Excel PPIC. */
export async function simpanPlan(p: ParsedPlan, oleh: string, alasan: string, namaFile: string) {
  const mesin = await daftarMesin();
  const byKode = new Map(mesin.map((m) => [m.kode, m]));
  const tidakAda = p.rows.filter((r) => !byKode.has(r.mc)).map((r) => r.mc);
  if (tidakAda.length) throw new Error(`MC belum ada di master: ${tidakAda.join(", ")}. Tambahkan dulu di Master MC.`);
  return simpanRevisi(p.bulan, p.rows.map((r) => ({ mesin_id: byKode.get(r.mc)!.id, type: r.type, harian: r.harian })), oleh, alasan, namaFile);
}

/** Plan yang diketik langsung di sistem oleh PPIC. */
export async function simpanPlanManual(bulan: string, rows: PlanBaris[], oleh: string, alasan: string) {
  const ids = new Set((await daftarMesin()).map((m) => m.id));
  const salah = rows.filter((r) => !ids.has(r.mesin_id));
  if (salah.length) throw new Error("Ada MC yang tidak dikenal. Muat ulang halaman.");
  const total = rows.reduce((a, r) => a + Object.values(r.harian).reduce((x, y) => x + (y > 0 ? y : 0), 0), 0);
  if (total <= 0) throw new Error("Plan masih kosong.");
  return simpanRevisi(bulan, rows, oleh, alasan, "Input manual");
}

/** Data grid plan manual: MC aktif + plan yang berlaku (revisi terakhir) bulan itu. */
export async function dataPlan(bulan: string) {
  const [proses, mesin, uploads] = await Promise.all([prosesPress(), daftarMesin(), daftarUpload(bulan)]);
  const exec = uploads.at(-1);
  const cells = exec ? await planCells(exec.id) : [];
  return { jam: Number(proses.jam_normal) || 8, mesin: mesin.filter((m) => m.aktif), uploads, cells };
}

export type InputHasil = { mesin_id: number; type: string | null; pcs_ok: number; jam_jalan: number | null; jam_ot: number | null; operator: string | null; mc_status: "running" | "mati"; penyebab: string | null; kategori_4m: string | null; catatan: string | null };

export async function simpanHasil(tanggal: string, rows: InputHasil[], oleh: string) {
  const lama = await sel<Hasil & { id: number }>(`hasil_harian?proses=eq.${P}&tanggal=eq.${tanggal}&select=id,mesin_id,pcs_ok,material_kg,jam_jalan,jam_ot,operator,mc_status,penyebab,kategori_4m,catatan,type,tanggal,diinput_oleh`);
  const byMc = new Map(lama.map((h) => [h.mesin_id, h]));
  const now = new Date().toISOString();
  const data = rows.map((r) => {
    const ada = byMc.get(r.mesin_id);
    return {
      proses: P,
      tanggal,
      ...r,
      diinput_oleh: ada?.diinput_oleh ?? oleh,
      ...(ada ? { diubah_oleh: oleh, diubah_pada: now } : {}),
    };
  });
  if (data.length) await ups("hasil_harian", data, "mesin_id,tanggal");
  for (const r of rows) {
    const ada = byMc.get(r.mesin_id);
    if (ada) await audit(oleh, "hasil_harian", `${tanggal}|${r.mesin_id}`, "ubah hasil", ada, r);
  }
  return data.length;
}

export async function simpanMesin(id: number, patch: Partial<Pick<Mesin, "jenis" | "type_utama" | "std_pcs_jam" | "berat_pcs_gram" | "aktif" | "operator">>, oleh: string) {
  const [lama] = await sel<Mesin>(`mesin?id=eq.${id}`);
  const [baru] = await upd<Mesin>(`mesin?id=eq.${id}`, { ...patch, diubah_oleh: oleh, diubah_pada: new Date().toISOString() });
  await audit(oleh, "mesin", String(id), "ubah master", lama, patch);
  return baru;
}

export async function tambahMesin(kode: string, oleh: string) {
  const [m] = await ins<Mesin>("mesin", [{ proses: P, kode, diubah_oleh: oleh }]);
  await audit(oleh, "mesin", String(m.id), "tambah MC", null, { kode });
  return m;
}

/** Data halaman input: MC aktif, plan (Execution) tanggal itu, hasil yang sudah ada. */
export async function dataInput(tanggal: string) {
  const bulan = tanggal.slice(0, 7);
  const [mesin, uploads, hasil] = await Promise.all([
    daftarMesin(),
    daftarUpload(bulan),
    sel<Hasil>(`hasil_harian?proses=eq.${P}&tanggal=eq.${tanggal}&select=mesin_id,tanggal,type,pcs_ok,material_kg,jam_jalan,jam_ot,operator,mc_status,penyebab,kategori_4m,catatan,diinput_oleh`),
  ]);
  const exec = uploads.at(-1);
  const plan = exec ? await sel<PlanCell>(`plan_harian?upload_id=eq.${exec.id}&tanggal=eq.${tanggal}&select=mesin_id,tanggal,qty,type`) : [];
  return { mesin: mesin.filter((m) => m.aktif), plan, hasil, revisi: exec?.revisi ?? null };
}

/** Downtime hari itu = jam normal - jam MC jalan (kalau jam jalan diisi). */
export const dt = (jam: number, jalan: number | null | undefined) => (jalan == null ? null : Math.max(0, jam - Number(jalan)));

export type LossHari = { tanggal: string; plan: number; actual: number; kurang: number; downtime_jam: number | null; kategori_4m: string | null; penyebab: string | null };
/** Hari loss satu MC dalam satu bulan (untuk konteks PDCA). */
export async function lossMesin(mesinId: number, bulan: string): Promise<LossHari[]> {
  const days = daysOfMonth(bulan);
  const { rows, hasil, proses } = await dashboard(bulan, days.at(-1)!);
  const jam = Number(proses.jam_normal) || 8;
  const r = rows.find((x) => x.mesin.id === mesinId);
  if (!r) return [];
  const H = new Map(hasil.filter((h) => h.mesin_id === mesinId).map((h) => [h.tanggal, h]));
  return r.hari
    .filter((h) => h.status === "loss" && h.actual != null)
    .map((h) => ({ tanggal: h.tanggal, plan: h.plan, actual: h.actual!, kurang: h.plan - h.actual!, downtime_jam: dt(jam, H.get(h.tanggal)?.jam_jalan), kategori_4m: H.get(h.tanggal)?.kategori_4m ?? null, penyebab: H.get(h.tanggal)?.penyebab ?? null }));
}
