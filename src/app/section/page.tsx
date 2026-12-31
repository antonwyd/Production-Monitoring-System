import { fontModul } from "@/app/fonts";
import { redirect } from "next/navigation";
import HomeTopBar from "@/components/HomeTopBar";
import { QA_HOME_BY_ROLE, requirePageRole, type Session } from "@/lib/auth";
import { lihatMolding, lihatPress, REPORT_HOME } from "@/lib/features";
import { supaReady } from "@/lib/db/supa";
import { dashboard as barelDashboard } from "@/lib/barel/data";
import { masalahHari, tidakStatus } from "@/lib/barel/logic";
import { dashboard as pressDashboard } from "@/lib/press/data";
import { bacaInduk } from "@/lib/planIndukData";
import { dashboard as moldingDashboard } from "@/lib/molding/data";
import { settingBulan } from "@/lib/barel/data";
import { bolehEditPlan } from "@/lib/ppic";
import { buildToday } from "@/lib/views";
import { addDays, todayJakarta } from "@/lib/dates";

export const metadata = { title: "Pilih Modul Produksi" };
export const dynamic = "force-dynamic";

type Stat = { label: string; value: string; tone?: "good" | "warn" | "bad" };
type Alert = { tone: "bad" | "warn"; text: string; href: string; sec: string };
type Info = { stats: Stat[]; alerts: Alert[] } | null;

const pct = (x: number) => `${(x * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const achTone = (x: number): Stat["tone"] => (x >= 1 ? "good" : x >= 0.9 ? "warn" : "bad");
const nShort = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt` : n >= 1e4 ? `${(n / 1e3).toLocaleString("id-ID", { maximumFractionDigits: 1 })}K` : n.toLocaleString("id-ID");

/** Ringkasan dibatasi waktu: kalau sumber data lambat/gagal, kartu tetap tampil tanpa angka. */
async function safe<T>(p: () => Promise<T>, ms = 6000): Promise<T | null> {
  try {
    return await Promise.race([p(), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
  } catch {
    return null;
  }
}

async function infoBarel(sd: string): Promise<Info> {
  const d = await barelDashboard(sd.slice(0, 7), sd);
  const act = d.lines.kakei.r.act + d.lines.jiki.r.act;
  const plan = d.lines.kakei.r.execSd + d.lines.jiki.r.execSd;
  if (!plan) return null;
  const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
  const st = (["kakei", "jiki"] as const).flatMap((L) => d.lines[L].hari.filter((h) => h.status === "tidak").map((h) => tidakStatus(hm.get(`${h.tanggal}|${L}`), masalahHari(h.tanggal, L, d.masalah))));
  const pdca = st.filter((x) => x === "belum").length;
  const sebab = st.filter((x) => x === "sebab").length;
  const open = d.masalah.filter((m) => m.status === "open").length;
  const belum = d.lines.kakei.r.hariBelum + d.lines.jiki.r.hariBelum;
  const alerts: Alert[] = [];
  if (belum) alerts.push({ tone: "warn", sec: "Barrel", text: `${belum} hari kerja belum diinput`, href: "/barel/input" });
  if (sebab) alerts.push({ tone: "warn", sec: "Barrel", text: `${sebab} hari tidak target, sebab belum diisi`, href: "/barel" });
  if (pdca) alerts.push({ tone: "bad", sec: "Barrel", text: `${pdca} hari ada masalah, PDCA belum dibuat`, href: "/barel/pdca" });
  if (open) alerts.push({ tone: "warn", sec: "Barrel", text: `${open} PDCA masih Open`, href: "/barel/pdca" });
  return {
    stats: [
      { label: "Achv bulan ini", value: pct(act / plan), tone: achTone(act / plan) },
      { label: "Actual", value: `${nShort(act)} pcs` },
    ],
    alerts,
  };
}

async function infoPress(sd: string): Promise<Info> {
  let d = await pressDashboard(sd.slice(0, 7), sd);
  // Sama seperti dashboard Press: s/d tanggal input terakhir.
  const terakhir = d.rows
    .flatMap((r) => r.hari.filter((h) => h.actual != null && h.tanggal <= sd).map((h) => h.tanggal))
    .sort()
    .at(-1);
  if (terakhir && terakhir < sd) d = await pressDashboard(sd.slice(0, 7), terakhir);
  const plan = d.rows.reduce((s, r) => s + r.planSd, 0);
  const act = d.rows.reduce((s, r) => s + r.actualSd, 0);
  if (!plan) return null;
  const tanpa = d.rows.reduce((s, r) => s + r.tanpaPenyebab, 0);
  const loss = d.rows.filter((r) => r.status === "loss").length;
  const alerts: Alert[] = [];
  if (tanpa) alerts.push({ tone: "warn", sec: "Press", text: `${tanpa} hari loss belum ada penyebab`, href: "/press" });
  return {
    stats: [
      { label: "Achv bulan ini", value: pct(act / plan), tone: achTone(act / plan) },
      { label: "MC loss", value: `${loss} MC`, tone: loss ? "warn" : undefined },
    ],
    alerts,
  };
}

async function infoMolding(sd: string): Promise<Info> {
  let d = await moldingDashboard(sd.slice(0, 7), sd);
  const terakhir = d.hasil.map((h) => h.tanggal).filter((t) => t <= sd).sort().at(-1);
  if (terakhir && terakhir < sd) d = await moldingDashboard(sd.slice(0, 7), terakhir);
  const plan = d.rows.reduce((s, r) => s + r.planSd, 0);
  const act = d.rows.reduce((s, r) => s + r.actualSd, 0);
  if (!plan) return null;
  const tanpa = d.rows.reduce((s, r) => s + r.tanpaPenyebab, 0);
  const loss = d.rows.filter((r) => r.status === "loss").length;
  const alerts: Alert[] = [];
  if (tanpa) alerts.push({ tone: "warn", sec: "Molding", text: `${tanpa} hari loss belum ada penyebab`, href: "/molding" });
  return { stats: [{ label: "Achv bulan ini", value: pct(act / plan), tone: achTone(act / plan) }, { label: "MC loss", value: `${loss} MC`, tone: loss ? "warn" : undefined }], alerts };
}

async function infoQa(sd: string): Promise<Info> {
  // Hari libur (Sab/Min) biasanya kosong: pakai hari terakhir yang ada produksinya (maks 4 hari mundur).
  let tgl = sd;
  let v = await buildToday(tgl);
  for (let i = 1; i <= 4 && !v.stats.qty; i++) {
    tgl = addDays(sd, -i);
    v = await buildToday(tgl);
  }
  const s = v.stats;
  const hari = new Date(`${tgl}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
  const alerts: Alert[] = [];
  if (s.waiting) alerts.push({ tone: "warn", sec: "QA", text: `${s.waiting} laporan menunggu validasi`, href: "/?page=leader" });
  if (v.missing.length) alerts.push({ tone: "warn", sec: "QA", text: `${v.missing.length} operator belum lapor (${hari})`, href: "/hari-ini" });
  return {
    stats: [
      { label: `Produksi ${hari}`, value: `${nShort(s.qty)} pcs` },
      { label: "NG rate", value: s.rate == null ? "-" : `${(s.rate * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`, tone: s.rate != null && s.ppm != null && s.ppm > s.ppmMax ? "bad" : "good" },
    ],
    alerts,
  };
}

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const bln = (b: string) => BULAN_PENDEK[Number(b.slice(5, 7)) - 1];
const geser = (b: string, n: number) => {
  const d = new Date(Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/** PPIC: berapa section yang plannya sudah ada untuk bulan ini dan bulan depan. */
async function infoPpic(today: string): Promise<Info> {
  const ini = today.slice(0, 7);
  const depan = geser(ini, 1);
  const cek = async (b: string) => {
    const [p, s] = await Promise.all([bacaInduk(b).catch(() => []), settingBulan(b)]);
    return [p.length ? null : "Monthly Production Plan", s.length ? null : "Barrel"].filter((x): x is string => !!x);
  };
  const [kIni, kDepan] = await Promise.all([cek(ini), cek(depan)]);
  const alerts: Alert[] = [];
  const h = "/ppic";
  if (kIni.length) alerts.push({ tone: "bad", sec: "PPIC", text: `Plan ${bln(ini)} belum ada: ${kIni.join(", ")}`, href: h });
  if (kDepan.length && Number(today.slice(8)) >= 20) alerts.push({ tone: "warn", sec: "PPIC", text: `Plan ${bln(depan)} belum ada: ${kDepan.join(", ")}`, href: h });
  const n = 2;
  return {
    stats: [
      { label: `Plan ${bln(ini)}`, value: `${n - kIni.length}/${n}`, tone: kIni.length ? "bad" : "good" },
      { label: `Plan ${bln(depan)}`, value: `${n - kDepan.length}/${n}`, tone: kDepan.length ? "warn" : "good" },
    ],
    alerts,
  };
}

const ICON: Record<string, string> = {
  ppic: "M4 5h16v15H4zM4 9h16M9 3v4M15 3v4M8 13h3M8 16h6",
  press: "M5 3h14v4H5zM8 7v4M16 7v4M6 11h12v3H6zM9 14v3M15 14v3M4 20h16M7 17h10v3H7z",
  molding: "M4 4h16v6H4zM9 10v4h6v-4M7 14h10l-2 6H9zM12 4v6",
  qa: "M9 3h6v3H9zM6 5h3M15 5h3M6 5v16h12V5M9 13l2 2 4-4",
  barel: "M6 4h12M6 20h12M6 4c-1.3 2.4-1.3 13.6 0 16M18 4c1.3 2.4 1.3 13.6 0 16M5.4 9h13.2M5.4 15h13.2",
  washing: "M12 3c3 4.2 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.8 6-11zM9 15a3 3 0 0 0 3 3",
};

type Sec = { k: string; nama: string; ket: string; href?: string; status: "aktif" | "uji" | "dev" | "belum"; roles?: Session["role"][]; info?: Info; foto: string };

export default async function SectionPage() {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  if (!supaReady()) redirect(QA_HOME_BY_ROLE[session.role]);
  const r = session.role;
  const today = todayJakarta();
  const sd = addDays(today, -1);
  const qaHref = QA_HOME_BY_ROLE[r] === "/ppic" ? "/hari-ini" : QA_HOME_BY_ROLE[r];
  const lead = r === "leader" || r === "admin";
  const press_ = lihatPress(r);
  const molding_ = lihatMolding(r);

  const [barel, press, molding, qa, ppic] = await Promise.all([
    safe(() => infoBarel(sd)),
    press_ ? safe(() => infoPress(sd)) : null,
    molding_ ? safe(() => infoMolding(sd)) : null,
    r === "ppic" ? null : safe(() => infoQa(sd), 9000),
    safe(() => infoPpic(today)),
  ]);

  const SEC: Sec[] = [
    { k: "ppic", nama: "PPIC", ket: "Input plan produksi semua section", href: "/ppic", status: "uji", info: ppic, foto: "/sec-ppic.webp" },
    press_
      ? { k: "press", nama: "Press", ket: "Plan PPIC per MC, hasil harian, loss & PDCA", href: "/press", status: "dev", info: press, foto: "/sec-press.webp" }
      : { k: "press", nama: "Press", ket: "Plan PPIC per MC, hasil harian, loss & PDCA", status: "dev", foto: "/sec-press.webp" },
    molding_
      ? { k: "molding", nama: "Molding", ket: "Plan PPIC per type, hasil per MC, stok & kirim QA", href: "/molding", status: "dev", info: molding, foto: "/sec-molding.webp" }
      : { k: "molding", nama: "Molding", ket: "Plan PPIC per type, hasil per MC, stok & kirim QA", status: "dev", foto: "/sec-molding.webp" },
    { k: "qa", nama: "QA", ket: "Laporan operator, validasi, NG & produktivitas", href: qaHref, status: "aktif", roles: ["leader", "manager", "admin"], info: qa, foto: "/sec-qa.webp" },
    { k: "barel", nama: "Barrel", ket: "M/c harian Kakeishiki & Jiki, plan vs actual", href: "/barel", status: "uji", info: barel, foto: "/sec-barel.webp" },
    { k: "washing", nama: "Washing", ket: "Kirim contoh laporannya, modul dibuatkan", status: "belum", foto: "/sec-washing.webp" },
  ];
  const STATUS = {
    aktif: { t: "Berjalan", c: "bg-emerald-500/90 text-white" },
    uji: { t: "Uji coba", c: "bg-amber-400/95 text-amber-950" },
    dev: { t: "Pengembangan", c: "bg-sky-600/90 text-white" },
    belum: { t: "Belum dimulai", c: "bg-white/85 text-slate-600" },
  };
  const SEC_CHIP: Record<string, string> = {
    PPIC: "bg-violet-50 text-violet-700",
    Barrel: "bg-amber-50 text-amber-800",
    Press: "bg-sky-50 text-sky-700",
    QA: "bg-emerald-50 text-emerald-700",
    Molding: "bg-slate-100 text-slate-700",
  };
  const TONE = { good: "text-emerald-700", warn: "text-amber-700", bad: "text-rose-700" };

  const alerts = [ppic, barel, press, molding, qa].flatMap((i) => i?.alerts ?? []).sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "bad" ? -1 : 1));
  const ringkas = [
    { sec: "QA", i: qa },
    { sec: "Press", i: press },
    { sec: "Molding", i: molding },
    { sec: "Barrel", i: barel },
  ].filter((x) => x.i);

  const quick = [
    ...(lead ? [{ t: "Input Barrel", h: "/barel/input", d: "M6 4h12v16H6zM6 9h12M6 15h12" }] : []),
    ...(lead && press_ ? [{ t: "Input Press", h: "/press/input", d: "M6 3h9l3 3v15H6zM9 11h6M9 15h6M9 7h3" }] : []),
    ...(lead && molding_ ? [{ t: "Input Molding", h: "/molding/input", d: "M6 3h9l3 3v15H6zM9 11h6M9 15h6M9 7h3" }] : []),
    ...(lead ? [{ t: "Validasi QA", h: "/?page=leader", d: "M5 12l4 4 10-10" }] : []),
    ...(r !== "ppic" ? [{ t: "Production Report", h: REPORT_HOME, d: "M4 20V10M10 20V4M16 20v-7M22 20H2" }] : []),
    ...(bolehEditPlan(r) ? [{ t: "Input Plan (PPIC)", h: "/ppic", d: "M4 5h16v15H4zM4 9h16M9 3v4M15 3v4" }] : []),
    { t: "PDCA Barrel", h: "/barel/pdca", d: "M12 3a9 9 0 1 0 9 9M12 7v5l3 2" },
  ].slice(0, 6);

  const tgl = new Date(`${today}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const sdLabel = new Date(`${sd}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

  return (
    <div className={`min-h-screen anim-page ${fontModul}`}>
      <HomeTopBar name={session.name} role={{ operator: "Operator", leader: "Leader", manager: "Manajemen", admin: "Admin", ppic: "PPIC" }[r]} />
      <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-5 lg:px-8 lg:pt-7">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-white to-brand-50 ring-1 ring-slate-200">
          <img src="/login-bearing-1400.webp" alt="" className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[58%] object-cover md:block" />
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] bg-gradient-to-r from-white via-white/30 to-transparent md:block" />
          <div className="pointer-events-none absolute -right-10 -top-16 hidden h-40 w-72 rotate-[-18deg] rounded-full bg-brand-600/80 blur-2xl md:block" />
          <div className="relative px-6 py-7 sm:px-8 sm:py-9 md:max-w-[62%]">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8}>
                <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />
              </svg>
              <span className="capitalize">{tgl}</span>
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Selamat datang, <span className="text-brand-600">{session.name.split(" ")[0]}</span>
            </h1>
            <p className="mt-1 text-lg font-semibold text-slate-800 sm:text-xl">di Production Monitoring System</p>
            <p className="mt-2 text-sm font-medium tracking-wide text-slate-500">Monitoring · Controlling · Improving</p>
            <span className="mt-4 block h-1 w-14 rounded-full bg-brand-600" />
          </div>
        </section>

        {/* Modul */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5 text-lg font-bold text-slate-900">
            <span className="h-5 w-1.5 rounded-full bg-brand-600" />
            Pilih Modul Produksi
          </h2>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs text-slate-600 ring-1 ring-slate-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Angka s/d {sdLabel}
            </span>
            <a
              href="/section"
              title="Muat ulang angka"
              aria-label="Muat ulang angka"
              className="grid h-8 w-8 place-items-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200 transition hover:text-brand-600 hover:ring-brand-200"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
              </svg>
            </a>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {SEC.map((s) => {
            const boleh = !!s.href && (!s.roles || s.roles.includes(r));
            const st = STATUS[s.status];
            const body = (
              <>
                <div className="relative h-24 overflow-hidden sm:h-32">
                  <img src={s.foto} alt="" loading="lazy" className={`h-full w-full object-cover transition duration-500 ${boleh ? "group-hover:scale-105" : "grayscale-[60%]"}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
                  <span className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-sm ${st.c}`}>{st.t}</span>
                </div>
                <div className="relative flex flex-1 flex-col items-center px-3 pb-4 pt-9 text-center">
                  <div className={`absolute -top-7 grid h-14 w-14 place-items-center rounded-full border-4 border-white shadow-md ${boleh ? "bg-brand-600" : "bg-slate-400"}`}>
                    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="white" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                      <path d={ICON[s.k]} />
                    </svg>
                  </div>
                  <div className="text-lg font-bold text-slate-900">{s.nama}</div>
                  <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-xs leading-snug text-slate-500">{s.ket}</p>
                  {s.info ? (
                    <div className="mt-3 grid w-full grid-cols-2 divide-x divide-slate-200 rounded-lg bg-slate-50 py-2">
                      {s.info.stats.map((x) => (
                        <div key={x.label} className="px-1">
                          <div className={`text-sm font-bold tabular-nums ${x.tone ? TONE[x.tone] : "text-slate-900"}`}>{x.value}</div>
                          <div className="text-[10px] leading-tight text-slate-500">{x.label}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 flex w-full items-center justify-center py-2">
                      <span className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${s.status === "dev" ? "bg-sky-50 text-sky-700" : "bg-slate-100 text-slate-500"}`}>
                        {s.status === "dev" && (
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
                          </svg>
                        )}
                        {s.status === "dev" ? "Sedang dikembangkan" : s.status === "belum" ? "Belum tersedia" : "Belum ada data"}
                      </span>
                    </div>
                  )}
                  <div className="mt-auto w-full pt-3">
                    <span
                      className={`flex w-full items-center justify-center gap-1 rounded-lg py-2 text-sm font-semibold ${boleh ? "bg-brand-600 text-white shadow-sm transition group-hover:bg-brand-700" : "bg-slate-100 text-slate-400"}`}
                    >
                      {boleh ? (
                        <>
                          Masuk <span aria-hidden>→</span>
                        </>
                      ) : s.status === "dev" ? (
                        "Dalam pengembangan"
                      ) : s.status === "belum" ? (
                        "Belum dimulai"
                      ) : (
                        "Tidak ada akses"
                      )}
                    </span>
                  </div>
                </div>
              </>
            );
            return boleh ? (
              <a key={s.k} href={s.href} className="card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-600/10">
                {body}
              </a>
            ) : (
              <div key={s.k} className="card flex flex-col overflow-hidden" aria-disabled>
                {body}
              </div>
            );
          })}
        </div>

        {/* Bawah: perlu perhatian, menu cepat (angka ringkasan sudah ada di kartu modul) */}
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <section className="card p-5">
            <h3 className="flex items-center justify-between gap-2 font-bold text-slate-900">
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-brand-600" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M12 4l9 16H3zM12 10v4M12 17h.01" />
                </svg>
                Perlu Perhatian
              </span>
              {alerts.length > 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">{alerts.length}</span>}
            </h3>
            {alerts.length ? (
              <ul className="mt-3 space-y-1.5">
                {alerts.slice(0, 6).map((a, i) => (
                  <li key={i}>
                    <a href={a.href} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition hover:bg-slate-50">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${a.tone === "bad" ? "bg-rose-500" : "bg-amber-400"}`} />
                      <span className={`w-16 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[11px] font-bold ${SEC_CHIP[a.sec] ?? "bg-slate-100 text-slate-600"}`}>{a.sec}</span>
                      <span className="flex-1 text-slate-700">{a.text}</span>
                      <span className="text-slate-300" aria-hidden>
                        ›
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-3 text-sm text-emerald-800">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M5 12l4 4 10-10" />
                </svg>
                Semua aman, tidak ada yang perlu ditindaklanjuti.
              </div>
            )}
          </section>

          <section className="card p-5">
            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-brand-600" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M13 3L4 14h7l-1 7 9-11h-7z" />
              </svg>
              Menu Cepat
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {quick.map((q) => (
                <a
                  key={q.h}
                  href={q.h}
                  className="flex flex-col items-center gap-2 rounded-xl bg-white px-1 py-3.5 text-center shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-200"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6 text-brand-600" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d={q.d} />
                  </svg>
                  <span className="text-xs font-semibold leading-tight text-slate-800">{q.t}</span>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
