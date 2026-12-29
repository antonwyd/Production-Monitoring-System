import "server-only";
import { audit, del, ins, sel, upd } from "../db/supa";
import { EDITABLE, kurangLangkah, syaratTutup, tahap, targetAkhir, type Catatan, type Masalah, type Tindakan } from "./pdca-logic";


export type MasalahLengkap = Masalah & { tindakan: Tindakan[] };

export async function daftarMasalah(P: string = "press"): Promise<MasalahLengkap[]> {
  const [ms, ts] = await Promise.all([
    sel<Masalah>(`masalah?proses=eq.${P}&order=id.desc&limit=2000`),
    sel<Tindakan>(`masalah_tindakan?order=masalah_id.asc,urut.asc&limit=10000`),
  ]);
  const by = new Map<number, Tindakan[]>();
  for (const t of ts) by.set(t.masalah_id, [...(by.get(t.masalah_id) ?? []), t]);
  return ms.map((m) => ({ ...m, tindakan: by.get(m.id) ?? [] }));
}

export async function getMasalah(id: number): Promise<{ m: Masalah; tindakan: Tindakan[]; catatan: Catatan[] } | null> {
  const [m] = await sel<Masalah>(`masalah?id=eq.${id}`);
  if (!m) return null;
  const [tindakan, catatan] = await Promise.all([
    sel<Tindakan>(`masalah_tindakan?masalah_id=eq.${id}&order=urut.asc,id.asc`),
    sel<Catatan>(`masalah_catatan?masalah_id=eq.${id}&order=waktu.asc`),
  ]);
  return { m, tindakan, catatan };
}

type Patch = Partial<Pick<Masalah, (typeof EDITABLE)[number]>>;
const bersih = (p: Patch) => Object.fromEntries(Object.entries(p).filter(([k]) => (EDITABLE as readonly string[]).includes(k)));
const now = () => new Date().toISOString();
const log = (id: number, oleh: string, peran: string, isi: string) => ins("masalah_catatan", [{ masalah_id: id, oleh, peran, isi, jenis: "status" }]);

async function wajib(id: number) {
  const d = await getMasalah(id);
  if (!d) throw new Error("Masalah tidak ditemukan.");
  return d;
}
function wajibOpen(m: Masalah) {
  if (m.status === "close") throw new Error("Masalah sudah Closed. Buka lagi dulu untuk mengubah.");
}
/** Catat perubahan status otomatis ke histori. */
async function catatTahap(id: number, sebelum: string, oleh: string, peran: string) {
  const d = await wajib(id);
  const sesudah = tahap(d.m, d.tindakan);
  if (sesudah !== sebelum) await log(id, oleh, peran, `Status: ${sebelum} → ${sesudah}`);
  return d;
}

export async function buatMasalah(p: Patch & { judul: string; tanggal_mulai: string }, oleh: string, peran: string, P: "press" | "barel" | "molding" = "press") {
  const [m] = await ins<Masalah>("masalah", [{ ...bersih(p), proses: P, status: "open", dibuat_oleh: oleh }]);
  await audit(oleh, "masalah", String(m.id), "buat", null, p);
  await log(m.id, oleh, peran, `Masalah dibuat. Status: ${tahap(m, [])}`);
  return m;
}

export async function simpanMasalah(id: number, p: Patch, oleh: string, peran: string) {
  const d = await wajib(id);
  wajibOpen(d.m);
  const sebelum = tahap(d.m, d.tindakan);
  const data = bersih(p);
  if (p.check_efektif === false) {
    // Check belum efektif: siklus PDCA diulang dari Plan. Isi Do/Check lama disimpan di histori.
    const g = { ...d.m, ...data } as Masalah;
    const ringkas = [
      g.check_sebelum && `sebelum: ${g.check_sebelum}`,
      g.check_sesudah && `sesudah: ${g.check_sesudah}`,
      g.check_hasil && `hasil: ${g.check_hasil}`,
    ].filter(Boolean).join("; ");
    await upd(`masalah?id=eq.${id}`, {
      siklus: (d.m.siklus ?? 1) + 1,
      plan_disetujui_oleh: null, plan_disetujui_pada: null,
      do_pelaksanaan: null, do_tanggal: null, do_bukti: null,
      check_sebelum: null, check_sesudah: null, check_nilai_sebelum: null, check_nilai_sesudah: null, check_satuan: g.check_satuan, check_hasil: null, check_efektif: null,
      act_standar: null, act_sop: null, act_pencegahan: null,
      diubah_oleh: oleh, diubah_pada: now(),
    });
    await log(id, oleh, peran, `Siklus ${d.m.siklus ?? 1}: Check BELUM EFEKTIF (${ringkas || "-"}). Kembali ke Plan untuk tindakan perbaikan baru (siklus ${(d.m.siklus ?? 1) + 1}).`);
    await audit(oleh, "masalah", String(id), "check tidak efektif", d.m, data);
    return (await catatTahap(id, sebelum, oleh, peran)).m;
  }
  await upd(`masalah?id=eq.${id}`, { ...data, diubah_oleh: oleh, diubah_pada: now() });
  await audit(oleh, "masalah", String(id), "ubah", null, data);
  return (await catatTahap(id, sebelum, oleh, peran)).m;
}

type TPatch = Partial<Pick<Tindakan, "tindakan" | "pic" | "target" | "status" | "bukti">>;
async function sinkronTarget(id: number) {
  const d = await wajib(id);
  const t = targetAkhir({ target_selesai: null }, d.tindakan);
  if (t && t !== d.m.target_selesai) await upd(`masalah?id=eq.${id}`, { target_selesai: t });
}
export async function tambahTindakan(id: number, p: TPatch & { tindakan: string }, oleh: string, peran: string) {
  const d = await wajib(id);
  wajibOpen(d.m);
  const sebelum = tahap(d.m, d.tindakan);
  const urut = Math.max(0, ...d.tindakan.map((t) => t.urut)) + 1;
  const [t] = await ins<Tindakan>("masalah_tindakan", [{ ...p, masalah_id: id, urut, dibuat_oleh: oleh }]);
  await sinkronTarget(id);
  await catatTahap(id, sebelum, oleh, peran);
  return t;
}
export async function ubahTindakan(id: number, tid: number, p: TPatch, oleh: string, peran: string) {
  const d = await wajib(id);
  wajibOpen(d.m);
  if (!d.tindakan.some((t) => t.id === tid)) throw new Error("Tindakan tidak ditemukan.");
  const sebelum = tahap(d.m, d.tindakan);
  const [t] = await upd<Tindakan>(`masalah_tindakan?id=eq.${tid}&masalah_id=eq.${id}`, { ...p, diubah_oleh: oleh, diubah_pada: now() });
  await sinkronTarget(id);
  await catatTahap(id, sebelum, oleh, peran);
  return t;
}
export async function hapusTindakan(id: number, tid: number, oleh: string, peran: string) {
  const d = await wajib(id);
  wajibOpen(d.m);
  if (d.m.plan_disetujui_oleh) throw new Error("Plan sudah disetujui. Tindakan tidak bisa dihapus, ubah statusnya saja.");
  const t = d.tindakan.find((x) => x.id === tid);
  if (!t) throw new Error("Tindakan tidak ditemukan.");
  const sebelum = tahap(d.m, d.tindakan);
  await del(`masalah_tindakan?id=eq.${tid}&masalah_id=eq.${id}`);
  await audit(oleh, "masalah_tindakan", String(tid), "hapus", t, null);
  await catatTahap(id, sebelum, oleh, peran);
}

export async function setujuiPlan(id: number, oleh: string, peran: string) {
  const d = await wajib(id);
  wajibOpen(d.m);
  const g = { ...d.m, plan_disetujui_oleh: "x" };
  const k = kurangLangkah(g, d.tindakan);
  const kurang = [...k.identifikasi, ...k.why, ...k.akar, ...k.plan];
  if (kurang.length) throw new Error(`Plan belum bisa disetujui: ${kurang.join("; ")}.`);
  const sebelum = tahap(d.m, d.tindakan);
  await upd(`masalah?id=eq.${id}`, { plan_disetujui_oleh: oleh, plan_disetujui_pada: now() });
  await log(id, oleh, peran, `Plan disetujui (${d.tindakan.length} tindakan).`);
  return (await catatTahap(id, sebelum, oleh, peran)).m;
}

export async function tutupMasalah(id: number, oleh: string, peran: string) {
  const d = await wajib(id);
  wajibOpen(d.m);
  const kurang = syaratTutup(d.m, d.tindakan);
  if (kurang.length) throw new Error(`Belum bisa Close: ${kurang.join("; ")}.`);
  const [m] = await upd<Masalah>(`masalah?id=eq.${id}`, { status: "close", ditutup_oleh: oleh, ditutup_pada: now() });
  await log(id, oleh, peran, "Status: Menunggu Close → Closed (disetujui).");
  await audit(oleh, "masalah", String(id), "close", null, null);
  return m;
}

export async function bukaLagi(id: number, alasan: string, oleh: string, peran: string) {
  if (!alasan.trim()) throw new Error("Isi alasan membuka lagi.");
  const d = await wajib(id);
  if (d.m.status !== "close") throw new Error("Masalah masih Open.");
  const [m] = await upd<Masalah>(`masalah?id=eq.${id}`, { status: "open", ditutup_oleh: null, ditutup_pada: null });
  await log(id, oleh, peran, `Dibuka lagi: ${alasan.trim()}. Status: Closed → ${tahap(m, d.tindakan)}`);
  await audit(oleh, "masalah", String(id), "buka lagi", null, { alasan });
  return m;
}

export async function tambahCatatan(id: number, isi: string, oleh: string, peran: string, arahan: boolean, jabatan: string | null) {
  if (!isi.trim()) throw new Error("Isi catatan kosong.");
  await wajib(id);
  const [c] = await ins<Catatan>("masalah_catatan", [
    arahan
      ? { masalah_id: id, oleh, peran, isi: isi.trim(), jenis: "arahan", jabatan: jabatan?.trim() || peran, tindak_lanjut: "Belum" }
      : { masalah_id: id, oleh, peran, isi: isi.trim(), jenis: "catatan", jabatan: jabatan?.trim() || null },
  ]);
  return c;
}

export async function tindakLanjut(id: number, cid: number, isi: string, oleh: string) {
  if (!isi.trim()) throw new Error("Tulis tindak lanjutnya.");
  const [c] = await sel<Catatan>(`masalah_catatan?id=eq.${cid}&masalah_id=eq.${id}`);
  if (!c || c.jenis !== "arahan") throw new Error("Arahan tidak ditemukan.");
  const [r] = await upd<Catatan>(`masalah_catatan?id=eq.${cid}`, { tindak_lanjut: "Sudah", tindak_lanjut_isi: isi.trim(), tindak_lanjut_oleh: oleh, tindak_lanjut_pada: now() });
  return r;
}
