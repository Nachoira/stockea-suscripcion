# Stockea — Guía para dar de alta un cliente

> **SUSCRIPCIÓN:** ya no se hace con esta guía. Hay un solo Stockea para todos los clientes con
> suscripción y se manejan desde el panel **/super** (ver `PASOS.md` del paquete de suscripción).
> Esta guía queda para **VENTA + MANTENIMIENTO** (una instalación por cliente, en sus cuentas).

Sistema de gestión para comercios: **ventas, caja, stock, compras por IA, clientes, proveedores, pérdidas, contabilidad, usuarios y tickets**. Sin tienda online.

Una instalación = **un proyecto de Vercel + una base de Neon por cliente** (los datos de cada cliente quedan separados). El código es el mismo para todos.

---

## 1. Alta de un cliente (≈ 15 minutos)

En el servidor va **una sola variable**: `DATABASE_URL`. Usuarios, claves de servicios y rubro se guardan en la base.

### a) Base de datos (Neon, plan gratis)
1. neon.tech → *New project* (nombre del cliente) → copiar la **connection string** (`postgresql://…?sslmode=require`).
2. *SQL Editor* → correr en este orden:
   1. `sql/00_esquema_completo.sql`
   2. `sql/01_licencia.sql`
   3. `sql/02_ajustes.sql` → **anotar el CÓDIGO DE INSTALACIÓN** que muestra al final
   4. Un archivo de `sql/rubros/` (categorías del rubro)
   5. Modalidad de cobro (cambiar los valores con ←): `sql/licencia/alta_suscripcion.sql` **o** `sql/licencia/alta_mantenimiento.sql` (para una demo, saltear)

### b) Vercel
1. Repo **privado** en GitHub (el mismo para todos los clientes).
2. vercel.com → *Add New → Project* → elegir el repo → variable **`DATABASE_URL`** → *Deploy*.
3. Queda en `https://<proyecto>.vercel.app/admin`.

### c) Instalación (en el navegador, una sola vez)
1. Entrar a `/admin` → aparece **Instalación**.
2. Código de instalación + nombre del negocio + usuario y clave del **dueño** + usuario y clave del **administrador** → *Instalar*.

### d) Primer ingreso
1. Entrar con el administrador (o el dueño).
2. **Configuración** (clave del dueño): datos del ticket, y en **Servicios** las claves opcionales:
   - Gemini (IA de compras) + rubro
   - ImageKit (fotos de artículos)
   - Link del grupo de WhatsApp de proveedores
3. **Usuarios**: crear a los vendedores.
4. **Caja → Abrir caja** → venta de prueba → imprimir ticket → anularla.
5. En el celular: `/admin` → *Agregar a la pantalla de inicio*.
6. **Copia diaria**: en el repo de GitHub → *Settings → Secrets → Actions* → `DATABASE_URL` (si usás un repo para todos, ver punto 3).

### e) Si se olvidan la clave del dueño o del administrador
Neon → SQL Editor → correr `sql/recuperar_acceso.sql`. Da un código nuevo y `/admin` vuelve a mostrar la Instalación: se cargan usuario y clave nuevos del dueño y del administrador (si el administrador ya existía, se le cambia la clave). Ventas, artículos y demás datos no se tocan.

### Datos fijos del producto
El nombre (**Stockea**) y tu WhatsApp de soporte están en `src/lib/marca.ts`: valen para todos los clientes.

---

## 2. Agregar categorías a mano
Neon → SQL Editor:
```sql
INSERT INTO categories (name, slug, icon, sort_order)
VALUES ('Nombre de la categoría', 'nombre-de-la-categoria', '🛒', 50);
```
(`slug` en minúsculas, sin tildes ni espacios; no se puede repetir.)

---

## 3. Actualizar a todos los clientes
- Cambios de código: `git push` → Vercel vuelve a publicar cada proyecto conectado a ese repo.
- Si una actualización trae un archivo nuevo en `sql/` (ej. `01_algo.sql`), correrlo en **cada** base de Neon.

---

## 4. Dos formas de ofrecerlo
| | **Suscripción mensual ($50.000)** | **Venta + mantenimiento ($40.000)** |
|---|---|---|
| Cuentas (Vercel/Neon/GitHub) | Tuyas: das de alta vos | Del cliente (a su nombre) |
| Datos | En tu infraestructura (hacés la copia) | Del cliente |
| Qué cobrás | Mensual: uso + alojamiento + soporte + actualizaciones | Pago único + mensual de mantenimiento |
| Antes de vencer | Aviso arriba (a los administradores) | Aviso arriba |
| Si deja de pagar | Aviso de vencido + días de gracia → **se suspende** (los datos quedan) | **Sigue funcionando**: aviso de "sin soporte ni actualizaciones" |

Todo se maneja en la tabla `licencia` (una fila) y `licencia_pagos` (historial). El dueño lo ve en **Configuración → Plan y pagos** (solo lectura).

**Cada vez que un cliente paga** → en su base: `sql/licencia/registrar_pago.sql`
(`SELECT * FROM registrar_pago_licencia(meses, monto, 'medio', NULL);`). Corre el vencimiento y, si estaba suspendido, lo reactiva solo (tarda hasta ~3 minutos).

- Ver el estado de un cliente: `sql/licencia/consultar.sql`
- Suspender ya / reactivar a mano / pasar de suscripción a compra: `sql/licencia/suspender_reactivar.sql`
- Sin fila en `licencia` el sistema anda normal y no muestra nada (clientes viejos o instalaciones propias).
- El botón "Avisar el pago" usa el WhatsApp de soporte de `src/lib/marca.ts`.

---

## 5. Limitaciones a tener en cuenta
- **Cantidades en unidades enteras** (sin kg ni decimales): no sirve tal cual para vender por peso (carnicería, verdulería) hasta adaptarlo.
- Las **categorías** se cargan por SQL (no hay pantalla para crearlas).
- Una instalación por cliente (no es un sistema multi-cliente en una sola base).
- Zona horaria fija: `America/Argentina/Tucuman` (igual para todo el país).
