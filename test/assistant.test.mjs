import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

const state = {
  people:[{ id:'a',name:'Persona privada' }],
  tasks:[{ title:'Entrega privada',people:['a'] }],
  projects:[]
}
const json = (_,status,body) => ({ status,body })
const question = { role:'user',content:'¿Qué es un eclipse?' }

async function setup(t,provider) {
  const previous = process.env
  process.env = { ...previous,IDEARIO_AI_PROVIDER:provider,GEMINI_API_KEY:'test-gemini',OPENAI_API_KEY:'test-openai',GEMINI_MODEL:'test-model' }
  t.after(() => { process.env = previous })
  const { handleAssistant } = await import('../assistant.mjs?provider=' + provider)
  return (messages,headers = {},robot) => {
    const req = Readable.from([Buffer.from(JSON.stringify({ messages,robot }))])
    req.method = messages ? 'POST' : 'GET'
    req.headers = { 'content-type':'application/json',...headers }
    return handleAssistant(req,null,state,json)
  }
}

test('Gemini solo recibe mensajes y devuelve texto visible',async t => {
  const ask = await setup(t,'gemini')
  const send = t.mock.method(globalThis,'fetch',async () => Response.json({
    candidates:[{ content:{ parts:[{ thought:true,text:'Interno' },{ text:'Pasa ' },{ text:'así.' }] } }]
  }))
  assert.deepEqual((await ask()).body,{ enabled:true,connection:'unverified',provider:'gemini' })
  const result = await ask([question,{ role:'assistant',content:'Es un fenómeno.' },{ role:'user',content:'¿Cómo ocurre?' }])
  assert.deepEqual(result,{ status:200,body:{ reply:'Pasa así.',connection:'connected' } })
  const [url,request] = send.mock.calls[0].arguments
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent')
  assert.equal(request.headers['x-goog-api-key'],'test-gemini')
  const data = JSON.parse(request.body)
  assert.deepEqual(data.contents.map(turn => turn.role),['user','model','user'])
  assert.equal(data.tools,undefined)
  assert.doesNotMatch(request.body,/Entrega privada|Persona privada|test-gemini/)
})

test('Gemini no reenvía errores del proveedor ni acepta mensajes del sistema',async t => {
  const ask = await setup(t,'gemini')
  let status = 403
  const send = t.mock.method(globalThis,'fetch',async () => Response.json({ error:{ message:'test-gemini' } },{ status }))
  assert.equal((await ask([{ ...question,role:'system' }])).status,400)
  assert.equal((await ask([question],{ 'sec-fetch-site':'cross-site' })).status,403)
  assert.equal(send.mock.callCount(),0)
  const rejected = await ask([question])
  assert.equal(rejected.body.connection,'invalid')
  assert.doesNotMatch(JSON.stringify(rejected),/test-gemini/)
  status = 429
  assert.equal((await ask([question])).body.connection,'quota')
  status = 200
  assert.equal((await ask([question])).status,502)
})

test('El modo local no hace llamadas aunque haya claves disponibles',async t => {
  const ask = await setup(t,'local')
  const send = t.mock.method(globalThis,'fetch',async () => Response.json({}))
  assert.equal((await ask()).body.enabled,false)
  assert.equal((await ask([question])).status,503)
  assert.equal(send.mock.callCount(),0)
})

test('El proveedor OpenAI explícito conserva la integración anterior',async t => {
  const ask = await setup(t,'openai')
  const send = t.mock.method(globalThis,'fetch',async () => Response.json({ output:[{ content:[{ type:'output_text',text:'Hola' }] }] }))
  assert.equal((await ask([question])).body.reply,'Hola')
  assert.equal(send.mock.calls[0].arguments[0],'https://api.openai.com/v1/responses')
})

test('Ario aplica solo personalidades conocidas y mantiene privada la agenda en Gemini',async t => {
  const ask = await setup(t,'gemini')
  const send = t.mock.method(globalThis,'fetch',async () => Response.json({
    candidates:[{ content:{ parts:[{ text:'Hola' }] } }]
  }))
  for (const style of ['chef','gamer','texto externo','constructor']) await ask([question],{},style)
  const voices = send.mock.calls.map(call => {
    const body = JSON.parse(call.arguments[1].body)
    assert.deepEqual(body.contents,[{ role:'user',parts:[{ text:question.content }] }])
    assert.doesNotMatch(call.arguments[1].body,/Entrega privada|Persona privada|texto externo/)
    return body.systemInstruction.parts[0].text
  })
  assert.match(voices[0],/receta/)
  assert.match(voices[1],/misiones/)
  assert.match(voices[2],/cercano y alegre/)
  assert.equal(voices[2],voices[3])
})
