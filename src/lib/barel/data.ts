import "server-only";
import { kerjaBulan } from "../kalenderKerja";
import { HttpError } from "../auth";
import { audit, del, sel, upd, ups } from "../db/supa";
import { daysOfMonth, hariLine, type MasalahRingkas, kalender, LINES, masalahHari, menitPerMc, normalSetting, qtyOf, rekapHarianType, rekapType, ringkasLine, tidakStatus, type TidakStatus, type Harian, type HasilRow, type Kal, type Line, type PlanType, type Setting, type TypeRow } from "./logic";
import type { LossHari } from "../press/data";
import { todayJakarta } from "../dates";
import { alasanValid, batasPlanAwal, planAwalTerkunci, tanggalTerkunci } from "../planLapis";

const rangeOf = (bulan: string) => {
  const d = daysOfMonth(bulan);
  return `tanggal=gte.${d[0]}&tanggal=lte.${d.at(-1)}`;
};

export const daftarType = () => sel<TypeRow>("barel_type?order=urut,type,d&select=id,urut,type,d,qty_kakei,qty_jiki,aktif");
export const settingBulan = async (bulan: string) =>
  (await sel<Setting>(`barel_bulan?bulan=eq.${bulan}&select=bulan,line,plan_pcs,plan_mc_hari,kap_mc_hari,mc_per_jam,jam_normal,menit_hari,loss_terencana`)).map(normalSetting);
export const planType = (bulan: string) => sel<PlanType>(`barel_plan_type?bulan=eq.${bulan}&select=line,type_id,plan_pcs`);
export const kalOverride = (bulan: string) => sel<Kal>(`barel_kalender?${rangeOf(bulan)}&select=tanggal,status,keterangan`);
export const hasilBulan = (bulan: string) => sel<HasilRow>(`barel_hasil?${rangeOf(bulan)}&select=tanggal,line,type_id,mc_reg,mc_ot,qty_per_mc&limit=5000`);
export const harianBulan = (bulan: string) => sel<Harian>(`barel_harian?${rangeOf(bulan)}&select=*`);

/** PDCA Barrel yang menyentuh bulan ini (ringkas, untuk status hari). */
export const masalahBulan = (bulan: string) => {
  const d = daysOfMonth(bulan);
  return sel<MasalahRingkas>(`masalah?proses=eq.barel&tanggal_mulai=lte.${d.at(-1)}&or=(tanggal_akhir.gte.${d[0]},and(tanggal_akhir.is.null,tanggal_mulai.gte.${d[0]}))&select=id,line,tanggal_mulai,tanggal_akhir,status,judul&order=id.desc`);
};

export async function dashboard(bulan: string, asOf: string) {
  const [types, setting, plan, kal, hasil, harian, masalah] = await Promise.all([daftarType(), settingBulan(bulan), planType(bulan), kalOverride(bulan), hasilBulan(bulan), harianBulan(bulan), masalahBulan(bulan)]);
  const k = kalender(bulan, kal, await kerjaBulan(bulan));
  const lines = Object.fromEntries(
    LINES.map((line) => {
      const s = setting.find((x) => x.line === line);
      const hari = hariLine(bulan, line, s, k, hasil, harian, asOf);
      return [line, { setting: s, hari, r: ringkasLine(s, hari, asOf) }];
    }),
  ) as Record<Line, { setting: Setting | undefined; hari: ReturnType<typeof hariLine>; r: ReturnType<typeof ringkasLine> }>;
  return { types, kal: k, lines, harian, masalah, hasil, rekap: rekapType(types, plan, hasil, asOf), adaSetting: setting.length > 0 };
}

export async function dataInput(tanggal: string) {
  const bulan = tanggal.slice(0, 7);
  const dari = new Date(Date.parse(`${tanggal}T00:00:00Z`) - 31 * 864e5).toISOString().slice(0, 10);
  const [types, setting, kal, hasil, harian, riwayat, plan] = await Promise.all([
    daftarType(),
    settingBulan(bulan),
    kalOverride(bulan),
    sel<HasilRow & { diinput_oleh: string; diubah_oleh: string | null }>(`barel_hasil?tanggal=eq.${tanggal}&select=tanggal,line,type_id,mc_reg,mc_ot,qty_per_mc,diinput_oleh,diubah_oleh`),
    sel<Harian>(`barel_harian?tanggal=eq.${tanggal}&select=*`),
    sel<HasilRow>(`barel_hasil?tanggal=gte.${dari}&tanggal=lt.${tanggal}&select=tanggal,line,type_id,mc_reg,mc_ot,qty_per_mc&order=tanggal.desc&limit=5000`),
    planType(bulan),
  ]);
  const k = kalender(bulan, kal, await kerjaBulan(bulan));
  // Type yang "sering diproduksi" per line (urut paling sering): dari 10 hari input terakhir line itu,
  // type yang muncul >= 2 hari (bila riwayat < 3 hari: semua yang pernah muncul). Tanpa riwayat: type yang ada plan bulan ini.
  const dipakai = Object.fromEntries(
    LINES.map((line) => {
      const rw = riwayat.filter((h) => h.line === line && Number(h.mc_reg) + Number(h.mc_ot) > 0);
      if (!rw.length) return [line, [...new Set(plan.filter((p) => p.line === line && Number(p.plan_pcs) > 0).map((p) => p.type_id))]];
      const hari = [...new Set(rw.map((h) => h.tanggal))].slice(0, 10);
      const frek = new Map<number, number>();
      for (const h of rw) if (hari.includes(h.tanggal)) frek.set(h.type_id, (frek.get(h.type_id) ?? 0) + 1);
      const min = hari.length < 3 ? 1 : 2;
      return [line, [...frek].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1]).map(([id]) => id)];
    }),
  ) as Record<Line, number[]>;
  // Input terakhir sebelum tanggal ini per line, untuk tombol "Salin dari ...".
  const sebelum = Object.fromEntries(
    LINES.map((line) => {
      const t = riwayat.find((h) => h.line === line)?.tanggal ?? null;
      return [line, t ? { tanggal: t, rows: riwayat.filter((h) => h.line === line && h.tanggal === t).map((h) => ({ type_id: h.type_id, mc_reg: Number(h.mc_reg) })) } : null];
    }),
  ) as Record<Line, { tanggal: string; rows: { type_id: number; mc_reg: number }[] } | null>;
  const hk = k.filter((x) => x.kerja).length;
  const hariIni = k.find((x) => x.tanggal === tanggal);
  const planHari = Object.fromEntries(
    LINES.map((line) => {
      const s = setting.find((x) => x.line === line);
      return [line, { mc: hariIni?.kerja ? Number(s?.plan_mc_hari ?? 0) : 0, pcs: hariIni?.kerja && hk ? Number(s?.plan_pcs ?? 0) / hk : 0 }];
    }),
  ) as Record<Line, { mc: number; pcs: number }>;
  // Menit per M/c dan lost time terencana, untuk menampilkan menit jalan & lost time (rumus sama dengan dashboard).
  const menit = Object.fromEntries(
    LINES.map((line) => {
      const s = setting.find((x) => x.line === line);
      return [line, { mpm: menitPerMc(s), hari: Number(s?.menit_hari) || 480, loss: Number(s?.loss_terencana ?? 0) }];
    }),
  ) as Record<Line, { mpm: number | null; hari: number; loss: number }>;
  return { types: types.filter((t) => t.aktif), hasil, harian, plan: planHari, kerja: !!hariIni?.kerja, adaSetting: setting.length > 0, dipakai, sebelum, menit };
}

export type InputLine = {
  line: Line;
  rows: { type_id: number; mc_reg: number; mc_ot: number }[];
  harian: Omit<Harian, "tanggal" | "line" | "diubah_oleh" | "exec_mc" | "alasan_plan">;
};

export async function simpanInput(tanggal: string, lines: InputLine[], oleh: string) {
  const types = new Map((await daftarType()).map((t) => [t.id, t]));
  const lama = await sel<HasilRow & { diinput_oleh: string }>(`barel_hasil?tanggal=eq.${tanggal}&select=tanggal,line,type_id,mc_reg,mc_ot,qty_per_mc,diinput_oleh`);
  const lamaBy = new Map(lama.map((h) => [`${h.line}|${h.type_id}`, h]));
  const now = new Date().toISOString();
  let n = 0;
  for (const L of lines) {
    const isi: unknown[] = [];
    const hapus: number[] = [];
    for (const r of L.rows) {
      const t = types.get(r.type_id);
      if (!t) throw new HttpError(422, "Ada type yang tidak dikenal. Muat ulang halaman.");
      const ada = lamaBy.get(`${L.line}|${r.type_id}`);
      if (r.mc_reg === 0 && r.mc_ot === 0) {
        if (ada) hapus.push(r.type_id);
        continue;
      }
      const qty = qtyOf(t, L.line);
      if (!qty) throw new HttpError(422, `QTY per M/c untuk ${t.type} ${t.d} (${L.line === "kakei" ? "Kakeishiki" : "Jiki"}) belum diisi di Master.`);
      // QTY lama dipertahankan kalau M/c tidak berubah, supaya riwayat tidak ikut berubah saat master diganti.
      const sama = ada && Number(ada.mc_reg) === r.mc_reg && Number(ada.mc_ot) === r.mc_ot;
      isi.push({
        tanggal,
        line: L.line,
        type_id: r.type_id,
        mc_reg: r.mc_reg,
        mc_ot: r.mc_ot,
        qty_per_mc: sama ? ada.qty_per_mc : qty,
        diinput_oleh: ada?.diinput_oleh ?? oleh,
        ...(ada ? { diubah_oleh: oleh, diubah_pada: now } : {}),
      });
    }
    if (isi.length) await ups("barel_hasil", isi, "tanggal,line,type_id");
    if (hapus.length) await del(`barel_hasil?tanggal=eq.${tanggal}&line=eq.${L.line}&type_id=in.(${hapus.join(",")})`);
    await ups("barel_harian", [{ tanggal, line: L.line, ...L.harian, diubah_oleh: oleh, diubah_pada: now }], "tanggal,line");
    if (lama.some((h) => h.line === L.line)) await audit(oleh, "barel_hasil", `${tanggal}|${L.line}`, "ubah input", lama.filter((h) => h.line === L.line), L.rows);
    n += isi.length;
  }
  return n;
}

/** PDCA untuk satu hari tidak target (tanpa menyentuh angka M/c). */

export type SimpanPlan = {
  bulan: string;
  setting: Omit<Setting, "bulan">[];
  planType: PlanType[];
  qty: { id: number; qty_kakei: number | null; qty_jiki: number | null; aktif: boolean }[];
  kalender: { tanggal: string; status: "Kerja" | "Libur" | "Default"; keterangan: string | null }[];
};

export async function simpanPlan(p: SimpanPlan, oleh: string) {
  const now = new Date().toISOString();
  const lama = await settingBulan(p.bulan);
  await ups("barel_bulan", p.setting.map((s) => ({ ...s, bulan: p.bulan, diubah_oleh: oleh, diubah_pada: now })), "bulan,line");
  if (p.planType.length) await ups("barel_plan_type", p.planType.map((x) => ({ ...x, bulan: p.bulan })), "bulan,line,type_id");
  // id = identity "generated always", jadi diubah per baris (hanya baris yang berubah dikirim dari layar).
  for (const q of p.qty) await upd(`barel_type?id=eq.${q.id}`, { qty_kakei: q.qty_kakei, qty_jiki: q.qty_jiki, aktif: q.aktif, diubah_oleh: oleh, diubah_pada: now });
  const hapus = p.kalender.filter((k) => k.status === "Default").map((k) => k.tanggal);
  const isi = p.kalender.filter((k) => k.status !== "Default").map((k) => ({ ...k, diubah_oleh: oleh }));
  if (isi.length) await ups("barel_kalender", isi, "tanggal");
  if (hapus.length) await del(`barel_kalender?tanggal=in.(${hapus.join(",")})`);
  await audit(oleh, "barel_bulan", p.bulan, lama.length ? "ubah plan" : "plan baru", lama, p.setting);
}

export async function tambahType(type: string, d: string, oleh: string) {
  const types = await daftarType();
  const urut = Math.max(0, ...types.map((t) => t.urut)) + 1;
  await ups("barel_type", [{ urut, type: type.trim(), d, aktif: true, diubah_oleh: oleh }], "type,d");
}

export async function dataPlan(bulan: string) {
  const [types, setting, plan, kal, eks] = await Promise.all([
    daftarType(),
    settingBulan(bulan),
    planType(bulan),
    kalOverride(bulan),
    sel<Eksekusi>(`barel_harian?${rangeOf(bulan)}&exec_mc=not.is.null&select=tanggal,line,exec_mc,alasan_plan`),
  ]);
  const today = todayJakarta();
  return { types, setting, plan, kal: kalender(bulan, kal, await kerjaBulan(bulan)), eksekusi: eks, today, terkunci: planAwalTerkunci(bulan, today), batas: batasPlanAwal(bulan) };
}

export type Eksekusi = { tanggal: string; line: Line; exec_mc: number; alasan_plan: string | null };
export type EksekusiInput = { tanggal: string; line: Line; exec_mc: number | null; alasan: string | null };

/** Eksekusi Plan Barrel (M/c per hari per line), hanya PPIC/admin. exec_mc null = kembali ke Plan Awal. */
export async function simpanEksekusi(bulan: string, items: EksekusiInput[], oleh: string, role: string) {
  const today = todayJakarta();
  for (const it of items) {
    if (!it.tanggal.startsWith(bulan)) throw new HttpError(400, "Tanggal di luar bulan ini.");
    if (role !== "admin" && tanggalTerkunci(it.tanggal, today)) throw new HttpError(422, `Tanggal ${Number(it.tanggal.slice(8))} sudah lewat / hari ini, tidak bisa diubah. Ubah mulai besok.`);
    if (it.exec_mc != null && !alasanValid(it.alasan ?? "")) throw new HttpError(422, `Tanggal ${Number(it.tanggal.slice(8))}: pilih alasan perubahan.`);
  }
  const lama = await sel<Eksekusi>(`barel_harian?${rangeOf(bulan)}&select=tanggal,line,exec_mc,alasan_plan`);
  const rows = items.map((it) => ({ tanggal: it.tanggal, line: it.line, exec_mc: it.exec_mc, alasan_plan: it.exec_mc == null ? null : it.alasan }));
  if (rows.length) await ups("barel_harian", rows, "tanggal,line");
  const ref = new Map(lama.map((x) => [`${x.tanggal}|${x.line}`, x]));
  await audit(oleh, "barel_harian", bulan, "eksekusi plan", items.map((it) => ref.get(`${it.tanggal}|${it.line}`) ?? null), items);
  return rows.length;
}

/** Plan Awal Barrel terkunci setelah tgl 25 bulan sebelumnya: angka plan tidak boleh berubah (admin boleh). */
export async function cekKunciPlan(p: SimpanPlan, role: string) {
  if (role === "admin" || !planAwalTerkunci(p.bulan, todayJakarta())) return;
  const lama = await settingBulan(p.bulan);
  if (!lama.length) return; // belum pernah diisi: boleh diisi sekali (terlambat)
  const beda = p.setting.some((s) => {
    const l = lama.find((x) => x.line === s.line);
    return !l || Number(l.plan_pcs) !== s.plan_pcs || Number(l.plan_mc_hari) !== s.plan_mc_hari;
  });
  if (beda) throw new HttpError(422, `Plan Awal ${p.bulan} sudah terkunci (batas ${batasPlanAwal(p.bulan).split("-").reverse().join("/")}). Perubahan dilakukan lewat Eksekusi Plan per hari di bawah.`);
}

/** Hari tidak target satu line dalam satu bulan (konteks PDCA, format sama dengan loss Press). */
export async function lossLine(line: Line, bulan: string): Promise<LossHari[]> {
  const d = await dashboard(bulan, daysOfMonth(bulan).at(-1)!);
  const H = new Map(d.harian.filter((h) => h.line === line).map((h) => [h.tanggal, h]));
  return d.lines[line].hari
    .filter((h) => h.status === "tidak")
    .map((h) => {
      const x = H.get(h.tanggal);
      return { tanggal: h.tanggal, plan: Math.round(h.execPcs), actual: Math.round(h.act), kurang: Math.max(0, Math.round(h.execPcs - h.act)), downtime_jam: null, kategori_4m: x?.kategori_4m ?? null, penyebab: x?.sebab === "Other job" ? `Other job: ${x?.other_jobs ?? ""}` : x?.masalah ?? null };
    });
}

/** Semua data laporan Barrel satu bulan s/d tanggal tertentu (dashboard, Excel, PDF). */
export async function laporanBarel(bulan: string, sdMaks: string, fallback: string) {
  const days = daysOfMonth(bulan);
  const first = await dashboard(bulan, days.at(-1)!);
  const terakhir = [...first.lines.kakei.hari, ...first.lines.jiki.hari].filter((h) => h.mcReg + h.mcOt > 0).map((h) => h.tanggal).sort().at(-1);
  const clamp = (d: string) => (d < days[0] ? days[0] : d > days.at(-1)! ? days.at(-1)! : d);
  const sd = clamp(sdMaks && sdMaks.startsWith(bulan) ? sdMaks : terakhir ?? fallback);
  const d = sd === days.at(-1) ? first : await dashboard(bulan, sd);
  const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
  const info = new Map<string, { s: TidakStatus; x?: Harian; ms: MasalahRingkas[] }>();
  for (const L of LINES)
    for (const h of d.lines[L].hari)
      if (h.status === "tidak") {
        const x = hm.get(`${h.tanggal}|${L}`);
        const ms = masalahHari(h.tanggal, L, d.masalah);
        info.set(`${h.tanggal}|${L}`, { s: tidakStatus(x, ms), x, ms });
      }
  const rekapHari = Object.fromEntries(LINES.map((L) => [L, rekapHarianType(d.types, d.hasil, L, sd)])) as Record<Line, ReturnType<typeof rekapHarianType>>;
  return { ...d, bulan, sd, terakhir: terakhir ?? null, info, rekapHari };
}
export type LaporanBarel = Awaited<ReturnType<typeof laporanBarel>>;
