# Stockea — Sistema de gestión (sin tienda online)

**Empezá por `PASOS.md`**.

Next.js 14 · TypeScript · PostgreSQL (Neon) · Vercel.

- Instalar y probar en tu compu: `npm install` → copiar `.env.example` a `.env.local` y completarlo → `npm run dev` → http://localhost:3000/admin
- Dar de alta un cliente: ver **GUIA-ALTA-CLIENTE.md**
- Base de datos: `sql/00_esquema_completo.sql` + `sql/01_licencia.sql` (+ un archivo de `sql/rubros/` y uno de `sql/licencia/alta_*.sql`)
- Cobro (suscripción o venta + mantenimiento): ver punto 4 de **GUIA-ALTA-CLIENTE.md**
- Chequeo de tipos: `npm run typecheck`
