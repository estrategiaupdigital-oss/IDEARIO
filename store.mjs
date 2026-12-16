// Almacenamiento de los datos de Ideario.
// - Sin configuración: archivos JSON en NEXO_DATA_DIR (como siempre).
// - Con una cuenta de servicio de Firebase: los datos se guardan en Firestore (Google), gratis y permanentes,
//   aunque el servidor se reinicie o se vuelva a publicar. También se deja una copia local en archivos.
import { createSign } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PART = 700_000 // Firestore admite documentos de hasta 1 MB: los datos grandes se guardan en partes.
const base64url = value => Buffer.from(value).toString('base64url')

// Lee la cuenta de servicio aunque se haya copiado de forma imperfecta: el archivo JSON tal cual, con texto de más
// alrededor, o copiado desde la vista "ordenada" del navegador (clave y "valor" en cada línea, sin llaves ni dos puntos).
export function parseServiceAccount(text) {
  const raw = String(text).replace(/^\uFEFF/,'').trim()
  const attempts = [raw]
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start >= 0 && end > start) attempts.push(raw.slice(start,end + 1))
  if (!raw.startsWith('{') && /^[A-Za-z0-9+/=\s]+$/.test(raw)) attempts.push(Buffer.from(raw,'base64').toString('utf8'))
  let account
  for (const attempt of attempts) {
    try { account = JSON.parse(attempt); break } catch {}
  }
  if (!account) {
    account = {}
    const lines = raw.split(/\r?\n/)
    for (let index = 0; index < lines.length; index++) {
      const match = lines[index].match(/^\s*"?([A-Za-z0-9_]+)"?\s*:?\s*(".*)$/)
      if (!match) continue
      let value = match[2].replace(/,\s*$/,'').trimEnd()
      // Un valor puede ocupar varias líneas (por ejemplo, la clave privada mostrada con saltos de línea reales).
      while (!/[^\\]"$/.test(value) && index + 1 < lines.length) value += '\n' + lines[++index].replace(/,\s*$/,'').trimEnd()
      try { account[match[1]] = JSON.parse(value.replace(/\n/g,'\\n')) } catch { account[match[1]] = value.replace(/^"|"$/g,'') }
    }
  }
  if (typeof account.private_key === 'string' && !account.private_key.includes('\n')) account.private_key = account.private_key.replace(/\\n/g,'\n')
  if (!account.client_email || !account.private_key?.includes('PRIVATE KEY') || !account.project_id) {
    throw Error('La cuenta de servicio de Firebase está incompleta o mal copiada. Ábrela con el Bloc de notas y pégala completa, desde { hasta }.')
  }
  return account
}

export function serviceAccount(env) {
  if (env.FIREBASE_SERVICE_ACCOUNT?.trim()) return parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT)
  for (const file of [env.GOOGLE_APPLICATION_CREDENTIALS,'/etc/secrets/firebase.json']) {
    if (file && existsSync(file)) return parseServiceAccount(readFileSync(file,'utf8'))
  }
}

function firestoreClient(env) {
  const emulator = env.FIRESTORE_EMULATOR_HOST
  const account = serviceAccount(env)
  const project = env.FIREBASE_PROJECT_ID || account?.project_id
  if (!project || (!account && !emulator)) return
  const root = `${emulator ? 'http://' + emulator : 'https://firestore.googleapis.com'}/v1/projects/${project}/databases/(default)/documents`
  let token = { value:'',expires:0 }
  async function auth() {
    if (emulator) return 'Bearer owner'
    if (token.expires > Date.now() + 60_000) return 'Bearer ' + token.value
    const now = Math.floor(Date.now() / 1000)
    const unsigned = base64url(JSON.stringify({ alg:'RS256',typ:'JWT' })) + '.' + base64url(JSON.stringify({
      iss:account.client_email,scope:'https://www.googleapis.com/auth/datastore',
      aud:'https://oauth2.googleapis.com/token',iat:now,exp:now + 3600
    }))
    const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key,'base64url')
    const response = await fetch('https://oauth2.googleapis.com/token',{
      method:'POST',signal:AbortSignal.timeout(15000),
      body:new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned + '.' + signature })
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok || !result.access_token) throw Error('Firebase rechazó la cuenta de servicio: ' + (result.error_description || response.status))
    token = { value:result.access_token,expires:Date.now() + (result.expires_in || 3600) * 1000 }
    return 'Bearer ' + token.value
  }
  async function call(path,options = {}) {
    const response = await fetch(root + path,{
      ...options,signal:AbortSignal.timeout(30000),
      headers:{ Authorization:await auth(),'Content-Type':'application/json' }
    })
    if (response.status === 404 && options.allowMissing) return null
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw Error(`Firestore ${response.status}: ${result.error?.message || ''}`)
    return result
  }
  async function list(path) {
    const documents = []
    let pageToken = ''
    do {
      const result = await call(`${path}?pageSize=300${pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''}`,{ allowMissing:true })
      documents.push(...(result?.documents || []))
      pageToken = result?.nextPageToken || ''
    } while (pageToken)
    return documents
  }
  const docName = path => root.replace(/^https?:\/\/[^/]+\/v1\//,'') + path
  return {
    project,
    async loadAll() {
      const values = new Map()
      for (const meta of await list('/ideario')) {
        const id = meta.name.split('/').pop()
        const parts = Number(meta.fields?.parts?.integerValue || 0)
        const version = meta.fields?.version?.stringValue || ''
        const chunks = (await list(`/ideario/${id}/parts`))
          .filter(doc => doc.fields?.version?.stringValue === version)
          .map(doc => [Number(doc.fields.index.integerValue),doc.fields.data.stringValue])
          .sort((a,b) => a[0] - b[0])
        if (chunks.length !== parts) throw Error(`Datos incompletos en Firestore (${id})`)
        values.set(id,JSON.parse(chunks.map(([,data]) => data).join('')))
      }
      return values
    },
    // Guarda todas las partes y el índice en una sola operación atómica: nunca queda un guardado a medias.
    async save(id,text,previousParts) {
      const version = Date.now().toString(36) + Math.random().toString(36).slice(2,6)
      const parts = Math.max(1,Math.ceil(text.length / PART))
      const writes = []
      for (let index = 0; index < parts; index++) {
        writes.push({ update:{ name:docName(`/ideario/${id}/parts/${index}`),fields:{
          index:{ integerValue:String(index) },version:{ stringValue:version },data:{ stringValue:text.slice(index * PART,(index + 1) * PART) }
        } } })
      }
      for (let index = parts; index < previousParts; index++) writes.push({ delete:docName(`/ideario/${id}/parts/${index}`) })
      writes.push({ update:{ name:docName(`/ideario/${id}`),fields:{
        parts:{ integerValue:String(parts) },version:{ stringValue:version },updatedAt:{ timestampValue:new Date().toISOString() }
      } } })
      await call(':commit',{ method:'POST',body:JSON.stringify({ writes }) })
      return parts
    }
  }
}

// Almacenamiento en archivos (sin Firestore); también es el valor por defecto de los módulos.
export function fileStore(dir) {
  mkdirSync(dir,{ recursive:true })
  const fileOf = name => join(dir,name + '.json')
  return {
    kind:'archivos',
    read:(name,fallback) => { try { return existsSync(fileOf(name)) ? JSON.parse(readFileSync(fileOf(name),'utf8')) : fallback } catch { return fallback } },
    write:(name,value) => {
      writeFileSync(fileOf(name) + '.tmp',JSON.stringify(value),{ mode:0o600 })
      renameSync(fileOf(name) + '.tmp',fileOf(name))
    },
    flush:async () => {}
  }
}

export async function openStore(dir,env = process.env) {
  mkdirSync(dir,{ recursive:true })
  const fileOf = name => join(dir,name + '.json')
  const saveFile = (name,value) => {
    const file = fileOf(name)
    writeFileSync(file + '.tmp',JSON.stringify(value),{ mode:0o600 })
    renameSync(file + '.tmp',file)
  }
  const readFile = name => existsSync(fileOf(name)) ? JSON.parse(readFileSync(fileOf(name),'utf8')) : undefined
  const remote = firestoreClient(env)
  if (!remote) return fileStore(dir)

  // Firestore: se cargan los datos al iniciar. Si Firestore está vacío y hay archivos locales, se suben.
  let cache
  for (let attempt = 1; ; attempt++) {
    try {
      cache = await remote.loadAll()
      break
    } catch (error) {
      if (attempt >= 5) throw error
      console.error('No se pudo leer Firestore, reintentando…',error.message)
      await new Promise(resolve => setTimeout(resolve,attempt * 2000))
    }
  }
  const parts = new Map()
  const queue = new Map() // nombre -> texto pendiente de guardar
  const running = new Map()
  let failures = 0
  function persist(name) {
    if (running.has(name)) return running.get(name)
    const job = (async () => {
      while (queue.has(name)) {
        const text = queue.get(name)
        queue.delete(name)
        try {
          parts.set(name,await remote.save(name,text,parts.get(name) ?? 0))
          failures = 0
        } catch (error) {
          failures++
          console.error(`No se pudo guardar "${name}" en Firestore:`,error.message)
          if (!queue.has(name)) queue.set(name,text)
          await new Promise(resolve => setTimeout(resolve,Math.min(30000,1000 * 2 ** Math.min(failures,5))))
        }
      }
    })().finally(() => running.delete(name))
    running.set(name,job)
    return job
  }
  const write = (name,value) => {
    cache.set(name,value)
    try { saveFile(name,value) } catch {}
    queue.set(name,JSON.stringify(value))
    persist(name)
  }
  for (const name of ['workspace','team-notes','client-access','client-shares','push-subscriptions','notification-log','vapid','sessions']) {
    if (!cache.has(name)) {
      const local = (() => { try { return readFile(name) } catch {} })()
      if (local !== undefined) write(name,local)
    }
  }
  console.log(`Datos guardados en Firestore (proyecto ${remote.project}).`)
  return {
    kind:'firestore',
    read:(name,fallback) => cache.has(name) ? structuredClone(cache.get(name)) : fallback,
    write,
    async flush() {
      for (const name of queue.keys()) persist(name)
      await Promise.all(running.values())
    }
  }
}
