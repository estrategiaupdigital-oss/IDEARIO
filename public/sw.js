// Carcasa de la app guardada en el equipo: abre al instante aunque el servidor esté despertando.
// Siempre se pide la versión nueva en segundo plano; la app avisa con "Actualizar" cuando cambia.
const SHELL = 'ideario-shell-v1'
const shellFile = path => path === '/' || path === '/index.html' || path === '/app.js' || path === '/theme.js' || path === '/controls.js' || path === '/controls.css' || path === '/style.css' ||
  path === '/manifest.webmanifest' || path === '/assistant-robot.webp' || /^\/fonts\/[\w.-]+\.woff2$/.test(path) || /^\/icon-\d+\.png$/.test(path)

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('ideario-shell-') && key !== SHELL) await caches.delete(key)
  await self.clients.claim()
})()))

const offlinePage = () => new Response(
  '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ideario App</title><body style="margin:2rem;font:1rem system-ui;color:#242439;background:#f8f9fc"><main><h1>Ideario App</h1><p>Necesitas conexión para consultar y sincronizar tu espacio de trabajo.</p><button onclick="location.reload()">Volver a intentar</button></main></body></html>',
  { status:503,headers:{ 'Content-Type':'text/html; charset=utf-8' } }
)

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // «Actualizar» precarga la versión del servidor sin reutilizar la copia local.
  if (request.cache === 'reload' && !request.destination) return
  const navigate = request.mode === 'navigate'
  const path = navigate && (url.pathname === '/' || url.pathname === '/index.html') ? '/' : url.pathname
  if (!shellFile(path) || (navigate && path !== '/')) {
    if (navigate) event.respondWith(fetch(request).catch(offlinePage))
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(SHELL)
    const cached = await cache.match(path)
    const network = fetch(navigate ? '/' : request, navigate ? { credentials:'same-origin' } : undefined).then(response => {
      if (response.ok && response.type === 'basic' && !response.redirected) {
        const before = cached?.headers.get('ETag'), after = response.headers.get('ETag')
        cache.put(path,response.clone()).catch(() => {})
        // Código nuevo publicado: la app ofrece "Actualizar" para cargarlo.
        if (cached && before && after && before !== after && ['/','/app.js','/style.css','/controls.css','/theme.js','/controls.js'].includes(path)) {
          self.clients.matchAll({ type:'window' }).then(list => list.forEach(client => client.postMessage('ideario-update')))
        }
      }
      return response
    })
    if (cached) {
      event.waitUntil(network.catch(() => {}))
      return cached
    }
    return network.catch(() => navigate ? offlinePage() : Response.error())
  })())
})

// El aviso del sistema repite la tarjeta del panel de Avisos: motivo (↳), tipo · prioridad · marca y responsables · fecha · estado.
function cardDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return ''
  const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  const shift = days => new Date(local.getTime() + days * 86400000).toISOString().slice(0,10)
  if (day === shift(0)) return 'Hoy'
  if (day === shift(1)) return 'Mañana'
  if (day === shift(-1)) return 'Ayer'
  return new Intl.DateTimeFormat('es',{ day:'numeric',month:'short',timeZone:'UTC' }).format(new Date(day + 'T12:00:00Z'))
}
function cardText(data) {
  const card = data.card
  if (!card || typeof card !== 'object') return data.body || ''
  const sub = card.sub || data.body || ''
  const chips = [card.kind,card.priority && '⚑ ' + card.priority,card.brand].filter(Boolean).join(' · ')
  const day = cardDay(card.due)
  const foot = [(card.people || []).join(', '),day && '📅 ' + day,card.status && '◔ ' + card.status].filter(Boolean).join(' · ')
  return [sub && '↳ ' + sub,chips,foot].filter(Boolean).join('\n')
}

// Enlace de la tarea (edición o recursos) para el botón «Link».
function cardLink(data) {
  try {
    const url = new URL(data.card?.link || '')
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {}
  return ''
}

// Notificaciones push del equipo.
self.addEventListener('push', event => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { body:event.data?.text() } }
  const title = data.title || 'Ideario App'
  const options = {
    body:cardText(data),
    icon:'/icon-192.png?v=ideario',
    badge:'/icon-192.png?v=ideario',
    tag:data.tag,
    renotify:Boolean(data.tag),
    lang:'es',
    actions:[
      ...(data.url?.startsWith('/#brands') ? [{ action:'view',title:'Ver' }] : []),
      ...(cardLink(data) ? [{ action:'link',title:'Link' }] : [])
    ],
    data:{ url:data.url || '/',link:cardLink(data) }
  }
  // Mostrar de inmediato, incluso en Safari sin acciones ni vibración.
  event.waitUntil((async () => {
    let shown = false
    try {
      if (self.Notification?.maxActions === 0) delete options.actions
      try { await self.registration.showNotification(title,options) }
      catch { await self.registration.showNotification(title,{ body:options.body,data:options.data }) }
      shown = true
    } finally {
      if (data.testId) {
        const windows = await self.clients.matchAll({ type:'window',includeUncontrolled:true })
        for (const client of windows) client.postMessage({ type:'push-test',testId:data.testId,shown })
      }
    }
  })())
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  // «Link» abre el enlace de la tarea directamente.
  if (event.action === 'link' && event.notification.data?.link) {
    event.waitUntil(self.clients.openWindow(event.notification.data.link))
    return
  }
  const url = new URL(event.notification.data?.url || '/', self.location.origin)
  if (url.origin !== self.location.origin) return
  const target = url.href
  event.waitUntil(self.clients.matchAll({ type:'window',includeUncontrolled:true }).then(windows => {
    const open = windows.find(client => new URL(client.url).origin === url.origin && new URL(client.url).pathname === '/')
    if (open?.navigate) return open.focus().then(client => client.navigate(target)).catch(() => self.clients.openWindow(target))
    return self.clients.openWindow(target)
  }))
})
