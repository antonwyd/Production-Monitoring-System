import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { bacaInduk, dataInduk } from "@/lib/planIndukData";
import { dataKapasitas } from "@/lib/kapasitasData";
import { lihatMolding, lihatPress } from "@/lib/features";
import { planVsActual } from "@/lib/ppic/aktual";
import { routingCsv, routingDariInduk } from "@/lib/ppic/routing";
import { laporanManpower } from "@/lib/ppic/manpowerData";
import { manpowerCsv } from "@/lib/ppic/manpowerEkspor";
import type { SectionInduk } from "@/lib/planInduk";
import {
  laporanCsv,
  laporanPdf,
  laporanXlsx,
  namaFile,
  nomorLaporan,
} from "@/lib/ppic/laporan";
import {
  indukPdf,
  indukXlsx,
  kapasitasPdf,
  kapasitasXlsx,
  type DataKap,
} from "@/lib/ppic/ekspor";

const FILES = [
  "plan-induk.xlsx",
  "plan-induk.pdf",
  "kapasitas.xlsx",
  "kapasitas.pdf",
  "laporan.xlsx",
  "laporan.pdf",
  "laporan.csv",
  "routing.csv",
  "manpower.csv",
];

/** GET /api/ppic/unduh/plan-induk.xlsx|.pdf?bulan=YYYY-MM, /api/ppic/unduh/kapasitas.xlsx|.pdf */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ file: string }> },
) {
  return handle(async () => {
    const session = await requireApiRole([
      "leader",
      "manager",
      "admin",
      "ppic",
    ]);
    const { file } = await ctx.params;
    if (!FILES.includes(file)) throw new HttpError(404, "File tidak dikenal.");
    const pdf = file.endsWith(".pdf");
    const bq = new URL(req.url).searchParams.get("bulan");
    const bulanQ =
      bq && /^\d{4}-\d{2}$/.test(bq) ? bq : todayJakarta().slice(0, 7);
    if (file === "routing.csv")
      return new Response(
        routingCsv(bulanQ, routingDariInduk(await bacaInduk(bulanQ))),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="Routing_Monthly_Production_Plan_${bulanQ}.csv"`,
          },
        },
      );
    if (file.startsWith("laporan") || file === "manpower.csv") {
      const { rows } = await planVsActual(bulanQ);
      const boleh = (sec: SectionInduk) =>
        (sec !== "press" || lihatPress(session.role)) &&
        (sec !== "molding" || lihatMolding(session.role));
      const vis = rows.filter((r) => boleh(r.section));
      const M = await laporanManpower(bulanQ, rows, boleh).catch(() => null);
      if (file === "manpower.csv")
        return new Response(
          manpowerCsv(bulanQ, nomorLaporan(bulanQ), M ?? { rows: [], total: {} as never, hariKerja: 0 }),
          {
            headers: {
              "Content-Type": "text/csv; charset=utf-8",
              "Content-Disposition": `attachment; filename="Production_Report_PPIC_Manpower_${bulanQ}.csv"`,
            },
          },
        );
      if (file.endsWith(".csv"))
        return new Response(laporanCsv(bulanQ, vis), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${namaFile(bulanQ, "csv")}"`,
          },
        });
      const b = pdf
        ? laporanPdf(bulanQ, vis, session.name, M)
        : await laporanXlsx(bulanQ, vis, session.name, M);
      return new Response(new Uint8Array(b), {
        headers: {
          "Content-Type": pdf
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `${pdf ? "inline" : "attachment"}; filename="${namaFile(bulanQ, pdf ? "pdf" : "xlsx")}"`,
        },
      });
    }
    let buf: Buffer;
    let name: string;
    if (file.startsWith("plan-induk")) {
      const bulan = bulanQ;
      const d = await dataInduk(bulan);
      if (!d.sel.length)
        throw new HttpError(404, `Monthly Production Plan ${bulan} belum diisi.`);
      buf = pdf
        ? indukPdf(bulan, d.sel, d.info, d.turunan)
        : await indukXlsx(bulan, d.sel, d.info, d.turunan);
      name = `Monthly_Production_Plan_${bulan}.${pdf ? "pdf" : "xlsx"}`;
    } else {
      const k = await dataKapasitas();
      const mc = (l: "kakei" | "jiki") =>
        Number(
          k.barel.bulan.find((x) => x.line === l)?.plan_mc_hari ??
            (l === "kakei" ? 150 : 82),
        );
      const d: DataKap = {
        press: lihatPress(session.role) ? k.press : [],
        molding: lihatMolding(session.role) ? k.molding.master : [],
        barelLine: [
          { nama: "Kakeishiki", mc: mc("kakei") },
          { nama: "Jiki", mc: mc("jiki") },
        ],
        barelType: k.barel.type
          .filter((t) => t.aktif)
          .map((t) => ({
            type: t.type,
            d: t.d,
            qty: t.qty_kakei ?? t.qty_jiki,
          })),
      };
      buf = pdf ? kapasitasPdf(d) : await kapasitasXlsx(d);
      name = `Kapasitas-Harian-${todayJakarta()}.${pdf ? "pdf" : "xlsx"}`;
    }
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": pdf
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `${pdf ? "inline" : "attachment"}; filename="${name}"`,
      },
    });
  });
}
