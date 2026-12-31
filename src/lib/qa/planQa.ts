import "server-only";
// Plan QA di modul PPIC (3 lapis):
//  1. Plan Awal: per section per bulan, disimpan ke tab Sheet "Plan Bulanan" yang sama dengan laporan QA
//     (Production Report / Excel Presdir membaca dari situ, jadi terisi otomatis).
//  2. Eksekusi Plan: plan pcs per hari per section, hanya PPIC, wajib alasan -> tabel plan_qa_eksekusi (Supabase).
//  3. Actual: laporan harian QA yang sudah berjalan (tidak diubah).
import { kerjaBulan } from "../kalenderKerja";
import { HttpError } from "../auth";
import { addDays, todayJakarta } from "../dates";
import { audit, sel, supaReady, ups, del } from "../db/supa";
import { daysOf, SECTIONS } from "../monthly";
import { alasanValid, batasPlanAwal, planAwalTerkunci, tanggalTerkunci } from "../planLapis";
import { readPlans, savePlan, type MonthPlan } from "../sheets/plan";

export type EksQa = { tanggal: string; section: string; plan_pcs: number; alasan: string };

const prevMonth = (m: string) => addDays(`${m}-01`, -1).slice(0, 7);
const rangeOf = (bulan: string) => `tanggal=gte.${bulan}-01&tanggal=lte.${daysOf(bulan).at(-1)}`;

/** Plan Awal harian per section: plan bulan ÷ hari kerja, hanya di hari kerja. */
export function harianAwal(p: Pick<MonthPlan, "production" | "workDays"> | null | undefined, bulan: string): Record<string, number> {
  const out: Record<string, number> = {};
  const n = p?.workDays.length ?? 0;
  for (const d of daysOf(bulan)) out[d] = p && n && p.workDays.includes(Number(d.slice(8))) ? p.production / n : 0;
  return out;
}

export async function dataPlanQa(bulan: string) {
  const prev = prevMonth(bulan);
  const [plans, eks] = await Promise.all([readPlans([bulan, prev]), supaReady() ? sel<EksQa>(`plan_qa_eksekusi?${rangeOf(bulan)}&select=tanggal,section,plan_pcs,alasan`).catch(() => []) : Promise.resolve([])]);
  const today = todayJakarta();
  const kerja = await kerjaBulan(bulan);
  return {
    sections: SECTIONS.map((s) => ({ key: s.key, name: s.name, unit: s.unit === "machine" ? "Mesin" : "Member", categories: s.categories.join(" + ") })),
    plans: plans.filter((p) => p.month === bulan),
    prev: plans.filter((p) => p.month === prev),
    eksekusi: eks.map((e) => ({ ...e, plan_pcs: Number(e.plan_pcs) })),
    // Hari kerja default mengikuti kalender kerja PPIC (libur & Sabtu masuk).
    defaultDays: daysOf(bulan).filter(kerja).map((d) => Number(d.slice(8))),
    today,
    terkunci: planAwalTerkunci(bulan, today),
    batas: batasPlanAwal(bulan),
  };
}

export type SimpanAwalQa = { month: string; section: string; production: number; workDays: number[]; hoursNormal: number; units: number; productivity: number; note: string };

/** Simpan Plan Awal. Setelah batas tgl 25: plan pcs & hari kerja terkunci (admin boleh); member/productivity/catatan tetap boleh. */
export async function simpanAwalQa(p: SimpanAwalQa, oleh: string, role: string) {
  if (role !== "admin" && planAwalTerkunci(p.month, todayJakarta())) {
    const [lama] = (await readPlans([p.month])).filter((x) => x.section === p.section);
    if (lama) {
      const sama = lama.production === p.production && lama.workDays.join(",") === [...p.workDays].sort((a, b) => a - b).join(",");
      if (!sama) throw new HttpError(422, `Plan Awal ${p.month} sudah terkunci (batas ${batasPlanAwal(p.month).split("-").reverse().join("/")}). Ubah plan per hari lewat Eksekusi Plan.`);
    }
  }
  await savePlan({ ...p, by: oleh });
}

export type EksQaInput = { tanggal: string; plan_pcs: number | null; alasan: string | null };

/** Eksekusi Plan per hari untuk satu section. plan_pcs null = kembali ke Plan Awal. */
export async function simpanEksekusiQa(bulan: string, section: string, items: EksQaInput[], oleh: string, role: string) {
  if (!SECTIONS.some((s) => s.key === section)) throw new HttpError(400, "Section tidak dikenal.");
  const today = todayJakarta();
  for (const it of items) {
    const tgl = Number(it.tanggal.slice(8));
    if (!it.tanggal.startsWith(bulan)) throw new HttpError(400, "Tanggal di luar bulan ini.");
    if (role !== "admin" && tanggalTerkunci(it.tanggal, today)) throw new HttpError(422, `Tanggal ${tgl} sudah lewat / hari ini, tidak bisa diubah. Ubah mulai besok.`);
    if (it.plan_pcs != null && !alasanValid(it.alasan ?? "")) throw new HttpError(422, `Tanggal ${tgl}: pilih alasan perubahan.`);
  }
  const lama = await sel<EksQa>(`plan_qa_eksekusi?section=eq.${section}&${rangeOf(bulan)}&select=tanggal,section,plan_pcs,alasan`);
  const set = items.filter((i) => i.plan_pcs != null);
  const hapus = items.filter((i) => i.plan_pcs == null).map((i) => i.tanggal);
  if (set.length)
    await ups(
      "plan_qa_eksekusi",
      set.map((i) => ({ tanggal: i.tanggal, section, plan_pcs: Math.round(i.plan_pcs!), alasan: i.alasan, diubah_oleh: oleh, diubah_pada: new Date().toISOString() })),
      "section,tanggal",
    );
  if (hapus.length) await del(`plan_qa_eksekusi?section=eq.${section}&tanggal=in.(${hapus.join(",")})`);
  await audit(oleh, "plan_qa_eksekusi", `${bulan} ${section}`, "eksekusi plan", lama, items);
  return items.length;
}
