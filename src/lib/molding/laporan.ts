import "server-only";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatDateId, nowJakarta } from "../dates";
import { hariKerjaNormal, indukHarian } from "../kapasitas";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "../logo";
import { hitung, type StatusPva } from "../ppic/aktual";
import { STATUS_PVA } from "../ppic/laporan";
import type { RingkasMc } from "../press/logic";
import type { MasalahLengkap } from "../press/pdca";
import {
  C,
  DEC1,
  INT,
  PCT,
  cell,
  head,
  heading,
  kop,
  namaBulan,
  pageSetup,
  pctRules,
  tile,
} from "../xlsxPremium";
import type { RekapType, StokType } from "./logic";

// Production Report MOLDING: satu sumber angka untuk halaman pratinjau, Excel, PDF, dan CSV.
// Angka diambil dari dashboard Molding (target harian = kapasitas 100%) + Monthly Production Plan PPIC.
// Quality (NG) tidak dimasukkan: Molding tidak mencatat NG (keputusan 22 Des).

export type Modul = {
  nama: "MOLDING" | "PRESS";
  label: "Molding" | "Press";
  kode: "MLD" | "PRS";
  /** Press mencatat material masuk, jadi NG (kg) bisa dihitung; Molding tidak. */
  ng: boolean;
  tanpaKap: string;
  /** Tujuan kirim hasil. */
  tujuan: "QA" | "Barrel";
};
export const MODUL_MOLDING: Modul = {
  nama: "MOLDING",
  label: "Molding",
  kode: "MLD",
  ng: false,
  tujuan: "QA",
  tanpaKap:
    "MC aktif belum punya type di menu Type per MC, jadi kapasitasnya belum terhitung.",
};
export const MODUL_PRESS: Modul = {
  nama: "PRESS",
  label: "Press",
  kode: "PRS",
  ng: true,
  tujuan: "Barrel",
  tanpaKap:
    "MC aktif belum punya kapasitas (pcs/jam) di PPIC > Kapasitas, jadi targetnya 0.",
};

export type LaporanMolding = {
  modul: Modul;
  bulan: string;
  sd: string;
  ringkas: {
    induk: number;
    indukSd: number | null;
    actual: number;
    achSd: number | null;
    gapSd: number | null;
    achBulan: number | null;
    sisa: number | null;
    hariKerjaSisa: number;
    perluPerHari: number | null;
    status: StatusPva;
    kapBulan: number;
    kapSd: number;
    achKap: number | null;
    jamNormal: number;
    jamOt: number;
    mcAktif: number;
    mcTanpaType: number;
    ngKg: number | null;
    hariData: number;
    stokAwal: number;
    kirim: number;
    stokAkhir: number;
  };
  mc: {
    kode: string;
    jenis: string | null;
    type: string;
    kapSd: number;
    actual: number;
    ach: number | null;
    jamNormal: number;
    jamOt: number;
    hariLoss: number;
    hariMati: number;
    tanpaPenyebab: number;
    ngKg: number | null;
  }[];
  type: {
    type: string;
    mc: string;
    kapSd: number;
    actual: number;
    ach: number | null;
    kirim: number | null;
    stok: number | null;
  }[];
  loss: {
    tanggal: string;
    mc: string;
    type: string | null;
    kap: number;
    actual: number;
    kurang: number;
    mati: boolean;
    penyebab: string | null;
  }[];
  pdca: {
    id: number;
    judul: string;
    mc: string;
    kategori: string | null;
    mulai: string;
    akar: string | null;
    tindakan: string;
    pic: string | null;
    target: string | null;
    status: "Open" | "Close";
  }[];
};

/** Susun laporan dari data dashboard (fungsi murni, dites). */
export function susunLaporan(x: {
  bulan: string;
  sd: string;
  days: string[];
  induk: number;
  rows: RingkasMc[];
  types: RekapType[];
  stok: Pick<StokType, "type" | "awal" | "kirim" | "akhir">[];
  masalah: MasalahLengkap[];
  modul?: Modul;
  kerja?: (d: string) => boolean;
}): LaporanMolding {
  const { bulan, sd, days, induk, rows, types, stok } = x;
  const kerja = x.kerja ?? hariKerjaNormal;
  const actual = rows.reduce((a, r) => a + r.actualSd, 0);
  const kapSd = rows.reduce((a, r) => a + r.planSd, 0);
  const kapBulan = rows.reduce((a, r) => a + r.planBulan, 0);
  const iH = indukHarian(induk, days, kerja);
  const indukSd = induk
    ? days.reduce((a, t, i) => a + (t <= sd ? iH[i] : 0), 0)
    : null;
  const hks = days.filter((d) => d > sd && kerja(d)).length;
  const adaData = rows.some((r) =>
    r.hari.some((h) => h.actual != null && h.tanggal <= sd),
  );
  const h = hitung({
    induk,
    planSd: indukSd,
    actual: adaData ? actual : null,
    hariKerjaSisa: hks,
  });
  const hariData = new Set(
    rows.flatMap((r) =>
      r.hari
        .filter((d) => d.actual != null && d.tanggal <= sd)
        .map((d) => d.tanggal),
    ),
  ).size;
  const S = new Map(stok.map((s) => [s.type, s]));
  const kodeMc = new Map(rows.map((r) => [r.mesin.id, r.mesin.kode]));
  return {
    modul: x.modul ?? MODUL_MOLDING,
    bulan,
    sd,
    ringkas: {
      induk,
      indukSd,
      actual,
      achSd: h.achSd,
      gapSd: h.gapSd,
      achBulan: h.achBulan,
      sisa: h.sisa,
      hariKerjaSisa: hks,
      perluPerHari: h.perluPerHari,
      status: h.status,
      kapBulan,
      kapSd,
      achKap: kapSd ? actual / kapSd : null,
      jamNormal: rows.reduce((a, r) => a + r.jamNormal, 0),
      jamOt: rows.reduce((a, r) => a + r.jamOt, 0),
      mcAktif: rows.filter((r) => r.mesin.aktif).length,
      mcTanpaType: rows.filter((r) => r.mesin.aktif && !r.planBulan).length,
      ngKg: rows.some((r) => r.ngKg != null)
        ? rows.reduce((a, r) => a + (r.ngKg ?? 0), 0)
        : null,
      hariData,
      stokAwal: stok.reduce((a, s) => a + s.awal, 0),
      kirim: stok.reduce((a, s) => a + s.kirim, 0),
      stokAkhir: stok.reduce((a, s) => a + s.akhir, 0),
    },
    mc: rows.map((r) => ({
      kode: r.mesin.kode,
      jenis: r.mesin.jenis ?? null,
      type: r.type || "-",
      kapSd: r.planSd,
      actual: r.actualSd,
      ach: r.planSd ? r.actualSd / r.planSd : null,
      jamNormal: r.jamNormal,
      jamOt: r.jamOt,
      hariLoss: r.hariLoss,
      hariMati: r.hariMati,
      tanpaPenyebab: r.tanpaPenyebab,
      ngKg: r.ngKg,
    })),
    type: types.map((t) => ({
      type: t.type,
      mc: t.mc.join(", "),
      kapSd: t.planSd,
      actual: t.actual,
      ach: t.planSd ? t.actual / t.planSd : null,
      kirim: S.get(t.type)?.kirim ?? null,
      stok: S.get(t.type)?.akhir ?? null,
    })),
    loss: rows
      .flatMap((r) =>
        r.hari
          .filter(
            (d) =>
              d.tanggal <= sd &&
              d.actual != null &&
              (d.status === "loss" || d.mati),
          )
          .map((d) => ({
            tanggal: d.tanggal,
            mc: r.mesin.kode,
            type: d.type,
            kap: d.plan,
            actual: d.actual ?? 0,
            kurang: Math.max(0, d.plan - (d.actual ?? 0)),
            mati: d.mati,
            penyebab: d.penyebab,
          })),
      )
      .sort((a, b) =>
        a.tanggal === b.tanggal
          ? a.mc.localeCompare(b.mc)
          : a.tanggal < b.tanggal
            ? -1
            : 1,
      ),
    pdca: x.masalah
      .filter(
        (m) =>
          m.status === "open" ||
          (m.tanggal_mulai ?? "").startsWith(bulan) ||
          (m.ditutup_pada ?? "").startsWith(bulan),
      )
      .map((m) => ({
        id: m.id,
        judul: m.judul,
        mc: m.mesin_id ? (kodeMc.get(m.mesin_id) ?? `#${m.mesin_id}`) : "-",
        kategori: m.kategori_4m,
        mulai: m.tanggal_mulai,
        akar: m.akar_masalah,
        tindakan:
          m.tindakan.map((t) => t.tindakan).join("; ") ||
          m.plan_tindakan ||
          "-",
        pic: m.pic ?? m.tindakan.find((t) => t.pic)?.pic ?? null,
        target: m.target_selesai,
        status: m.status === "close" ? "Close" : "Open",
      })),
  };
}

export const nomorMolding = (sd: string, kode = "MLD") =>
  `${kode}/PR/${sd.replace(/-/g, "")}`;
export const nomorLap = (L: LaporanMolding) => nomorMolding(L.sd, L.modul.kode);
export const namaFileLap = (L: LaporanMolding, ext: string) =>
  `Production_Report_${L.modul.nama}_${L.sd}.${ext}`;
export const namaFileMolding = (sd: string, ext: string) =>
  `Production_Report_MOLDING_${sd}.${ext}`;
const dibuat = () =>
  `${formatDateId(nowJakarta().slice(0, 10))} ${nowJakarta().slice(11, 16)} WIB`;
const rp = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "-"
    : Math.round(v).toLocaleString("id-ID");
const pc = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "-"
    : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

/** Kalimat analisis langsung dari angka, tanpa menebak penyebab. */
/** Ringkasan loss per MC (laporan): hari loss, MC mati, total kurang, penyebab
 *  terbanyak. Rincian per hari tetap di L.loss (Excel sheet & CSV). */
export function ringkasLoss(L: LaporanMolding) {
  const m = new Map<
    string,
    {
      mc: string;
      hari: number;
      mati: number;
      kurang: number;
      kosong: number;
      sebab: Map<string, number>;
      tgl: string[];
    }
  >();
  for (const l of L.loss) {
    const g = m.get(l.mc) ?? {
      mc: l.mc,
      hari: 0,
      mati: 0,
      kurang: 0,
      kosong: 0,
      sebab: new Map<string, number>(),
      tgl: [] as string[],
    };
    g.hari++;
    if (l.mati) g.mati++;
    g.kurang += l.kurang;
    g.tgl.push(l.tanggal);
    if (l.penyebab) g.sebab.set(l.penyebab, (g.sebab.get(l.penyebab) ?? 0) + 1);
    else g.kosong++;
    m.set(l.mc, g);
  }
  return [...m.values()]
    .map((g) => {
      const top = [...g.sebab.entries()].sort((a, b) => b[1] - a[1]);
      return {
        mc: g.mc,
        hari: g.hari,
        mati: g.mati,
        kurang: g.kurang,
        belumDiisi: g.kosong,
        penyebab: top.length
          ? top
              .slice(0, 2)
              .map(([k, n]) => `${k} (${n}x)`)
              .join("; ") + (top.length > 2 ? `; +${top.length - 2} lain` : "")
          : null,
        dari: g.tgl.sort()[0],
        sampai: g.tgl[g.tgl.length - 1],
      };
    })
    .sort((a, b) => b.kurang - a.kurang || a.mc.localeCompare(b.mc));
}

export function analisisMolding(L: LaporanMolding): string[] {
  const R = L.ringkas;
  const out: string[] = [];
  if (!R.induk)
    out.push(
      `Monthly Production Plan ${L.modul.label} bulan ini belum diisi PPIC, jadi pencapaian bulanan belum bisa dihitung.`,
    );
  else if (R.achSd == null)
    out.push(
      `Monthly Production Plan ${rp(R.induk)} pcs, belum ada input hasil ${L.modul.label} s/d ${formatDateId(L.sd)}.`,
    );
  else
    out.push(
      `Result ${rp(R.actual)} pcs = ${pc(R.achSd)} dari Monthly Production Plan s/d ${formatDateId(L.sd)} (${rp(R.indukSd)} pcs)` +
        (R.gapSd! > 0
          ? `, kurang ${rp(R.gapSd)} pcs.`
          : `, lebih ${rp(-R.gapSd!)} pcs.`) +
        (R.perluPerHari
          ? ` Perlu ${rp(R.perluPerHari)} pcs per hari kerja (${R.hariKerjaSisa} hari) untuk mencapai Monthly Production Plan ${rp(R.induk)} pcs.`
          : ""),
    );
  if (R.kapSd)
    out.push(
      `Result vs kapasitas 100% type yang jalan s/d ${formatDateId(L.sd)}: ${pc(R.achKap)} (${rp(R.actual)} dari ${rp(R.kapSd)} pcs).`,
    );
  if (R.mcTanpaType) out.push(`${R.mcTanpaType} ${L.modul.tanpaKap}`);
  const loss = L.mc
    .filter((m) => m.hariLoss > 0)
    .sort((a, b) => a.actual - a.kapSd - (b.actual - b.kapSd));
  if (loss.length)
    out.push(
      `MC di bawah kapasitas: ${loss
        .slice(0, 5)
        .map((m) => `${m.kode} (${m.hariLoss} hari)`)
        .join(", ")}${loss.length > 5 ? `, +${loss.length - 5} MC` : ""}.`,
    );
  const tp = L.mc.reduce((a, m) => a + m.tanpaPenyebab, 0);
  if (tp) out.push(`${tp} hari loss belum diisi penyebabnya di Input Hasil.`);
  const open = L.pdca.filter((p) => p.status === "Open").length;
  if (open) out.push(`${open} masalah PDCA masih Open.`);
  return out;
}

/* ---------------- Excel ---------------- */

export async function moldingXlsx(
  L: LaporanMolding,
  oleh: string,
): Promise<Buffer> {
  const R = L.ringkas;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Production Monitoring System";
  const ws = wb.addWorksheet("Ringkasan", {
    views: [{ showGridLines: false }],
  });
  const last = 13;
  ws.columns = [
    { width: 2 },
    ...Array.from({ length: 12 }, () => ({ width: 12 })),
  ];
  kop(
    wb,
    ws,
    `Production Report ${L.modul.nama}`,
    `${namaBulan(L.bulan)} · data s/d ${formatDateId(L.sd)}`,
    [
      ["No.", nomorLap(L)],
      ["Dibuat", dibuat()],
      ["Oleh", oleh],
    ],
    last,
    L.modul.label,
  );
  heading(ws, 7, 2, last, "1. Summary");
  tile(
    ws,
    8,
    2,
    4,
    "Result s/d",
    R.actual,
    INT,
    `Monthly Production Plan s/d ${rp(R.indukSd)}`,
  );
  tile(
    ws,
    8,
    5,
    7,
    "Ach. vs Monthly Production Plan s/d",
    R.achSd,
    PCT,
    `Gap ${rp(R.gapSd)} pcs`,
  );
  tile(
    ws,
    8,
    8,
    10,
    "Ach. vs kapasitas s/d",
    R.achKap,
    PCT,
    `Kapasitas s/d ${rp(R.kapSd)}`,
  );
  tile(
    ws,
    8,
    11,
    13,
    "Stok akhir",
    R.stokAkhir,
    INT,
    `Kirim ${L.modul.tujuan} ${rp(R.kirim)}`,
  );
  // Tabel angka dengan rumus supaya bisa ditelusuri.
  const K: [string, ExcelJS.CellValue, string?][] = [
    ["Monthly Production Plan (bulan)", R.induk || null, INT],
    ["Monthly Production Plan s/d", R.indukSd == null ? null : Math.round(R.indukSd), INT],
    ["Result s/d", R.actual, INT],
    [
      "Ach. s/d",
      R.achSd == null ? null : { formula: "D15/D14", result: R.achSd },
      PCT,
    ],
    [
      "Gap s/d",
      R.gapSd == null ? null : { formula: "D14-D15", result: R.gapSd },
      INT,
    ],
    [
      "Ach. bulan",
      R.achBulan == null ? null : { formula: "D15/D13", result: R.achBulan },
      PCT,
    ],
    [
      "Sisa ke Monthly Production Plan",
      R.sisa == null ? null : { formula: "MAX(0,D13-D15)", result: R.sisa },
      INT,
    ],
    ["Hari kerja sisa", R.hariKerjaSisa, INT],
    [
      "Perlu / hari",
      R.perluPerHari == null
        ? null
        : { formula: "D19/D20", result: R.perluPerHari },
      INT,
    ],
    ["Kapasitas s/d (100%)", Math.round(R.kapSd), INT],
    ["Kapasitas bulan", Math.round(R.kapBulan), INT],
    ["Jam jalan normal / OT", `${rp(R.jamNormal)} / ${rp(R.jamOt)} jam`],
    ["MC aktif", R.mcAktif, INT],
    ["Hari dengan data", R.hariData, INT],
    ["Status", STATUS_PVA[R.status]],
  ];
  heading(ws, 12, 2, 6, "Angka");
  K.forEach(([k, v, f], i) => {
    ws.mergeCells(13 + i, 2, 13 + i, 3);
    cell(ws.getCell(13 + i, 2), k, undefined, { left: true });
    cell(ws.getCell(13 + i, 4), v, f, { bold: true });
  });
  let y = 13 + K.length + 1;
  heading(ws, y, 2, last, "4. Analisis");
  y++;
  for (const t of analisisMolding(L)) {
    ws.mergeCells(y, 2, y, last);
    cell(ws.getCell(y, 2), `• ${t}`, undefined, { left: true, wrap: true });
    ws.getRow(y).height = 18;
    y++;
  }
  y++;
  heading(ws, y, 2, last, "Pengesahan");
  y++;
  [
    ["Prepared by", oleh],
    ["Checked by", ""],
    ["Approved by", ""],
  ].forEach(([k, v], i) => {
    const c0 = 2 + i * 4;
    ws.mergeCells(y, c0, y, c0 + 2);
    ws.mergeCells(y + 1, c0, y + 3, c0 + 2);
    ws.mergeCells(y + 4, c0, y + 4, c0 + 2);
    cell(ws.getCell(y, c0), k, undefined, { bold: true });
    ws.getCell(y + 1, c0).border = {
      bottom: { style: "thin", color: { argb: `FF${C.line}` } },
    };
    cell(ws.getCell(y + 4, c0), v || "(nama & tanggal)", undefined, {
      hex: v ? undefined : C.faint,
    });
  });
  pageSetup(ws, `${nomorLap(L)} · Ringkasan`);

  const tabel = (
    nama: string,
    judul: string,
    H: string[],
    W: number[],
    rows: ExcelJS.CellValue[][],
    fmt: (string | undefined)[],
    pctCol?: number,
  ) => {
    const s = wb.addWorksheet(nama, {
      views: [{ showGridLines: false, state: "frozen", ySplit: 7 }],
    });
    s.columns = [{ width: 2 }, ...W.map((w) => ({ width: w }))];
    kop(
      wb,
      s,
      `Production Report ${L.modul.nama}`,
      `${judul} · s/d ${formatDateId(L.sd)}`,
      [["No.", nomorLap(L)]],
      H.length + 1,
      L.modul.label,
    );
    H.forEach((h, i) => head(s.getCell(7, i + 2), h, fmt[i] === undefined));
    s.getRow(7).height = 28;
    rows.forEach((r, j) =>
      r.forEach((v, i) =>
        cell(s.getCell(8 + j, i + 2), v, fmt[i], {
          left: fmt[i] === undefined,
          wrap: fmt[i] === undefined,
        }),
      ),
    );
    if (!rows.length)
      cell(s.getCell(8, 2), "Tidak ada data.", undefined, {
        left: true,
        hex: C.muted,
      });
    if (pctCol && rows.length)
      pctRules(
        s,
        `${String.fromCharCode(65 + pctCol)}8:${String.fromCharCode(65 + pctCol)}${7 + rows.length}`,
      );
    pageSetup(s, `${nomorLap(L)} · ${judul}`);
  };
  tabel(
    "Performa MC",
    "2. Performance per MC",
    [
      "MC",
      "Mesin",
      "Type",
      "Kapasitas s/d",
      "Result s/d",
      "Ach.",
      "Jam normal",
      "Jam OT",
      "Hari loss",
      "Hari mati",
      "Penyebab kosong",
      ...(L.modul.ng ? ["NG material (kg)"] : []),
    ],
    [8, 12, 18, 14, 14, 9, 11, 9, 9, 9, 12, 13],
    L.mc.map((m, j) => [
      m.kode,
      m.jenis,
      m.type,
      Math.round(m.kapSd),
      Math.round(m.actual),
      m.kapSd ? { formula: `F${8 + j}/E${8 + j}`, result: m.ach ?? 0 } : null,
      m.jamNormal,
      m.jamOt,
      m.hariLoss,
      m.hariMati,
      m.tanpaPenyebab,
      ...(L.modul.ng
        ? [m.ngKg == null ? null : Math.round(m.ngKg * 10) / 10]
        : []),
    ]),
    [
      undefined,
      undefined,
      undefined,
      INT,
      INT,
      PCT,
      INT,
      INT,
      INT,
      INT,
      INT,
      DEC1,
    ],
    6,
  );
  tabel(
    "Per Type",
    "Performance per type",
    [
      "Type",
      "MC",
      "Kapasitas s/d",
      "Result s/d",
      "Ach.",
      `Kirim ${L.modul.tujuan} (bulan)`,
      "Stok akhir",
    ],
    [18, 22, 14, 14, 9, 15, 13],
    L.type.map((t, j) => [
      t.type,
      t.mc || "-",
      Math.round(t.kapSd),
      Math.round(t.actual),
      t.kapSd ? { formula: `E${8 + j}/D${8 + j}`, result: t.ach ?? 0 } : null,
      t.kirim,
      t.stok,
    ]),
    [undefined, undefined, INT, INT, PCT, INT, INT],
    5,
  );
  tabel(
    "Loss per MC",
    "3. Loss / downtime per MC (ringkasan)",
    [
      "MC",
      "Hari loss",
      "MC mati (hari)",
      "Total kurang",
      "Penyebab terbanyak",
      "Belum diisi",
    ],
    [8, 11, 14, 15, 50, 12],
    ringkasLoss(L).map((g) => [
      g.mc,
      g.hari,
      g.mati,
      Math.round(g.kurang),
      g.penyebab ?? "(belum diisi)",
      g.belumDiisi,
    ]),
    [undefined, INT, INT, INT, undefined, INT],
  );
  tabel(
    "Loss & Downtime",
    "3. Loss / downtime per hari",
    [
      "Tanggal",
      "MC",
      "Type",
      "Kapasitas",
      "Result",
      "Kurang",
      "MC mati",
      "Penyebab",
    ],
    [12, 8, 18, 13, 13, 13, 9, 40],
    L.loss.map((l) => [
      formatDateId(l.tanggal),
      l.mc,
      l.type ?? "-",
      Math.round(l.kap),
      Math.round(l.actual),
      Math.round(l.kurang),
      l.mati ? "Ya" : "",
      l.penyebab ?? "(belum diisi)",
    ]),
    [undefined, undefined, undefined, INT, INT, INT, undefined, undefined],
  );
  tabel(
    "PDCA",
    "4. Analysis (CA / PA)",
    [
      "No",
      "Masalah",
      "MC",
      "4M",
      "Mulai",
      "Akar masalah",
      "Tindakan (CA/PA)",
      "PIC",
      "Target",
      "Status",
    ],
    [6, 28, 8, 10, 12, 28, 36, 14, 12, 9],
    L.pdca.map((p) => [
      p.id,
      p.judul,
      p.mc,
      p.kategori ?? "-",
      formatDateId(p.mulai),
      p.akar ?? "-",
      p.tindakan,
      p.pic ?? "-",
      p.target ? formatDateId(p.target) : "-",
      p.status,
    ]),
    [
      INT,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/* ---------------- CSV (per MC, untuk olah data) ---------------- */

export function moldingCsv(L: LaporanMolding): string {
  const H = [
    "no_laporan",
    "bulan",
    "data_sd",
    "mc",
    "mesin",
    "type",
    "kapasitas_sd",
    "result_sd",
    "ach",
    "jam_normal",
    "jam_ot",
    "hari_loss",
    "hari_mati",
    "penyebab_kosong",
    ...(L.modul.ng ? ["ng_kg"] : []),
  ];
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = L.mc.map((m) =>
    [
      nomorLap(L),
      L.bulan,
      L.sd,
      m.kode,
      m.jenis ?? "",
      m.type,
      Math.round(m.kapSd),
      Math.round(m.actual),
      m.ach == null ? "" : m.ach.toFixed(4),
      m.jamNormal,
      m.jamOt,
      m.hariLoss,
      m.hariMati,
      m.tanpaPenyebab,
      ...(L.modul.ng ? [m.ngKg == null ? "" : m.ngKg.toFixed(1)] : []),
    ]
      .map(q)
      .join(","),
  );
  const R = L.ringkas;
  lines.push(
    [
      nomorLap(L),
      L.bulan,
      L.sd,
      "TOTAL",
      "",
      "",
      Math.round(R.kapSd),
      Math.round(R.actual),
      R.achKap == null ? "" : R.achKap.toFixed(4),
      R.jamNormal,
      R.jamOt,
      "",
      "",
      "",
      ...(L.modul.ng ? [R.ngKg == null ? "" : R.ngKg.toFixed(1)] : []),
    ]
      .map(q)
      .join(","),
  );
  return "\uFEFF" + [H.join(","), ...lines].join("\r\n");
}

/* ---------------- PDF ---------------- */

type RGB = [number, number, number];
const MAROON: RGB = [155, 27, 31];
const INK: RGB = [30, 41, 59];
const MUTED: RGB = [100, 116, 139];
const warna = (a: number | null): RGB =>
  a == null
    ? MUTED
    : a >= 1
      ? [4, 120, 87]
      : a >= 0.9
        ? [180, 83, 9]
        : [190, 18, 60];

export function moldingPdf(L: LaporanMolding, oleh: string): Buffer {
  const R = L.ringkas;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const Hh = doc.internal.pageSize.getHeight();
  doc.addImage(LOGO_PNG_BASE64, "PNG", 10, 6, 10 * LOGO_RATIO, 10);
  const x0 = 10 + 10 * LOGO_RATIO + 5;
  doc
    .setFont("helvetica", "bold")
    .setFontSize(15)
    .setTextColor(...INK)
    .text(`Production Report ${L.modul.nama}`, x0, 11.5);
  doc
    .setFontSize(10)
    .setTextColor(...MAROON)
    .text(`${namaBulan(L.bulan)} · data s/d ${formatDateId(L.sd)}`, x0, 17);
  doc
    .setFont("helvetica", "normal")
    .setFontSize(8)
    .setTextColor(...MUTED);
  doc.text([`No. ${nomorLap(L)}`, `Dibuat ${dibuat()}`], W - 10, 10, {
    align: "right",
  });
  doc
    .setDrawColor(...MAROON)
    .setLineWidth(0.7)
    .line(10, 21, W - 10, 21);
  let y = 26;
  const judul = (t: string) => {
    if (y > Hh - 30) {
      doc.addPage();
      y = 14;
    }
    doc
      .setFont("helvetica", "bold")
      .setFontSize(9.5)
      .setTextColor(...INK)
      .text(t, 10, y);
    y += 2;
  };
  const tabel = (
    head: string[],
    body: (string | number)[][],
    kanan: number[],
    ach?: number[],
  ) => {
    autoTable(doc, {
      startY: y,
      margin: { left: 10, right: 10, bottom: 14 },
      styles: {
        fontSize: 7.3,
        cellPadding: 1.3,
        textColor: INK,
        lineColor: [226, 232, 240],
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: MAROON,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      head: [head],
      body: body.length
        ? body
        : [
            [
              {
                content: "Tidak ada data.",
                colSpan: head.length,
                styles: { textColor: MUTED, fontStyle: "italic" },
              } as unknown as string,
            ],
          ],
      columnStyles: Object.fromEntries(
        kanan.map((i) => [i, { halign: "right" as const }]),
      ),
      didParseCell: (h) => {
        if (h.section === "body" && ach?.includes(h.column.index)) {
          const t = String(h.cell.raw ?? "");
          const v =
            t === "-"
              ? null
              : Number(t.replace("%", "").replace(",", ".")) / 100;
          h.cell.styles.textColor = warna(v);
          h.cell.styles.fontStyle = "bold";
        }
      },
    });
    y =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 6;
  };
  judul("1. Summary");
  tabel(
    [
      "Monthly Production Plan",
      "Monthly Production Plan s/d",
      "Result s/d",
      "Ach. s/d",
      "Gap s/d",
      "Ach. bulan",
      "Perlu/hari",
      "Kapasitas s/d",
      "Ach. kapasitas",
      "Jam normal / OT",
      "Stok akhir",
      "Status",
    ],
    [
      [
        rp(R.induk || null),
        rp(R.indukSd),
        rp(R.actual),
        pc(R.achSd),
        rp(R.gapSd),
        pc(R.achBulan),
        rp(R.perluPerHari),
        rp(R.kapSd),
        pc(R.achKap),
        `${rp(R.jamNormal)} / ${rp(R.jamOt)}`,
        rp(R.stokAkhir),
        STATUS_PVA[R.status],
      ],
    ],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 10],
    [3, 8],
  );
  judul("2. Performance per MC");
  tabel(
    [
      "MC",
      "Mesin",
      "Type",
      "Kapasitas s/d",
      "Result s/d",
      "Ach.",
      "Jam normal",
      "Jam OT",
      "Hari loss",
      "Hari mati",
      "Penyebab kosong",
      ...(L.modul.ng ? ["NG (kg)"] : []),
    ],
    L.mc.map((m) => [
      m.kode,
      m.jenis ?? "-",
      m.type,
      rp(m.kapSd),
      rp(m.actual),
      pc(m.ach),
      rp(m.jamNormal),
      rp(m.jamOt),
      m.hariLoss,
      m.hariMati,
      m.tanpaPenyebab,
      ...(L.modul.ng
        ? [
            m.ngKg == null
              ? "-"
              : m.ngKg.toLocaleString("id-ID", { maximumFractionDigits: 1 }),
          ]
        : []),
    ]),
    [3, 4, 5, 6, 7, 8, 9, 10],
    [5],
  );
  judul("Performance per type");
  tabel(
    [
      "Type",
      "MC",
      "Kapasitas s/d",
      "Result s/d",
      "Ach.",
      `Kirim ${L.modul.tujuan}`,
      "Stok akhir",
    ],
    L.type.map((t) => [
      t.type,
      t.mc || "-",
      rp(t.kapSd),
      rp(t.actual),
      pc(t.ach),
      rp(t.kirim),
      rp(t.stok),
    ]),
    [2, 3, 4, 5, 6],
    [4],
  );
  judul("3. Loss / downtime per MC (rincian per hari di Excel)");
  tabel(
    [
      "MC",
      "Hari loss",
      "MC mati",
      "Total kurang",
      "Penyebab terbanyak",
      "Belum diisi",
    ],
    ringkasLoss(L).map((g) => [
      g.mc,
      g.hari,
      g.mati || "",
      rp(g.kurang),
      g.penyebab ?? "(belum diisi)",
      g.belumDiisi || "",
    ]),
    [1, 2, 3, 5],
  );
  judul("4. Analysis");
  doc
    .setFont("helvetica", "normal")
    .setFontSize(8)
    .setTextColor(...INK);
  for (const t of analisisMolding(L)) {
    const lines = doc.splitTextToSize(`• ${t}`, W - 20);
    if (y + lines.length * 3.6 > Hh - 16) {
      doc.addPage();
      y = 14;
    }
    doc.text(lines, 10, y + 2);
    y += lines.length * 3.6 + 1;
  }
  y += 3;
  tabel(
    [
      "No",
      "Masalah",
      "MC",
      "4M",
      "Akar masalah",
      "Tindakan (CA/PA)",
      "PIC",
      "Target",
      "Status",
    ],
    L.pdca.map((p) => [
      p.id,
      p.judul,
      p.mc,
      p.kategori ?? "-",
      p.akar ?? "-",
      p.tindakan,
      p.pic ?? "-",
      p.target ? formatDateId(p.target) : "-",
      p.status,
    ]),
    [],
  );
  if (y > Hh - 40) {
    doc.addPage();
    y = 14;
  }
  const bw = (W - 20 - 8) / 3;
  [
    ["Prepared by", oleh],
    ["Checked by", ""],
    ["Approved by", ""],
  ].forEach(([k, v], i) => {
    const x = 10 + i * (bw + 4);
    doc
      .setDrawColor(226, 232, 240)
      .setLineWidth(0.2)
      .roundedRect(x, y, bw, 24, 1.5, 1.5);
    doc
      .setFont("helvetica", "bold")
      .setFontSize(8)
      .setTextColor(...INK)
      .text(k, x + 3, y + 5);
    doc.setDrawColor(203, 213, 225).line(x + 3, y + 18, x + bw - 3, y + 18);
    doc
      .setFont("helvetica", "normal")
      .setTextColor(...(v ? INK : MUTED))
      .text(v || "Nama & tanggal", x + 3, y + 22);
  });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(7)
      .setTextColor(...MUTED);
    doc.text(
      `PT. Takai Seiki Indonesia · ${nomorLap(L)} · Production Monitoring System`,
      10,
      Hh - 6,
    );
    doc.text(`Halaman ${i} dari ${n}`, W - 10, Hh - 6, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}
