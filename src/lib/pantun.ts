// Pesan penyemangat di layar "Laporan terkirim".
// v6.5: tema per hari kerja (Senin kehidupan, Selasa semangat, Rabu jenaka, Kamis kata bijak, Jumat tebak-tebakan,
//   Sabtu/Minggu tidak ada pesan).
// v7.3 (Anton, 2 Des 2026): semua isi diganti kamus baru di src/lib/kamus.ts (isi lama dihapus). Semua isi netral,
//   jadi laki-laki dan perempuan memakai daftar yang sama. Sebelumnya laki-laki memakai daftar yang lebih pendek
//   (tanpa kata wanita/cantik) sehingga di hari Senin/Selasa bisa dapat pantun yang sama dengan teman perempuan.
import { KAMUS_BIJAK, KAMUS_JENAKA, KAMUS_KEHIDUPAN, KAMUS_MULAI, KAMUS_PERINGATAN_MINGGU, KAMUS_SEMANGAT, KAMUS_TEBAK } from "./kamus";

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

/** Minggu ke berapa sejak kamus mulai dipakai (0 = minggu KAMUS_MULAI). */
export function mingguKamus(date: string): number {
  return Math.floor((nomorHari(date) - nomorHari(KAMUS_MULAI)) / 7);
}

/** Urutan isi untuk putaran ke-c. Putaran 0 = urutan kamus; putaran berikutnya diacak otomatis (tetap per putaran),
 *  jadi kalau kamus belum diganti saat habis, urutannya tidak sama dengan putaran sebelumnya. */
function urutanPutaran(len: number, c: number): number[] {
  const idx = Array.from({ length: len }, (_, k) => k);
  if (c <= 0) return idx;
  let h = geser(`putaran-${c}-${len}`) || 1;
  for (let k = len - 1; k > 0; k--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    h ^= h >>> 13;
    const j = (h >>> 0) % (k + 1);
    [idx[k], idx[j]] = [idx[j], idx[k]];
  }
  return idx;
}

/** Isi hari itu untuk satu orang: tema sesuai hari, isi bergeser satu tiap minggu + nomor urut orang.
 *  - Di hari yang sama semua orang memakai urutan yang sama dengan posisi berbeda -> tidak ada yang kembar
 *    (selama jumlah orang <= jumlah isi).
 *  - Satu orang baru dapat isi yang sama lagi setelah seluruh daftar terpakai (putaran baru, urutan diacak). */
export function pilihIsi(key: string, date: string, _gender: "L" | "P" | "" = "P", urut?: number): Pesan {
  const n = nomorHari(date);
  const tema = TEMA_HARI[(((n + 4) % 7) + 7) % 7]; // 1 Jan 1970 = Kamis
  if (!tema) return { pesan: "" };
  const w = mingguKamus(date);
  const off = urut ?? geser(key) % 1000;
  const ambil = <T,>(xs: T[]) => {
    const len = xs.length;
    const c = Math.floor(w / len);
    return xs[urutanPutaran(len, c)[(((w + off) % len) + len) % len]];
  };
  if (tema === "jenaka") return { pesan: ambil(JENAKA), tema };
  if (tema === "bijak") return { pesan: ambil(BIJAK), tema };
  if (tema === "tebak") {
    const x = ambil(TEBAK);
    return { pesan: x.q, tema, jawab: x.a };
  }
  return { pesan: ambil(tema === "semangat" ? PANTUN_SEMANGAT : PANTUN_HIDUP), tema };
}

export const NAMA_TEMA: Record<Tema, string> = {
  kehidupan: "Pantun kehidupan (Senin)",
  semangat: "Pantun semangat (Selasa)",
  jenaka: "Pantun jenaka (Rabu)",
  bijak: "Kata bijak (Kamis)",
  tebak: "Tebak-tebakan (Jumat)",
};

/** Sisa minggu per tema sebelum ada orang yang mulai menerima isi yang pernah ia terima. */
export function statusKamus(date: string): { tema: Tema; nama: string; isi: number; sisaMinggu: number; perluBaru: boolean }[] {
  const w = Math.max(0, mingguKamus(date));
  const daftar: [Tema, number][] = [
    ["kehidupan", PANTUN_HIDUP.length],
    ["semangat", PANTUN_SEMANGAT.length],
    ["jenaka", JENAKA.length],
    ["bijak", BIJAK.length],
    ["tebak", TEBAK.length],
  ];
  return daftar.map(([tema, isi]) => {
    const sisaMinggu = Math.max(0, isi - w - 1); // minggu ini masih isi baru; sesudah 0, putaran berikutnya (berulang)
    return { tema, nama: NAMA_TEMA[tema], isi, sisaMinggu, perluBaru: sisaMinggu <= KAMUS_PERINGATAN_MINGGU };
  });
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

/** v7.7 (Anton, 28 Des 2026: "hapus kata-kata mutiara ketika kirim laporan, member sudah bosan"): pesan harian MATI.
 *  Untuk menyalakan lagi: true. Kamus tetap disimpan di src/lib/kamus.ts. */
export const PESAN_AKTIF = false;

export function pesanKirim(gender: "L" | "P" | "", key: string, date: string, urut?: number): Pesan {
  if (!PESAN_AKTIF) return { pesan: "" };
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
