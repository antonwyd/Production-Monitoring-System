/**
 * Plan 3 lapis untuk semua section (keputusan Pak Anton 29 Des 2026):
 * 1. Plan Awal: diisi PPIC sebelum bulan mulai, dikunci setelah tanggal 25 bulan sebelumnya.
 * 2. Eksekusi Plan: perubahan selama bulan berjalan, hanya PPIC, wajib alasan, tanggal yang sudah lewat tidak diubah.
 * 3. Actual: diisi leader. Target/PDCA = Actual vs Eksekusi.
 * File ini dipakai server dan layar, jadi tanpa import server.
 */

export const ALASAN_EKSEKUSI = [
  { k: "PO", ket: "Order customer naik / turun" },
  { k: "Material", ket: "Material telat atau kurang" },
  { k: "Mesin", ket: "Mesin rusak / perbaikan" },
  { k: "Manpower", ket: "Operator kurang / cuti" },
  { k: "Support", ket: "M/c atau orang membantu section lain" },
  { k: "Lainnya", ket: "Jelaskan di catatan" },
] as const;
export type KategoriAlasan = (typeof ALASAN_EKSEKUSI)[number]["k"];
export const KATEGORI_ALASAN = ALASAN_EKSEKUSI.map((a) => a.k) as [KategoriAlasan, ...KategoriAlasan[]];

/** Batas isi Plan Awal: tanggal 25 bulan sebelumnya (masih boleh diisi pada tanggal itu). */
export function batasPlanAwal(bulan: string): string {
  const [y, m] = bulan.split("-").map(Number);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return `${py}-${String(pm).padStart(2, "0")}-25`;
}

export const planAwalTerkunci = (bulan: string, today: string) => today > batasPlanAwal(bulan);

/** Eksekusi hanya untuk hari setelah hari ini; tanggal lewat dan hari ini dikunci (admin boleh koreksi). */
export const tanggalTerkunci = (tanggal: string, today: string) => tanggal <= today;

/** Alasan disimpan sebagai satu teks "Kategori — catatan" supaya tabel lama tidak perlu kolom baru. */
export const gabungAlasan = (k: string, catatan: string) => (catatan.trim() ? `${k} — ${catatan.trim()}` : k);

export function pecahAlasan(s: string | null | undefined): { k: string | null; catatan: string } {
  if (!s) return { k: null, catatan: "" };
  const hit = ALASAN_EKSEKUSI.find((a) => s === a.k || s.startsWith(`${a.k} — `));
  if (hit) return { k: hit.k, catatan: s.slice(hit.k.length + 3) };
  return { k: null, catatan: s };
}

export const alasanValid = (s: string) => !!pecahAlasan(s).k;

export function labelTanggal(d: string) {
  return new Date(`${d}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}
