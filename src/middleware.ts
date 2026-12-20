// ═══════════════════════════════════════════════════════════════════
// MIDDLEWARE (corre antes de cada llamada a /api)
// 1) LICENCIA: si la suscripción está suspendida (src/lib/licencia.ts), corta
//    toda la API menos el ingreso y el estado de la licencia. El estado se
//    consulta como mucho cada 3 minutos; si no se puede leer, NO se bloquea.
// 2) SEGURIDAD:
// Protección CSRF: cualquier POST/PUT/PATCH/DELETE que venga desde
// OTRO sitio web se rechaza. Los navegadores siempre mandan el header
// "Origin" en esas requests, así que una página maliciosa no puede
// usar la sesión del admin para borrar productos, anular ventas, etc.
// ═══════════════════════════════════════════════════════════════════
import { NextRequest, NextResponse } from "next/server";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Solo en desarrollo: túneles para probar desde el celular (VS Code, Cloudflare, ngrok).
// En producción (Vercel) NO se aceptan.
const DEV_TUNNELS = /\.(devtunnels\.ms|trycloudflare\.com|ngrok-free\.app|ngrok\.io|ngrok\.app)$/i;

// Dominios extra permitidos, separados por coma (ej. "minegocio.com.ar,www.minegocio.com.ar")
const EXTRA = (process.env.ALLOWED_ORIGINS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

// ─── Licencia ────────────────────────────────────────────────────────
const LIBRES = /^\/api\/(licencia|auth|instalacion|super|comercio)(\/|$)/;   // siempre andan (si no, no se ve la pantalla de suspendido)
const TTL = 3 * 60_000;
// Con varios comercios, cada uno tiene su estado (la clave es la cookie del link)
const lics = new Map<string, { t: number; bloqueado: boolean }>();

async function suspendido(req: NextRequest, comercio: string): Promise<boolean> {
  let lic = lics.get(comercio) || null;
  if (lic && Date.now() - lic.t < TTL) return lic.bloqueado;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(new URL("/api/licencia/estado", req.url), {
      cache: "no-store", signal: ctrl.signal,
      headers: comercio ? { cookie: `stk_c=${comercio}` } : {},
    });
    if (!r.ok) throw new Error(`estado ${r.status}`);
    const d = await r.json();
    lic = { t: Date.now(), bloqueado: d?.bloqueado === true };
  } catch {
    // Falla al leer → se deja como estaba (o sin bloquear) y se reintenta en 30 s
    lic = { t: Date.now() - TTL + 30_000, bloqueado: lic?.bloqueado ?? false };
  } finally {
    clearTimeout(timer);
  }
  lics.set(comercio, lic);
  return lic.bloqueado;
}

export async function middleware(req: NextRequest) {
  const comercio = (req.cookies.get("stk_c")?.value || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (!LIBRES.test(req.nextUrl.pathname) && await suspendido(req, comercio))
    return NextResponse.json({ error: "Sistema suspendido por falta de pago", code: "LICENCIA_SUSPENDIDA" }, { status: 402 });

  if (!SAFE_METHODS.has(req.method)) {
    const origin = req.headers.get("origin");
    if (origin) {
      let originHost = "";
      try { originHost = new URL(origin).host.toLowerCase(); } catch {}
      // Un túnel o proxy puede cambiar el "host", así que se aceptan los dos encabezados
      const hosts = [req.headers.get("x-forwarded-host"), req.headers.get("host")]
        .filter(Boolean).map((h) => h!.split(",")[0].trim().toLowerCase());
      const ok =
        !!originHost && (
          hosts.includes(originHost) ||
          EXTRA.includes(originHost) ||
          (process.env.NODE_ENV !== "production" && DEV_TUNNELS.test(originHost.split(":")[0]))
        );
      if (!ok) return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    }
  }

  // Comercio por encabezado: SOLO lo pone el middleware, y solo para el ticket público
  // (/api/ticket/123?k=…&c=kiosco-pepe), que lo abre gente sin la cookie del link.
  const h = new Headers(req.headers);
  h.delete("x-stk-c");
  const c = req.nextUrl.searchParams.get("c");
  if (req.nextUrl.pathname.startsWith("/api/ticket/") && c && /^[a-z0-9-]{3,40}$/.test(c)) h.set("x-stk-c", c);
  return NextResponse.next({ request: { headers: h } });
}

export const config = { matcher: ["/api/:path*"] };
