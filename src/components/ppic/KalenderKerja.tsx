"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Status = "Libur" | "Masuk";
type Isi = { status: Status; keterangan: string };
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Kalender kerja satu bulan: klik tanggal untuk mengganti kerja/libur. Senin–Jumat = kerja kecuali ditandai libur. */
export default function KalenderKerja({
  bulan,
  awal,
  boleh,
}: {
  bulan: string;
  awal: { tanggal: string; status: Status; keterangan: string }[];
  boleh: boolean;
}) {
  const router = useRouter();
  const [isi, setIsi] = useState<Record<string, Isi>>(() =>
    Object.fromEntries(awal.map((a) => [a.tanggal, { status: a.status, keterangan: a.keterangan }])),
  );
  const [pilih, setPilih] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);

  const hari = useMemo(() => {
    const [y, m] = bulan.split("-").map(Number);
    const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Array.from({ length: n }, (_, i) => {
      const t = `${bulan}-${pad(i + 1)}`;
      const w = (new Date(`${t}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = Senin
      return { t, tgl: i + 1, w, akhirPekan: w >= 5 };
    });
  }, [bulan]);
  const kerja = (h: (typeof hari)[number]) => {
    const x = isi[h.t];
    return x ? x.status === "Masuk" : !h.akhirPekan;
  };
  const jmlKerja = hari.filter(kerja).length;
  const libur = hari.filter((h) => !h.akhirPekan && !kerja(h));
  const masuk = hari.filter((h) => h.akhirPekan && kerja(h));
  const berubah = useMemo(() => {
    const A = new Map(awal.map((a) => [a.tanggal, a]));
    return hari.some((h) => {
      const a = A.get(h.t);
      const b = isi[h.t];
      return (a?.status ?? null) !== (b?.status ?? null) || (a?.keterangan ?? "") !== (b?.keterangan ?? "");
    });
  }, [awal, hari, isi]);

  function toggle(h: (typeof hari)[number]) {
    if (!boleh) return;
    setPesan(null);
    setPilih(h.t);
    setIsi((m) => {
      const out = { ...m };
      if (out[h.t]) delete out[h.t];
      else out[h.t] = { status: h.akhirPekan ? "Masuk" : "Libur", keterangan: "" };
      return out;
    });
  }

  async function simpan() {
    setBusy(true);
    setPesan(null);
    const res = await fetch("/api/ppic/kalender", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        bulan,
        hari: hari.map((h) => ({
          tanggal: h.t,
          status: isi[h.t]?.status ?? "Default",
          keterangan: isi[h.t]?.keterangan || null,
        })),
      }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      setPesan({ ok: true, t: `Kalender tersimpan: ${jmlKerja} hari kerja.` });
      router.refresh();
    } else setPesan({ ok: false, t: j.error ?? "Gagal menyimpan." });
  }

  const sel = pilih ? hari.find((h) => h.t === pilih) : null;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600">
          <span>
            <b className="text-2xl font-semibold tabular-nums text-slate-900">{jmlKerja}</b> hari kerja
          </span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-white ring-1 ring-slate-300" /> Kerja</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-rose-100 ring-1 ring-rose-300" /> Libur</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-100 ring-1 ring-emerald-300" /> Sabtu/Minggu masuk</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase text-slate-500">
          {HARI.map((h, i) => (
            <div key={h} className={i >= 5 ? "text-rose-500" : ""}>{h}</div>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1.5">
          {Array.from({ length: hari[0].w }, (_, i) => <div key={`k${i}`} />)}
          {hari.map((h) => {
            const k = kerja(h);
            const x = isi[h.t];
            const cls = x
              ? x.status === "Libur"
                ? "bg-rose-50 text-rose-700 ring-rose-300"
                : "bg-emerald-50 text-emerald-700 ring-emerald-300"
              : k
                ? "bg-white text-slate-800 ring-slate-200"
                : "bg-slate-50 text-slate-400 ring-slate-200";
            return (
              <button
                key={h.t}
                type="button"
                disabled={!boleh}
                onClick={() => toggle(h)}
                className={`flex min-h-16 flex-col items-start rounded-xl p-2 text-left ring-1 transition ${cls} ${boleh ? "hover:ring-2 hover:ring-brand-300" : "cursor-default"} ${pilih === h.t ? "ring-2 ring-brand-500" : ""}`}
              >
                <span className="text-sm font-semibold tabular-nums">{h.tgl}</span>
                <span className="mt-auto text-[11px] leading-tight">
                  {x?.keterangan || (x ? (x.status === "Libur" ? "Libur" : "Masuk") : k ? "" : "Libur")}
                </span>
              </button>
            );
          })}
        </div>
        {boleh && <p className="mt-3 text-xs text-slate-500">Klik tanggal untuk mengganti kerja ↔ libur. Senin–Jumat otomatis kerja, Sabtu–Minggu otomatis libur.</p>}
      </div>

      <div className="space-y-4">
        {boleh && sel && isi[sel.t] && (
          <div className="card p-4">
            <div className="text-sm font-semibold text-slate-800">
              {sel.tgl} {isi[sel.t].status === "Libur" ? "libur" : "masuk"}: keterangan
            </div>
            <input
              value={isi[sel.t].keterangan}
              onChange={(e) => setIsi((m) => ({ ...m, [sel.t]: { ...m[sel.t], keterangan: e.target.value } }))}
              placeholder={isi[sel.t].status === "Libur" ? "mis. Natal, cuti bersama" : "mis. lembur kejar delivery"}
              maxLength={120}
              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        )}
        <div className="card p-4 text-sm">
          <div className="font-semibold text-slate-800">Ringkasan</div>
          <dl className="mt-2 space-y-1 text-slate-600">
            <div className="flex justify-between"><dt>Hari kerja</dt><dd className="font-semibold tabular-nums text-slate-900">{jmlKerja}</dd></div>
            <div className="flex justify-between"><dt>Libur di hari kerja</dt><dd className="tabular-nums">{libur.length}</dd></div>
            <div className="flex justify-between"><dt>Sabtu/Minggu masuk</dt><dd className="tabular-nums">{masuk.length}</dd></div>
          </dl>
          {(libur.length > 0 || masuk.length > 0) && (
            <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
              {[...libur, ...masuk]
                .sort((a, b) => a.tgl - b.tgl)
                .map((h) => (
                  <li key={h.t}>
                    <b className="tabular-nums">{h.tgl}</b> {isi[h.t]?.status === "Masuk" ? "masuk" : "libur"}
                    {isi[h.t]?.keterangan ? ` · ${isi[h.t].keterangan}` : ""}
                  </li>
                ))}
            </ul>
          )}
        </div>
        {boleh && (
          <div className="card p-4">
            <button
              type="button"
              disabled={busy || !berubah}
              onClick={simpan}
              className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Menyimpan..." : berubah ? "Simpan kalender" : "Tidak ada perubahan"}
            </button>
            {pesan && <p className={`mt-2 text-sm ${pesan.ok ? "text-emerald-700" : "text-rose-700"}`}>{pesan.t}</p>}
            <p className="mt-2 text-xs text-slate-500">Barrel tetap bisa menambah libur khusus line di Plan Barrel.</p>
          </div>
        )}
      </div>
    </div>
  );
}
