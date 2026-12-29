import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { lihatPress } from "@/lib/features";

/** Modul Press belum dirilis: selain admin diarahkan ke beranda modul. */
export default async function PressGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!lihatPress(s.role)) redirect("/section");
  return children;
}
