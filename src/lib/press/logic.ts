// PPCIMS Press: logika murni (tanpa database) supaya bisa dites.
// - Hitung Capacity, achievement, status Over / On / Loss (On Target = tepat 100%), Capacity Issue, NG kg.

export type Status = "over" | "on" | "loss" | "libur" | "belum";

export const STATUS_LABEL: Record<Status, string> = {
  over: "Over Target",
  on: "On Target",
  loss: "Loss Target",
  libur: "Tidak ada plan",
  belum: "Belum diinput",
};

export const KATEGORI_4M = ["Man", "Machine", "Method", "Material", "Environment"] as const;

/** "Mc.03(J)" / "Mc 7" / "MC07" -> "MC03". */
export function kodeMc(s: string): string | null {
  const m = /m\s*c\s*\.?\s*0*(\d{1,2})\b/i.exec(s);
  return m ? `MC${m[1].padStart(2, "0")}` : null;
}

/** Rapikan penulisan type: "625-HD1" / "625HD1" -> "625 HD1", "688AHD1" -> "688A HD1", "627JD2 (6301Z)" -> "627 JD2". */
export function normType(s: string): string {
  const t = s.replace(/\(.*?\)/g, " ").replace(/m\s*c\s*\.?\s*\d{1,2}.*$/i, " ").trim();
  const m = /^(\d{3}A?)\s*-?\s*([A-Z]{1,3}\s*\d)/i.exec(t);
  if (m) return `${m[1].toUpperCase()} ${m[2].replace(/\s+/g, "").toUpperCase()}`;
  return t.replace(/\s+/g, " ").toUpperCase();
}

// ---------- Perhitungan ----------

export function statusOf(plan: number, actual: number | null): Status {
  if (actual == null) return plan > 0 ? "belum" : "libur";
  if (plan <= 0) return actual > 0 ? "over" : "libur";
  if (actual === plan) return "on";
  return actual > plan ? "over" : "loss";
}

export const capacityHari = (stdPcsJam: number | null | undefined, jam: number) => (stdPcsJam && stdPcsJam > 0 ? stdPcsJam * jam : null);

/** NG (kg) = material masuk - pcs OK x berat per pcs. Null bila data tidak lengkap. */
export function ngKg(materialKg: number | null | undefined, pcsOk: number, beratGram: number | null | undefined): number | null {
  if (materialKg == null || !beratGram) return null;
  return Math.max(0, materialKg - (pcsOk * beratGram) / 1000);
}

export type Mesin = { id: number; kode: string; jenis: string | null; type_utama: string | null; std_pcs_jam: number | null; berat_pcs_gram: number | null; aktif: boolean; operator?: string | null; jam_plan_hari?: number | null };
export type McStatus = "running" | "mati";
export type Hasil = {
  mesin_id: number;
  tanggal: string;
  type: string | null;
  pcs_ok: number;
  material_kg: number | null;
  /** Jam kerja MC jam normal. */
  jam_jalan: number | null;
  /** Jam kerja MC overtime. */
  jam_ot?: number | null;
  operator?: string | null;
  mc_status?: McStatus | null;
  penyebab: string | null;
  kategori_4m: string | null;
  catatan: string | null;
  diinput_oleh: string;
  diinput_pada?: string | null;
  diubah_oleh?: string | null;
  diubah_pada?: string | null;
};
export type PlanCell = { mesin_id: number; tanggal: string; qty: number; type: string | null };

export type Hari = { tanggal: string; plan: number; actual: number | null; status: Status; capIssue: boolean; mati: boolean; jam: number | null; ot: number | null; operator: string | null; type: string | null; penyebab: string | null };
export type RingkasMc = {
  mesin: Mesin;
  type: string;
  capacityHari: number | null;
  planBulan: number;
  originalBulan: number;
  planSd: number;
  actualSd: number;
  ach: number | null;
  status: Status;
  hari: Hari[];
  hariLoss: number;
  hariOver: number;
  hariCap: number;
  tanpaPenyebab: number;
  ngKg: number | null;
  /** Jam kerja MC s/d (normal / overtime). */
  jamNormal: number;
  jamOt: number;
  hariMati: number;
  /** Kondisi MC di input terakhir s/d asOf. */
  terakhir: { tanggal: string; mc: McStatus; operator: string | null; type: string | null; plan: number; actual: number; jam: number | null; ot: number | null; penyebab: string | null } | null;
  /** Operator yang paling sering menjalankan MC bulan ini. */
  operator: string | null;
};

export function daysOfMonth(bulan: string): string[] {
  const [y, m] = bulan.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${bulan}-${String(i + 1).padStart(2, "0")}`);
}

/** Ringkasan per MC untuk satu bulan sampai tanggal asOf. plan = Execution Plan (revisi terakhir), original = revisi 0. */
export function ringkas(bulan: string, asOf: string, jam: number, mesin: Mesin[], plan: PlanCell[], original: PlanCell[], hasil: Hasil[]): RingkasMc[] {
  const days = daysOfMonth(bulan);
  const key = (id: number, d: string) => `${id}|${d}`;
  const P = new Map(plan.map((p) => [key(p.mesin_id, p.tanggal), p]));
  const O = new Map(original.map((p) => [key(p.mesin_id, p.tanggal), p]));
  const H = new Map(hasil.map((h) => [key(h.mesin_id, h.tanggal), h]));
  return mesin
    .filter((m) => m.aktif)
    .map((m) => {
      const cap = capacityHari(m.std_pcs_jam, jam);
      let planBulan = 0,
        originalBulan = 0,
        planSd = 0,
        actualSd = 0,
        hariLoss = 0,
        hariOver = 0,
        hariCap = 0,
        tanpaPenyebab = 0,
        ng = 0,
        ngAda = false,
        jamNormal = 0,
        jamOt = 0,
        hariMati = 0;
      let terakhir: RingkasMc["terakhir"] = null;
      const ops = new Map<string, number>();
      let type = m.type_utama ?? "";
      const hari: Hari[] = days.map((d) => {
        const p = P.get(key(m.id, d));
        const q = p?.qty ?? 0;
        if (p?.type) type = p.type;
        planBulan += q;
        originalBulan += O.get(key(m.id, d))?.qty ?? 0;
        const h = H.get(key(m.id, d));
        const lewat = d <= asOf;
        const actual = h ? h.pcs_ok : null;
        const st = lewat ? statusOf(q, actual) : q > 0 ? "belum" : "libur";
        const capIssue = cap != null && q > cap;
        if (capIssue) hariCap++;
        if (lewat) {
          planSd += q;
          actualSd += actual ?? 0;
          if (st === "loss") hariLoss++;
          if (st === "over") hariOver++;
          if ((st === "loss" || st === "over") && !h?.penyebab) tanpaPenyebab++;
          const k = h ? ngKg(h.material_kg, h.pcs_ok, m.berat_pcs_gram) : null;
          if (k != null) {
            ng += k;
            ngAda = true;
          }
          if (h) {
            jamNormal += Number(h.jam_jalan ?? 0);
            jamOt += Number(h.jam_ot ?? 0);
            if (h.mc_status === "mati") hariMati++;
            if (h.operator) ops.set(h.operator, (ops.get(h.operator) ?? 0) + 1);
            terakhir = { tanggal: d, mc: h.mc_status === "mati" ? "mati" : "running", operator: h.operator ?? null, type: h.type ?? p?.type ?? null, plan: q, actual: h.pcs_ok, jam: h.jam_jalan ?? null, ot: h.jam_ot ?? null, penyebab: h.penyebab };
          }
        }
        return { tanggal: d, plan: q, actual, status: st as Status, capIssue, mati: h?.mc_status === "mati", jam: h?.jam_jalan ?? null, ot: h?.jam_ot ?? null, operator: h?.operator ?? null, type: h?.type ?? p?.type ?? null, penyebab: h?.penyebab ?? null };
      });
      const operator = [...ops.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? m.operator ?? null;
      const ach = planSd > 0 ? actualSd / planSd : null;
      const status: Status = planSd <= 0 ? (actualSd > 0 ? "over" : "libur") : statusOf(planSd, actualSd);
      return { mesin: m, type, capacityHari: cap, planBulan, originalBulan, planSd, actualSd, ach, status, hari, hariLoss, hariOver, hariCap, tanpaPenyebab, ngKg: ngAda ? ng : null, jamNormal, jamOt, hariMati, terakhir, operator };
    });
}
