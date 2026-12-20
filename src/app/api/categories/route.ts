import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { NextRequest } from "next/server";
import { isAuthenticated } from "@/lib/auth";
export const dynamic = "force-dynamic";

// Sin caché compartida: con varios comercios, cada uno tiene sus propias categorías
const getCategories = () => query(`
    SELECT c.*,
      json_agg(json_build_object('id',s.id,'name',s.name,'slug',s.slug) ORDER BY s.sort_order)
        FILTER (WHERE s.id IS NOT NULL) AS subcategories
    FROM categories c
    LEFT JOIN subcategories s ON s.category_id = c.id
    GROUP BY c.id ORDER BY c.sort_order
  `);

export async function GET(req: NextRequest) {
  if (!isAuthenticated(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return NextResponse.json(await getCategories());
}