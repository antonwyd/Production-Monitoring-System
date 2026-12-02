// v6.4: ucapan ulang tahun. Tanggal lahir di tab Users kolom I "Tanggal Ulang tahun".
import { serialToText } from "./dates";
import { KAMUS_ULTAH } from "./kamus";

/** Tanggal lahir -> "yyyy-MM-dd" (dari serial Sheets, "yyyy-mm-dd", "yyyy/m/d", atau "d/m/yyyy"); "" bila tidak terbaca. */
export function tanggalLahir(v: unknown): string {
  if (typeof v === "number" && v > 0) return serialToText(v);
  const t = String(v ?? "").trim();
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

/** Apakah `date` (yyyy-MM-dd) hari ulang tahun? Lahir 29 Feb dirayakan 28 Feb di tahun bukan kabisat. */
export function ulangTahun(lahir: string, date: string): boolean {
  if (!lahir || !date) return false;
  const md = lahir.slice(5, 10),
    today = date.slice(5, 10);
  if (md === today) return true;
  const y = Number(date.slice(0, 4));
  const kabisat = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return md === "02-29" && !kabisat && today === "02-28";
}

/** v7.3: ucapan dari KAMUS_ULTAH, berganti per tahun dan per orang (sama sepanjang hari itu). */
export function ucapanUltah(nama: string, key = nama, date = ""): string {
  const depan = nama.trim().split(/\s+/)[0] || nama;
  let h = 2166136261;
  for (const ch of key + "|" + date.slice(0, 4)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return KAMUS_ULTAH[(h >>> 0) % KAMUS_ULTAH.length].replace(/\{nama\}/g, depan);
}
