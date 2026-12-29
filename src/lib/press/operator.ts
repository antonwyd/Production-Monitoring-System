import "server-only";
import { apiMaster } from "@/lib/sheets/qa";

/** Nama karyawan aktif dengan Section "Press" di Master Data (hanya baca). Kosong jika Sheet tidak tersedia. */
export async function daftarOperatorPress(): Promise<string[]> {
  try {
    const m = await apiMaster();
    return m.members
      .filter((x) => /press/i.test(x.section))
      .map((x) => x.name)
      .sort((a, b) => a.localeCompare(b, "id"));
  } catch {
    return [];
  }
}
