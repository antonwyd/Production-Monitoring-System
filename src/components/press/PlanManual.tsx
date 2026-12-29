"use client";
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { capacityHari, daysOfMonth, type Mesin, type PlanCell } from "@/lib/press/logic";
import { bacaTempelanBulan, pecahTabel, angkaSel } from "@/lib/press/tempel";
import { fmtDigits, n0, nK, parseId } from "./ui";

type Baris = { mesin: Mesin; type: string; q: Record<string, string> };
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const num = (s: string | undefined) => parseId(s ?? "") ?? 0;

/** Grid plan PPIC: baris = MC, kolom = tanggal. Simpan = revisi baru (0 = Original Plan). */
export default function PlanManual({
  bulan,
  jam,
  mesin,
  cells,
  revisiBerlaku,
  readOnly = false,
  api = "/api/press/plan",
  types = [],
}: {
  bulan: string;
  jam: number;
  mesin: Mesin[];
  cells: PlanCell[];
  revisiBerlaku: number | null;
  readOnly?: boolean;
  api?: string;
  types?: string[];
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
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [tempelBuka, setTempelBuka] = useState(false);
  const [tempelTeks, setTempelTeks] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const grid = useRef<HTMLTableElement>(null);
  const revisiBaru = revisiBerlaku == null ? 0 : revisiBerlaku + 1;
  const sig = (rs: Baris[]) => JSON.stringify(rs.map((r) => [r.type, days.map((d) => num(r.q[d]))]));
  const berubah = sig(rows) !== sig(init);

  const setCell = (i: number, d: string, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, q: { ...r.q, [d]: fmtDigits(v) } } : r)));
  const setType = (i: number, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, type: v } : r)));
  function isiCepat(i: number, mode: "kerja" | "sabtu" | "semua" | "kosong") {
    const v = mode === "kosong" ? "" : fmtDigits(cepat);
    if (mode !== "kosong" && !v) return;
    setRows((rs) =>
      rs.map((r, j) => {
        if (j !== i) return r;
        const q = { ...r.q };
        for (const d of days) {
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
          if (!d) return;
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
        const q: Record<string, string> = {};
        days.forEach((d, k) => (q[d] = b.qty[k] ? b.qty[k].toLocaleString("id-ID") : ""));
        return { ...x, type: b.type ?? x.type, q };
      }),
    );
    setInfo(`${r.baris.length} MC terisi dari Excel${r.tidakDikenal.length ? `; tidak dikenal: ${r.tidakDikenal.join(", ")}` : ""}. Cek lalu Simpan.`);
    setTempelBuka(false);
    setTempelTeks("");
  }

  const totalHari = days.map((d) => rows.reduce((a, r) => a + num(r.q[d]), 0));
  const totalAll = totalHari.reduce((a, b) => a + b, 0);
  const capIssue = rows.reduce((a, r) => {
    const cap = capacityHari(r.mesin.std_pcs_jam, jam);
    return a + (cap == null ? 0 : days.filter((d) => num(r.q[d]) > cap).length);
  }, 0);

  async function simpan() {
    setMsg(null);
    if (totalAll <= 0) return setMsg({ ok: false, t: "Plan masih kosong." });
    if (revisiBaru > 0 && !alasan.trim()) return setMsg({ ok: false, t: "Isi alasan revisi dulu." });
    setBusy(true);
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulan,
          alasan,
          rows: rows.map((r) => ({ mesin_id: r.mesin.id, type: r.type.trim() || null, harian: Object.fromEntries(days.map((d) => [d, num(r.q[d])]).filter(([, v]) => (v as number) > 0)) })),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: `Tersimpan sebagai ${j.revisi === 0 ? "Original Plan" : `revisi ${j.revisi}`}.` });
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!readOnly && (
        <div className="mb-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => (setTempelBuka(!tempelBuka), setInfo(null))} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              {tempelBuka ? "Tutup" : "Tempel dari Excel (1 bulan)"}
            </button>
            <p className="min-w-0 flex-1 text-sm text-slate-500">
              Bisa seperti Excel: klik sel, ketik, pindah dengan <b>panah / Enter / Tab</b>. Salin blok angka di Excel lalu <b>Ctrl+V</b> di sel mana saja, angka menyebar ke kanan dan ke bawah.
            </p>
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
                    <th key={d} className={`min-w-[76px] border-b border-slate-200 px-1 py-1.5 text-center font-normal ${w === 0 ? "bg-rose-50/70 text-rose-500" : w === 6 ? "bg-slate-100 text-slate-500" : ""}`}>
                      <div className="text-[10px] uppercase tracking-wide">{HARI[w]}</div>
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
                              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition ${buka === i ? "bg-brand-600 text-white" : "text-brand-600 hover:bg-brand-50"}`}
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
                      const bg = w === 0 ? "bg-rose-50/40" : w === 6 ? "bg-slate-50" : "";
                      return (
                        <td key={d} className={`border-b border-slate-100 p-0.5 ${bg}`}>
                          {readOnly ? (
                            <div className={`px-1.5 py-1 text-right tabular-nums ${lewat ? "rounded bg-purple-100 text-purple-900" : v ? "text-slate-700" : "text-slate-200"}`}>{v ? n0(v) : "·"}</div>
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
                              className={`w-[72px] rounded-md border px-1.5 py-1 text-right tabular-nums outline-none transition focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 ${lewat ? "border-purple-300 bg-purple-50 text-purple-900" : v ? "border-transparent bg-transparent text-slate-800 hover:border-slate-200" : "border-transparent bg-transparent hover:border-slate-200"}`}
                              title={lewat ? `Melebihi kapasitas ${n0(cap)}` : undefined}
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
            {revisiBaru > 0 && (
              <input
                className="min-w-[240px] flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-white placeholder:text-slate-500 outline-none focus:border-slate-400"
                placeholder="Alasan revisi (wajib), mis. order customer naik"
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
              />
            )}
            {msg && <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>{msg.t}</span>}
            <button disabled={busy || !berubah} onClick={simpan} className="ml-auto rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40">
              {busy ? "Menyimpan..." : !berubah ? (revisiBerlaku == null ? "Isi plan dulu" : "Belum ada perubahan") : revisiBaru === 0 ? "Simpan Original Plan" : `Simpan revisi ${revisiBaru}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
