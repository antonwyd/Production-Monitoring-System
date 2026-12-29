"use client";
import { useRef, useState } from "react";

type Pv = { jenis: string; pesan: string[]; [k: string]: unknown };
const n0 = (n: number) => Math.round(n).toLocaleString("id-ID");

function ringkas(d: Pv): { t: string; v: string }[] {
  const a = (k: string) => (Array.isArray(d[k]) ? (d[k] as unknown[]) : []);
  if (d.jenis === "press") {
    const r = a("press") as { pcs_jam: number; jam_hari: number }[];
    return [
      { t: "MC terbaca", v: `${r.length} MC` },
      {
        t: "Kapasitas per hari",
        v: `${n0(r.reduce((s, x) => s + x.pcs_jam * x.jam_hari, 0))} pcs`,
      },
    ];
  }
  if (d.jenis === "molding") {
    const r = a("molding") as {
      type: string;
      mc: string;
      pcs_jam: number;
      jam_hari: number;
    }[];
    return [
      { t: "Baris type × MC", v: `${r.length}` },
      { t: "Type", v: `${new Set(r.map((x) => x.type)).size}` },
      { t: "MC", v: `${new Set(r.map((x) => x.mc)).size}` },
    ];
  }
  if (d.jenis === "barel") {
    const w = d.wash as { type: { qty_busket: number | null }[] } | null;
    return [
      { t: "Type Barrel", v: `${a("type").length}` },
      { t: "Line", v: `${a("line").length}` },
      ...(w
        ? [
            {
              t: "Type Washing (QTY terisi)",
              v: `${w.type.filter((x) => x.qty_busket).length} / ${w.type.length}`,
            },
          ]
        : []),
    ];
  }
  return [
    { t: "Type Washing", v: `${a("type").length}` },
    { t: "Mesin", v: `${a("mesin").length}` },
  ];
}

const NAMA: Record<string, string> = {
  press: "Kapasitas Press per MC",
  molding: "Kapasitas Molding per Type × MC",
  barel: "Konversi Barrel & Washing",
  washing: "Konversi Washing",
};

export default function UploadKapasitas({
  template,
  label,
}: {
  template: string;
  label: string;
}) {
  const inp = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pv, setPv] = useState<Pv | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function kirim(f: File, preview: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch(
        `/api/ppic/kapasitas${preview ? "?preview=1" : ""}`,
        { method: "POST", body: fd },
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal.");
      if (preview) setPv(j.data);
      else {
        setMsg({
          ok: true,
          t: `${NAMA[j.jenis] ?? "Master"} tersimpan (${j.baris} baris). Target harian langsung memakai angka baru.`,
        });
        setPv(null);
        setFile(null);
        setTimeout(() => location.reload(), 1200);
      }
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-slate-900">Upload {label}</div>
          <div className="text-sm text-slate-500">
            Isi template, lalu upload. Isi file dicek dulu sebelum disimpan.
          </div>
        </div>
        <a
          href={template}
          download
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
          </svg>
          Template Excel
        </a>
        <button
          type="button"
          disabled={busy}
          onClick={() => inp.current?.click()}
          className="btn-primary h-10 px-4 text-sm disabled:opacity-50"
        >
          {busy && !pv ? "Membaca..." : "Pilih file"}
        </button>
        <input
          ref={inp}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = "";
            setFile(f);
            setPv(null);
            if (f) kirim(f, true);
          }}
        />
      </div>
      {pv && file && (
        <div className="anim-in mt-4 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <span className="font-semibold text-slate-900">{file.name}</span>
              <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
                {NAMA[pv.jenis]}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => (setPv(null), setFile(null))}
                className="h-9 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => kirim(file, false)}
                className="btn-primary h-9 px-4 text-sm disabled:opacity-50"
              >
                {busy ? "Menyimpan..." : "Simpan master"}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ringkas(pv).map((k) => (
              <div
                key={k.t}
                className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {k.t}
                </div>
                <div className="font-bold tabular-nums text-slate-900">
                  {k.v}
                </div>
              </div>
            ))}
          </div>
          {pv.pesan.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
              {pv.pesan.slice(0, 12).map((p) => (
                <li key={p}>• {p}</li>
              ))}
              {pv.pesan.length > 12 && (
                <li>… dan {pv.pesan.length - 12} catatan lain</li>
              )}
            </ul>
          )}
        </div>
      )}
      {msg && (
        <p
          className={`mt-3 text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}
        >
          {msg.t}
        </p>
      )}
    </div>
  );
}
