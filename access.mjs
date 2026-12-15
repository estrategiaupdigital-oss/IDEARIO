import { createHash, randomBytes } from 'node:crypto'
import { fileStore } from './store.mjs'
import qrcode from 'qrcode-generator'
import { accountEmail, validAccountEmail, validAccountPassword, readAccounts, accountPasswordMatches } from './accounts.mjs'

const brandKey = value => typeof value === 'string' ? value.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('es') : ''
const randomToken = () => randomBytes(32).toString('base64url')
const accessCode = () => Array.from(randomBytes(16),byte => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[byte & 31]).join('')
const normalizeCode = value => typeof value === 'string' ? value.replace(/[\s-]/g,'').toUpperCase() : ''
const hashCode = code => createHash('sha256').update(code).digest('hex')
const inviteLifetime = 30 * 86_400_000
const statusLabels = { todo:'Por hacer', doing:'En progreso', review:'En revisión', done:'Completada' }

function originFrom(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))) return url.origin
  } catch {}
  return ''
}

function readCookie(req,name) {
  return (req.headers.cookie || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(name + '='))?.slice(name.length + 1)
}

async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw Error('Solicitud inválida.')
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > 8192) throw Error('La solicitud es demasiado larga.')
    chunks.push(chunk)
  }
  const body = JSON.parse(Buffer.concat(chunks))
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('Solicitud inválida.')
  return body
}

export function createAccess(storage,env = process.env,googleFetch = fetch,hooks = {}) {
  const origin = originFrom(env.IDEARIO_ORIGIN)
  const clientId = env.GOOGLE_CLIENT_ID?.trim()
  const secret = env.GOOGLE_CLIENT_SECRET?.trim()
  const teamEmails = new Set((env.IDEARIO_TEAM_EMAILS || '').split(',').map(accountEmail).filter(validAccountEmail))
  const adminEmails = new Set(env.IDEARIO_ADMIN_EMAILS
    ? env.IDEARIO_ADMIN_EMAILS.split(',').map(accountEmail).filter(email => teamEmails.has(email))
    : [...teamEmails].slice(0,1))
  // Quién puede entrar: las cuentas de administración (IDEARIO_TEAM_EMAILS) más cada correo de Google
  // escrito en una tarjeta del Equipo. Así se agrega o se quita a alguien desde la app, sin tocar Render.
  const getState = hooks.getState || (() => ({ people:[] }))
  const peopleEmails = state => new Set((state?.people || []).map(person => accountEmail(person?.email)).filter(validAccountEmail))
  // La administración puede autorizar a integrantes a compartir el código y QR de clientes.
  const canShare = user => Boolean(user?.email) && (getState()?.people || []).some(person => person?.canShareClients === true && accountEmail(person?.email) === accountEmail(user.email))
  const isMember = email => Boolean(email) && (teamEmails.has(email) || peopleEmails(getState()).has(email))
  const localAccounts = readAccounts(storage)
  const localRequested = env.IDEARIO_AUTH === 'local' || (!env.IDEARIO_AUTH && localAccounts.length > 0)
  const google = !localRequested && Boolean(origin && clientId && secret && teamEmails.size)
  const local = localRequested && Boolean(origin && localAccounts.some(account => account.role === 'admin'))
  const configured = local || google
  const requested = localRequested || env.NODE_ENV === 'production' || Boolean(env.IDEARIO_AUTH || env.IDEARIO_ORIGIN || clientId || secret || env.IDEARIO_TEAM_EMAILS)
  const mode = local ? 'local' : google ? 'google' : requested ? 'setup' : 'preview'
  let dotUrl
  try {
    const url = new URL(env.IDEARIO_DOT_URL)
    if (url.origin === 'https://chatgpt.com' && url.pathname.startsWith('/dots/')) dotUrl = url.href
  } catch {}
  const callback = origin + '/auth/google/callback'
  const cookie = (name,value,age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${origin.startsWith('https:') ? '; Secure' : ''}`
  const redirect = (res,location,setCookies = []) => res.writeHead(303,{
    Location:location,'Set-Cookie':setCookies,'Cache-Control':'no-store'
  }).end()

  const store = hooks.store || fileStore(storage)
  // Las sesiones se guardan para que nadie tenga que volver a entrar cuando el servidor se reinicia.
  class StoredMap extends Map {
    #timer
    save() {
      clearTimeout(this.#timer)
      this.#timer = setTimeout(() => store.write('sessions',[...this].filter(([,record]) => record.expires > Date.now())),1000)
    }
    set(key,value) { super.set(key,value); if (this.ready) this.save(); return this }
    delete(key) { const removed = super.delete(key); if (removed) this.save(); return removed }
  }
  const sessions = new StoredMap(Array.isArray(store.read('sessions')) ? store.read('sessions') : [])
  sessions.ready = true
  const pending = new Map()
  // Códigos de un solo uso para pasar la sesión del navegador a la app de Android.
  const appCodes = new Map()
  const loginAttempts = new Map()
  let access = store.read('client-access',{ comments:[] })
  access.invites ??= []
  function commit(update) {
    const draft = structuredClone(access)
    update(draft)
    store.write('client-access',draft)
    access = draft
  }

  const getCurrent = (map,key) => {
    const record = map.get(key)
    if (record?.expires > Date.now()) return record
    map.delete(key)
  }
  function prune(map,limit) {
    for (const [key,record] of map) if (record.expires <= Date.now()) map.delete(key)
    while (map.size >= limit) map.delete(map.keys().next().value)
  }
  const findAccount = email => readAccounts(storage).find(account => account.email === email)
  function userFor(req) {
    const session = getCurrent(sessions,readCookie(req,'ideario_session'))
    if (session?.accountVersion) {
      const account = findAccount(session.user.email)
      if (!account || account.salt !== session.accountVersion) return
    }
    return session?.user
  }
  const isTeam = req => {
    const user = userFor(req)
    return mode === 'preview' || (local && user?.team === true) || (google && isMember(user?.email))
  }
  const isAdmin = user => local ? user?.admin === true : adminEmails.has(user?.email)
  function allowLoginAttempt(key,limit) {
    const current = getCurrent(loginAttempts,key)
    if (current) {
      if (current.attempts >= limit) return false
      current.attempts++
    } else {
      prune(loginAttempts,4000)
      loginAttempts.set(key,{ attempts:1,expires:Date.now() + 10 * 60_000 })
    }
    return true
  }
  const inviteBrand = (invite,state) => invite?.expires > Date.now() && state.projects.find(project =>
    invite.projectIds.includes(project.id) && brandKey(project.brand) === invite.brand
  )?.brand.trim()
  function allowedBrands(user,state) {
    const invite = user?.invite && access.invites.find(entry => entry.id === user.invite)
    const name = inviteBrand(invite,state)
    return name ? [{ key:invite.brand,name }] : []
  }

  async function handle(req,res,url,state,json,getState = () => state) {
    const path = url.pathname
    if (path === '/api/session' && req.method === 'GET') {
      const user = userFor(req)
      const role = isTeam(req) ? 'team' : allowedBrands(user,state).length ? 'client' : 'guest'
      return json(res,200,{ mode,role,user:user ? { name:user.name,email:user.email,photo:user.picture ? createHash('sha256').update(user.picture).digest('hex').slice(0,16) : undefined } : undefined,admin:isAdmin(user),dotUrl:role === 'team' ? dotUrl : undefined })
    }
    if (path === '/api/team-login' && req.method === 'POST') {
      if (!local || req.headers.origin !== origin) return json(res,403,{ error:'Acceso no autorizado.' })
      try {
        const body = await readBody(req)
        const email = accountEmail(body.email)
        if (!validAccountEmail(email) || !validAccountPassword(body.password)) return json(res,401,{ error:'Correo o contraseña incorrectos.' })
        const address = req.socket.remoteAddress || 'unknown'
        const key = `account:${address}:${email}`
        if (!allowLoginAttempt(`address:${address}`,80) || !allowLoginAttempt(key,8)) {
          return json(res,429,{ error:'Demasiados intentos. Prueba de nuevo en unos minutos.' })
        }
        const account = findAccount(email)
        if (!await accountPasswordMatches(account,body.password)) return json(res,401,{ error:'Correo o contraseña incorrectos.' })
        loginAttempts.delete(key)
        prune(sessions,2000)
        sessions.delete(readCookie(req,'ideario_session'))
        const session = randomToken()
        const user = { email,name:email,team:true,admin:account.role === 'admin' }
        sessions.set(session,{ user,accountVersion:account.salt,expires:Date.now() + 43_200_000 })
        res.setHeader('Set-Cookie',cookie('ideario_session',session,43200))
        return json(res,200,{ ok:true })
      } catch {
        return json(res,400,{ error:'No se pudo iniciar sesión.' })
      }
    }

    if (path === '/auth/google' && req.method === 'GET') {
      if (!google) return redirect(res,'/?login=config')
      prune(pending,1000)
      const key = randomToken()
      const verifier = randomToken()
      pending.set(key,{ verifier,app:url.searchParams.get('app') === '1',expires:Date.now() + 600_000 })
      const destination = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      destination.search = new URLSearchParams({
        client_id:clientId,redirect_uri:callback,response_type:'code',scope:'openid email profile',
        state:key,code_challenge:createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method:'S256',prompt:'select_account'
      }).toString()
      return redirect(res,destination.href,[cookie('ideario_oauth',key,600)])
    }
    if (path === '/auth/google/callback' && req.method === 'GET') {
      const key = url.searchParams.get('state')
      const code = url.searchParams.get('code')
      const flow = google && key && key === readCookie(req,'ideario_oauth') ? getCurrent(pending,key) : null
      const expiredCookie = cookie('ideario_oauth','',0)
      if (!flow || !code) return redirect(res,'/?login=failed',[expiredCookie])
      pending.delete(key)
      try {
        const result = await googleFetch('https://oauth2.googleapis.com/token',{
          method:'POST',body:new URLSearchParams({
            client_id:clientId,client_secret:secret,grant_type:'authorization_code',redirect_uri:callback,
            code,code_verifier:flow.verifier
          }),signal:AbortSignal.timeout(10000)
        })
        if (!result.ok) throw Error()
        const { access_token:token } = await result.json()
        if (typeof token !== 'string' || !token) throw Error()
        const info = await googleFetch('https://openidconnect.googleapis.com/v1/userinfo',{
          headers:{ Authorization:`Bearer ${token}` },signal:AbortSignal.timeout(10000)
        })
        if (!info.ok) throw Error()
        const profile = await info.json()
        const email = accountEmail(profile.email)
        if (profile.email_verified !== true || !profile.sub || !isMember(email)) {
          return redirect(res,'/?login=unauthorized',[expiredCookie])
        }
        prune(sessions,2000)
        sessions.delete(readCookie(req,'ideario_session'))
        const session = randomToken()
        const user = { email,name:typeof profile.name === 'string' && profile.name.trim() ? profile.name.trim().slice(0,100) : email }
        // Foto de la cuenta de Google: la app la usa para actualizar el perfil y el Equipo.
        try {
          const picture = new URL(profile.picture)
          if (picture.protocol === 'https:' && picture.hostname.endsWith('.googleusercontent.com')) user.picture = picture.href
        } catch {}
        if (flow.app) {
          // Viene de la app de Android: se vuelve a la app con un código que ella cambia por la sesión.
          prune(appCodes,500)
          const code = randomToken()
          appCodes.set(code,{ user,expires:Date.now() + 120_000 })
          const intent = `intent://login?code=${code}#Intent;scheme=ideario;package=app.ideario.workspace;end`
          res.writeHead(200,{ 'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Set-Cookie':[expiredCookie],
            'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff' })
          return res.end(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volviendo a Ideario App</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c10;color:#f2f3f7;font:16px system-ui;text-align:center">
<main style="padding:28px"><h1 style="font-size:22px">Listo, ${user.name.replace(/[<>&"]/g,'')}</h1><p style="color:#b4b9c6">Volviendo a Ideario App…</p>
<a href="${intent}" style="display:inline-block;margin-top:12px;padding:13px 22px;border-radius:12px;background:#ffc800;color:#111;font-weight:700;text-decoration:none">Abrir Ideario App</a></main>
<script>location.href=${JSON.stringify(intent)}</script></body></html>`)
        }
        sessions.set(session,{ user,expires:Date.now() + 43_200_000 })
        return redirect(res,'/',[expiredCookie,cookie('ideario_session',session,43200)])
      } catch {
        return redirect(res,'/?login=failed',[expiredCookie])
      }
    }

    if (path === '/auth/app' && req.method === 'GET') {
      const code = url.searchParams.get('code') || ''
      const entry = getCurrent(appCodes,code)
      appCodes.delete(code)
      if (!entry || !isMember(entry.user.email)) return redirect(res,'/?login=failed')
      prune(sessions,2000)
      sessions.delete(readCookie(req,'ideario_session'))
      const session = randomToken()
      sessions.set(session,{ user:entry.user,expires:Date.now() + 30 * 86_400_000 })
      return redirect(res,'/',[cookie('ideario_session',session,30 * 86400)])
    }
    if (path === '/api/profile-photo' && req.method === 'GET') {
      const user = userFor(req)
      if (!user?.picture) return json(res,404,{})
      try {
        // Pide la foto en 512 px (las URL de Google terminan en "=s96-c").
        const result = await googleFetch(user.picture.replace(/=s\d+(-c)?$/,'=s512-c'),{ signal:AbortSignal.timeout(10000) })
        const type = result.headers.get('content-type') || ''
        if (!result.ok || !type.startsWith('image/')) throw Error()
        const image = Buffer.from(await result.arrayBuffer())
        if (image.length > 5_000_000) throw Error()
        res.writeHead(200,{ 'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff' })
        return res.end(image)
      } catch {
        return json(res,502,{})
      }
    }

    if (path === '/api/logout' && req.method === 'POST') {
      if (!configured || req.headers.origin !== origin) return json(res,403,{ error:'Acceso no autorizado.' })
      sessions.delete(readCookie(req,'ideario_session'))
      res.setHeader('Set-Cookie',cookie('ideario_session','',0))
      return json(res,200,{ ok:true })
    }
    if (!['/api/brand-access','/api/client-login','/api/client-schedule','/api/task-comments'].includes(path)) return false
    if (!configured) return json(res,503,{ error:'El portal de clientes aún no está configurado.' })
    if (req.method !== 'GET' && req.headers.origin !== origin) return json(res,403,{ error:'Acceso no autorizado.' })

    try {
      if (path === '/api/client-login') {
        if (req.method !== 'POST') return json(res,405,{})
        const body = await readBody(req)
        const code = normalizeCode(body.code)
        const invite = /^[2-9A-HJ-NP-Z]{16}$/.test(code) && access.invites.find(entry => entry.hash === hashCode(code))
        const name = inviteBrand(invite,getState())
        if (!name) return json(res,403,{ error:'El código es inválido, venció o fue retirado.' })
        const clientName = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g,' ').slice(0,60) : ''
        prune(sessions,2000)
        sessions.delete(readCookie(req,'ideario_session'))
        const session = randomToken()
        const age = Math.min(43200,Math.ceil((invite.expires - Date.now()) / 1000))
        sessions.set(session,{ user:{ name:clientName || `Cliente de ${name}`,invite:invite.id },expires:Date.now() + age * 1000 })
        res.setHeader('Set-Cookie',cookie('ideario_session',session,age))
        return json(res,200,{ ok:true })
      }
      const user = userFor(req)
      if (!user) return json(res,401,{ error:'Inicia sesión para continuar.' })
      const brands = allowedBrands(user,state)
      if (path === '/api/brand-access') {
        if (!isAdmin(user) && !canShare(user)) return json(res,403,{ error:'Solo la administración o quien ella autorice puede compartir el acceso de clientes.' })
        if (req.method === 'GET') {
          const brand = brandKey(url.searchParams.get('brand'))
          const invite = access.invites.find(entry => entry.brand === brand)
          return json(res,200,{ expires:inviteBrand(invite,state) ? new Date(invite.expires).toISOString() : null })
        }
        if (!['POST','DELETE'].includes(req.method)) return json(res,405,{})
        const body = await readBody(req)
        const brand = brandKey(body.brand)
        const projectIds = getState().projects.filter(project => brandKey(project.brand) === brand).map(project => project.id)
        if (!brand || (req.method === 'POST' && !projectIds.length)) {
          return json(res,400,{ error:'Selecciona una marca para gestionar el acceso.' })
        }
        if (req.method === 'DELETE') {
          commit(draft => { draft.invites = draft.invites.filter(entry => entry.brand !== brand) })
          return json(res,200,{ expires:null })
        }
        const previous = access.invites.find(entry => entry.brand === brand)
        if (inviteBrand(previous,getState()) && body.replace !== true) return json(res,409,{ error:'Esta marca ya tiene un código activo.' })
        const code = accessCode()
        const link = new URL('/?cliente=1',origin)
        link.hash = new URLSearchParams({ acceso:code }).toString()
        const qr = qrcode(0,'M')
        qr.addData(link.href)
        qr.make()
        const qrImage = 'data:image/svg+xml;base64,' + Buffer.from(qr.createSvgTag(5,20)).toString('base64')
        const expires = Date.now() + inviteLifetime
        commit(draft => {
          draft.invites = draft.invites.filter(entry => entry.brand !== brand && entry.expires > Date.now())
          draft.invites.push({ id:randomToken(),brand,projectIds,hash:hashCode(code),expires })
        })
        return json(res,200,{ code:code.match(/.{4}/g).join('-'),link:link.href,qrImage,expires:new Date(expires).toISOString() })
      }

      if (path === '/api/client-schedule') {
        if (req.method !== 'GET') return json(res,405,{})
        if (!brands.length) return json(res,403,{ error:'El acceso a la marca ya no está disponible. Solicita un código nuevo.' })
        const requestedBrand = url.searchParams.get('brand')
        const selected = requestedBrand === null ? brands[0] : brands.find(brand => brand.key === requestedBrand)
        if (!selected) return json(res,403,{ error:'Tu cuenta no tiene acceso a esta marca.' })
        const projects = new Set(state.projects.filter(project => brandKey(project.brand) === selected.key).map(project => project.id))
        const tasks = state.tasks.filter(task => projects.has(task.project)).map(task => ({
          id:task.id,title:task.title,due:task.due,publishOn:task.publishOn,format:task.format,
          postType:task.postType || '',copy:task.copy || '',notes:task.notes || '',references:task.references || '',
          observations:access.comments.filter(comment => comment.task === task.id && comment.brand === selected.key && !comment.team && comment.kind === 'observation').map(({ text,author,at }) => ({ text,author,at })),
          status:state.taskStatuses?.find(option => option.id === task.statusOption)?.name ?? (Object.hasOwn(statusLabels,task.status) ? state.taskStatusNames?.[task.status] || statusLabels[task.status] : 'Sin estado')
        }))
        return json(res,200,{ brands,selected,tasks })
      }

      if (!['GET','POST'].includes(req.method)) return json(res,405,{})
      const body = req.method === 'POST' ? await readBody(req) : null
      const taskId = body ? body.task : url.searchParams.get('task')
      const current = getState()
      const task = current.tasks.find(entry => entry.id === taskId)
      const brand = brandKey(current.projects.find(project => project.id === task?.project)?.brand)
      const team = isTeam(req)
      if (!brand || (!team && !allowedBrands(user,current).some(entry => entry.key === brand))) {
        return json(res,404,{ error:'No se encontró la tarea.' })
      }
      const comments = access.comments.filter(comment => comment.task === taskId && comment.brand === brand)
      if (body) {
        const text = typeof body.text === 'string' ? body.text.trim() : ''
        if (!text || text.length > 1200) return json(res,400,{ error:'Escribe un comentario de hasta 1200 caracteres.' })
        if (comments.length >= 300) return json(res,409,{ error:'Este hilo alcanzó su límite de comentarios.' })
        const comment = { task:taskId,brand,text,author:user.name,team,at:new Date().toISOString() }
        if (!team && body.kind === 'observation') comment.kind = 'observation'
        commit(draft => draft.comments.push(comment))
        comments.push(comment)
        hooks.onComment?.(task,{ ...comment,email:user.email },current)
      }
      return json(res,200,{ comments:comments.map(({ text,author,team,kind,at }) => ({ text,author,team,kind,at })) })
    } catch {
      return json(res,400,{ error:'No se pudo completar la solicitud.' })
    }
  }

  const comments = {
    list:filter => access.comments.filter(filter),
    add:comment => commit(draft => draft.comments.push(comment))
  }
  // Lista del equipo con su origen, para el panel de estado.
  function directory(state) {
    const fromPeople = peopleEmails(state)
    const emails = [...new Set([...teamEmails,...fromPeople])]
    return emails.map(email => ({
      email,admin:adminEmails.has(email),
      name:state.people.find(person => accountEmail(person?.email) === email)?.name || '',
      inTeam:fromPeople.has(email)
    }))
  }
  return { mode,directory,peopleEmails,isAdminUser:isAdmin,handle,isTeam,isAdmin:req => isTeam(req) && (mode === 'preview' || isAdmin(userFor(req))),userFor,readBody,comments,origin,allowsMutation:req => mode === 'preview' || req.headers.origin === origin }
}
