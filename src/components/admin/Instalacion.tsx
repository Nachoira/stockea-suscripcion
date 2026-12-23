"use client";
// ═══════════════════════════════════════════════════════════════════
// INSTALACIÓN — aparece en /admin mientras no haya dueño cargado en la base.
// Pide el código que muestra sql/02_ajustes.sql, el nombre del negocio,
// el usuario del DUEÑO y el del ADMINISTRADOR. Se hace una sola vez.
// ═══════════════════════════════════════════════════════════════════
import { useState } from "react";
import PasswordInput from "@/components/PasswordInput";
import { MARCA_A, MARCA_B, MARCA_SIGLA } from "@/lib/marca";

type P = { usuario: string; nombre: string; clave: string; repetir: string };
const vacio: P = { usuario: "", nombre: "", clave: "", repetir: "" };

export default function Instalacion({ onListo }: { onListo: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [negocio, setNegocio] = useState("");
  const [dueno, setDueno] = useState<P>({ ...vacio, usuario: "dueno", nombre: "Dueño" });
  const [admin, setAdmin] = useState<P>({ ...vacio, usuario: "admin", nombre: "Administrador" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [listo, setListo] = useState(false);

  const enviar = async () => {
    setErr("");
    if (dueno.clave !== dueno.repetir) return setErr("Las contraseñas del dueño no coinciden");
    if (admin.clave !== admin.repetir) return setErr("Las contraseñas del administrador no coinciden");
    setBusy(true);
    try {
      const r = await fetch("/api/instalacion", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo, negocio, dueno, admin }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
      setListo(true);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const field = { width: "100%", padding: "11px 13px", background: "var(--k-ffffff)", border: "1px solid var(--k-e5e7eb)", borderRadius: 9, color: "var(--k-1a1a1a)", fontSize: 14, fontFamily: "inherit", outline: "none" } as const;
  const lab = { fontSize: 11, color: "var(--k-444444)", display: "block", marginBottom: 5, fontWeight: 700 } as const;
  const box = { background: "var(--k-f8fafc)", border: "1px solid var(--k-e5e7eb)", borderRadius: 12, padding: 14, display: "grid", gap: 10 } as const;

  const Persona = ({ titulo, ayuda, v, set }: { titulo: string; ayuda: string; v: P; set: (p: P) => void }) => (
    <div style={box}>
      <div><b style={{ fontSize: 14 }}>{titulo}</b><p style={{ fontSize: 12, color: "var(--k-667085)", marginTop: 2 }}>{ayuda}</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div><label style={lab}>USUARIO</label><input style={field} value={v.usuario} autoCapitalize="none" autoComplete="off" onChange={(e) => set({ ...v, usuario: e.target.value })} /></div>
        <div><label style={lab}>NOMBRE</label><input style={field} value={v.nombre} onChange={(e) => set({ ...v, nombre: e.target.value })} /></div>
        <div><label style={lab}>CONTRASEÑA</label><PasswordInput style={field} value={v.clave} autoComplete="new-password" onChange={(e) => set({ ...v, clave: e.target.value })} /></div>
        <div><label style={lab}>REPETIR</label><PasswordInput style={field} value={v.repetir} autoComplete="new-password" onChange={(e) => set({ ...v, repetir: e.target.value })} /></div>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--k-f2f4f7)", color: "var(--k-1a1a1a)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans',system-ui,sans-serif", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 560 }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ width: 54, height: 54, background: "rgba(163,230,53,.1)", border: "1px solid rgba(163,230,53,.3)", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px", fontSize: 22, fontWeight: 800, color: "var(--k-00b4d8)" }}>{MARCA_SIGLA}</div>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}><span style={{ color: "var(--k-00b4d8)" }}>{MARCA_A}</span>{MARCA_B} · Instalación</h1>
          <p style={{ color: "var(--k-666666)", fontSize: 13, marginTop: 4 }}>Se hace una sola vez. Después se entra con estos usuarios.</p>
        </div>

        <div style={{ background: "var(--k-ffffff)", border: "1px solid var(--k-e5e7eb)", borderRadius: 16, padding: 22, display: "grid", gap: 14, boxShadow: "0 2px 10px rgba(0,0,0,.04)" }}>
          {listo ? (
            <>
              <p style={{ fontSize: 15, fontWeight: 700, color: "var(--k-047857)", textAlign: "center" }}>✓ Sistema instalado</p>
              <p style={{ fontSize: 13, color: "var(--k-475467)", textAlign: "center" }}>Ingresá con el usuario del administrador o del dueño.</p>
              <button onClick={onListo} style={{ padding: 12, background: "var(--k-00b4d8)", border: "none", borderRadius: 9, color: "var(--k-ffffff)", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Ir al ingreso</button>
            </>
          ) : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10 }}>
                <div>
                  <label style={lab}>CÓDIGO DE INSTALACIÓN</label>
                  <input style={{ ...field, textTransform: "uppercase", letterSpacing: ".1em", fontWeight: 700 }} value={codigo} maxLength={12} autoComplete="off" onChange={(e) => setCodigo(e.target.value)} />
                </div>
                <div>
                  <label style={lab}>NOMBRE DEL NEGOCIO</label>
                  <input style={field} value={negocio} maxLength={60} placeholder="Ej: Kiosco Don Pepe" onChange={(e) => setNegocio(e.target.value)} />
                </div>
              </div>
              {Persona({ titulo: "Dueño", ayuda: "Entra a Caja, Contabilidad, Usuarios y Configuración. Guardá bien esta clave.", v: dueno, set: setDueno })}
              {Persona({ titulo: "Administrador", ayuda: "Ingreso diario: ventas, artículos y compras. Los vendedores se crean después en Usuarios.", v: admin, set: setAdmin })}
              {err && <p style={{ color: "var(--k-ef4444)", fontSize: 13 }}>{err}</p>}
              <button onClick={enviar} disabled={busy || !codigo || !negocio}
                style={{ padding: 12, background: "var(--k-00b4d8)", border: "none", borderRadius: 9, color: "var(--k-ffffff)", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", opacity: busy || !codigo || !negocio ? .6 : 1 }}>
                {busy ? "Instalando…" : "Instalar"}
              </button>
              <p style={{ fontSize: 11.5, color: "var(--k-9ca3af)", textAlign: "center" }}>El código sale al correr <code>sql/02_ajustes.sql</code> en la base de datos.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
