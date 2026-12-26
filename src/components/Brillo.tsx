"use client";
// ─────────────────────────────────────────────────────────────────────────────
//  Brillo y tono de la pantalla (se guarda en cada compu / celular).
//  • <CapaBrillo />  → una capa encima de todo que oscurece y entibia la pantalla
//                       (no bloquea clics y no sale al imprimir).
//  • <ControlBrillo /> → botón ☀ que abre dos barras: Brillo y Tono cálido.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type Ajuste = { brillo: number; calido: number }; // brillo 60–100 %, cálido 0–100 %
const CLAVE = "stk_brillo";
const EVENTO = "stk-brillo";
export const BRILLO_DEF: Ajuste = { brillo: 96, calido: 25 };

function leer(): Ajuste {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) || "null");
    if (v && typeof v.brillo === "number" && typeof v.calido === "number")
      return { brillo: Math.min(100, Math.max(60, v.brillo)), calido: Math.min(100, Math.max(0, v.calido)) };
  } catch {}
  return BRILLO_DEF;
}
function guardar(a: Ajuste) {
  try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch {}
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: a }));
}

export function useBrillo(): [Ajuste, (a: Ajuste) => void] {
  const [a, setA] = useState<Ajuste>(BRILLO_DEF);
  useEffect(() => {
    setA(leer());
    const f = (e: Event) => setA((e as CustomEvent<Ajuste>).detail);
    window.addEventListener(EVENTO, f);
    return () => window.removeEventListener(EVENTO, f);
  }, []);
  return [a, guardar];
}

// Va en el layout raíz: solo actúa en el sistema (/admin) y en tu panel (/super), no en el ticket del cliente.
export function CapaBrillo() {
  const [{ brillo, calido }] = useBrillo();
  const ruta = usePathname() || "";
  if (!(ruta.startsWith("/admin") || ruta.startsWith("/super"))) return null;
  if (brillo >= 100 && calido <= 0) return null;
  const L = (brillo / 100) * 255;
  const w = calido / 100;
  const color = `rgb(${Math.round(L)},${Math.round(L * (1 - 0.05 * w))},${Math.round(L * (1 - 0.16 * w))})`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: "@media print{.stk-capa-brillo{display:none!important}}" }} />
      <div className="stk-capa-brillo" aria-hidden
        style={{ position: "fixed", inset: 0, background: color, mixBlendMode: "multiply", pointerEvents: "none", zIndex: 2147483000 }} />
    </>
  );
}

export function ControlBrillo({ claro = false, texto = true }: { claro?: boolean; texto?: boolean }) {
  const [a, set] = useBrillo();
  const [abierto, setAbierto] = useState(false);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const caja = useRef<HTMLDivElement>(null);

  const abrir = () => {
    const r = btn.current?.getBoundingClientRect();
    if (r) {
      const left = Math.max(8, Math.min(r.left, window.innerWidth - 268));
      // si el botón está abajo, el cuadro se abre hacia arriba
      setPos(r.top > window.innerHeight / 2 ? { left, bottom: window.innerHeight - r.top + 8 } : { left, top: r.bottom + 8 });
    }
    setAbierto((v) => !v);
  };
  useEffect(() => {
    if (!abierto) return;
    const f = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setAbierto(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, [abierto]);

  const fila = (titulo: string, valor: number, min: number, max: number, onChange: (n: number) => void, izq: string, der: string) => (
    <label style={{ display: "grid", gap: 4 }}>
      <span style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, color: "#334155" }}>
        {titulo}<span style={{ color: "#2563eb" }}>{valor}%</span>
      </span>
      <input type="range" min={min} max={max} value={valor} onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: "#2563eb", cursor: "pointer" }} />
      <span style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8" }}><span>{izq}</span><span>{der}</span></span>
    </label>
  );

  return (
    <>
      <button ref={btn} onClick={abrir} title="Brillo y tono de la pantalla" aria-expanded={abierto}
        className={claro ? "sp-btn ghost" : "adm-brillo"}>
        ☀{texto && <span className="txt"> Brillo</span>}
      </button>
      {abierto && (
        <div ref={caja} role="dialog" aria-label="Brillo y tono"
          style={{ position: "fixed", ...pos, width: 260, zIndex: 2147483001, background: "#fdfaf4", border: "1px solid #e6dfd3",
            borderRadius: 14, padding: 14, boxShadow: "0 18px 40px -14px rgba(15,23,42,.35)", display: "grid", gap: 12,
            color: "#0f172a", fontFamily: "inherit", textAlign: "left" }}>
          <b style={{ fontSize: 14 }}>Pantalla</b>
          {fila("Brillo", a.brillo, 60, 100, (n) => set({ ...a, brillo: n }), "Más suave", "Más fuerte")}
          {fila("Tono cálido", a.calido, 0, 100, (n) => set({ ...a, calido: n }), "Neutro", "Cálido")}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, color: "#94a3b8" }}>Se guarda en este equipo</span>
            <button onClick={() => set(BRILLO_DEF)} style={{ border: 0, background: "none", color: "#2563eb", fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>
              Restablecer
            </button>
          </div>
        </div>
      )}
    </>
  );
}
