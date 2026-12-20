// INSTALACIÓN — primera vez que se entra al sistema (reemplaza las variables de usuario de Vercel)
// GET  → { pendiente }  (true = todavía no hay dueño cargado)
// POST { codigo, negocio, dueno: { usuario, nombre, clave }, admin: { usuario, nombre, clave } }
//      El código sale al correr sql/02_ajustes.sql en Neon: así nadie más puede adueñarse del sistema.
//      Máximo 5 intentos fallidos cada 15 minutos por IP.
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { ajuste, guardarAjustes, instalacionPendiente, olvidarAjustes } from "@/lib/ajustes";
import { hashPassword, safeEqual, clientIp } from "@/lib/auth";
import { hit, peek, reset, minutes } from "@/lib/ratelimit";
import { olvidarConfig } from "@/lib/configDb";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store" };
const USUARIO = /^[a-z0-9._-]{3,40}$/;

export async function GET() {
  olvidarAjustes();   // siempre lo último de la base
  try { return NextResponse.json({ pendiente: await instalacionPendiente() }, { headers: NO_CACHE }); }
  catch (e: any) {
    console.error("[instalacion]", e);
    return NextResponse.json({ pendiente: false, error: "No se pudo conectar con la base" }, { status: 500, headers: NO_CACHE });
  }
}

type Persona = { usuario: string; nombre: string; clave: string };
function persona(x: any, quien: string): Persona {
  const p = {
    usuario: String(x?.usuario || "").trim().toLowerCase(),
    nombre: String(x?.nombre || "").replace(/\s+/g, " ").trim().slice(0, 80),
    clave: String(x?.clave || ""),
  };
  if (!USUARIO.test(p.usuario)) throw new Error(`Usuario del ${quien}: entre 3 y 40 letras o números, sin espacios`);
  if (p.nombre.length < 2) throw new Error(`Ingresá el nombre del ${quien}`);
  if (p.clave.length < 8 || p.clave.length > 200) throw new Error(`La contraseña del ${quien} tiene que tener al menos 8 caracteres`);
  return p;
}

export async function POST(req: NextRequest) {
  const key = `instalacion:${clientIp(req)}`;
  try {
    const { count, resetIn } = await peek(key, 15 * 60);
    if (count >= 5) return NextResponse.json({ error: `Demasiados intentos. Probá de nuevo en ${minutes(resetIn)} min.` }, { status: 429 });
  } catch {}

  try {
    olvidarAjustes();
    if (!(await instalacionPendiente())) return NextResponse.json({ error: "El sistema ya está instalado" }, { status: 409 });

    const b = await req.json().catch(() => ({}));
    const guardado = (await ajuste("codigo_instalacion")).toUpperCase();
    const codigo = String(b.codigo || "").trim().toUpperCase();
    if (!guardado) return NextResponse.json({ error: "Falta correr sql/02_ajustes.sql en la base (ahí sale el código)" }, { status: 400 });
    if (!codigo || !safeEqual(codigo, guardado)) {
      try { await hit(key, 15 * 60); } catch {}
      await new Promise((r) => setTimeout(r, 600));
      return NextResponse.json({ error: "Código de instalación incorrecto" }, { status: 401 });
    }

    let dueno: Persona, admin: Persona;
    try { dueno = persona(b.dueno, "dueño"); admin = persona(b.admin, "administrador"); }
    catch (e: any) { return NextResponse.json({ error: e.message }, { status: 400 }); }
    if (dueno.usuario === admin.usuario)
      return NextResponse.json({ error: "El usuario del dueño tiene que ser distinto al del administrador" }, { status: 400 });
    const negocio = String(b.negocio || "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (negocio.length < 2) return NextResponse.json({ error: "Ingresá el nombre del negocio" }, { status: 400 });

    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const { rows } = await c.query(`SELECT 1 FROM app_users WHERE LOWER(username) = $1`, [dueno.usuario]);
      if (rows.length) throw Object.assign(new Error("El usuario del dueño ya lo tiene otra persona en Usuarios"), { status: 400 });
      await guardarAjustes({
        owner_username: dueno.usuario,
        owner_display_name: dueno.nombre,
        owner_password_hash: hashPassword(dueno.clave),
        codigo_instalacion: null,
      }, c as any);
      // Si el administrador ya existe (reinstalación por clave olvidada) se le pone la clave nueva
      const { rowCount } = await c.query(
        `UPDATE app_users SET display_name = $2, password_hash = $3, role = 'admin', active = TRUE WHERE LOWER(username) = $1`,
        [admin.usuario, admin.nombre, hashPassword(admin.clave)]);
      if (!rowCount) await c.query(`INSERT INTO app_users (username, display_name, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
        [admin.usuario, admin.nombre, hashPassword(admin.clave)]);
      await c.query(`INSERT INTO business_settings (key, value, updated_at) VALUES ('business_name', $1, NOW())
                     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`, [negocio]);
      await c.query("COMMIT");
    } catch (e: any) {
      await c.query("ROLLBACK").catch(() => {});
      olvidarAjustes();
      if (e?.status) return NextResponse.json({ error: e.message }, { status: e.status });
      throw e;
    } finally { c.release(); }

    olvidarAjustes();
    olvidarConfig();   // nombre del negocio nuevo
    try { await reset(key); } catch {}
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[instalacion]", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
