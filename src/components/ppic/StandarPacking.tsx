"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { fmtDigits, n0, parseId } from "@/components/press/ui";

type Baris = { item: string; qty: string; asal: string | null };

export default function StandarPacking({
  awal,
  boleh,
}: {
  awal: { item: string; qty: number | null }[];
  boleh: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Baris[]>(() =>
    awal.map((r) => ({
      item: r.item,
      qty: r.qty ? n0(r.qty) : "",
      asal: r.item,
    })),
  );
  const [cari, setCari] = useState("");
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);

  const tampil = useMemo(
    () =>
      rows
        .map((r, i) => ({ r, i }))
        .filter(
          ({ r }) => !cari || r.item.toLowerCase().includes(cari.toLowerCase()),
        ),
    [rows, cari],
  );
  const kosong = rows.filter((r) => r.item && !r.qty).length;
  const ubah = (i: number, p: Partial<Baris>) =>
    setRows((x) => x.map((r, j) => (j === i ? { ...r, ...p } : r)));

  async function simpan() {
    setBusy(true);
    setPesan(null);
    const ada = new Set(rows.map((r) => r.item.trim()));
    const hapus = awal.map((a) => a.item).filter((it) => !ada.has(it));
    const res = await fetch("/api/ppic/oiban", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        rows: rows
          .filter((r) => r.item.trim())
          .map((r) => ({ item: r.item.trim(), qty: parseId(r.qty) ?? null })),
        hapus,
      }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    setPesan(
      res.ok
        ? { ok: true, t: `Tersimpan ${j.baris} item.` }
        : { ok: false, t: j.error ?? "Gagal menyimpan." },
    );
    if (res.ok) router.refresh();
  }

  return (
    <div className="card mt-4 overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
        <input
          className="input max-w-xs"
          placeholder="Cari item / type"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
        <span className="text-sm text-slate-500">
          {rows.length} item
          {kosong ? (
            <span className="ml-2 font-medium text-amber-700">
              · {kosong} belum ada qty
            </span>
          ) : null}
        </span>
        {boleh && (
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={() =>
                setRows((x) => [{ item: "", qty: "", asal: null }, ...x])
              }
              className="h-10 rounded-lg bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              + Item
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={simpan}
              className="h-10 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:bg-slate-300"
            >
              {busy ? "Menyimpan…" : "Simpan"}
            </button>
          </div>
        )}
      </div>
      {pesan && (
        <p
          className={`px-4 pt-3 text-sm font-medium ${pesan.ok ? "text-emerald-700" : "text-rose-600"}`}
        >
          {pesan.t}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5 text-left">Item / type</th>
              <th className="px-4 py-2.5 text-right">Pcs per oiban</th>
              {boleh && <th className="w-20" />}
            </tr>
          </thead>
          <tbody>
            {tampil.map(({ r, i }) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="px-4 py-1.5">
                  {boleh ? (
                    <input
                      className="input h-9 font-mono"
                      value={r.item}
                      onChange={(e) => ubah(i, { item: e.target.value })}
                    />
                  ) : (
                    <span className="font-mono">{r.item}</span>
                  )}
                </td>
                <td className="px-4 py-1.5 text-right">
                  {boleh ? (
                    <input
                      className={`input ml-auto h-9 w-36 text-right tabular-nums ${!r.qty ? "ring-1 ring-amber-300" : ""}`}
                      inputMode="numeric"
                      placeholder="belum diisi"
                      value={r.qty}
                      onChange={(e) =>
                        ubah(i, { qty: fmtDigits(e.target.value) })
                      }
                    />
                  ) : (
                    <span className="tabular-nums">{r.qty || "-"}</span>
                  )}
                </td>
                {boleh && (
                  <td className="px-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setRows((x) => x.filter((_, j) => j !== i))
                      }
                      className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Hapus
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
