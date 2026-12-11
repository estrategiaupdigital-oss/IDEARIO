// Une la app en un solo archivo HTML (vista previa sin servidor) para abrirla con Edge.
// No modifica ../public: trabaja sobre copias en memoria.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const pub = new URL('../public/', import.meta.url)
const read = file => readFileSync(new URL(file, pub))
const data = (file, type) => `data:${type};base64,${read(file).toString('base64')}`
const replaceOnce = (text, old, value) => {
  if (!text.includes(old)) throw Error('No se encontró: ' + old)
  return text.split(old).join(typeof value === 'function' ? value() : value)
}
let css = read('style.css').toString()
css = replaceOnce(css, '/fonts/dm-sans.woff2', data('fonts/dm-sans.woff2', 'font/woff2'))
css = replaceOnce(css, '/fonts/manrope.woff2', data('fonts/manrope.woff2', 'font/woff2'))
let js = read('app.js').toString()
js = replaceOnce(js, '"/assistant-robot.webp', '"' + data('assistant-robot.webp', 'image/webp'))
const seed = readFileSync(new URL('../seed.json', import.meta.url), 'utf8')
const preview = readFileSync(new URL('../android-preview/preview.js', import.meta.url), 'utf8')
const icon = data('icon-192.png', 'image/png')
let html = read('index.html').toString()
html = replaceOnce(html, '<link rel="manifest" href="/manifest.webmanifest">\n', '')
html = replaceOnce(html, '<link rel="apple-touch-icon" href="/icon-192.png?v=ideario">\n', '')
html = replaceOnce(html, '<link rel="icon" href="/icon-192.png?v=ideario">', `<link rel="icon" href="${icon}">`)
html = replaceOnce(html, '<link id="workspace-style" rel="stylesheet" href="/style.css">', () => `<style id="workspace-style">${css}</style>`)
const safe = text => text.replace(/<\/script/gi, '<\\/script')
html = replaceOnce(html, '<script type="module" src="/app.js"></script>', () =>
  `<script>window.IDEARIO_SEED=${safe(seed)}</script>\n<script>${safe(preview)}</script>\n<script type="module">${safe(js)}</script>`)
mkdirSync(new URL('./build/', import.meta.url), { recursive: true })
writeFileSync(new URL('./build/Ideario.html', import.meta.url), html)
console.log('Ideario.html', (html.length / 1024).toFixed(0) + ' KB')
