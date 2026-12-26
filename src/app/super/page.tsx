"use client";
// ═══════════════════════════════════════════════════════════════════
// PANEL /super — tu panel para los comercios con SUSCRIPCIÓN
// • Lista de comercios con su estado (al día, por vencer, vencido, suspendido, baja)
// • Alta completa en un formulario (crea su base en Neon solo)
// • Pagos, suspender / reactivar, baja, cuota, clave del dueño, borrar
// • Ajustes: tu clave de API de Neon y tus claves de Gemini / ImageKit para todos
// APIs: /api/super/*  (sesión propia, cookie stk_super)
// ═══════════════════════════════════════════════════════════════════
import { ControlBrillo } from "@/components/Brillo";
import { useCallback, useEffect, useMemo, useState } from "react";
import PasswordInput from "@/components/PasswordInput";
import { MARCA_A, MARCA_B, MARCA_SIGLA } from "@/lib/marca";
import { useNavidad, Nieve, Guirnalda } from "@/components/Navidad";

type Com = {
  id: number; slug: string; nombre: string; estado: string; monto_mensual: number; fecha_alta: string;
  pagado_hasta: string; corte: string; dias: number; dias_gracia: number; dias_aviso: number; suspendido: boolean;
  contacto: string | null; neon: boolean; ultimo_pago: string | null; manual?: boolean;
  es_prueba?: boolean; tiene_claves?: boolean;
};
type Resumen = { activos: number; al_dia: number; vencidos: number; suspendidos: number; cuota_total: number; cobrado_mes: number; pruebas?: number };
type Cred = { usuario: string; clave: string; at: string; vigente: boolean | null };
type Pago = { id: number; fecha: string; concepto: string; meses: number; monto: number; medio: string | null; periodo_desde: string | null; periodo_hasta: string | null; notas: string | null };

const $ = (n: number) => "$ " + Math.round(n).toLocaleString("es-AR");
const f = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const ESTADO: Record<string, [string, string, string]> = {
  al_dia: ["Al día", "var(--k-dcfce7)", "var(--k-166534)"], por_vencer: ["Por vencer", "var(--k-e0f2fe)", "var(--k-075985)"],
  vencido: ["Vencido", "var(--k-fef3c7)", "var(--k-92400e)"], suspendido: ["Suspendido", "var(--k-fee2e2)", "var(--k-991b1b)"], baja: ["De baja", "var(--k-e5e7eb)", "var(--k-374151)"],
  prueba: ["Prueba", "#2a2147", "#c4b5fd"],
};
const Chip = ({ e }: { e: string }) => { const [t, bg, fg] = ESTADO[e] || ESTADO.baja; return <span className="sp-chip" style={{ background: bg, color: fg }}>{t}</span>; };
const diasTxt = (c: Com) => c.estado === "baja" || c.es_prueba ? "" : c.dias >= 0 ? (c.dias === 0 ? "vence hoy" : `faltan ${c.dias} d`) : `vencido hace ${-c.dias} d`;

async function api(url: string, init?: RequestInit) {
  const r = await fetch(url, { credentials: "include", cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || `Error ${r.status}`), { status: r.status });
  return d;
}

export default function SuperPage() {
  const [ses, setSes] = useState<{ multi: boolean; configurado?: boolean; usuario?: string | null } | null>(null);
  const cargarSes = useCallback(() => api("/api/super/sesion").then(setSes).catch(() => setSes({ multi: false })), []);
  const [navidad] = useNavidad();
  useEffect(() => { cargarSes(); }, [cargarSes]);

  return (
    <div className="sp">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {navidad && <Nieve />}
      <div style={{ position: "relative" }}>
      {!ses ? <p className="sp-center">Cargando…</p>
        : !ses.multi ? <Aviso titulo="Panel no disponible" texto="Este sistema no está conectado a una base central de suscripción." />
        : !ses.usuario ? <Ingreso primera={!ses.configurado} onOk={cargarSes} />
        : <Panel usuario={ses.usuario} onSalir={async () => { await api("/api/super/sesion", { method: "DELETE" }); cargarSes(); }} />}
      </div>
    </div>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return <div className="sp-center"><div className="sp-box"><h1>{titulo}</h1><p className="sp-hint">{texto}</p></div></div>;
}

function Logo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div className="sp-logo">{MARCA_SIGLA}</div>
      <div><b style={{ fontSize: 16 }}><span style={{ color: "var(--k-7fdcf0)" }}>{MARCA_A}</span>{MARCA_B}</b><div style={{ fontSize: 12, opacity: .8 }}>Panel de suscripciones</div></div>
    </div>
  );
}

function Ingreso({ primera, onOk }: { primera: boolean; onOk: () => void }) {
  const [codigo, setCodigo] = useState(""); const [u, setU] = useState(""); const [c, setC] = useState(""); const [c2, setC2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async () => {
    setErr("");
    if (primera && c !== c2) return setErr("Las contraseñas no coinciden");
    setBusy(true);
    try { await api("/api/super/sesion", { method: "POST", body: JSON.stringify({ usuario: u, clave: c, ...(primera ? { codigo } : {}) }) }); onOk(); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  };
  return (
    <div className="sp-center">
      <div className="sp-box" style={{ maxWidth: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div className="sp-logo big">{MARCA_SIGLA}</div>
          <h1><span style={{ color: "var(--k-00b4d8)" }}>{MARCA_A}</span>{MARCA_B} · Panel</h1>
          <p className="sp-hint">{primera ? "Primera vez: creá tu usuario del panel." : "Solo para el administrador de Stockea."}</p>
        </div>
        <div className="sp-grid1">
          {primera && <L t="Código del panel"><input className="sp-in" value={codigo} onChange={(e) => setCodigo(e.target.value)} style={{ textTransform: "uppercase", letterSpacing: ".1em", fontWeight: 700 }} /></L>}
          <L t="Usuario"><input className="sp-in" value={u} autoCapitalize="none" autoComplete="username" onChange={(e) => setU(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} /></L>
          <L t="Contraseña"><PasswordInput className="sp-in" value={c} autoComplete={primera ? "new-password" : "current-password"} onChange={(e) => setC(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !primera && go()} /></L>
          {primera && <L t="Repetir contraseña"><PasswordInput className="sp-in" value={c2} autoComplete="new-password" onChange={(e) => setC2(e.target.value)} /></L>}
          {err && <p className="sp-err">{err}</p>}
          <button className="sp-btn pri" onClick={go} disabled={busy || !u || !c}>{busy ? "Verificando…" : primera ? "Crear usuario" : "Ingresar"}</button>
          {primera && <p className="sp-hint" style={{ textAlign: "center" }}>El código sale al correr <code>sql/central/INSTALAR_CENTRAL.sql</code>. Mínimo 10 caracteres de contraseña.</p>}
        </div>
      </div>
    </div>
  );
}

function L({ t, h, children }: { t: string; h?: React.ReactNode; children: React.ReactNode }) {
  return <label className="sp-f"><span>{t}</span>{children}{h && <small>{h}</small>}</label>;
}

function Panel({ usuario, onSalir }: { usuario: string; onSalir: () => void }) {
  const [d, setD] = useState<{ comercios: Com[]; resumen: Resumen; rubros: { id: string; nombre: string }[]; actualizar?: boolean } | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [modal, setModal] = useState<null | { t: "alta" } | { t: "ajustes" } | { t: "ver"; id: number } | { t: "pago"; c: Com }>(null);
  const cargar = useCallback(() => api("/api/super/comercios").then((x) => { setD(x); setErr(""); }).catch((e) => { if (e.status === 401) onSalir(); else setErr(e.message); }), [onSalir]);
  useEffect(() => { cargar(); }, [cargar]);
  const lista = useMemo(() => (d?.comercios || []).filter((c) =>
    (filtro === "todos" || (filtro === "al_dia" ? ["al_dia", "por_vencer"].includes(c.estado) && !c.es_prueba : c.estado === filtro)) &&
    (!q || (c.nombre + " " + c.slug).toLowerCase().includes(q.toLowerCase()))), [d, q, filtro]);
  const cerrar = (recargar = true) => { setModal(null); if (recargar) cargar(); };
  const origen = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <header className="sp-head"><Xmas /><div className="sp-wrap sp-row"><Logo />
        <div className="sp-row" style={{ gap: 8 }}><span style={{ fontSize: 13, opacity: .85 }}>{usuario}</span>
          <ControlBrillo claro texto={false} />
          <button className="sp-btn ghost" onClick={() => setModal({ t: "ajustes" })}>Ajustes</button>
          <button className="sp-btn light" onClick={onSalir}>Salir</button></div></div></header>

      <main className="sp-wrap" style={{ paddingTop: 20, paddingBottom: 60 }}>
        {err && <p className="sp-err">{err}</p>}
        {d?.actualizar && (
          <div className="sp-warn">
            <b>Falta actualizar la base central.</b> En Neon → <code>stockea-central</code> → SQL Editor, corré
            {" "}<code>sql/central/ACTUALIZAR_01_credenciales_y_prueba.sql</code>. Hasta entonces no se guardan contraseñas ni se pueden marcar comercios de prueba.
          </div>
        )}
        {d && (
          <div className="sp-cards">
            <Card t="Comercios activos" v={String(d.resumen.activos)} s={d.resumen.pruebas ? `+ ${d.resumen.pruebas} de prueba` : undefined} />
            <Card t="Al día" v={String(d.resumen.al_dia)} c="var(--k-166534)" />
            <Card t="Vencidos (en gracia)" v={String(d.resumen.vencidos)} c="var(--k-92400e)" />
            <Card t="Suspendidos" v={String(d.resumen.suspendidos)} c="var(--k-991b1b)" />
            <Card t="Cuotas por mes" v={$(d.resumen.cuota_total)} />
            <Card t="Cobrado este mes" v={$(d.resumen.cobrado_mes)} c="var(--k-166534)" />
          </div>
        )}

        <div className="sp-row sp-tools">
          <input className="sp-in" style={{ maxWidth: 280 }} placeholder="Buscar comercio…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="sp-in" style={{ maxWidth: 180 }} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="todos">Todos</option><option value="al_dia">Al día / por vencer</option>
            <option value="vencido">Vencidos</option><option value="suspendido">Suspendidos</option><option value="prueba">De prueba</option><option value="baja">De baja</option>
          </select>
          <button className="sp-btn pri" style={{ marginLeft: "auto" }} onClick={() => setModal({ t: "alta" })}>+ Nuevo comercio</button>
        </div>

        <div className="sp-table">
          <table>
            <thead><tr><th>Comercio</th><th>Estado</th><th style={{ textAlign: "right" }}>Cuota</th><th>Pagado hasta</th><th>Último pago</th><th /></tr></thead>
            <tbody>
              {!d && <tr><td colSpan={6} className="sp-hint">Cargando…</td></tr>}
              {d && !lista.length && <tr><td colSpan={6} className="sp-hint">{d.comercios.length ? "No hay comercios con ese filtro." : "Todavía no hay comercios. Tocá «+ Nuevo comercio»."}</td></tr>}
              {lista.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.nombre}</b><div className="sp-hint">{origen.replace(/^https?:\/\//, "")}/{c.slug}</div></td>
                  <td><Chip e={c.estado} />{c.suspendido && c.estado !== "baja" && <div className="sp-hint">corte manual</div>}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{c.es_prueba ? "—" : $(c.monto_mensual)}</td>
                  <td>{c.es_prueba ? <span className="sp-hint">Demostración</span> : <>{f(c.pagado_hasta)}<div className="sp-hint">{diasTxt(c)}</div></>}</td>
                  <td>{f(c.ultimo_pago)}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {c.estado !== "baja" && !c.es_prueba && <button className="sp-btn sm ok" onClick={() => setModal({ t: "pago", c })}>Registrar pago</button>}{" "}
                    <button className="sp-btn sm" onClick={() => setModal({ t: "ver", id: c.id })}>Gestionar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {modal?.t === "alta" && d && <Alta rubros={d.rubros} onClose={cerrar} />}
      {modal?.t === "ajustes" && <Ajustes onClose={() => cerrar(false)} />}
      {modal?.t === "pago" && <PagoModal c={modal.c} onClose={cerrar} />}
      {modal?.t === "ver" && <Ver id={modal.id} onClose={cerrar} onPago={(c) => setModal({ t: "pago", c })} />}
    </>
  );
}

function Xmas() { const [on] = useNavidad(); return on ? <Guirnalda n={40} /> : null; }

function Card({ t, v, c, s }: { t: string; v: string; c?: string; s?: string }) {
  return <div className="sp-card"><small>{t}</small><b style={{ color: c }}>{v}</b>{s && <span className="sp-hint">{s}</span>}</div>;
}

function Modal({ titulo, onClose, children, ancho = 560 }: { titulo: string; onClose: () => void; children: React.ReactNode; ancho?: number }) {
  return (
    <div className="sp-ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sp-modal" style={{ maxWidth: ancho }}>
        <div className="sp-row" style={{ marginBottom: 12 }}><h2>{titulo}</h2><button className="sp-x" onClick={onClose} aria-label="Cerrar">×</button></div>
        {children}
      </div>
    </div>
  );
}

// ─── Alta ────────────────────────────────────────────────────────────
function Alta({ rubros, onClose }: { rubros: { id: string; nombre: string }[]; onClose: (r?: boolean) => void }) {
  const [v, setV] = useState({
    nombre: "", slug: "", rubro: "", tipo_negocio: "", contacto: "", monto_mensual: "50000", meses_gratis: "0", primer_pago: true, medio: "transferencia",
    du: "dueno", dn: "", dc: "", au: "admin", an: "Administrador", ac: "", database_url: "", manual: false, es_prueba: false,
  });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [listo, setListo] = useState<string | null>(null);
  const s = (k: string, x: any) => setV((o) => ({ ...o, [k]: x }));
  const slugAuto = v.nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  const crear = async () => {
    setErr(""); setBusy(true);
    try {
      const r = await api("/api/super/comercios", { method: "POST", body: JSON.stringify({
        nombre: v.nombre, slug: v.slug || slugAuto, rubro: v.rubro, tipo_negocio: v.tipo_negocio, contacto: v.contacto,
        monto_mensual: Number(v.monto_mensual), meses_gratis: Number(v.meses_gratis), primer_pago: v.primer_pago, medio: v.medio,
        dueno: { usuario: v.du, nombre: v.dn || "Dueño", clave: v.dc }, admin: { usuario: v.au, nombre: v.an, clave: v.ac },
        database_url: v.manual ? v.database_url : undefined, es_prueba: v.es_prueba,
      }) });
      setListo(`${window.location.origin}/${r.slug}`);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };
  if (listo) return (
    <Modal titulo="Comercio creado ✓" onClose={() => onClose(true)}>
      <p>Este es el link del comercio. Mandáselo al dueño: entra una vez desde cada compu o celular y queda guardado.</p>
      <div className="sp-link">{listo}</div>
      <table className="sp-cred" style={{ marginTop: 12 }}><tbody>
        <tr><td>Dueño</td><td><code>{v.du}</code></td><td><code>{v.dc}</code></td></tr>
        <tr><td>Administrador</td><td><code>{v.au}</code></td><td><code>{v.ac}</code></td></tr>
      </tbody></table>
      <p className="sp-hint" style={{ marginTop: 6 }}>Quedan guardadas (cifradas) en Gestionar → Usuarios y contraseñas.</p>
      <div className="sp-row" style={{ gap: 8, marginTop: 12, justifyContent: "flex-start" }}>
        <button className="sp-btn" onClick={() => navigator.clipboard?.writeText(listo)}>Copiar link</button>
        {v.contacto && <a className="sp-btn ok" target="_blank" rel="noreferrer" href={`https://wa.me/${v.contacto.replace(/\D/g, "")}?text=${encodeURIComponent(`¡Hola! Ya está listo tu sistema Stockea de ${v.nombre}.\n\nEntrá desde acá: ${listo}\nUsuario administrador: ${v.au}\nUsuario dueño: ${v.du}\n\n(Las contraseñas te las paso aparte.)`)}`}>Mandar por WhatsApp</a>}
        <a className="sp-btn pri" href={listo} target="_blank" rel="noreferrer">Abrir el sistema</a>
      </div>
    </Modal>
  );
  return (
    <Modal titulo="Nuevo comercio" onClose={() => !busy && onClose(false)} ancho={720}>
      <div className="sp-grid2">
        <L t="Nombre del negocio"><input className="sp-in" value={v.nombre} onChange={(e) => s("nombre", e.target.value)} placeholder="Kiosco Don Pepe" /></L>
        <L t="Link" h={<>Queda: …/<b>{v.slug || slugAuto || "kiosco-don-pepe"}</b></>}><input className="sp-in" value={v.slug} onChange={(e) => s("slug", e.target.value.toLowerCase())} placeholder={slugAuto || "kiosco-don-pepe"} /></L>
        <L t="Categorías del rubro"><select className="sp-in" value={v.rubro} onChange={(e) => s("rubro", e.target.value)}><option value="">Solo «General»</option>{rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></L>
        <L t="Rubro para la IA (opcional)"><input className="sp-in" value={v.tipo_negocio} onChange={(e) => s("tipo_negocio", e.target.value)} placeholder="un kiosco" /></L>
        <L t="WhatsApp del dueño (opcional)"><input className="sp-in" value={v.contacto} onChange={(e) => s("contacto", e.target.value)} placeholder="5493865…" /></L>
      </div>
      <label className="sp-check"><input type="checkbox" checked={v.es_prueba} onChange={(e) => s("es_prueba", e.target.checked)} /> <b>Es de prueba / demostración</b> <span className="sp-hint">— no cobra, no cuenta en los totales y nunca se suspende</span></label>
      {!v.es_prueba && <>
      <h3>Cobro</h3>
      <div className="sp-grid3">
        <L t="Cuota mensual"><input className="sp-in" inputMode="numeric" value={v.monto_mensual} onChange={(e) => s("monto_mensual", e.target.value.replace(/\D/g, ""))} /></L>
        <L t="Meses gratis"><input className="sp-in" inputMode="numeric" value={v.meses_gratis} onChange={(e) => s("meses_gratis", e.target.value.replace(/\D/g, ""))} /></L>
        <L t="Medio de pago"><input className="sp-in" value={v.medio} onChange={(e) => s("medio", e.target.value)} disabled={!v.primer_pago || Number(v.meses_gratis) > 0} /></L>
      </div>
      {Number(v.meses_gratis) === 0 && <label className="sp-check"><input type="checkbox" checked={v.primer_pago} onChange={(e) => s("primer_pago", e.target.checked)} /> Ya pagó el primer mes (lo registra y queda pago por 1 mes)</label>}
      </>}
      <h3>Dueño <small className="sp-hint">— Caja, Contabilidad, Usuarios y Configuración</small></h3>
      <div className="sp-grid3">
        <L t="Usuario"><input className="sp-in" value={v.du} autoCapitalize="none" onChange={(e) => s("du", e.target.value)} /></L>
        <L t="Nombre"><input className="sp-in" value={v.dn} onChange={(e) => s("dn", e.target.value)} placeholder="Dueño" /></L>
        <L t="Contraseña (mín. 8)"><PasswordInput className="sp-in" value={v.dc} autoComplete="new-password" onChange={(e) => s("dc", e.target.value)} /></L>
      </div>
      <h3>Administrador <small className="sp-hint">— ingreso del día a día</small></h3>
      <div className="sp-grid3">
        <L t="Usuario"><input className="sp-in" value={v.au} autoCapitalize="none" onChange={(e) => s("au", e.target.value)} /></L>
        <L t="Nombre"><input className="sp-in" value={v.an} onChange={(e) => s("an", e.target.value)} /></L>
        <L t="Contraseña (mín. 8)"><PasswordInput className="sp-in" value={v.ac} autoComplete="new-password" onChange={(e) => s("ac", e.target.value)} /></L>
      </div>
      <label className="sp-check"><input type="checkbox" checked={v.manual} onChange={(e) => s("manual", e.target.checked)} /> Usar una base que ya creé a mano (pegar connection string)</label>
      {v.manual && <L t="Connection string de Neon"><input className="sp-in" value={v.database_url} onChange={(e) => s("database_url", e.target.value)} placeholder="postgresql://…" /></L>}
      {err && <p className="sp-err">{err}</p>}
      <div className="sp-row" style={{ marginTop: 14 }}>
        <span className="sp-hint">{busy ? "Creando la base y el sistema… (puede tardar hasta 30 segundos)" : v.manual ? "" : "Se crea un proyecto nuevo en tu Neon."}</span>
        <button className="sp-btn pri" disabled={busy || !v.nombre || !v.dc || !v.ac} onClick={crear}>{busy ? "Creando…" : "Crear comercio"}</button>
      </div>
    </Modal>
  );
}

// ─── Pago ────────────────────────────────────────────────────────────
function PagoModal({ c, onClose }: { c: Com; onClose: (r?: boolean) => void }) {
  const [meses, setMeses] = useState("1"); const [monto, setMonto] = useState(String(c.monto_mensual)); const [medio, setMedio] = useState("transferencia");
  const [notas, setNotas] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [ok, setOk] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr("");
    try { const r = await api(`/api/super/comercios/${c.id}`, { method: "PATCH", body: JSON.stringify({ accion: "pago", meses: Number(meses), monto: Number(monto), medio, notas }) }); setOk(r.cubre_hasta); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  if (ok) return <Modal titulo="Pago registrado ✓" onClose={() => onClose(true)} ancho={420}><p><b>{c.nombre}</b> queda pago hasta el <b>{f(ok)}</b>. Si estaba suspendido, vuelve a andar en unos minutos.</p><button className="sp-btn pri" onClick={() => onClose(true)}>Listo</button></Modal>;
  return (
    <Modal titulo={`Registrar pago · ${c.nombre}`} onClose={() => onClose(false)} ancho={460}>
      <p className="sp-hint">Pagado hasta {f(c.pagado_hasta)} · {diasTxt(c)}</p>
      <div className="sp-grid2" style={{ marginTop: 10 }}>
        <L t="Meses que paga"><input className="sp-in" inputMode="numeric" value={meses} onChange={(e) => { const m = e.target.value.replace(/\D/g, ""); setMeses(m); setMonto(String((Number(m) || 0) * c.monto_mensual)); }} /></L>
        <L t="Monto"><input className="sp-in" inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))} /></L>
        <L t="Medio"><select className="sp-in" value={medio} onChange={(e) => setMedio(e.target.value)}><option>transferencia</option><option>efectivo</option><option>mercado pago</option><option>otro</option></select></L>
        <L t="Nota (opcional)"><input className="sp-in" value={notas} onChange={(e) => setNotas(e.target.value)} /></L>
      </div>
      {err && <p className="sp-err">{err}</p>}
      <div className="sp-row" style={{ marginTop: 14, justifyContent: "flex-end" }}><button className="sp-btn ok" disabled={busy || !meses || !monto} onClick={go}>{busy ? "Guardando…" : `Registrar ${$(Number(monto) || 0)}`}</button></div>
    </Modal>
  );
}

// ─── Gestionar un comercio ───────────────────────────────────────────
function Ver({ id, onClose, onPago }: { id: number; onClose: (r?: boolean) => void; onPago: (c: Com) => void }) {
  const [d, setD] = useState<{ comercio: any; pagos: Pago[] } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [ed, setEd] = useState<any>(null);
  const [clave, setClave] = useState(""); const [borrar, setBorrar] = useState("");
  const [quien, setQuien] = useState<"dueno" | "admin">("dueno");
  const [verClaves, setVerClaves] = useState(0);
  const cargar = useCallback(() => api(`/api/super/comercios/${id}`).then((x) => { setD(x); setEd({ nombre: x.comercio.nombre, monto_mensual: String(Number(x.comercio.monto_mensual)), dias_gracia: String(x.comercio.dias_gracia), dias_aviso: String(x.comercio.dias_aviso), contacto: x.comercio.contacto || "", notas: x.comercio.notas || "", pagado_hasta: x.comercio.pagado_hasta }); }).catch((e) => setMsg({ ok: false, t: e.message })), [id]);
  useEffect(() => { cargar(); }, [cargar]);
  const accion = async (body: any, okTxt: string, confirmar?: string) => {
    if (confirmar && !confirm(confirmar)) return;
    setMsg(null);
    try { await api(`/api/super/comercios/${id}`, { method: "PATCH", body: JSON.stringify(body) }); setMsg({ ok: true, t: okTxt }); cargar(); }
    catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };
  if (!d) return <Modal titulo="Comercio" onClose={() => onClose(false)}><p className="sp-hint">{msg?.t || "Cargando…"}</p></Modal>;
  const c = d.comercio; const link = `${window.location.origin}/${c.slug}`;
  const baja = c.estado === "baja";
  const comoCom: Com = { ...c, monto_mensual: Number(c.monto_mensual), dias: Math.round((new Date(c.pagado_hasta + "T12:00").getTime() - Date.now()) / 864e5) };
  return (
    <Modal titulo={c.nombre} onClose={() => onClose(true)} ancho={760}>
      <div className="sp-link">{link}</div>
      <div className="sp-row" style={{ gap: 8, justifyContent: "flex-start", flexWrap: "wrap", marginTop: 10 }}>
        <a className="sp-btn" href={link} target="_blank" rel="noreferrer">Abrir sistema</a>
        <button className="sp-btn" onClick={() => navigator.clipboard?.writeText(link)}>Copiar link</button>
        {c.contacto && <a className="sp-btn" target="_blank" rel="noreferrer" href={`https://wa.me/${String(c.contacto).replace(/\D/g, "")}?text=${encodeURIComponent(`Hola! Te escribo por la cuota de Stockea de ${c.nombre}.`)}`}>WhatsApp</a>}
        {!baja && !c.es_prueba && <button className="sp-btn ok" onClick={() => onPago(comoCom)}>Registrar pago</button>}
        {!baja && (c.suspendido
          ? <button className="sp-btn" onClick={() => accion({ accion: "reactivar" }, "Corte manual sacado")}>Sacar corte manual</button>
          : <button className="sp-btn warn" onClick={() => accion({ accion: "suspender" }, "Suspendido", `¿Suspender ${c.nombre} ahora? No van a poder usar el sistema hasta que lo reactives o registres un pago.`)}>Suspender ya</button>)}
        {baja
          ? <button className="sp-btn" onClick={() => accion({ accion: "alta" }, "Reactivado")}>Volver a dar de alta</button>
          : <button className="sp-btn warn" onClick={() => accion({ accion: "baja" }, "Dado de baja", `¿Dar de baja ${c.nombre}? No va a poder entrar nadie. Los datos quedan guardados.`)}>Dar de baja</button>}
      </div>
      {msg && <p className={msg.ok ? "sp-ok" : "sp-err"}>{msg.t}</p>}

      <h3>Datos y cuota</h3>
      {ed && (
        <div className="sp-grid3">
          <L t="Nombre"><input className="sp-in" value={ed.nombre} onChange={(e) => setEd({ ...ed, nombre: e.target.value })} /></L>
          <L t="Cuota mensual"><input className="sp-in" inputMode="numeric" value={ed.monto_mensual} onChange={(e) => setEd({ ...ed, monto_mensual: e.target.value.replace(/\D/g, "") })} /></L>
          <L t="Pagado hasta" h="Para corregir a mano"><input className="sp-in" type="date" value={ed.pagado_hasta} onChange={(e) => setEd({ ...ed, pagado_hasta: e.target.value })} /></L>
          <L t="Días de aviso"><input className="sp-in" inputMode="numeric" value={ed.dias_aviso} onChange={(e) => setEd({ ...ed, dias_aviso: e.target.value.replace(/\D/g, "") })} /></L>
          <L t="Días de gracia"><input className="sp-in" inputMode="numeric" value={ed.dias_gracia} onChange={(e) => setEd({ ...ed, dias_gracia: e.target.value.replace(/\D/g, "") })} /></L>
          <L t="WhatsApp del dueño"><input className="sp-in" value={ed.contacto} onChange={(e) => setEd({ ...ed, contacto: e.target.value })} /></L>
          <div style={{ gridColumn: "1 / -1" }}><L t="Notas"><input className="sp-in" value={ed.notas} onChange={(e) => setEd({ ...ed, notas: e.target.value })} /></L></div>
          <div style={{ gridColumn: "1 / -1", textAlign: "right" }}><button className="sp-btn pri" onClick={() => accion({ accion: "editar", ...ed, monto_mensual: Number(ed.monto_mensual), dias_aviso: Number(ed.dias_aviso), dias_gracia: Number(ed.dias_gracia) }, "Cambios guardados")}>Guardar cambios</button></div>
        </div>
      )}

      <h3>Pagos</h3>
      {d.pagos.length === 0 ? <p className="sp-hint">Sin pagos registrados.</p> : (
        <div className="sp-table"><table><thead><tr><th>Fecha</th><th>Período</th><th>Medio</th><th style={{ textAlign: "right" }}>Monto</th></tr></thead>
          <tbody>{d.pagos.map((p) => <tr key={p.id}><td>{f(p.fecha)}{p.meses > 1 ? ` (${p.meses} meses)` : ""}</td><td>{p.periodo_desde ? `${f(p.periodo_desde)} al ${f(p.periodo_hasta)}` : "—"}</td><td>{p.medio || "—"}{p.notas ? ` · ${p.notas}` : ""}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{$(p.monto)}</td></tr>)}</tbody></table></div>
      )}

      <Claves id={id} key={verClaves} />

      <h3>Poner contraseña nueva</h3>
      <p className="sp-hint">Si se olvidaron la contraseña, poné una nueva y pasásela. Queda guardada arriba.</p>
      <div className="sp-row" style={{ gap: 8, justifyContent: "flex-start", flexWrap: "wrap" }}>
        <select className="sp-in" style={{ width: 170 }} value={quien} onChange={(e) => setQuien(e.target.value as "dueno" | "admin")}>
          <option value="dueno">Del dueño</option><option value="admin">Del administrador</option>
        </select>
        <div style={{ width: 240 }}><PasswordInput className="sp-in" value={clave} autoComplete="new-password" placeholder="Contraseña nueva (mín. 8)" onChange={(e) => setClave(e.target.value)} /></div>
        <button className="sp-btn" disabled={clave.length < 8} onClick={() => accion({ accion: quien === "dueno" ? "clave_dueno" : "clave_admin", clave }, quien === "dueno" ? "Contraseña del dueño cambiada" : "Contraseña del administrador cambiada").then(() => { setClave(""); setVerClaves((n) => n + 1); })}>Cambiar</button>
      </div>

      <h3>Tipo de comercio</h3>
      <div className="sp-row" style={{ justifyContent: "flex-start", gap: 10 }}>
        {c.es_prueba
          ? <><span className="sp-chip" style={{ background: "#2a2147", color: "#c4b5fd" }}>De prueba</span><button className="sp-btn" onClick={() => accion({ accion: "prueba", valor: false }, "Ahora es un cliente real: cuenta en los totales y se le cobra")}>Pasar a cliente real</button></>
          : <button className="sp-btn" onClick={() => accion({ accion: "prueba", valor: true }, "Marcado como prueba: no cuenta en los totales ni se suspende")}>Marcar como prueba / demostración</button>}
      </div>

      <p className="sp-hint" style={{ marginTop: 14 }}>Base: {c.base}{c.neon_project_id ? ` · proyecto Neon ${c.neon_project_id}` : ""} · alta {f(c.fecha_alta)}</p>
      {baja && (
        <div className="sp-danger">
          <b>Borrar definitivamente</b>
          <p className="sp-hint">Borra el comercio y {c.neon_project_id ? "su proyecto de Neon con TODOS sus datos" : "su registro (la base creada a mano no se toca)"}. No se puede deshacer. Antes conviene bajar una copia desde su sistema (Contabilidad → Descargar copia).</p>
          <div className="sp-row" style={{ gap: 8, justifyContent: "flex-start" }}>
            <input className="sp-in" style={{ maxWidth: 260 }} value={borrar} onChange={(e) => setBorrar(e.target.value)} placeholder={`Escribí: ${c.slug}`} />
            <button className="sp-btn warn" disabled={borrar !== c.slug} onClick={async () => {
              try { await api(`/api/super/comercios/${id}`, { method: "DELETE", body: JSON.stringify({ confirmar: borrar }) }); onClose(true); }
              catch (e: any) { setMsg({ ok: false, t: e.message }); }
            }}>Borrar todo</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─── Usuarios y contraseñas guardadas ────────────────────────────────
function Claves({ id }: { id: number }) {
  const [d, setD] = useState<{ dueno?: Cred; admin?: Cred } | null>(null);
  const [ver, setVer] = useState(false);
  const [err, setErr] = useState("");
  const [cargando, setCargando] = useState(false);
  const mostrar = async () => {
    if (ver) { setVer(false); return; }
    setCargando(true); setErr("");
    try { setD(await api(`/api/super/comercios/${id}/credenciales`)); setVer(true); }
    catch (e: any) { setErr(e.message); } finally { setCargando(false); }
  };
  const fila = (rol: string, x?: Cred) => (
    <tr key={rol}>
      <td>{rol}</td>
      {x ? <>
        <td><code>{x.usuario}</code></td>
        <td><code>{ver ? x.clave : "••••••••"}</code>{ver && <button className="sp-copy" onClick={() => navigator.clipboard?.writeText(x.clave)} title="Copiar">⧉</button>}</td>
        <td>{x.vigente === true ? <span style={{ color: "#86efac", fontWeight: 700 }}>Vigente</span>
          : x.vigente === false ? <span style={{ color: "#fbbf24", fontWeight: 700 }}>La cambió el comercio</span>
          : <span className="sp-hint">Sin comprobar</span>}</td>
      </> : <td colSpan={3} className="sp-hint">{d ? "No guardada (comercio creado antes). Poné una contraseña nueva abajo y queda guardada." : "—"}</td>}
    </tr>
  );
  return (
    <>
      <div className="sp-row" style={{ marginTop: 18 }}>
        <h3 style={{ margin: 0 }}>Usuarios y contraseñas</h3>
        <button className="sp-btn sm" onClick={mostrar} disabled={cargando}>{cargando ? "Cargando…" : ver ? "Ocultar" : "Mostrar contraseñas"}</button>
      </div>
      {err && <p className="sp-err">{err}</p>}
      <table className="sp-cred"><tbody>
        {fila("Dueño", d?.dueno)}
        {fila("Administrador", d?.admin)}
      </tbody></table>
      <p className="sp-hint" style={{ marginTop: 4 }}>Se guardan cifradas las que cargás vos (alta o contraseña nueva). Si el comercio la cambia desde su sistema, figura «La cambió el comercio».</p>
    </>
  );
}

// ─── Ajustes del panel ───────────────────────────────────────────────
function Ajustes({ onClose }: { onClose: () => void }) {
  const [d, setD] = useState<any>(null); const [n, setN] = useState<Record<string, string>>({});
  const [ca, setCa] = useState(""); const [cn, setCn] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => { api("/api/super/ajustes").then((x) => { setD(x); setN({ neon_org_id: x.neon_org_id, neon_region: x.neon_region }); }).catch((e) => setMsg({ ok: false, t: e.message })); }, []);
  const guardar = async (body: any, t = "Guardado ✓") => {
    setMsg(null);
    try { const x = await api("/api/super/ajustes", { method: "PUT", body: JSON.stringify(body) }); setD(x); setMsg({ ok: true, t }); setN((o) => ({ ...o, neon_api_key: "", gemini_api_key: "", imagekit_private_key: "" })); }
    catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };
  if (!d) return <Modal titulo="Ajustes" onClose={onClose}><p className="sp-hint">{msg?.t || "Cargando…"}</p></Modal>;
  const Sec = ({ k, t, h }: { k: string; t: string; h: React.ReactNode }) => (
    <L t={t} h={h}>
      <div className="sp-row" style={{ gap: 8 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", color: d[k] ? "var(--k-047857)" : "var(--k-b45309)" }}>{d[k] ? `Cargada (${d[k]})` : "Sin cargar"}</span>
        <input className="sp-in" value={n[k] || ""} placeholder="Pegá la clave nueva" onChange={(e) => setN({ ...n, [k]: e.target.value })} />
        <button className="sp-btn" disabled={!n[k]} onClick={() => guardar({ [k]: n[k] })}>Guardar</button>
      </div>
    </L>
  );
  return (
    <Modal titulo="Ajustes del panel" onClose={onClose} ancho={680}>
      {msg && <p className={msg.ok ? "sp-ok" : "sp-err"}>{msg.t}</p>}
      <h3>Neon (crear bases)</h3>
      {Sec({ k: "neon_api_key", t: "Clave de API de Neon", h: <>neon.tech → tu foto → Account settings → API keys → Create new API key.</> })}
      <div className="sp-grid2">
        <L t="Región de las bases nuevas" h="Usá la misma región que tu proyecto de Vercel (por defecto Washington = aws-us-east-1)."><select className="sp-in" value={n.neon_region} onChange={(e) => setN({ ...n, neon_region: e.target.value })}>{d.regiones.map((r: string) => <option key={r}>{r}</option>)}</select></L>
        <L t="ID de organización (opcional)" h="Solo si Neon te lo pide al crear (org-…)."><input className="sp-in" value={n.neon_org_id || ""} onChange={(e) => setN({ ...n, neon_org_id: e.target.value })} /></L>
      </div>
      <div style={{ textAlign: "right", marginTop: 8 }}><button className="sp-btn" onClick={() => guardar({ neon_region: n.neon_region, neon_org_id: n.neon_org_id || "" })}>Guardar región y organización</button></div>

      <h3>Claves para todos los comercios</h3>
      <p className="sp-hint">Las usa cada comercio que no cargue una propia en su Configuración → Servicios. Las fotos de cada comercio van a una carpeta con su link.</p>
      {Sec({ k: "gemini_api_key", t: "Clave de Gemini (IA de compras)", h: "aistudio.google.com/apikey" })}
      {Sec({ k: "imagekit_private_key", t: "Clave privada de ImageKit (fotos)", h: "imagekit.io → Developer options → Private key" })}

      <h3>Tu contraseña del panel</h3>
      <div className="sp-grid2">
        <L t="Actual"><PasswordInput className="sp-in" value={ca} autoComplete="current-password" onChange={(e) => setCa(e.target.value)} /></L>
        <L t="Nueva (mín. 10)"><PasswordInput className="sp-in" value={cn} autoComplete="new-password" onChange={(e) => setCn(e.target.value)} /></L>
      </div>
      <div style={{ textAlign: "right", marginTop: 8 }}><button className="sp-btn" disabled={!ca || cn.length < 10} onClick={() => guardar({ clave_actual: ca, clave_nueva: cn }, "Contraseña cambiada ✓").then(() => { setCa(""); setCn(""); })}>Cambiar contraseña</button></div>
    </Modal>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
.sp{min-height:100vh;background:var(--k-d6e4f3);color:var(--k-1a1a1a);font-family:'DM Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}
.sp *{box-sizing:border-box}
.sp h1{font-size:20px;font-weight:800;margin:6px 0 2px}.sp h2{font-size:18px;font-weight:800;margin:0}
.sp h3{font-size:14px;font-weight:800;margin:18px 0 8px;color:var(--k-1f2937)}
.sp-wrap{max-width:1180px;margin:0 auto;padding-left:18px;padding-right:18px}
.sp-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.sp-head{background:linear-gradient(90deg,#1e3a8a,#2563eb);border-bottom:0;color:#fff}.sp-head .sp-wrap{height:62px}
.sp-logo{width:34px;height:34px;border-radius:10px;background:#fff;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-weight:800}
.sp-logo.big{width:54px;height:54px;font-size:22px;margin:0 auto;background:rgba(37,99,235,.1);border-color:rgba(37,99,235,.3);color:var(--k-00b4d8);border-radius:14px}
.sp-center{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.sp-box{background:var(--k-ffffff);border:1px solid var(--k-e5e7eb);border-radius:16px;padding:24px;width:100%;box-shadow:0 6px 24px -12px rgba(0,0,0,.15)}
.sp-hint{font-size:12.5px;color:var(--k-667085)}
.sp-err{color:var(--k-b42318);font-weight:700;font-size:13.5px;margin:8px 0}.sp-ok{color:var(--k-047857);font-weight:700;font-size:13.5px;margin:8px 0}
.sp-grid1{display:grid;gap:10px}.sp-grid2{display:grid;gap:10px;grid-template-columns:1fr 1fr}.sp-grid3{display:grid;gap:10px;grid-template-columns:repeat(3,1fr)}
@media(max-width:640px){.sp-grid2,.sp-grid3{grid-template-columns:1fr}}
.sp-f{display:grid;gap:4px;align-content:start}.sp-f>span{font-size:11.5px;font-weight:800;color:var(--k-344054);text-transform:uppercase;letter-spacing:.03em}.sp-f small{font-size:11.5px;color:var(--k-667085)}
.sp-in{width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:14px;font-family:inherit;background:#fdfaf4;color:#0f172a;color-scheme:light}
.sp-in:focus{outline:2px solid var(--k-bcd2ea);border-color:var(--k-1c5799)}
.sp-btn{display:inline-flex;align-items:center;justify-content:center;padding:9px 14px;border-radius:9px;border:1px solid var(--k-d0d5dd);background:var(--k-ffffff);font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit;color:var(--k-344054);text-decoration:none;white-space:nowrap}
.sp-btn:disabled{opacity:.55;cursor:default}
.sp-btn.pri{background:var(--k-1c5799);border-color:var(--k-1c5799);color:var(--k-ffffff)}.sp-btn.ok{background:var(--k-16a34a);border-color:var(--k-16a34a);color:var(--k-ffffff)}
.sp-btn.warn{background:var(--k-ffffff);border-color:var(--k-fca5a5);color:var(--k-b42318)}.sp-btn.sm{padding:6px 10px;font-size:12.5px}
.sp-btn.ghost{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.35);color:#fff}.sp-btn.light{background:#fff;color:#1d4ed8;border-color:#fff}
.sp-cards{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:16px}
.sp-card{background:var(--k-ffffff);border:1px solid var(--k-dbe4ef);border-radius:12px;padding:12px 14px;display:grid;gap:2px}
.sp-card small{font-size:11.5px;color:var(--k-667085);font-weight:700;text-transform:uppercase;letter-spacing:.03em}.sp-card b{font-size:21px}
.sp-tools{margin-bottom:12px;flex-wrap:wrap;justify-content:flex-start}
.sp-table{background:var(--k-ffffff);border:1px solid var(--k-dbe4ef);border-radius:12px;overflow-x:auto}
.sp-table table{width:100%;border-collapse:collapse;font-size:14px}
.sp-table th{text-align:left;font-size:11.5px;color:var(--k-667085);text-transform:uppercase;letter-spacing:.03em;padding:10px 12px;border-bottom:1px solid var(--k-e3ebf5);white-space:nowrap}
.sp-table td{padding:10px 12px;border-bottom:1px solid var(--k-f0f3f7);vertical-align:middle}
.sp-table tr:last-child td{border-bottom:0}
.sp-chip{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:800;white-space:nowrap}
.sp-ov{position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:flex-start;justify-content:center;padding:30px 14px;overflow-y:auto;z-index:50}
.sp-modal{background:var(--k-ffffff);border-radius:16px;padding:20px 22px;width:100%;box-shadow:0 20px 50px -20px rgba(0,0,0,.4)}
.sp-x{border:0;background:var(--k-f3f4f6);width:32px;height:32px;border-radius:8px;font-size:20px;cursor:pointer}
.sp-check{display:flex;gap:8px;align-items:center;font-size:13.5px;margin-top:10px;cursor:pointer}
.sp-link{font-family:Consolas,monospace;background:var(--k-f2f4f7);border:1px solid var(--k-e3ebf5);border-radius:9px;padding:10px 12px;font-size:14px;word-break:break-all}
.sp-warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:12px;padding:12px 14px;margin-bottom:14px;font-size:13.5px;line-height:1.5}
.sp-cred{width:100%;border-collapse:collapse;font-size:13.5px;margin-top:8px}
.sp-cred td{padding:8px 10px;border-bottom:1px solid #e6dfd3}
.sp-cred td:first-child{color:#64748b;font-weight:700;width:130px}
.sp-cred code{font-size:13.5px;background:#f3efe7;border:1px solid #e6dfd3;border-radius:6px;padding:2px 7px}
.sp-copy{margin-left:6px;border:0;background:none;color:#2563eb;cursor:pointer;font-size:14px}
.sp-danger{margin-top:16px;border:1px solid var(--k-fecaca);background:var(--k-fef2f2);border-radius:12px;padding:12px 14px}
.sp code{font-size:12px}
`;
