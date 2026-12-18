import test from 'node:test'
import assert from 'node:assert/strict'
import { createImages } from '../images.mjs'

const memory = () => { const data = new Map(); return { data,read:(n,f) => data.has(n) ? structuredClone(data.get(n)) : f,write:(n,v) => data.set(n,structuredClone(v)) } }
const photo = 'data:image/webp;base64,' + Buffer.from('foto-de-prueba-'.repeat(10)).toString('base64')
const fakeRes = () => { const r = { headers:null,status:0,body:null }; return Object.assign(r,{ writeHead(s,h) { r.status = s; r.headers = h; return r },end(b) { r.body = b; return r } }) }

test('las fotos se guardan aparte y los datos solo llevan el enlace',() => {
  const store = memory(), images = createImages(store)
  const ws = { people:[{ id:'a',photo }],brandProfiles:[{ key:'x',photo,cover:photo }],tasks:[] }
  assert.equal(images.extract(ws),true)
  assert.match(ws.people[0].photo,/^\/img\/[a-f0-9]{32}\.webp$/)
  assert.equal(ws.brandProfiles[0].cover,ws.people[0].photo)
  assert.equal(Object.keys(store.data.get('images')).length,1)
  assert.equal(images.extract(ws),false)
  const res = fakeRes()
  images.serve({ method:'GET' },res,ws.people[0].photo)
  assert.equal(res.status,200)
  assert.equal(Buffer.compare(res.body,Buffer.from(photo.split(',')[1],'base64')),0)
  assert.match(res.headers['Cache-Control'],/immutable/)
})

test('al cambiar una foto se borra la que ya nadie usa',() => {
  const store = memory(), images = createImages(store)
  const ws = { people:[{ id:'a',photo }] }
  images.extract(ws)
  ws.people[0].photo = 'data:image/png;base64,' + Buffer.from('otra-foto-'.repeat(10)).toString('base64')
  images.extract(ws)
  assert.deepEqual(Object.keys(store.data.get('images')),[ws.people[0].photo.slice(5,37)])
  const res = fakeRes()
  images.serve({ method:'GET' },res,'/img/' + '0'.repeat(32) + '.webp')
  assert.equal(res.status,404)
})
