import test from 'node:test'
import assert from 'node:assert/strict'
import { createAccess } from '../access.mjs'
import { createShares } from '../shares.mjs'

const token = 'a'.repeat(43)
const origin = 'https://example.org'
const json = (_,status,body) => ({ status,...body })
function portal() {
  const task = { id:'one',project:'p',status:'done',statusOption:'published',people:['p1','p2'],priority:'Alta',
    due:'2026-11-30',publishOn:'2027-01-01',planningMonth:'2026-12',format:'Reel',title:'Portada',
    notes:'Verificar color',references:'Logo',editLink:'https://example.org/video',resourceLink:'https://example.org/assets',
    postType:'Caption de prueba',copy:'Hola',privateNote:'secreto' }
  const state = {
    people:[{ id:'p1',name:'Ana',email:'privado@example.org' },{ id:'p2',name:'Sara' }],
    projects:[{ id:'p',name:'Sitio web',brand:'Casa Viva' },{ id:'b',name:'Campaña privada',brand:'Otra' }],
    taskLabelColors:{ 'status:published':'#3366ff','format:reel':'#acdf42','status:todo':'secreto','format:privado':'#cdef12' },
    taskFieldLabels:{ editLink:'Revisión',internal:'secreto' },taskStatusNames:{ todo:'Pendientes' },
    taskPriorityNames:{ Alta:'Urgente' },taskStatuses:[{ id:'published',name:'Publicado' }],
    tasks:[task,{ id:'two',project:'p',status:'todo',due:'2027-01-15' },{ id:'three',project:'p',person:'p2' },
      { ...task,id:'other',project:'b' },{ ...task,id:'deleted',deleted:true },{ ...task,id:'gone',deletedAt:123 }]
  }
  const expires = Date.now()+60000
  const values = {
    'client-shares':{ shares:[{ token,brand:'casa viva',month:'2026-12',enabled:true,permissions:{ copy:true } }] },
    'client-access':{ invites:[{ id:'i',brand:'casa viva',projectIds:['p'],expires }],comments:[] },
    sessions:[['client',{ user:{ invite:'i',name:'Cliente' },expires }]]
  }
  const store = { read:(key,fallback) => values[key] ?? fallback,write:(key,value) => { values[key] = value } }
  const access = createAccess('.',{
    IDEARIO_AUTH:'google',IDEARIO_ORIGIN:origin,GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',IDEARIO_TEAM_EMAILS:'test@example.org'
  },fetch,{ store,getState:() => state })
  const shares = createShares({ store,getState:() => state,comments:access.comments,readBody:async req => req.body,json,
    updateWorkspace:async update => update(state),events:() => {} })
  return {
    byCode:(brand='casa viva') => access.handle({ method:'GET',headers:{ cookie:'ideario_session=client' } },null,
      new URL('/api/client-schedule?brand=' + encodeURIComponent(brand),origin),state,json),
    shared:body => shares.handle({ method:body ? 'POST' : 'GET',body },{ setHeader() {} },
      new URL('/api/shared/' + token + (body ? '/field' : ''),origin))
  }
}

test('El código incluye todos los meses y las tareas sin fecha solo de la marca autorizada',async () => {
  const api = portal()
  const schedule = await api.byCode()
  assert.equal(schedule.status,200)
  assert.deepEqual(schedule.tasks.map(task => task.id),['one','two','three'])
  assert.equal(schedule.tasks[1].status,'Pendientes')
  assert.equal(schedule.tasks[1].statusColor,undefined)
  assert.deepEqual(schedule.tasks[2].people,['Sara'])
  assert.equal((await api.byCode('otra')).status,403)
})

test('El enlace mensual conserva el mes del tablero, las columnas y los permisos de edición',async () => {
  const api = portal()
  const result = await api.shared()
  assert.equal(result.status,200)
  assert.equal(result.tasks.length,1)
  const [task] = result.tasks
  assert.equal(task.id,'one')
  assert.equal(task.month,'2026-12')
  assert.equal(task.status,'Publicado')
  assert.equal(task.stage,'done')
  assert.equal(task.statusColor,'#3366ff')
  assert.equal(task.formatColor,'#acdf42')
  assert.equal(task.priority,'Urgente')
  assert.equal(result.fields.editLink,'Revisión')
  assert.equal(result.fields.postType,'Caption')
  assert.deepEqual(task.people,['Ana','Sara'])
  assert.equal(task.project,'Sitio web')
  assert.equal(task.editLink,'https://example.org/video')
  assert.equal(task.resourceLink,'https://example.org/assets')
  assert.doesNotMatch(JSON.stringify(result),/privado@|secreto|Campaña privada|#cdef12/)
  const { observations,...fromCode } = (await api.byCode()).tasks[0]
  assert.deepEqual(fromCode,task)
  assert.equal((await api.shared({ task:'one',field:'editLink',value:'' })).status,403)
  for (const id of ['two','deleted','gone','other']) {
    assert.equal((await api.shared({ task:id,field:'copy',value:'Texto' })).status,404)
  }
  assert.equal((await api.shared({ task:'one',field:'copy',value:'Texto' })).tasks[0].copy,'Texto')
})
