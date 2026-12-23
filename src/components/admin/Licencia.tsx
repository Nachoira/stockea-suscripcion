"use client";
// ═══════════════════════════════════════════════════════════════════
// LICENCIA EN EL PANEL
// • <AvisoLicencia>      → franja arriba (solo administradores) cuando vence pronto o venció
// • <SistemaSuspendido>  → pantalla completa cuando la suscripción está suspendida
// Datos: GET /api/licencia/estado (src/lib/licencia.ts)
// ═══════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import type { LicenciaPublica } from "@/lib/licencia";
import { SOPORTE_WHATSAPP } from "@/lib/marca";

const WA = SOPORTE_WHATSAPP;

export function fechaAR(iso: string | null) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const enDias = (n: number) => (n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`);

/** Lee el estado al entrar y cada 10 minutos (así, al registrar el pago, se reactiva solo) */
export function useLicencia() {
  const [lic, setLic] = useState<LicenciaPublica | null>(null);
  useEffect(() => {
    let vivo = true;
    const cargar = () =>
      fetch("/api/licencia/estado", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (vivo && d && typeof d.estado === "string") setLic(d); })
        .catch(() => {});
    cargar();
    const t = setInterval(cargar, 10 * 60_000);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  return lic;
}

function linkWa(texto: string) {
  return WA ? `https://wa.me/${WA}?text=${encodeURIComponent(texto)}` : null;
}

/** Texto del aviso (null = no hay nada que avisar) */
export function textoAviso(l: LicenciaPublica): { tono: "info" | "alerta"; texto: string } | null {
  if (l.estado === "por_vencer" && l.dias != null) {
    return l.modalidad === "suscripcion"
      ? { tono: "info", texto: `Tu suscripción vence ${enDias(l.dias)} (${fechaAR(l.vence)}). Abonala para seguir usando el sistema sin cortes.` }
      : { tono: "info", texto: `El mantenimiento del sistema vence ${enDias(l.dias)} (${fechaAR(l.vence)}).` };
  }
  if (l.estado === "vencido") {
    return l.modalidad === "suscripcion"
      ? { tono: "alerta", texto: `Tu suscripción venció el ${fechaAR(l.vence)}. Si no se registra el pago, el sistema se suspende después del ${fechaAR(l.corte)}.` }
      : { tono: "alerta", texto: `El mantenimiento venció el ${fechaAR(l.vence)}. El sistema sigue funcionando, pero sin soporte ni actualizaciones hasta renovarlo.` };
  }
  return null;
}

export function AvisoLicencia({ lic }: { lic: LicenciaPublica }) {
  const aviso = textoAviso(lic);
  // Se puede cerrar por hoy (vuelve a aparecer al día siguiente)
  const clave = `lic-aviso-${lic.estado}-${new Date().toISOString().slice(0, 10)}`;
  const [cerrado, setCerrado] = useState(false);
  useEffect(() => { try { setCerrado(localStorage.getItem(clave) === "1"); } catch {} }, [clave]);
  if (!aviso || cerrado) return null;

  const wa = linkWa(lic.modalidad === "suscripcion" ? "Hola, quiero pagar la suscripción del sistema." : "Hola, quiero renovar el mantenimiento del sistema.");
  const alerta = aviso.tono === "alerta";
  return (
    <div style={{ background: alerta ? "var(--k-fef3c7)" : "var(--k-e0f2fe)", borderBottom: `1px solid ${alerta ? "var(--k-fcd34d)" : "var(--k-bae6fd)"}`, color: alerta ? "var(--k-78350f)" : "var(--k-0c4a6e)" }}>
      <div className="adm-wrap" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", paddingTop: 8, paddingBottom: 8, fontSize: 13.5, fontWeight: 600 }}>
        <span style={{ flex: "1 1 260px" }}>{alerta ? "⚠️ " : "ℹ️ "}{aviso.texto}</span>
        {wa && <a href={wa} target="_blank" rel="noreferrer" style={{ padding: "5px 12px", borderRadius: 8, background: "var(--k-25d366)", color: "var(--k-ffffff)", fontWeight: 700, textDecoration: "none", fontSize: 13 }}>Avisar el pago</a>}
        <button onClick={() => { setCerrado(true); try { localStorage.setItem(clave, "1"); } catch {} }}
          style={{ border: 0, background: "transparent", color: "inherit", fontWeight: 700, cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>
          Cerrar por hoy
        </button>
      </div>
    </div>
  );
}

export function SistemaSuspendido({ lic, onSalir }: { lic: LicenciaPublica; onSalir?: () => void }) {
  const wa = linkWa("Hola, el sistema está suspendido. Quiero regularizar el pago de la suscripción.");
  return (
    <div style={{ minHeight: "100vh", background: "var(--k-f2f4f7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'DM Sans',system-ui,sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 440, background: "var(--k-ffffff)", border: "1px solid var(--k-e5e7eb)", borderRadius: 18, padding: 28, textAlign: "center", boxShadow: "0 6px 24px -12px rgba(0,0,0,.15)" }}>
        <div style={{ width: 54, height: 54, borderRadius: 14, background: "var(--k-fef2f2)", color: "var(--k-b91c1c)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px", fontSize: 26 }}>⏸</div>
        <h1 style={{ fontSize: 21, fontWeight: 800, color: "var(--k-1a1a1a)" }}>Sistema suspendido</h1>
        <p style={{ fontSize: 14, color: "var(--k-475467)", marginTop: 8, lineHeight: 1.5 }}>
          {lic.manual
            ? "La suscripción del sistema está suspendida."
            : <>La suscripción venció el <b>{fechaAR(lic.vence)}</b> y no se registró el pago.</>}
        </p>
        <p style={{ fontSize: 14, color: "var(--k-475467)", marginTop: 8, lineHeight: 1.5 }}>
          <b>Tus datos están guardados y no se pierde nada.</b> Apenas se registra el pago, el sistema vuelve a funcionar solo en unos minutos.
        </p>
        <div style={{ display: "grid", gap: 8, marginTop: 20 }}>
          {wa && <a href={wa} target="_blank" rel="noreferrer" style={{ padding: 12, borderRadius: 9, background: "var(--k-25d366)", color: "var(--k-ffffff)", fontWeight: 700, textDecoration: "none", fontSize: 14 }}>Regularizar por WhatsApp</a>}
          <button onClick={() => window.location.reload()} style={{ padding: 11, borderRadius: 9, border: "1px solid var(--k-e5e7eb)", background: "var(--k-ffffff)", color: "var(--k-344054)", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: 14 }}>Ya pagué — volver a probar</button>
          {onSalir && <button onClick={onSalir} style={{ padding: 8, border: 0, background: "none", color: "var(--k-667085)", fontSize: 13, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>Salir</button>}
        </div>
      </div>
    </div>
  );
}
