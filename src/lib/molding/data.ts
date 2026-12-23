import "server-only";
import { audit, del, ins, sel, ups } from "../db/supa";
import { daysOfMonth, type Mesin, type PlanCell } from "../press/logic";
import { rekapType, ringkasMolding, stokPerType, stokTypeSebelum, typeAktif, type HasilMolding, type KirimQa, type StokAwalType, type TypeMc } from "./logic";

const P = "molding";
type Proses = { kode: string; nama: string; jam_normal: number };
export type Upload = { id: number; bulan: string; revisi: number; alasan: string | null; nama_file: string | null; diunggah_oleh: string; diunggah_pada: string };
const HASIL_COLS = "id,mesin_id,tanggal,type,pcs_ok,jam_jalan,jam_ot,operator,mc_status,penyebab,kategori_4m,catatan,diinput_oleh,diinput_pada,diubah_oleh,diubah_pada";

async function semua<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let off = 0; ; off += 1000) {
    const part = await sel<T>(`${path}&limit=1000&offset=${off}`);
    out.push(...part);
    if (part.length < 1000) return out;
  }
}

export async function prosesMolding(): Promise<Proses> {
  const [p] = await sel<Proses>(`proses?kode=eq.${P}&select=kode,nama,jam_normal`);
  return p ?? { kode: P, nama: "Molding", jam_normal: 8 };
}

export const daftarMesin = () => sel<Mesin>(`mesin?proses=eq.${P}&order=kode&select=id,kode,jenis,type_utama,std_pcs_jam,berat_pcs_gram,aktif,operator,jam_plan_hari`);
export const daftarUpload = (bulan: string) => sel<Upload>(`plan_upload?proses=eq.${P}&bulan=eq.${bulan}&order=revisi.asc&select=id,bulan,revisi,alasan,nama_file,diunggah_oleh,diunggah_pada`);
const planCells = (uploadId: number) => semua<PlanCell>(`plan_harian?upload_id=eq.${uploadId}&select=mesin_id,tanggal,qty,type&order=mesin_id,tanggal`);
/** Master type part Molding (urut sesuai daftar dari Pak Anton). */
export const daftarType = async () => (await sel<{ kode: string }>("molding_type?aktif=eq.true&order=urut,kode&select=kode")).map((t) => t.kode);
export const riwayatType = () => sel<TypeMc>("molding_type_mc?select=mesin_id,berlaku_mulai,type,catatan,diinput_oleh,diinput_pada&order=berlaku_mulai.desc&limit=5000");

/* ---------------- Master MC: type aktif per MC ---------------- */

export async function dataMaster(tanggal: string) {
  const [mesin, riwayat, types] = await Promise.all([daftarMesin(), riwayatType(), daftarType()]);
  return { mesin, riwayat, types, aktif: mesin.map((m) => ({ mesin_id: m.id, type: typeAktif(riwayat, m.id, tanggal) })) };
}

/** Ganti type MC mulai tanggal tertentu (baris riwayat baru; tanggal yang sama = timpa). */
export async function simpanType(mesinId: number, berlakuMulai: string, type: string, catatan: string | null, oleh: string) {
  const [m] = await sel<Mesin>(`mesin?id=eq.${mesinId}&proses=eq.${P}&select=id,kode`);
  if (!m) throw new Error("MC Molding tidak ditemukan.");
  const [lama] = await sel<TypeMc>(`molding_type_mc?mesin_id=eq.${mesinId}&berlaku_mulai=eq.${berlakuMulai}`);
  if (!(await daftarType()).includes(type)) {
    await ins("molding_type", [{ kode: type, urut: 999, diinput_oleh: oleh }]);
    await audit(oleh, "molding_type", type, "tambah type Molding", null, { kode: type });
  }
  await ups("molding_type_mc", [{ mesin_id: mesinId, berlaku_mulai: berlakuMulai, type, catatan, diinput_oleh: oleh, diinput_pada: new Date().toISOString() }], "mesin_id,berlaku_mulai");
  await audit(oleh, "molding_type_mc", `${m.kode}|${berlakuMulai}`, lama ? "ubah type MC" : "ganti type MC", lama ?? null, { type, catatan });
  return true;
}

export async function hapusType(mesinId: number, berlakuMulai: string, oleh: string) {
  const [lama] = await sel<TypeMc>(`molding_type_mc?mesin_id=eq.${mesinId}&berlaku_mulai=eq.${berlakuMulai}`);
  if (!lama) return false;
  await del(`molding_type_mc?mesin_id=eq.${mesinId}&berlaku_mulai=eq.${berlakuMulai}`);
  await audit(oleh, "molding_type_mc", `${mesinId}|${berlakuMulai}`, "hapus riwayat type MC", lama, null);
  return true;
}

/* ---------------- Plan PPIC (pakai tabel plan Press, proses = molding) ---------------- */

export type PlanBaris = { mesin_id: number; type: string | null; harian: Record<string, number> };

export async function simpanPlanManual(bulan: string, rows: PlanBaris[], oleh: string, alasan: string) {
  const ids = new Set((await daftarMesin()).map((m) => m.id));
  if (rows.some((r) => !ids.has(r.mesin_id))) throw new Error("Ada MC yang tidak dikenal. Muat ulang halaman.");
  const total = rows.reduce((a, r) => a + Object.values(r.harian).reduce((x, y) => x + (y > 0 ? y : 0), 0), 0);
  if (total <= 0) throw new Error("Plan masih kosong.");
  const lama = await daftarUpload(bulan);
  const revisi = lama.length ? lama.at(-1)!.revisi + 1 : 0;
  if (revisi > 0 && !alasan.trim()) throw new Error("Revisi plan wajib diisi alasannya.");
  const [u] = await ins<Upload>("plan_upload", [{ proses: P, bulan, revisi, alasan: alasan.trim() || null, nama_file: "Input manual", diunggah_oleh: oleh }]);
  const cells = rows.flatMap((r) =>
    Object.entries(r.harian)
      .filter(([tanggal, qty]) => tanggal.startsWith(bulan) && qty > 0)
      .map(([tanggal, qty]) => ({ upload_id: u.id, mesin_id: r.mesin_id, type: r.type || null, tanggal, qty: Math.round(qty) })),
  );
  for (let i = 0; i < cells.length; i += 500) await ins("plan_harian", cells.slice(i, i + 500));
  await audit(oleh, "plan_upload", String(u.id), revisi ? "revisi plan molding" : "plan original molding", null, { bulan, revisi, alasan, mc: rows.length });
  return { revisi, id: u.id };
}

/** Grid plan: MC aktif (type = type aktif di awal bulan) + plan berlaku. */
export async function dataPlan(bulan: string) {
  const [proses, mesin, uploads, riwayat, types] = await Promise.all([prosesMolding(), daftarMesin(), daftarUpload(bulan), riwayatType(), daftarType()]);
  const exec = uploads.at(-1);
  const cells = exec ? await planCells(exec.id) : [];
  const awal = `${bulan}-01`;
  return { jam: Number(proses.jam_normal) || 8, mesin: mesin.filter((m) => m.aktif).map((m) => ({ ...m, type_utama: typeAktif(riwayat, m.id, awal)?.type ?? m.type_utama })), uploads, cells, types };
}

/* ---------------- Dashboard ---------------- */

export const hasilRange = (dari: string, sampai: string) => semua<HasilMolding>(`molding_hasil?tanggal=gte.${dari}&tanggal=lte.${sampai}&select=${HASIL_COLS}&order=tanggal,mesin_id`);

export async function dashboard(bulan: string, asOf: string) {
  const days = daysOfMonth(bulan);
  const [proses, mesin, uploads, hasil, riwayat] = await Promise.all([prosesMolding(), daftarMesin(), daftarUpload(bulan), hasilRange(days[0], days.at(-1)!), riwayatType()]);
  const original = uploads[0];
  const exec = uploads.at(-1);
  const [o, e] = await Promise.all([original ? planCells(original.id) : [], exec && exec !== original ? planCells(exec.id) : null]);
  const plan = e ?? o;
  const jam = Number(proses.jam_normal) || 8;
  const rows = ringkasMolding(bulan, asOf, jam, mesin, riwayat, plan, o, hasil);
  const types = rekapType(bulan, asOf, mesin, riwayat, plan, hasil);
  return { proses, uploads, rows, types, hasil, riwayat };
}

/* ---------------- Input hasil harian ---------------- */

export async function dataInput(tanggal: string) {
  const bulan = tanggal.slice(0, 7);
  const [mesin, uploads, hasil, riwayat, st, types] = await Promise.all([
    daftarMesin(),
    daftarUpload(bulan),
    sel<HasilMolding>(`molding_hasil?tanggal=eq.${tanggal}&select=${HASIL_COLS}`),
    riwayatType(),
    stokMolding(bulan),
    daftarType(),
  ]);
  const exec = uploads.at(-1);
  const plan = exec ? await sel<PlanCell>(`plan_harian?upload_id=eq.${exec.id}&tanggal=eq.${tanggal}&select=mesin_id,tanggal,qty,type`) : [];
  const aktif = mesin.filter((m) => m.aktif);
  return {
    mesin: aktif,
    plan,
    hasil,
    revisi: exec?.revisi ?? null,
    types,
    typeAktif: aktif.map((m) => ({ mesin_id: m.id, type: typeAktif(riwayat, m.id, tanggal)?.type ?? null, sebelumnya: typeAktif(riwayat, m.id, tanggalSebelum(tanggal))?.type ?? null })),
    stok: st.rows.map((r) => ({ type: r.type, sebelum: stokTypeSebelum(r, tanggal) })),
  };
}
const tanggalSebelum = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

export type InputHasil = {
  mesin_id: number;
  type: string;
  pcs_ok: number;
  jam_jalan: number | null;
  jam_ot: number | null;
  operator: string | null;
  mc_status: "running" | "mati";
  penyebab: string | null;
  kategori_4m: string | null;
  catatan: string | null;
};

/** Simpan hasil satu tanggal. Baris = MC + type (hari ganti type boleh 2 baris per MC). */
export async function simpanHasil(tanggal: string, rows: InputHasil[], oleh: string) {
  const ids = new Set((await daftarMesin()).map((m) => m.id));
  if (rows.some((r) => !ids.has(r.mesin_id))) throw new Error("Ada MC yang bukan MC Molding.");
  const lama = await sel<HasilMolding>(`molding_hasil?tanggal=eq.${tanggal}&select=${HASIL_COLS}`);
  const key = (m: number, t: string | null) => `${m}|${t}`;
  const L = new Map(lama.map((h) => [key(h.mesin_id, h.type), h]));
  const now = new Date().toISOString();
  const data = rows.map((r) => {
    const ada = L.get(key(r.mesin_id, r.type));
    return { tanggal, ...r, diinput_oleh: ada?.diinput_oleh ?? oleh, diinput_pada: ada?.diinput_pada ?? now, diubah_oleh: ada ? oleh : null, diubah_pada: ada ? now : null };
  });
  if (data.length) await ups("molding_hasil", data, "tanggal,mesin_id,type");
  for (const r of rows) {
    const ada = L.get(key(r.mesin_id, r.type));
    if (ada) await audit(oleh, "molding_hasil", `${tanggal}|${r.mesin_id}|${r.type}`, "ubah hasil molding", ada, r);
  }
  return data.length;
}

/** Hapus hasil satu MC (+ type) pada satu tanggal. type null = semua type MC itu. */
export async function hapusHasil(tanggal: string, mesinId: number, type: string | null, oleh: string) {
  const filter = `molding_hasil?tanggal=eq.${tanggal}&mesin_id=eq.${mesinId}${type ? `&type=eq.${encodeURIComponent(type)}` : ""}`;
  const lama = await sel<HasilMolding>(`${filter}&select=${HASIL_COLS}`);
  if (!lama.length) return false;
  await del(filter);
  await audit(oleh, "molding_hasil", `${tanggal}|${mesinId}|${type ?? "*"}`, "hapus hasil molding", lama, null);
  return true;
}

/* ---------------- Stok per type & kirim ke QA ---------------- */

export async function stokMolding(bulan: string) {
  const days = daysOfMonth(bulan);
  const awal = await sel<StokAwalType>(`molding_stok_awal?bulan=lte.${bulan}&select=bulan,type,qty`);
  const basis = awal.map((a) => a.bulan).sort()[0];
  const dari = basis ? `${basis}-01` : "2000-01-01";
  const sampai = days.at(-1)!;
  const [hasil, kirim] = await Promise.all([
    semua<{ tanggal: string; type: string | null; pcs_ok: number }>(`molding_hasil?tanggal=gte.${dari}&tanggal=lte.${sampai}&select=tanggal,type,pcs_ok&order=tanggal`),
    semua<KirimQa>(`molding_kirim?tanggal=gte.${dari}&tanggal=lte.${sampai}&select=tanggal,type,qty,tujuan,catatan,diinput_oleh&order=tanggal`),
  ]);
  return { rows: stokPerType(bulan, awal, hasil, kirim), kirimBulan: kirim.filter((k) => k.tanggal.startsWith(bulan)), adaOpname: awal.some((a) => a.bulan === bulan) };
}

/** Simpan kirim ke QA satu tanggal (qty 0 = hapus). Tidak boleh melebihi stok type itu. */
export async function simpanKirim(tanggal: string, rows: { type: string; qty: number; catatan?: string | null }[], oleh: string) {
  const bulan = tanggal.slice(0, 7);
  const { rows: stok } = await stokMolding(bulan);
  const lama = await sel<KirimQa>(`molding_kirim?tanggal=eq.${tanggal}&select=tanggal,type,qty,catatan`);
  const L = new Map(lama.map((k) => [k.type, k]));
  for (const r of rows.filter((r) => r.qty > 0)) {
    const s = stok.find((x) => x.type === r.type);
    const tersedia = (s ? (s.hari.find((h) => h.tanggal === tanggal)?.stok ?? s.akhir) : 0) + Number(L.get(r.type)?.qty ?? 0);
    if (r.qty > tersedia) throw new Error(`Kirim ${r.type} melebihi stok (${tersedia.toLocaleString("id-ID")} pcs).`);
  }
  const isi = rows.filter((r) => r.qty > 0);
  if (isi.length)
    await ups(
      "molding_kirim",
      isi.map((r) => ({ tanggal, type: r.type, qty: Math.round(r.qty), tujuan: "QA", catatan: r.catatan ?? null, diinput_oleh: oleh, diinput_pada: new Date().toISOString() })),
      "tanggal,type",
    );
  for (const r of rows.filter((r) => r.qty <= 0 && L.has(r.type))) await del(`molding_kirim?tanggal=eq.${tanggal}&type=eq.${encodeURIComponent(r.type)}`);
  await audit(oleh, "molding_kirim", tanggal, "kirim ke QA", lama, rows);
  return rows.length;
}

/** Stok awal bulan per type (opname). qty null = hapus. */
export async function simpanStokAwal(bulan: string, rows: { type: string; qty: number | null }[], oleh: string) {
  const lama = await sel<StokAwalType>(`molding_stok_awal?bulan=eq.${bulan}&select=bulan,type,qty`);
  const isi = rows.filter((r) => r.qty != null && r.qty >= 0);
  if (isi.length)
    await ups(
      "molding_stok_awal",
      isi.map((r) => ({ bulan, type: r.type, qty: Math.round(r.qty!), diinput_oleh: oleh, diinput_pada: new Date().toISOString() })),
      "bulan,type",
    );
  for (const r of rows.filter((r) => r.qty == null && lama.some((a) => a.type === r.type))) await del(`molding_stok_awal?bulan=eq.${bulan}&type=eq.${encodeURIComponent(r.type)}`);
  await audit(oleh, "molding_stok_awal", bulan, "stok awal molding (opname)", lama, rows);
  return rows.length;
}

/* ---------------- PDCA ---------------- */

export type LossHari = { tanggal: string; plan: number; actual: number; kurang: number; downtime_jam: number | null; kategori_4m: string | null; penyebab: string | null };
/** Hari loss satu MC Molding dalam satu bulan (konteks PDCA, sama dengan Press). */
export async function lossMesin(mesinId: number, bulan: string): Promise<LossHari[]> {
  const days = daysOfMonth(bulan);
  const { rows, proses } = await dashboard(bulan, days.at(-1)!);
  const jam = Number(proses.jam_normal) || 8;
  const r = rows.find((x) => x.mesin.id === mesinId);
  if (!r) return [];
  return r.hari
    .filter((h) => h.status === "loss" && h.actual != null)
    .map((h) => ({ tanggal: h.tanggal, plan: h.plan, actual: h.actual!, kurang: h.plan - h.actual!, downtime_jam: h.jam == null ? null : Math.max(0, jam - Number(h.jam)), kategori_4m: null, penyebab: h.penyebab }));
}
