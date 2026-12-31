import "server-only";
import { del, sel, ups } from "./db/supa";
import { buatKerja, type KalKerja } from "./kapasitas";

const rentang = (bulan: string) => {
  const [y, m] = bulan.split("-").map(Number);
  const akhir = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `tanggal=gte.${bulan}-01&tanggal=lte.${bulan}-${String(akhir).padStart(2, "0")}`;
};

/** Pengecualian kalender kerja PPIC satu bulan. Tabel belum ada / gagal dibaca -> kosong (Senin–Jumat). */
export async function kalenderKerja(bulan: string): Promise<KalKerja[]> {
  try {
    return await sel<KalKerja>(`kalender_kerja?${rentang(bulan)}&select=tanggal,status,keterangan&order=tanggal`);
  } catch {
    return [];
  }
}

/** Fungsi hari kerja bulan itu menurut kalender PPIC. */
export async function kerjaBulan(bulan: string): Promise<(d: string) => boolean> {
  return buatKerja(await kalenderKerja(bulan));
}

/** Simpan pengecualian satu bulan: baris "Default" dihapus, sisanya di-upsert. */
export async function simpanKalenderKerja(
  isi: { tanggal: string; status: "Libur" | "Masuk" | "Default"; keterangan: string | null }[],
  oleh: string,
) {
  const hapus = isi.filter((k) => k.status === "Default").map((k) => k.tanggal);
  const simpan = isi.filter((k) => k.status !== "Default").map((k) => ({ ...k, diubah_oleh: oleh, diubah_pada: new Date().toISOString() }));
  if (simpan.length) await ups("kalender_kerja", simpan, "tanggal");
  if (hapus.length) await del(`kalender_kerja?tanggal=in.(${hapus.join(",")})`);
}
