// Logika laporan Barrel (pengganti Excel LAPORAN HARIAN BAREL). Fungsi murni, tanpa akses database.
// Rumus sama dengan Excel:
//   Actual (pcs)   = Σ M/c x QTY per M/c (reguler + lembur)
//   Plan harian    = plan bulanan / jumlah hari kerja (hari libur = 0)
//   Exec Plan pcs  = Exec M/c x plan harian / plan M/c per hari (kalau plan hari itu diubah)
//   Achievement    = actual / plan,  Balance = actual - plan
//   Time Required  = M/c / M/c per jam;  Overtime perlu = Time Required - jam normal
//   Status hari    = M/c reguler >= Exec Plan M/c -> Target, selain itu Tidak target (wajib PDCA)

export const LINES = ["kakei", "jiki"] as const;
export type Line = (typeof LINES)[number];
export const LINE_LABEL: Record<Line, string> = { kakei: "Kakeishiki", jiki: "Jiki" };

export const ALASAN_PLAN = [
  { k: "PO turun", ket: "Order customer berkurang" },
  { k: "PPIC", ket: "Instruksi PPIC / management" },
  { k: "Support", ket: "M/c dipakai section lain" },
  { k: "Problem", ket: "Masalah mesin / internal" },
  { k: "Lainnya", ket: "Jelaskan di catatan" },
] as const;
export const KATEGORI_4M = ["Man", "Machine", "Method", "Material", "Lainnya"] as const;

export type TypeRow = { id: number; urut: number; type: string; d: string; qty_kakei: number | null; qty_jiki: number | null; aktif: boolean };
export type Setting = {
  bulan: string;
  line: Line;
  plan_pcs: number;
  plan_mc_hari: number;
  kap_mc_hari: number | null;
  mc_per_jam: number | null;
  jam_normal: number | null;
  /** Menit kerja normal per hari (480). */
  menit_hari?: number | null;
  /** Lost time terencana per hari: prepare + 5S (menit). */
  loss_terencana?: number | null;
};

/** Menit per M/c = (menit kerja − lost time terencana) ÷ plan M/c per hari. Kakei (480−30)/150 = 3, Jiki (480−70)/82 = 5. */
export function menitPerMc(s: Pick<Setting, "plan_mc_hari" | "mc_per_jam" | "menit_hari" | "loss_terencana"> | undefined | null): number | null {
  if (!s) return null;
  const menit = Number(s.menit_hari);
  const loss = Number(s.loss_terencana ?? 0);
  const mc = Number(s.plan_mc_hari);
  if (s.loss_terencana != null && menit > 0 && mc > 0 && menit > loss) return (menit - loss) / mc;
  const mpj = Number(s.mc_per_jam);
  return mpj > 0 ? 60 / mpj : null;
}

/** Setting dengan mc_per_jam diturunkan dari menit (supaya semua hitungan jam konsisten). */
export function normalSetting(s: Setting): Setting {
  const m = menitPerMc(s);
  return s.loss_terencana != null && m ? { ...s, mc_per_jam: 60 / m } : s;
}
export type PlanType = { line: Line; type_id: number; plan_pcs: number };
export type Kal = { tanggal: string; status: "Kerja" | "Libur"; keterangan?: string | null };
export type HasilRow = { tanggal: string; line: Line; type_id: number; mc_reg: number; mc_ot: number; qty_per_mc: number };
export type Harian = {
  tanggal: string;
  line: Line;
  exec_mc: number | null;
  alasan_plan: string | null;
  kategori_4m: string | null;
  masalah: string | null;
  akar_masalah: string | null;
  tindakan: string | null;
  pic: string | null;
  target_selesai: string | null;
  hasil_cek: string | null;
  tgl_cek: string | null;
  standarisasi: string | null;
  other_jobs: string | null;
  stop_jam: number | null;
  status_line: string | null;
  safety: string | null;
  /** Sebab hari tidak target: Other job (tidak perlu PDCA) atau Masalah (wajib PDCA). */
  sebab?: "Other job" | "Masalah" | null;
  diubah_oleh?: string | null;
};

export const qtyOf = (t: Pick<TypeRow, "qty_kakei" | "qty_jiki">, line: Line) => (line === "kakei" ? t.qty_kakei : t.qty_jiki);

export function daysOfMonth(bulan: string): string[] {
  const [y, m] = bulan.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${bulan}-${String(i + 1).padStart(2, "0")}`);
}
export const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();

/** Kalender bulan: Sabtu/Minggu libur kecuali diubah di tabel kalender. */
export function kalender(bulan: string, override: Kal[]) {
  const o = new Map(override.map((k) => [k.tanggal, k]));
  return daysOfMonth(bulan).map((tanggal) => {
    const x = o.get(tanggal);
    const def = dow(tanggal) === 0 || dow(tanggal) === 6 ? "Libur" : "Kerja";
    return { tanggal, kerja: (x?.status ?? def) === "Kerja", override: !!x && x.status !== def, ket: x?.keterangan ?? null };
  });
}

export type HariStatus = "libur" | "nanti" | "belum" | "target" | "tidak";
export type HariLine = {
  tanggal: string;
  kerja: boolean;
  planMc: number;
  execMc: number;
  planPcs: number;
  execPcs: number;
  mcReg: number;
  mcOt: number;
  pcsReg: number;
  pcsOt: number;
  act: number;
  achPlan: number | null;
  achExec: number | null;
  status: HariStatus;
  diubah: boolean;
  /** Menit: lost time terencana (prepare + 5S), jalan (M/c normal × menit/M/c), lost time tak terencana, OT. Null bila belum ada input. */
  mnRencana: number;
  mnJalan: number;
  mnLoss: number;
  mnOt: number;
};

const nz = (v: number | null | undefined) => (v == null || !Number.isFinite(Number(v)) ? 0 : Number(v));

export function hariLine(bulan: string, line: Line, s: Setting | undefined, kal: ReturnType<typeof kalender>, hasil: HasilRow[], harian: Harian[], asOf: string): HariLine[] {
  const hk = kal.filter((k) => k.kerja).length;
  const planHarian = hk ? nz(s?.plan_pcs) / hk : 0;
  const planMcHari = nz(s?.plan_mc_hari);
  const mpm = menitPerMc(s) ?? 0;
  const menitHari = nz(s?.menit_hari) || 480;
  const lossRencana = nz(s?.loss_terencana);
  const hByDay = new Map(harian.filter((h) => h.line === line).map((h) => [h.tanggal, h]));
  const agg = new Map<string, { mcReg: number; mcOt: number; pcsReg: number; pcsOt: number }>();
  for (const h of hasil) {
    if (h.line !== line || !h.tanggal.startsWith(bulan)) continue;
    const a = agg.get(h.tanggal) ?? { mcReg: 0, mcOt: 0, pcsReg: 0, pcsOt: 0 };
    a.mcReg += nz(h.mc_reg);
    a.mcOt += nz(h.mc_ot);
    a.pcsReg += nz(h.mc_reg) * nz(h.qty_per_mc);
    a.pcsOt += nz(h.mc_ot) * nz(h.qty_per_mc);
    agg.set(h.tanggal, a);
  }
  return kal.map((k) => {
    const planMc = k.kerja ? planMcHari : 0;
    const planPcs = k.kerja ? planHarian : 0;
    const x = hByDay.get(k.tanggal);
    const diubah = x?.exec_mc != null;
    const execMc = diubah ? nz(x!.exec_mc) : planMc;
    const execPcs = diubah ? (planMcHari > 0 ? (execMc * planHarian) / planMcHari : 0) : planPcs;
    const a = agg.get(k.tanggal) ?? { mcReg: 0, mcOt: 0, pcsReg: 0, pcsOt: 0 };
    const act = a.pcsReg + a.pcsOt;
    let status: HariStatus;
    if (execMc <= 0 && planMc <= 0 && a.mcReg + a.mcOt === 0) status = "libur";
    else if (k.tanggal > asOf) status = "nanti";
    else if (a.mcReg + a.mcOt === 0) status = execMc > 0 ? "belum" : "libur";
    else status = a.mcReg >= execMc ? "target" : "tidak";
    const ada = status === "target" || status === "tidak";
    const mnJalan = a.mcReg * mpm;
    const mnRencana = ada && k.kerja ? lossRencana : 0;
    const mnLoss = ada && k.kerja && mpm > 0 ? Math.max(0, Math.round(menitHari - lossRencana - mnJalan)) : 0;
    return {
      tanggal: k.tanggal,
      kerja: k.kerja,
      planMc,
      execMc,
      planPcs,
      execPcs,
      ...a,
      act,
      achPlan: planPcs > 0 ? act / planPcs : null,
      achExec: execPcs > 0 ? act / execPcs : null,
      status,
      diubah,
      mnRencana,
      mnJalan,
      mnLoss,
      mnOt: a.mcOt * mpm,
    };
  });
}

export function ringkasLine(s: Setting | undefined, hari: HariLine[], asOf: string) {
  const sd = hari.filter((h) => h.tanggal <= asOf);
  const sum = (xs: HariLine[], f: (h: HariLine) => number) => xs.reduce((a, h) => a + f(h), 0);
  const mpm0 = menitPerMc(s);
  const mcPerJam = mpm0 ? 60 / mpm0 : 0;
  const jam = (mc: number) => (mcPerJam > 0 ? mc / mcPerJam : 0);
  const mcPlanBulan = sum(hari, (h) => h.planMc);
  const mcExecBulan = sum(hari, (h) => h.execMc);
  const mcReg = sum(sd, (h) => h.mcReg);
  const mcOt = sum(sd, (h) => h.mcOt);
  const jamNormal = nz(s?.jam_normal);
  const timeRequired = jam(mcPlanBulan);
  return {
    planBulan: nz(s?.plan_pcs),
    execBulan: sum(hari, (h) => h.execPcs),
    planSd: sum(sd, (h) => h.planPcs),
    execSd: sum(sd, (h) => h.execPcs),
    actReg: sum(sd, (h) => h.pcsReg),
    actOt: sum(sd, (h) => h.pcsOt),
    act: sum(sd, (h) => h.act),
    mcPlanBulan,
    mcExecBulan,
    mcPlanSd: sum(sd, (h) => h.planMc),
    mcExecSd: sum(sd, (h) => h.execMc),
    mcReg,
    mcOt,
    hariKerja: hari.filter((h) => h.kerja).length,
    hariKerjaSd: sd.filter((h) => h.kerja).length,
    hariInput: sd.filter((h) => h.mcReg + h.mcOt > 0).length,
    hariLembur: sd.filter((h) => h.mcOt > 0).length,
    hariTarget: sd.filter((h) => h.status === "target").length,
    hariTidak: sd.filter((h) => h.status === "tidak").length,
    hariBelum: sd.filter((h) => h.status === "belum").length,
    jamNormal,
    timeRequired,
    overtimePerlu: Math.max(0, timeRequired - jamNormal),
    jamActual: jam(mcReg),
    jamOt: jam(mcOt),
    planDiturunkan: sum(hari, (h) => h.planPcs - h.execPcs),
    mnRencana: sum(sd, (h) => h.mnRencana),
    mnJalan: sum(sd, (h) => h.mnJalan),
    mnLoss: sum(sd, (h) => h.mnLoss),
    mnOt: sum(sd, (h) => h.mnOt),
    menitPerMc: menitPerMc(s),
  };
}
export type RingkasLine = ReturnType<typeof ringkasLine>;

/** Rekap per type: actual s/d tanggal per line (normal + lembur). Plan per type tidak dipakai lagi (plan Barrel = plan M/c harian). */
export function rekapType(types: TypeRow[], plan: PlanType[], hasil: HasilRow[], asOf: string) {
  const out = types.map((t) => ({ t, plan: { kakei: 0, jiki: 0 }, act: { kakei: 0, jiki: 0 }, reg: { kakei: 0, jiki: 0 }, ot: { kakei: 0, jiki: 0 }, mc: { kakei: 0, jiki: 0 } }));
  const byId = new Map(out.map((o) => [o.t.id, o]));
  for (const p of plan) {
    const o = byId.get(p.type_id);
    if (o) o.plan[p.line] += nz(p.plan_pcs);
  }
  for (const h of hasil) {
    if (h.tanggal > asOf) continue;
    const o = byId.get(h.type_id);
    if (!o) continue;
    o.act[h.line] += (nz(h.mc_reg) + nz(h.mc_ot)) * nz(h.qty_per_mc);
    o.reg[h.line] += nz(h.mc_reg) * nz(h.qty_per_mc);
    o.ot[h.line] += nz(h.mc_ot) * nz(h.qty_per_mc);
    o.mc[h.line] += nz(h.mc_reg) + nz(h.mc_ot);
  }
  return out;
}


export const SEBAB = ["Other job", "Masalah"] as const;
export type Sebab = (typeof SEBAB)[number];

/** PDCA (tabel masalah) yang menyangkut satu line pada satu tanggal. */
export type MasalahRingkas = { id: number; line: string | null; tanggal_mulai: string; tanggal_akhir: string | null; status: "open" | "close"; judul: string };
export function masalahHari(tanggal: string, line: Line, ms: MasalahRingkas[]) {
  return ms.filter((m) => (m.line == null || m.line === line) && m.tanggal_mulai <= tanggal && tanggal <= (m.tanggal_akhir ?? m.tanggal_mulai));
}

/**
 * Status hari tidak target:
 *  - "sebab"  : sebab belum diisi (Other job / Masalah)
 *  - "other"  : karena other job, tidak perlu PDCA
 *  - "belum"  : karena masalah, PDCA belum dibuat
 *  - "open" / "close": PDCA masalah sudah ada
 */
export type TidakStatus = "sebab" | "other" | "belum" | "open" | "close";
export function tidakStatus(h: Pick<Harian, "sebab"> | undefined, ms: MasalahRingkas[]): TidakStatus {
  if (!h?.sebab) return "sebab";
  if (h.sebab === "Other job") return "other";
  if (!ms.length) return "belum";
  return ms.some((m) => m.status === "open") ? "open" : "close";
}

/** Jam kerja dari M/c: M/c ÷ M/c per jam (rumus Time Required di Excel). */
export const jamDariMc = (mc: number, mcPerJam: number | null | undefined) => (mcPerJam && Number(mcPerJam) > 0 ? mc / Number(mcPerJam) : null);

/** Rekap type per hari satu line: pcs (normal + OT) per tanggal, hanya type yang ada hasilnya s/d asOf. */
export type RekapHariType = { id: number; nama: string; d: string; hari: Record<string, { reg: number; ot: number; pcs: number; mc: number }>; reg: number; ot: number; pcs: number; mc: number };
export function rekapHarianType(types: TypeRow[], hasil: HasilRow[], line: Line, asOf: string): RekapHariType[] {
  const byId = new Map<number, RekapHariType>();
  const tmap = new Map(types.map((t) => [t.id, t]));
  for (const h of hasil) {
    if (h.line !== line || h.tanggal > asOf) continue;
    const t = tmap.get(h.type_id);
    if (!t) continue;
    let o = byId.get(t.id);
    if (!o) byId.set(t.id, (o = { id: t.id, nama: t.type, d: t.d, hari: {}, reg: 0, ot: 0, pcs: 0, mc: 0 }));
    const q = nz(h.qty_per_mc);
    const reg = nz(h.mc_reg) * q;
    const ot = nz(h.mc_ot) * q;
    const x = (o.hari[h.tanggal] ??= { reg: 0, ot: 0, pcs: 0, mc: 0 });
    x.reg += reg;
    x.ot += ot;
    x.pcs += reg + ot;
    x.mc += nz(h.mc_reg) + nz(h.mc_ot);
    o.reg += reg;
    o.ot += ot;
    o.pcs += reg + ot;
    o.mc += nz(h.mc_reg) + nz(h.mc_ot);
  }
  return [...byId.values()].filter((o) => o.pcs > 0 || o.mc > 0).sort((a, b) => b.pcs - a.pcs);
}
