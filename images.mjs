import { createHash } from 'node:crypto'

// Fotos del espacio de trabajo (perfiles y marcas).
// Antes viajaban dentro de los datos como texto (data URL). Ahora se guardan una sola vez, aparte,
// y los datos solo llevan un enlace corto: /img/<huella>.webp. Así guardar una tarea ya no reenvía las fotos.
const DATA_URL = /^data:image\/(webp|png);base64,([A-Za-z0-9+/=]+)$/
const IMAGE_PATH = /^\/img\/([a-f0-9]{32})\.(webp|png)$/

export function createImages(store) {
  // Todas las fotos van en un único documento ("images"): solo se reescribe cuando alguien sube una foto.
  let images = store.read('images',{}) || {}

  const used = (value,found = new Set()) => {
    if (typeof value === 'string') {
      const match = value.match(IMAGE_PATH)
      if (match) found.add(match[1])
    } else if (value && typeof value === 'object') for (const item of Object.values(value)) used(item,found)
    return found
  }

  // Cambia cada foto en texto por su enlace. Devuelve true si guardó alguna foto nueva.
  function extract(workspace) {
    let added = false
    const walk = value => {
      if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index++) value[index] = convert(value[index])
      } else if (value && typeof value === 'object') {
        for (const key of Object.keys(value)) value[key] = convert(value[key])
      }
    }
    const convert = value => {
      if (typeof value !== 'string') { walk(value); return value }
      const match = value.length > 64 && value.match(DATA_URL)
      if (!match) return value
      const [,type,data] = match
      const hash = createHash('sha256').update(Buffer.from(data,'base64')).digest('hex').slice(0,32)
      if (!images[hash]) {
        images = { ...images,[hash]:{ type,data } }
        added = true
      }
      return `/img/${hash}.${type}`
    }
    walk(workspace)
    if (added) {
      // Se quitan las fotos que ya nadie usa (por ejemplo, una foto de perfil reemplazada).
      const keep = used(workspace)
      images = Object.fromEntries(Object.entries(images).filter(([hash]) => keep.has(hash)))
      store.write('images',images)
    }
    return added
  }

  // Sirve una foto. Cada enlace es único por contenido, así que el navegador puede guardarla para siempre.
  function serve(req,res,path) {
    const match = path.match(IMAGE_PATH)
    if (!match) return false
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{ Allow:'GET, HEAD' }).end()
    const image = images[match[1]]
    if (!image || image.type !== match[2]) return res.writeHead(404,{ 'Cache-Control':'no-store' }).end()
    const body = Buffer.from(image.data,'base64')
    res.writeHead(200,{ 'Content-Type':`image/${image.type}`,'Content-Length':body.length,
      'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff' })
    return res.end(req.method === 'HEAD' ? undefined : body)
  }

  return { extract,serve,all:() => images }
}
