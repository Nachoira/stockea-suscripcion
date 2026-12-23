// ═══════════════════════════════════════════════════════════════════
// CIFRADO de las credenciales de cada comercio (panel /super) — SOLO SERVIDOR
// AES-256-GCM. La clave sale de DATABASE_URL (la de la base central), así que en la
// base solo queda texto cifrado: quien vea la tabla no ve las contraseñas.
// ═══════════════════════════════════════════════════════════════════
import crypto from "crypto";
import { secretoBase } from "@/lib/auth";

function clave(): Buffer {
  const b = secretoBase();
  if (!b) throw new Error("Falta DATABASE_URL");
  return crypto.createHmac("sha256", b).update("stockea:credenciales:v1").digest();
}

export function cifrar(obj: unknown): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", clave(), iv);
  const datos = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), datos.toString("base64url")].join(".");
}

export function descifrar<T = any>(txt: string | null | undefined): T | null {
  if (!txt) return null;
  try {
    const [v, iv, tag, datos] = txt.split(".");
    if (v !== "v1") return null;
    const d = crypto.createDecipheriv("aes-256-gcm", clave(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(datos, "base64url")), d.final()]).toString("utf8"));
  } catch { return null; }
}

export type Credencial = { usuario: string; clave: string; at: string };
export type Credenciales = { dueno?: Credencial; admin?: Credencial };
