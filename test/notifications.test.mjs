import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createShares } from '../shares.mjs'
import webpush from 'web-push'
import { createTeam } from '../team.mjs'

const ana = { email:'ana@example.org' }
const sol = { email:'sol@example.org' }
const json = (_,status,body) => ({ status,...body })
function memoryStore(data) {
  return {
    read:(key,fallback) => structuredClone(data[key] ?? fallback),
    write:(key,value) => { data[key] = structuredClone(value) }
  }
}

test('Vaciar la selección conserva los avisos nuevos y los de otras cuentas',async () => {
  const items = [{ id:'nuevo',read:false },{ id:'anterior',read:true },{ id:'cliente',read:false }]
  const store = memoryStore({ 'notification-inbox':{ [ana.email]:items,[sol.email]:items } })
  const open = () => createTeam(null,() => ({ people:[],tasks:[] }),{},store)
  let team = open()
  const inbox = (user,body) => team.handle({ method:body ? 'POST' : 'GET' },null,'/api/inbox',user,json,async () => body)
  const clear = { action:'clear',clearIds:['anterior','cliente'] }
  assert.equal((await inbox(null,clear)).status,401)
  assert.equal((await inbox(ana,{ action:'clear' })).status,400)
  assert.equal((await inbox(ana,clear)).unread,1)
  team = open()
  assert.deepEqual((await inbox(ana)).items,[items[0]])
  assert.deepEqual((await inbox(sol)).items,items)
  assert.equal((await inbox(ana,{ all:true })).unread,0)
  assert.deepEqual((await inbox(ana,{ action:'clear',clearIds:['nuevo'] })).items,[])
})

test('Vaciar clientes incluye el historial anterior al límite de pantalla sin marcarlo como revisado',async () => {
  const activity = Array.from({ length:100 },(_,i) => ({ id:String(i),reviewed:false }))
  const data = { 'client-shares':{ activity } }
  const open = () => createShares({
    store:memoryStore(data),isTeam:req => !!req.user,userFor:req => req.user,
    readBody:async req => req.body,json,events:() => {}
  })
  let shares = open()
  const list = (user,through) => shares.handle({
    user,method:through ? 'POST' : 'GET',body:{ action:'clear',through }
  },null,new URL('https://example.org/api/client-activity'))
  assert.equal((await list(null,'99')).status,403)
  assert.equal((await list(ana)).activity.length,80)
  assert.equal((await list(ana,'desconocido')).status,409)
  assert.equal((await list(ana,'98')).pending,1)
  shares = open()
  assert.deepEqual((await list(ana)).activity,[activity[99]])
  assert.equal((await list(ana,'99')).pending,0)
  assert.deepEqual((await list(ana,'89')).activity,[])
  assert.equal((await list(sol)).pending,100)
  assert.deepEqual(data['client-shares'].activity,activity)
})

test('María y Verónica reciben un aviso por cierre, incluso al completar su propia tarea',async () => {
  for (const name of ['María Gómez','MARIA','Mari','Verónica Ibarra','Veronica']) {
    const actor = { id:'a',name,email:'persona@example.org' }
    const other = { id:'b',name:name.startsWith('Ver') ? 'Mari' : 'Veronica Ibarra',email:'otra@example.org' }
    const people = [actor,other,{ ...other,id:'duplicado',email:other.email.toUpperCase() }]
    const open = { people,tasks:[{ id:'t',title:'Diseñar portada',status:'doing',people:[] }] }
    const done = { people,tasks:[{ ...open.tasks[0],status:'done' }] }
    const team = createTeam(null,() => done,{},memoryStore({}))
    const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,json)
    team.workspaceChanged(open,done,actor)
    team.workspaceChanged(done,done,actor)
    for (const user of [actor,other]) {
      const { items,unread } = await inbox(user)
      assert.equal(unread,1)
      assert.equal(items[0].body,'✅ Completada por ' + name)
      assert.equal(items[0].card.task,'t')
      assert.equal(items[0].card.kind,'Completada')
      assert.equal(items[0].actorId,actor.id)
    }
    team.workspaceChanged(done,open,actor)
    assert.equal((await inbox(actor)).unread,1)
    team.workspaceChanged(open,done,actor)
    assert.equal((await inbox(actor)).unread,2)
  }
})

test('Revisión avisa solo a Mari y Verónica al añadir o cambiar un enlace válido',async t => {
  const actor = { id:'a',name:'Mariana',email:'mariana@example.org' }
  const mari = { ...ana,id:'m',name:'Mari' }
  const vero = { ...sol,id:'v',name:'Verónica Ibarra' }
  const designer = { id:'d',name:'Daniel',email:'d@example.org',role:'Diseñador' }
  const people = [actor,mari,vero,designer,{ ...mari,id:'duplicada',email:ana.email.toUpperCase() }]
  const subscriptions = [actor,mari,vero,designer].map(({ email }) => ({ email,subscription:{ endpoint:'https://example.org/' + email } }))
  const push = t.mock.method(webpush,'sendNotification',async () => {})
  const store = memoryStore({ 'push-subscriptions':subscriptions })
  const projects = [{ id:'p',brand:'  Café   / Sol & Mar  ' }]
  const task = { id:'t',title:'Portada',status:'doing',people:['d'],project:'p',planningMonth:'2027-01',due:'2026-12-10' }
  const destination = '/#brands/caf%C3%A9%20%2F%20sol%20%26%20mar?mes=2027-01&tarea=t&campo=editLink'
  let state = { people,projects,tasks:[task] }
  const team = createTeam(null,() => state,{},store)
  const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,json)
  const save = (editLink,author = actor) => {
    const previous = state
    state = { people,projects,tasks:[{ ...task,editLink,resourceLink:'https://example.org/recursos' }] }
    team.workspaceChanged(previous,state,author)
  }
  save('')
  save('javascript:alert(1)')
  assert.equal(push.mock.callCount(),0)
  save('https://example.org')
  save('https://example.org/')
  assert.deepEqual(push.mock.calls.map(call => call.arguments[0]),subscriptions.slice(1,3).map(item => item.subscription))
  save('https://example.org/nueva',mari)
  save('')
  assert.equal(push.mock.callCount(),4)
  for (const call of push.mock.calls) assert.equal(JSON.parse(call.arguments[1]).url,destination)
  for (const user of [mari,vero]) {
    const { items,unread } = await inbox(user)
    assert.equal(unread,2)
    assert.equal(items[0].card.kind,'Revisión')
    assert.equal(items[0].url,destination)
    assert.equal(items[0].card.task,'t')
    assert.equal(items[0].tag,'task-t')
    assert.match(items[0].body,/Mari actualizó el enlace de revisión/)
    assert.match(items[1].body,/Mariana añadió el enlace de revisión/)
  }
  for (const user of [actor,designer]) assert.equal((await inbox(user)).unread,0)
})

test('Un aviso de una tarea abre esa tarea; los agrupados abren la marca compartida o la lista',async () => {
  const user = { ...ana,id:'m',name:'Mari' }
  const state = { people:[user],projects:[{ id:'a',brand:'Casa Viva' },{ id:'b',brand:'Otra' }],tasks:[] }
  const team = createTeam(null,() => state,{},memoryStore({}))
  const notify = async tasks => {
    const previous = { ...state }
    state.tasks = tasks.map(task => ({ ...task,editLink:'https://example.org/' + task.id }))
    team.workspaceChanged(previous,state,sol)
    return (await team.handle({ method:'GET' },null,'/api/inbox',user,json)).items[0].url
  }
  assert.equal(await notify([{ id:'1',project:'a' }]),'/#brands/casa%20viva?mes=undated&tarea=1&campo=editLink')
  assert.equal(await notify([{ id:'2',project:'a',publishOn:'2027-03-03',due:'2027-02-01' }]),'/#brands/casa%20viva?mes=2027-03&tarea=2&campo=editLink')
  assert.equal(await notify([{ id:'3',project:'a' },{ id:'4',project:'a',due:'2027-02-02' }]),'/#brands/casa%20viva?mes=all')
  assert.equal(await notify([{ id:'5',project:'a' },{ id:'6',project:'b' }]),'/#brands')
})

test('El botón Ver y tocar el aviso web abren el mismo destino de marca',async () => {
  const events = {}
  const opened = []
  let notification
  const self = {
    location:{ origin:'https://ideario.example' },
    addEventListener:(key,handler) => { events[key] = handler },
    registration:{ showNotification:async (_,options) => { notification = options } },
    clients:{ matchAll:async () => [],openWindow:url => opened.push(url) }
  }
  runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{ self,URL })
  const url = '/#brands/casa%20viva?mes=2027-01'
  let work
  const waitUntil = promise => { work = promise }
  events.push({ data:{ json:() => ({ url,title:'Portada' }) },waitUntil })
  await work
  assert.equal(notification.actions[0].title,'Ver')
  for (const action of [notification.actions[0].action,'']) {
    events.notificationclick({ action,notification:{ ...notification,close() {} },waitUntil })
    await work
    const client = { url:self.location.origin + '/',focus:async () => client,navigate:target => opened.push(target) }
    self.clients.matchAll = async () => [client]
  }
  assert.deepEqual(opened,[self.location.origin + url,self.location.origin + url])
})

test('Una tarea nueva con revisión avisa una vez y el cierre simultáneo conserva ambos motivos',async () => {
  const user = { ...sol,id:'v',name:'Veronica' }
  const task = { id:'t',title:'Video',people:['v'],status:'doing',editLink:'https://example.org/v1' }
  const state = { people:[user],tasks:[task] }
  const team = createTeam(null,() => state,{},memoryStore({}))
  const inbox = () => team.handle({ method:'GET' },null,'/api/inbox',user,json)
  team.workspaceChanged({ people:[user],tasks:[] },state,ana)
  assert.equal((await inbox()).unread,1)
  team.workspaceChanged(state,{ ...state,tasks:[{ ...task,editLink:'https://example.org/v2',status:'done' }] },ana)
  const { items,unread } = await inbox()
  assert.equal(unread,2)
  assert.match(items[0].body,/Completada.*actualizó el enlace de revisión/)
})

test('El resumen de varios cierres llega a ambas aunque no sean responsables',async t => {
  const actor = { id:'a',name:'Mariana',email:'mariana@example.org' }
  const people = [actor,{ ...ana,id:'b',name:'María' },{ ...sol,id:'c',name:'Verónica' }]
  const open = { people,tasks:['Cartel','Video'].map(title => ({ id:title,title,status:'review' })) }
  const done = { people,tasks:open.tasks.map(task => ({ ...task,status:'done' })) }
  const push = t.mock.method(webpush,'sendNotification',async () => {})
  const subscriptions = [ana,sol].map(({ email }) => ({ email,subscription:{ endpoint:'https://example.org/' + email } }))
  const team = createTeam(null,() => done,{},memoryStore({ 'push-subscriptions':subscriptions }))
  const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,json)
  team.workspaceChanged(open,done,actor)
  team.workspaceChanged(done,{ people,tasks:[] },actor)
  assert.equal((await inbox(actor)).unread,0)
  assert.deepEqual(push.mock.calls.map(call => call.arguments[0]),subscriptions.map(item => item.subscription))
  for (const call of push.mock.calls) assert.match(JSON.parse(call.arguments[1]).card.sub,/2 tareas completadas/)
  for (const user of [ana,sol]) {
    const { items,unread } = await inbox(user)
    assert.equal(unread,1)
    assert.match(items[0].body,/2 tareas completadas por Mariana · ✅ Cartel, ✅ Video/)
  }
})

test('Las menciones de comentarios y tareas llegan solo al perfil indicado, sin avisos de ajuste a terceros',async t => {
  const author = { id:'1',name:'Jorge',email:'jorge@example.org' }
  const target = { id:'2',name:'Ana María López',...ana }
  const designer = { id:'3',name:'Ana Ruiz',role:'Diseñadora',...sol }
  const people = [author,target,designer]
  const task = { id:'t',title:'Pieza',people:[designer.id],status:'todo' }
  const state = { people,tasks:[task] }
  const push = t.mock.method(webpush,'sendNotification',async () => {})
  const subscriptions = people.map(({ email }) => ({ email,subscription:{ endpoint:'https://example.org/' + email } }))
  const team = createTeam(null,() => state,{},memoryStore({ 'push-subscriptions':subscriptions }))
  const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,json)
  const comment = text => team.commentAdded(task,{ id:'c-123',author:author.name,email:author.email,text },state)
  comment('Hola @Ana, revisa esto')
  comment('Correo de prueba usuario@ana.com, @Anabel y @Jorge')
  assert.equal(push.mock.callCount(),0)
  comment('Hola @ANA MARIA, revisa esto @Ana María López')
  const updated = { people,tasks:[{ ...task,copy:'Revisar con @Ana María López' }] }
  team.workspaceChanged(state,updated,author)
  team.workspaceChanged(updated,updated,author)
  team.workspaceChanged({ people,tasks:[] },{ people,tasks:[{ ...task,people:[],description:'@Ana María' }] },author)
  const received = await inbox(target)
  assert.equal(received.unread,3)
  assert.ok(received.items.some(item => item.url.endsWith('&tarea=t&ver=comentarios&comentario=c-123')))
  assert.ok(received.items.some(item => item.url.endsWith('&tarea=t&campo=copy')))
  assert.equal((await inbox(designer)).unread,0)
  assert.equal((await inbox(author)).unread,0)
  assert.deepEqual(push.mock.calls.map(call => call.arguments[0]),Array(3).fill(subscriptions[1].subscription))
  comment('@Ana Ruiz y @Ana María López')
  assert.equal((await inbox(target)).unread,4)
  assert.equal((await inbox(designer)).unread,1)
  team.workspaceChanged(state,{ people,tasks:[{ ...task,copy:'Texto sin mención' }] },author)
  assert.equal((await inbox(designer)).unread,2)
})

test('Los avisos de clientes con mención se filtran por cuenta en ambas bandejas',async () => {
  const people = [{ id:'a',name:'Ana',...ana },{ id:'s',name:'Sol',...sol }]
  const state = { people,projects:[{ id:'p',brand:'Marca' }],tasks:[{ id:'t',project:'p',planningMonth:'2026-12' }] }
  const token = 'a'.repeat(43)
  const share = { token,enabled:true,brand:'marca',month:'2026-12',comments:true,permissions:{ copy:true } }
  const store = memoryStore({ 'client-shares':{ shares:[share] } })
  const team = createTeam(null,() => state,{},store)
  const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,json)
  const shares = createShares({
    store,getState:() => state,isTeam:req => !!req.user,userFor:req => req.user,
    readBody:async req => req.body,json,events:() => {},comments:{ list:() => [],add:() => {} },
    onActivity:team.clientActivity,updateWorkspace:(update,actor) => {
      const before = structuredClone(state)
      update(state)
      team.workspaceChanged(before,state,actor)
    }
  })
  const request = (path,user,body) => shares.handle({ method:body ? 'POST' : 'GET',user,body },{ setHeader:() => {} },new URL('https://example.org/api/' + path))
  const list = user => request('client-activity',user)
  const post = (action,body) => request('shared/' + token + '/' + action,null,{ ...body,task:'t' })
  assert.equal((await post('comment',{ text:'@Sol por favor revisar' })).status,200)
  assert.equal((await post('field',{ field:'copy',value:'Propuesta para @Sol' })).status,200)
  assert.equal((await inbox(ana)).unread,0)
  assert.equal((await list(ana)).pending,0)
  assert.equal((await inbox(sol)).unread,2)
  await request('client-activity',ana,{ all:true })
  assert.equal((await list(sol)).pending,2)
  await post('comment',{ text:'Comentario general' })
  assert.equal((await list(ana)).pending,1)
  assert.equal((await inbox(ana)).unread,1)
  assert.equal((await list(sol)).pending,3)
})

test('Al reasignar, solo los responsables actuales reciben cambios y avisos de clientes',async t => {
  const author = { id:'d',name:'Diseñador',role:'Diseñador',email:'diseno@example.org' }
  const a = { ...ana,id:'a',name:'Ana' }
  const b = { ...sol,id:'b',name:'Sol' }
  const observer = { id:'c',name:'Laura',email:'laura@example.org' }
  const people = [a,b,observer,author]
  const subscriptions = people.map(({ email }) => ({ email,subscription:{ endpoint:'https://example.org/' + email } }))
  const push = t.mock.method(webpush,'sendNotification',async () => {})
  let state = { people,tasks:[] }
  const store = memoryStore({ 'push-subscriptions':subscriptions })
  const team = createTeam(null,() => state,{},store)
  const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,json)
  const change = task => {
    const previous = state
    state = { people,tasks:[task] }
    team.workspaceChanged(previous,state,author)
  }
  const task = { id:'t',title:'Portada',status:'todo',person:'a' }
  change(task)
  assert.equal((await inbox(a)).unread,1)
  const assigned = { ...task,people:['b'] }
  change(assigned)
  assert.equal((await inbox(a)).unread,0)
  assert.equal((await inbox(b)).unread,1)
  change({ ...assigned,status:'doing' })
  team.clientActivity({ task:'t',type:'comment',brandName:'Acme',kindLabel:'Comentario',author:'Cliente',value:'Revisar' })
  change({ ...assigned,status:'done' })
  assert.equal((await inbox(a)).unread,0)
  assert.equal((await inbox(b)).unread,4)
  assert.equal((await inbox(observer)).unread,0)
  assert.deepEqual(push.mock.calls.map(c => c.arguments[0]),[0,1,1,1,1].map(i => subscriptions[i].subscription))
  team.commentAdded(assigned,{ author:author.name,email:author.email,text:'@Ana revisa esto' },state)
  assert.equal((await inbox(a)).unread,1)
  assert.equal((await inbox(b)).unread,4)
})

test('Los recordatorios y el resumen semanal separan tareas individuales y compartidas por cuenta',async () => {
  const people = [{ id:'a',...ana },{ id:'b',...sol },{ id:'c',email:'libre@example.org' }]
  const day = new Date().toISOString().slice(0,10)
  const state = { people,tasks:[
    { id:'1',title:'Vencida A',person:'a',due:'2020-01-01' },
    { id:'2',title:'Entrega B',people:['b'],due:day },
    { id:'3',title:'Compartida',people:['a','b'],publishOn:day },
    { id:'4',title:'Privada A',people:['a'],publishOn:day },
    { id:'5',title:'Sin asignar',people:[],due:day },
    { id:'6',title:'Finalizada B',people:['b'],status:'done' }
  ] }
  const store = memoryStore({ 'notification-log':{ completed:{ '6':Date.now() } } })
  const team = createTeam(null,() => state,{ IDEARIO_TZ:'UTC',IDEARIO_NOTIFY_HOUR:'25' },store)
  const inbox = async user => (await team.handle({ method:'GET' },null,'/api/inbox',user,json)).items
  await team.scheduled({ morning:true,weekly:true })
  const [a,b,c] = await Promise.all(people.map(inbox))
  assert.match(a.find(item => item.tag === 'overdue').body,/Vencida A/)
  assert.ok(!b.some(item => item.tag === 'overdue'))
  assert.match(a.find(item => item.tag === 'weekly').body,/0 completadas.*3 pendientes.*1 vencidas/)
  assert.match(b.find(item => item.tag === 'weekly').body,/1 completadas.*2 pendientes.*0 vencidas/)
  assert.match(a.find(item => item.tag === 'dates-' + day).body,/Compartida, Privada A/)
  assert.match(b.find(item => item.tag === 'dates-' + day).body,/Entrega B.*\n.*Compartida/)
  assert.doesNotMatch(JSON.stringify(a),/Entrega B|Sin asignar/)
  assert.doesNotMatch(JSON.stringify(b),/Vencida A|Privada A|Sin asignar/)
  assert.doesNotMatch(JSON.stringify(c),/weekly|overdue|Entregas de hoy|Publicaciones de hoy/)
})

test('La actividad de clientes respeta al responsable y la mención tiene prioridad',async () => {
  const people = [{ id:'a',...ana },{ id:'b',...sol }]
  const task = { id:'t',people:['b'] }
  const activity = [{ id:'comentario',task:'t' },{ id:'mencion',task:'t',mentionIds:['a'] }]
  const shares = createShares({
    store:memoryStore({ 'client-shares':{ activity } }),getState:() => ({ people,tasks:[task] }),
    isTeam:() => true,userFor:req => req.user,readBody:async req => req.body,json,events:() => {}
  })
  const list = (user,body) => shares.handle({ method:body ? 'POST' : 'GET',user,body },null,new URL('https://example.org/api/client-activity'))
  assert.deepEqual((await list(ana)).activity.map(entry => entry.id),['mencion'])
  assert.deepEqual((await list(sol)).activity.map(entry => entry.id),['comentario'])
  await list(ana,{ all:true })
  assert.equal((await list(sol)).pending,1)
  task.people = ['a']
  assert.equal((await list(sol)).pending,0)
  assert.equal((await list(ana)).pending,1)
})

test('Web Push prueba solo el dispositivo elegido de la cuenta y retira registros vencidos',async t => {
  const endpoint = 'https://web.push.apple.com/iphone'
  const saved = {}
  const team = createTeam(null,() => ({ people:[],tasks:[] }),{},memoryStore(saved))
  const call = (user,action,body) => team.handle({ method:'POST',headers:{ 'user-agent':'iPhone Safari' } },null,'/api/push/'+action,user,json,async () => body)
  const keys = { p256dh:'public',auth:'auth' }
  for (const url of [endpoint,'https://web.push.apple.com/mac']) {
    assert.equal((await call(ana,'subscribe',{ subscription:{ endpoint:url,keys } })).status,200)
  }
  const push = t.mock.method(webpush,'sendNotification',async () => {})
  assert.equal((await call(sol,'test',{ endpoint })).sent,0)
  assert.equal((await call(ana,'test',{ endpoint:'' })).status,400)
  const testId = crypto.randomUUID()
  assert.equal((await call(ana,'test',{ endpoint,testId })).sent,1)
  assert.equal(JSON.parse(push.mock.calls[0].arguments[1]).testId,testId)
  assert.equal(push.mock.calls[0].arguments[2].urgency,'high')
  assert.equal(push.mock.callCount(),1)
  assert.equal(push.mock.calls[0].arguments[0].endpoint,endpoint)
  push.mock.mockImplementation(async () => { throw Object.assign(Error(),{ statusCode:410 }) })
  const result = await call(ana,'test',{ endpoint })
  assert.equal(result.sent,0)
  assert.equal(result.expired,true)
  assert.deepEqual(saved['push-subscriptions'].map(item => item.subscription.endpoint),['https://web.push.apple.com/mac'])
})

test('En Safari sin botones, tocar el aviso abre la marca y conserva el mes',async () => {
  const events = {}
  let work,notification,opened
  const self = {
    Notification:{ maxActions:0 },location:{ origin:'https://ideario.example' },
    addEventListener:(key,handler) => { events[key] = handler },
    registration:{ showNotification:async (_,options) => { notification = options } },
    clients:{ matchAll:async () => [],openWindow:target => { opened = target } }
  }
  runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{ self,URL })
  const waitUntil = promise => { work = promise }
  const url = '/#brands/casa%20viva?mes=2027-01'
  events.push({ data:{ json:() => ({ url,title:'Revisión',body:'Nueva entrega' }) },waitUntil })
  await work
  assert.equal(notification.actions,undefined)
  assert.equal(notification.body,'Nueva entrega')
  events.notificationclick({ notification:{ ...notification,close() {} },waitUntil })
  await work
  assert.equal(opened,self.location.origin + url)
})

test('iPhone e iPad requieren el icono de inicio y Mac permite activar desde Safari',async () => {
  const js = readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
  const settings = js.slice(js.indexOf('const pushSupported ='),js.indexOf('function chromeDestination')) +
    js.slice(js.indexOf('function pushKeyBytes'),js.indexOf('// Al iniciar sesión con Google:'))
  for (const [platform,standalone,touch] of [['iPhone',false,5],['MacIntel',false,5],['iPhone',true,5],['MacIntel',false,0]]) {
    const calls = []
    const controls = {}
    const form = { querySelector:key => controls[key] ??= { dataset:{},hidden:true,addEventListener(type,fn) { this[type] = fn } } }
    controls['[data-push-settings]'] = form
    const endpoint = 'https://web.push.apple.com/example'
    const pushManager = {
      getSubscription:async () => null,
      subscribe:async options => {
        assert.equal(options.userVisibleOnly,true)
        assert.equal(options.applicationServerKey.length,65)
        return { endpoint,toJSON:() => ({ endpoint }),unsubscribe:async () => calls.push('unsubscribe') }
      }
    }
    const Notification = { permission:'default',requestPermission:async () => {
      calls.push('permission')
      return 'granted'
    } }
    let listener,token
    const context = {
      crypto,window:{ isSecureContext:true,Notification },nativeApp:null,Notification,form,
      navigator:{ platform,userAgent:platform,standalone,maxTouchPoints:touch,serviceWorker:{ ready:Promise.resolve({ pushManager }),
        addEventListener:(_,fn) => { listener = fn },removeEventListener:() => { listener = null } } },
      matchMedia:() => ({ matches:false }),atob,btoa,clearTimeout,setTimeout,
      accessRequest:async (path,method,body) => {
        calls.push(path)
        if (path === '/api/push/key') return webpush.generateVAPIDKeys()
        if (path === '/api/push/test') { assert.equal(body.endpoint,endpoint); token = body.testId }
        return { sent:1 }
      }
    }
    runInNewContext(settings+'\nsetupPushSettings(form)',context)
    await new Promise(resolve => setImmediate(resolve))
    const enable = controls['[data-push-enable]']
    if (touch && !standalone) {
      assert.match(controls['[data-push-status]'].textContent,/pantalla de inicio/)
      assert.equal(enable.hidden,true)
      assert.deepEqual(calls,[])
      continue
    }
    assert.equal(enable.hidden,false)
    assert.deepEqual(calls,['/api/push/key'])
    await enable.click()
    assert.equal(controls['[data-push-test]'].hidden,false)
    await controls['[data-push-test]'].click()
    assert.deepEqual(calls,['/api/push/key','permission','/api/push/subscribe','/api/push/test'])
    listener({ data:{ type:'push-test',testId:'otra prueba',shown:true } })
    assert.match(controls['[data-push-status]'].textContent,/Esperando confirmación/)
    listener({ data:{ type:'push-test',testId:token,shown:true } })
    assert.match(controls['[data-push-status]'].textContent,/Prueba recibida/)
    assert.equal(listener,null)
    await controls['[data-push-renew]'].click()
    assert.deepEqual(calls.slice(-4),['unsubscribe','/api/push/unsubscribe','/api/push/key','/api/push/subscribe'])
  }
})

test('La confirmación se envía tras mostrar la notificación, incluso si hay que quitar las acciones',async () => {
  let push,work,attempts = 0
  const messages = []
  const self = {
    addEventListener:(name,handler) => { if (name === 'push') push = handler },
    clients:{ matchAll:async () => [{ postMessage:data => messages.push(data) }] },
    registration:{ showNotification:async (_,options) => {
      attempts++
      assert.equal(messages.length,0)
      if (options.actions) throw Error('Acciones no disponibles')
    } }
  }
  runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{ self,URL })
  const testId = crypto.randomUUID()
  push({ data:{ json:() => ({ title:'Prueba',testId }) },waitUntil:promise => { work = promise } })
  await work
  assert.equal(attempts,2)
  assert.equal(messages.length,1)
  assert.equal(messages[0].testId,testId)
  assert.equal(messages[0].shown,true)
})
