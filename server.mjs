import { createServer } from 'node:http'
import { readFileSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { gzipSync, gunzipSync, brotliCompressSync, constants as zlibConstants } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { handleAssistant } from './assistant.mjs'
import { createAccess } from './access.mjs'
import { createTeam } from './team.mjs'
import { createShares } from './shares.mjs'
import { openStore } from './store.mjs'
import { createImages } from './images.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const storage = process.env.NEXO_DATA_DIR || join(root, 'data')
mkdirSync(storage, { recursive: true })
const store = await openStore(storage)
const read = file => JSON.parse(readFileSync(file, 'utf8'))
let state = store.read('workspace') ?? read(join(root, 'seed.json'))
// Las fotos se guardan aparte: si los datos aún traen fotos en texto, se pasan una sola vez a su enlace.
const images = createImages(store)
if (images.extract(state)) {
  state.revision = (state.revision || 0) + 1
  store.write('workspace', state)
  console.log('Fotos guardadas aparte de los datos.')
}
const team = createTeam(storage,() => state,process.env,store)
const access = createAccess(storage,process.env,fetch,{ store,getState:() => state,onComment:(task,comment,current) => {
  team.commentAdded(task,comment,current)
  team.emit('comments')
  // Cuando el equipo responde en una publicación, sus comentarios de clientes quedan revisados.
  if (comment.team) shares.markTask(task.id)
} })
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/theme.js': ['theme.js', 'text/javascript'],
  '/controls.js': ['controls.js', 'text/javascript'],
  '/controls.css': ['controls.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/sw.js': ['sw.js', 'text/javascript'],
  '/icon-192.png': ['icon-192.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png'],
  '/fonts/dm-sans.woff2': ['fonts/dm-sans.woff2', 'font/woff2'],
  '/fonts/manrope.woff2': ['fonts/manrope.woff2', 'font/woff2'],
  '/fonts/regards.woff2': ['fonts/regards.woff2', 'font/woff2'],
  '/assistant-robot.webp': ['assistant-robot.webp', 'image/webp'],
  '/client-schedule.js': ['client-schedule.js', 'text/javascript'],
  '/client-schedule.css': ['client-schedule.css', 'text/css'],
  '/share.js': ['share.js', 'text/javascript'],
  '/share.css': ['share.css', 'text/css'],
  '/privacidad': ['privacidad.html', 'text/html; charset=utf-8']
}
// Versión de la app: cambia cada vez que se suben archivos nuevos. Las pantallas abiertas la comparan
// y ofrecen "Actualizar" para que nadie se quede con una versión vieja.
const version = createHash('sha256').update(Object.values(files).map(([file]) => {
  try { return readFileSync(join(root,'public',file)) } catch { return '' }
}).join('|')).digest('hex').slice(0,12)
// Archivos de la app: se guardan en memoria ya comprimidos (brotli o gzip) y con huella (ETag).
// Si el navegador ya los tiene, recibe un 304 de pocos bytes en vez de volver a descargarlos.
const staticCache = new Map()
function staticEntry(file) {
  const full = join(root,'public',file)
  const mtime = statSync(full).mtimeMs
  const cached = staticCache.get(file)
  if (cached?.mtime === mtime) return cached
  // La versión viaja con el módulo para poder detectar si aún se está ejecutando una copia en caché.
  const body = file === 'app.js'
    ? Buffer.from(readFileSync(full,'utf8').replace('__IDEARIO_BUILD__',version))
    : readFileSync(full)
  const compressible = /\.(html|css|js|webmanifest|json|svg)$/.test(file)
  const entry = {
    mtime,body,
    etag:'"' + createHash('sha1').update(body).digest('base64url').slice(0,20) + '"',
    br:compressible ? brotliCompressSync(body,{ params:{ [zlibConstants.BROTLI_PARAM_QUALITY]:10 } }) : null,
    gzip:compressible ? gzipSync(body,{ level:9 }) : null
  }
  staticCache.set(file,entry)
  return entry
}
function sendStatic(req,res,file,type) {
  const entry = staticEntry(file)
  const headers = { 'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','ETag':entry.etag,'Vary':'Accept-Encoding' }
  if (req.headers['if-none-match'] === entry.etag) return res.writeHead(304,headers).end()
  const accepted = String(req.headers['accept-encoding'] || '')
  let body = entry.body
  if (entry.br && /\bbr\b/.test(accepted)) { body = entry.br; headers['Content-Encoding'] = 'br' }
  else if (entry.gzip && /\bgzip\b/.test(accepted)) { body = entry.gzip; headers['Content-Encoding'] = 'gzip' }
  headers['Content-Length'] = body.length
  res.writeHead(200,headers).end(req.method === 'HEAD' ? undefined : body)
}
// Respuestas JSON comprimidas cuando valen la pena: en celulares con datos lentos el espacio de trabajo
// llega varias veces más rápido. Las cabeceras extra (por ejemplo ETag) se pasan en el cuarto argumento.
const json = (res, status, value, extra = {}) => {
  let body = Buffer.from(JSON.stringify(value))
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Ideario-Version': version, ...extra }
  const accepted = String(res.req?.headers['accept-encoding'] || '')
  if (body.length > 2048) {
    headers.Vary = 'Accept-Encoding'
    if (/\bbr\b/.test(accepted)) { body = brotliCompressSync(body,{ params:{ [zlibConstants.BROTLI_PARAM_QUALITY]:4,[zlibConstants.BROTLI_PARAM_SIZE_HINT]:body.length } }); headers['Content-Encoding'] = 'br' }
    else if (/\bgzip\b/.test(accepted)) { body = gzipSync(body,{ level:5 }); headers['Content-Encoding'] = 'gzip' }
  }
  headers['Content-Length'] = body.length
  return res.writeHead(status, headers).end(body)
}
// Huella del espacio de trabajo: si el navegador ya tiene esta revisión, recibe un 304 vacío.
const workspaceTag = () => `"w${state.revision}-${version}"`
if (store.kind !== 'firestore' && process.env.RENDER) {
  console.warn('ATENCIÓN: los datos se guardan en archivos del servidor y Render los borra al reiniciar. Configura FIREBASE_SERVICE_ACCOUNT.')
}

// Aplica los cambios enviados con PATCH sobre los datos actuales.
// Listas con id: solo llegan los elementos cambiados y, si cambió el orden (o se agregó o quitó algo), la lista de ids.
function applyWorkspacePatch(base,changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw Error('patch')
  const next = structuredClone(base)
  for (const [key,change] of Object.entries(changes)) {
    if (key === 'revision' || key === '__proto__' || key === 'constructor' || !change || typeof change !== 'object') throw Error('patch')
    if (change.drop === true) { delete next[key]; continue }
    if (Object.hasOwn(change,'set')) { next[key] = change.set; continue }
    const list = Array.isArray(next[key]) ? next[key] : []
    const items = Array.isArray(change.items) ? change.items : []
    const byId = new Map(list.map(item => [item?.id,item]))
    for (const item of items) {
      if (typeof item?.id !== 'string') throw Error('patch')
      byId.set(item.id,item)
    }
    if (Array.isArray(change.order)) {
      next[key] = change.order.map(id => {
        if (!byId.has(id)) throw Error('patch')
        return byId.get(id)
      })
    } else next[key] = list.map(item => byId.get(item?.id) ?? item)
  }
  return next
}

// Guarda un cambio hecho desde el servidor (por ejemplo, desde un cronograma compartido) sobre los mismos datos del panel.
async function updateWorkspace(mutate,actor) {
  const next = structuredClone(state)
  mutate(next)
  images.extract(next)
  next.revision = state.revision + 1
  store.write('workspace', next)
  const previous = state
  state = next
  team.broadcast(state.revision)
  try { team.workspaceChanged(previous,next,actor) } catch (error) { console.error('Notificaciones:',error) }
  return state
}
const publicUrl = process.env.KEEP_AWAKE_URL || process.env.RENDER_EXTERNAL_URL
const events = Object.assign(name => team.emit(name),{ stream:(req,res) => team.stream(req,res) })
const shares = createShares({
  store,origin:access.origin,getState:() => state,updateWorkspace,comments:access.comments,
  isTeam:access.isTeam,userFor:access.userFor,readBody:access.readBody,json,events,
  onActivity:entry => team.clientActivity(entry)
})

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const { pathname:path } = url
  if (path === '/descargas/Ideario-App-Servidor.zip') {
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{ Allow:'GET, HEAD' }).end()
    const encoded = read(join(root,'public','manifest.webmanifest')).ideario_server_zip
    if (!encoded) return res.writeHead(404).end()
    const archive = Buffer.from(encoded,'base64')
    res.writeHead(200,{
      'Content-Type':'application/zip',
      'Content-Disposition':'attachment; filename="Ideario-App-Servidor.zip"',
      'Content-Length':archive.length,
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'
    })
    return res.end(req.method === 'HEAD' ? undefined : archive)
  }
  // Instaladores de la app conectada: APK para Android y .exe para Windows.
  const installer = { '/descargas/Ideario-App.apk':'application/vnd.android.package-archive', '/descargas/Ideario-Windows.zip':'application/zip' }[path]
  if (installer && ['GET','HEAD'].includes(req.method)) {
    let data
    try { data = readFileSync(join(root,'public',path.slice(1))) } catch { return res.writeHead(404).end() }
    res.writeHead(200,{ 'Content-Type':installer,'Content-Disposition':`attachment; filename="${path.split('/').pop()}"`,
      'Content-Length':data.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff' })
    return res.end(req.method === 'HEAD' ? undefined : data)
  }
  if (/^\/c\/[A-Za-z0-9_-]{43}$/.test(path) && req.method === 'GET') {
    res.writeHead(200,{ 'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',
      'X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY' })
    return res.end(readFileSync(join(root,'public','share.html')))
  }
  if (path.startsWith('/img/')) return images.serve(req,res,path) === false ? res.writeHead(404).end() : undefined
  const sharedHandled = await shares.handle(req,res,url)
  if (sharedHandled !== false) return
  const handled = await access.handle(req,res,url,state,json,() => state)
  if (handled !== false) return
  if (path === '/api/workspace' || path === '/api/assistant') {
    if (!access.isTeam(req)) return json(res,403,{ error:'Acceso reservado al equipo.' })
    if (req.method !== 'GET' && !access.allowsMutation(req)) return json(res,403,{ error:'Origen no autorizado.' })
  }
  if (path === '/api/events' || path === '/api/team-notes' || path === '/api/inbox' || path.startsWith('/api/push/')) {
    if (!access.isTeam(req)) return json(res,403,{ error:'Acceso reservado al equipo.' })
    if (req.method !== 'GET' && !access.allowsMutation(req)) return json(res,403,{ error:'Origen no autorizado.' })
    const teamHandled = await team.handle(req,res,path,access.userFor(req),json,access.readBody)
    if (teamHandled !== false) return
  }
  if (path === '/api/assistant') return handleAssistant(req,res,state,json)
  if (path === '/api/workspace') {
    if (req.method === 'GET') {
      const tag = workspaceTag()
      if (req.headers['if-none-match'] === tag) return res.writeHead(304,{ 'ETag':tag,'Cache-Control':'no-store','X-Ideario-Version':version }).end()
      return json(res, 200, state, { ETag:tag })
    }
    if (req.method !== 'PUT' && req.method !== 'PATCH') return json(res, 405, {})
    if (!req.headers['content-type']?.startsWith('application/json')) return json(res, 415, {})
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 8_000_000) return json(res, 413, {})
        chunks.push(chunk)
      }
      let raw = Buffer.concat(chunks)
      // El celular puede enviar los cambios comprimidos (gzip) para subirlos más rápido.
      if (req.headers['content-encoding'] === 'gzip') {
        try { raw = gunzipSync(raw,{ maxOutputLength:8_000_000 }) }
        catch (error) { return json(res, error?.code === 'ERR_BUFFER_TOO_LARGE' ? 413 : 400, {}) }
      }
      else if (req.headers['content-encoding'] && req.headers['content-encoding'] !== 'identity') return json(res, 415, {})
      // PATCH: el celular envía solo lo que cambió y una huella del resultado completo para comprobarlo.
      const patch = req.method === 'PATCH' ? JSON.parse(raw) : null
      if (patch && patch.revision !== state.revision) return json(res, 409, state)
      let next
      if (patch) {
        try { next = applyWorkspacePatch(state,patch.changes) } catch { return json(res, 422, {}) }
        if (typeof patch.hash !== 'string' || createHash('sha256').update(JSON.stringify(next)).digest('hex') !== patch.hash) return json(res, 422, {})
      } else next = JSON.parse(raw)
      if (!['tasks', 'pages', 'people', 'projects'].every(key => Array.isArray(next?.[key]))) {
        return json(res, 400, {})
      }
      if (next.revision !== state.revision) return json(res, 409, state)
      // Los correos del Equipo dan acceso a la app: solo la administración los cambia.
      // Cualquier integrante puede, eso sí, enlazar su propio correo a su tarjeta.
      if (!access.isAdmin(req) && access.mode !== 'preview') {
        const before = access.peopleEmails(state), after = access.peopleEmails(next)
        const own = access.userFor(req)?.email
        const removed = [...before].some(email => !after.has(email))
        const added = [...after].some(email => !before.has(email) && email !== own)
        if (removed || added) return json(res, 403, { error:'Solo la administración puede agregar, cambiar o quitar correos del Equipo.' })
        // El permiso para compartir el QR con clientes también lo da o lo quita solo la administración.
        const sharing = list => JSON.stringify((list || []).filter(person => person?.canShareClients === true).map(person => person.id).sort())
        if (sharing(state.people) !== sharing(next.people)) return json(res, 403, { error:'Solo la administración puede dar o quitar el permiso de compartir con clientes.' })
      }
      const newImages = images.extract(next)
      next.revision++
      store.write('workspace', next)
      const previous = state
      state = next
      // Si el celular ya tiene exactamente estos datos, basta con confirmar la revisión.
      if (patch && !newImages && !raw.includes('"data:image/')) json(res, 200, { revision:state.revision }, { ETag:workspaceTag() })
      else json(res, 200, state, { ETag:workspaceTag() })
      team.broadcast(state.revision)
      try { team.workspaceChanged(previous,next,access.userFor(req)) } catch (error) { console.error('Notificaciones:',error) }
      return
    } catch (error) {
      return json(res, error instanceof SyntaxError ? 400 : 500, {})
    }
  }
  if (path === '/api/health') return json(res, 200, { ok:true })
  // Estado de la conexión (solo administración): qué está funcionando y qué falta configurar.
  if (path === '/api/status' && req.method === 'GET') {
    if (!access.isAdmin(req)) return json(res, 403, { error:'Solo la administración puede ver el estado.' })
    const stats = team.stats()
    return json(res, 200, {
      version, origin:access.origin, storage:store.kind, login:access.mode,
      render:Boolean(process.env.RENDER), keepAwake:Boolean(publicUrl && process.env.KEEP_AWAKE !== 'no'),
      live:stats.live, vapidFixed:stats.vapidFixed, fcm:stats.fcm, androidDevices:stats.androidDevices,
      team:access.directory(state).map(entry => ({ ...entry, devices:stats.devices[entry.email] || 0 })),
      peopleWithoutEmail:state.people.filter(person => !person.email?.trim()).map(person => person.name || 'Sin nombre')
    })
  }
  // Permite que la app de Android (Ideario-App.apk) abra este servidor a pantalla completa, sin barra del navegador.
  if (path === '/.well-known/assetlinks.json') {
    const fingerprints = (process.env.IDEARIO_ANDROID_FINGERPRINTS || '8E:D2:FF:FD:6C:B2:15:B4:E8:B2:F3:6C:E0:5E:93:83:DC:24:47:87:AE:C7:56:08:19:52:56:8C:E7:8D:F6:00')
      .split(',').map(value => value.trim()).filter(Boolean)
    return json(res, 200, [{ relation:['delegate_permission/common.handle_all_urls'],
      target:{ namespace:'android_app', package_name:'app.ideario.workspace', sha256_cert_fingerprints:fingerprints } }])
  }
  // Copia de seguridad de todos los datos (solo administración): se descarga como un archivo JSON.
  if (path === '/api/backup' && req.method === 'GET') {
    if (!access.isAdmin(req)) return json(res, 403, { error:'Solo la administración puede descargar la copia.' })
    const backup = { creada:new Date().toISOString(), almacenamiento:store.kind }
    for (const name of ['workspace','team-notes','client-access','client-shares','push-subscriptions','notification-log','notification-inbox','images']) backup[name] = store.read(name)
    res.writeHead(200, { 'Content-Type':'application/json', 'Cache-Control':'no-store',
      'Content-Disposition':`attachment; filename="ideario-copia-${new Date().toISOString().slice(0,10)}.json"` })
    return res.end(JSON.stringify(backup))
  }
  if (!Object.hasOwn(files, path)) return res.writeHead(404).end()
  const [file, type] = files[path]
  if (!existsSync(join(root,'public',file))) return res.writeHead(404).end()
  sendStatic(req,res,file,type)
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Ideario App listo'))

// En Render gratis el servidor se duerme tras 15 minutos sin visitas: se visita a sí mismo para seguir
// despierto y poder enviar notificaciones y avisos programados.
if (publicUrl && process.env.KEEP_AWAKE !== 'no') {
  setInterval(() => fetch(new URL('/api/health', publicUrl), { signal:AbortSignal.timeout(20000) }).catch(() => {}), 10 * 60_000).unref()
}
// Antes de apagarse, termina de guardar los cambios pendientes.
for (const signal of ['SIGTERM','SIGINT']) {
  process.once(signal, async () => {
    await Promise.race([store.flush(), new Promise(resolve => setTimeout(resolve, 20000))])
    process.exit(0)
  })
}
