// PANEL /super — usuarios y contraseñas de un comercio
// GET → { dueno, admin }: cada uno { usuario, clave, at, vigente }
//   vigente = true   la contraseña guardada sigue siendo la que usa el comercio
//   vigente = false  el comercio la cambió después (desde su Configuración / Usuarios)
//   vigente = null   no se pudo comprobar (base del comercio sin conexión)
// Solo se guardan las que cargás vos (alta o "poner clave nueva"); las que el comercio cambia no se ven.
import { NextRequest, NextResponse } from "next/server";
import { poolCentral } from "@/lib/db";
import { requireSuper } from "@/lib/super";
import { checkPasswordHash } from "@/lib/auth";
import { conComercio } from "@/lib/altaComercio";
import { descifrar, type Credenciales } from "@/lib/cifrado";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const no = await requireSuper(req); if (no) return no;
  const id = /^\d{1,9}$/.test(params.id) ? Number(params.id) : 0;
  const { rows } = await poolCentral.query(`SELECT database_url, to_jsonb(c)->>'credenciales' AS cred FROM comercios c WHERE id = $1`, [id]);
  if (!rows[0]) return NextResponse.json({ error: "El comercio no existe" }, { status: 404 });
  const cred = descifrar<Credenciales>(rows[0].cred) || {};
  const out: Record<string, unknown> = {};
  try {
    await conComercio(rows[0].database_url, async (p) => {
      if (cred.dueno) {
        const { rows: a } = await p.query(`SELECT clave, valor FROM ajustes_sistema WHERE clave IN ('owner_username','owner_password_hash')`);
        const m = Object.fromEntries(a.map((r: any) => [r.clave, r.valor]));
        out.dueno = { ...cred.dueno, usuario: m.owner_username || cred.dueno.usuario,
          vigente: !!m.owner_password_hash && checkPasswordHash(cred.dueno.clave, m.owner_password_hash) && (m.owner_username || "") === cred.dueno.usuario };
      }
      if (cred.admin) {
        const { rows: u } = await p.query(`SELECT password_hash, active FROM app_users WHERE LOWER(username) = $1`, [cred.admin.usuario]);
        out.admin = { ...cred.admin, vigente: !!u[0]?.active && checkPasswordHash(cred.admin.clave, u[0].password_hash) };
      }
    });
  } catch {
    if (cred.dueno) out.dueno = { ...cred.dueno, vigente: null };
    if (cred.admin) out.admin = { ...cred.admin, vigente: null };
  }
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
