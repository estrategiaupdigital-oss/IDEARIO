self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ideario App</title><body style="margin:2rem;font:1rem system-ui;color:#242439;background:#f8f9fc"><main><h1>Ideario App</h1><p>Necesitas conexión para consultar y sincronizar tu espacio de trabajo.</p><button onclick="location.reload()">Volver a intentar</button></main></body></html>',
    { status:503,headers:{ 'Content-Type':'text/html; charset=utf-8' } }
  )))
})

// Notificaciones push del equipo.
self.addEventListener('push', event => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { body:event.data?.text() } }
  event.waitUntil(self.registration.showNotification(data.title || 'Ideario App', {
    body:data.body || '',
    icon:'/icon-192.png?v=ideario',
    badge:'/icon-192.png?v=ideario',
    tag:data.tag,
    renotify:Boolean(data.tag),
    lang:'es',
    data:{ url:data.url || '/' }
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type:'window',includeUncontrolled:true }).then(windows => {
    const open = windows.find(client => new URL(client.url).origin === self.location.origin)
    if (open) return open.focus().then(client => client.navigate ? client.navigate(target).catch(() => client) : client)
    return self.clients.openWindow(target)
  }))
})
