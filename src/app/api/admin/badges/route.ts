// GET → contadores para el menú del panel (una sola consulta liviana)
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getConfig } from "@/lib/configDb";
import { requireUser, errorResponse, cerrarCajaVencida } from "@/lib/pos";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const unauth = requireUser(req); if (unauth) return unauth;
  try {
    await cerrarCajaVencida().catch(() => {});   // el menú no debe mostrar abierta una caja de ayer
    const R = (await getConfig()).stock_reorder_at;   // Configuración → Stock y pedidos
    const { rows: [r] } = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM products WHERE image_url IS NULL OR image_url = '')::int      AS "sinFoto",
        (SELECT COUNT(*) FROM products WHERE min_stock > 0 AND stock_quantity <= min_stock)::int AS "lowStock",
        EXISTS (SELECT 1 FROM cash_sessions WHERE status = 'open')                          AS "cajaAbierta",
        -- Proveedores con productos en $1 o menos que todavía no se pidieron
        (SELECT COUNT(DISTINCT p.supplier_id) FROM products p JOIN suppliers s ON s.id = p.supplier_id AND s.active
         WHERE p.stock_quantity <= $1
           AND NOT EXISTS (SELECT 1 FROM supplier_order_items oi JOIN supplier_orders o ON o.id = oi.order_id
                           WHERE oi.product_id = p.id AND o.status = 'sent'))::int        AS "toReorder"
    `, [R]);
    return NextResponse.json(r);
  } catch (e) { return errorResponse(e); }
}
