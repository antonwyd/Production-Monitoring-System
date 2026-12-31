import type { Session } from "@/lib/auth";
import Sidebar, { type NavGroup } from "./Sidebar";
import {
  FEATURES,
  lihatMolding,
  lihatPress,
  REPORT_HOME,
} from "@/lib/features";
import { supaReady } from "@/lib/db/supa";
import { fontModul } from "@/app/fonts";

const ROLE_LABEL: Record<Session["role"], string> = {
  operator: "Operator",
  leader: "Leader",
  manager: "Manajemen",
  admin: "Admin",
  ppic: "PPIC",
};

/** Section aktif ditentukan dari kunci menu halaman. */
export type SectionKey = "qa" | "barel" | "press" | "ppic" | "molding";
export function sectionOf(active: string): SectionKey {
  if (active.startsWith("barel")) return "barel";
  if (active.startsWith("press")) return "press";
  if (active.startsWith("ppic")) return "ppic";
  if (active.startsWith("molding")) return "molding";
  return "qa";
}

const SECTION_LABEL: Record<SectionKey, string> = {
  qa: "QA",
  barel: "Barrel",
  press: "Press",
  ppic: "PPIC",
  molding: "Molding",
};

/** Tombol kembali ke beranda Pilih Modul (hanya kalau modul section aktif). */
function backGroup(role: Session["role"]): NavGroup[] {
  if (!supaReady() || role === "operator") return [];
  return [
    {
      title: "",
      items: [
        {
          key: "section",
          href: "/section",
          label: "Semua Modul",
          icon: "grid",
        },
      ],
    },
  ];
}

/** Menu Barrel: hanya isi section Barrel. */
function barelNav(role: Session["role"]): NavGroup[] {
  const lead = role === "leader" || role === "admin";
  return [
    ...backGroup(role),
    {
      title: "Barrel",
      items: [
        { key: "barel", href: "/barel", label: "Dashboard", icon: "dash" },
        ...(lead
          ? [
              {
                key: "barel-input",
                href: "/barel/input",
                label: "Input Harian",
                icon: "form",
              },
            ]
          : []),
        {
          key: "barel-pdca",
          href: "/barel/pdca",
          label: "PDCA",
          icon: "check",
        },
        {
          key: "barel-plan",
          href: "/barel/plan",
          label: "Monthly Production Plan",
          icon: "today",
        },
        {
          key: "barel-laporan",
          href: "/barel/laporan",
          label: "Laporan",
          icon: "report",
        },
      ],
    },
  ];
}

/** Menu PPIC: input plan semua section (hanya PPIC & admin yang bisa mengubah). */
function ppicNav(role: Session["role"]): NavGroup[] {
  return [
    ...backGroup(role),
    {
      title: "PPIC · Plan",
      items: [
        { key: "ppic", href: "/ppic", label: "Ringkasan Plan", icon: "dash" },
        {
          key: "ppic-induk",
          href: "/ppic/induk",
          label: "Monthly Production Plan",
          icon: "data",
        },
        {
          key: "ppic-kalender",
          href: "/ppic/kalender",
          label: "Kalender Kerja",
          icon: "today",
        },
        {
          key: "ppic-kapasitas",
          href: "/ppic/kapasitas",
          label: "Kapasitas Harian",
          icon: "today",
        },
        {
          key: "ppic-laporan",
          href: "/ppic/laporan",
          label: "Laporan Plan vs Actual",
          icon: "report",
        },
        {
          key: "ppic-routing",
          href: "/ppic/routing",
          label: "Routing per Part",
          icon: "trend",
        },
        {
          key: "ppic-oiban",
          href: "/ppic/oiban",
          label: "Standar Packing",
          icon: "data",
        },
      ],
    },
  ];
}

/** Menu Press: hanya isi section Press. */
function pressNav(role: Session["role"]): NavGroup[] {
  const lead = role === "leader" || role === "admin";
  return [
    ...backGroup(role),
    {
      title: "Press",
      items: [
        { key: "press", href: "/press", label: "Dashboard", icon: "dash" },
        ...(lead
          ? [
              {
                key: "press-input",
                href: "/press/input",
                label: "Input Hasil",
                icon: "form",
              },
            ]
          : []),
        ...(lead
          ? [
              {
                key: "press-kirim",
                href: "/press/kirim",
                label: "Kirim ke Barrel",
                icon: "box",
              },
            ]
          : []),
        {
          key: "press-stok",
          href: "/press/stok",
          label: "Stok Press",
          icon: "data",
        },
        {
          key: "press-plan",
          href: "/press/plan",
          label: "Monthly Production Plan",
          icon: "today",
        },
        {
          key: "press-pdca",
          href: "/press/pdca",
          label: "Masalah & PDCA",
          icon: "check",
        },
        {
          key: "press-laporan",
          href: "/press/laporan",
          label: "Laporan",
          icon: "report",
        },
        ...(lead
          ? [
              {
                key: "press-master",
                href: "/press/master",
                label: "Master Mesin",
                icon: "data",
              },
            ]
          : []),
      ],
    },
  ];
}

/** Menu Molding: hanya isi section Molding. */
function moldingNav(role: Session["role"]): NavGroup[] {
  const lead = role === "leader" || role === "admin";
  return [
    ...backGroup(role),
    {
      title: "Molding",
      items: [
        { key: "molding", href: "/molding", label: "Dashboard", icon: "dash" },
        ...(lead
          ? [
              {
                key: "molding-input",
                href: "/molding/input",
                label: "Input Hasil",
                icon: "form",
              },
            ]
          : []),
        {
          key: "molding-stok",
          href: "/molding/stok",
          label: "Stok & Kirim QA",
          icon: "box",
        },
        {
          key: "molding-plan",
          href: "/molding/plan",
          label: "Monthly Production Plan",
          icon: "today",
        },
        {
          key: "molding-pdca",
          href: "/molding/pdca",
          label: "Masalah & PDCA",
          icon: "check",
        },
        {
          key: "molding-laporan",
          href: "/molding/laporan",
          label: "Laporan",
          icon: "report",
        },
        ...(lead
          ? [
              {
                key: "molding-master",
                href: "/molding/master",
                label: "Type per MC",
                icon: "data",
              },
            ]
          : []),
      ],
    },
  ];
}

function navFor(role: Session["role"]): NavGroup[] {
  const canValidate = role === "leader" || role === "admin";
  const groups: NavGroup[] = [
    ...backGroup(role),
    ...(FEATURES.planning && role !== "operator"
      ? [
          {
            title: "Perencanaan",
            items: [
              {
                key: "perencanaan",
                href: "/perencanaan",
                label: "Rencana Hari Ini",
                icon: "clock",
              },
            ],
          },
        ]
      : []),
    {
      title: "QA",
      items: [
        {
          key: "hari-ini",
          href: "/hari-ini",
          label: "Dashboard",
          icon: "dash",
        },
        {
          key: "form",
          href: "/",
          label: "Input Produksi",
          icon: "form",
          external: true,
        },
        ...(canValidate
          ? [
              {
                key: "validasi",
                href: "/?page=leader",
                label: "Validasi Leader",
                icon: "check",
                external: true,
              },
            ]
          : []),
        {
          key: "production-report",
          href: REPORT_HOME,
          label: "Production Report",
          icon: "today",
        },
        ...(supaReady() && role !== "operator"
          ? [{ key: "qa-plan", href: "/qa/plan", label: "Monthly Production Plan", icon: "today" }]
          : []),
        ...(role === "leader" || role === "manager" || role === "admin"
          ? [{ key: "qa-laporan", href: "/qa/laporan", label: "Laporan", icon: "report" }]
          : []),
        ...(FEATURES.forecast
          ? [
              {
                key: "forecast",
                href: "/forecast",
                label: "Forecast vs PO",
                icon: "trend",
              },
            ]
          : []),
        ...(FEATURES.overtime
          ? [
              {
                key: "overtime",
                href: "/overtime",
                label: "Rencana Lembur",
                icon: "clock",
              },
            ]
          : []),
      ],
    },
    {
      title: "Analisa",
      items: [
        {
          key: "report:ng-type",
          href: "/reports/ng-type",
          label: "Kualitas (NG)",
          icon: "quality",
        },
        {
          key: "report:member",
          href: "/reports/member",
          label: "Produktivitas",
          icon: "user",
        },
        {
          key: "report:waktu",
          href: "/reports/waktu",
          label: "Waktu & Lost Time",
          icon: "clock",
        },
        {
          key: "report:machine",
          href: "/reports/machine",
          label: "Mesin",
          icon: "machine",
        },
      ],
    },
  ];
  if (role === "admin") {
    groups.push({
      title: "Master Data",
      items: [
        { key: "master", href: "/master", label: "Master Data", icon: "data" },
        {
          key: "akses",
          href: "/master?t=users",
          label: "Akun & Hak Akses",
          icon: "lock",
        },
      ],
    });
    if (process.env.SHEET_URL)
      groups.push({
        title: "Tools",
        items: [
          {
            key: "sheet",
            href: process.env.SHEET_URL,
            label: "Google Sheet",
            icon: "sheet",
            external: true,
          },
        ],
      });
  }
  return groups;
}

export default function AppShell({
  session,
  active,
  children,
}: {
  session: Session;
  active: string;
  children: React.ReactNode;
}) {
  const sec = sectionOf(active);
  return (
    <div
      className={`min-h-screen pb-20 transition-[padding] duration-200 ease-out lg:pb-0 lg:pl-[var(--sb-w)] print:!p-0 ${sec === "qa" ? "" : fontModul}`}
    >
      <Sidebar
        groups={
          sec === "barel"
            ? barelNav(session.role)
            : sec === "press"
              ? pressNav(session.role)
              : sec === "ppic"
                ? ppicNav(session.role)
                : sec === "molding"
                  ? moldingNav(session.role)
                  : navFor(session.role)
        }
        active={active}
        section={sec}
        sectionLabel={SECTION_LABEL[sec]}
        user={{ name: session.name, role: ROLE_LABEL[session.role] }}
      />
      <div className="anim-page w-full">{children}</div>
    </div>
  );
}
