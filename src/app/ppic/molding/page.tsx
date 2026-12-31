import { redirect } from "next/navigation";

/** Plan per MC / per type dihapus (29 Des 2026): target harian = kapasitas, bulanan = Monthly Production Plan. */
export default function Page() {
  redirect("/ppic/kapasitas?tab=molding");
}
