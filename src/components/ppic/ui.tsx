import PageHeader from "@/components/ui/PageHeader";
type TabKey = "ringkasan" | "induk" | "kalender" | "kapasitas" | "laporan" | "routing" | "oiban" | "barel" | "qa";

const TABS: { k: TabKey | "qa"; href: string | null; label: string }[] = [
  { k: "ringkasan", href: "/ppic", label: "Ringkasan" },
  { k: "induk", href: "/ppic/induk", label: "Monthly Production Plan" },
  { k: "kalender", href: "/ppic/kalender", label: "Kalender Kerja" },
  { k: "kapasitas", href: "/ppic/kapasitas", label: "Kapasitas" },
  { k: "laporan", href: "/ppic/laporan", label: "Laporan" },
  { k: "routing", href: "/ppic/routing", label: "Routing" },
  { k: "oiban", href: "/ppic/oiban", label: "Packing" },
];

/** Header modul PPIC: judul + tab antar plan section (HP saja). */
export function PpicHeader({
  active,
  title,
  sub,
  bulan,
  actions,
  children,
}: {
  active: TabKey;
  title: string;
  sub?: React.ReactNode;
  bulan?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const q = bulan ? `?bulan=${bulan}` : "";
  return (
    <PageHeader
      modul="PPIC"
      title={title}
      sub={sub}
      active={active}
      actions={actions}
      tabs={TABS.map((t) => ({
        k: t.k,
        href: t.href ? `${t.href}${q}` : null,
        label: t.label,
      }))}
    >
      {children}
    </PageHeader>
  );
}

/** Banner kecil: siapa yang boleh mengubah plan. */
export function AksesPlan({ canEdit }: { canEdit: boolean }) {
  // Yang boleh ubah tidak perlu diberi tahu; yang hanya lihat diberi tanda kecil.
  return canEdit ? null : (
    <div className="mb-4 flex items-start gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-600 ring-1 ring-slate-200">
      <span aria-hidden>👁</span>
      <span>Hanya lihat. Plan diinput dan diubah oleh PPIC.</span>
    </div>
  );
}
