// Pesan penyemangat di layar "Laporan terkirim".
// v6.5: tema per hari kerja (Senin kehidupan, Selasa semangat, Rabu jenaka, Kamis kata bijak, Jumat tebak-tebakan,
//   Sabtu/Minggu tidak ada pesan).
// v7.3 (Anton, 2 Des 2026): semua isi diganti kamus baru di src/lib/kamus.ts (isi lama dihapus). Semua isi netral,
//   jadi laki-laki dan perempuan memakai daftar yang sama. Sebelumnya laki-laki memakai daftar yang lebih pendek
//   (tanpa kata wanita/cantik) sehingga di hari Senin/Selasa bisa dapat pantun yang sama dengan teman perempuan.
import { KAMUS_BIJAK, KAMUS_JENAKA, KAMUS_KEHIDUPAN, KAMUS_SEMANGAT, KAMUS_TEBAK } from "./kamus";

export const PANTUN_HIDUP = KAMUS_KEHIDUPAN;
export const PANTUN_SEMANGAT = KAMUS_SEMANGAT;
export const PANTUN = [...KAMUS_KEHIDUPAN, ...KAMUS_SEMANGAT];
export const JENAKA = KAMUS_JENAKA;
export const BIJAK = KAMUS_BIJAK;
export const TEBAK = KAMUS_TEBAK;

export type Tema = "kehidupan" | "semangat" | "jenaka" | "bijak" | "tebak";
export type Pesan = { pesan: string; tema?: Tema; jawab?: string; sholat?: string };

/** Tema per hari (0 = Minggu ... 6 = Sabtu). Sabtu/Minggu kosong. */
export const TEMA_HARI: (Tema | null)[] = [null, "kehidupan", "semangat", "jenaka", "bijak", "tebak", null];

function geser(key: string): number {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function nomorHari(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
}

/** Isi hari itu untuk satu orang: tema sesuai hari, isi bergiliran per minggu (geser per orang),
 *  jadi satu orang tidak dapat isi yang sama sebelum daftar tema itu habis. */
export function pilihIsi(key: string, date: string, _gender: "L" | "P" | "" = "P", urut?: number): Pesan {
  const n = nomorHari(date);
  const tema = TEMA_HARI[(((n + 4) % 7) + 7) % 7]; // 1 Jan 1970 = Kamis
  if (!tema) return { pesan: "" };
  // nomor minggu (mulai Senin) + nomor urut orang (urutNomor: QA urut NIK, lalu non-QA): orang berbeda di hari yang
  // sama dapat isi berbeda selama jumlah orang <= jumlah isi tema itu. Tanpa urut: geser dari hash NIK.
  const i = Math.floor((n + 3) / 7) + (urut ?? geser(key) % 1000);
  const ambil = <T,>(xs: T[]) => xs[i % xs.length];
  if (tema === "jenaka") return { pesan: ambil(JENAKA), tema };
  if (tema === "bijak") return { pesan: ambil(BIJAK), tema };
  if (tema === "tebak") {
    const x = ambil(TEBAK);
    return { pesan: x.q, tema, jawab: x.a };
  }
  return { pesan: ambil(tema === "semangat" ? PANTUN_SEMANGAT : PANTUN_HIDUP), tema };
}

/** Kompatibel lama: teks pantun/isi untuk orang + tanggal. */
export function pilihPantun(key: string, date: string): string {
  return pilihIsi(key, date, "P").pesan;
}

/** L/P dari isi kolom Jenis Kelamin (L, P, Laki-laki, Perempuan, Pria, Wanita, M, F). */
export function jenisKelamin(v: string): "L" | "P" | "" {
  const t = v.trim().toLowerCase();
  if (/^(l|laki|laki-laki|pria|m|male|cowok)$/.test(t)) return "L";
  if (/^(p|perempuan|wanita|f|female|cewek)$/.test(t)) return "P";
  return "";
}

export function pesanKirim(gender: "L" | "P" | "", key: string, date: string, urut?: number): Pesan {
  // v7.3: isi netral, jadi yang jenis kelaminnya belum diisi juga dapat pesan.
  return pilihIsi(key, date, gender, urut);
}

/** Nomor urut tetap untuk pembagian pesan: member QA dulu (urut NIK), lalu member lain/perbantuan (urut NIK).
 *  NIK baru biasanya lebih besar, jadi member baru masuk di belakang dan nomor orang lain tidak bergeser. */
export function urutNomor(member: string, members: string[], nik: Record<string, string>, section: Record<string, string>): number | undefined {
  const isQa = (x: string) => !section[x] || /^qa$/i.test(section[x]);
  const byNik = (a: string, b: string) => (nik[a] ?? a).localeCompare(nik[b] ?? b);
  const semua = [...members.filter(isQa).sort(byNik), ...members.filter((x) => !isQa(x)).sort(byNik)];
  const pos = semua.indexOf(member);
  return pos >= 0 ? pos : undefined;
}
