// Conectividad del equipo: sincronización en vivo (SSE) y notificaciones push (Web Push).
import { randomUUID } from 'node:crypto'
import { fileStore } from './store.mjs'
import webpush from 'web-push'
import { createFcm } from './fcm.mjs'

const statusLabels = { todo:'Por hacer', doing:'En progreso', review:'En revisión', done:'Completada' }
const plain = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim()
const isDesigner = person => /disen|design/.test(plain(person?.role))
// Las revisoras reciben enlaces y confirmaciones de cierre incluso sin estar asignadas.
const isReviewer = person => /^(?:maria|mari|veronica)(?:\s|$)/.test(plain(person?.name))
function reviewLink(task) {
  if (typeof task?.editLink !== 'string' || !task.editLink.trim()) return ''
  try {
    const url = new URL(task.editLink)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {}
  return ''
}
// Enlace que abre el botón «Link» del aviso: primero el de edición (revisión), si no, el de recursos.
function taskLinkOf(task) {
  if (reviewLink(task)) return reviewLink(task)
  if (typeof task?.resourceLink !== 'string' || !task.resourceLink.trim()) return ''
  try {
    const url = new URL(task.resourceLink)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {}
  return ''
}
const assigneeIds = task => Array.isArray(task?.people) ? task.people : task?.person ? [task.person] : []
// Los comentarios generales de una tarea sin asignar siguen en la bandeja del equipo.
export function clientRecipientIds(entry,task) {
  if (entry.mentionIds) return entry.mentionIds
  if (entry.task && !task) return []
  const ids = assigneeIds(task)
  return ids.length ? ids : null
}
const statusName = (state,task) => state.taskStatuses?.find(option => option.id === task.statusOption)?.name ?? state.taskStatusNames?.[task.status] ?? statusLabels[task.status] ?? 'Sin estado'
const fieldLabels = {
  title:'nombre', description:'descripción', copy:'copy', references:'referentes', due:'fecha de entrega',
  publishOn:'fecha de publicación', format:'formato', priority:'prioridad', project:'proyecto',
  notes:'observaciones', postType:'tipo de publicación'
}
// Datos de la tarjeta del aviso (iguales en el panel de Avisos, en la app de Android y en el navegador).
function taskCard(state,task,kind,sub) {
  const project = state.projects?.find(item => item.id === task?.project)
  const names = assigneeIds(task).map(id => state.people.find(person => person.id === id)?.name).filter(Boolean)
  return { kind,task:task?.id || '',priority:task?.priority || '',brand:String(project?.brand || '').trim(),sub:String(sub || '').slice(0,300),
    people:names.slice(0,4),due:task?.due || '',status:task ? statusName(state,task) : '',stage:task?.status || '',link:taskLinkOf(task) }
}
const plainCard = (kind,sub,extra = {}) => ({ kind,task:'',priority:'',brand:'',sub:String(sub || '').slice(0,300),people:[],due:'',status:'',stage:'',...extra })
function cleanCard(card) {
  if (!card || typeof card !== 'object') return undefined
  const text = (value,max) => String(value ?? '').slice(0,max)
  return { kind:text(card.kind,30),task:text(card.task,80),priority:text(card.priority,20),brand:text(card.brand,80),sub:text(card.sub,300),
    people:(Array.isArray(card.people) ? card.people : []).slice(0,4).map(name => text(name,60)),due:text(card.due,10),status:text(card.status,40),stage:text(card.stage,10),
    link:/^https?:\/\//i.test(String(card.link || '')) && String(card.link).length <= 1000 ? String(card.link) : '' }
}
const list = (items,limit = 3) => items.slice(0,limit).join(', ') + (items.length > limit ? ` y ${items.length - limit} más` : '')

function brandDestination(state,tasks) {
  const keys = new Set()
  const months = new Set()
  for (const task of tasks) {
    const brand = state.projects?.find(project => project.id === task.project)?.brand
    keys.add(String(brand || '').trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('es'))
    const month = task.planningMonth || (task.publishOn || task.due || '').slice(0,7)
    months.add(/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : 'undated')
  }
  if (keys.size !== 1) return '/#brands'
  return '/#brands/' + encodeURIComponent([...keys][0]) + '?mes=' + (months.size === 1 ? [...months][0] : 'all')
}

// Enlace directo a una tarea y, si se conoce, al apartado exacto: una observación (nota), un campo (campo)
// o los comentarios con el cliente (ver=comentarios). La app abre la tarea y lleva hasta ese punto.
export function taskDestination(state,task,focus = {}) {
  const base = brandDestination(state,[task])
  if (!task?.id || base === '/#brands') return base
  const query = new URLSearchParams({ tarea:task.id })
  for (const [key,value] of Object.entries(focus)) if (value) query.set(key,String(value))
  return base + '&' + query
}

// Fechas de Colombia (mismo cálculo que el calendario de la app).
const calendarObject = day => new Date(day + 'T12:00:00Z')
const calendarISO = date => date.toISOString().slice(0,10)
function calendarShift(day,amount) {
  const date = calendarObject(day)
  date.setUTCDate(date.getUTCDate() + amount)
  return calendarISO(date)
}
const nextMonday = day => calendarShift(day,(8 - calendarObject(day).getUTCDay()) % 7)
function easterSunday(year) {
  const lunarCycle = year % 19
  const century = Math.floor(year / 100)
  const yearOfCentury = year % 100
  const correction = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3)
  const moon = (19 * lunarCycle + century - Math.floor(century / 4) - correction + 15) % 30
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor(yearOfCentury / 4) - moon - yearOfCentury % 4) % 7
  const adjustment = Math.floor((lunarCycle + 11 * moon + 22 * weekday) / 451)
  const date = moon + weekday - 7 * adjustment + 114
  return [year,Math.floor(date / 31),date % 31 + 1].map((n,i) => String(n).padStart(i ? 2 : 4,'0')).join('-')
}
function colombianDates(year) {
  const date = value => String(year).padStart(4,'0') + '-' + value
  const easter = easterSunday(year)
  const fixed = [
    ['01-01','Año Nuevo'], ['05-01','Día del Trabajo'], ['07-20','Independencia de Colombia'],
    ['08-07','Batalla de Boyacá'], ['12-08','Inmaculada Concepción'], ['12-25','Navidad']
  ].map(([day,title]) => [date(day),title])
  const moved = [
    ['01-06','Día de Reyes'], ['03-19','San José'], ['06-29','San Pedro y San Pablo'],
    ['08-15','Asunción de la Virgen'], ['10-12','Día de la Diversidad Étnica y Cultural'],
    ['11-01','Todos los Santos'], ['11-11','Independencia de Cartagena']
  ].map(([day,title]) => [nextMonday(date(day)),title])
  const religious = [
    [-3,'Jueves Santo'], [-2,'Viernes Santo'], [43,'Ascensión del Señor'],
    [64,'Corpus Christi'], [71,'Sagrado Corazón de Jesús']
  ].map(([offset,title]) => [calendarShift(easter,offset),title])
  const nthWeekday = (month,weekday,nth) => {
    const start = date(month + '-01')
    return calendarShift(start,(weekday - calendarObject(start).getUTCDay() + 7) % 7 + (nth - 1) * 7)
  }
  const observances = [
    [date('03-08'),'Día Internacional de la Mujer'],
    [calendarShift(nthWeekday('05',6,1),-7),'Día de la Niñez'],
    [nthWeekday('05',0,2),'Día de la Madre'],
    [date('06-05'),'Día Mundial del Medio Ambiente'],
    [nthWeekday('09',6,3),'Día de Amor y Amistad'],
    [date('12-07'),'Día de las Velitas']
  ]
  return [...fixed,...moved,...religious,...observances].map(([day,title]) => ({ day,title }))
}

// null indica un mensaje general. Una mención ambigua no debe avisar a nadie.
export function mentionAudience(text,people) {
  if (typeof text !== 'string' || !text.includes('@')) return null
  const source = plain(text).replace(/[^\S\n]+/g,' ')
  const recipients = new Set()
  let directed = false
  for (const match of source.matchAll(/(?<![\p{L}\p{N}._%+@-])@(?=[\p{L}\p{N}])/gu)) {
    const rest = source.slice(match.index + 1)
    let longest = 0
    const candidates = []
    for (const person of people) {
      const words = plain(person.name).split(/\s+/)
      let name = ''
      for (const word of words) {
        name = name ? name + ' ' + word : word
        if (!name || !rest.startsWith(name)) break
        if (name.length < longest || /^(?:[\p{L}\p{N}_-]|\.[\p{L}\p{N}])/u.test(rest.slice(name.length))) continue
        if (name.length > longest) candidates.length = 0
        longest = name.length
        candidates.push(person)
      }
    }
    if (candidates.length) directed = true
    if (candidates.length === 1) recipients.add(candidates[0])
  }
  return directed ? [...recipients] : null
}

export function mentionedPeople(text,people) {
  return mentionAudience(text,people) ?? []
}

export function createTeam(storage,getState,env = process.env,store = fileStore(storage)) {
  const timeZone = env.IDEARIO_TZ || 'America/Bogota'
  const readJson = (name,fallback) => store.read(name,fallback)
  const writeJson = (name,value) => store.write(name,value)

  // Claves VAPID: se usan las del entorno o se generan una sola vez y se guardan junto a los datos.
  const vapidFile = 'vapid'
  let vapid = env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
    ? { publicKey:env.VAPID_PUBLIC_KEY.trim(),privateKey:env.VAPID_PRIVATE_KEY.trim() }
    : readJson(vapidFile,null)
  if (!vapid?.publicKey || !vapid?.privateKey) {
    vapid = webpush.generateVAPIDKeys()
    writeJson(vapidFile,vapid)
  }
  webpush.setVapidDetails(env.VAPID_SUBJECT || 'mailto:equipo@ideario.app',vapid.publicKey,vapid.privateKey)

  const fcm = createFcm(env)
  const subsFile = 'push-subscriptions'
  let subscriptions = readJson(subsFile,[])
  const logFile = 'notification-log'
  const log = readJson(logFile,{})
  log.overdue ??= {}
  log.completed ??= {}
  const saveLog = () => writeJson(logFile,log)

  // Bandeja de avisos dentro de la app: cada persona ve aquí todo lo que se le avisó, tenga o no activados sus dispositivos.
  const inboxFile = 'notification-inbox'
  let inbox = readJson(inboxFile,{})
  if (!inbox || typeof inbox !== 'object' || Array.isArray(inbox)) inbox = {}
  function remember(emails,payload,actorId) {
    const at = Date.now()
    for (const email of emails) {
      const items = Array.isArray(inbox[email]) ? inbox[email] : []
      items.unshift({ id:at.toString(36) + Math.random().toString(36).slice(2,8),title:String(payload.title || 'Ideario App').slice(0,200),
        body:String(payload.body || '').slice(0,600),url:String(payload.url || '/'),tag:payload.tag,direct:payload.direct,actorId,at,read:false,card:cleanCard(payload.card) })
      inbox[email] = items.slice(0,60)
    }
    writeJson(inboxFile,inbox)
    emit('inbox')
  }
  const inboxFor = email => {
    const state = getState()
    const profiles = state.people.filter(person => plain(person.email) === email)
    const ids = new Set(profiles.map(person => person.id))
    const tasks = new Map(state.tasks.map(task => [task.id,task]))
    const items = (Array.isArray(inbox[email]) ? inbox[email] : []).filter(item => {
      const task = tasks.get(item.card?.task)
      if (!task || item.direct || item.tag?.startsWith('comment-') || (item.tag?.startsWith('task-') && /te mencionó/i.test(item.body))) return true
      if (item.tag?.startsWith('client-')) {
        const mentioned = mentionAudience(item.body,state.people)
        if (mentioned) return mentioned.some(person => ids.has(person.id))
        if (!assigneeIds(task).length) return true
      }
      if (['Completada','Revisión'].includes(item.card.kind) && profiles.some(isReviewer)) return true
      return assigneeIds(task).some(id => ids.has(id))
    })
    return { items,unread:items.filter(item => !item.read).length }
  }

  const personByEmail = (state,email) => email ? state.people.find(person => plain(person.email) === plain(email)) : undefined

  async function sendTo(emails,{ actorId,...payload },report,testEndpoint) {
    const targets = new Set([...emails].map(plain).filter(Boolean))
    if (!targets.size) return 0
    if (!report) remember(targets,payload,actorId)
    // APNs admite 4096 bytes, incluido el cifrado de Web Push.
    let message = JSON.stringify(payload)
    if (Buffer.byteLength(message) > 3993) {
      const { title,body,url } = payload
      message = JSON.stringify({ title:title?.slice(0,120),body:body?.slice(0,300),url })
      if (Buffer.byteLength(message) > 3993) message = JSON.stringify({ title:'Ideario App',body:'Tienes un aviso nuevo.',url:'/#home' })
    }
    let sent = 0
    const gone = new Set()
    await Promise.all(subscriptions.filter(entry => targets.has(entry.email) && (!testEndpoint || entry.subscription?.endpoint === testEndpoint)).map(async entry => {
      // App de Android: aviso por Firebase Cloud Messaging.
      if (entry.fcm) {
        const result = await fcm.send(entry.fcm,payload)
        if (report) report.phones++
        if (result === 'sent') { sent++; if (report) report.phonesSent++ }
        else if (report) report.phoneError = result === 'gone' ? 'Firebase dice que este teléfono ya no es válido; abre la app otra vez.' : (fcm.status().lastError || 'Firebase no aceptó el aviso.')
        else if (result === 'gone') gone.add(entry.fcm)
        return
      }
      if (report) report.browsers++
      try {
        const apple = /^https:\/\/(?:[a-z0-9-]+\.)*push\.apple\.com\//i.test(entry.subscription.endpoint)
        await webpush.sendNotification(entry.subscription,message,{
          TTL:report ? 60 : 86400,urgency:apple || report ? 'high' : 'normal',timeout:15000
        })
        sent++
      } catch (error) {
        if ([404,410].includes(error?.statusCode)) {
          gone.add(entry.subscription.endpoint)
          if (report) report.expired = true
        } else if (report) {
          report.webError = [401,403].includes(error?.statusCode)
            ? 'El servicio rechazó la firma de Ideario. Pide a la administración que revise las claves de notificaciones.'
            : 'No se pudo enviar el aviso. Comprueba la conexión e inténtalo de nuevo.'
        }
      }
    }))
    if (gone.size) {
      subscriptions = subscriptions.filter(entry => !gone.has(entry.fcm || entry.subscription?.endpoint))
      writeJson(subsFile,subscriptions)
    }
    return sent
  }
  // Envía a integrantes (por id), usando el correo guardado en su perfil del Equipo.
  const notifyPeople = (state,people,payload) => sendTo(people.map(person => person.email),payload)

  // Sincronización en vivo: cada pantalla abierta recibe la nueva revisión al instante.
  const streams = new Set()
  setInterval(() => { for (const res of streams) res.write(': ping\n\n') },25000).unref()
  function broadcast(revision) {
    for (const res of streams) res.write(`event: revision\ndata: ${revision}\n\n`)
  }
  // Otros avisos en vivo: comentarios y actividad de clientes.
  function emit(name) {
    for (const res of streams) res.write(`event: ${name}\ndata: ${Date.now()}\n\n`)
  }
  function stream(req,res) {
    res.writeHead(200,{ 'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive','X-Accel-Buffering':'no' })
    res.write(`retry: 3000\nevent: revision\ndata: ${getState().revision}\n\n`)
    streams.add(res)
    req.on('close',() => streams.delete(res))
  }

  // Reglas de notificación al guardar el espacio de trabajo.
  function workspaceChanged(previous,next,actorUser) {
    const actor = personByEmail(next,actorUser?.email)
    const actorName = actor?.name || actorUser?.name || 'Alguien del equipo'
    const designerActor = isDesigner(actor)
    const people = next.people
    const reviewers = people.filter(isReviewer)
    const byId = new Map(people.map(person => [person.id,person]))
    const before = new Map(previous.tasks.map(task => [task.id,task]))
    let reassigned = false
    const outbox = new Map() // Un único aviso por cuenta, aunque haya varias tarjetas del mismo perfil.
    const actorEmail = plain(actorUser?.email)
    const add = (person,task,line,kind,field,mention = false) => {
      const email = plain(person?.email)
      if (!email || (email === actorEmail && !(kind && isReviewer(person)))) return
      if (!outbox.has(email)) outbox.set(email,{ person,items:new Map() })
      const items = outbox.get(email).items
      if (!items.has(task.id)) items.set(task.id,{ task,lines:[] })
      const entry = items.get(task.id)
      if (mention) entry.mention = field
      if (field && (kind || !entry.field)) entry.field = field
      if (entry.lines.includes(line)) return
      if (kind) {
        entry[kind] = true
        entry.lines.unshift(line)
      } else entry.lines.push(line)
    }
    for (const task of next.tasks) {
      const old = before.get(task.id)
      if (task.editLink !== old?.editLink && !task.deleted && !task.deletedAt) {
        const link = reviewLink(task)
        const previousLink = reviewLink(old)
        if (link && link !== previousLink) {
          const line = `${actorName} ${previousLink ? 'actualizó' : 'añadió'} el enlace de revisión`
          for (const person of reviewers) add(person,task,line,'review','editLink')
        }
      }
      const current = assigneeIds(task).map(id => byId.get(id)).filter(Boolean)
      const previousIds = new Set(old ? assigneeIds(old) : [])
      if (old && (previousIds.size !== current.length || current.some(person => !previousIds.has(person.id)))) reassigned = true
      for (const person of current) {
        if (!previousIds.has(person.id)) add(person,task,`${actorName} te puso como responsable`,undefined,'people')
      }
      const directedFields = new Set()
      for (const key of ['title','description','copy','notes','postType']) {
        if (task[key] === old?.[key]) continue
        const recipients = mentionAudience(task[key],people)
        if (!recipients) continue
        directedFields.add(key)
        // Los cambios de clientes ya generan su propio aviso en clientActivity.
        if (actorUser?.client) continue
        const previous = new Set(mentionedPeople(old?.[key],people))
        for (const person of recipients) {
          if (previous.has(person)) continue
          add(person,task,`${actorName} te mencionó`,undefined,key,true)
        }
      }
      if (!old) continue
      const changes = Object.keys(fieldLabels).filter(key => !directedFields.has(key) && JSON.stringify(old[key] ?? '') !== JSON.stringify(task[key] ?? ''))
      const statusChanged = old.status !== task.status || (old.statusOption ?? '') !== (task.statusOption ?? '')
      for (const person of current) {
        if (!previousIds.has(person.id)) continue
        if (changes.length && isDesigner(person) && !actorUser?.client) add(person,task,`Ajuste de ${actorName}: ${list(changes.map(key => fieldLabels[key]))}`,undefined,changes[0])
        if (statusChanged && task.status !== 'done' && (isDesigner(person) || designerActor)) add(person,task,`${actorName} cambió el estado a ${statusName(next,task)}`,undefined,'status')
      }
      if (statusChanged && task.status === 'done' && old.status !== 'done') {
        log.completed[task.id] = Date.now()
        for (const person of people) {
          if (current.includes(person) || isReviewer(person)) add(person,task,`✅ Completada por ${actorName}`,'completed','status')
        }
      } else if (statusChanged && task.status !== 'done') {
        delete log.completed[task.id]
      }
    }
    saveLog()
    if (reassigned) {
      emit('activity')
      if (!outbox.size) emit('inbox')
    }
    for (const { person,items } of outbox.values()) {
      const entries = [...items.values()]
      const url = brandDestination(next,entries.map(entry => entry.task))
      let payload
      if (entries.length === 1) {
        const { task,lines,completed,review,field,mention } = entries[0]
        const body = lines.join(' · ')
        payload = { title:task.title || 'Tarea',body,url:taskDestination(next,task,{ campo:mention || field }),tag:'task-' + task.id,
          card:taskCard(next,task,completed ? 'Completada' : review ? 'Revisión' : 'Tarea',body) }
      } else {
        const completed = entries.filter(entry => entry.completed)
        const reviews = entries.filter(entry => entry.review).length
        const names = entries.map(entry => (entry.completed ? '✅ ' : '') + (entry.review ? 'Para revisión: ' : '') + (entry.task.title || 'Tarea'))
        const count = completed.length === 1 ? '1 tarea completada' : completed.length + ' tareas completadas'
        const body = [completed.length && `${count} por ${actorName}`,reviews && (reviews === 1 ? '1 enlace de revisión' : `${reviews} enlaces de revisión`),list(names)].filter(Boolean).join(' · ')
        payload = { title:`${entries.length} tareas con novedades`,body,url,tag:'tasks',
          card:plainCard('Tareas',body) }
      }
      notifyPeople(next,[person],{ ...payload,actorId:actor?.id }).catch(() => {})
    }
  }

  // Comentarios con @menciones.
  function commentAdded(task,comment,state,internal = false) {
    const authorPerson = personByEmail(state,comment.email)
    const mentioned = mentionedPeople(comment.text,state.people).filter(person => plain(person.email) !== plain(comment.email))
    if (!mentioned.length) return
    notifyPeople(state,mentioned,{
      title:`${comment.author} te mencionó`,
      body:`${task.title || 'Tarea'}: ${comment.text.slice(0,140)}`,
      url:taskDestination(state,task,internal ? { nota:comment.id } : { ver:'comentarios',comentario:comment.id }),tag:(internal ? 'note-' : 'comment-') + task.id,direct:true,actorId:authorPerson?.id,
      card:taskCard(state,task,'Mención',`${comment.author}: ${comment.text.slice(0,140)}`)
    }).catch(() => {})
  }

  // Avisos programados: vencidas y fechas importantes (cada mañana) y resumen semanal (lunes).
  const zoned = new Intl.DateTimeFormat('en-CA',{ timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23',weekday:'short' })
  function localNow(date = new Date()) {
    const parts = Object.fromEntries(zoned.formatToParts(date).map(part => [part.type,part.value]))
    return { day:`${parts.year}-${parts.month}-${parts.day}`,hour:Number(parts.hour),weekday:parts.weekday }
  }
  async function scheduled(force = {}) {
    const state = getState()
    const { day,hour,weekday } = localNow()
    const morningHour = Number(env.IDEARIO_NOTIFY_HOUR ?? 8)
    const morning = force.morning || (hour >= morningHour && log.morning !== day)
    const weekly = force.weekly || (weekday === 'Mon' && hour >= morningHour && log.weekly !== day)
    if (!morning && !weekly) return

    // Agrupar antes de formar el texto para que un resumen no mezcle cuentas.
    const byEmail = new Map()
    const byId = new Map()
    for (const person of state.people) {
      const email = plain(person.email)
      if (!email) continue
      if (!byEmail.has(email)) byEmail.set(email,new Set())
      byId.set(person.id,byEmail.get(email))
    }
    const newOverdue = new Set()
    const calendar = []
    if (morning) {
      log.morning = day
      const year = Number(day.slice(0,4))
      const tomorrow = calendarShift(day,1)
      const special = [...colombianDates(year),...colombianDates(year + 1)]
      calendar.push(...special.filter(entry => entry.day === day).map(entry => `Hoy: ${entry.title}`),
        ...special.filter(entry => entry.day === tomorrow).map(entry => `Mañana: ${entry.title}`))
    }
    const weekAgo = Date.now() - 7 * 86_400_000
    const weekEnd = calendarShift(day,6)
    if (weekly) {
      log.weekly = day
      for (const [id,at] of Object.entries(log.completed)) if (at < Date.now() - 60 * 86_400_000) delete log.completed[id]
    }
    const overdueLog = {}
    for (const task of state.tasks) {
      const assigned = assigneeIds(task).map(id => byId.get(id)).filter(Boolean)
      if (!assigned.length) continue
      for (const tasks of assigned) tasks.add(task)
      if (morning && task.status !== 'done' && task.due && task.due < day) {
        if (log.overdue[task.id] !== task.due) newOverdue.add(task)
        overdueLog[task.id] = task.due
      }
    }
    if (morning) log.overdue = overdueLog
    saveLog()
    const deliveries = []
    for (const [email,assigned] of byEmail) {
      const tasks = [...assigned]
      const open = tasks.filter(task => task.status !== 'done')
      const send = payload => deliveries.push(sendTo([email],payload))
      if (morning) {
        const overdue = open.filter(task => newOverdue.has(task))
        if (overdue.length) send({
          title:overdue.length === 1 ? '⚠️ Tarea vencida' : `⚠️ ${overdue.length} tareas vencidas`,
          body:list(overdue.map(task => task.title || 'Tarea')),url:overdue.length === 1 ? taskDestination(state,overdue[0],{ campo:'due' }) : '/#calendar',tag:'overdue',
          card:overdue.length === 1 ? taskCard(state,overdue[0],'Vencida','La fecha de entrega ya pasó') : plainCard('Vencidas',list(overdue.map(task => task.title || 'Tarea')),{ priority:'Alta' })
        })
        const lines = [...calendar]
        const due = open.filter(task => task.due === day)
        const publications = tasks.filter(task => task.publishOn === day)
        if (due.length) lines.push(`Entregas de hoy: ${list(due.map(task => task.title || 'Tarea'))}`)
        if (publications.length) lines.push(`Publicaciones de hoy: ${list(publications.map(task => task.title || 'Tarea'))}`)
        if (lines.length) send({ title:'📅 Fechas importantes',body:lines.join('\n'),url:'/#calendar',tag:'dates-' + day,card:plainCard('Fechas',lines.join(' · '),{ due:day }) })
      }
      if (weekly) {
        const completed = tasks.filter(task => log.completed[task.id] >= weekAgo).length
        const overdue = open.filter(task => task.due && task.due < day).length
        const dueThisWeek = open.filter(task => task.due && task.due >= day && task.due <= weekEnd).length
        const publishing = tasks.filter(task => task.publishOn && task.publishOn >= day && task.publishOn <= weekEnd).length
        if (!completed && !open.length && !publishing) continue
        send({
          title:'🗓️ Resumen semanal',
          body:`${completed} completadas la semana pasada · ${open.length} pendientes · ${overdue} vencidas\nEsta semana: ${dueThisWeek} entregas y ${publishing} publicaciones`,
          url:'/#home',tag:'weekly',card:plainCard('Resumen',`${completed} completadas · ${open.length} pendientes · ${overdue} vencidas`,{ due:day })
        })
      }
    }
    await Promise.all(deliveries)
  }
  setInterval(() => scheduled().catch(() => {}),10 * 60_000).unref()
  setTimeout(() => scheduled().catch(() => {}),15_000).unref()

  // Solo las conexiones del equipo reciben avisos del hilo interno. Los enlaces públicos usan otro flujo.
  const noteStreams = new Set()
  const reactions = ['👍','❤️','😂','🔥','⚡']
  let notes = readJson('team-notes',{})
  async function teamNotes(req,res,user,json,readBody) {
    if (!user?.email) return json(res,401,{ error:'Inicia sesión con tu cuenta del equipo.' })
    if (!['GET','POST'].includes(req.method)) return json(res,405,{})
    const email = user.email.trim().toLowerCase()
    const body = req.method === 'POST' ? await readBody(req) : null
    const taskId = body ? body.task : new URL(req.url,'http://localhost').searchParams.get('task')
    const state = getState()
    const task = state.tasks.find(item => item.id === taskId)
    if (typeof taskId !== 'string' || !task || task.deleted || task.deletedAt) return json(res,404,{ error:'Esta tarea ya no está disponible.' })
    const thread = Object.hasOwn(notes,taskId) ? notes[taskId] : []
    let mentioned = null
    if (body) {
      const next = structuredClone(thread)
      const index = next.findIndex(note => note.id === body.id)
      if (body.action === 'comment') {
        const text = typeof body.text === 'string' ? body.text.trim() : ''
        if (!text || text.length > 1200) return json(res,400,{ error:'Escribe una observación de hasta 1200 caracteres.' })
        if (body.replyTo && !next.some(note => note.id === body.replyTo)) return json(res,409,{ error:'La observación a la que respondes ya no está disponible.' })
        const author = personByEmail(state,email)?.name || user.name || 'Equipo'
        const id = randomUUID()
        next.push({ id,email,author,at:new Date().toISOString(),text,replyTo:body.replyTo || null,reactions:[] })
        mentioned = { id,email,author,text }
      } else if (index < 0) {
        return json(res,404,{ error:'Esta observación ya no está disponible.' })
      } else if (body.action === 'delete') {
        if (next[index].email !== email) return json(res,403,{ error:'Solo puedes eliminar tus propias observaciones.' })
        next.splice(index,1)
      } else if (body.action === 'react' && (body.emoji === '' || reactions.includes(body.emoji))) {
        const note = next[index]
        note.reactions = note.reactions.filter(reaction => reaction.email !== email)
        if (body.emoji) note.reactions.push({ email,emoji:body.emoji })
      } else return json(res,400,{ error:'Acción no válida.' })
      const updated = { ...notes,[taskId]:next }
      writeJson('team-notes',updated)
      notes = updated
      for (const client of noteStreams) client.write(`event: team-notes\ndata: ${JSON.stringify(taskId)}\n\n`)
      if (mentioned) commentAdded(task,mentioned,state,true)
    }
    const people = new Map(state.people.filter(p => p.email).map(p => [p.email.trim().toLowerCase(),p]))
    const items = (Object.hasOwn(notes,taskId) ? notes[taskId] : []).map(note => {
      const person = people.get(note.email)
      const counts = {}
      for (const { emoji } of note.reactions) counts[emoji] = (counts[emoji] || 0) + 1
      return { id:note.id,text:note.text,at:note.at,replyTo:note.replyTo,author:person?.name || note.author,
        person:person?.id,mine:note.email === email,counts,reaction:note.reactions.find(item => item.email === email)?.emoji || '' }
    })
    return json(res,200,{ items,reactions })
  }

  async function handle(req,res,path,user,json,readBody) {
    if (path === '/api/events' && req.method === 'GET') {
      noteStreams.add(res)
      req.on('close',() => noteStreams.delete(res))
      return stream(req,res)
    }
    if (path === '/api/team-notes') {
      try { return await teamNotes(req,res,user,json,readBody) }
      catch { return json(res,400,{ error:'No se pudo procesar la observación. Inténtalo de nuevo.' }) }
    }
    if (path === '/api/push/key' && req.method === 'GET') {
      return json(res,200,{ publicKey:vapid.publicKey,linked:Boolean(user?.email) })
    }
    if (path === '/api/inbox') {
      if (!user?.email) return json(res,401,{ error:'Inicia sesión con tu cuenta para ver tus avisos.' })
      const email = plain(user.email)
      if (req.method === 'GET') return json(res,200,inboxFor(email))
      if (req.method !== 'POST') return json(res,405,{})
      try {
        const body = await readBody(req)
        if (body.action === 'clear') {
          // Solo los avisos confirmados, nunca los que llegaron durante la solicitud.
          if (!Array.isArray(body.clearIds) || !body.clearIds.length || body.clearIds.length > 60 ||
              !body.clearIds.every(id => typeof id === 'string')) return json(res,400,{ error:'Selecciona los avisos que quieres vaciar.' })
          const ids = new Set(body.clearIds)
          const items = inbox[email] || []
          const remaining = items.filter(item => !ids.has(item.id))
          if (remaining.length !== items.length) {
            const next = { ...inbox,[email]:remaining }
            writeJson(inboxFile,next)
            inbox = next
            emit('inbox')
          }
          return json(res,200,inboxFor(email))
        }
        const ids = Array.isArray(body.ids) ? new Set(body.ids.map(String)) : null
        let changed = false
        for (const item of inbox[email] || []) {
          if (!item.read && (body.all === true || ids?.has(item.id))) { item.read = true; changed = true }
        }
        if (changed) writeJson(inboxFile,inbox)
        return json(res,200,inboxFor(email))
      } catch {
        return json(res,400,{ error:'No se pudo completar la solicitud.' })
      }
    }
    if (!['/api/push/subscribe','/api/push/unsubscribe','/api/push/test','/api/push/native'].includes(path)) return false
    if (req.method !== 'POST') return json(res,405,{})
    if (!user?.email) return json(res,401,{ error:'Inicia sesión con tu cuenta para recibir notificaciones.' })
    try {
      const body = await readBody(req)
      const email = plain(user.email)
      if (path === '/api/push/test') {
        if (body.endpoint !== undefined && (typeof body.endpoint !== 'string' || !body.endpoint.startsWith('https://'))) return json(res,400,{ error:'Dispositivo inválido.' })
        const report = { phones:0,phonesSent:0,browsers:0,phoneError:'' }
        const testId = body.endpoint && typeof body.testId === 'string' && /^[a-f0-9-]{36}$/i.test(body.testId) ? body.testId : undefined
        const sent = await sendTo([email],{ title:'Ideario App',body:'Prueba de notificaciones',url:'/#home',
          tag:testId || 'test',testId,card:plainCard('Prueba','Aviso de prueba recibido en este dispositivo.') },report,body.endpoint)
        return json(res,200,{ sent,...report })
      }
      // Registro del teléfono desde la app de Android (token de Firebase).
      if (path === '/api/push/native') {
        const deviceToken = body.token
        if (typeof deviceToken !== 'string' || !/^[\w:.-]{20,4096}$/.test(deviceToken)) return json(res,400,{ error:'Dispositivo inválido.' })
        // El teléfono ya tiene la app: se quitan los avisos de su navegador para que al tocarlos se abra la app.
        subscriptions = subscriptions.filter(entry => entry.fcm !== deviceToken && !(entry.email === email && entry.device === 'android-browser'))
        if (body.remove !== true) subscriptions.push({ email,fcm:deviceToken,platform:'android',at:Date.now() })
        subscriptions = subscriptions.slice(-200)
        writeJson(subsFile,subscriptions)
        console.log('Avisos de Android: teléfono registrado para',email.replace(/(^.).*(@.*$)/,'$1…$2'))
        return json(res,200,{ ok:true,ready:fcm.ready })
      }
      const endpoint = body.subscription?.endpoint
      if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) return json(res,400,{ error:'Suscripción inválida.' })
      subscriptions = subscriptions.filter(entry => entry.subscription?.endpoint !== endpoint)
      if (path === '/api/push/subscribe') {
        const { keys } = body.subscription
        if (typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') return json(res,400,{ error:'Suscripción inválida.' })
        const device = /Android/i.test(req.headers['user-agent'] || '') ? 'android-browser' : 'browser'
        subscriptions.push({ email,device,subscription:{ endpoint,keys:{ p256dh:keys.p256dh,auth:keys.auth } },at:Date.now() })
        subscriptions = subscriptions.slice(-200)
      }
      writeJson(subsFile,subscriptions)
      return json(res,200,{ ok:true })
    } catch {
      return json(res,400,{ error:'No se pudo completar la solicitud.' })
    }
  }

  // Aviso al equipo cuando un cliente comenta o modifica algo desde su enlace.
  function clientActivity(entry) {
    const state = getState()
    const what = entry.type === 'comment' ? `${entry.kindLabel}: ${entry.value.slice(0,120)}` : `Cambió ${entry.fieldLabel.toLowerCase()}: ${entry.value.slice(0,100)}`
    const task = state.tasks.find(item => item.id === entry.task)
    const card = task ? { ...taskCard(state,task,'Cliente',`${entry.author} — ${what}`),brand:entry.brandName || taskCard(state,task,'').brand } : plainCard('Cliente',`${entry.author} — ${what}`,{ brand:entry.brandName || '' })
    const ids = clientRecipientIds(entry,task)
    const recipients = ids ? state.people.filter(person => ids.includes(person.id)) : state.people
    notifyPeople(state,recipients,{ title:`${entry.brandName} · ${entry.taskTitle || 'Publicación'}`,body:`${entry.author} — ${what}`,url:task ? taskDestination(state,task,entry.type === 'comment' ? { ver:'comentarios',comentario:entry.commentId } : { campo:entry.field }) : brandDestination(state,[]),tag:'client-' + entry.task,direct:Boolean(entry.mentionIds),card }).catch(() => {})
  }

  // Datos para el panel de estado: pantallas conectadas en vivo y dispositivos con avisos por correo.
  const stats = () => ({
    live:streams.size,
    vapidFixed:Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY),
    fcm:fcm.status(),
    androidDevices:subscriptions.filter(entry => entry.fcm).length,
    devices:subscriptions.reduce((counts,entry) => ({ ...counts,[entry.email]:(counts[entry.email] || 0) + 1 }),{})
  })
  return { handle,broadcast,emit,stream,workspaceChanged,commentAdded,clientActivity,scheduled,stats }
}
