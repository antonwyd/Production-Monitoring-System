// Baca file Excel plan PPIC Press (format "Planning Produksi Press <Bulan> <Tahun>"). Hanya di server.
import ExcelJS from "exceljs";
import { kodeMc, normType } from "./logic";

export type PlanRow = { mc: string; type: string; label: string; harian: Record<string, number> };
export type ParsedPlan = { bulan: string; rows: PlanRow[]; warnings: string[]; pic?: string; tanggalRevisi?: string };

const iso = (d: Date) => d.toISOString().slice(0, 10);

function cellValue(v: ExcelJS.CellValue): { num: number | null; text: string; date: Date | null; broken: boolean } {
  if (v == null) return { num: null, text: "", date: null, broken: false };
  if (v instanceof Date) return { num: null, text: "", date: v, broken: false };
  if (typeof v === "number") return { num: v, text: String(v), date: null, broken: false };
  if (typeof v === "string") {
    const n = Number(v.replace(/[.,](?=\d{3}\b)/g, ""));
    return { num: v.trim() !== "" && Number.isFinite(n) ? n : null, text: v, date: null, broken: false };
  }
  if (typeof v === "object") {
    if ("formula" in v || "sharedFormula" in v) {
      const r = (v as { result?: unknown }).result;
      if (typeof r === "number") return { num: r, text: String(r), date: null, broken: false };
      if (r instanceof Date) return { num: null, text: "", date: r, broken: false };
      return { num: null, text: "", date: null, broken: r == null || typeof r === "object" };
    }
    if ("richText" in v) {
      const t = (v as ExcelJS.CellRichTextValue).richText.map((x) => x.text).join("");
      return cellValue(t);
    }
    if ("text" in v) return cellValue(String((v as { text: unknown }).text));
  }
  return { num: null, text: String(v), date: null, broken: false };
}

/** Baca Excel plan PPIC: cari baris tanggal, lalu baris "Plan" per MC. */
export async function parsePlanXlsx(buf: ArrayBuffer | Buffer): Promise<ParsedPlan> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as ArrayBuffer);
  const warnings: string[] = [];
  for (const ws of wb.worksheets) {
    // 1) Baris header tanggal: baris dengan >= 20 sel bertipe tanggal.
    let headerRow = 0;
    const dateCols = new Map<number, string>();
    ws.eachRow((row, r) => {
      if (headerRow) return;
      const found = new Map<number, string>();
      row.eachCell((c, col) => {
        const v = cellValue(c.value);
        if (v.date) found.set(col, iso(v.date));
      });
      if (found.size >= 20) {
        headerRow = r;
        found.forEach((d, col) => dateCols.set(col, d));
      }
    });
    if (!headerRow) continue;
    // Bulan = bulan yang paling banyak muncul di header (kolom 1 Des di file Nov diabaikan).
    const cnt = new Map<string, number>();
    dateCols.forEach((d) => cnt.set(d.slice(0, 7), (cnt.get(d.slice(0, 7)) ?? 0) + 1));
    const bulan = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const luar = [...dateCols.values()].filter((d) => !d.startsWith(bulan));
    if (luar.length) warnings.push(`Kolom tanggal di luar bulan ${bulan} diabaikan: ${luar.join(", ")}.`);

    let pic: string | undefined;
    let tanggalRevisi: string | undefined;
    ws.eachRow((row) => {
      row.eachCell((c, col) => {
        const t = cellValue(c.value).text.trim().toLowerCase();
        const next = row.getCell(col + 1).value;
        if (t.startsWith("pic")) pic = cellValue(next).text.trim() || pic;
        if (t.startsWith("date")) {
          const d = cellValue(next).date;
          if (d) tanggalRevisi = iso(d);
        }
      });
    });

    const rows: PlanRow[] = [];
    let lastLabel = "";
    ws.eachRow((row, r) => {
      if (r <= headerRow) return;
      let label = "";
      let isPlan = false;
      for (let col = 1; col <= 4; col++) {
        const t = cellValue(row.getCell(col).value).text.trim();
        if (/^plan$/i.test(t)) isPlan = true;
        else if (kodeMc(t)) label = t;
      }
      if (label) lastLabel = label;
      if (!isPlan) return;
      const lbl = label || lastLabel;
      const mc = kodeMc(lbl);
      if (!mc) {
        warnings.push(`Baris ${r}: nomor MC tidak ditemukan, dilewati.`);
        return;
      }
      const harian: Record<string, number> = {};
      dateCols.forEach((d, col) => {
        if (!d.startsWith(bulan)) return;
        const v = cellValue(row.getCell(col).value);
        if (v.broken) warnings.push(`${mc} tanggal ${d}: sel berisi rumus/link yang tidak terbaca, dianggap 0.`);
        else if (v.num == null && v.text.trim()) warnings.push(`${mc} tanggal ${d}: "${v.text}" bukan angka, dianggap 0.`);
        harian[d] = Math.max(0, Math.round(v.num ?? 0));
      });
      if (rows.some((x) => x.mc === mc)) warnings.push(`${mc} muncul lebih dari sekali; baris ${r} dijumlahkan.`);
      const ada = rows.find((x) => x.mc === mc);
      if (ada) for (const [d, q] of Object.entries(harian)) ada.harian[d] = (ada.harian[d] ?? 0) + q;
      else rows.push({ mc, type: normType(lbl), label: lbl, harian });
    });
    if (rows.length) return { bulan, rows, warnings, pic, tanggalRevisi };
  }
  throw new Error("Format file tidak dikenali: tidak ada baris tanggal (1-31) dan baris 'Plan' per MC.");
}

