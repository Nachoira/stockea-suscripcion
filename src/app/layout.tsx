import type { Metadata, Viewport } from "next";
import "./globals.css";
import NoZoom from "@/components/NoZoom";
import { MARCA } from "@/lib/marca";

export const metadata: Metadata = {
  title: `${MARCA} · Sistema de gestión`,
  description: "Ventas, caja, stock, compras y contabilidad.",
  robots: { index: false, follow: false },
};

// Sin zoom en ningún dispositivo (Next arma la etiqueta viewport con esto)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="manifest" href="/manifest-admin.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content={MARCA} />
        <link rel="apple-touch-icon" href="/images/logo.png" />
      </head>
      <body>
        <NoZoom />
        {children}
      </body>
    </html>
  );
}
