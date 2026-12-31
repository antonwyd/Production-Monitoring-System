import "server-only";
import { kerjaBulan } from "../kalenderKerja";
import { todayJakarta } from "../dates";
import { daysOfMonth } from "../press/logic";
import { daftarMasalah } from "../press/pdca";
import { dashboard, stokMolding } from "./data";
import { susunLaporan, type LaporanMolding } from "./laporan";

/**
 * Data Production Report MOLDING. Tanggal s/d sama dengan dashboard:
 * dipilih user, atau default tanggal input hasil terakhir (bukan hari ini) supaya plan s/d tidak menghitung hari yang belum dilaporkan.
 */
export async function laporanMolding(
  bulanQ?: string | null,
  sdQ?: string | null,
  today = todayJakarta(),
): Promise<LaporanMolding & { sdDipilih: boolean }> {
  const bulan =
    bulanQ && /^\d{4}-\d{2}$/.test(bulanQ) ? bulanQ : today.slice(0, 7);
  const days = daysOfMonth(bulan);
  const pilih =
    sdQ && /^\d{4}-\d{2}-\d{2}$/.test(sdQ) && sdQ.startsWith(bulan)
      ? sdQ
      : null;
  const batas =
    today < days[0] ? days[0] : today > days.at(-1)! ? days.at(-1)! : today;
  let sd = pilih ?? batas;
  let [d, masalah, stok] = await Promise.all([
    dashboard(bulan, sd),
    daftarMasalah("molding"),
    stokMolding(bulan),
  ]);
  if (!pilih) {
    const akhir = d.hasil
      .map((h) => h.tanggal)
      .filter((t) => t <= sd)
      .sort()
      .at(-1);
    if (akhir && akhir < sd) {
      sd = akhir;
      d = await dashboard(bulan, sd);
    }
  }
  return {
    ...susunLaporan({
      kerja: await kerjaBulan(bulan),
      bulan,
      sd,
      days,
      induk: d.induk,
      rows: d.rows,
      types: d.types,
      stok: stok.rows,
      masalah,
    }),
    sdDipilih: !!pilih,
  };
}
