// Panel /super instalable como app (PWA) propia: "Stockea Panel", abre directo en /super
import type { Metadata } from "next";
import { MARCA } from "@/lib/marca";

export const metadata: Metadata = {
  title: `${MARCA} · Panel`,
  manifest: "/manifest-super.json",
  appleWebApp: { capable: true, title: `${MARCA} Panel`, statusBarStyle: "black-translucent" },
};

export default function SuperLayout({ children }: { children: React.ReactNode }) {
  return children;
}
