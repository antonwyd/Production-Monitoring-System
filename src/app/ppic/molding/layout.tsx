import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { lihatMolding } from "@/lib/features";

/** Modul Molding belum dirilis: selain admin diarahkan ke beranda modul. */
export default async function MoldingGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!lihatMolding(s.role)) redirect("/section");
  return children;
}
