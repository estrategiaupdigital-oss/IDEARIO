// Vista previa sin servidor: simula la API de Ideario dentro del teléfono.
// Solo se incluye en el APK de vista previa; la app original no cambia.
window.IDEARIO_PREVIEW = true;
(() => {
  const KEY = 'ideario-preview-workspace'
  const COMMENTS = 'ideario-preview-comments'
  const realFetch = window.fetch.bind(window)
  const reply = (status, value) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
  const load = async () => {
    const saved = localStorage.getItem(KEY)
    if (saved) return JSON.parse(saved)
    const seed = window.IDEARIO_SEED || await (await realFetch('/seed.json')).json()
    localStorage.setItem(KEY, JSON.stringify(seed))
    return seed
  }
  const readComments = () => { try { return JSON.parse(localStorage.getItem(COMMENTS)) || {} } catch { return {} } }

  window.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href)
    const method = (options.method || 'GET').toUpperCase()
    // En Windows (file:///C:/...) la ruta incluye la letra de unidad: se quita.
    const path = url.pathname.replace(/^\/[A-Za-z]:(?=\/)/, '')
    if (!path.startsWith('/api/')) return realFetch(input, options)

    if (path === '/api/session') return reply(200, { mode: 'preview', role: 'team', admin: true })
    if (path === '/api/workspace') {
      const state = await load()
      if (method === 'GET') return reply(200, state)
      if (method === 'PUT') {
        const next = JSON.parse(options.body)
        if (next.revision !== state.revision) return reply(409, state)
        next.revision++
        localStorage.setItem(KEY, JSON.stringify(next))
        return reply(200, next)
      }
      return reply(405, {})
    }
    if (path === '/api/assistant') {
      if (method === 'GET') return reply(200, { enabled: false })
      return reply(503, { error: 'El chat de IA no está disponible en la vista previa.' })
    }
    if (path === '/api/task-comments') {
      const all = readComments()
      if (method === 'POST') {
        const body = JSON.parse(options.body)
        const list = all[body.task] ||= []
        list.push({ author: 'Equipo', team: true, at: new Date().toISOString(), text: String(body.text).trim().slice(0, 1200) })
        localStorage.setItem(COMMENTS, JSON.stringify(all))
        return reply(200, { comments: list })
      }
      return reply(200, { comments: all[url.searchParams.get('task')] || [] })
    }
    if (path === '/api/logout') return reply(200, { ok: true })
    return reply(403, { error: 'Esta función necesita el servidor y no está disponible en la vista previa.' })
  }

  if ('serviceWorker' in navigator) {
    try { navigator.serviceWorker.register = () => Promise.resolve() } catch {}
  }
})()
