// Cek nomor lot untuk halaman leader (permintaan Pak Anton, 2 Des 2026): banyak salah ketik lot yang lolos validasi.
// Format lot 9 angka: [asal 2][tahun 2][bulan 2][urut 3], contoh 312608097 = Press Indonesia, Agustus 2026, no 097.
//   Asal: 01 = Press JAPAN, 31 = Press INDONESIA (iron), 33 / 30 = plastik.
// Dua tingkat:
//   err = pasti salah (asal tidak dikenal, part Jepang dengan lot 31, bulan bukan 01-12, lot dari bulan yang belum datang)
//   cek = mungkin salah (lot belum pernah dilaporkan untuk part ini, apalagi bila mirip lot lain yang sudah ada)

/** Nama part dibandingkan tanpa spasi/strip/"*KD"; beberapa nama Master Data beda tulisan dengan template laporan NG. */
const ALIAS: Record<string, string> = { "608JCL1J": "608JCL", "695H": "695JCH", "695AH": "695JCH", ML50095: "ML5009" };
export function partKey(name: string) {
  const k = String(name || "").toUpperCase().replace(/\*.*$/, "").replace(/[\s\-]/g, "").replace(/TIX/g, "T1X");
  return ALIAS[k] ?? k;
}

/** Part iron yang juga dibuat di Press Indonesia (boleh lot 31 atau 01). Part iron lain hanya dari Jepang (lot 01). */
export const PART_INDONESIA = ["625-H", "688A-H", "627-J", "629-J"];
const INDO = new Set(PART_INDONESIA.map(partKey));

export type LotRow = { part: string; type?: string; lot: string };
/** Riwayat lot per part: kunci partKey -> lot yang pernah dilaporkan (data Input - Production + kiriman lain yang menunggu). */
export type LotHist = Map<string, Set<string>>;

export function buatRiwayat(rows: LotRow[]): LotHist {
  const h: LotHist = new Map();
  for (const r of rows) {
    const lot = String(r.lot || "").trim();
    if (!/^\d{9}$/.test(lot) || !r.part) continue;
    const k = partKey(r.part);
    if (!h.has(k)) h.set(k, new Set());
    h.get(k)!.add(lot);
  }
  return h;
}

/** Beda satu angka, atau dua angka bersebelahan tertukar (3126.. vs 3216..). */
export function mirip(a: string, b: string) {
  if (a.length !== b.length || a === b) return false;
  const beda: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) beda.push(i);
  if (beda.length === 1) return true;
  return beda.length === 2 && beda[1] === beda[0] + 1 && a[beda[0]] === b[beda[1]] && a[beda[1]] === b[beda[0]];
}

export type LotCek = { i: number; err: boolean; msg: string };

const BULAN = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/**
 * Cek lot semua part dalam satu kiriman.
 * date = tanggal laporan (yyyy-mm-dd); hist = riwayat lot TANPA kiriman ini sendiri.
 */
export function cekLot(items: Record<string, unknown>[], date: string, hist: LotHist): LotCek[] {
  const out: LotCek[] = [];
  const ymLapor = Number(String(date).slice(2, 4)) * 100 + Number(String(date).slice(5, 7));
  items.forEach((it, i) => {
    const lot = String(it.lot ?? "").trim();
    if (!/^\d{9}$/.test(lot)) return; // format 9 angka sudah dicek di halaman leader
    const part = String(it.part ?? "");
    const plastik = /plastik|plastic/i.test(String(it.category ?? ""));
    const asal = lot.slice(0, 2),
      yy = Number(lot.slice(2, 4)),
      mm = Number(lot.slice(4, 6));
    const salah = (msg: string) => out.push({ i, err: true, msg });
    if (plastik && asal !== "33" && asal !== "30") salah(`Lot ${lot}: part plastik biasanya lot 33…, bukan ${asal}…`);
    else if (!plastik && asal !== "01" && asal !== "31") salah(`Lot ${lot}: awalan ${asal} tidak dikenal (iron: 01 = Jepang, 31 = Indonesia)`);
    else if (!plastik && asal === "31" && !INDO.has(partKey(part))) salah(`Lot ${lot}: ${part} hanya dari Press Jepang, lotnya harus 01…`);
    if (mm < 1 || mm > 12) salah(`Lot ${lot}: angka bulan "${lot.slice(4, 6)}" tidak ada (harus 01-12)`);
    else if (ymLapor && yy * 100 + mm > ymLapor) salah(`Lot ${lot}: lot ${BULAN[mm]} 20${lot.slice(2, 4)}, lebih baru dari tanggal laporan`);
    if (out.some((x) => x.i === i && x.err)) return;

    const kenal = hist.get(partKey(part));
    if (kenal?.has(lot)) return;
    const dekat = kenal ? [...kenal].filter((x) => mirip(lot, x)) : [];
    if (dekat.length) out.push({ i, err: false, msg: `Lot ${lot} belum pernah ada untuk ${part}. Mirip lot ${dekat.slice(0, 2).join(" / ")}, mungkin salah ketik` });
    else out.push({ i, err: false, msg: `Lot ${lot} baru pertama kali dilaporkan untuk ${part}${yy * 100 + mm < ymLapor - 100 ? ` (lot ${BULAN[mm]} 20${lot.slice(2, 4)})` : ""}. Pastikan sesuai kartu lot` });
  });
  return out;
}
