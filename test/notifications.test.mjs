import test from 'node:test'
import assert from 'node:assert/strict'
import { createShares } from '../shares.mjs'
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
