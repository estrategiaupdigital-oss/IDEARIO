# Ideario App en un servidor propio

Necesitas Node.js 22 o posterior. El espacio de trabajo puede ejecutarse sin una cuenta de ChatGPT, Google Cloud ni una clave de IA.

## Contenido del ZIP

- `public/` contiene el código y los recursos de la interfaz web.
- `server.mjs`, `access.mjs`, `accounts.mjs`, `assistant.mjs`, `team.mjs`, `shares.mjs` y `store.mjs` contienen el código del servidor.
- `android/` contiene el código Java, el manifiesto, los recursos y el instalador `Ideario-App.apk`.
- `seed.json` incluye datos de ejemplo para un espacio nuevo. Los datos del espacio activo y las credenciales se guardan en el servidor.

## Arrancar en tu equipo

1. Ejecuta `npm ci`.
2. Copia `.env.example` a `.env`. La dirección inicial es `http://localhost:3000`.
3. Crea la primera cuenta con `npm run cuenta -- admin administradora@ejemplo.com`. Escribe una contraseña de al menos 12 caracteres cuando la terminal la pida.
4. Ejecuta `npm start` y abre la dirección configurada.

Para crear una cuenta del equipo, ejecuta `npm run cuenta -- equipo persona@ejemplo.com`. Solo las cuentas `admin` pueden generar o retirar códigos y QR. Para cambiar una contraseña existente, repite el comando con `--actualizar`. El cambio invalida las sesiones de esa cuenta.

## Publicar para clientes

Usa un alojamiento que ejecute Node.js y tenga almacenamiento persistente. Configura el dominio y HTTPS en el proveedor o el proxy inverso. Establece `IDEARIO_ORIGIN` con la dirección HTTPS exacta que abrirán los usuarios, sin rutas, y mantén `NODE_ENV=production` e `IDEARIO_AUTH=local`. El puerto interno puede seguir siendo `3000`. Ejecuta `npm ci` durante la instalación y `npm start` para iniciar el proceso.

Crea las cuentas en ese servidor con la misma ruta `NEXO_DATA_DIR` que use la aplicación. Si vas a trasladar un espacio existente, detén temporalmente las escrituras durante la copia de datos. La carpeta de datos contiene `workspace.json`, `client-access.json` y `team-accounts.json` cuando existen. Respáldala en privado y mantenla fuera del directorio público. Este despliegue utiliza una sola instancia de Node para las escrituras en JSON. Las sesiones activas se reinician al reiniciar el proceso.

En el cronograma, la administradora puede generar el código y el QR de una marca. Los clientes los usan desde el navegador y conservan acceso a los comentarios de esa marca mientras el código siga vigente.

## Publicar gratis (Render + Firebase)

Para publicar la app gratis, sin tarjeta y con los datos guardados de forma permanente en Firebase Firestore, sigue `PASO-A-PASO.md`.

## Google, sincronización y notificaciones

Para iniciar sesión con Google, ver los cambios al instante y recibir notificaciones en celular, tablet y computador, sigue `GUIA-CONECTIVIDAD.md`. Para compartir el cronograma mensual con un cliente mediante un enlace sin registro, mira el final de `PASO-A-PASO.md`.

## Asistente y Android

Los avisos, recordatorios y gestos funcionan localmente. El enlace a Dot es opcional y solo aparece al configurar `IDEARIO_DOT_URL`.

### Preguntas con Gemini

1. Crea una clave en [Google AI Studio](https://aistudio.google.com/apikey) y limita su uso a la API de Gemini. Revisa la cuota y los posibles costes del proyecto.
2. En las variables privadas del servicio que ejecuta `server.mjs`, configura `IDEARIO_AI_PROVIDER=gemini` y guarda la clave en `GEMINI_API_KEY`. Nunca la incluyas en GitHub ni en los archivos públicos. El modelo predeterminado es `gemini-3.5-flash-lite`. Puedes elegir otro modelo compatible con generateContent mediante `GEMINI_MODEL`.
3. Reinicia el servicio. Abre el chat del robot y haz una pregunta general. Tras una respuesta válida aparecerá «Chat conectado a Gemini».

El servidor comparte con Google hasta 11 mensajes recientes de la conversación de preguntas. No adjunta el espacio de trabajo ni habilita acciones. Los botones de entregas y los gestos se procesan en el dispositivo. No escribas información confidencial en el chat.

Para desactivar la IA externa configura `IDEARIO_AI_PROVIDER=local`. Si no defines el proveedor y existe `GEMINI_API_KEY`, se usa Gemini. El modo anterior de OpenAI requiere `IDEARIO_AI_PROVIDER=openai` y `OPENAI_API_KEY` y sigue incluyendo el contexto de tareas.

Puedes instalar `android/Ideario-App.apk` desde el ZIP o descargarlo añadiendo `?descargar=android` a la dirección de la app. En el primer uso, escribe la dirección HTTPS del servidor en el APK. El espacio se abre en Chrome.
