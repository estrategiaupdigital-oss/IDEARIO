# Ideario App: Google, sincronización y notificaciones

Esta guía publica Ideario App en internet para que el equipo:

- inicie sesión con Google;
- vea cada cambio al instante en todos los dispositivos;
- reciba notificaciones en el celular, la tablet y el computador.

## Qué hace cada función

**Inicio de sesión con Google**

- Al entrar, la cuenta se enlaza con su tarjeta del **Equipo**. Primero busca por correo y, si no lo encuentra, por nombre. Si no existe ninguna tarjeta, crea una.
- La foto de Google se copia al perfil y a la tarjeta del Equipo.
- Si alguien cambia su foto en Google, se actualiza la próxima vez que inicie sesión.

**Perfil compartido.** Con la sesión iniciada, **Editar perfil** cambia la tarjeta del Equipo (nombre, cargo y foto). Todos ven el cambio.

**Sincronización en vivo.** Cuando alguien guarda algo, las demás pantallas abiertas lo reciben en menos de un segundo.

**Notificaciones.** Cada persona las activa una vez por dispositivo en **Editar perfil → Notificaciones → Activar en este dispositivo**.

| Aviso | Quién lo recibe |
|---|---|
| Mención con `@Nombre` en un comentario, una descripción o un copy | La persona mencionada |
| Asignación | Quien recibe la tarea |
| Tarea completada | Responsables, María y Verónica. Ellas reciben la confirmación incluso si completan la tarea. |
| Tareas vencidas, entregas y publicaciones del día | Cada persona recibe solo las suyas |
| Festivos y fechas especiales | Todo el equipo |
| Resumen semanal de los lunes | Cada persona recibe el resumen de sus tareas |
| Ajustes en una tarea | Responsables con cargo de diseño |
| Cambios de estado | Responsables con cargo de diseño o, si quien hace el cambio tiene ese cargo, los demás responsables |
| Actividad de clientes | La persona mencionada o, si no hay menciones, los responsables de la tarea. Los avisos generales de clientes en tareas sin asignar llegan al equipo. |

Para las confirmaciones de tareas completadas se reconoce el primer nombre del perfil (María, Mari o Verónica), con o sin tildes. Los demás cambios propios no generan avisos. Los avisos de la mañana salen a las 8:00, hora de Colombia. La hora y la zona horaria se cambian con las variables `IDEARIO_NOTIFY_HOUR` e `IDEARIO_TZ`.

> **Importante:** cada integrante debe tener en su tarjeta del **Equipo** el correo de Google con el que entra (campo **Correo de Google**). Ese correo dice a quién le llega cada notificación. Si la persona ya inició sesión con Google, el correo se llena solo.

## 1. Crear el acceso de Google (una sola vez)

1. Entra a <https://console.cloud.google.com/> y crea un proyecto, por ejemplo "Ideario".
2. Ve a **APIs y servicios → Pantalla de consentimiento de OAuth**.
   - Elige **Externo**.
   - Escribe el nombre de la app y tu correo.
   - En **Usuarios de prueba**, añade los 4 correos del equipo.
3. Ve a **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**.
   - Tipo: **Aplicación web**.
   - En **URI de redireccionamiento autorizados**, escribe la dirección de tu app seguida de `/auth/google/callback`. Por ejemplo: `https://ideario-production.up.railway.app/auth/google/callback`. Esta dirección la obtienes en el paso 2.
4. Copia el **ID de cliente** y el **Secreto de cliente**.

## 2. Publicar el servidor

> **Opción gratis recomendada:** Render + Firebase, explicada en `PASO-A-PASO.md`. Las opciones de pago de abajo siguen funcionando.

El servidor guarda los datos en archivos, así que necesita un **disco persistente**. Sin ese disco, cada reinicio borra las tareas.

El servidor también debe estar **siempre encendido**. Si se duerme, no envía los avisos de la mañana ni el resumen semanal. Por eso los planes gratuitos que se apagan solos no sirven.

### Opción recomendada: Railway (≈ 5 USD/mes)

1. Sube esta carpeta a un repositorio privado de GitHub.
2. En <https://railway.app>, crea un proyecto con **Deploy from GitHub repo** y elige ese repositorio.
3. En el servicio, entra a **Settings → Volumes**, añade un volumen y móntalo en `/data`.
4. En **Settings → Networking**, pulsa **Generate Domain**. Esa es tu dirección HTTPS. Vuelve a Google (paso 1.3) y añade el URI de redireccionamiento con ella.
5. En **Variables**, añade las variables de la tabla siguiente.
6. Railway instala con `npm ci` e inicia con `npm start` automáticamente.

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `IDEARIO_AUTH` | `google` |
| `IDEARIO_ORIGIN` | tu dirección exacta, sin `/` al final, por ejemplo `https://ideario-production.up.railway.app` |
| `GOOGLE_CLIENT_ID` | el ID de cliente del paso 1 |
| `GOOGLE_CLIENT_SECRET` | el secreto del paso 1 |
| `IDEARIO_TEAM_EMAILS` | los 4 correos separados por comas, por ejemplo `ana@gmail.com,diego@gmail.com,lucia@gmail.com,mateo@gmail.com` |
| `IDEARIO_ADMIN_EMAILS` | (opcional) quién puede generar códigos de clientes. Si no lo pones, es el primer correo de la lista |
| `NEXO_DATA_DIR` | `/data` |
| `IDEARIO_TZ` | (opcional) `America/Bogota` |

### Alternativa: Render (≈ 7 USD/mes + disco)

1. Crea un **Web Service** desde el repositorio.
   - Build command: `npm ci`
   - Start command: `npm start`
2. Elige el plan **Starter**. El gratuito se duerme y no admite discos.
3. En **Disks**, añade un disco montado en `/data`.
4. Configura las mismas variables de la tabla de Railway.

### Claves de notificación (VAPID)

No tienes que hacer nada: el servidor crea las claves la primera vez y las guarda en `/data/vapid.json`.

Si prefieres fijarlas tú, ejecuta `npx web-push generate-vapid-keys` y pon el resultado en `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`.

**No borres esas claves.** Si cambian, cada dispositivo debe volver a activar las notificaciones.

## 3. Instalar la app en cada dispositivo

Las notificaciones solo llegan a la app **instalada**. Una pestaña normal del navegador no basta, sobre todo en iPhone.

- **Android:**
  1. Abre la dirección en **Chrome**.
  2. Inicia sesión con Google.
  3. Ve a menú ⋮ → **Instalar app** (o **Añadir a pantalla de inicio**).
  4. Abre Ideario desde el icono.
  5. Ve a **Editar perfil → Activar en este dispositivo** y acepta el permiso.
- **iPhone / iPad** (necesita iOS 16.4 o posterior):
  1. Abre la dirección en **Safari**.
  2. Pulsa **Compartir → Añadir a pantalla de inicio**.
  3. Abre Ideario **desde el icono**.
  4. Inicia sesión.
  5. Ve a **Editar perfil → Activar en este dispositivo**.
- **PC o Mac:**
  1. Abre la dirección en Chrome o Edge.
  2. Pulsa el icono de instalar en la barra de direcciones.
  3. Ve a **Editar perfil → Activar en este dispositivo**.
  4. En Mac, revisa que el sistema permita notificaciones de Chrome o Edge.

Después de activarlas, pulsa **Enviar prueba** para comprobar que llegan.

## Datos que guarda el servidor (carpeta `/data`)

| Archivo | Contenido |
|---|---|
| `workspace.json` | Marcas, tareas y equipo |
| `client-access.json` | Comentarios y códigos de clientes |
| `push-subscriptions.json` | Dispositivos con notificaciones activas |
| `notification-log.json` | Registro para no repetir avisos |
| `vapid.json` | Claves de notificación |
| `client-shares.json` | Enlaces de cronogramas compartidos y actividad de clientes |

Haz copias de esta carpeta de vez en cuando.

Las sesiones se guardan en memoria: si el servidor se reinicia, hay que volver a iniciar sesión. Las notificaciones siguen llegando aunque no haya sesión abierta.

## Probar en tu computador

1. Ejecuta `npm ci`.
2. Ejecuta `npm start`.
3. Abre `http://localhost:3000`.

Para probar Google en local, configura en `.env`:

- `IDEARIO_AUTH=google`;
- `IDEARIO_ORIGIN=http://localhost:3000`;
- las variables de Google;
- y añade en Google el URI `http://localhost:3000/auth/google/callback`.
