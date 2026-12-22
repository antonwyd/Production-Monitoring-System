import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import { Pdca, PrioBadge, StatusBadge } from "@/components/press/pdcaUi";
import { geserBulan, n0, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { dashboard } from "@/lib/barel/data";
import { LINE_LABEL, LINES, masalahHari, tidakStatus, type Line } from "@/lib/barel/logic";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMasalah, type MasalahLengkap } from "@/lib/press/pdca";
import { ddmmyyyy, langkah, tahap, targetAkhir, terlambat } from "@/lib/press/pdca-logic";

export const metadata = { title: "Barrel: PDCA" };
export const dynamic = "force-dynamic";

const tgl = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default async function BarelPdcaPage({ searchParams }: { searchParams: Promise<{ bulan?: string; status?: string; id?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  const q = await searchParams;
  const today = todayJakarta();
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : addDays(today, -1).slice(0, 7);
  const fStatus = q.status === "open" || q.status === "close" ? q.status : "";

  if (!supaReady())
    return (
      <AppShell session={session} active="barel-pdca">
        <div className="w-full px-4 pb-10 pt-6 lg:px-6">
          <div className="card p-6">Database produksi belum disambungkan.</div>
        </div>
      </AppShell>
    );

  const [semua, d] = await Promise.all([daftarMasalah("barel"), dashboard(bulan, today)]);
  const rows = semua.map((m) => {
    const target = targetAkhir(m, m.tindakan);
    return { m, t: tahap(m, m.tindakan), target, over: terlambat({ ...m, target_selesai: target }, today, m.tindakan), closed: m.status === "close", l: langkah(m, m.tindakan) };
  });
  const open = rows.filter((r) => !r.closed);
  const closeBln = rows.filter((r) => r.closed && r.m.ditutup_pada?.slice(0, 7) === today.slice(0, 7));
  const list = rows.filter((r) => (fStatus === "open" ? !r.closed : fStatus === "close" ? r.closed : true)).sort((a, b) => Number(a.closed) - Number(b.closed) || Number(b.over) - Number(a.over) || b.m.id - a.m.id);

  // Hari tidak target bulan ini yang masih perlu tindakan.
  const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
  const tidak = LINES.flatMap((L) =>
    d.lines[L].hari
      .filter((h) => h.status === "tidak")
      .map((h) => {
        const x = hm.get(`${h.tanggal}|${L}`);
        return { L, h, x, s: tidakStatus(x, masalahHari(h.tanggal, L, d.masalah)) };
      }),
  ).sort((a, b) => b.h.tanggal.localeCompare(a.h.tanggal));
  const perluPdca = tidak.filter((t) => t.s === "belum");
  const perluSebab = tidak.filter((t) => t.s === "sebab");

  const pilih = list.find((r) => String(r.m.id) === q.id) ?? list[0];
  const href = (o: { status?: string; id?: number }) => {
    const p = new URLSearchParams({ bulan, ...((o.status ?? fStatus) && { status: o.status ?? fStatus }), ...(o.id && { id: String(o.id) }) });
    return `/barel/pdca?${p}`;
  };
  const lostL = { kakei: d.lines.kakei.r.mnLoss, jiki: d.lines.jiki.r.mnLoss };
  const lostTot = lostL.kakei + lostL.jiki;
  const tuntas = rows.length ? (rows.length - open.length) / rows.length : null;
  const overdue = open.filter((r) => r.over).length;
  const perlu = perluPdca.length + perluSebab.length;

  const tab = (k: string, label: string, n: number) => {
    const on = fStatus === k;
    return (
      <a key={k} href={href({ status: k })} className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${on ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
        {label} <span className="tabular-nums text-slate-400">{n}</span>
      </a>
    );
  };

  return (
    <AppShell session={session} active="barel-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <BarelHeader
          actions={
            <>
              <Stepper label={namaBulan(bulan)} prev={`/barel/pdca?bulan=${geserBulan(bulan, -1)}`} next={`/barel/pdca?bulan=${geserBulan(bulan, 1)}`} />
              {canEdit && (
                <a href="/barel/pdca/baru" className="btn-primary h-10 px-4 text-sm">
                  + Buat PDCA baru
                </a>
              )}
            </>
          }
          active="pdca"
          canInput={canEdit}
          canPlan={canEdit || session.role === "ppic"}
          title="PDCA Barrel"
          sub={`Tindak lanjut hari tidak target · ${namaBulan(bulan)}`}
        ></BarelHeader>

        <div className="grid gap-4 md:grid-cols-3">
          <Kartu
            t="Hari tidak target"
            badge={
              tidak.length
                ? perlu
                  ? { l: `${perlu} perlu tindakan`, c: "bg-amber-100 text-amber-800" }
                  : { l: "Semua ada tindakan", c: "bg-emerald-100 text-emerald-800" }
                : { l: "Tidak ada", c: "bg-emerald-100 text-emerald-800" }
            }
            v={n0(tidak.length)}
            u="hari"
            s={
              tidak.length
                ? [...new Set(tidak.map((t) => t.h.tanggal))]
                    .sort()
                    .map((x) => `${Number(x.slice(8))}/${Number(x.slice(5, 7))}`)
                    .join(", ")
                : `Semua hari kerja ${namaBulan(bulan)} target`
            }
          />
          <Kartu
            t="PDCA open"
            badge={tuntas == null ? undefined : { l: `${Math.round(tuntas * 100)}% tuntas`, c: open.length ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800" }}
            v={n0(open.length)}
            u="butuh tindak lanjut"
            c={open.length ? "text-amber-700" : "text-emerald-700"}
            s={`Close bulan ini ${closeBln.length}${overdue ? ` · ${overdue} overdue` : ""}${perluPdca.length ? ` · ${perluPdca.length} hari masalah belum PDCA` : ""}`}
            warn={overdue > 0 || perluPdca.length > 0}
          />
          <Kartu
            t="Total lost time"
            badge={{ l: namaBulan(bulan), c: "bg-slate-100 text-slate-700" }}
            v={n0(lostTot)}
            u="menit"
            c={lostTot ? "text-rose-700" : "text-slate-900"}
            s={`Kakeishiki ${n0(lostL.kakei)} · Jiki ${n0(lostL.jiki)} mnt${perluSebab.length ? ` · ${perluSebab.length} hari sebab belum diisi` : ""}`}
          />
        </div>

        {(perluPdca.length > 0 || perluSebab.length > 0) && (
          <section className="card mt-5 p-4 lg:p-5">
            <h2 className="text-base font-semibold text-slate-900">Perlu ditindaklanjuti</h2>
            <p className="text-sm text-slate-500">Hari tidak target di {namaBulan(bulan)} yang belum punya PDCA atau belum diisi sebabnya.</p>
            <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {[...perluPdca, ...perluSebab].map(({ L, h, x, s }) => (
                <li key={`${h.tanggal}${L}`} className={`flex items-center gap-3 rounded-xl p-3 ring-1 ${s === "belum" ? "bg-rose-50/60 ring-rose-200" : "bg-orange-50/60 ring-orange-200"}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900">
                      {tgl(h.tanggal)} · {LINE_LABEL[L as Line]}
                    </div>
                    <div className="truncate text-xs text-slate-600">
                      {n0(h.mcReg)} dari {n0(h.execMc)} M/c{s === "belum" && x?.masalah ? ` · ${x.masalah}` : ""}
                    </div>
                  </div>
                  {canEdit &&
                    (s === "belum" ? (
                      <a href={`/barel/pdca/baru?line=${L}&tanggal=${h.tanggal}`} className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700">
                        Buat PDCA
                      </a>
                    ) : (
                      <a href={`/barel/input?tanggal=${h.tanggal}`} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-orange-700 ring-1 ring-orange-300 hover:bg-orange-50">
                        Isi sebab
                      </a>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-5 grid items-start gap-5 xl:grid-cols-12">
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Daftar kasus</h2>
                <p className="text-xs text-slate-500">Pilih kasus untuk melihat siklus PDCA-nya.</p>
              </div>
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {tab("", "Semua", rows.length)}
                {tab("open", "Open", open.length)}
                {tab("close", "Close", rows.length - open.length)}
              </div>
            </div>
            {list.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                Belum ada masalah{fStatus ? " untuk filter ini" : ""}. {canEdit && "Klik “+ Buat PDCA baru” untuk mencatat masalah."}
              </p>
            ) : (
              <ul className="max-h-[720px] divide-y divide-slate-100 overflow-y-auto">
                {list.map(({ m, t, target, over, closed, l }) => {
                  const on = pilih?.m.id === m.id;
                  return (
                    <li key={m.id}>
                      <a href={`${href({ id: m.id })}#detail`} className={`relative block px-5 py-3 transition ${on ? "bg-brand-50/60" : over ? "bg-rose-50/40 hover:bg-rose-50/70" : "hover:bg-slate-50"}`}>
                        {on && <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-brand-600" />}
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="tabular-nums text-slate-500">
                            #{m.id} · {tgl(m.tanggal_mulai)} · {m.line ? (LINE_LABEL[m.line as Line] ?? m.line) : "Umum"}
                            {m.kategori_4m ? ` · ${m.kategori_4m}` : ""}
                          </span>
                          <StatusBadge closed={closed} overdue={over} />
                        </div>
                        <div className="mt-1 truncate font-semibold text-slate-900">{m.judul}</div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-slate-500">
                            PIC {m.pic || "-"} · Target {target ? ddmmyyyy(target) : "-"}
                            {!closed ? ` · ${t}` : ""}
                          </span>
                          <Pdca l={l} />
                        </div>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section id="detail" className="scroll-mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 xl:col-span-7">
            {pilih ? <Detail r={pilih} canEdit={canEdit} /> : <div className="py-10 text-center text-sm text-slate-500">Pilih kasus di daftar untuk melihat detail PDCA.</div>}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function Kartu({ t, v, u, s, c = "text-slate-900", badge, warn }: { t: string; v: string; u: string; s: string; c?: string; badge?: { l: string; c: string }; warn?: boolean }) {
  return (
    <div className="flex h-full flex-col justify-between gap-2 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t}</span>
        {badge && <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${badge.c}`}>{badge.l}</span>}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-3xl font-bold tabular-nums ${c}`}>{v}</span>
        <span className="text-sm text-slate-500">{u}</span>
      </div>
      <div className={`text-xs ${warn ? "font-semibold text-rose-700" : "text-slate-500"}`}>{s}</div>
    </div>
  );
}

type Row = { m: MasalahLengkap; t: string; target: string | null; over: boolean; closed: boolean; l: { P: boolean; D: boolean; C: boolean; A: boolean } };

/** Ringkasan satu siklus PDCA (baca saja). Ubah isi dan Close tetap di halaman detail, supaya alur persetujuan tidak berubah. */
function Detail({ r, canEdit }: { r: Row; canEdit: boolean }) {
  const { m, target, over, closed, l } = r;
  const whys = [m.why1, m.why2, m.why3, m.why4, m.why5].filter((x): x is string => !!x && x.trim() !== "");
  const kosong = <span className="italic text-slate-400">Belum diisi</span>;
  const box: { k: "P" | "D" | "C" | "A"; judul: string; warna: string; isi: React.ReactNode }[] = [
    {
      k: "P",
      judul: "Plan · akar masalah & rencana",
      warna: "bg-brand-600",
      isi: (
        <>
          {m.akar_masalah ? (
            <p>
              <b className="text-slate-800">Akar masalah:</b> {m.akar_masalah}
            </p>
          ) : (
            kosong
          )}
          {whys.length > 0 && <p className="mt-1 text-xs text-slate-500">5 Why: {whys.join(" → ")}</p>}
          {m.tindakan.length > 0 && (
            <ul className="mt-2 grid gap-1">
              {m.tindakan.map((x) => (
                <li key={x.id} className="flex gap-2 text-xs">
                  <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${x.status === "Selesai" ? "bg-emerald-500" : "bg-amber-400"}`} />
                  <span>
                    {x.tindakan}
                    <span className="text-slate-400">
                      {x.pic ? ` · ${x.pic}` : ""}
                      {x.target ? ` · ${ddmmyyyy(x.target)}` : ""} · {x.status}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      ),
    },
    {
      k: "D",
      judul: "Do · pelaksanaan",
      warna: "bg-sky-700",
      isi: m.do_pelaksanaan ? (
        <p>
          {m.do_pelaksanaan}
          {m.do_tanggal ? <span className="text-slate-400"> · {ddmmyyyy(m.do_tanggal)}</span> : null}
        </p>
      ) : (
        kosong
      ),
    },
    {
      k: "C",
      judul: "Check · verifikasi hasil",
      warna: "bg-amber-600",
      isi:
        m.check_hasil || m.check_sesudah ? (
          <>
            {m.check_hasil && <p>{m.check_hasil}</p>}
            {(m.check_sebelum || m.check_sesudah) && (
              <p className="mt-1 text-xs text-slate-500">
                Sebelum: {m.check_sebelum || "-"} → Sesudah: {m.check_sesudah || "-"}
              </p>
            )}
            {m.check_efektif != null && <p className={`mt-1 text-xs font-semibold ${m.check_efektif ? "text-emerald-700" : "text-rose-700"}`}>{m.check_efektif ? "✓ Efektif" : "✗ Belum efektif"}</p>}
          </>
        ) : (
          kosong
        ),
    },
    {
      k: "A",
      judul: "Act · standarisasi",
      warna: "bg-emerald-600",
      isi:
        m.act_standar || m.act_pencegahan || m.act_sop ? (
          <>
            {m.act_standar && <p>{m.act_standar}</p>}
            {m.act_pencegahan && <p className="mt-1 text-xs text-slate-500">Pencegahan: {m.act_pencegahan}</p>}
            {m.act_sop && <p className="mt-1 text-xs text-slate-500">SOP: {m.act_sop}</p>}
          </>
        ) : (
          kosong
        ),
    },
  ];
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-brand-700">PDCA #{m.id}</span>
            <StatusBadge closed={closed} overdue={over} />
            <PrioBadge p={m.prioritas} />
          </div>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            {tgl(m.tanggal_mulai)} · {m.judul}
          </h2>
          <div className="mt-0.5 text-xs tabular-nums text-slate-500">
            {m.line ? (LINE_LABEL[m.line as Line] ?? m.line) : "Umum"}
            {m.kategori_4m ? ` · ${m.kategori_4m}` : ""}
            {m.downtime_jam != null ? ` · stop ${n0(m.downtime_jam)} jam` : ""}
            {m.dampak_pcs != null ? ` · loss ${n0(m.dampak_pcs)} pcs` : ""} · PIC {m.pic || "-"} · Target {target ? ddmmyyyy(target) : "-"}
          </div>
        </div>
        <Pdca l={l} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {box.map((b) => (
          <div key={b.k} className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/70">
            <div className="flex items-center gap-2">
              <span className={`grid h-6 w-6 place-items-center rounded-md text-xs font-bold text-white ${b.warna}`}>{b.k}</span>
              <span className="text-sm font-semibold text-slate-900">{b.judul}</span>
              {l[b.k] && <span className="ml-auto text-xs font-semibold text-emerald-700">✓</span>}
            </div>
            <div className="mt-2 text-sm leading-relaxed text-slate-600">{b.isi}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span className="text-xs text-slate-500">
          {closed ? `Ditutup ${m.ditutup_oleh ? `oleh ${m.ditutup_oleh}` : ""}${m.ditutup_pada ? ` · ${ddmmyyyy(m.ditutup_pada.slice(0, 10))}` : ""}` : "Isi tiap langkah, catatan dan Close ada di halaman detail."}
        </span>
        <a href={`/barel/pdca/${m.id}`} className="btn-primary h-10 px-4 text-sm">
          {canEdit && !closed ? "Buka & isi PDCA →" : "Lihat detail →"}
        </a>
      </div>
    </div>
  );
}
