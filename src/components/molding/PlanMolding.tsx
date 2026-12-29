"use client";
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { daysOfMonth } from "@/lib/press/logic";
import { bacaTempelMolding, kunciBaris, kunciType, type BarisPlanType } from "@/lib/molding/logic";
import { angkaSel, pecahTabel } from "@/lib/press/tempel";
import { fmtDigits, n0, nK, parseId } from "@/components/press/ui";
import { ALASAN_EKSEKUSI, batasPlanAwal, gabungAlasan, labelTanggal } from "@/lib/planLapis";

type Master = { kode: string; ct: number | null; cavity: string | null };
type Baris = { baris: string; type: string; cavity: string; ct: string; q: Record<string, string> };
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const num = (s: string | undefined) => parseId(s ?? "") ?? 0;
const ctTeks = (v: number | null) => (v == null ? "" : String(Math.round(v * 100) / 100).replace(".", ","));

/**
 * Grid plan Molding PPIC: baris = type (satu type boleh beberapa baris kalau jalan di beberapa MC), kolom = tanggal.
 * Simpan pertama = Plan Awal; setelah tgl 25 bulan sebelumnya tiap simpan = Eksekusi Plan (wajib alasan).
 */
export default function PlanMolding({
  bulan,
  rows: rowsAwal,
  awalRows,
  master,
  mcType,
  revisiBerlaku,
  today,
  terkunci,
  readOnly = false,
  isAdmin = false,
}: {
  bulan: string;
  rows: BarisPlanType[];
  awalRows: BarisPlanType[];
  master: Master[];
  mcType: { kode: string; type: string | null }[];
  revisiBerlaku: number | null;
  today: string;
  terkunci: boolean;
  readOnly?: boolean;
  isAdmin?: boolean;
}) {
  const days = useMemo(() => daysOfMonth(bulan), [bulan]);
  const init = useMemo<Baris[]>(() => {
    const dariPlan = rowsAwal.map((r) => ({
      baris: r.baris,
      type: r.type,
      cavity: r.cavity ?? "",
      ct: ctTeks(r.ct),
      q: Object.fromEntries(Object.entries(r.harian).map(([d, v]) => [d, n0(v)])),
    }));
    if (dariPlan.length || readOnly) return dariPlan;
    // Belum ada plan: semua type master sebagai baris kosong (urut seperti file PPIC).
    return master.map((m) => ({ baris: m.kode, type: m.kode, cavity: m.cavity ?? "", ct: ctTeks(m.ct), q: {} }));
  }, [rowsAwal, master, readOnly]);
  const [rows, setRows] = useState(init);
  const [hanyaIsi, setHanyaIsi] = useState(readOnly || rowsAwal.length > 0);
  const [alasan, setAlasan] = useState("");
  const [kat, setKat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [tempelBuka, setTempelBuka] = useState(false);
  const [tempelTeks, setTempelTeks] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [tambah, setTambah] = useState("");
  const grid = useRef<HTMLTableElement>(null);

  const eksekusi = revisiBerlaku != null && (terkunci || revisiBerlaku > 0);
  const revisiBaru = eksekusi ? revisiBerlaku! + 1 : 0;
  const kunci = (d: string) => eksekusi && !isAdmin && !!today && d <= today;
  const besok = days.find((d) => !kunci(d));
  const awalMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of awalRows) for (const [d, v] of Object.entries(r.harian)) m.set(`${r.baris}|${d}`, Math.round(v));
    return m;
  }, [awalRows]);
  const adaAwal = revisiBerlaku != null;
  const awalQ = (b: string, d: string) => (adaAwal ? (awalMap.get(`${b}|${d}`) ?? 0) : num(init.find((r) => r.baris === b)?.q[d]));
  const mcDari = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const x of mcType) if (x.type) m.set(kunciType(x.type), [...(m.get(kunciType(x.type)) ?? []), x.kode]);
    return m;
  }, [mcType]);

  const sig = (rs: Baris[]) => JSON.stringify(rs.map((r) => [r.baris, r.type, r.cavity, r.ct, days.map((d) => num(r.q[d]))]));
  const berubah = sig(rows) !== sig(init);
  const tot = (r: Baris) => days.reduce((a, d) => a + num(r.q[d]), 0);
  const tampil = rows.map((r, i) => ({ r, i })).filter(({ r }) => !hanyaIsi || tot(r) > 0 || !init.some((x) => x.baris === r.baris) || init.find((x) => x.baris === r.baris)!.q !== r.q);

  const setCell = (i: number, d: string, v: string) => !kunci(d) && setRows((rs) => rs.map((r, j) => (j === i ? { ...r, q: { ...r.q, [d]: fmtDigits(v) } } : r)));

  const fokus = (vi: number, c: number) => {
    const el = grid.current?.querySelector<HTMLInputElement>(`input[data-r="${vi}"][data-c="${c}"]`);
    if (el) (el.focus(), el.select());
  };
  function navigasi(e: KeyboardEvent<HTMLInputElement>, vi: number, c: number) {
    const k = e.key;
    let nr = vi;
    let nc = c;
    if (k === "ArrowDown" || k === "Enter") nr = e.shiftKey && k === "Enter" ? vi - 1 : vi + 1;
    else if (k === "ArrowUp") nr = vi - 1;
    else if (k === "Tab") {
      nc = e.shiftKey ? c - 1 : c + 1;
      if (nc >= days.length) ((nc = 0), (nr = vi + 1));
      if (nc < 0) ((nc = days.length - 1), (nr = vi - 1));
    } else if (k === "ArrowRight" && (e.currentTarget.selectionStart ?? 0) >= e.currentTarget.value.length) nc = c + 1;
    else if (k === "ArrowLeft" && (e.currentTarget.selectionEnd ?? 0) === 0) nc = c - 1;
    else return;
    if (nr < 0 || nr >= tampil.length || nc < 0 || nc >= days.length) return;
    e.preventDefault();
    fokus(nr, nc);
  }
  function tempelSel(e: ClipboardEvent<HTMLInputElement>, vi: number, c0: number) {
    const teks = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(teks.trim())) return;
    e.preventDefault();
    const blok = pecahTabel(teks);
    const target = new Map(tampil.map((t, k) => [t.i, k - vi]));
    setRows((rs) =>
      rs.map((r, i) => {
        const b = blok[target.get(i) ?? -1];
        if (!b) return r;
        const q = { ...r.q };
        b.forEach((v, k) => {
          const d = days[c0 + k];
          if (!d || kunci(d)) return;
          const a = angkaSel(v);
          q[d] = a ? a.toLocaleString("id-ID") : "";
        });
        return { ...r, q };
      }),
    );
    setInfo(`${blok.length} baris × ${Math.max(...blok.map((b) => b.length))} kolom ditempel mulai ${tampil[vi]?.r.baris} tanggal ${Number(days[c0].slice(8))}.`);
  }
  function terapkanTempelan() {
    const hasil = bacaTempelMolding(tempelTeks, days.length);
    if (!hasil.length) return setInfo("Tidak ada baris plan yang terbaca. Salin mulai dari kolom No / Part Name sampai tanggal terakhir.");
    const kunci_ = kunciBaris(hasil.map((h) => h.type));
    const baru = new Map(hasil.map((h, k) => [kunci_[k], h]));
    setRows((rs) => {
      const sisa = rs.map((x) => {
        const b = baru.get(x.baris) ?? [...baru.entries()].find(([k]) => kunciType(k) === kunciType(x.baris))?.[1];
        if (!b) return { ...x, q: Object.fromEntries(Object.entries(x.q).filter(([d]) => kunci(d))) };
        const q: Record<string, string> = { ...x.q };
        days.forEach((d, k) => {
          if (!kunci(d)) q[d] = b.qty[k] ? b.qty[k].toLocaleString("id-ID") : "";
        });
        return { ...x, cavity: b.cavity ?? x.cavity, ct: b.ct != null ? ctTeks(b.ct) : x.ct, q };
      });
      const ada = new Set(sisa.map((x) => kunciType(x.baris)));
      const tambahan = [...baru.entries()]
        .filter(([k]) => !ada.has(kunciType(k)))
        .map(([k, b]) => ({ baris: k, type: b.type, cavity: b.cavity ?? "", ct: ctTeks(b.ct), q: Object.fromEntries(days.map((d, j) => [d, b.qty[j] ? b.qty[j].toLocaleString("id-ID") : ""]).filter(([, v]) => v)) }));
      return [...sisa, ...tambahan];
    });
    const total = hasil.reduce((a, h) => a + h.qty.reduce((b, x) => b + x, 0), 0);
    setInfo(`${hasil.length} baris type terbaca, total ${n0(total)} pcs. Cek lalu Simpan.`);
    setHanyaIsi(true);
    setTempelBuka(false);
    setTempelTeks("");
  }
  function tambahBaris() {
    const t = tambah.trim();
    if (!t) return;
    const m = master.find((x) => kunciType(x.kode) === kunciType(t));
    const nama = m?.kode ?? t;
    setRows((rs) => {
      const [k] = kunciBaris([...rs.map((r) => r.type), nama]).slice(-1);
      return [...rs, { baris: k, type: nama, cavity: m?.cavity ?? "", ct: ctTeks(m?.ct ?? null), q: {} }];
    });
    setTambah("");
    setInfo(`Baris ${nama} ditambahkan di paling bawah.`);
  }
  const hapusBaris = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i));

  const totalHari = days.map((d) => rows.reduce((a, r) => a + num(r.q[d]), 0));
  const totalAll = totalHari.reduce((a, b) => a + b, 0);
  const totalAwal = adaAwal ? [...awalMap.values()].reduce((a, b) => a + b, 0) : totalAll;
  const selAwal = adaAwal ? rows.reduce((a, r) => a + days.filter((d) => num(r.q[d]) !== awalQ(r.baris, d)).length, 0) : 0;
  const typeAktif = new Set(rows.filter((r) => tot(r) > 0).map((r) => kunciType(r.type))).size;
  const tanpaMc = rows.filter((r) => tot(r) > 0 && !mcDari.get(kunciType(r.type))?.length).map((r) => r.type);

  async function simpan() {
    setMsg(null);
    if (totalAll <= 0) return setMsg({ ok: false, t: "Plan masih kosong." });
    if (eksekusi && !kat) return setMsg({ ok: false, t: "Pilih alasan perubahan dulu." });
    setBusy(true);
    try {
      const res = await fetch("/api/molding/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulan,
          alasan: eksekusi ? gabungAlasan(kat, alasan) : "",
          rows: rows
            .filter((r) => tot(r) > 0)
            .map((r) => ({ baris: r.baris, type: r.type.trim(), cavity: r.cavity.trim() || null, ct: r.ct ? Number(r.ct.replace(",", ".")) || null : null, harian: Object.fromEntries(days.map((d) => [d, num(r.q[d])]).filter(([, v]) => (v as number) > 0)) })),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: `Tersimpan sebagai ${j.revisi === 0 ? "Plan Awal" : `Eksekusi revisi ${j.revisi}`}.` });
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  const kartu = [
    { t: "Plan Awal", v: totalAwal, s: revisiBerlaku == null ? "belum diisi" : terkunci ? `terkunci sejak ${labelTanggal(batasPlanAwal(bulan))}` : `terbuka s/d ${labelTanggal(batasPlanAwal(bulan))}`, c: "text-slate-900", u: "pcs" },
    {
      t: "Eksekusi Plan",
      v: totalAll,
      s: selAwal ? `${totalAll - totalAwal >= 0 ? "+" : ""}${n0(totalAll - totalAwal)} pcs vs Plan Awal` : "sama dengan Plan Awal",
      c: totalAll < totalAwal ? "text-amber-700" : totalAll > totalAwal ? "text-sky-700" : "text-slate-900",
      u: "pcs",
    },
    { t: "Type dengan plan", v: typeAktif, s: tanpaMc.length ? `${tanpaMc.length} belum punya MC di Type per MC` : "semua sudah punya MC", c: tanpaMc.length ? "text-amber-700" : "text-slate-900", u: "type" },
  ];

  return (
    <div>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className={`rounded-2xl p-4 shadow-sm ring-1 ${eksekusi ? "bg-amber-50 ring-amber-200" : "bg-sky-50 ring-sky-200"}`}>
          <div className={`text-[11px] font-bold uppercase tracking-wider ${eksekusi ? "text-amber-700" : "text-sky-700"}`}>{readOnly ? "Plan yang berlaku" : "Sedang mengisi"}</div>
          <div className="mt-1 text-lg font-bold text-slate-900">{eksekusi ? `Eksekusi Plan · revisi ${readOnly ? revisiBerlaku : revisiBaru}` : "Plan Awal"}</div>
          <div className="mt-0.5 text-xs leading-snug text-slate-600">
            {eksekusi
              ? isAdmin && !readOnly
                ? "Admin: semua tanggal bisa dikoreksi. Wajib pilih alasan."
                : besok
                  ? `Bisa diubah mulai ${labelTanggal(besok)}. Tanggal sebelumnya terkunci.`
                  : "Semua tanggal bulan ini sudah lewat."
              : `Boleh diganti sampai ${labelTanggal(batasPlanAwal(bulan))}, setelah itu terkunci.`}
          </div>
        </div>
        {kartu.map((k) => (
          <div key={k.t} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{k.t}</div>
            <div className={`mt-1 text-2xl font-bold tabular-nums ${k.c}`}>
              {n0(k.v)} <span className="text-sm font-semibold text-slate-400">{k.u}</span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">{k.s}</div>
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="mb-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => (setTempelBuka(!tempelBuka), setInfo(null))} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              {tempelBuka ? "Tutup" : "Tempel dari Excel PPIC (1 bulan)"}
            </button>
            <p className="min-w-0 flex-1 text-sm text-slate-500">
              Seperti Excel: klik sel, ketik, pindah dengan <b>panah / Enter / Tab</b>. Blok angka di Excel bisa di-<b>Ctrl+V</b> di sel mana saja.
            </p>
          </div>
          {tempelBuka && (
            <div className="mt-3 grid gap-2">
              <p className="text-sm text-slate-600">
                Di file <b>Plan Molding</b>, blok mulai kolom <b>No</b> sampai tanggal terakhir (baris Plan, Actual, Balance boleh ikut, hanya baris Plan yang dibaca), Ctrl+C, lalu tempel di bawah. Baris dicocokkan
                dengan nama type. Type yang muncul dua kali (dua MC) jadi dua baris.
              </p>
              <textarea
                autoFocus
                value={tempelTeks}
                onChange={(e) => setTempelTeks(e.target.value)}
                rows={6}
                placeholder={"2\t6900 T1X\t\t8.2\t2/4\tPlan\t18,000\t18,000\t...\n19\t608-X3\t\t7\t4/4\tPlan\t9,800\t49,000\t..."}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
              />
              <div>
                <button type="button" disabled={!tempelTeks.trim()} onClick={terapkanTempelan} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
                  Masukkan ke tabel
                </button>
              </div>
            </div>
          )}
          {info && <p className="mt-2 text-sm font-medium text-emerald-700">{info}</p>}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-slate-500">
        <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
          <input type="checkbox" checked={hanyaIsi} onChange={(e) => setHanyaIsi(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
          Hanya type dengan plan
        </label>
        <span className="text-slate-300">|</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-100 ring-1 ring-amber-300" /> beda dari Plan Awal
        </span>
        {eksekusi && !isAdmin && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-slate-200 ring-1 ring-slate-300" /> terkunci (sudah lewat)
          </span>
        )}
        <span>
          Kolom <b>MC</b> = MC yang type aktifnya sama (menu Type per MC). Target per MC = plan type dibagi rata ke MC itu.
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <div className="max-h-[68vh] overflow-auto">
          <table ref={grid} className="border-separate border-spacing-0 text-[13px]">
            <thead className="sticky top-0 z-20">
              <tr className="bg-slate-50 text-slate-500">
                <th className="sticky left-0 z-30 min-w-[170px] border-b border-r border-slate-200 bg-slate-50 py-2 pl-4 pr-2 text-left text-[11px] font-semibold uppercase tracking-wider md:min-w-[230px]">Part / Type</th>
                {days.map((d) => {
                  const w = dow(d);
                  return (
                    <th key={d} className={`min-w-[72px] border-b border-slate-200 px-1 py-1.5 text-center font-normal ${kunci(d) ? "bg-slate-100/80 text-slate-400" : w === 0 ? "bg-rose-50/70 text-rose-500" : w === 6 ? "bg-slate-100 text-slate-500" : ""}`}>
                      <div className="text-[10px] uppercase tracking-wide">
                        {kunci(d) && (
                          <svg viewBox="0 0 24 24" className="-mt-0.5 mr-0.5 inline h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
                          </svg>
                        )}
                        {HARI[w]}
                      </div>
                      <div className="text-sm font-semibold text-slate-700">{Number(d.slice(8))}</div>
                    </th>
                  );
                })}
                <th className="sticky right-0 z-30 min-w-[110px] border-b border-l border-slate-200 bg-slate-50 px-3 text-right text-[11px] font-semibold uppercase tracking-wider">Total</th>
              </tr>
            </thead>
            <tbody>
              {tampil.length === 0 && (
                <tr>
                  <td colSpan={days.length + 2} className="px-4 py-10 text-center text-sm text-slate-500">
                    {readOnly ? "Plan bulan ini belum diisi PPIC." : "Belum ada type dengan plan. Tempel dari Excel PPIC, atau matikan filter \u201cHanya type dengan plan\u201d."}
                  </td>
                </tr>
              )}
              {tampil.map(({ r, i }, vi) => {
                const t = tot(r);
                const mc = mcDari.get(kunciType(r.type)) ?? [];
                const dobel = r.baris !== r.type;
                return (
                  <tr key={r.baris} className="group">
                    <td className="sticky left-0 z-10 border-b border-r border-slate-100 bg-white py-1.5 pl-4 pr-2 group-hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{r.type}</span>
                        {dobel && <span className="rounded bg-sky-50 px-1.5 text-[10px] font-semibold text-sky-700 ring-1 ring-sky-200">MC lain</span>}
                        {!readOnly && t === 0 && !init.some((x) => x.baris === r.baris && tot(x) > 0) && (
                          <button type="button" onClick={() => hapusBaris(i)} className="ml-auto rounded px-1 text-[11px] text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Hapus baris kosong">
                            ✕
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500">
                        <span title="Cycle time (detik)">CT {r.ct || "-"}</span>
                        <span className="text-slate-300">·</span>
                        <span title="Cavity aktif / total">cav {r.cavity || "-"}</span>
                        <span className="text-slate-300">·</span>
                        {mc.length ? <span className="font-medium text-emerald-700">{mc.join(", ")}</span> : <span className={t ? "font-medium text-amber-600" : "text-slate-400"}>belum ada MC</span>}
                      </div>
                    </td>
                    {days.map((d, c) => {
                      const v = num(r.q[d]);
                      const w = dow(d);
                      const a = awalQ(r.baris, d);
                      const beda = adaAwal && v !== a;
                      const k = kunci(d);
                      const bg = k ? "bg-slate-100/70" : w === 0 ? "bg-rose-50/40" : w === 6 ? "bg-slate-50" : "";
                      const tip = beda ? `Plan Awal: ${n0(a)} → Eksekusi: ${n0(v)}` : undefined;
                      return (
                        <td key={d} className={`border-b border-slate-100 p-0.5 ${bg}`}>
                          {readOnly || k ? (
                            <div title={tip} className={`px-1.5 py-1 text-right tabular-nums ${beda ? "rounded bg-amber-100 font-semibold text-amber-900 ring-1 ring-amber-300" : v ? (k ? "text-slate-500" : "text-slate-700") : "text-slate-200"}`}>
                              {v ? n0(v) : "·"}
                            </div>
                          ) : (
                            <input
                              inputMode="numeric"
                              value={r.q[d] ?? ""}
                              onChange={(e) => setCell(i, d, e.target.value)}
                              onKeyDown={(e) => navigasi(e, vi, c)}
                              onPaste={(e) => tempelSel(e, vi, c)}
                              onFocus={(e) => e.currentTarget.select()}
                              data-r={vi}
                              data-c={c}
                              title={tip}
                              aria-label={`${r.type} tanggal ${Number(d.slice(8))}`}
                              className={`w-[68px] rounded-md border px-1.5 py-1 text-right tabular-nums outline-none transition focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 ${beda ? "border-amber-300 bg-amber-50 font-semibold text-amber-900" : v ? "border-transparent bg-transparent text-slate-800 hover:border-slate-200" : "border-transparent bg-transparent hover:border-slate-200"}`}
                            />
                          )}
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 border-b border-l border-slate-100 bg-white px-3 text-right group-hover:bg-slate-50">
                      <div className="font-semibold tabular-nums text-slate-900">{t ? n0(t) : "-"}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="sticky bottom-0 z-20">
              <tr className="bg-slate-50 font-semibold">
                <td className="sticky left-0 z-30 border-r border-t border-slate-200 bg-slate-50 py-2 pl-4 text-xs uppercase tracking-wider text-slate-500">Total per hari</td>
                {totalHari.map((t, k) => (
                  <td key={days[k]} className="border-t border-slate-200 px-1.5 text-right text-xs tabular-nums text-slate-600">
                    {t ? nK(t) : ""}
                  </td>
                ))}
                <td className="sticky right-0 z-30 border-l border-t border-slate-200 bg-slate-50 px-3 text-right tabular-nums text-slate-900">{n0(totalAll)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {!readOnly && (
        <div className="mt-3 flex flex-wrap items-center gap-2 px-1 text-sm">
          <span className="text-slate-500">Tambah baris type (mis. type yang sama di MC lain):</span>
          <input
            list="molding-type-master"
            value={tambah}
            onChange={(e) => setTambah(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && tambahBaris()}
            placeholder="pilih / ketik type"
            className="w-48 rounded-lg border border-slate-300 px-2.5 py-1.5 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
          />
          <datalist id="molding-type-master">
            {master.map((m) => (
              <option key={m.kode} value={m.kode} />
            ))}
          </datalist>
          <button type="button" onClick={tambahBaris} disabled={!tambah.trim()} className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40">
            + Tambah
          </button>
        </div>
      )}

      {!readOnly && (
        <div className="sticky bottom-16 z-30 mt-4 lg:bottom-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl">
            <div className="leading-tight">
              <div className="font-semibold tabular-nums">{n0(totalAll)} pcs</div>
              <div className="text-xs text-slate-400">{typeAktif} type dengan plan</div>
            </div>
            {eksekusi && berubah && (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400">alasan:</span>
                {ALASAN_EKSEKUSI.map((a) => (
                  <button
                    key={a.k}
                    type="button"
                    title={a.ket}
                    onClick={() => setKat(kat === a.k ? "" : a.k)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${kat === a.k ? "bg-white text-slate-900 ring-white" : "text-slate-300 ring-slate-600 hover:ring-slate-400"}`}
                  >
                    {a.k}
                  </button>
                ))}
                <input
                  className="min-w-[200px] flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-white placeholder:text-slate-500 outline-none focus:border-slate-400"
                  placeholder="Catatan, mis. PO 608-X3 naik"
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                />
              </div>
            )}
            {msg && <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>{msg.t}</span>}
            <button disabled={busy || !berubah} onClick={simpan} className="ml-auto rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40">
              {busy ? "Menyimpan..." : !berubah ? (revisiBerlaku == null ? "Isi plan dulu" : "Belum ada perubahan") : eksekusi ? `Simpan Eksekusi (revisi ${revisiBaru})` : "Simpan Plan Awal"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
