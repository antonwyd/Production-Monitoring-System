import "server-only";
import { kerjaBulan } from "../kalenderKerja";
import { pcsJamMolding, selKapasitas } from "../kapasitas";
import { bacaInduk } from "../planIndukData";
import { totalInduk } from "../planInduk";
import { audit, del, ins, sel, upd, ups } from "../db/supa";
import { daysOfMonth, type Mesin, type PlanCell } from "../press/logic";
import { barisPlanType, kunciType, planPerMc, rekapType, ringkasMolding, stokPerType, stokTypeSebelum, typeAktif, type BarisPlanType, type HasilMolding, type KirimQa, type PlanTypeCell, type StokAwalType, type TypeMc } from "./logic";
import { alasanValid, batasPlanAwal, planAwalTerkunci, tanggalTerkunci } from "../planLapis";
import { todayJakarta } from "../dates";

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

/** MC Molding. Jam plan per hari kosong = jam dasar kapasitas (JAM_MOLDING), supaya running time sejalan dengan target. */
export const daftarMesin = async () =>
  (await sel<Mesin>(`mesin?proses=eq.${P}&order=kode&select=id,kode,jenis,type_utama,std_pcs_jam,berat_pcs_gram,aktif,operator,jam_plan_hari`)).map((m) => ({ ...m, jam_plan_hari: m.jam_plan_hari ?? JAM_MOLDING }));
export const daftarUpload = (bulan: string) => sel<Upload>(`plan_upload?proses=eq.${P}&bulan=eq.${bulan}&order=revisi.asc&select=id,bulan,revisi,alasan,nama_file,diunggah_oleh,diunggah_pada`);
/** Plan PPIC per type satu versi (plan_upload). */
export const planTypeCells = (uploadId: number) => semua<PlanTypeCell>(`plan_type_harian?upload_id=eq.${uploadId}&select=baris,type,cavity,ct,tanggal,qty&order=baris,tanggal`);
export type TypeMaster = { kode: string; ct: number | null; cavity: string | null };
/** Master type part Molding (urut sesuai Plan Molding PPIC) + cycle time & cavity. */
export const masterType = () => sel<TypeMaster>("molding_type?aktif=eq.true&order=urut,kode&select=kode,ct,cavity");
export const daftarType = async () => (await masterType()).map((t) => t.kode);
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

/* ---------------- Plan PPIC per type (3 lapis: Plan Awal -> Eksekusi -> Actual) ---------------- */

/**
 * Simpan plan Molding per type. Sama dengan Press:
 * - Plan Awal (revisi 0) boleh diganti sampai tgl 25 bulan sebelumnya,
 * - setelah itu tiap perubahan = Eksekusi Plan (revisi baru), wajib alasan, tanggal lewat / hari ini terkunci (kecuali admin).
 */
export async function simpanPlanType(bulan: string, rows: BarisPlanType[], oleh: string, alasan: string, role = "ppic", sumber = "Input manual", today = todayJakarta()) {
  const total = rows.reduce((a, r) => a + Object.values(r.harian).reduce((x, y) => x + (y > 0 ? y : 0), 0), 0);
  if (total <= 0) throw new Error("Plan masih kosong.");
  const dup = rows.map((r) => r.baris).filter((b, i, a) => a.indexOf(b) !== i);
  if (dup.length) throw new Error(`Baris ganda: ${[...new Set(dup)].join(", ")}.`);
  const lama = await daftarUpload(bulan);
  const sel_ = (uploadId: number) =>
    rows.flatMap((r) =>
      Object.entries(r.harian)
        .filter(([t, q]) => t.startsWith(bulan) && q > 0)
        .map(([tanggal, q]) => ({ upload_id: uploadId, baris: r.baris, type: r.type.trim(), cavity: r.cavity || null, ct: r.ct ?? null, tanggal, qty: Math.round(q) })),
    );
  const tulis = async (uploadId: number) => {
    const c = sel_(uploadId);
    for (let i = 0; i < c.length; i += 500) await ins("plan_type_harian", c.slice(i, i + 500));
  };
  const info = { bulan, baris: rows.length, total, sumber };
  if (!planAwalTerkunci(bulan, today) && lama.length <= 1) {
    if (!lama.length) {
      const [u] = await ins<Upload>("plan_upload", [{ proses: P, bulan, revisi: 0, alasan: null, nama_file: sumber, diunggah_oleh: oleh }]);
      await tulis(u.id);
      await audit(oleh, "plan_upload", String(u.id), "plan awal molding", null, info);
      return { revisi: 0, id: u.id, mode: "awal" };
    }
    const u = lama[0];
    await del(`plan_type_harian?upload_id=eq.${u.id}`);
    await tulis(u.id);
    await upd(`plan_upload?id=eq.${u.id}`, { nama_file: sumber, diunggah_oleh: oleh, diunggah_pada: new Date().toISOString() });
    await audit(oleh, "plan_upload", String(u.id), "ubah plan awal molding", null, info);
    return { revisi: 0, id: u.id, mode: "awal" };
  }
  if (!lama.length) {
    const [u] = await ins<Upload>("plan_upload", [{ proses: P, bulan, revisi: 0, alasan: null, nama_file: sumber, diunggah_oleh: oleh }]);
    await tulis(u.id);
    await audit(oleh, "plan_upload", String(u.id), "plan awal molding (terlambat)", null, info);
    return { revisi: 0, id: u.id, mode: "awal" };
  }
  if (!alasanValid(alasan)) throw new Error("Pilih kategori alasan perubahan (PO, Material, Mesin, Manpower, Support, Lainnya).");
  const exec = lama.at(-1)!;
  const kini = await planTypeCells(exec.id);
  const key = (b: string, t: string) => `${b}|${t}`;
  const lamaQ = new Map(kini.map((c) => [key(c.baris, c.tanggal), Math.round(Number(c.qty))]));
  const baruQ = new Map(sel_(0).map((c) => [key(c.baris, c.tanggal), c.qty]));
  const beda = [...new Set([...lamaQ.keys(), ...baruQ.keys()])].filter((k) => (lamaQ.get(k) ?? 0) !== (baruQ.get(k) ?? 0));
  if (!beda.length) throw new Error("Tidak ada angka yang berubah dari Eksekusi Plan yang berlaku.");
  if (role !== "admin") {
    const lewat = [...new Set(beda.map((k) => k.split("|").at(-1)!).filter((t) => tanggalTerkunci(t, today)))].sort();
    if (lewat.length) throw new Error(`Tanggal yang sudah lewat / hari ini tidak bisa diubah: ${lewat.map((t) => Number(t.slice(8))).join(", ")}. Ubah mulai besok.`);
  }
  const revisi = exec.revisi + 1;
  const [u] = await ins<Upload>("plan_upload", [{ proses: P, bulan, revisi, alasan: alasan.trim(), nama_file: sumber, diunggah_oleh: oleh }]);
  await tulis(u.id);
  await audit(oleh, "plan_upload", String(u.id), "eksekusi plan molding", null, { ...info, revisi, alasan, sel_berubah: beda.length });
  return { revisi, id: u.id, mode: "eksekusi" };
}

/** Plan Awal dan Eksekusi (versi terakhir) per type satu bulan. */
async function planBulan(bulan: string) {
  const uploads = await daftarUpload(bulan);
  const awal = uploads[0];
  const exec = uploads.at(-1);
  const [cells, awalCells] = await Promise.all([exec ? planTypeCells(exec.id) : [], awal && awal !== exec ? planTypeCells(awal.id) : null]);
  return { uploads, cells, awalCells: awalCells ?? cells };
}

/** Grid plan PPIC per type + MC yang sedang menjalankan tiap type. */
export async function dataPlan(bulan: string) {
  const [{ uploads, cells, awalCells }, master, mesin, riwayat] = await Promise.all([planBulan(bulan), masterType(), daftarMesin(), riwayatType()]);
  const today = todayJakarta();
  const acuan = bulan === today.slice(0, 7) ? today : `${bulan}-01`;
  const mcType = mesin.filter((m) => m.aktif).map((m) => ({ kode: m.kode, type: typeAktif(riwayat, m.id, acuan)?.type ?? null }));
  return { uploads, rows: barisPlanType(cells), awalRows: barisPlanType(awalCells), master, mcType, today, terkunci: planAwalTerkunci(bulan, today), batas: batasPlanAwal(bulan) };
}

/* ---------------- Dashboard ---------------- */

export const hasilRange = (dari: string, sampai: string) => semua<HasilMolding>(`molding_hasil?tanggal=gte.${dari}&tanggal=lte.${sampai}&select=${HASIL_COLS}&order=tanggal,mesin_id`);

export type KapMolding = { type: string; mesin_id: number; ct: number | null; cavity_aktif: number | null; cavity_total: number | null; pcs_jam: number; jam_hari: number; catatan?: string | null };
export const kapasitasMolding = () => sel<KapMolding>("molding_kapasitas?select=type,mesin_id,ct,cavity_aktif,cavity_total,pcs_jam,jam_hari,catatan&limit=2000").catch(() => [] as KapMolding[]);
/** Jam kerja per hari Molding kalau kombinasi type x MC belum ada di master kapasitas. */
export const JAM_MOLDING = 24;

/**
 * Target harian Molding = kapasitas 100% type yang aktif di MC itu (master Type x MC).
 * Kalau kombinasi belum ada: cycle time x cavity aktif dari master type, x 24 jam.
 */
export function targetMolding(bulan: string, mesin: Mesin[], riwayat: TypeMc[], kap: KapMolding[], master: TypeMaster[], hasil: { mesin_id: number; tanggal: string; type?: string | null }[], kerja?: (d: string) => boolean): PlanCell[] {
  const K = new Map(kap.map((k) => [`${kunciType(k.type)}|${k.mesin_id}`, k]));
  const M = new Map(master.map((t) => [kunciType(t.kode), t]));
  const ada = new Set(hasil.map((h) => `${h.mesin_id}|${h.tanggal}`));
  const typeHasil = new Map(hasil.filter((h) => h.type).map((h) => [`${h.mesin_id}|${h.tanggal}`, h.type!]));
  return selKapasitas(
    bulan,
    mesin.map((m) => ({
      id: m.id,
      aktif: m.aktif,
      type: null,
      kapHari: null,
      kapTanggal: (d: string) => {
        const type = typeHasil.get(`${m.id}|${d}`) ?? typeAktif(riwayat, m.id, d)?.type ?? null;
        if (!type) return { kap: null, type: null };
        const k = K.get(`${kunciType(type)}|${m.id}`);
        if (k) return { kap: Number(k.pcs_jam) * Number(k.jam_hari || JAM_MOLDING), type };
        const t = M.get(kunciType(type));
        const pj = pcsJamMolding(t?.ct, t?.cavity);
        return { kap: pj ? pj * JAM_MOLDING : null, type };
      },
    })),
    (id, d) => ada.has(`${id}|${d}`),
    kerja,
  );
}

export async function dashboard(bulan: string, asOf: string) {
  const days = daysOfMonth(bulan);
  const [proses, mesin, uploads, hasil, riwayat, kap, master, induk] = await Promise.all([
    prosesMolding(),
    daftarMesin(),
    daftarUpload(bulan),
    hasilRange(days[0], days.at(-1)!),
    riwayatType(),
    kapasitasMolding(),
    masterType(),
    bacaInduk(bulan).then((s) => totalInduk(s, "molding")),
  ]);
  const kerja = await kerjaBulan(bulan);
  const plan = targetMolding(bulan, mesin, riwayat, kap, master, hasil, kerja);
  const jam = Number(proses.jam_normal) || 8;
  const rows = ringkasMolding(bulan, asOf, jam, mesin, riwayat, plan, plan, hasil);
  const types = rekapType(bulan, asOf, mesin, riwayat, plan, hasil);
  return { proses, uploads, rows, types, hasil, riwayat, induk };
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
  const oiban = await sel<OibanMolding>(`molding_oiban?tanggal=eq.${tanggal}&select=${OIBAN_COLS}&order=type,lot,oiban`);
  const lotTerakhir = await sel<{ type: string; lot: string; oiban: number }>(`molding_oiban?tanggal=lt.${tanggal}&select=type,lot,oiban&order=tanggal.desc,oiban.desc&limit=500`);
  const exec = uploads.at(-1);
  const [kap, master, kerja] = await Promise.all([kapasitasMolding(), masterType(), kerjaBulan(bulan)]);
  const plan = targetMolding(bulan, mesin.filter((m) => m.aktif), riwayat, kap, master, hasil, kerja).filter((c) => c.tanggal === tanggal);
  const aktif = mesin.filter((m) => m.aktif);
  return {
    mesin: aktif,
    plan,
    hasil,
    revisi: exec?.revisi ?? null,
    types,
    typeAktif: aktif.map((m) => ({ mesin_id: m.id, type: typeAktif(riwayat, m.id, tanggal)?.type ?? null, sebelumnya: typeAktif(riwayat, m.id, tanggalSebelum(tanggal))?.type ?? null })),
    stok: st.rows.map((r) => ({ type: r.type, sebelum: stokTypeSebelum(r, tanggal) })),
    oiban,
    lotTerakhir: terakhirPerType(lotTerakhir),
  };
}

/* ---------------- Lot & oiban ---------------- */

export type OibanMolding = { id: number; tanggal: string; mesin_id: number; type: string; lot: string; oiban: number; qty: number; diinput_oleh: string };
const OIBAN_COLS = "id,tanggal,mesin_id,type,lot,oiban,qty,diinput_oleh";
/** Blok oiban dari form: lot + rentang nomor + qty per oiban. */
export type BlokOiban = { lot: string; dari: number; sampai: number; qty: number };

/** Lot & oiban terakhir per type (untuk saran isian berikutnya). */
function terakhirPerType(rows: { type: string; lot: string; oiban: number }[]) {
  const out: Record<string, { lot: string; oiban: number }> = {};
  for (const r of rows) if (!out[r.type]) out[r.type] = { lot: r.lot, oiban: r.oiban };
  return out;
}

/** Pecah blok jadi baris oiban. Tolak nomor dobel di dalam blok. */
export function pecahBlok(blok: BlokOiban[]) {
  const out: { lot: string; oiban: number; qty: number }[] = [];
  const lihat = new Set<string>();
  for (const b of blok) {
    if (b.sampai < b.dari) throw new Error(`Oiban "sampai" lebih kecil dari "dari" (lot ${b.lot}).`);
    if (b.sampai - b.dari > 500) throw new Error(`Rentang oiban lot ${b.lot} terlalu panjang (maks 500).`);
    for (let o = b.dari; o <= b.sampai; o++) {
      const k = `${b.lot}|${o}`;
      if (lihat.has(k)) throw new Error(`Oiban ${o} lot ${b.lot} terisi dua kali.`);
      lihat.add(k);
      out.push({ lot: b.lot, oiban: o, qty: b.qty });
    }
  }
  return out;
}

/** Ganti oiban satu MC + type pada satu tanggal. Oiban yang sudah dipakai di hari/MC lain ditolak. */
async function gantiOiban(tanggal: string, mesinId: number, type: string, blok: BlokOiban[], oleh: string) {
  const baris = pecahBlok(blok);
  const lama = await sel<OibanMolding>(`molding_oiban?tanggal=eq.${tanggal}&mesin_id=eq.${mesinId}&type=eq.${encodeURIComponent(type)}&select=${OIBAN_COLS}`);
  if (baris.length) {
    const lots = [...new Set(baris.map((b) => b.lot))];
    const ada = await sel<OibanMolding>(`molding_oiban?type=eq.${encodeURIComponent(type)}&lot=in.(${lots.map((l) => encodeURIComponent(`"${l.replace(/"/g, "")}"`)).join(",")})&select=${OIBAN_COLS}`);
    const milikLain = new Set(ada.filter((a) => !(a.tanggal === tanggal && a.mesin_id === mesinId)).map((a) => `${a.lot}|${a.oiban}`));
    const dobel = baris.filter((b) => milikLain.has(`${b.lot}|${b.oiban}`));
    if (dobel.length) throw new Error(`Oiban ${type} sudah pernah diinput: ${dobel.slice(0, 6).map((d) => `lot ${d.lot} #${d.oiban}`).join(", ")}${dobel.length > 6 ? ` dan ${dobel.length - 6} lagi` : ""}.`);
  }
  if (lama.length) await del(`molding_oiban?tanggal=eq.${tanggal}&mesin_id=eq.${mesinId}&type=eq.${encodeURIComponent(type)}`);
  if (baris.length) await ins("molding_oiban", baris.map((b) => ({ tanggal, mesin_id: mesinId, type, ...b, diinput_oleh: oleh })));
  if (lama.length || baris.length) await audit(oleh, "molding_oiban", `${tanggal}|${mesinId}|${type}`, "simpan oiban molding", lama.length ? { n: lama.length } : null, { n: baris.length, qty: baris.reduce((a, b) => a + b.qty, 0) });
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
  /** Kalau diisi: oiban hari itu untuk MC + type ini diganti, dan pcs_ok = jumlah qty oiban. */
  oiban?: BlokOiban[];
};

/** Simpan hasil satu tanggal. Baris = MC + type (hari ganti type boleh 2 baris per MC). */
export async function simpanHasil(tanggal: string, rows: InputHasil[], oleh: string) {
  const ids = new Set((await daftarMesin()).map((m) => m.id));
  if (rows.some((r) => !ids.has(r.mesin_id))) throw new Error("Ada MC yang bukan MC Molding.");
  const lama = await sel<HasilMolding>(`molding_hasil?tanggal=eq.${tanggal}&select=${HASIL_COLS}`);
  const key = (m: number, t: string | null) => `${m}|${t}`;
  const L = new Map(lama.map((h) => [key(h.mesin_id, h.type), h]));
  const now = new Date().toISOString();
  for (const r of rows) if (r.oiban?.length && r.pcs_ok !== pecahBlok(r.oiban).reduce((a, b) => a + b.qty, 0)) throw new Error(`Qty ${r.type} tidak sama dengan jumlah oiban.`);
  for (const r of rows) if (r.oiban) await gantiOiban(tanggal, r.mesin_id, r.type, r.oiban, oleh);
  const data = rows.map(({ oiban: _o, ...r }) => {
    const ada = L.get(key(r.mesin_id, r.type));
    return { tanggal, ...r, diinput_oleh: ada?.diinput_oleh ?? oleh, diinput_pada: ada?.diinput_pada ?? now, diubah_oleh: ada ? oleh : null, diubah_pada: ada ? now : null };
  });
  if (data.length) await ups("molding_hasil", data, "tanggal,mesin_id,type");
  for (const { oiban: _o, ...r } of rows) {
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
  await del(filter.replace("molding_hasil", "molding_oiban"));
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
    .map((h) => ({ tanggal: h.tanggal, plan: h.plan, actual: h.actual!, kurang: h.plan - h.actual!, downtime_jam: h.jam == null ? null : Math.max(0, Number(r.mesin.jam_plan_hari ?? jam) - Number(h.jam)), kategori_4m: null, penyebab: h.penyebab }));
}
