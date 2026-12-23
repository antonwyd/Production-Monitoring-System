import type { Role } from "./types";

/** Peran yang boleh input & mengubah plan semua section (keputusan Anton 21 Des 2026: PPIC, admin sebagai cadangan). */
export const PLAN_EDIT: Role[] = ["ppic", "admin"];
export const bolehEditPlan = (role: Role) => PLAN_EDIT.includes(role);
