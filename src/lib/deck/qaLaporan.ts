import { addDays, todayJakarta } from "../dates";
import { buildMonthly, defaultMonth, isValidMonth } from "../monthly";

/** Data presentasi QA: sama dengan Production Report (dihitung s/d kemarin). Hanya membaca. */
export async function laporanQa(month?: string | null) {
  const base = addDays(todayJakarta(), -1);
  const m = isValidMonth(month) ? month : defaultMonth(base);
  return buildMonthly(m, base);
}
