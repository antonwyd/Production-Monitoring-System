import "server-only";
import { apiMaster } from "@/lib/sheets/qa";

/** Nama karyawan aktif dengan Section "Molding" di Master Data (hanya baca). Kosong jika Sheet tidak tersedia. */
export async function daftarOperatorMolding(): Promise<string[]> {
  try {
    const m = await apiMaster();
    return m.members.filter((x) => /molding/i.test(x.section)).map((x) => x.name);
  } catch {
    return [];
  }
}
