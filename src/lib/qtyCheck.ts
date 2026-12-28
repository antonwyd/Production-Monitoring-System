/**
 * Cek qty tidak wajar (salah ketik qty): pcs/jam satu baris part dibanding standar.
 * - Baris mesin (PF / Drum, ada Menit MC): qty ÷ menit MC jalan, acuan Std MC (fallback STKI).
 * - Baris lain (Seiretsu / Senbetsu): qty ÷ menit orang, acuan STKI.
 * Di atas batas kuning (default 130%) = peringatan; di atas batas merah (default 200%) = member wajib
 * mengetik ulang qty dan mengisi alasan. Logika yang sama ada di form & halaman leader (legacyPage.ts, qtyCek()).
 */
export type QtyStd = Record<string, [number, number]>; // "Kategori|Part|Type" -> [STKI, Std MC]

export type QtyCek = { rate: number; std: number; pct: number; lvl: 0 | 1 | 2; mc: boolean; q: number };

const n = (v: unknown) => Number(v) || 0;

export function stdKey(it: { category?: unknown; part?: unknown; type?: unknown }) {
  const t = String(it.type ?? "").trim();
  return `${String(it.category ?? "")}|${String(it.part ?? "")}|${t === "-" ? "" : t}`;
}

export function qtyCek(it: Record<string, unknown>, std: QtyStd, isMc: boolean, warn = 130, block = 200): QtyCek | null {
  const q = n(it.normalQty) + n(it.otQty);
  const m = isMc ? n(it.mcMin) + n(it.mcOtMin) : n(it.normalMin) + n(it.otMin);
  const e = std[stdKey(it)];
  const sd = e ? (isMc ? e[1] || e[0] : e[0]) : 0;
  if (!q || !m || !sd) return null;
  const rate = q / (m / 60);
  const pct = Math.round((rate / sd) * 100);
  return { rate: Math.round(rate), std: sd, pct, lvl: pct > block ? 2 : pct > warn ? 1 : 0, mc: isMc, q };
}

/** Konfirmasi member untuk qty merah: qty diketik ulang sama persis + alasan minimal 5 huruf. */
export function qtyDikonfirmasi(it: Record<string, unknown>, c: QtyCek | null) {
  if (!c || c.lvl < 2) return true;
  return String(it.qtyUlang ?? "").trim() === String(c.q) && String(it.qtyAlasan ?? "").trim().length >= 5;
}

/** Nilai setting persen: 130 atau 1,3 (130% dari format persen Sheet) sama-sama dibaca 130. */
export function pctSetting(v: unknown, def: number) {
  const x = Number(v);
  if (!(x > 0)) return def;
  return x <= 5 ? Math.round(x * 100) : x;
}
