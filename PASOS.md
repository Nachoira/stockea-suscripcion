# Stockea — SUSCRIPCIÓN (un solo sistema para todos, panel /super)

Todos los clientes con suscripción usan **el mismo Stockea** (un proyecto de Vercel, un repo).
Cada comercio tiene **su propia base** en Neon, que crea el panel. Vos manejás todo desde **/super**.

## A. Puesta en marcha (UNA sola vez)
1. **Neon** (tu cuenta) → *New project* → nombre `stockea-central` → copiar la connection string.
2. **SQL Editor** → pegar todo `sql/INSTALAR_CENTRAL.sql` → *Run* → **anotar el CÓDIGO DEL PANEL**.
3. **GitHub**: subir esta carpeta a un repo privado `stockea` (comandos abajo).
4. **Vercel** → *Add New → Project* → repo `stockea` → variable **`DATABASE_URL`** = la connection string de `stockea-central` → *Deploy*.
5. Entrar a `https://<proyecto>.vercel.app/super` → código del panel + tu usuario y contraseña (mín. 10).
6. **Ajustes** (arriba a la derecha):
   - **Clave de API de Neon**: neon.tech → tu foto → Account settings → API keys → Create new API key.
   - **Región**: dejá `aws-us-east-1` (la misma que Vercel).
   - **Gemini** e **ImageKit**: tus claves; valen para todos los comercios.
7. **Copia diaria**: en el repo de GitHub → Settings → Secrets → Actions → `DATABASE_URL` (la de la central). Copia la central y todos los comercios cada noche.

```powershell
git init
git add .
git commit -m "Stockea suscripcion"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/stockea.git
git push -u origin main
```

## B. Alta de un comercio (2 minutos)
1. `/super` → **+ Nuevo comercio**.
2. Nombre, link, rubro, cuota, usuario y contraseña del dueño y del administrador → **Crear comercio**.
3. Se crea su base en Neon y te da su link (`…vercel.app/kiosco-pepe`). Mandáselo al dueño (botón WhatsApp).
4. El dueño abre el link una vez en cada compu o celular y entra con su usuario.

## C. Día a día (todo desde /super)
- **Registrar pago**: corre el vencimiento; si estaba suspendido, se reactiva solo.
- **Gestionar**: cuota, días de gracia, suspender ya, dar de baja, clave nueva del dueño, ver pagos.
- Si no paga: aviso 5 días antes → vencido con 7 días de gracia → **suspendido** (los datos quedan).
- **Borrar** (solo dados de baja): borra el comercio y su proyecto de Neon. No se puede deshacer.

## D. Si te olvidás la clave del panel
Neon → proyecto `stockea-central` → SQL Editor → correr `sql/central/recuperar_panel.sql` → código nuevo → `/super`.

## E. Si un cliente decide comprarlo
Su sistema → Contabilidad → Descargar copia (Excel) → se convierte a SQL → alta con el paquete
**stockea-venta** en cuentas del cliente → en `/super`: Dar de baja → Borrar.

## Importante
El plan gratis de Vercel (Hobby) es solo para uso no comercial. Para cobrarle a clientes, pasá el
proyecto a **Vercel Pro** (un solo pago para todos los comercios).
