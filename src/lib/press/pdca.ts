import "server-only";
import { audit, ins, sel, upd } from "../db/supa";
import { EDITABLE, syaratTutup, type Catatan, type Masalah } from "./pdca-logic";

const P = "press";

export async function daftarMasalah(): Promise<Masalah[]> {
  return sel<Masalah>(`masalah?proses=eq.${P}&order=status.desc,target_selesai.asc,id.desc&limit=2000`);
}

export async function getMasalah(id: number): Promise<{ m: Masalah; catatan: Catatan[] } | null> {
  const [m] = await sel<Masalah>(`masalah?id=eq.${id}&proses=eq.${P}`);
  if (!m) return null;
  const catatan = await sel<Catatan>(`masalah_catatan?masalah_id=eq.${id}&order=waktu.asc`);
  return { m, catatan };
}

type Patch = Partial<Pick<Masalah, (typeof EDITABLE)[number]>>;
const bersih = (p: Patch) => Object.fromEntries(Object.entries(p).filter(([k]) => (EDITABLE as readonly string[]).includes(k)));

export async function buatMasalah(p: Patch & { judul: string; tanggal_mulai: string }, oleh: string) {
  const [m] = await ins<Masalah>("masalah", [{ ...bersih(p), proses: P, status: "open", dibuat_oleh: oleh }]);
  await audit(oleh, "masalah", String(m.id), "buat", null, p);
  return m;
}

export async function simpanMasalah(id: number, p: Patch, oleh: string) {
  const ada = await getMasalah(id);
  if (!ada) throw new Error("Masalah tidak ditemukan.");
  if (ada.m.status === "close") throw new Error("Masalah sudah Close. Buka lagi dulu untuk mengubah.");
  const [m] = await upd<Masalah>(`masalah?id=eq.${id}`, { ...bersih(p), diubah_oleh: oleh, diubah_pada: new Date().toISOString() });
  await audit(oleh, "masalah", String(id), "ubah", null, p);
  return m;
}

export async function tutupMasalah(id: number, oleh: string, peran: string) {
  const ada = await getMasalah(id);
  if (!ada) throw new Error("Masalah tidak ditemukan.");
  const kurang = syaratTutup(ada.m);
  if (kurang.length) throw new Error(`Belum bisa Close: ${kurang.join("; ")}.`);
  const [m] = await upd<Masalah>(`masalah?id=eq.${id}`, { status: "close", ditutup_oleh: oleh, ditutup_pada: new Date().toISOString() });
  await ins("masalah_catatan", [{ masalah_id: id, oleh, peran, isi: "Status diubah menjadi CLOSE." }]);
  await audit(oleh, "masalah", String(id), "close", null, null);
  return m;
}

export async function bukaLagi(id: number, alasan: string, oleh: string, peran: string) {
  if (!alasan.trim()) throw new Error("Isi alasan membuka lagi.");
  const [m] = await upd<Masalah>(`masalah?id=eq.${id}`, { status: "open", ditutup_oleh: null, ditutup_pada: null });
  await ins("masalah_catatan", [{ masalah_id: id, oleh, peran, isi: `Dibuka lagi (OPEN): ${alasan.trim()}` }]);
  await audit(oleh, "masalah", String(id), "buka lagi", null, { alasan });
  return m;
}

export async function tambahCatatan(id: number, isi: string, oleh: string, peran: string) {
  if (!isi.trim()) throw new Error("Catatan kosong.");
  const [c] = await ins<Catatan>("masalah_catatan", [{ masalah_id: id, oleh, peran, isi: isi.trim() }]);
  return c;
}
