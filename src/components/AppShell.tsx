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
function pressGroup(role: Session["role"]): NavGroup[] {
  if (!supaReady() || role === "operator") return [];
  const items = [{ key: "press", href: "/press", label: "Press: Plan vs Actual", icon: "report" }];
  if (role === "leader" || role === "admin") items.push({ key: "press-input", href: "/press/input", label: "Press: Input Hasil", icon: "form" });
  items.push({ key: "press-plan", href: "/press/plan", label: "Press: Plan PPIC", icon: "today" });
  if (role === "leader" || role === "admin") items.push({ key: "press-master", href: "/press/master", label: "Press: Master MC", icon: "machine" });
  return [{ title: "Press (PPCIMS)", items }];
}

function navFor(role: Session["role"]): NavGroup[] {
  if (role === "ppic") return pressGroup(role);
  const canValidate = role === "leader" || role === "admin";
  const groups: NavGroup[] = [
    ...(FEATURES.planning && role !== "operator"
      ? [{ title: "Perencanaan", items: [{ key: "perencanaan", href: "/perencanaan", label: "Rencana Hari Ini", icon: "clock" }] }]
      : []),
    {
      title: "Main",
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
  groups.push(...pressGroup(role));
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
