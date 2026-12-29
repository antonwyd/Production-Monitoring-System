import ExcelJS from "exceljs";
import { pcsJamMolding, pcsPerJam } from "./kapasitas";

/** Isi file master kapasitas (template dari modul PPIC). Hanya kolom isian yang dibaca, kolom rumus diabaikan. */
export type JenisKap = "press" | "molding" | "barel" | "washing";
export type KapPress = { mc: string; pcs_jam: number; jam_hari: number; catatan: string | null };
export type KapMoldingBaris = { type: string; mc: string; ct: number | null; cavity_aktif: number | null; cavity_total: number | null; pcs_jam: number; jam_hari: number; catatan: string | null };
export type KapBarelType = { type: string; d: string; qty_kakei: number | null; qty_jiki: number | null; aktif: boolean };
export type KapBarelLine = { line: "kakei" | "jiki"; mc_jam: number; jam_hari: number; catatan: string | null };
export type KapWashType = { kelompok: string; type: string; d: string; qty_busket: number | null; mesin: string | null; aktif: boolean; catatan: string | null };
export type KapWashMesin = { mesin: string; kelompok: string | null; busket_jam: number; jam_hari: number; catatan: string | null };
export type HasilBaca =
  | { jenis: "press"; press: KapPress[]; pesan: string[] }
  | { jenis: "molding"; molding: KapMoldingBaris[]; pesan: string[] }
  | { jenis: "barel"; type: KapBarelType[]; line: KapBarelLine[]; wash: { type: KapWashType[]; mesin: KapWashMesin[] } | null; pesan: string[] }
  | { jenis: "washing"; type: KapWashType[]; mesin: KapWashMesin[]; pesan: string[] };

type Cell = ExcelJS.CellValue;
function val(v: Cell): unknown {
  if (v && typeof v === "object") {
    if ("result" in v) return (v as { result: unknown }).result;
    if ("richText" in v) return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
    if ("text" in v) return (v as { text: string }).text;
  }
  return v;
}
export function str(v: Cell): string {
  const x = val(v);
  return x == null ? "" : String(x).trim();
}
export function num(v: Cell): number | null {
  const x = val(v);
  if (x == null || x === "") return null;
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  const t = String(x).trim().replace(/\s/g, "");
  if (!t) return null;
  // 1.234,5 (id) atau 1,234.5 (en) atau 1234
  const n = /,\d{1,2}$/.test(t) ? Number(t.replace(/\./g, "").replace(",", ".")) : Number(t.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
const ya = (v: Cell) => !/^(n|no|tidak|0)$/i.test(str(v));
const kodeMc = (v: Cell) => {
  const t = str(v).toUpperCase().replace(/\s/g, "");
  const m = t.match(/^(?:MC)?0*(\d{1,3})$/);
  return m ? `MC${m[1].padStart(2, "0")}` : t;
};

/** Baris data mulai baris 5 (baris 4 = judul kolom). Berhenti setelah 30 baris kosong berturut-turut. */
function baris(ws: ExcelJS.Worksheet, isi: (r: ExcelJS.Row) => boolean, f: (r: ExcelJS.Row, n: number) => void) {
  let kosong = 0;
  for (let n = 5; n <= Math.max(ws.rowCount, 5) && kosong < 30; n++) {
    const r = ws.getRow(n);
    if (!isi(r)) {
      kosong++;
      continue;
    }
    kosong = 0;
    f(r, n);
  }
}

function sheet(wb: ExcelJS.Workbook, nama: string): ExcelJS.Worksheet | null {
  return wb.worksheets.find((w) => w.name.trim().toLowerCase() === nama.toLowerCase()) ?? null;
}

export async function bacaKapasitas(buf: ArrayBuffer): Promise<HasilBaca> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const pesan: string[] = [];

  const sMold = sheet(wb, "Molding");
  if (sMold) {
    const out: KapMoldingBaris[] = [];
    const seen = new Set<string>();
    baris(
      sMold,
      (r) => !!str(r.getCell(1).value),
      (r, n) => {
        const type = str(r.getCell(1).value);
        const mc = str(r.getCell(2).value) ? kodeMc(r.getCell(2).value) : "";
        const ct = num(r.getCell(3).value);
        const ca = num(r.getCell(4).value);
        const cTot = num(r.getCell(5).value);
        const manual = num(r.getCell(6).value);
        const per = num(r.getCell(7).value);
        const jam = num(r.getCell(9).value);
        if (!mc) return; // type tanpa MC = belum diisi, dilewati
        const pj = manual ? pcsPerJam(manual, per) : pcsJamMolding(ct, ca ?? undefined);
        if (!pj) return void pesan.push(`Baris ${n} (${type} ${mc}): isi cycle time + cavity aktif, atau kapasitas manual.`);
        const k = `${type.toUpperCase()}|${mc}`;
        if (seen.has(k)) return void pesan.push(`Baris ${n}: ${type} di ${mc} dobel, baris ini dilewati.`);
        seen.add(k);
        out.push({ type, mc, ct, cavity_aktif: ca, cavity_total: cTot, pcs_jam: Math.round(pj * 100) / 100, jam_hari: jam && jam > 0 ? jam : 24, catatan: str(r.getCell(11).value) || null });
      },
    );
    return { jenis: "molding", molding: out, pesan };
  }

  const sPress = sheet(wb, "Press");
  if (sPress) {
    const out: KapPress[] = [];
    baris(
      sPress,
      (r) => /^(MC)?\s*\d+$/i.test(str(r.getCell(1).value)),
      (r, n) => {
        const mc = kodeMc(r.getCell(1).value);
        const pj = pcsPerJam(num(r.getCell(4).value), num(r.getCell(5).value));
        const jam = num(r.getCell(7).value);
        if (!pj) return void pesan.push(`Baris ${n} (${mc}): kapasitas kosong, dilewati.`);
        if (!jam || jam <= 0 || jam > 24) return void pesan.push(`Baris ${n} (${mc}): jam kerja per hari harus 1–24.`);
        out.push({ mc, pcs_jam: Math.round(pj * 100) / 100, jam_hari: jam, catatan: str(r.getCell(9).value) || null });
      },
    );
    return { jenis: "press", press: out, pesan };
  }

  const sBarel = sheet(wb, "Barrel");
  if (sBarel) {
    const type: KapBarelType[] = [];
    baris(
      sBarel,
      (r) => !!str(r.getCell(1).value),
      (r) => {
        type.push({ type: str(r.getCell(1).value), d: str(r.getCell(2).value).toUpperCase(), qty_kakei: num(r.getCell(3).value), qty_jiki: num(r.getCell(4).value), aktif: ya(r.getCell(5).value) });
      },
    );
    const line: KapBarelLine[] = [];
    const sl = sheet(wb, "Barrel Line");
    if (sl)
      baris(
        sl,
        (r) => !!str(r.getCell(1).value),
        (r, n) => {
          const nm = str(r.getCell(1).value).toLowerCase();
          const l = nm.startsWith("kakei") ? "kakei" : nm.startsWith("jiki") ? "jiki" : null;
          const mj = pcsPerJam(num(r.getCell(2).value), num(r.getCell(3).value));
          const jam = num(r.getCell(5).value);
          if (!l) return void pesan.push(`Barrel Line baris ${n}: line "${str(r.getCell(1).value)}" tidak dikenal (Kakeishiki / Jiki).`);
          if (!mj || !jam) return void pesan.push(`Barrel Line baris ${n}: kapasitas atau jam kerja kosong.`);
          line.push({ line: l, mc_jam: Math.round(mj * 1000) / 1000, jam_hari: jam, catatan: str(r.getCell(7).value) || null });
        },
      );
    return { jenis: "barel", type, line, wash: bacaWash(wb), pesan };
  }

  const w = bacaWash(wb);
  if (w) return { jenis: "washing", ...w, pesan };

  throw new Error("File tidak dikenali. Pakai template master kapasitas dari halaman ini (sheet Press, Molding, Barrel, atau Washing).");
}

function bacaWash(wb: ExcelJS.Workbook): { type: KapWashType[]; mesin: KapWashMesin[] } | null {
  const sWash = sheet(wb, "Washing");
  {
    if (!sWash) return null;
    const type: KapWashType[] = [];
    baris(
      sWash,
      (r) => !!str(r.getCell(2).value),
      (r) => {
        type.push({
          kelompok: str(r.getCell(1).value) || "Metal",
          type: str(r.getCell(2).value),
          d: str(r.getCell(3).value).toUpperCase(),
          qty_busket: num(r.getCell(4).value),
          mesin: str(r.getCell(5).value) || null,
          aktif: ya(r.getCell(6).value),
          catatan: str(r.getCell(7).value) || null,
        });
      },
    );
    const mesin: KapWashMesin[] = [];
    const sm = sheet(wb, "Washing Mesin");
    if (sm)
      baris(
        sm,
        (r) => !!str(r.getCell(1).value),
        (r) => {
          const bj = pcsPerJam(num(r.getCell(3).value), num(r.getCell(4).value));
          const jam = num(r.getCell(6).value);
          if (!bj || !jam) return; // mesin belum diisi kapasitas
          mesin.push({ mesin: str(r.getCell(1).value), kelompok: str(r.getCell(2).value) || null, busket_jam: Math.round(bj * 1000) / 1000, jam_hari: jam, catatan: str(r.getCell(8).value) || null });
        },
      );
    return { type, mesin };
  }
}

