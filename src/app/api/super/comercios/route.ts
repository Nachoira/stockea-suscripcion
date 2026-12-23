// PANEL /super — comercios
// GET  → { comercios, resumen, rubros }
// POST { nombre, slug, rubro, tipo_negocio, contacto, monto_mensual, meses_gratis, primer_pago, medio,
//        dueno:{usuario,nombre,clave}, admin:{usuario,nombre,clave}, database_url? } → alta completa
import { NextRequest, NextResponse } from "next/server";
import { poolCentral } from "@/lib/db";
import { requireSuper } from "@/lib/super";
import { calcularEstado } from "@/lib/licencia";
import { validar, darDeAlta, rubros, AltaError } from "@/lib/altaComercio";
export const dynamic = "force-dynamic";
export const maxDuration = 60;   // crear la base en Neon tarda unos segundos

export async function GET(req: NextRequest) {
  const no = await requireSuper(req); if (no) return no;
  try {
    const { rows } = await poolCentral.query(`
      SELECT c.id, c.slug, c.nombre, c.estado, c.monto_mensual, c.fecha_alta::text, c.pagado_hasta::text,
             (c.pagado_hasta + c.dias_gracia)::text AS corte, c.dias_aviso, c.dias_gracia, c.suspendido, c.contacto,
             c.neon_project_id IS NOT NULL AS neon,
             COALESCE((to_jsonb(c)->>'es_prueba')::boolean, FALSE) AS es_prueba,
             (to_jsonb(c)->>'credenciales') IS NOT NULL AS tiene_claves,
             (c.pagado_hasta - (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date) AS dias,
             (SELECT MAX(fecha)::text FROM comercio_pagos p WHERE p.comercio_id = c.id) AS ultimo_pago
      FROM comercios c ORDER BY c.estado, c.nombre`);
    const comercios = rows.map((r: any) => {
      const est = r.estado === "baja"
        ? { estado: "baja", bloqueado: true }
        : r.es_prueba ? { estado: "prueba", bloqueado: false }
        : calcularEstado({ modalidad: "suscripcion", dias: Number(r.dias), dias_aviso: r.dias_aviso, dias_gracia: r.dias_gracia, suspendido: r.suspendido });
      return { ...r, dias: Number(r.dias), monto_mensual: Number(r.monto_mensual), ...est };
    });
    // Los de prueba (demostración) no cuentan en los totales
    const activos = comercios.filter((c) => c.estado !== "baja" && !c.es_prueba);
    const { rows: [mes] } = await poolCentral.query(`
      SELECT COALESCE(SUM(monto), 0) AS total FROM comercio_pagos
      WHERE comercio_id NOT IN (SELECT id FROM comercios c WHERE COALESCE((to_jsonb(c)->>'es_prueba')::boolean, FALSE))
        AND date_trunc('month', fecha) = date_trunc('month', (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date)`);
    const { rows: col } = await poolCentral.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'comercios' AND column_name = 'es_prueba'`);
    return NextResponse.json({
      comercios, rubros: rubros(), actualizar: col.length === 0,
      resumen: {
        activos: activos.length,
        al_dia: activos.filter((c) => c.estado === "al_dia" || c.estado === "por_vencer").length,
        vencidos: activos.filter((c) => c.estado === "vencido").length,
        suspendidos: activos.filter((c) => c.estado === "suspendido").length,
        cuota_total: activos.reduce((s, c) => s + c.monto_mensual, 0),
        pruebas: comercios.filter((c) => c.es_prueba && c.estado !== "baja").length,
        cobrado_mes: Number(mes.total),
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[super]", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const no = await requireSuper(req); if (no) return no;
  try {
    const d = validar(await req.json().catch(() => ({})));
    const r = await darDeAlta(d);
    return NextResponse.json({ ok: true, ...r });
  } catch (e: any) {
    if (e instanceof AltaError || /^Neon|Falta cargar/.test(e?.message || "")) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[super alta]", e);
    return NextResponse.json({ error: `No se pudo dar de alta: ${e?.message || "error"}` }, { status: 500 });
  }
}
