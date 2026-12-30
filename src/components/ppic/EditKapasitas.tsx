"use client";
import { useMemo, useState } from "react";
import { n0 } from "@/components/press/ui";

export type KolomEdit = {
  k: string;
  l: string;
  jenis: "teks" | "angka" | "desimal" | "cavity" | "d";
  edit?: boolean;
  lebar?: string;
};
type Baris = Record<string, string>;
export type ModeEdit = "press" | "molding" | "barel" | "barel_line";

const hitung: Record<
  ModeEdit,
  { l: string; f: (r: Baris) => number | null } | null
> = {
  press: {
    l: "Kapasitas / hari",
    f: (r) => (Number(r.pcs_jam) || 0) * (Number(r.jam_hari) || 0) || null,
  },
  molding: {
    l: "Kapasitas / hari (24 jam)",
    f: (r) => {
      const ct = Number(r.ct);
      const cav = Number(String(r.cavity ?? "").split("/")[0]);
      return ct && cav ? (3600 / ct) * cav * 24 : null;
    },
  },
  barel: null,
  barel_line: null,
};

const cls =
  "w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-sm tabular-nums outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";

/** Tabel master kapasitas yang bisa diubah langsung di sistem (tanpa upload Excel). Hanya PPIC/admin. */
export default function EditKapasitas({
  mode,
  judul,
  sub,
  kolom,
  rows,
  kunci,
  canEdit,
  bisaTambah = false,
  kosongBaru,
}: {
  mode: ModeEdit;
  judul: string;
  sub?: string;
  kolom: KolomEdit[];
  rows: Baris[];
  kunci: string[];
  canEdit: boolean;
  bisaTambah?: boolean;
  kosongBaru?: Baris;
}) {
  const [ubah, setUbah] = useState(false);
  const [data, setData] = useState<Baris[]>(rows);
  const [baru, setBaru] = useState<Set<number>>(new Set());
  const [cari, setCari] = useState("");
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);
  // Barrel: standar baru ikut diterapkan ke input yang sudah tersimpan sejak tanggal ini.
  const [ikut, setIkut] = useState(false);
  const [sejak, setSejak] = useState(() => {
    const d = new Date(Date.now() + 7 * 3600e3).toISOString();
    return `${d.slice(0, 7)}-01`;
  });
  const h = hitung[mode];
  const awal = useMemo(
    () =>
      new Map(
        rows.map((r) => [kunci.map((k) => r[k]).join("|"), JSON.stringify(r)]),
      ),
    [rows, kunci],
  );
  const berubah = data.filter(
    (r, i) =>
      baru.has(i) ||
      awal.get(kunci.map((k) => r[k]).join("|")) !== JSON.stringify(r),
  );
  const tampil = data
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        !cari ||
        Object.values(r).join(" ").toLowerCase().includes(cari.toLowerCase()),
    );

  const set = (i: number, k: string, v: string) =>
    setData((d) => d.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  async function simpan() {
    setBusy(true);
    setPesan(null);
    try {
      const res = await fetch("/api/ppic/kapasitas/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          rows: berubah,
          ...(mode === "barel" && ikut ? { terapkanSejak: sejak } : {}),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setPesan({
        ok: true,
        t:
          `${j.baris} baris tersimpan.` +
          (j.ikut != null ? ` ${j.ikut} baris input ikut diperbarui.` : ""),
      });
      setTimeout(() => location.reload(), 700);
    } catch (e) {
      setPesan({
        ok: false,
        t: e instanceof Error ? e.message : "Gagal menyimpan.",
      });
    } finally {
      setBusy(false);
    }
  }

  const input = (c: KolomEdit, i: number, r: Baris) => {
    const v = r[c.k] ?? "";
    const bisa = ubah && (c.edit || baru.has(i));
    if (!bisa) {
      const isi =
        c.jenis === "angka" && v
          ? n0(Number(v))
          : c.jenis === "desimal" && v
            ? Number(v).toLocaleString("id-ID", { maximumFractionDigits: 3 })
            : v;
      return (
        <span
          className={
            c.jenis === "teks" || c.jenis === "d"
              ? ""
              : "block text-right tabular-nums"
          }
        >
          {isi || <span className="text-rose-600">kosong</span>}
        </span>
      );
    }
    if (c.jenis === "d")
      return (
        <select
          value={v}
          onChange={(e) => set(i, c.k, e.target.value)}
          className={cls}
        >
          <option value="D1">D1</option>
          <option value="D2">D2</option>
        </select>
      );
    return (
      <input
        value={v}
        inputMode={
          c.jenis === "teks" || c.jenis === "cavity" ? "text" : "decimal"
        }
        placeholder={c.jenis === "cavity" ? "mis. 2/4" : ""}
        onChange={(e) =>
          set(
            i,
            c.k,
            c.jenis === "angka" || c.jenis === "desimal"
              ? e.target.value.replace(",", ".").replace(/[^\d.]/g, "")
              : e.target.value,
          )
        }
        onFocus={(e) => e.currentTarget.select()}
        className={`${cls} ${c.jenis === "teks" ? "" : "text-right"} ${c.lebar ?? ""}`}
      />
    );
  };

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-semibold text-slate-900">{judul}</h2>
          {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.length > 12 && (
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari..."
              className="w-40 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-brand-600"
            />
          )}
          {canEdit && !ubah && (
            <button
              type="button"
              onClick={() => setUbah(true)}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
            >
              Ubah langsung
            </button>
          )}
          {canEdit && ubah && bisaTambah && kosongBaru && (
            <button
              type="button"
              onClick={() => {
                setData((d) => [...d, { ...kosongBaru }]);
                setBaru((s) => new Set(s).add(data.length));
                setCari("");
              }}
              className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              + Tambah baris
            </button>
          )}
        </div>
      </div>
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {kolom.map((c) => (
                <th
                  key={c.k}
                  className={`px-3 py-2.5 first:pl-5 ${c.jenis === "teks" || c.jenis === "d" ? "text-left" : "text-right"}`}
                >
                  {c.l}
                </th>
              ))}
              {h && <th className="px-3 py-2.5 pr-5 text-right">{h.l}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tampil.map(({ r, i }) => {
              const beda =
                baru.has(i) ||
                awal.get(kunci.map((k) => r[k]).join("|")) !==
                  JSON.stringify(r);
              const x = h?.f(r);
              return (
                <tr
                  key={i}
                  className={
                    beda && ubah ? "bg-amber-50/60" : "hover:bg-slate-50/70"
                  }
                >
                  {kolom.map((c, ci) => (
                    <td
                      key={c.k}
                      className={`px-3 py-2 first:pl-5 ${ci === 0 ? "font-semibold text-slate-900" : "text-slate-700"}`}
                    >
                      {input(c, i, r)}
                    </td>
                  ))}
                  {h && (
                    <td className="px-3 py-2 pr-5 text-right font-semibold tabular-nums text-slate-900">
                      {x ? n0(Math.round(x)) : "–"}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {ubah && mode === "barel" && berubah.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-950">
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={ikut}
              onChange={(e) => setIkut(e.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
            Terapkan juga ke input Barrel yang sudah tersimpan
          </label>
          <span className={ikut ? "" : "opacity-40"}>sejak tanggal</span>
          <input
            type="date"
            value={sejak}
            disabled={!ikut}
            onChange={(e) => setSejak(e.target.value)}
            className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-sm disabled:opacity-40"
          />
          <span className="basis-full text-xs text-amber-800">
            Tidak dicentang: input lama tetap memakai standar lama, standar
            baru berlaku untuk input berikutnya. Dicentang: input type yang
            diubah sejak tanggal itu dihitung ulang dengan standar baru.
          </span>
        </div>
      )}
      {ubah && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-900 px-5 py-3 text-sm text-white">
          <span className="font-semibold">
            {berubah.length
              ? `${berubah.length} baris diubah`
              : "Belum ada perubahan"}
          </span>
          {pesan && (
            <span className={pesan.ok ? "text-emerald-300" : "text-rose-300"}>
              {pesan.t}
            </span>
          )}
          <button
            type="button"
            onClick={() => location.reload()}
            className="ml-auto rounded-xl px-4 py-2 font-semibold text-slate-300 hover:bg-white/10"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy || !berubah.length}
            onClick={simpan}
            className="rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40"
          >
            {busy ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      )}
    </section>
  );
}
