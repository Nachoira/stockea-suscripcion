// ═══════════════════════════════════════════════════════════════════
// LICENCIA — modalidad de cobro de esta instalación (tabla "licencia", sql/01_licencia.sql)
//
//   suscripcion   → al vencer: días de gracia con aviso → después se SUSPENDE
//                   (el middleware corta la API y el panel muestra "Sistema suspendido").
//   mantenimiento → nunca se bloquea. Al vencer solo avisa: sin soporte ni actualizaciones.
//
// Sin fila en "licencia" (o sin la tabla) → "sin_licencia": todo normal, no se muestra nada.
// Los pagos los registrás vos por SQL (sql/licencia/registrar_pago.sql).
// ═══════════════════════════════════════════════════════════════════
import { pool, poolCentral, esMultiComercio, comercioActual } from "@/lib/db";

export type Modalidad = "suscripcion" | "mantenimiento";
export type EstadoLicencia = "sin_licencia" | "al_dia" | "por_vencer" | "vencido" | "suspendido";

/** Lo que ve cualquiera (también sin sesión): sin montos */
export type LicenciaPublica = {
  modalidad: Modalidad | null;
  estado: EstadoLicencia;
  bloqueado: boolean;      // true = sistema suspendido (solo suscripción)
  soporte: boolean;        // false = mantenimiento vencido o suspendido
  vence: string | null;    // YYYY-MM-DD: último día pagado
  corte: string | null;    // YYYY-MM-DD: suscripción → último día antes de suspender
  dias: number | null;     // días hasta el vencimiento (negativo = vencido hace N días)
  manual: boolean;         // suspendido a mano
};

export type Pago = {
  id: number; fecha: string; concepto: "mensual" | "venta" | "otro"; meses: number; monto: number;
  medio: string | null; periodo_desde: string | null; periodo_hasta: string | null; notas: string | null;
};

/** Lo que ve el dueño en Configuración → Plan y pagos */
export type LicenciaDetalle = LicenciaPublica & {
  monto_mensual: number | null;
  precio_venta: number | null;
  fecha_alta: string | null;
  dias_aviso: number;
  dias_gracia: number;
  pagos: Pago[];
};

type Fila = {
  modalidad: Modalidad; monto_mensual: string; precio_venta: string | null; fecha_alta: string;
  pagado_hasta: string; corte: string; dias_aviso: number; dias_gracia: number; suspendido: boolean; dias: number;
};

const SIN: LicenciaPublica = { modalidad: null, estado: "sin_licencia", bloqueado: false, soporte: true, vence: null, corte: null, dias: null, manual: false };

/** Regla de negocio (pura, sin base): de la fila al estado */
export function calcularEstado(f: Pick<Fila, "modalidad" | "dias" | "dias_aviso" | "dias_gracia" | "suspendido">): Pick<LicenciaPublica, "estado" | "bloqueado" | "soporte" | "manual"> {
  const sus = f.modalidad === "suscripcion";
  if (sus && f.suspendido) return { estado: "suspendido", bloqueado: true, soporte: false, manual: true };
  if (f.dias >= 0) return { estado: f.dias <= f.dias_aviso ? "por_vencer" : "al_dia", bloqueado: false, soporte: true, manual: false };
  if (!sus) return { estado: "vencido", bloqueado: false, soporte: false, manual: false };      // mantenimiento: nunca bloquea
  if (-f.dias <= f.dias_gracia) return { estado: "vencido", bloqueado: false, soporte: true, manual: false };
  return { estado: "suspendido", bloqueado: true, soporte: false, manual: false };
}

// Modo suscripción (varios comercios): la licencia está en la base CENTRAL (tabla comercios)
const HOY_AR = `(NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date`;
async function filaCentral(): Promise<(Fila & { id: number }) | null> {
  const slug = comercioActual();
  if (!slug) return null;
  const { rows } = await poolCentral.query(`
    SELECT id, 'suscripcion' AS modalidad, monto_mensual, NULL AS precio_venta, fecha_alta::text, pagado_hasta::text,
           (pagado_hasta + dias_gracia)::text AS corte, dias_aviso, dias_gracia,
           (suspendido OR estado = 'baja') AS suspendido, (pagado_hasta - ${HOY_AR}) AS dias
           , COALESCE((to_jsonb(comercios)->>'es_prueba')::boolean, FALSE) AS es_prueba
    FROM comercios WHERE slug = $1`, [slug]);
  // Comercio de prueba (demostración): sin licencia → nunca avisa ni se suspende
  if (rows[0]?.es_prueba && !rows[0].suspendido) return null;
  return rows[0] ? { ...rows[0], dias: Number(rows[0].dias) } : null;
}

async function leerFila(): Promise<Fila | null> {
  if (await esMultiComercio()) return filaCentral();
  try {
    // "Hoy" en Argentina (Neon corre en UTC): así el vencimiento cambia a la medianoche de acá
    const { rows } = await pool.query<Fila>(`
      SELECT modalidad, monto_mensual, precio_venta, fecha_alta::text, pagado_hasta::text,
             (pagado_hasta + dias_gracia)::text AS corte, dias_aviso, dias_gracia, suspendido,
             (pagado_hasta - (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date) AS dias
      FROM licencia WHERE id = 1`);
    return rows[0] ? { ...rows[0], dias: Number(rows[0].dias) } : null;
  } catch (e: any) {
    if (e?.code === "42P01") return null;   // todavía no se corrió sql/01_licencia.sql
    throw e;
  }
}

function publica(f: Fila | null): LicenciaPublica {
  if (!f) return SIN;
  return {
    modalidad: f.modalidad,
    ...calcularEstado(f),
    vence: f.pagado_hasta,
    corte: f.modalidad === "suscripcion" ? f.corte : null,
    dias: f.dias,
  };
}

export async function leerLicencia(): Promise<LicenciaPublica> {
  return publica(await leerFila());
}

export async function leerLicenciaDetalle(): Promise<LicenciaDetalle> {
  const f = await leerFila();
  let pagos: Pago[] = [];
  if (f && (await esMultiComercio())) {
    const c = await filaCentral();
    if (c) {
      const { rows } = await poolCentral.query(`
        SELECT id, fecha::text, concepto, meses, monto, medio, periodo_desde::text, periodo_hasta::text, notas
        FROM comercio_pagos WHERE comercio_id = $1 ORDER BY fecha DESC, id DESC LIMIT 60`, [c.id]);
      pagos = rows.map((r: any) => ({ ...r, monto: Number(r.monto) }));
    }
  } else if (f) {
    const { rows } = await pool.query(`
      SELECT id, fecha::text, concepto, meses, monto, medio, periodo_desde::text, periodo_hasta::text, notas
      FROM licencia_pagos ORDER BY fecha DESC, id DESC LIMIT 60`);
    pagos = rows.map((r: any) => ({ ...r, monto: Number(r.monto) }));
  }
  return {
    ...publica(f),
    monto_mensual: f ? Number(f.monto_mensual) : null,
    precio_venta: f?.precio_venta != null ? Number(f.precio_venta) : null,
    fecha_alta: f?.fecha_alta ?? null,
    dias_aviso: f?.dias_aviso ?? 0,
    dias_gracia: f?.dias_gracia ?? 0,
    pagos,
  };
}
