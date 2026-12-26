import { CapaBrillo } from "@/components/Brillo";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./tema.css";
import NoZoom from "@/components/NoZoom";
import { MARCA } from "@/lib/marca";

export const metadata: Metadata = {
  title: `${MARCA} · Sistema de gestión`,
  description: "Ventas, caja, stock, compras y contabilidad.",
  robots: { index: false, follow: false },
  manifest: "/manifest-admin.json",            // /super usa el suyo (src/app/super/layout.tsx)
  appleWebApp: { capable: true, title: MARCA, statusBarStyle: "black-translucent" },
  icons: { apple: "/images/logo.png" },
};

// Sin zoom en ningún dispositivo (Next arma la etiqueta viewport con esto)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#1d4ed8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <NoZoom />
        {children}
        <CapaBrillo />
      </body>
    </html>
  );
}
