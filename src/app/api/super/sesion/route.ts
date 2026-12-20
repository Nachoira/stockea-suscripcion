// PANEL /super — sesión
// GET    → { multi, configurado, usuario }   (configurado = ya existe tu usuario del panel)
// POST   { usuario, clave, codigo? }         → con "codigo": crea tu usuario (primera vez); sin código: ingresa
// DELETE → salir
// Máximo 5 intentos fallidos cada 15 minutos por IP.
import { NextRequest, NextResponse } from "next/server";
import { esMultiComercio } from "@/lib/db";
import { hashPassword, safeEqual } from "@/lib/auth";
import { superAjuste, guardarSuperAjustes, leerSuper, verificarSuper, ponerCookieSuper, sacarCookieSuper, intentos, limpiarIntentos } from "@/lib/super";
export const dynamic = "force-dynamic";
const H = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  try {
    if (!(await esMultiComercio())) return NextResponse.json({ multi: false }, { headers: H });
    return NextResponse.json({ multi: true, configurado: !!(await superAjuste("super_usuario")), usuario: leerSuper(req) }, { headers: H });
  } catch (e) {
    console.error("[super]", e);
    return NextResponse.json({ multi: false, error: "Sin conexión con la base central" }, { status: 500, headers: H });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await esMultiComercio())) return NextResponse.json({ error: "No hay base central" }, { status: 404 });
    if ((await intentos(req, false)) >= 5) return NextResponse.json({ error: "Demasiados intentos. Probá en 15 minutos." }, { status: 429 });
    const b = await req.json().catch(() => ({}));
    const usuario = String(b.usuario || "").trim().toLowerCase().slice(0, 40);
    const clave = String(b.clave || "").slice(0, 200);
    const mal = async (msg: string, st = 401) => {
      await intentos(req, true);
      await new Promise((r) => setTimeout(r, 600));
      return NextResponse.json({ error: msg }, { status: st });
    };

    if (b.codigo !== undefined) {   // primera vez
      if (await superAjuste("super_usuario")) return NextResponse.json({ error: "El panel ya tiene usuario" }, { status: 409 });
      const cod = (await superAjuste("codigo_panel")).toUpperCase();
      if (!cod || !safeEqual(String(b.codigo).trim().toUpperCase(), cod)) return mal("Código incorrecto");
      if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return NextResponse.json({ error: "Usuario: entre 3 y 40 letras o números" }, { status: 400 });
      if (clave.length < 10) return NextResponse.json({ error: "La contraseña del panel tiene que tener al menos 10 caracteres" }, { status: 400 });
      await guardarSuperAjustes({ super_usuario: usuario, super_clave_hash: hashPassword(clave), codigo_panel: null });
    } else if (!(await verificarSuper(usuario, clave))) {
      return mal("Usuario o contraseña incorrectos");
    }
    await limpiarIntentos(req).catch(() => {});
    const res = NextResponse.json({ ok: true, usuario });
    ponerCookieSuper(res, usuario);
    return res;
  } catch (e) {
    console.error("[super]", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  sacarCookieSuper(res);
  return res;
}
