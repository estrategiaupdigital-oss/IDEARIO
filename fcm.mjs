// Avisos para la app de Android (Firebase Cloud Messaging), con la misma cuenta de servicio de Firebase.
import { createSign } from 'node:crypto'
import { serviceAccount } from './store.mjs'

const base64url = value => Buffer.from(value).toString('base64url')

export function createFcm(env = process.env,request = fetch) {
  let account
  try { account = serviceAccount(env) } catch {}
  const project = env.FIREBASE_PROJECT_ID || account?.project_id
  const endpoint = env.FCM_ENDPOINT || (project ? `https://fcm.googleapis.com/v1/projects/${project}/messages:send` : '')
  const ready = Boolean(endpoint && (account || env.FCM_ENDPOINT))
  let token = { value:'',expires:0 }
  async function auth() {
    if (!account) return 'Bearer prueba'
    if (token.expires > Date.now() + 60_000) return 'Bearer ' + token.value
    const now = Math.floor(Date.now() / 1000)
    const unsigned = base64url(JSON.stringify({ alg:'RS256',typ:'JWT' })) + '.' + base64url(JSON.stringify({
      iss:account.client_email,scope:'https://www.googleapis.com/auth/firebase.messaging',
      aud:'https://oauth2.googleapis.com/token',iat:now,exp:now + 3600
    }))
    const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key,'base64url')
    const response = await request('https://oauth2.googleapis.com/token',{
      method:'POST',signal:AbortSignal.timeout(15000),
      body:new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned + '.' + signature })
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok || !result.access_token) throw Error('Firebase rechazó la cuenta de servicio para avisos')
    token = { value:result.access_token,expires:Date.now() + (result.expires_in || 3600) * 1000 }
    return 'Bearer ' + token.value
  }
  let lastError = ''
  // Devuelve 'sent', 'gone' (el teléfono ya no existe: se borra) o 'failed'.
  async function send(deviceToken,payload) {
    if (!ready) return 'failed'
    try {
      const data = Object.fromEntries(Object.entries({ title:payload.title,body:payload.body,url:payload.url,tag:payload.tag,card:payload.card ? JSON.stringify(payload.card) : undefined })
        .filter(([,value]) => value !== undefined && value !== null).map(([key,value]) => [key,String(value)]))
      const response = await request(endpoint,{
        method:'POST',signal:AbortSignal.timeout(15000),
        headers:{ Authorization:await auth(),'Content-Type':'application/json' },
        body:JSON.stringify({ message:{ token:deviceToken,data,android:{ priority:'HIGH',ttl:'86400s' } } })
      })
      if (response.ok) { lastError = ''; return 'sent' }
      const result = await response.json().catch(() => ({}))
      const code = result.error?.details?.find(detail => detail.errorCode)?.errorCode || result.error?.status
      if (response.status === 404 || code === 'UNREGISTERED' || (response.status === 400 && code === 'INVALID_ARGUMENT')) return 'gone'
      lastError = `${response.status} ${result.error?.message || ''}`.trim()
      console.error('Avisos de Android:',lastError)
      return 'failed'
    } catch (error) {
      lastError = error.message
      return 'failed'
    }
  }
  return { ready,send,status:() => ({ ready,lastError }) }
}
