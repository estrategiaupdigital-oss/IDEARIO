# Ideario App: conectar a todo el equipo GRATIS, paso a paso

**Costo: 0 USD. No se necesita tarjeta.** Tiempo: alrededor de 1 hora, una sola vez.

| Servicio | Para qué sirve | Costo |
|---|---|---|
| **GitHub** | Guarda el código de la app | Gratis |
| **Firebase (Google)** | Base de datos: guarda tareas, marcas, comentarios y enlaces. **No se borra nunca**, aunque el servidor se reinicie | Gratis (plan Spark) |
| **Render** | Mantiene la app en línea, con una dirección para todos | Gratis |
| **Google Cloud** | Inicio de sesión con Google | Gratis |

Ten a mano:

- tu PC;
- el archivo **Ideario-App-v13.zip**;
- los **4 correos de Gmail** del equipo.

---

## ETAPA 1. Subir el proyecto a GitHub

1. Ve a **github.com → Sign up**, crea tu cuenta y confirma el correo.
2. Arriba a la derecha pulsa **+ → New repository**.
   - Nombre: `ideario`.
   - Marca **Private**.
   - Pulsa **Create repository**.
3. Pulsa el enlace **uploading an existing file**.
4. En tu PC, haz clic derecho en **Ideario-App-v13.zip → Extraer todo**.
5. Abre la carpeta extraída, selecciona todo con **Ctrl + A** y arrástralo a GitHub.
   - Si ves una carpeta suelta, entra en ella y arrastra lo que tiene adentro.
6. Pulsa **Commit changes**.

✅ **Comprobación:** en la lista ves `server.mjs` y `package.json`.

---

## ETAPA 2. Crear la base de datos en Firebase (Google)

1. Ve a **console.firebase.google.com** con tu Gmail y pulsa **Crear un proyecto** (o **Agregar proyecto**).
   - Nombre: `ideario`.
   - Puedes desactivar Google Analytics.
   - Pulsa **Crear proyecto** y luego **Continuar**.
2. En el menú de la izquierda, ve a **Compilación → Firestore Database → Crear base de datos**.
   - Ubicación: `southamerica-east1 (São Paulo)` o `nam5 (United States)`. **No se puede cambiar después.**
   - Elige **Comenzar en modo de producción** y pulsa **Crear**.
3. Pulsa el engranaje ⚙️ (arriba a la izquierda) → **Configuración del proyecto → Cuentas de servicio**.
4. Pulsa **Generar nueva clave privada → Generar clave**. Se descarga un archivo `.json`.
   - **Guárdalo bien y no se lo envíes a nadie:** es la llave de tu base de datos.

✅ **Comprobación:** en Firestore Database ves una base de datos vacía. Es normal: la app la llena sola.

---

## ETAPA 3. Poner la app en línea con Render

1. Ve a **render.com → Get Started** y regístrate con tu cuenta de **GitHub**. No pide tarjeta.
2. Pulsa **+ New → Web Service**.
   - Conecta GitHub y elige el repositorio `ideario`.
   - Si no aparece, pulsa **Configure account** y dale acceso.
3. Llena el formulario:

   | Campo | Valor |
   |---|---|
   | Name | `ideario-tuequipo` (esto será parte de la dirección) |
   | Region | Oregon u Ohio |
   | Branch | `main` |
   | Language / Runtime | **Node** |
   | Build Command | `npm ci` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |

4. Más abajo, en **Environment Variables**, pulsa **Add from .env** y pega esto **tal cual** por ahora:

   ```
   NODE_ENV=production
   IDEARIO_AUTH=google
   NEXO_DATA_DIR=./data
   IDEARIO_TZ=America/Bogota
   ```

5. En **Secret Files** pulsa **Add Secret File**.
   - Filename: `firebase.json`.
   - Contents: abre con el Bloc de notas el archivo `.json` que descargaste en la Etapa 2, copia **todo** y pégalo.
   - Guarda.
6. Pulsa **Deploy Web Service** y espera a que diga **Live** (3 a 5 minutos).
7. Arriba a la izquierda aparece tu dirección, por ejemplo `https://ideario-tuequipo.onrender.com`.
   - **Cópiala**. En esta guía la llamamos **TU-DIRECCIÓN**.

> La app se mantiene despierta sola. En Render gratis los servidores se duermen tras 15 minutos sin visitas, así que la app se visita a sí misma cada 10 minutos para seguir enviando notificaciones.

---

## ETAPA 4. Crear el inicio de sesión con Google

1. Ve a **console.cloud.google.com**.
2. Arriba, en el selector de proyectos, **elige el proyecto `ideario`**. Es el mismo que creó Firebase.
3. En el buscador escribe **"Google Auth Platform"** (o "Pantalla de consentimiento de OAuth") y pulsa **Comenzar**.
   - Nombre de la app: `Ideario`.
   - Correo de asistencia: el tuyo.
   - Público: **Externo**.
   - Correo de contacto: el tuyo.
   - Pulsa **Crear**.
4. Ve a **Público → Usuarios de prueba → Add users**, añade los 4 correos y guarda.
5. Ve a **Clientes → Crear cliente**.
   - Tipo: **Aplicación web**.
   - En **URI de redireccionamiento autorizados**, añade `TU-DIRECCIÓN/auth/google/callback`. Ejemplo: `https://ideario-tuequipo.onrender.com/auth/google/callback`
   - Pulsa **Crear**.
6. Copia el **ID de cliente** y el **Secreto del cliente**.

---

## ETAPA 5. Terminar de conectar en Render

1. En Render, entra a tu servicio → **Environment → Edit**.
2. Añade estas variables, cambiando lo que está en MAYÚSCULAS:

   | Key | Value |
   |---|---|
   | `IDEARIO_ORIGIN` | TU-DIRECCIÓN, **sin** `/` al final |
   | `GOOGLE_CLIENT_ID` | el ID de cliente de la Etapa 4 |
   | `GOOGLE_CLIENT_SECRET` | el secreto de la Etapa 4 |
   | `IDEARIO_TEAM_EMAILS` | los 4 correos separados por comas, **sin espacios** (el primero será la administración) |

3. Pulsa **Save, rebuild and deploy** y espera a que diga **Live**.
4. En la pestaña **Logs** debe aparecer: `Datos guardados en Firestore` y `Ideario App listo`.

✅ **Comprobación:** abres TU-DIRECCIÓN y sale **Iniciar sesión con Google**.

---

## ETAPA 6. Cada persona del equipo (5 minutos cada una)

Envíales TU-DIRECCIÓN por WhatsApp. Cada una hace lo que corresponde a su dispositivo:

- **Android:**
  1. Abre la dirección en **Chrome** e inicia sesión con Google.
  2. Pulsa el menú ⋮ → **Instalar app**.
  3. Abre Ideario desde el icono.
- **iPhone o iPad** (iOS 16.4 o posterior):
  1. Abre la dirección en **Safari**.
  2. Pulsa **Compartir → Añadir a pantalla de inicio**.
  3. Abre Ideario **desde el icono** e inicia sesión.
- **PC o Mac:**
  1. Abre la dirección en **Chrome** o **Edge** e inicia sesión.
  2. Pulsa el icono de **instalar** en la barra de direcciones.

Después, todas las personas:

1. Van a **Editar perfil → Activar en este dispositivo → Permitir → Enviar prueba**. Debe llegar una notificación.
2. En **Cargo**, ustedes dos escriben `Diseñador` o `Diseñadora`. Las otras dos pueden dejarlo vacío.

La foto de Google se pone sola.

---

## ETAPA 7. Compartir el cronograma con un cliente

1. En **Marcas**, abre la marca (por ejemplo, Dawa) y despliega el mes.
2. Pulsa **Compartir y sincronizar → Generar enlace para compartir**.
3. Elige qué campos puede editar el cliente (Tema, Observaciones, Copy, Tipo de publicación).
4. Decide si permites comentarios y si el enlace vence en una fecha.
5. Pulsa **Guardar configuración → Copiar enlace** y envíaselo al cliente. Lo abre sin registrarse.
6. Cuando el cliente edita o comenta:
   - lo ves al instante;
   - el botón **Clientes** (arriba, con la campanita) muestra lo que falta por revisar;
   - al equipo le llega una notificación.
7. Desde **Clientes → Responder**, el cliente ve tu respuesta sin recargar la página.
8. Para quitar el acceso, desmarca **Acceso activo** o pulsa **Revocar enlace**.

---

## Tus datos están seguros

- Todo se guarda en **Firestore (Google)**. Aunque Render se reinicie, se actualice o se duerma, los datos siguen ahí. Las sesiones también se guardan, así que nadie tiene que volver a entrar.
- **Copia de seguridad extra:** con la cuenta de administración (el primer correo), abre `TU-DIRECCIÓN/api/backup`. Se descarga un archivo con todos los datos. Guárdalo en tu Drive una vez al mes.
- El plan gratis de Firebase permite 1 GB de datos y 20.000 guardados al día. Un equipo de 4 personas usa una mínima parte.

## Si algo falla

| Qué ves | Qué hacer |
|---|---|
| Google dice "redirect_uri_mismatch" | El URI de la Etapa 4, paso 5 debe ser exactamente TU-DIRECCIÓN + `/auth/google/callback` |
| Te devuelve a la pantalla de login | Ese correo no está en `IDEARIO_TEAM_EMAILS` o en Usuarios de prueba |
| "Esta app no está verificada" | Normal en modo de prueba: pulsa **Continuar** |
| En Logs: "La cuenta de servicio de Firebase no es un JSON válido" | Vuelve a pegar el archivo completo en Secret Files (Etapa 3, paso 5), desde `{` hasta `}` |
| En Logs: "Firestore 403" o "404" | Revisa que creaste la base de datos (Etapa 2, paso 2) en el mismo proyecto |
| La app tarda unos 50 segundos en abrir | Se había dormido; la próxima vez abrirá rápido |
| No llegan notificaciones en iPhone | Abre Ideario desde el icono, no desde Safari |

**Opcional, para más seguridad de que no se duerma:**

1. Crea una cuenta gratis en **cron-job.org**.
2. Pulsa **Create cronjob**.
3. En la URL pon `TU-DIRECCIÓN/api/health` y elige **cada 10 minutos**.

## Para actualizar la app en el futuro

1. En GitHub ve a **Add file → Upload files**, sube los archivos nuevos y pulsa **Commit changes**.
2. Render publica la nueva versión sola en unos minutos.

**Los datos no se tocan.**
