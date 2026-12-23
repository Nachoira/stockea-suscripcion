"use client";
// ═══════════════════════════════════════════════════════════════════
// CONFIGURACIÓN → Servicios y Clave del dueño (se guardan en la base, no en el servidor)
// API: /api/ajustes (solo el dueño). Usa los estilos cf-* de la página de Configuración.
// ═══════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import PasswordInput from "@/components/PasswordInput";

type Datos = { servicios: Record<string, string>; dueno: { usuario: string; nombre: string } };

function useAjustes() {
  const [d, setD] = useState<Datos | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/ajustes", { credentials: "include", cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "No se pudo cargar"); setD(j); })
      .catch((e) => setErr(e.message));
  }, []);
  const guardar = async (body: unknown) => {
    const r = await fetch("/api/ajustes", { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "No se pudo guardar");
    setD(j);
  };
  return { d, err, guardar };
}

function Msg({ m }: { m: { ok: boolean; t: string } | null }) {
  if (!m) return null;
  return <p style={{ marginTop: 10, fontSize: 13.5, fontWeight: 700, color: m.ok ? "var(--k-047857)" : "var(--k-b42318)" }}>{m.t}</p>;
}

/** Clave secreta: muestra "cargada ••••abcd" y deja reemplazarla o borrarla */
function Secreto({ label, hint, actual, onSave }: { label: string; hint: React.ReactNode; actual: string; onSave: (v: string | null) => Promise<void> }) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (val: string | null) => { setBusy(true); try { await onSave(val); setV(""); } finally { setBusy(false); } };
  return (
    <div className="cf-field">
      <label>{label}</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: actual ? "var(--k-047857)" : "var(--k-b45309)" }}>{actual ? `Cargada (${actual})` : "Sin cargar"}</span>
        <input className="cf-in" style={{ flex: "1 1 220px" }} value={v} autoComplete="off" placeholder={actual ? "Pegá una clave nueva para reemplazarla" : "Pegá la clave"} onChange={(e) => setV(e.target.value)} />
        <button className="cf-btn pri" disabled={busy || !v.trim()} onClick={() => run(v.trim())}>Guardar</button>
        {actual && <button className="cf-btn" disabled={busy} onClick={() => confirm("¿Borrar esta clave?") && run(null)}>Borrar</button>}
      </div>
      <small>{hint}</small>
    </div>
  );
}

export function ServiciosPanel() {
  const { d, err, guardar } = useAjustes();
  const [f, setF] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (d) setF(d.servicios); }, [d]);
  if (err) return <div className="cf-card"><p className="cf-hint">{err}</p></div>;
  if (!d) return <div className="cf-card"><p className="cf-hint">Cargando…</p></div>;

  const set = (k: string, v: string) => { setF((x) => ({ ...x, [k]: v })); setMsg(null); };
  const ok = async (body: unknown, t = "Guardado ✓") => {
    setMsg(null);
    try { await guardar(body); setMsg({ ok: true, t }); } catch (e: any) { setMsg({ ok: false, t: e.message }); throw e; }
  };
  const guardarTextos = async () => {
    setBusy(true);
    try {
      await ok({ servicios: {
        business_type: f.business_type, business_profile: f.business_profile,
        imagekit_folder: f.imagekit_folder, whatsapp_group_url: f.whatsapp_group_url,
      } });
    } catch {} finally { setBusy(false); }
  };

  return (
    <>
      <div className="cf-card">
        <h2>IA para cargar compras</h2>
        <p className="cf-hint">Lee facturas, listas de precios y audios. Es gratis con una cuenta de Google.</p>
        <Secreto label="Clave de Gemini" actual={d.servicios.gemini_api_key}
          hint={<>Se saca en <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> → «Create API key».</>}
          onSave={(v) => ok({ servicios: { gemini_api_key: v } }).catch(() => {})} />
        <div className="cf-field">
          <label>Rubro del negocio</label>
          <input className="cf-in" value={f.business_type || ""} maxLength={60} placeholder="Ej: una carnicería, un kiosco, una ferretería" onChange={(e) => set("business_type", e.target.value)} />
          <small>La IA lo usa para entender mejor las facturas. Escribilo con «un» o «una».</small>
        </div>
        <button type="button" className="cf-toggle" aria-pressed={f.business_profile === "celulares"}
          onClick={() => set("business_profile", f.business_profile === "celulares" ? "" : "celulares")}>
          <span className={`sw${f.business_profile === "celulares" ? " on" : ""}`}><i /></span>
          <span><b>Local de repuestos y accesorios de celular</b><small>Suma reglas para abreviaturas de repuestos (TAMPA, BAT, CONEC…).</small></span>
        </button>
      </div>

      <div className="cf-card">
        <h2>Fotos de artículos</h2>
        <p className="cf-hint">Las fotos se guardan en ImageKit (plan gratis).</p>
        <Secreto label="Clave privada de ImageKit" actual={d.servicios.imagekit_private_key}
          hint={<>En <a href="https://imagekit.io/dashboard/developer/api-keys" target="_blank" rel="noreferrer">imagekit.io → Developer options</a> → «Private key».</>}
          onSave={(v) => ok({ servicios: { imagekit_private_key: v } }).catch(() => {})} />
        <div className="cf-field">
          <label>Carpeta</label>
          <input className="cf-in" value={f.imagekit_folder || ""} maxLength={80} placeholder="/articulos" onChange={(e) => set("imagekit_folder", e.target.value)} />
          <small>Si usás la misma cuenta para varios negocios, poné una carpeta distinta para cada uno.</small>
        </div>
      </div>

      <div className="cf-card">
        <h2>Grupo de WhatsApp de proveedores</h2>
        <div className="cf-field">
          <label>Link del grupo (opcional)</label>
          <input className="cf-in" value={f.whatsapp_group_url || ""} maxLength={120} placeholder="https://chat.whatsapp.com/…" onChange={(e) => set("whatsapp_group_url", e.target.value)} />
          <small>Aparece el botón «Abrir el grupo» en Pedidos a proveedores. En WhatsApp: info del grupo → Invitar por enlace → Copiar.</small>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button className="cf-btn pri" onClick={guardarTextos} disabled={busy}>{busy ? "Guardando…" : "Guardar rubro, carpeta y grupo"}</button>
        <Msg m={msg} />
      </div>
    </>
  );
}

export function DuenoPanel() {
  const { d, err, guardar } = useAjustes();
  const [usuario, setUsuario] = useState("");
  const [nombre, setNombre] = useState("");
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetir, setRepetir] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (d) { setUsuario(d.dueno.usuario); setNombre(d.dueno.nombre); } }, [d]);
  if (err) return <div className="cf-card"><p className="cf-hint">{err}</p></div>;
  if (!d) return <div className="cf-card"><p className="cf-hint">Cargando…</p></div>;

  const guardarDueno = async () => {
    setMsg(null);
    if (nueva && nueva !== repetir) return setMsg({ ok: false, t: "Las contraseñas nuevas no coinciden" });
    setBusy(true);
    try {
      await guardar({ dueno: { clave_actual: actual, usuario, nombre, ...(nueva ? { clave_nueva: nueva } : {}) } });
      setActual(""); setNueva(""); setRepetir("");
      setMsg({ ok: true, t: "Datos del dueño actualizados ✓ La próxima vez entrá con los nuevos." });
    } catch (e: any) { setMsg({ ok: false, t: e.message }); }
    finally { setBusy(false); }
  };

  return (
    <div className="cf-card">
      <h2>Usuario y contraseña del dueño</h2>
      <p className="cf-hint">Es la clave para Caja, Contabilidad, Usuarios y Configuración. Los demás usuarios se cambian en la sección Usuarios.</p>
      <div className="cf-two">
        <div className="cf-field"><label>Usuario</label><input className="cf-in" value={usuario} autoCapitalize="none" autoComplete="off" onChange={(e) => setUsuario(e.target.value)} /></div>
        <div className="cf-field"><label>Nombre</label><input className="cf-in" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} /></div>
        <div className="cf-field"><label>Contraseña nueva (opcional)</label><PasswordInput className="cf-in" value={nueva} autoComplete="new-password" onChange={(e) => setNueva(e.target.value)} /></div>
        <div className="cf-field"><label>Repetir contraseña nueva</label><PasswordInput className="cf-in" value={repetir} autoComplete="new-password" onChange={(e) => setRepetir(e.target.value)} /></div>
      </div>
      <div className="cf-field" style={{ maxWidth: 360 }}>
        <label>Contraseña ACTUAL del dueño</label>
        <PasswordInput className="cf-in" value={actual} autoComplete="current-password" onChange={(e) => setActual(e.target.value)} />
        <small>Para confirmar que sos vos.</small>
      </div>
      <div style={{ marginTop: 14 }}>
        <button className="cf-btn pri" onClick={guardarDueno} disabled={busy || !actual}>{busy ? "Guardando…" : "Guardar"}</button>
      </div>
      <Msg m={msg} />
    </div>
  );
}
