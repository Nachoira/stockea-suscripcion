"use client";
// ═══════════════════════════════════════════════════════════════════
// LAYOUT DEL PANEL
// • Inicio (/admin): solo los botones de las secciones, nada más.
// • Menú lateral fijo (en el celular se abre con ☰): marca · secciones · usuario, Ayuda y Salir.
// • Tema azul y blanco: los colores salen de src/app/tema.css (variables --k-…).
// • Caja, Contabilidad, Tienda web, Compras y Usuarios piden usuario y contraseña
//   de un ADMINISTRADOR para entrar (aunque la compu ya tenga sesión). Al salir de
//   esas secciones se vuelve a bloquear solo. Lo controla también el servidor.
// ═══════════════════════════════════════════════════════════════════
import { ControlBrillo } from "@/components/Brillo";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { visibleSections, sectionOf } from "@/lib/sections";
import { AdminUserContext, SectionIcon, AdminUnlock, type AdminUser, type AdminAccess } from "@/components/admin/session";
import PasswordInput from "@/components/PasswordInput";
import { ConfigContext } from "@/components/admin/useConfig";
import { CONFIG_DEFAULTS, type Config } from "@/lib/config";
import { MARCA_A, MARCA_B, MARCA_SIGLA } from "@/lib/marca";
import Instalacion from "@/components/admin/Instalacion";
import { useNavidad, Nieve, Guirnalda, esTemporada } from "@/components/Navidad";
import { useLicencia, AvisoLicencia, SistemaSuspendido } from "@/components/admin/Licencia";

type Badges = { sinFoto: number; lowStock: number; cajaAbierta: boolean; toReorder?: number };

// Pestañas internas de algunas secciones
const SUBNAV: Record<string, { href: string; label: string; badge?: (b: Badges) => number | null }[]> = {
  "/admin/proveedores": [
    { href: "/admin/proveedores", label: "Proveedores" },
    { href: "/admin/reposicion", label: "Pedidos a proveedores", badge: (b) => b.toReorder || null },
  ],
  "/admin/articulos": [
    { href: "/admin/articulos", label: "Artículos" },
    { href: "/admin/sin-foto", label: "Sin foto", badge: (b) => b.sinFoto || null },
  ],
};

const BASE_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  /* globals.css pone overflow-x:hidden en html/body y eso rompe la barra fija; clip corta igual sin romperla */
  html,body{overflow-x:clip !important;background:#f3efe7}
  :root{--side:240px;--bg:#f3efe7;--panel:#fbf8f2;--line:#e6dfd3;--txt:#0f172a;--mut:#64748b;--lime:#2563eb;--lime-2:#1d4ed8}
  ::-webkit-scrollbar{width:8px;height:8px}::-webkit-scrollbar-track{background:transparent}
  ::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:8px;border:2px solid #f3efe7}::-webkit-scrollbar-thumb:hover{background:#94a3b8}
  ::selection{background:rgba(37,99,235,.3)}
  .adm{min-height:100vh;background:var(--bg);color:var(--txt);font-family:'DM Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}
  .adm a{color:inherit}
  .adm input,.adm select,.adm textarea{color-scheme:light}
  .adm input:not([style*="color"]),.adm select:not([style*="color"]),.adm textarea:not([style*="color"]){color:inherit}
  .adm h1,.adm h2{font-family:'Space Grotesk','DM Sans',system-ui,sans-serif;letter-spacing:-.01em}
  .adm-side{box-shadow:1px 0 0 rgba(15,23,42,.02)}
  .adm-wrap{max-width:1400px;margin:0 auto;padding:0 16px}

  /* ── Menú lateral ── */
  .adm-side{position:fixed;inset:0 auto 0 0;width:var(--side);background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column;z-index:80}
  .adm-brand{display:flex;align-items:center;gap:11px;text-decoration:none;color:inherit;padding:18px 18px 16px;min-width:0}
  .adm-logo{width:36px;height:36px;border-radius:11px;background:var(--lime);color:#fff;display:flex;align-items:center;justify-content:center;font:700 18px 'Space Grotesk',sans-serif;flex-shrink:0;box-shadow:0 6px 16px -6px rgba(37,99,235,.55)}
  .adm-brand-txt{min-width:0}
  .adm-brand-name{font:700 17px 'Space Grotesk',sans-serif;line-height:1.1;color:#0f172a}
  .adm-brand-name span{color:var(--lime)}
  .adm-sub{font-size:12px;color:var(--mut);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}
  .adm-menu{flex:1;overflow-y:auto;padding:6px 10px 10px;display:flex;flex-direction:column;gap:2px}
  .adm-menu-t{font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#94a3b8;padding:12px 10px 6px}
  .adm-tab{display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:10px;color:#475569;font-size:14px;font-weight:500;text-decoration:none;position:relative;transition:background .12s,color .12s}
  .adm-tab .ico{color:#94a3b8;display:flex;transition:color .12s}
  .adm-tab:hover{background:#f3efe7;color:#0f172a}
  .adm-tab:hover .ico{color:#475569}
  .adm-tab.active{background:#eff6ff;color:#1d4ed8;font-weight:700}
  .adm-tab.active .ico{color:var(--lime)}
  .adm-tab.active::before{content:"";position:absolute;left:-10px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:var(--lime)}
  .adm-tab .lbl{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .adm-tab.soon{color:#94a3b8}
  .adm-lock{display:flex;color:#cbd5e1}
  .adm-badge{border-radius:20px;padding:1px 7px;font-size:10.5px;font-weight:800;line-height:16px;background:#f59e0b;color:#1f2937}
  .adm-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--lime);box-shadow:0 0 0 3px rgba(37,99,235,.18)}

  .adm-foot{border-top:1px solid var(--line);padding:12px;display:grid;gap:8px}
  .adm-mode{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 11px;border-radius:10px;background:rgba(37,99,235,.08);border:1px solid rgba(37,99,235,.28);color:var(--lime-2);font-size:12px;font-weight:700}
  .adm-mode .txt{flex:1}
  .adm-mode button{border:none;background:var(--lime);color:#fff;border-radius:7px;padding:4px 10px;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit}
  .adm-me{display:flex;align-items:center;gap:10px;padding:6px 4px}
  .adm-av{width:34px;height:34px;border-radius:50%;background:#eff6ff;border:1px solid #dbeafe;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:var(--lime-2);flex-shrink:0}
  .adm-who{display:flex;flex-direction:column;min-width:0;line-height:1.2}
  .adm-who b{font-size:13.5px;font-weight:700;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .adm-role{font-size:11.5px;font-weight:600;color:var(--mut)}
  .adm-acts{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .adm-help,.adm-out{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 10px;border-radius:9px;border:1px solid var(--line);background:#fbf8f2;color:#334155;font-size:13px;font-weight:600;text-decoration:none;cursor:pointer;font-family:inherit}
  .adm-help:hover,.adm-help.on,.adm-out:hover{background:#f3efe7;color:#0f172a;border-color:#cbd5e1}

  .adm-xmas{border:0;background:none;color:#94a3b8;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;padding:2px;text-align:center}
  .adm-xmas:hover{color:#0f172a}
  .adm.compact .adm-xmas .txt{display:none}
  .adm-extra{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .adm-brillo{border:1px solid var(--line);background:var(--panel);color:#475569;border-radius:9px;padding:5px 10px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit}
  .adm-brillo:hover{background:var(--bg);color:#0f172a}
  .adm.compact .adm-brillo .txt{display:none}
  .adm.compact .adm-extra{flex-direction:column}

  /* ── Contenido ── */
  .adm-body{margin-left:var(--side);min-width:0;position:relative}  /* sin z-index: así las ventanas (modales) quedan arriba del menú */
  .adm-top{position:sticky;top:0;z-index:60}
  .adm-mbar{display:none}
  .adm-subnav{background:rgba(243,239,231,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
  .adm-subnav .adm-wrap{display:flex;gap:6px;padding-top:9px;padding-bottom:9px;overflow-x:auto}
  .adm-sub-tab{padding:7px 13px;border-radius:9px;font-size:13px;font-weight:600;color:var(--mut);text-decoration:none;white-space:nowrap;display:flex;align-items:center;gap:6px;border:1px solid transparent}
  .adm-sub-tab:hover{background:#e9e3d8;color:#0f172a}
  .adm-sub-tab.active{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
  .adm-main{padding-top:22px;padding-bottom:60px}
  .adm-main .admin-inner,.adm-main .caja{max-width:none}
  .adm-scrim{display:none}
  @media(min-width:768px){ .adm-wrap{padding:0 28px} .adm-main{padding-top:28px} }

  /* ── Menú angosto (solo íconos) en Ventas con pantallas medianas: más lugar para la venta ── */
  @media(min-width:900px) and (max-width:1499px){
    .adm.compact{--side:74px}
    .adm.compact .adm-brand{justify-content:center;padding:16px 0 14px}
    .adm.compact .adm-brand-txt,.adm.compact .adm-tab .lbl,.adm.compact .adm-menu-t,.adm.compact .adm-who,
    .adm.compact .adm-mode .txt,.adm.compact .adm-help .txt,.adm.compact .adm-lock{display:none}
    .adm.compact .adm-tab{justify-content:center;padding:11px 0}
    .adm.compact .adm-tab .adm-dot,.adm.compact .adm-tab .adm-badge{position:absolute;top:6px;right:10px}
    .adm.compact .adm-menu-t{display:block;height:8px;padding:0;font-size:0}
    .adm.compact .adm-me{justify-content:center}
    .adm.compact .adm-acts{grid-template-columns:1fr}
    .adm.compact .adm-mode{padding:6px;justify-content:center}
    .adm.compact .adm-mode svg{display:none}
    .adm.compact .adm-foot{padding:10px 8px}
  }

  /* ── Celular / pantallas angostas: menú que se abre desde la izquierda ── */
  @media(max-width:899px){
    .adm-side{transform:translateX(-102%);transition:transform .22s ease;width:min(84vw,290px);box-shadow:none}
    .adm.menu-on .adm-side{box-shadow:20px 0 50px rgba(15,23,42,.18)}
    .adm.menu-on .adm-side{transform:none}
    .adm.menu-on .adm-scrim{display:block;position:fixed;inset:0;background:rgba(15,23,42,.4);z-index:70}
    .adm-body{margin-left:0}
    .adm-mbar{display:flex;align-items:center;gap:10px;height:56px;padding:0 12px;background:rgba(251,248,242,.95);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
    .adm-burger{width:40px;height:40px;border-radius:10px;border:1px solid var(--line);background:#fbf8f2;color:#0f172a;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .adm-mbar .adm-logo{width:30px;height:30px;font-size:15px;border-radius:9px}
    .adm-mbar .ttl{font:700 16px 'Space Grotesk',sans-serif;color:#0f172a;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .adm-mbar .ttl small{display:block;font:500 11.5px 'DM Sans',sans-serif;color:var(--mut)}
    .adm-main{padding-top:16px}
  }

  /* Listados con renglones alternados: ayuda a no confundirse de renglón */
  .adm.zebra .ac-row:nth-child(even),
  .adm.zebra .tp-prow:nth-child(even),
  .adm.zebra .res-row:nth-child(even),
  .adm.zebra .pos-cart .cart-row:nth-child(odd):not(.cart-th),
  .adm.zebra .sl-item:nth-child(even) .sl-row,
  .adm.zebra .sp-rows .sp-row:nth-child(even),
  .adm.zebra .row:nth-child(even){background:#f7f2e9}
  .adm .res-row.on,.adm .tp-prow:hover,.adm .row:hover{background:rgba(37,99,235,.07)}
  .adm .pos-cart .cart-row.flash{background:rgba(37,99,235,.16)}
`;

function Login({ onLogin, comercio }: { onLogin: (u: AdminUser) => void; comercio?: string }) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const login = async () => {
    if (!user || !pass) return;
    setLoading(true); setErr("");
    const res = await fetch("/api/auth/login", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: user, password: pass }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.user) onLogin(d.user);
    else {
      // 401 = datos mal · 429 = demasiados intentos · otro = problema del servidor (se muestra tal cual)
      setErr(res.status === 401 ? "Usuario o contraseña incorrectos" : d.error || `No se pudo ingresar (error ${res.status})`);
      setLoading(false);
    }
  };

  const field = { width: "100%", padding: "12px 14px", background: "var(--k-ffffff)", border: "1px solid var(--k-e5e7eb)", borderRadius: 9, color: "var(--k-1a1a1a)", fontSize: 14, fontFamily: "inherit", outline: "none" };

  return (
    <div style={{ minHeight: "100vh", background: "var(--k-f2f4f7)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans',system-ui,sans-serif", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ width: 54, height: 54, background: "rgba(37,99,235,.1)", border: "1px solid rgba(37,99,235,.3)", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px", fontSize: 22, fontWeight: 800, color: "var(--k-00b4d8)" }}>{MARCA_SIGLA}</div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: "var(--k-1a1a1a)" }}><span style={{ color: "var(--k-00b4d8)" }}>{MARCA_A}</span>{MARCA_B}</h1>
          <p style={{ color: "var(--k-666666)", fontSize: 13, marginTop: 4 }}>{comercio ? <><b>{comercio}</b> · Ingresá con tu usuario.</> : "Sistema de gestión. Ingresá con tu usuario."}</p>
        </div>
        <div style={{ background: "var(--k-ffffff)", border: "1px solid var(--k-e5e7eb)", borderRadius: 16, padding: 26, boxShadow: "0 2px 10px rgba(0,0,0,.04)" }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: "var(--k-444444)", display: "block", marginBottom: 5, fontWeight: 600 }}>USUARIO</label>
            <input type="text" value={user} onChange={(e) => setUser(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} autoFocus autoCapitalize="none" autoComplete="username" style={field} />
          </div>
          <div style={{ marginBottom: err ? 10 : 16 }}>
            <label style={{ fontSize: 11, color: "var(--k-444444)", display: "block", marginBottom: 5, fontWeight: 600 }}>CONTRASEÑA</label>
            <PasswordInput value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} autoComplete="current-password" style={field} />
          </div>
          {err && <p style={{ color: "var(--k-ef4444)", fontSize: 12, marginBottom: 12 }}>{err}</p>}
          <button onClick={login} disabled={loading || !user || !pass}
            style={{ width: "100%", padding: 12, background: "var(--k-00b4d8)", border: "none", borderRadius: 9, color: "var(--k-ffffff)", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", opacity: loading || !user || !pass ? 0.6 : 1 }}>
            {loading ? "Verificando..." : "Ingresar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SinComercio() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--k-f2f4f7)", color: "var(--k-1a1a1a)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'DM Sans',system-ui,sans-serif" }}>
      <div style={{ maxWidth: 400, background: "var(--k-ffffff)", border: "1px solid var(--k-e5e7eb)", borderRadius: 16, padding: 26, textAlign: "center" }}>
        <h1 style={{ fontSize: 20, fontWeight: 800 }}>Entrá con el link de tu comercio</h1>
        <p style={{ fontSize: 14, color: "var(--k-475467)", marginTop: 8, lineHeight: 1.5 }}>
          Abrí el link que te pasaron (por ejemplo <b>…/kiosco-pepe</b>). Se hace una sola vez en cada compu o celular.
        </p>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined); // undefined = cargando
  const [admin, setAdmin] = useState<AdminAccess | null>(null);
  const [badges, setBadges] = useState<Badges>({ sinFoto: 0, lowStock: 0, cajaAbierta: false });
  const [menu, setMenu] = useState(false);   // menú lateral abierto (celular)
  const [navidad, toggleNavidad] = useNavidad();   // nieve y lucecitas (diciembre y hasta Reyes)
  useEffect(() => { setMenu(false); }, [pathname]);
  // Licencia (suscripción / mantenimiento): aviso de vencimiento o pantalla de suspendido
  const lic = useLicencia();
  // Primera vez: sin dueño cargado en la base → pantalla de Instalación
  const [instalar, setInstalar] = useState(false);
  // Modo suscripción: ¿esta compu ya entró con el link de un comercio?
  const [com, setCom] = useState<{ multi: boolean; comercio?: { slug: string; nombre: string } | null } | null>(null);
  useEffect(() => { fetch("/api/comercio", { cache: "no-store" }).then((r) => r.json()).then(setCom).catch(() => setCom({ multi: false })); }, []);
  useEffect(() => {
    fetch("/api/instalacion", { cache: "no-store" }).then((r) => r.json()).then((d) => setInstalar(d?.pendiente === true)).catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/auth/check", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setUser(d.ok && d.user ? d.user : null); setAdmin(d.admin || null); })
      .catch(() => setUser(null));
  }, []);

  // Configuración del negocio (sección Configuración): la usan Ventas, Stock y la apariencia
  const [config, setConfig] = useState<Config>(CONFIG_DEFAULTS);
  const [configLoaded, setConfigLoaded] = useState(false);
  const reloadConfig = useCallback(async () => {
    try {
      const r = await fetch("/api/config", { credentials: "include", cache: "no-store" });
      if (r.ok) { setConfig({ ...CONFIG_DEFAULTS, ...(await r.json()) }); setConfigLoaded(true); }
    } catch {}
  }, []);
  useEffect(() => { if (user) reloadConfig(); }, [user, reloadConfig]);

  // Contadores: al cambiar de sección se piden como mucho una vez cada 30 s;
  // cuando algo cambia (pedido confirmado, foto subida…) se piden al instante.
  const lastBadges = useRef(0);
  const loadBadges = useCallback((force = true) => {
    if (!force && Date.now() - lastBadges.current < 30_000) return;
    lastBadges.current = Date.now();
    fetch("/api/admin/badges", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setBadges(d))
      .catch(() => {});
  }, []);
  useEffect(() => { if (user) loadBadges(false); }, [user, pathname, loadBadges]);
  useEffect(() => {
    const now = () => loadBadges(true);
    window.addEventListener("admin:refresh-badges", now);
    return () => window.removeEventListener("admin:refresh-badges", now);
  }, [loadBadges]);


  // Alto del bloque fijo → variable CSS --adm-top-h (la usan Ventas y Caja)
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const set = () => {
      document.documentElement.style.setProperty("--adm-top-h", `${el.offsetHeight}px`);
      document.documentElement.style.setProperty("--adm-top-raw", `${el.offsetHeight}`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [user, pathname]);

  // Bloquear el acceso de administrador
  const lock = useCallback(() => {
    setAdmin(null);
    fetch("/api/auth/admin", { method: "DELETE", credentials: "include" }).catch(() => {});
  }, []);

  // El acceso queda abierto al pasar de una sección a otra: se cierra solo con "Bloquear" o "Salir"
  // Vencimiento (el mismo que la sesión)
  useEffect(() => {
    if (!admin) return;
    const t = setInterval(() => { if (Date.now() >= admin.expiresAt) setAdmin(null); }, 15000);
    return () => clearInterval(t);
  }, [admin]);

  const logout = async () => {
    await fetch("/api/auth/login", { method: "DELETE", credentials: "include" });
    setUser(null); setAdmin(null);
    window.history.replaceState(null, "", "/admin");
  };

  const style = <style dangerouslySetInnerHTML={{ __html: BASE_CSS }} />;

  // Suscripción suspendida: no se muestra ni el ingreso ni el panel
  if (lic?.bloqueado) return <SistemaSuspendido lic={lic} onSalir={user ? logout : undefined} />;

  if (user === undefined)
    return <div style={{ minHeight: "100vh", background: "var(--k-f2f4f7)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--k-444444)", fontFamily: "sans-serif" }}>Cargando...</div>;
  if (com?.multi && !com.comercio) return <>{style}<SinComercio /></>;
  if (!user && instalar) return <>{style}<Instalacion onListo={() => setInstalar(false)} /></>;
  if (!user) return <>{style}<Login comercio={com?.comercio?.nombre} onLogin={(u) => { setUser(u); setAdmin(null); }} /></>;

  const isHome = pathname === "/admin";
  const negocio = configLoaded && config.business_name && config.business_name !== "Mi Negocio" ? config.business_name : "Sistema de gestión";
  const sections = visibleSections(user.role);
  const current = sectionOf(pathname);
  // Secciones que piden la clave de administrador (Sin foto es parte de modificar artículos)
  const needsAdmin = !!current?.adminOnly || !!pathname?.startsWith("/admin/sin-foto");
  const needsOwner = !!current?.owner;  // Caja, Contabilidad y Usuarios: solo el dueño
  const blocked = needsOwner ? !admin?.owner : needsAdmin && !admin;
  // Pestañas internas: las de Proveedores las ve cualquiera; las de Tienda web y Artículos, con acceso de administrador
  const sub = current ? (current.href === "/admin/proveedores" || admin ? SUBNAV[current.href] : undefined) : undefined;

  return (
    <AdminUserContext.Provider value={{ user, admin, setAdmin, lock }}>
    <ConfigContext.Provider value={{ config, loaded: configLoaded, reload: reloadConfig, setConfig }}>
      <div className={`adm${config.ui_zebra ? " zebra" : ""}${menu ? " menu-on" : ""}${pathname?.startsWith("/admin/ventas") ? " compact" : ""}`}>
        {style}

        {navidad && <Nieve />}
        {/* ── Menú lateral (en el celular se abre con el botón ☰) ── */}
        <aside className="adm-side" aria-label="Secciones">
          {navidad && <Guirnalda />}
          <Link href="/admin" className="adm-brand" title="Inicio">
            <div className="adm-logo">{MARCA_SIGLA}</div>
            <div className="adm-brand-txt">
              <p className="adm-brand-name"><span>{MARCA_A}</span>{MARCA_B}</p>
              <p className="adm-sub">{negocio}</p>
            </div>
          </Link>
          <nav className="adm-menu">
            <Link href="/admin" title="Inicio" className={`adm-tab ${isHome ? "active" : ""}`}><span className="ico"><SectionIcon name="home" size={18} /></span><span className="lbl">Inicio</span></Link>
            <p className="adm-menu-t">Secciones</p>
            {sections.filter((s) => !s.noTab).map((s) => {
              const active = current?.href === s.href;
              return (
                <Link key={s.href} href={s.href} title={s.label} className={`adm-tab ${active ? "active" : ""} ${s.soon ? "soon" : ""}`}>
                  <span className="ico"><SectionIcon name={s.icon} size={18} /></span>
                  <span className="lbl">{s.label}</span>
                  {s.href === "/admin/caja" && badges.cajaAbierta && <span className="adm-dot" title="Caja abierta" />}
                  {s.href === "/admin/proveedores" && (badges.toReorder ?? 0) > 0 && <span className="adm-badge" title="Proveedores con pedido para enviar">{badges.toReorder}</span>}
                  {s.adminOnly && !(s.owner ? admin?.owner : admin) && (
                    <span className="adm-lock" title="Pide clave de administrador"><SectionIcon name="lock" size={13} /></span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="adm-foot">
            {admin && (
              <div className="adm-mode" title={`Acceso de administrador: ${admin.name}`}>
                <SectionIcon name="lock" size={13} />
                <span className="txt">{admin.owner ? "Modo dueño" : "Modo administrador"}</span>
                <button onClick={lock}>Bloquear</button>
              </div>
            )}
            <div className="adm-me">
              <div className="adm-av">{(user.name || "?").trim().slice(0, 1).toUpperCase()}</div>
              <div className="adm-who">
                <b>{user.name}</b>
                <span className={`adm-role ${user.role}`}>{user.role === "admin" ? "Administrador" : "Vendedor"}</span>
              </div>
            </div>
            <div className="adm-acts">
              <Link href="/admin/ayuda" className={`adm-help${pathname?.startsWith("/admin/ayuda") ? " on" : ""}`} title="Ayuda y guía de uso">
                <SectionIcon name="help" size={15} /><span className="txt">Ayuda</span>
              </Link>
              <button onClick={logout} className="adm-out">Salir</button>
            </div>
            <div className="adm-extra">
            <ControlBrillo />
            {esTemporada() && (
              <button onClick={toggleNavidad} className="adm-xmas" title={navidad ? "Apagar la nieve" : "Prender la nieve"}>
                ❄ <span className="txt">{navidad ? "Nieve: apagar" : "Prender nieve"}</span>
              </button>
            )}
            </div>
          </div>
        </aside>
        <div className="adm-scrim" onClick={() => setMenu(false)} />

        <div className="adm-body">
        <div className="adm-top" ref={topRef}>
          <div className="adm-mbar">
            <button className="adm-burger" onClick={() => setMenu(true)} aria-label="Abrir menú">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
            </button>
            <div className="adm-logo">{MARCA_SIGLA}</div>
            <p className="ttl">{current?.label || "Inicio"}<small>{negocio}</small></p>
            {admin && <button className="adm-burger" onClick={lock} title="Bloquear acceso de administrador"><SectionIcon name="lock" size={16} /></button>}
          </div>

          {lic && user.role === "admin" && <AvisoLicencia lic={lic} />}

          {sub && !blocked && (
            <div className="adm-subnav">
              <div className="adm-wrap">
                {sub.map((t) => {
                  const v = t.badge?.(badges);
                  return (
                    <Link key={t.href} href={t.href} className={`adm-sub-tab ${pathname?.startsWith(t.href) ? "active" : ""}`}>
                      {t.label}{v ? <span className="adm-badge" style={{ background: "#e2e8f0", color: "#334155" }}>{v}</span> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Tamaño de letra (Configuración → Apariencia): agranda el contenido, no el menú lateral.
            Lo que queda fijo arriba dentro del contenido se corrige para que no quede un hueco. */}
        <main className="adm-wrap adm-main" style={config.ui_font !== 100
          ? { zoom: config.ui_font / 100, ["--adm-top-h" as any]: `calc(var(--adm-top-raw) * 1px / ${config.ui_font / 100})` }
          : undefined}>
          {blocked
            ? <AdminUnlock key={pathname} ownerOnly={needsOwner} section={pathname?.startsWith("/admin/sin-foto") ? "Artículos sin foto" : current!.label} />
            : children}
        </main>
        </div>
      </div>
    </ConfigContext.Provider>
    </AdminUserContext.Provider>
  );
}
