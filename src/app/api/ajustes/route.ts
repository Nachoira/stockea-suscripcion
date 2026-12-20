// AJUSTES DEL SISTEMA (solo el dueño) — Configuración → Servicios / Clave del dueño
// GET → { servicios, dueno }   (las claves secretas vuelven tapadas: "••••abcd")
// PUT { servicios?: { clave: valor | null } }                       → guarda (null o "" = borrar)
// PUT { dueno: { clave_actual, usuario?, nombre?, clave_nueva? } } → cambia los datos del dueño
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireOwner, errorResponse, PosError } from "@/lib/pos";
import { ajuste, guardarAjustes, SERVICIOS, SECRETOS, type Servicio } from "@/lib/ajustes";
import { verifyOwner, hashPassword } from "@/lib/auth";
export const dynamic = "force-dynamic";

const tapar = (v: string) => (v ? `••••${v.slice(-4)}` : "");
const MAX: Record<Servicio, number> = {
  gemini_api_key: 200, imagekit_private_key: 200, business_type: 60, business_profile: 20, imagekit_folder: 80, whatsapp_group_url: 120,
};

async function leer() {
  const servicios: Record<string, string> = {};
  for (const k of SERVICIOS) {
    const v = await ajuste(k);
    servicios[k] = SECRETOS.includes(k) ? tapar(v) : v;
  }
  return { servicios, dueno: { usuario: await ajuste("owner_username"), nombre: (await ajuste("owner_display_name")) || "Dueño" } };
}

export async function GET(req: NextRequest) {
  const unauth = requireOwner(req); if (unauth) return unauth;
  try { return NextResponse.json(await leer(), { headers: { "Cache-Control": "no-store" } }); }
  catch (e) { return errorResponse(e); }
}

export async function PUT(req: NextRequest) {
  const unauth = requireOwner(req); if (unauth) return unauth;
  try {
    const b = await req.json().catch(() => ({}));

    if (b.servicios && typeof b.servicios === "object") {
      const pares: Record<string, string | null> = {};
      for (const k of SERVICIOS) {
        if (!(k in b.servicios)) continue;
        const raw = b.servicios[k];
        const v = raw == null ? "" : String(raw).trim();
        if (v.length > MAX[k]) throw new PosError("Hay un valor demasiado largo");
        if (k === "business_profile" && v && v !== "celulares") throw new PosError("Perfil inválido");
        if (k === "whatsapp_group_url" && v && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,40}/.test(v))
          throw new PosError("El link del grupo tiene que ser https://chat.whatsapp.com/…");
        if (k === "imagekit_folder" && v && !/^\/[\w\-/]{0,79}$/.test(v)) throw new PosError("La carpeta tiene que empezar con / (ej. /articulos)");
        pares[k] = v || null;
      }
      await guardarAjustes(pares);
    }

    if (b.dueno && typeof b.dueno === "object") {
      const actual = await ajuste("owner_username");
      if (!(await verifyOwner(actual, String(b.dueno.clave_actual || ""))))
        throw new PosError("La contraseña actual del dueño no es correcta", 401);
      const pares: Record<string, string | null> = {};
      if (b.dueno.usuario !== undefined) {
        const u = String(b.dueno.usuario).trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new PosError("El usuario debe tener entre 3 y 40 letras o números, sin espacios");
        if (u !== actual) {
          const { rows } = await pool.query(`SELECT 1 FROM app_users WHERE LOWER(username) = $1`, [u]);
          if (rows.length) throw new PosError("Ese usuario ya lo tiene otra persona");
        }
        pares.owner_username = u;
      }
      if (b.dueno.nombre !== undefined) {
        const n = String(b.dueno.nombre).replace(/\s+/g, " ").trim().slice(0, 80);
        if (n.length < 2) throw new PosError("Ingresá el nombre");
        pares.owner_display_name = n;
      }
      if (b.dueno.clave_nueva) {
        const p = String(b.dueno.clave_nueva);
        if (p.length < 8 || p.length > 200) throw new PosError("La contraseña nueva tiene que tener al menos 8 caracteres");
        pares.owner_password_hash = hashPassword(p);
      }
      if (Object.keys(pares).length) await guardarAjustes(pares);
    }

    return NextResponse.json(await leer());
  } catch (e) { return errorResponse(e); }
}
