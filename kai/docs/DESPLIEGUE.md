# Publicar Jarvis en internet

Para que WhatsApp, Instagram, Calendly y tus clientes puedan usar Jarvis, tiene que estar en un servidor con una dirección pública (`https://…`). Jarvis se publica como **una sola aplicación** (la web y el servidor juntos, con el `Dockerfile` incluido) más una **base de datos PostgreSQL**.

## Opción más fácil: Render con un clic (recomendada)

**Por qué:** un solo botón crea el servidor de Jarvis y su base de datos. Render solo te pide tres datos: tu clave de Claude, tu email de administración y una contraseña. La clave de cifrado se genera sola, la base de datos se conecta sola y Jarvis toma su dirección pública (`https://….onrender.com`) de Render sin que la copies. La configuración está en el archivo `render.yaml` de la raíz del repositorio.

**Coste orientativo:** unos 13 $/mes (servidor unos 7 $ y base de datos unos 6 $, más el almacenamiento). Compruébalo en <https://render.com/pricing> antes de confirmar. Los dos son de pago a propósito: los planes gratuitos se «duermen» y Jarvis dejaría de enviar recordatorios.

1. **Ten Jarvis en la rama principal de GitHub.** Si Jarvis todavía está en una petición de cambios, fusiónala antes (botón **Merge pull request**). El botón de Render usa la rama principal.
2. **Pulsa el botón:**

   [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Alzasmatadavid-ctrl/yttt)

   Regístrate en Render con tu cuenta de GitHub. Si el repositorio es privado, Render te pedirá instalar su app de GitHub y darle acceso a ese repositorio.
3. **Rellena los tres datos** que te pide Render:
   - `ANTHROPIC_API_KEY`: tu clave de la consola de Claude (empieza por `sk-ant-`).
   - `ADMIN_EMAIL`: el email de tu cuenta de administración.
   - `ADMIN_PASSWORD`: mínimo 12 caracteres, con letras y números.

   Pulsa **Apply** (o **Deploy Blueprint**).
4. **Espera de 5 a 10 minutos** a que el servicio `jarvis` diga **Live**. Abre la dirección que aparece arriba del servicio (`https://jarvis-….onrender.com`) y añade `/api/health`: debe responder `{"ok":true,…}`.
5. **Entra en Jarvis** con `ADMIN_EMAIL` y `ADMIN_PASSWORD` y sigue desde el [paso 4 de Railway](#paso-4--despliega-y-comprueba) (el punto 3 en adelante es igual).

Para añadir más adelante las claves de Meta, Google o Resend: Render → servicio `jarvis` → **Environment** → **Add Environment Variable** y guarda; Render vuelve a publicar Jarvis solo. Si usas tu propio dominio (**Settings → Custom Domains**), añade también `APP_URL=https://app.tudominio.com`. Cada vez que se sube un cambio a la rama principal dentro de la carpeta `kai`, Render publica la nueva versión.

## Alternativa: Railway

**Por qué:** despliega el `Dockerfile` directamente desde GitHub, incluye PostgreSQL en el mismo proyecto, el servidor está siempre encendido (necesario para los recordatorios y seguimientos) y da HTTPS automático. Coste orientativo: desde unos 5–10 $/mes con poco tráfico.

### Paso 1 · Sube el código a GitHub

Recomendación: pon Jarvis en **su propio repositorio** (solo el contenido de la carpeta `kai`). Si lo dejas dentro de otro repositorio, en el paso 3 tendrás que indicar la carpeta.

### Paso 2 · Crea el proyecto y la base de datos

1. Entra en <https://railway.com> y regístrate con tu cuenta de GitHub.
2. **New Project → Deploy from GitHub repo** y elige el repositorio de Jarvis.
3. En el mismo proyecto: **New → Database → Add PostgreSQL**.

### Paso 3 · Configura el servicio de Jarvis

Haz clic en el servicio de Jarvis (no en la base de datos):

1. **Settings → Source → Root Directory**: déjalo vacío si el repositorio es solo Jarvis, o escribe `kai` si Jarvis está en una subcarpeta.
2. **Settings → Networking → Generate Domain**. Copia la dirección (por ejemplo `https://kai-production.up.railway.app`). Más adelante puedes poner tu propio dominio (`app.tudominio.com`) en **Custom Domain**.
3. **Variables** → añade estas (botón **New Variable** o **Raw Editor**):

```
NODE_ENV=production
APP_URL=https://kai-production.up.railway.app
DATABASE_URL=${{Postgres.DATABASE_URL}}
ENCRYPTION_KEY=<pega aquí la clave generada>
ADMIN_EMAIL=tu@email.com
ADMIN_PASSWORD=<mínimo 12 caracteres con letras y números>
ANTHROPIC_API_KEY=sk-ant-...
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_...
```

- `DATABASE_URL=${{Postgres.DATABASE_URL}}` se escribe tal cual: Railway lo sustituye por la dirección de tu base de datos.
- Para generar `ENCRYPTION_KEY`, en tu ordenador ejecuta:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```
  Guárdala en un gestor de contraseñas: si la pierdes, habrá que reconectar todas las integraciones.
- Añade también las de Meta, Google y Resend cuando las tengas ([INTEGRACIONES.md](INTEGRACIONES.md)).
- No hace falta `PORT`: Railway la pone sola.
- `APP_URL` también puedes omitirla: Jarvis usa el dominio que genera Railway. Ponla solo si usas tu propio dominio.
- `ADMIN_EMAIL` y `ADMIN_PASSWORD` crean tu cuenta de administración al arrancar. Registrarse en la web con ese email **no** da acceso al panel. Si ya tenías una cuenta normal con ese email y quieres que sea la de administración, añade `ADMIN_PROMOTE_EXISTING=true` para un arranque y luego quítala.
- Sin `EMAIL_PROVIDER=resend` y `RESEND_API_KEY`, en producción **no se envía ningún email** (recuperar contraseña, invitaciones). Las invitaciones se pueden copiar como enlace desde **Ajustes → Equipo**.
- `TRUST_PROXY` puede quedarse vacío en Railway y Render: Jarvis confía solo en sus proxies internos para saber la IP real de cada visitante (la necesita para los límites de intentos). Si pones Cloudflare delante, añade sus rangos de IP (ver `.env.example`).

### Paso 4 · Despliega y comprueba

1. Railway construye y arranca Jarvis solo (tarda 2–4 minutos). Las tablas de la base de datos se crean automáticamente al arrancar.
2. Abre `https://TU_DOMINIO/api/health`. Debe responder `{"ok":true,…}`.
3. Abre `https://TU_DOMINIO` y entra con `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Verás el panel de **Administración** (Resumen, Negocios, Usuarios, Planes y Registros).
4. Para usar Jarvis tú mismo como entrenador, cierra sesión y crea una cuenta normal con **Probar Jarvis** usando otro email (el de administración no puede registrarse otra vez).

### Paso 5 · Conecta Meta

Con la dirección pública ya puedes configurar el webhook de Meta: `https://TU_DOMINIO/api/webhooks/meta` ([INTEGRACIONES.md · 2.2](INTEGRACIONES.md#22-configurar-el-webhook-una-vez)).

### Actualizar Jarvis

Cada vez que subas cambios a la rama principal de GitHub, Railway vuelve a desplegar solo. Los cambios de base de datos (migraciones) se aplican automáticamente al arrancar.

---

## Alternativas

### Render + Neon

1. Base de datos en <https://neon.tech> (plan gratuito disponible): crea un proyecto y copia la *connection string* (incluye `sslmode=require`) → `DATABASE_URL`.
2. En <https://render.com>: **New → Web Service** → tu repositorio → **Runtime: Docker** (Root Directory `kai` si hace falta).
3. Añade las mismas variables que en Railway.
4. Usa un plan **de pago** (Starter): los planes gratuitos se “duermen” y Jarvis dejaría de enviar recordatorios. Si aun así usas uno que se duerme, configura el cron externo ([INTEGRACIONES.md · 7](INTEGRACIONES.md#7-cron-externo-opcional)).

### Tu propio servidor (VPS) con Docker

En un servidor con Docker instalado (Hetzner, DigitalOcean…):

```bash
git clone <tu-repositorio> kai && cd kai
cp .env.example .env
# Edita .env: APP_URL, ENCRYPTION_KEY, POSTGRES_PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD…
# (NODE_ENV=production, SERVE_FRONTEND=true y DATABASE_URL ya los pone docker-compose.yml)
docker compose up -d --build
```

Para `POSTGRES_PASSWORD` usa una contraseña larga; puedes generarla con `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`. Si la escribes tú, evita el símbolo `$` (Docker lo interpreta como una variable).

Jarvis queda escuchando en el puerto 3000 **solo dentro del servidor** (`127.0.0.1`). Para abrirlo a internet con HTTPS, instala en la misma máquina un proxy como [Caddy](https://caddyserver.com) y pon en su archivo `Caddyfile`:

```
app.tudominio.com {
  reverse_proxy localhost:3000
}
```

Caddy consigue el certificado HTTPS solo (el dominio tiene que apuntar ya a la IP del servidor). Con el proxy en la misma máquina no hace falta tocar `TRUST_PROXY`.

Si ya tienes PostgreSQL en otro sitio y solo quieres la imagen de Jarvis (sin `docker compose`), añade `DATABASE_URL` a tu `.env` y arranca así:

```bash
docker build -t kai .
docker run -d -p 127.0.0.1:3000:3000 --env-file .env -e NODE_ENV=production -e SERVE_FRONTEND=true kai
```

Los `-e` del final aseguran el modo producción y que se sirva la web aunque tu `.env` diga otra cosa (con `--env-file`, el `.env` tiene prioridad sobre los valores de la imagen). Pon delante el mismo proxy con HTTPS (Caddy, como arriba).

- Publica el puerto siempre como `127.0.0.1:3000:3000`, nunca como `3000:3000`: Docker abre los puertos publicados por su cuenta, **por delante del cortafuegos** (UFW o firewalld no los bloquean), y Jarvis quedaría accesible en `http://IP:3000` sin HTTPS.
- Si la contraseña de tu `DATABASE_URL` lleva símbolos (`# / : ? % @`), la dirección deja de ser válida y Jarvis no arranca. Quítala de la dirección (`postgres://usuario@host:5432/kai`) y ponla aparte en el `.env` como `PGPASSWORD=tu_contraseña`.

### Supabase como base de datos

Copia la *connection string* de **Project Settings → Database** (modo *Session* o *Direct*, con `sslmode=require`) y úsala como `DATABASE_URL`.

---

## Lista de comprobación antes de vender Jarvis

- [ ] `NODE_ENV=production`, `ENCRYPTION_KEY` y `DATABASE_URL` configuradas (sin ellas Jarvis no arranca en producción, a propósito). Si falta `NODE_ENV` pero `APP_URL` usa `https://` con tu dominio o la base de datos está en otro servidor, Jarvis arranca igualmente en modo producción y lo avisa en los registros.
- [ ] `APP_URL` con `https://` y tu dominio definitivo (las cookies de sesión se marcan como seguras).
- [ ] `ADMIN_PASSWORD` larga y única (mínimo 12 caracteres con letras y números; si es más débil, la cuenta no se crea). Tras el primer arranque puedes borrarla de las variables: la cuenta ya existe.
- [ ] Email real configurado (Resend) para recuperar contraseñas e invitaciones (sin él, en producción no se envía ningún email).
- [ ] Entra con la cuenta de `ADMIN_EMAIL` y comprueba que ves el panel de **Administración**.
- [ ] Copias de seguridad de la base de datos activadas (Railway, Neon y Supabase las incluyen).
- [ ] App de Meta revisada y aprobada, y negocio verificado en Business Manager.
- [ ] Pantalla de consentimiento de Google publicada (*En producción*) y verificada por Google. En modo prueba la conexión de cada entrenador caduca a los 7 días ([INTEGRACIONES.md · 3](INTEGRACIONES.md#3-google-calendar)).
- [ ] Política de privacidad y condiciones de uso completadas: Jarvis incluye una plantilla en `/privacidad` y `/terminos` (archivo `frontend/src/pages/Legal.tsx`). Sustituye los datos entre [corchetes] y revísala con un profesional.
- [ ] **No** ejecutes `npm run db:seed` en producción (los datos demo son solo para tu ordenador). Si aun así lo haces, exige `npm run db:seed -- --force`, una `DEMO_PASSWORD` propia y un `DEMO_EMAIL` que no sea el de ninguna cuenta real.

## Varias instancias

Puedes ejecutar más de una copia del servidor: la cola de trabajos usa bloqueos de PostgreSQL (`FOR UPDATE SKIP LOCKED`), así que cada recordatorio o respuesta se procesa una sola vez. Los límites de peticiones (inicio de sesión, simulador, vista previa del Setter IA…) se cuentan en cada copia por separado: con dos copias, en la práctica se duplican.
