// ═══════════════════════════════════════════════════════════════════
// API DE NEON — crea (y borra) la base de cada comercio desde el panel /super.
// La clave de API se carga en /super → Ajustes (neon.tech → Account settings → API keys).
// Docs: POST https://console.neon.tech/api/v2/projects
// ═══════════════════════════════════════════════════════════════════
import { superAjuste } from "@/lib/super";

const API = "https://console.neon.tech/api/v2";

async function llamar(path: string, init: RequestInit = {}) {
  const key = await superAjuste("neon_api_key");
  if (!key) throw new Error("Falta cargar tu clave de API de Neon en /super → Ajustes");
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(30_000),
  });
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = d?.message || d?.error || `error ${r.status}`;
    if (r.status === 401) throw new Error("Neon rechazó la clave de API (revisala en /super → Ajustes)");
    throw new Error(`Neon: ${msg}`);
  }
  return d;
}

/** Crea un proyecto y devuelve su id y la connection string (con el host "pooler" si está) */
export async function crearProyectoNeon(nombre: string): Promise<{ id: string; url: string }> {
  const region = (await superAjuste("neon_region")) || "aws-us-east-1";
  const org = await superAjuste("neon_org_id");
  const d = await llamar("/projects", {
    method: "POST",
    body: JSON.stringify({ project: { name: nombre, region_id: region, ...(org ? { org_id: org } : {}) } }),
  });
  const id: string = d?.project?.id;
  const cu = d?.connection_uris?.[0];
  let url: string = cu?.connection_uri;
  if (!id || !url) throw new Error("Neon no devolvió la conexión del proyecto");
  // Conexión por el "pooler" de Neon: aguanta mejor muchas conexiones cortas desde Vercel
  const host = cu?.connection_parameters?.host, pooled = cu?.connection_parameters?.pooler_host;
  if (host && pooled && url.includes(host)) url = url.replace(host, pooled);
  if (!/sslmode=/.test(url)) url += (url.includes("?") ? "&" : "?") + "sslmode=require";
  return { id, url };
}

export async function borrarProyectoNeon(id: string) {
  await llamar(`/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
}
