// ASIGNAR CÓDIGO DE BARRAS desde Ventas — POST /api/pos/products/[id]/codigo  { codigo, reemplazar? }
// Se usa cuando se escanea un código que no está cargado: el vendedor elige el artículo y
// queda guardado en su "Código / SKU". Si el artículo ya tenía otro código, pide reemplazar.
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireUser, errorResponse, PosError } from "@/lib/pos";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const unauth = requireUser(req); if (unauth) return unauth;
  try {
    const id = /^\d{1,9}$/.test(params.id) ? Number(params.id) : 0;
    const b = await req.json().catch(() => ({}));
    const codigo = String(b.codigo || "").trim();
    if (!/^[A-Za-z0-9._\-]{4,60}$/.test(codigo)) throw new PosError("Código inválido");
    const { rows } = await pool.query(`SELECT id, name, sku FROM products WHERE id = $1`, [id]);
    if (!rows[0]) throw new PosError("El artículo no existe", 404);
    const actual = (rows[0].sku || "").trim();
    if (actual && actual !== codigo && !b.reemplazar)
      return NextResponse.json({ error: `«${rows[0].name}» ya tiene el código ${actual}`, code: "YA_TIENE", actual }, { status: 409 });
    const { rows: otro } = await pool.query(`SELECT name FROM products WHERE sku = $1 AND id <> $2`, [codigo, id]);
    if (otro[0]) throw new PosError(`Ese código ya es de «${otro[0].name}»`);
    await pool.query(`UPDATE products SET sku = $2 WHERE id = $1`, [id, codigo]);
    return NextResponse.json({ ok: true });
  } catch (e) { return errorResponse(e); }
}
