import { redirect } from "next/navigation";

/** Plan section ini diambil otomatis dari Monthly Production Plan (29 Des 2026): halaman isi plan terpisah dihapus. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const b = (await searchParams).bulan;
  redirect(b ? `/ppic/induk?bulan=${b}` : "/ppic/induk");
}
