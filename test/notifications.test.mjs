import test from 'node:test'
import assert from 'node:assert/strict'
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
  const comment = text => team.commentAdded(task,{ author:author.name,email:author.email,text },state)
  comment('Hola @Ana, revisa esto')
  comment('Correo de prueba usuario@ana.com, @Anabel y @Jorge')
  assert.equal(push.mock.callCount(),0)
  comment('Hola @ANA MARIA, revisa esto @Ana María López')
  const updated = { people,tasks:[{ ...task,copy:'Revisar con @Ana María López' }] }
  team.workspaceChanged(state,updated,author)
  team.workspaceChanged(updated,updated,author)
  team.workspaceChanged({ people,tasks:[] },{ people,tasks:[{ ...task,people:[],description:'@Ana María' }] },author)
  assert.equal((await inbox(target)).unread,3)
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
