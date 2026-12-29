import "server-only";
import { addDays, todayJakarta } from "../dates";
import { daftarMasalah } from "../press/pdca";
import { laporanBarel } from "./data";

/** Data laporan Barrel dari query (?bulan, ?sd), sama dengan unduhan Excel/PDF. */
export async function laporanBarelQuery(u: URLSearchParams) {
  const today = todayJakarta();
  const b = u.get("bulan");
  const bulan = b && /^\d{4}-\d{2}$/.test(b) ? b : addDays(today, -1).slice(0, 7);
  const s = u.get("sd");
  const sd = s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
  const [r, pdca] = await Promise.all([laporanBarel(bulan, sd, addDays(today, -1)), daftarMasalah("barel")]);
  return { r, pdca };
}
