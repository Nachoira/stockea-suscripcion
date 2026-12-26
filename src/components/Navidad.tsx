"use client";
// ═══════════════════════════════════════════════════════════════════
// AMBIENTACIÓN NAVIDEÑA — solo del 1 de diciembre al 6 de enero
// • Nieve suave cayendo DETRÁS del contenido (no tapa nada ni se puede tocar)
// • Guirnalda de lucecitas (la usa el menú: <Guirnalda />)
// • Se apaga con el botón ❄ (queda guardado en esa compu / celular)
// • Si la compu pide "reducir movimiento" o la pestaña no se ve, no anima
// ═══════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";

const CLAVE = "stk-navidad-off";

export function esTemporada(d = new Date()) {
  const m = d.getMonth(), dia = d.getDate();
  return (m === 11) || (m === 0 && dia <= 6);
}

/** ¿Está prendida? (temporada + no la apagaron en esta compu) */
export function useNavidad(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let off = false;
    try { off = localStorage.getItem(CLAVE) === "1"; } catch {}
    setOn(esTemporada() && !off);
  }, []);
  const toggle = () => setOn((v) => {
    try { localStorage.setItem(CLAVE, v ? "1" : "0"); } catch {}
    return !v;
  });
  return [on, toggle];
}

export function Nieve() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let w = 0, h = 0, raf = 0, last = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const N = Math.round(Math.min(90, (w * h) / 16000));
    const copos = Array.from({ length: N }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 0.8 + Math.random() * 2.2, v: 14 + Math.random() * 30,
      f: Math.random() * Math.PI * 2, a: 0.25 + Math.random() * 0.5,
    }));
    const paso = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      ctx.clearRect(0, 0, w, h);
      for (const c of copos) {
        c.y += c.v * dt; c.f += dt * 0.8; c.x += Math.sin(c.f) * 12 * dt;
        if (c.y > h + 4) { c.y = -4; c.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96,165,250,${c.a * 0.75})`; ctx.fill();
      }
      raf = requestAnimationFrame(paso);
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(paso); } };
    raf = requestAnimationFrame(paso);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return <canvas ref={ref} aria-hidden style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 0 }} />;
}

const COLORES = ["#ef4444", "#facc15", "#60a5fa", "#38bdf8", "#f472b6"];
export function Guirnalda({ n = 14 }: { n?: number }) {
  return (
    <div className="stk-guirnalda" aria-hidden>
      <style dangerouslySetInnerHTML={{ __html: `
        .stk-guirnalda{position:relative;height:16px;margin:0 10px;overflow:hidden;pointer-events:none}
        .stk-guirnalda::before{content:"";position:absolute;left:0;right:0;top:-10px;height:16px;border-bottom:1.5px solid #2f6b3a;border-radius:0 0 50% 50%}
        .stk-guirnalda i{position:absolute;top:5px;width:6px;height:8px;border-radius:50% 50% 45% 45%;animation:stkLuz 1.6s ease-in-out infinite}
        @keyframes stkLuz{0%,100%{opacity:.35;filter:none}50%{opacity:1;filter:drop-shadow(0 0 4px currentColor)}}
        @media (prefers-reduced-motion: reduce){.stk-guirnalda i{animation:none;opacity:.8}}
      ` }} />
      {Array.from({ length: n }, (_, i) => {
        const c = COLORES[i % COLORES.length];
        return <i key={i} style={{ left: `${(i + 0.5) * (100 / n)}%`, background: c, color: c, animationDelay: `${(i % 5) * 0.32}s` }} />;
      })}
    </div>
  );
}
