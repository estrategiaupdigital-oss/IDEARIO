import test from 'node:test'
import assert from 'node:assert/strict'
import { createTeam } from '../team.mjs'

const ana = { id:'a',email:'ana@example.org',name:'Ana' }
const sol = { id:'s',email:'sol@example.org',name:'Sol' }
function setup() {
  const data = new Map()
  const store = {
    read:(key,fallback) => structuredClone(data.get(key) ?? fallback),
    write:(key,value) => data.set(key,structuredClone(value))
  }
  const state = { people:[ana,sol],tasks:[{ id:'uno' },{ id:'dos' },{ id:'borrada',deleted:true }] }
  const open = () => createTeam(null,() => state,{},store)
  let team = open()
  const call = (user,body,task = 'uno') => team.handle(
    { method:body ? 'POST' : 'GET',url:'/api/team-notes?task=' + task },null,'/api/team-notes',user,
    (_,status,result) => ({ status,...result }),async () => ({ task,...body }))
  const inbox = user => team.handle({ method:'GET' },null,'/api/inbox',user,(_,status,result) => ({ status,...result }))
  return { call,inbox,state,restart:() => { team = open() } }
}

test('Las observaciones se guardan por tarea fuera de los datos que se comparten',async () => {
  const { call,state,restart } = setup()
  assert.equal((await call(null)).status,401)
  assert.equal((await call(ana,null,'borrada')).status,404)
  assert.equal((await call(ana,{ action:'comment',text:'  ' })).status,400)
  const { items:[note] } = await call(ana,{ action:'comment',text:' Comentario interno ',author:sol.name,email:sol.email })
  assert.equal(note.author,ana.name)
  assert.equal(note.mine,true)
  assert.equal(note.text,'Comentario interno')
  assert.equal(JSON.stringify(state).includes(note.text),false)
  restart()
  assert.deepEqual((await call(sol,null,'dos')).items,[])
  const reply = { action:'comment',text:'Listo',replyTo:note.id }
  assert.equal((await call(sol,reply,'dos')).status,409)
  const { items } = await call(sol,reply)
  assert.equal(items[0].mine,false)
  assert.equal(items[1].replyTo,note.id)
  assert.equal(JSON.stringify(items).includes('@example.org'),false)
  const remove = { action:'delete',id:note.id }
  assert.equal((await call(sol,remove)).status,403)
  assert.deepEqual((await call(ana,remove)).items.map(item => item.text),['Listo'])
  assert.equal((await call(sol,reply)).status,409)
})

test('Cada persona puede cambiar o retirar su reacción sin afectar las demás',async () => {
  const { call,restart } = setup()
  const { items:[{ id }] } = await call(ana,{ action:'comment',text:'Revisar título' })
  const react = (user,emoji) => call(user,{ action:'react',id,emoji })
  assert.equal((await react(sol,'inválida')).status,400)
  await react(ana,'👍')
  await react(sol,'👍')
  assert.deepEqual((await react(sol,'👍')).items[0].counts,{ '👍':2 })
  assert.deepEqual((await react(sol,'🔥')).items[0].counts,{ '👍':1,'🔥':1 })
  restart()
  assert.equal((await call(ana)).items[0].reaction,'👍')
  assert.equal((await call(sol)).items[0].reaction,'🔥')
  assert.deepEqual((await react(ana,'')).items[0].counts,{ '🔥':1 })
})

test('Las menciones internas identifican la observación de tarea y solo llegan a la persona mencionada',async () => {
  const { call,inbox,restart } = setup()
  await call(ana,{ action:'comment',text:'@Sol revisa esta pieza' })
  restart()
  const { items } = await inbox(sol)
  assert.equal(items.length,1)
  assert.equal(items[0].tag,'note-uno')
  assert.equal(items[0].card.task,'uno')
  assert.equal((await inbox(ana)).items.length,0)
})
