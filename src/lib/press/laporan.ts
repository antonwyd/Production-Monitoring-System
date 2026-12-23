import "server-only";
import { todayJakarta } from "../dates";
import { dashboard, stokPress } from "./data";
import type { LaporanPress } from "./excel";
import { daysOfMonth } from "./logic";
import { daftarMasalah } from "./pdca";

/** Bulan & tanggal data dari query (?bulan, ?sd); default bulan ini s/d hari ini. */
export function periodePress(u: URLSearchParams) {
  const today = todayJakarta();
  const b = u.get("bulan");
  const bulan = b && /^\d{4}-\d{2}$/.test(b) ? b : today.slice(0, 7);
  const days = daysOfMonth(bulan);
  const s = u.get("sd");
  const sd = s && /^\d{4}-\d{2}-\d{2}$/.test(s) && s.startsWith(bulan) ? s : today < days[0] ? days[0] : today > days.at(-1)! ? days.at(-1)! : today;
  return { bulan, sd, days };
}

/** Semua data laporan Press satu bulan s/d tanggal (Excel, presentasi). */
export async function laporanPress(bulan: string, sd: string): Promise<LaporanPress> {
  const days = daysOfMonth(bulan);
  const [{ uploads, rows, hasil }, stok, pdca] = await Promise.all([dashboard(bulan, sd), stokPress(bulan, sd), daftarMasalah()]);
  return { bulan, sd, days, rows, hasil: hasil.filter((h) => h.tanggal <= sd), stok: stok.rows, kirim: stok.kirimBulan.filter((k) => k.tanggal <= sd), revisi: uploads.at(-1)?.revisi ?? null, pdca };
}
