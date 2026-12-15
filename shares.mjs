// Cronogramas compartidos: un enlace seguro por cliente (marca) y por mes, sin registro ni inicio de sesión.
// El cliente trabaja sobre las mismas tareas del espacio (no hay copias) y solo en los campos autorizados.
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { clientRecipientIds,mentionAudience } from './team.mjs'

const brandKey = value => typeof value === 'string' ? value.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('es') : ''
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/
const monthOf = task => task.planningMonth || (task.publishOn || task.due || '').slice(0,7)
const statusLabels = { todo:'Por hacer', doing:'En progreso', review:'En revisión', done:'Completada' }
// Campos que el cliente puede llegar a editar (la administración decide cuáles en cada enlace).
export const shareFields = {
  title:{ label:'Tema',max:150 },
  notes:{ label:'Observaciones de la pieza',max:2000 },
  copy:{ label:'Copy',max:4000 },
  postType:{ label:'Tipo de publicación',max:60 }
}
const defaultPermissions = { title:true,notes:true,copy:false,postType:false }
const commentKinds = { comment:'Comentario',suggestion:'Sugerencia',change:'Solicitud de cambio' }
const cleanText = (value,max) => typeof value === 'string' ? value.replace(/\r\n?/g,'\n').trim().slice(0,max) : null
const hash = value => createHash('sha256').update(value).digest()

export function createShares({ store,origin,getState,updateWorkspace,comments,isTeam,userFor,readBody,json,events,onActivity }) {
  let data = store.read('client-shares',{})
  data.shares ??= []
  data.activity ??= []
  function commit(update) {
    const draft = structuredClone(data)
    update(draft)
    store.write('client-shares',draft)
    data = draft
  }
  const link = share => `${origin || ''}/c/${share.token}`
  const brandName = (state,key) => state.projects.find(project => brandKey(project.brand) === key)?.brand.trim()
  const shareTasks = (state,share) => {
    const projects = new Set(state.projects.filter(project => brandKey(project.brand) === share.brand).map(project => project.id))
    return state.tasks.filter(task => projects.has(task.project) && monthOf(task) === share.month)
  }
  const statusName = (state,task) => state.taskStatuses?.find(option => option.id === task.statusOption)?.name ?? state.taskStatusNames?.[task.status] ?? statusLabels[task.status] ?? 'Sin estado'
  // Busca el enlace comparando el token en tiempo constante; un enlace desactivado, revocado o vencido no da acceso.
  function shareFor(token) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return
    const wanted = hash(token)
    const share = data.shares.find(entry => timingSafeEqual(hash(entry.token),wanted))
    if (!share || !share.enabled) return
    if (share.expires && share.expires < new Date().toISOString().slice(0,10)) return
    if (!brandName(getState(),share.brand)) return
    return share
  }
  const publicShare = share => share && {
    id:share.id,brand:share.brand,month:share.month,link:link(share),enabled:share.enabled,expires:share.expires || '',
    permissions:share.permissions,comments:share.comments,createdAt:share.createdAt
  }
  function record(entry) {
    const recipients = mentionAudience(entry.value,getState().people)
    const item = { id:randomBytes(9).toString('base64url'),at:new Date().toISOString(),reviewed:false,...entry }
    if (recipients) item.mentionIds = recipients.map(person => person.id)
    commit(draft => {
      draft.activity.push(item)
      if (draft.activity.length > 500) {
        const expired = draft.activity.shift()
        for (const [email,id] of Object.entries(draft.clearedThrough || {})) {
          if (id === expired.id) delete draft.clearedThrough[email]
        }
      }
    })
    events('activity')
    onActivity?.(item)
    return item
  }
  // Cada cuenta puede vaciar su vista sin modificar el historial ni la revisión del equipo.
  const pending = (items = data.activity) => items.filter(entry => !entry.reviewed).length
  function activityFor(after,visible) {
    const start = after ? data.activity.findIndex(entry => entry.id === after) + 1 : 0
    const items = data.activity.slice(start).filter(visible)
    return { pending:pending(items),activity:items.slice(-80).reverse() }
  }
  // Límite sencillo de escrituras por enlace para evitar abusos.
  const hits = new Map()
  function allow(token) {
    const now = Date.now()
    const list = (hits.get(token) || []).filter(time => now - time < 60_000)
    if (list.length >= 60) return false
    list.push(now)
    hits.set(token,list)
    if (hits.size > 2000) hits.delete(hits.keys().next().value)
    return true
  }

  function payload(share) {
    const state = getState()
    const tasks = shareTasks(state,share)
    const ids = new Set(tasks.map(task => task.id))
    const profile = state.brandProfiles?.find(entry => entry.key === share.brand)
    const photo = /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(profile?.photo || '') ? profile.photo : ''
    return {
      brand:brandName(state,share.brand),month:share.month,photo,
      permissions:share.permissions,comments:share.comments,revision:state.revision,commentsVersion:data.commentsVersion || 0,
      fields:Object.fromEntries(Object.entries(shareFields).map(([key,{ label }]) => [key,label])),
      tasks:tasks.sort((a,b) => (a.publishOn || a.due || '9999').localeCompare(b.publishOn || b.due || '9999')).map(task => ({
        id:task.id,title:task.title || '',postType:task.postType || '',format:task.format || '',status:statusName(state,task),
        stage:task.status,notes:task.notes || '',copy:task.copy || '',publishOn:task.publishOn || '',due:task.due || ''
      })),
      thread:comments.list(entry => ids.has(entry.task) && entry.brand === share.brand).map(entry => ({
        task:entry.task,text:entry.text,author:entry.author,team:entry.team,kind:entry.kind || 'comment',at:entry.at
      }))
    }
  }

  async function handle(req,res,url) {
    const path = url.pathname
    // ---- Página pública (sin sesión) ----
    const shared = path.match(/^\/api\/shared\/([A-Za-z0-9_-]{43})(\/[a-z]+)?$/)
    if (shared) {
      const share = shareFor(shared[1])
      if (!share) return json(res,404,{ error:'Este enlace no está disponible. Pide uno nuevo al equipo.' })
      const action = shared[2] || ''
      res.setHeader('X-Robots-Tag','noindex')
      if (action === '' && req.method === 'GET') return json(res,200,payload(share))
      if (action === '/events' && req.method === 'GET') return events.stream(req,res)
      if (req.method !== 'POST') return json(res,405,{})
      if (origin && req.headers.origin !== origin) return json(res,403,{ error:'Origen no autorizado.' })
      if (!allow(share.token)) return json(res,429,{ error:'Demasiados cambios seguidos. Espera un momento.' })
      let body
      try { body = await readBody(req) } catch { return json(res,400,{ error:'Solicitud inválida.' }) }
      const author = cleanText(body.name,60) || 'Cliente'
      const brand = brandName(getState(),share.brand)
      const task = shareTasks(getState(),share).find(entry => entry.id === body.task)
      if (!task) return json(res,404,{ error:'La publicación ya no está en este cronograma.' })
      if (action === '/field') {
        const field = body.field
        if (!Object.hasOwn(shareFields,field) || share.permissions[field] !== true) return json(res,403,{ error:'Este campo no se puede modificar.' })
        const value = cleanText(body.value,shareFields[field].max)
        if (value === null || (field === 'title' && !value)) return json(res,400,{ error:'Escribe un valor válido.' })
        if ((task[field] || '') === value) return json(res,200,payload(share))
        try {
          await updateWorkspace(draft => {
            const current = draft.tasks.find(entry => entry.id === task.id)
            // Se valida otra vez sobre los datos más recientes: la tarea debe seguir en la misma marca y mes.
            const projects = new Set(draft.projects.filter(project => brandKey(project.brand) === share.brand).map(project => project.id))
            if (!current || !projects.has(current.project) || monthOf(current) !== share.month) throw Error('moved')
            current[field] = value
          },{ name:`${author} (${brand})`,client:true })
        } catch {
          return json(res,409,{ error:'La publicación cambió. Recarga la página.' })
        }
        record({ type:'field',brand:share.brand,brandName:brand,month:share.month,task:task.id,taskTitle:field === 'title' ? value : task.title,field,fieldLabel:shareFields[field].label,value,author })
        return json(res,200,payload(share))
      }
      if (action === '/comment') {
        if (!share.comments) return json(res,403,{ error:'Los comentarios están desactivados para este enlace.' })
        const text = cleanText(body.text,1200)
        if (!text) return json(res,400,{ error:'Escribe un comentario de hasta 1200 caracteres.' })
        const kind = Object.hasOwn(commentKinds,body.kind) ? body.kind : 'comment'
        if (comments.list(entry => entry.task === task.id).length >= 300) return json(res,409,{ error:'Esta publicación alcanzó su límite de comentarios.' })
        comments.add({ task:task.id,brand:share.brand,text,author,team:false,kind,at:new Date().toISOString() })
        commit(draft => { draft.commentsVersion = (draft.commentsVersion || 0) + 1 })
        events('comments')
        record({ type:'comment',brand:share.brand,brandName:brand,month:share.month,task:task.id,taskTitle:task.title,kind,kindLabel:commentKinds[kind],value:text,author })
        return json(res,200,payload(share))
      }
      return json(res,404,{})
    }

    // ---- Administración (equipo) ----
    if (!['/api/shares','/api/client-activity'].includes(path)) return false
    if (!isTeam(req)) return json(res,403,{ error:'Acceso reservado al equipo.' })
    if (req.method !== 'GET' && origin && req.headers.origin !== origin) return json(res,403,{ error:'Origen no autorizado.' })
    if (path === '/api/client-activity') {
      const email = userFor(req)?.email?.trim().toLowerCase()
      const state = getState?.()
      const idsForAccount = new Set((state?.people || []).filter(person => email && person.email?.trim().toLowerCase() === email).map(person => person.id))
      const tasks = new Map((state?.tasks || []).map(task => [task.id,task]))
      const visible = entry => {
        const ids = clientRecipientIds(entry,tasks.get(entry.task))
        return !ids || ids.some(id => idsForAccount.has(id))
      }
      const after = () => email ? data.clearedThrough?.[email] : url.searchParams.get('after')
      if (req.method === 'GET') return json(res,200,activityFor(after(),visible))
      if (req.method !== 'POST') return json(res,405,{})
      let body
      try { body = await readBody(req) } catch { return json(res,400,{}) }
      if (body?.action === 'clear') {
        if (!email) return json(res,401,{ error:'Inicia sesión para vaciar los avisos de tu cuenta.' })
        const end = data.activity.findIndex(entry => entry.id === body.through)
        if (end < 0) return json(res,409,{ error:'Actualiza la actividad y vuelve a intentarlo.' })
        if (end > data.activity.findIndex(entry => entry.id === after())) {
          commit(draft => {
            draft.clearedThrough ??= {}
            draft.clearedThrough[email] = body.through
          })
          events('activity')
        }
        return json(res,200,activityFor(after(),visible))
      }
      const ids = Array.isArray(body.ids) ? new Set(body.ids) : null
      commit(draft => {
        for (const entry of draft.activity) {
          if (!visible(entry)) continue
          if (body.all === true || ids?.has(entry.id) || (body.task && entry.task === body.task)) entry.reviewed = true
        }
      })
      events('activity')
      return json(res,200,{ pending:activityFor(after(),visible).pending })
    }
    if (req.method === 'GET') {
      const brand = brandKey(url.searchParams.get('brand'))
      const month = url.searchParams.get('month')
      const share = data.shares.find(entry => entry.brand === brand && entry.month === month)
      return json(res,200,{ share:publicShare(share) || null,fields:Object.fromEntries(Object.entries(shareFields).map(([key,{ label }]) => [key,label])) })
    }
    if (req.method !== 'POST') return json(res,405,{})
    let body
    try { body = await readBody(req) } catch { return json(res,400,{ error:'Solicitud inválida.' }) }
    const brand = brandKey(body.brand)
    const month = body.month
    if (!brandName(getState(),brand) || !monthPattern.test(month || '')) return json(res,400,{ error:'Elige una marca y un mes válidos.' })
    const current = data.shares.find(entry => entry.brand === brand && entry.month === month)
    if (body.action === 'revoke') {
      commit(draft => { draft.shares = draft.shares.filter(entry => !(entry.brand === brand && entry.month === month)) })
      events('share')
      return json(res,200,{ share:null })
    }
    if (body.action === 'create') {
      if (current) return json(res,200,{ share:publicShare(current) })
      const share = {
        id:randomBytes(9).toString('base64url'),token:randomBytes(32).toString('base64url'),brand,month,enabled:true,
        expires:'',permissions:{ ...defaultPermissions },comments:true,createdAt:new Date().toISOString(),
        createdBy:userFor(req)?.email || ''
      }
      commit(draft => draft.shares.push(share))
      return json(res,200,{ share:publicShare(share) })
    }
    if (body.action === 'update') {
      if (!current) return json(res,404,{ error:'Primero genera el enlace.' })
      const expires = typeof body.expires === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.expires) ? body.expires : ''
      const permissions = Object.fromEntries(Object.keys(shareFields).map(key => [key,body.permissions?.[key] === true]))
      commit(draft => {
        const share = draft.shares.find(entry => entry.id === current.id)
        Object.assign(share,{ enabled:body.enabled !== false,comments:body.comments !== false,expires,permissions })
      })
      events('share')
      return json(res,200,{ share:publicShare(data.shares.find(entry => entry.id === current.id)) })
    }
    return json(res,400,{ error:'Acción desconocida.' })
  }

  function markTask(task) {
    if (!data.activity.some(entry => entry.task === task && !entry.reviewed)) return
    commit(draft => { for (const entry of draft.activity) if (entry.task === task) entry.reviewed = true })
    events('activity')
  }
  return { handle,pending,markTask }
}
