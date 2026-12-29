"use client";
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { capacityHari, daysOfMonth, type Mesin, type PlanCell } from "@/lib/press/logic";
import { bacaTempelanBulan, pecahTabel, angkaSel } from "@/lib/press/tempel";
import { fmtDigits, n0, nK, parseId } from "./ui";
import { ALASAN_EKSEKUSI, batasPlanAwal, gabungAlasan, labelTanggal } from "@/lib/planLapis";

type Baris = { mesin: Mesin; type: string; q: Record<string, string> };
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const num = (s: string | undefined) => parseId(s ?? "") ?? 0;

/** Grid plan PPIC: baris = MC, kolom = tanggal. Simpan = revisi baru (0 = Plan Awal). */
export default function PlanManual({
  bulan,
  jam,
  mesin,
  cells,
  revisiBerlaku,
  readOnly = false,
  api = "/api/press/plan",
  types = [],
  awalCells,
  today = "",
  terkunci = false,
  isAdmin = false,
}: {
  bulan: string;
  jam: number;
  mesin: Mesin[];
  cells: PlanCell[];
  revisiBerlaku: number | null;
  readOnly?: boolean;
  api?: string;
  types?: string[];
  /** Plan Awal (revisi 0); sama dengan cells kalau belum ada eksekusi. */
  awalCells?: PlanCell[];
  today?: string;
  /** Plan Awal sudah lewat batas tgl 25 bulan sebelumnya. */
  terkunci?: boolean;
  isAdmin?: boolean;
}) {
  const days = useMemo(() => daysOfMonth(bulan), [bulan]);
  const init = useMemo<Baris[]>(
    () =>
      mesin.map((m) => {
        const mine = cells.filter((c) => c.mesin_id === m.id);
        const q: Record<string, string> = {};
        for (const c of mine) q[c.tanggal] = n0(c.qty);
        return { mesin: m, type: mine.find((c) => c.type)?.type ?? m.type_utama ?? "", q };
      }),
    [mesin, cells],
  );
  const [rows, setRows] = useState(init);
  const [buka, setBuka] = useState<number | null>(null);
  const [cepat, setCepat] = useState("");
  const [alasan, setAlasan] = useState("");
  const [kat, setKat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [tempelBuka, setTempelBuka] = useState(false);
  const [tempelTeks, setTempelTeks] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const grid = useRef<HTMLTableElement>(null);
  // Mode: Plan Awal (masih terbuka / belum ada) atau Eksekusi Plan (revisi baru, wajib alasan, tanggal lewat dikunci).
  const eksekusi = revisiBerlaku != null && (terkunci || revisiBerlaku > 0);
  const revisiBaru = eksekusi ? revisiBerlaku! + 1 : 0;
  const kunci = (d: string) => eksekusi && !isAdmin && !!today && d <= today;
  const awalMap = useMemo(() => new Map((awalCells ?? cells).map((c) => [`${c.mesin_id}|${c.tanggal}`, Math.round(Number(c.qty))])), [awalCells, cells]);
  const awalQ = (m: number, d: string) => awalMap.get(`${m}|${d}`) ?? 0;
  const adaEksekusi = revisiBerlaku != null && revisiBerlaku > 0;
  const besok = days.find((d) => !kunci(d));
  const sig = (rs: Baris[]) => JSON.stringify(rs.map((r) => [r.type, days.map((d) => num(r.q[d]))]));
  const berubah = sig(rows) !== sig(init);

  const setCell = (i: number, d: string, v: string) => !kunci(d) && setRows((rs) => rs.map((r, j) => (j === i ? { ...r, q: { ...r.q, [d]: fmtDigits(v) } } : r)));
  const setType = (i: number, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, type: v } : r)));
  function isiCepat(i: number, mode: "kerja" | "sabtu" | "semua" | "kosong") {
    const v = mode === "kosong" ? "" : fmtDigits(cepat);
    if (mode !== "kosong" && !v) return;
    setRows((rs) =>
      rs.map((r, j) => {
        if (j !== i) return r;
        const q = { ...r.q };
        for (const d of days) {
          if (kunci(d)) continue;
          const w = dow(d);
          if (mode === "semua" || mode === "kosong" || (mode === "kerja" && w >= 1 && w <= 5) || (mode === "sabtu" && w >= 1 && w <= 6)) q[d] = v;
        }
        return { ...r, q };
      }),
    );
    setBuka(null);
    setCepat("");
  }

  /* ---------- Seperti Excel: pindah sel dengan panah / Enter / Tab, tempel blok dari Excel ---------- */
  const fokus = (r: number, c: number) => {
    const el = grid.current?.querySelector<HTMLInputElement>(`input[data-r="${r}"][data-c="${c}"]`);
    if (el) {
      el.focus();
      el.select();
    }
  };
  function navigasi(e: KeyboardEvent<HTMLInputElement>, r: number, c: number) {
    const k = e.key;
    let nr = r;
    let nc = c;
    if (k === "ArrowDown" || k === "Enter") nr = e.shiftKey && k === "Enter" ? r - 1 : r + 1;
    else if (k === "ArrowUp") nr = r - 1;
    else if (k === "Tab") {
      nc = e.shiftKey ? c - 1 : c + 1;
      if (nc >= days.length) ((nc = 0), (nr = r + 1));
      if (nc < 0) ((nc = days.length - 1), (nr = r - 1));
    } else if (k === "ArrowRight" && (e.currentTarget.selectionStart ?? 0) >= e.currentTarget.value.length) nc = c + 1;
    else if (k === "ArrowLeft" && (e.currentTarget.selectionEnd ?? 0) === 0) nc = c - 1;
    else if (k === "Delete" && e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === e.currentTarget.value.length) return setCell(r, days[c], "");
    else return;
    if (nr < 0 || nr >= rows.length || nc < 0 || nc >= days.length) return;
    e.preventDefault();
    fokus(nr, nc);
  }
  function tempelSel(e: ClipboardEvent<HTMLInputElement>, r0: number, c0: number) {
    const teks = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(teks.trim())) return; // satu angka: biarkan tempel biasa
    e.preventDefault();
    const blok = pecahTabel(teks);
    setRows((rs) =>
      rs.map((r, i) => {
        const b = blok[i - r0];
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
    setInfo(`${blok.length} baris × ${Math.max(...blok.map((b) => b.length))} kolom ditempel mulai ${rows[r0]?.mesin.kode} tanggal ${Number(days[c0].slice(8))}.`);
  }
  function terapkanTempelan() {
    const r = bacaTempelanBulan(
      tempelTeks,
      rows.map((x) => x.mesin.kode),
      days.length,
      types,
    );
    if (!r.baris.length) return setInfo("Tidak ada baris yang diawali nomor MC. Salin mulai dari kolom MC.");
    const per = new Map(r.baris.map((b) => [b.kode, b]));
    setRows((rs) =>
      rs.map((x) => {
        const b = per.get(x.mesin.kode);
        if (!b) return x;
        const q: Record<string, string> = { ...x.q };
        days.forEach((d, k) => {
          if (!kunci(d)) q[d] = b.qty[k] ? b.qty[k].toLocaleString("id-ID") : "";
        });
        return { ...x, type: b.type ?? x.type, q };
      }),
    );
    setInfo(`${r.baris.length} MC terisi dari Excel${r.tidakDikenal.length ? `; tidak dikenal: ${r.tidakDikenal.join(", ")}` : ""}. Cek lalu Simpan.`);
    setTempelBuka(false);
    setTempelTeks("");
  }

  const totalHari = days.map((d) => rows.reduce((a, r) => a + num(r.q[d]), 0));
  const totalAll = totalHari.reduce((a, b) => a + b, 0);
  const totalAwal = [...awalMap.values()].reduce((a, b) => a + b, 0);
  const selAwal = rows.reduce((a, r) => a + days.filter((d) => num(r.q[d]) !== awalQ(r.mesin.id, d)).length, 0);
  const selBerubah = rows.reduce((a, r, i) => a + days.filter((d) => num(r.q[d]) !== num(init[i]?.q[d])).length, 0);
  const capIssue = rows.reduce((a, r) => {
    const cap = capacityHari(r.mesin.std_pcs_jam, jam);
    return a + (cap == null ? 0 : days.filter((d) => num(r.q[d]) > cap).length);
  }, 0);

  async function simpan() {
    setMsg(null);
    if (totalAll <= 0) return setMsg({ ok: false, t: "Plan masih kosong." });
    if (eksekusi && !kat) return setMsg({ ok: false, t: "Pilih alasan perubahan dulu." });
    setBusy(true);
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulan,
          alasan: eksekusi ? gabungAlasan(kat, alasan) : "",
          rows: rows.map((r) => ({ mesin_id: r.mesin.id, type: r.type.trim() || null, harian: Object.fromEntries(days.map((d) => [d, num(r.q[d])]).filter(([, v]) => (v as number) > 0)) })),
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

  const ringkas = [
    { t: "Plan Awal", v: totalAwal, s: revisiBerlaku == null ? "belum diisi" : terkunci ? `terkunci sejak ${labelTanggal(batasPlanAwal(bulan))}` : `terbuka s/d ${labelTanggal(batasPlanAwal(bulan))}`, c: "text-slate-900" },
    {
      t: "Eksekusi Plan",
      v: totalAll,
      s: adaEksekusi || selAwal ? `${totalAll - totalAwal >= 0 ? "+" : ""}${n0(totalAll - totalAwal)} pcs vs Plan Awal` : "sama dengan Plan Awal",
      c: totalAll < totalAwal ? "text-amber-700" : totalAll > totalAwal ? "text-sky-700" : "text-slate-900",
    },
    { t: "Sel berubah", v: selAwal, s: selAwal ? "dari Plan Awal, ditandai kuning" : "tidak ada perubahan", c: selAwal ? "text-amber-700" : "text-slate-900", unit: "sel" },
  ];

  return (
    <div>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className={`rounded-2xl p-4 shadow-sm ring-1 ${eksekusi ? "bg-amber-50 ring-amber-200" : "bg-sky-50 ring-sky-200"}`}>
          <div className={`text-[11px] font-bold uppercase tracking-wider ${eksekusi ? "text-amber-700" : "text-sky-700"}`}>{readOnly ? "Plan yang berlaku" : "Sedang mengisi"}</div>
          <div className="mt-1 text-lg font-bold text-slate-900">{eksekusi ? `Eksekusi Plan${revisiBaru ? ` · revisi ${readOnly ? revisiBerlaku : revisiBaru}` : ""}` : "Plan Awal"}</div>
          <div className="mt-0.5 text-xs leading-snug text-slate-600">
            {eksekusi
              ? isAdmin && !readOnly
                ? "Admin: semua tanggal bisa dikoreksi."
                : besok
                  ? `Bisa diubah mulai ${labelTanggal(besok)}. Tanggal sebelumnya terkunci.`
                  : "Semua tanggal bulan ini sudah lewat."
              : `Boleh diganti sampai ${labelTanggal(batasPlanAwal(bulan))}, setelah itu terkunci.`}
          </div>
        </div>
        {ringkas.map((k) => (
          <div key={k.t} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{k.t}</div>
            <div className={`mt-1 text-2xl font-bold tabular-nums ${k.c}`}>
              {n0(k.v)} <span className="text-sm font-semibold text-slate-400">{k.unit ?? "pcs"}</span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">{k.s}</div>
          </div>
        ))}
      </div>
      {!readOnly && (
        <div className="mb-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => (setTempelBuka(!tempelBuka), setInfo(null))} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              {tempelBuka ? "Tutup" : "Tempel dari Excel (1 bulan)"}
            </button>
            <p className="text-sm text-slate-500">
              Ketik seperti Excel (<b>panah / Enter / Tab</b>), atau <b>Ctrl+V</b> blok angka dari Excel.
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5" title="Arahkan kursor ke sel untuk melihat angka Plan Awal">
                <span className="h-3 w-3 rounded bg-amber-100 ring-1 ring-amber-300" /> beda dari Plan Awal
              </span>
              {eksekusi && !isAdmin && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-slate-200 ring-1 ring-slate-300" /> terkunci
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-purple-100 ring-1 ring-purple-300" /> melebihi kapasitas
              </span>
            </div>
          </div>
          {tempelBuka && (
            <div className="mt-3 grid gap-2">
              <p className="text-sm text-slate-600">
                Di Excel, blok mulai kolom <b>MC</b> sampai tanggal terakhir (boleh ikut baris judul, kolom type dan kolom total), Ctrl+C, lalu tempel di bawah. Baris dicocokkan dengan nomor MC.
              </p>
              <textarea
                autoFocus
                value={tempelTeks}
                onChange={(e) => setTempelTeks(e.target.value)}
                rows={6}
                placeholder={"MC01\t627-J D1\t24000\t24000\t...\nMC02\t629-J D2\t18000\t..."}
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
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <div className="max-h-[68vh] overflow-auto">
          <table ref={grid} className="border-separate border-spacing-0 text-[13px]">
            <thead className="sticky top-0 z-20">
              <tr className="bg-slate-50 text-slate-500">
                <th className="sticky left-0 z-30 min-w-[150px] border-b border-r md:min-w-[210px] border-slate-200 bg-slate-50 py-2 pl-4 pr-2 text-left text-[11px] font-semibold uppercase tracking-wider">Mesin</th>
                {days.map((d) => {
                  const w = dow(d);
                  return (
                    <th key={d} className={`min-w-[76px] border-b border-slate-200 px-1 py-1.5 text-center font-normal ${kunci(d) ? "bg-slate-100/80 text-slate-400" : w === 0 ? "bg-rose-50/70 text-rose-500" : w === 6 ? "bg-slate-100 text-slate-500" : ""}`}>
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
              {rows.map((r, i) => {
                const cap = capacityHari(r.mesin.std_pcs_jam, jam);
                const tot = days.reduce((a, d) => a + num(r.q[d]), 0);
                const over = cap == null ? 0 : days.filter((d) => num(r.q[d]) > cap).length;
                return (
                  <tr key={r.mesin.id} className="group">
                    <td className="sticky left-0 z-10 border-b border-r border-slate-100 bg-white py-1.5 pl-4 pr-2 group-hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{r.mesin.kode}</span>
                        <span className="text-[11px] text-slate-400">{r.mesin.jenis ?? ""}</span>
                        {!readOnly && (
                          <div className="relative ml-auto">
                            <button
                              type="button"
                              onClick={() => {
                                setBuka(buka === i ? null : i);
                                setCepat("");
                              }}
                              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition ${buka === i ? "bg-brand-600 text-white" : "text-brand-600 opacity-0 hover:bg-brand-50 focus:opacity-100 group-hover:opacity-100"}`}
                            >
                              Isi cepat
                            </button>
                            {buka === i && (
                              <div className="absolute left-0 top-7 z-40 w-64 rounded-xl bg-white p-3 shadow-xl ring-1 ring-slate-200">
                                <div className="mb-2 text-xs font-medium text-slate-600">Qty per hari untuk {r.mesin.kode}</div>
                                <input
                                  autoFocus
                                  inputMode="numeric"
                                  value={cepat}
                                  onChange={(e) => setCepat(fmtDigits(e.target.value))}
                                  onKeyDown={(e) => e.key === "Enter" && isiCepat(i, "kerja")}
                                  className="mb-2 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-right tabular-nums outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
                                  placeholder={cap ? `kapasitas ${n0(cap)}` : "mis. 24.000"}
                                />
                                <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                                  <button type="button" onClick={() => isiCepat(i, "kerja")} className="rounded-lg bg-brand-600 py-1.5 text-white hover:bg-brand-700">
                                    Sen–Jum
                                  </button>
                                  <button type="button" onClick={() => isiCepat(i, "sabtu")} className="rounded-lg bg-slate-100 py-1.5 text-slate-700 hover:bg-slate-200">
                                    Sen–Sab
                                  </button>
                                  <button type="button" onClick={() => isiCepat(i, "semua")} className="rounded-lg bg-slate-100 py-1.5 text-slate-700 hover:bg-slate-200">
                                    Tiap hari
                                  </button>
                                </div>
                                <button type="button" onClick={() => isiCepat(i, "kosong")} className="mt-2 w-full rounded-lg py-1 text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                                  Kosongkan baris
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        {readOnly ? (
                          <span>{r.type || "-"}</span>
                        ) : (
                          <input
                            value={r.type}
                            onChange={(e) => setType(i, e.target.value)}
                            placeholder="type"
                            className="-ml-1 w-20 rounded border border-transparent px-1 hover:border-slate-200 focus:border-brand-600 focus:outline-none"
                            aria-label={`Type ${r.mesin.kode}`}
                          />
                        )}
                        <span className="text-slate-300">·</span>
                        <span title="Kapasitas per hari = std pcs/jam × jam kerja">{cap == null ? <span className="text-amber-600">std belum diisi</span> : `kap ${nK(cap)}`}</span>
                      </div>
                    </td>
                    {days.map((d, c) => {
                      const v = num(r.q[d]);
                      const lewat = cap != null && v > cap;
                      const w = dow(d);
                      const a = awalQ(r.mesin.id, d);
                      const beda = v !== a;
                      const tip = beda ? `Plan Awal: ${n0(a)} → Eksekusi: ${n0(v)}` : lewat ? `Melebihi kapasitas ${n0(cap)}` : undefined;
                      const k = kunci(d);
                      const bg = k ? "bg-slate-100/70" : w === 0 ? "bg-rose-50/40" : w === 6 ? "bg-slate-50" : "";
                      return (
                        <td key={d} className={`border-b border-slate-100 p-0.5 ${bg}`}>
                          {readOnly || k ? (
                            <div
                              title={tip}
                              className={`px-1.5 py-1 text-right tabular-nums ${beda ? "rounded bg-amber-100 font-semibold text-amber-900 ring-1 ring-amber-300" : lewat ? "rounded bg-purple-100 text-purple-900" : v ? (k ? "text-slate-500" : "text-slate-700") : "text-slate-200"}`}
                            >
                              {v ? n0(v) : "·"}
                            </div>
                          ) : (
                            <input
                              inputMode="numeric"
                              value={r.q[d] ?? ""}
                              onChange={(e) => setCell(i, d, e.target.value)}
                              onKeyDown={(e) => navigasi(e, i, c)}
                              onPaste={(e) => tempelSel(e, i, c)}
                              onFocus={(e) => e.currentTarget.select()}
                              data-r={i}
                              data-c={c}
                              className={`w-[72px] rounded-md border px-1.5 py-1 text-right tabular-nums outline-none transition focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 ${beda ? "border-amber-300 bg-amber-50 font-semibold text-amber-900" : lewat ? "border-purple-300 bg-purple-50 text-purple-900" : v ? "border-transparent bg-transparent text-slate-800 hover:border-slate-200" : "border-transparent bg-transparent hover:border-slate-200"}`}
                              title={tip}
                              aria-label={`${r.mesin.kode} tanggal ${Number(d.slice(8))}`}
                            />
                          )}
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 border-b border-l border-slate-100 bg-white px-3 text-right group-hover:bg-slate-50">
                      <div className="font-semibold tabular-nums text-slate-900">{tot ? n0(tot) : "-"}</div>
                      {over > 0 && <div className="text-[10px] font-medium text-purple-700">{over} hari &gt; kap</div>}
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
        <div className="sticky bottom-16 z-30 mt-4 lg:bottom-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl">
            <div className="leading-tight">
              <div className="font-semibold tabular-nums">{n0(totalAll)} pcs</div>
              <div className="text-xs text-slate-400">{capIssue ? <span className="text-purple-300">{capIssue} sel melebihi kapasitas</span> : "Semua di bawah kapasitas"}</div>
            </div>
            {eksekusi && berubah && (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400">{selBerubah} sel diubah · alasan:</span>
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
                  placeholder="Catatan, mis. PO 627-J turun 20%"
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
