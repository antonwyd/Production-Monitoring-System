import type { Session } from "@/lib/auth";
import Sidebar, { type NavGroup } from "./Sidebar";
import { FEATURES, REPORT_HOME } from "@/lib/features";
import { supaReady } from "@/lib/db/supa";

const ROLE_LABEL: Record<Session["role"], string> = {
  operator: "Operator",
  leader: "Leader",
  manager: "Manajemen",
  admin: "Admin",
  ppic: "PPIC",
};

/** Menu samping per peran: admin semua, leader & manajemen tanpa Master Data / Sheet. */
/** Pemilih section: semua modul section ada di satu grup paling atas (QA tetap di grup QA). */
function sectionGroup(role: Session["role"]): NavGroup[] {
  if (!supaReady() || role === "operator") return [];
  const lead = role === "leader" || role === "admin";
  const items = [
    { key: "section", href: "/section", label: "Semua Section", icon: "grid" },
    { key: "barel", href: "/barel", label: "Barrel", icon: "report" },
    ...(lead ? [{ key: "barel-input", href: "/barel/input", label: "Input Harian Barrel", icon: "form" }] : []),
    { key: "press", href: "/press", label: "Press", icon: "report" },
    ...(lead ? [{ key: "press-input", href: "/press/input", label: "Input Hasil Press", icon: "form" }] : []),
  ];
  return [{ title: "Section", items }];
}

function navFor(role: Session["role"]): NavGroup[] {
  if (role === "ppic") return sectionGroup(role);
  const canValidate = role === "leader" || role === "admin";
  const groups: NavGroup[] = [
    ...sectionGroup(role),
    ...(FEATURES.planning && role !== "operator"
      ? [{ title: "Perencanaan", items: [{ key: "perencanaan", href: "/perencanaan", label: "Rencana Hari Ini", icon: "clock" }] }]
      : []),
    {
      title: supaReady() ? "QA" : "Main",
      items: [
        { key: "hari-ini", href: "/hari-ini", label: "Dashboard", icon: "dash" },
        { key: "form", href: "/", label: "Input Produksi", icon: "form", external: true },
        ...(canValidate ? [{ key: "validasi", href: "/?page=leader", label: "Validasi Leader", icon: "check", external: true }] : []),
        { key: "production-report", href: REPORT_HOME, label: "Production Report", icon: "today" },
        ...(FEATURES.forecast ? [{ key: "forecast", href: "/forecast", label: "Forecast vs PO", icon: "trend" }] : []),
        ...(FEATURES.overtime ? [{ key: "overtime", href: "/overtime", label: "Rencana Lembur", icon: "clock" }] : []),
      ],
    },
    {
      title: "Analisa",
      items: [
        { key: "report:ng-type", href: "/reports/ng-type", label: "Kualitas (NG)", icon: "quality" },
        { key: "report:member", href: "/reports/member", label: "Produktivitas", icon: "user" },
        { key: "report:waktu", href: "/reports/waktu", label: "Waktu & Lost Time", icon: "clock" },
        { key: "report:machine", href: "/reports/machine", label: "Mesin", icon: "machine" },      ],
    },
  ];
  if (role === "admin") {
    groups.push({
      title: "Master Data",
      items: [
        { key: "master", href: "/master", label: "Master Data", icon: "data" },
        { key: "akses", href: "/master?t=users", label: "Akun & Hak Akses", icon: "lock" },
      ],
    });
    if (process.env.SHEET_URL)
      groups.push({ title: "Tools", items: [{ key: "sheet", href: process.env.SHEET_URL, label: "Google Sheet", icon: "sheet", external: true }] });
  }
  return groups;
}

export default function AppShell({ session, active, children }: { session: Session; active: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen pb-20 transition-[padding] duration-200 ease-out lg:pb-0 lg:pl-[var(--sb-w)]">
      <Sidebar groups={navFor(session.role)} active={active} user={{ name: session.name, role: ROLE_LABEL[session.role] }} />
      <div className="anim-page w-full">{children}</div>
    </div>
  );
}
