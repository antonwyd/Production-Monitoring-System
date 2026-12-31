// Monthly Production Plan PPIC "PLAN PRODUCTION PT. TAKAI SEIKI INDONESIA" (FR/PPC/02).
// Qty bulanan per section x part (D1/D2), dikelompokkan Metal/Iron, Plastic, Shield.
// Logika murni (tanpa database) supaya bisa dites.

/** Semua kolom section di Excel PPIC (termasuk FG). FG tetap dibaca & disimpan supaya kolom tidak bergeser dan data lama utuh. */
export const SECTION_SEMUA = [
  { k: "molding", nama: "Molding", re: /^molding/i },
  { k: "press", nama: "Press", re: /^press/i },
  { k: "barel", nama: "Barrel", re: /^bar+el/i },
  { k: "drum_pf", nama: "Drum PF", re: /^drum/i },
  { k: "bowl_pf", nama: "Bowl PF", re: /^bowl/i },
  { k: "seiretsu", nama: "Seiretsu", re: /^seiretsu/i },
  { k: "senbetsu", nama: "Senbetsu", re: /^senbetsu/i },
  { k: "wash", nama: "Wash", re: /^wash/i },
  { k: "fg", nama: "FG", re: /^f\.?g\.?$/i },
  { k: "delivery", nama: "Delivery", re: /^deliver/i },
] as const;
export type SectionInduk = (typeof SECTION_SEMUA)[number]["k"];
/** Section yang ditampilkan. FG disembunyikan (Anton 31 Des 2026: FG dihasilkan Wash, plan FG tidak dipakai). */
export const SECTION_INDUK: readonly (typeof SECTION_SEMUA)[number][] = SECTION_SEMUA.filter((s) => s.k !== "fg");

export const KELOMPOK = [
  { k: "metal", nama: "Metal / Iron", re: /^metal|^iron/i },
  { k: "plastic", nama: "Plastic", re: /^plastic|^plastik/i },
  { k: "shield", nama: "Shield", re: /^shield/i },
] as const;
export type Kelompok = (typeof KELOMPOK)[number]["k"];

/** Satu angka Monthly Production Plan. part '' = baris total kelompok (METAL/Iron, Plastic, Shield) dari Excel. */
export type SelInduk = { section: SectionInduk; kelompok: Kelompok; part: string; d: string; qty: number; urut: number };

/** Kunci pembanding type lintas file: "627 -J*KD" + "D1" == "627-J D1" == "627JD1". */
export function kunciPart(part: string, d = ""): string {
  return `${part} ${d}`
    .toUpperCase()
    .replace(/\*KD/g, "")
    .replace(/[\s\-_.*]/g, "")
    .replace(/(\d)AH/g, "$1H"); // 688A-H (PPIC) = 688 H (Press)
}

const angka = (s: string) => {
  const t = (s ?? "").trim();
  if (!t || t === "-") return 0;
  // "2,172,400" / "2.172.400" / "15,600.0" / "0.0"
  const desimal = t.match(/^(.*)[.,](\d)$/);
  const bulat = (desimal ? desimal[1] : t).replace(/[^\d-]/g, "");
  return bulat ? Number(bulat) : 0;
};
const isD = (s: string) => /^D\s*[12]$/i.test(s.trim());

/** Selisih pembulatan Excel (angka desimal yang tersembunyi) yang dianggap sama. */
export const TOLERANSI = 5;

export type HasilTempelInduk = { sel: SelInduk[]; kolom: SectionInduk[]; baris: number; pesan: string[] };

/**
 * Baca tabel Monthly Production Plan yang disalin dari Excel (kolom dipisah Tab).
 * Wajib ikut baris judul (SECTION | Molding | Press | ...). Kolom sebelum section pertama = nama part dan D1/D2
 * (sel gabungan di Excel jadi kosong, jadi nama part diteruskan dari baris di atasnya).
 * Baris METAL/Iron, Plastic, Shield = total kelompok. Part dengan D1/D2 atau "*KD" = Metal, lainnya Plastic.
 * Part D1/D2 yang muncul dua kali (blok abu-abu Wash/FG): kemunculan pertama = Plastic.
 */
export function bacaTempelInduk(teks: string): HasilTempelInduk {
  const tabel = teks
    .replace(/\r/g, "")
    .split("\n")
    .map((r) => r.split("\t"));
  const pesan: string[] = [];
  let header = -1;
  const kolomSec = new Map<number, SectionInduk>();
  for (let i = 0; i < tabel.length && header < 0; i++) {
    const r = tabel[i];
    const map = new Map<number, SectionInduk>();
    r.forEach((c, j) => {
      const s = SECTION_SEMUA.find((x) => x.re.test(c.trim()));
      if (s && ![...map.values()].includes(s.k)) map.set(j, s.k);
    });
    if (map.size >= 3) {
      header = i;
      map.forEach((v, k) => kolomSec.set(k, v));
    }
  }
  if (header < 0) return { sel: [], kolom: [], baris: 0, pesan: ["Baris judul (SECTION, Molding, Press, ...) tidak ditemukan. Salin mulai dari baris judul."] };
  const kolomPertama = Math.min(...kolomSec.keys());
  type Raw = { kelompok: Kelompok | null; part: string; d: string; r: string[] };
  const raw: Raw[] = [];
  let part = "";
  for (const r of tabel.slice(header + 1)) {
    const label = r.slice(0, kolomPertama).map((c) => c.trim());
    const dCell = label.find(isD) ?? "";
    const nama = label.find((c) => c && !isD(c)) ?? "";
    if (/^total/i.test(nama)) continue;
    if ([...kolomSec.keys()].every((j) => !(r[j] ?? "").trim())) continue;
    const kel = KELOMPOK.find((k) => k.re.test(nama));
    if (kel) {
      raw.push({ kelompok: kel.k, part: "", d: "", r });
      continue;
    }
    if (nama) part = nama.replace(/\s+/g, " ");
    if (!part || (!nama && !dCell)) continue;
    raw.push({ kelompok: null, part, d: dCell.replace(/\s+/g, "").toUpperCase(), r });
  }
  // Part D1/D2 (*KD) = Metal. Kalau part + D yang sama muncul dua kali (blok abu-abu Wash/FG di atas blok metal),
  // kemunculan pertama dihitung Plastic, sama seperti total Plastic di Excel.
  const sisa = new Map<string, number>();
  for (const x of raw) if (!x.kelompok) sisa.set(`${x.part}|${x.d}`, (sisa.get(`${x.part}|${x.d}`) ?? 0) + 1);
  const out = new Map<string, SelInduk>();
  let urut = 0;
  for (const x of raw) {
    let kelompok = x.kelompok;
    if (!kelompok) {
      const k = `${x.part}|${x.d}`;
      const n = sisa.get(k)!;
      sisa.set(k, n - 1);
      kelompok = (x.d || /\*KD/i.test(x.part)) && n === 1 ? "metal" : "plastic";
    }
    urut++;
    for (const [j, sec] of kolomSec) {
      const v = (x.r[j] ?? "").trim();
      if (!v) continue;
      out.set(`${sec}|${kelompok}|${x.part}|${x.d}`, { section: sec, kelompok, part: x.part, d: x.d, qty: angka(v), urut });
    }
  }
  const baris = raw.length;
  const kolom = SECTION_SEMUA.map((s) => s.k).filter((k) => [...kolomSec.values()].includes(k));
  const sel = [...out.values()];
  // Cek: total kelompok dari Excel vs jumlah baris part.
  for (const s of kolom)
    for (const k of KELOMPOK) {
      const tot = sel.find((x) => x.section === s && x.kelompok === k.k && !x.part);
      if (!tot) continue;
      const jml = sel.filter((x) => x.section === s && x.kelompok === k.k && x.part).reduce((a, x) => a + x.qty, 0);
      if (Math.abs(jml - tot.qty) > TOLERANSI) pesan.push(`${SECTION_SEMUA.find((x) => x.k === s)!.nama} ${k.nama}: total Excel ${tot.qty.toLocaleString("id-ID")}, jumlah baris ${jml.toLocaleString("id-ID")}.`);
    }
  return { sel, kolom, baris, pesan };
}

/** Total per section per kelompok. Pakai baris total dari Excel kalau ada, kalau tidak jumlah baris part. */
export function totalInduk(sel: SelInduk[], section: SectionInduk, kelompok?: Kelompok): number {
  const ks = kelompok ? [kelompok] : KELOMPOK.map((k) => k.k);
  return ks.reduce((a, k) => {
    const tot = sel.find((x) => x.section === section && x.kelompok === k && !x.part);
    return a + (tot ? tot.qty : sel.filter((x) => x.section === section && x.kelompok === k && x.part).reduce((b, x) => b + x.qty, 0));
  }, 0);
}

/** Qty per kunci part untuk satu section (baris part saja). */
export function perPart(sel: SelInduk[], section: SectionInduk): Map<string, { label: string; qty: number }> {
  const m = new Map<string, { label: string; qty: number }>();
  for (const x of sel)
    if (x.section === section && x.part) {
      const k = kunciPart(x.part, x.d);
      const a = m.get(k);
      if (a) a.qty += x.qty;
      else m.set(k, { label: `${x.part}${x.d ? ` ${x.d}` : ""}`, qty: x.qty });
    }
  return m;
}

export type Cocok = { kunci: string; label: string; induk: number; turunan: number; selisih: number };
/** Bandingkan Monthly Production Plan per part dengan turunan (Press per MC / Molding per type), dijumlah per type. */
export function bandingkanPart(induk: Map<string, { label: string; qty: number }>, turunan: { type: string; qty: number }[]): Cocok[] {
  const t = new Map<string, { label: string; qty: number }>();
  for (const x of turunan) {
    const k = kunciPart(x.type);
    const a = t.get(k);
    if (a) a.qty += x.qty;
    else t.set(k, { label: x.type, qty: x.qty });
  }
  const keys = new Set([...induk.keys(), ...t.keys()]);
  return [...keys]
    .map((k) => {
      const i = induk.get(k)?.qty ?? 0;
      const u = t.get(k)?.qty ?? 0;
      return { kunci: k, label: induk.get(k)?.label ?? t.get(k)!.label, induk: i, turunan: u, selisih: u - i };
    })
    .filter((x) => x.induk || x.turunan);
}
