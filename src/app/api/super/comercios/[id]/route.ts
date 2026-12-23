// PANEL /super — un comercio
// GET    → { comercio, pagos }
// PATCH  { accion: "pago", meses, monto, medio?, notas? }       → registra un pago y corre el vencimiento
//        { accion: "suspender" | "reactivar" }                   → corte manual / sacar el corte
//        { accion: "baja" | "alta" }                             → dar de baja (no entra nadie; los datos quedan) / volver
//        { accion: "editar", nombre?, monto_mensual?, dias_gracia?, dias_aviso?, contacto?, notas?, pagado_hasta? }
//        { accion: "clave_dueno", usuario?, clave }              → nueva clave del dueño (queda guardada, cifrada)
//        { accion: "clave_admin", usuario?, clave }              → nueva clave del administrador (ídem)
//        { accion: "prueba", valor: true | false }               → marcar / desmarcar como comercio de prueba
// DELETE { confirmar: "<link del comercio>" }                    → BORRA el comercio y su base de Neon (no se puede deshacer)
import { NextRequest, NextResponse } from "next/server";
import { poolCentral, cerrarPool } from "@/lib/db";
import { requireSuper } from "@/lib/super";
import { hashPassword } from "@/lib/auth";
import { conComercio } from "@/lib/altaComercio";
import { borrarProyectoNeon } from "@/lib/neon";
import { cifrar, descifrar, type Credenciales } from "@/lib/cifrado";

const FALTA_ACTUALIZAR = "Falta actualizar la base central: corré sql/central/ACTUALIZAR_01_credenciales_y_prueba.sql en stockea-central";
async function guardarCredencial(c: any, quien: "dueno" | "admin", usuario: string, clave: string) {
  if (!("credenciales" in c)) throw new Error(FALTA_ACTUALIZAR);
  const cred: Credenciales = descifrar<Credenciales>(c.credenciales) || {};
  cred[quien] = { usuario, clave, at: new Date().toISOString() };
  await poolCentral.query(`UPDATE comercios SET credenciales = $2, updated_at = NOW() WHERE id = $1`, [c.id, cifrar(cred)]);
}
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };
const idDe = (v: string) => (/^\d{1,9}$/.test(v) ? Number(v) : 0);
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

async function comercio(id: number) {
  const { rows } = await poolCentral.query(
    `SELECT c.*, c.pagado_hasta::text AS pagado_hasta, c.fecha_alta::text AS fecha_alta FROM comercios c WHERE c.id = $1`, [id]);
  return rows[0] || null;
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const no = await requireSuper(req); if (no) return no;
  const id = idDe(params.id);
  const c = id ? await comercio(id) : null;
  if (!c) return err("El comercio no existe", 404);
  const { rows: pagos } = await poolCentral.query(
    `SELECT id, fecha::text, concepto, meses, monto, medio, periodo_desde::text, periodo_hasta::text, notas
     FROM comercio_pagos WHERE comercio_id = $1 ORDER BY fecha DESC, id DESC LIMIT 100`, [id]);
  const { database_url, credenciales, ...resto } = c;
  return NextResponse.json({
    comercio: { ...resto,
      base: String(database_url).replace(/\/\/[^@]*@/, "//•••@").replace(/\?.*$/, "") },
    pagos: pagos.map((p: any) => ({ ...p, monto: Number(p.monto) })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const no = await requireSuper(req); if (no) return no;
  try {
    const id = idDe(params.id);
    const c = id ? await comercio(id) : null;
    if (!c) return err("El comercio no existe", 404);
    const b = await req.json().catch(() => ({}));
    const set = (sql: string, vals: unknown[] = []) => poolCentral.query(`UPDATE comercios SET ${sql}, updated_at = NOW() WHERE id = $1`, [id, ...vals]);

    switch (b.accion) {
      case "pago": {
        const meses = Math.trunc(Number(b.meses)), monto = Number(b.monto);
        if (!(meses >= 1 && meses <= 24)) return err("Meses: de 1 a 24");
        if (!(monto >= 0 && monto <= 100_000_000)) return err("Monto inválido");
        const { rows: [r] } = await poolCentral.query(`SELECT pago_id, cubre_desde::text, cubre_hasta::text FROM registrar_pago_comercio($1, $2, $3, $4, $5)`,
          [id, meses, monto, String(b.medio || "").slice(0, 30) || null, String(b.notas || "").slice(0, 200) || null]);
        return NextResponse.json({ ok: true, cubre_hasta: r.cubre_hasta });
      }
      case "suspender": await set(`suspendido = TRUE`); break;
      case "reactivar": await set(`suspendido = FALSE`); break;
      case "baja": await set(`estado = 'baja'`); cerrarPool(c.slug); break;
      case "alta": await set(`estado = 'activo'`); break;
      case "editar": {
        const cols: string[] = []; const vals: unknown[] = [];
        const add = (col: string, v: unknown) => { vals.push(v); cols.push(`${col} = $${vals.length + 1}`); };
        if (b.nombre !== undefined) { const n = String(b.nombre).trim().slice(0, 80); if (n.length < 2) return err("Nombre inválido"); add("nombre", n); }
        if (b.monto_mensual !== undefined) { const m = Number(b.monto_mensual); if (!(m >= 0)) return err("Cuota inválida"); add("monto_mensual", m); }
        if (b.dias_gracia !== undefined) { const v = Math.trunc(Number(b.dias_gracia)); if (!(v >= 0 && v <= 60)) return err("Días de gracia: 0 a 60"); add("dias_gracia", v); }
        if (b.dias_aviso !== undefined) { const v = Math.trunc(Number(b.dias_aviso)); if (!(v >= 0 && v <= 60)) return err("Días de aviso: 0 a 60"); add("dias_aviso", v); }
        if (b.contacto !== undefined) add("contacto", String(b.contacto).trim().slice(0, 60) || null);
        if (b.notas !== undefined) add("notas", String(b.notas).trim().slice(0, 500) || null);
        if (b.pagado_hasta !== undefined) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.pagado_hasta))) return err("Fecha inválida"); add("pagado_hasta", b.pagado_hasta); }
        if (!cols.length) return err("No hay cambios");
        await set(cols.join(", "), vals);
        break;
      }
      case "prueba": {
        if (!("es_prueba" in c)) return err(FALTA_ACTUALIZAR);
        await set(`es_prueba = $2`, [b.valor === true]);
        break;
      }
      case "clave_dueno": {
        const clave = String(b.clave || "");
        if (clave.length < 8) return err("La contraseña tiene que tener al menos 8 caracteres");
        const usuario = b.usuario ? String(b.usuario).trim().toLowerCase() : "";
        if (usuario && !/^[a-z0-9._-]{3,40}$/.test(usuario)) return err("Usuario inválido");
        if (!("credenciales" in c)) return err(FALTA_ACTUALIZAR);
        const final = await conComercio(c.database_url, async (p) => {
          const up = (k: string, v: string) => p.query(
            `INSERT INTO ajustes_sistema (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, updated_at = NOW()`, [k, v]);
          await up("owner_password_hash", hashPassword(clave));
          if (usuario) await up("owner_username", usuario);
          await p.query(`DELETE FROM rate_limits`).catch(() => {});   // por si quedó bloqueado por intentos
          const { rows } = await p.query(`SELECT valor FROM ajustes_sistema WHERE clave = 'owner_username'`);
          return rows[0]?.valor || usuario;
        });
        await guardarCredencial(c, "dueno", final, clave);
        cerrarPool(c.slug);
        break;
      }
      case "clave_admin": {
        const clave = String(b.clave || "");
        if (clave.length < 8) return err("La contraseña tiene que tener al menos 8 caracteres");
        if (!("credenciales" in c)) return err(FALTA_ACTUALIZAR);
        const prev = descifrar<Credenciales>(c.credenciales)?.admin?.usuario;
        const usuario = String(b.usuario || prev || "").trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return err("Escribí el usuario del administrador");
        const n = await conComercio(c.database_url, async (p) => {
          const r = await p.query(`UPDATE app_users SET password_hash = $2, active = TRUE WHERE LOWER(username) = $1`, [usuario, hashPassword(clave)]);
          await p.query(`DELETE FROM rate_limits`).catch(() => {});
          return r.rowCount || 0;
        });
        if (!n) return err(`En ese comercio no existe el usuario «${usuario}»`);
        await guardarCredencial(c, "admin", usuario, clave);
        cerrarPool(c.slug);
        break;
      }
      default: return err("Acción inválida");
    }
    if (!["baja", "clave_dueno", "clave_admin"].includes(b.accion)) cerrarPool(c.slug);   // que tome los cambios ya
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[super]", e);
    return err(e?.message?.includes("comercio") ? e.message : "Error interno del servidor", 500);
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const no = await requireSuper(req); if (no) return no;
  try {
    const id = idDe(params.id);
    const c = id ? await comercio(id) : null;
    if (!c) return err("El comercio no existe", 404);
    const b = await req.json().catch(() => ({}));
    if (String(b.confirmar || "").trim().toLowerCase() !== c.slug) return err(`Para borrar escribí exactamente: ${c.slug}`);
    if (c.estado !== "baja") return err("Primero dalo de baja");
    if (c.neon_project_id) await borrarProyectoNeon(c.neon_project_id);
    await poolCentral.query(`DELETE FROM comercios WHERE id = $1`, [id]);
    cerrarPool(c.slug);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[super]", e);
    return err(e?.message || "Error interno del servidor", 500);
  }
}
