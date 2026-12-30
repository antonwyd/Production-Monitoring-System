import "server-only";
import { audit, sel, ups } from "../db/supa";
import { hariKerjaNormal } from "../kapasitas";
import { bacaInduk } from "../planIndukData";
import { daysOfMonth } from "../press/logic";
import type { SectionInduk } from "../planInduk";
import type { PvaSection } from "./aktual";
import {
  KOLOM_INPUT,
  kunciBaris,
  susunManpower,
  type InputManpower,
} from "./manpower";

const KOLOM = `baris,${KOLOM_INPUT.join(",")},catatan`;

export async function bacaManpower(bulan: string): Promise<InputManpower[]> {
  return sel<InputManpower>(
    `plan_manpower?bulan=eq.${bulan}&select=${KOLOM}`,
  ).catch(() => []);
}

/** Laporan manpower bulan itu. pva = hasil planVsActual (dipakai ulang supaya data hanya dibaca sekali). */
export async function laporanManpower(
  bulan: string,
  pva: PvaSection[],
  boleh?: (sec: SectionInduk) => boolean,
) {
  const [sel_, input] = await Promise.all([
    bacaInduk(bulan).catch(() => []),
    bacaManpower(bulan),
  ]);
  const hariKerja = daysOfMonth(bulan).filter(hariKerjaNormal).length;
  return susunManpower({ sel: sel_, pva, input, hariKerja, boleh });
}

const angka = (v: unknown, bulat = false): number | null => {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 1e9)
    throw new Error(`Angka tidak valid: ${String(v)}`);
  return bulat ? Math.round(n) : n;
};

/** Simpan isian PPIC (upsert per baris) + audit. */
export async function simpanManpower(
  bulan: string,
  rows: Record<string, unknown>[],
  oleh: string,
) {
  if (!/^\d{4}-\d{2}$/.test(bulan)) throw new Error("Bulan tidak valid.");
  const lama = new Map((await bacaManpower(bulan)).map((r) => [r.baris, r]));
  const out = rows.map((r) => {
    const baris = String(r.baris ?? "");
    if (!kunciBaris.has(baris))
      throw new Error(`Baris tidak dikenal: ${baris}`);
    const x: Record<string, unknown> = {
      bulan,
      baris,
      catatan: r.catatan ? String(r.catatan).slice(0, 300) : null,
      diubah_oleh: oleh,
      diubah_pada: new Date().toISOString(),
    };
    for (const k of KOLOM_INPUT)
      x[k] = angka(r[k], k === "plan_mc" || k === "act_mc");
    return x;
  });
  await ups("plan_manpower", out, "bulan,baris");
  await audit(
    oleh,
    "plan_manpower",
    bulan,
    "isi operator & jam",
    out.map((r) => lama.get(String(r.baris)) ?? null),
    out,
  ).catch(() => undefined);
  return out.length;
}

