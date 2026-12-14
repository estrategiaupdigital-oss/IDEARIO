// Página pública del cronograma compartido (sin registro ni inicio de sesión).
const token = location.pathname.split('/').pop()
const api = '/api/shared/' + token
const root = document.getElementById('share')
const dialog = document.getElementById('share-comments')
const editor = document.getElementById('share-editor')
const toastBox = document.getElementById('share-toast')
const nameInput = document.getElementById('share-name')
const esc = value => String(value ?? '').replace(/[&<>"']/g,c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c])
const store = {
  get:(key,fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } },
  set:(key,value) => { try { localStorage.setItem(key,JSON.stringify(value)) } catch {} }
}
const seenKey = 'ideario-share-seen-' + token.slice(0,12)
let seen = store.get(seenKey,{})
let data
let editing = null
let pending = null
let changed = new Map()
let openTask = null
let toastTimer
let ownChangeUntil = 0

nameInput.value = store.get('ideario-share-name','')
nameInput.addEventListener('input',() => store.set('ideario-share-name',nameInput.value.trim()))

const monthFormat = new Intl.DateTimeFormat('es',{ month:'long',year:'numeric',timeZone:'UTC' })
const dayFormat = new Intl.DateTimeFormat('es',{ day:'numeric',month:'short',timeZone:'UTC' })
const stampFormat = new Intl.DateTimeFormat('es',{ dateStyle:'medium',timeStyle:'short' })
const monthName = month => { const text = monthFormat.format(new Date(month + '-01T12:00:00Z')); return text[0].toUpperCase() + text.slice(1) }
const shortDay = day => day ? dayFormat.format(new Date(day + 'T12:00:00Z')) : ''
const kinds = { comment:'Comentario',suggestion:'Sugerencia',change:'Solicitud de cambio' }

const toastIcons = {
  ok:'<path d="M20 6 9 17l-5-5"/>',
  error:'<path d="M12 8v5m0 3.5v.01"/><path d="M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  info:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/>'
}

function toast(message,kind = 'ok') {
  // Aviso con ícono según el tipo (estilo Sonner), igual que en la app del equipo.
  const icon = document.createElement('span')
  icon.className = 'share-toast-icon'
  icon.setAttribute('aria-hidden','true')
  icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${toastIcons[kind] || toastIcons.info}</svg>`
  const text = document.createElement('span')
  text.textContent = String(message).replace(/^✓\s*/,'')
  toastBox.replaceChildren(icon,text)
  toastBox.dataset.kind = kind
  toastBox.setAttribute('role',kind === 'error' ? 'alert' : 'status')
  toastBox.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastBox.hidden = true },3200)
}

async function request(path = '',body) {
  const response = await fetch(api + path,{
    method:body ? 'POST' : 'GET',cache:'no-store',
    headers:body ? { 'Content-Type':'application/json' } : undefined,
    body:body ? JSON.stringify(body) : undefined
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(Error(result.error || 'No se pudo completar la acción.'),{ status:response.status })
  return result
}

const teamReplies = task => data.thread.filter(entry => entry.task === task && entry.team).length
const threadFor = task => data.thread.filter(entry => entry.task === task)

const longFields = ['notes','copy']
const isLong = text => String(text || '').length > 140 || String(text || '').split('\n').length > 3
const editIcon = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>'
const viewIcon = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'

// Celda de la tabla: los textos largos se ven en 3 líneas; leer y editar se hace en una ventana emergente.
function cell(task,field,content,extra = '') {
  const editable = data.permissions[field] === true
  const flash = changed.get(task.id)?.has(field) ? ' changed' : ''
  const long = longFields.includes(field)
  const full = long && isLong(task[field])
  const label = esc(data.fields[field]).toLowerCase()
  return `<td class="share-cell${flash} ${extra}" data-field="${field}"><div class="share-cell-view">
    <span class="share-text${long ? ' share-clamp' : ''}">${content || '<span class="share-empty">—</span>'}</span>
    <span class="share-cell-actions">
      ${full ? `<button class="share-edit-btn share-view-btn" type="button" data-view="${esc(task.id)}" data-field="${field}" aria-label="Ver ${label} completo">${viewIcon}Ver todo</button>` : ''}
      ${editable ? `<button class="share-edit-btn" type="button" data-edit="${esc(task.id)}" data-field="${field}" aria-label="Editar ${label}">${editIcon}Editar</button>` : ''}
    </span>
    ${flash ? '<span class="share-updated">Actualizado</span>' : ''}
  </div></td>`
}

// Ventana emergente para leer o editar un campo.
function renderEditor() {
  const task = data?.tasks.find(entry => entry.id === editing?.task)
  if (!task) { if (editor.open) editor.close(); return }
  const { field,readOnly } = editing
  const label = esc(data.fields[field])
  const value = editing.draft
  const control = field === 'postType' || field === 'title'
    ? `<input name="value" value="${esc(value)}" maxlength="${field === 'title' ? 150 : 60}" ${field === 'title' ? 'required' : ''} aria-label="${label}">`
    : `<textarea name="value" rows="10" maxlength="${field === 'copy' ? 4000 : 2000}" aria-label="${label}">${esc(value)}</textarea>`
  editor.innerHTML = `<header class="share-dialog-head"><div><p class="share-kicker">${label}</p><h2 id="share-editor-title">${esc(task.title)}</h2></div>
      <button class="share-btn" type="button" data-close aria-label="Cerrar">✕</button></header>
    ${readOnly
      ? `<div class="share-editor-body"><div class="share-read">${esc(task[field] || '—')}</div></div>
        <footer class="share-editor-foot">${data.permissions[field] === true ? `<button class="share-btn primary" type="button" data-edit="${esc(task.id)}" data-field="${field}">${editIcon}Editar</button>` : ''}<button class="share-btn" type="button" data-close>Cerrar</button></footer>`
      : `<form class="share-edit" data-task="${esc(task.id)}" data-field="${field}">
        <div class="share-editor-body">${control}<small class="share-edit-hint">Se guarda solo al dejar de escribir. En computadora: Ctrl + Enter para guardar.</small></div>
        <footer class="share-editor-foot"><button class="share-btn primary" type="submit">Guardar</button><button class="share-btn" type="button" data-cancel>Cancelar</button></footer>
      </form>`}`
  const input = editor.querySelector('[name=value]')
  if (input) { input.focus({ preventScroll:true }); input.setSelectionRange?.(input.value.length,input.value.length) }
}
function openEditor(taskId,field,readOnly = false) {
  const task = data.tasks.find(entry => entry.id === taskId)
  if (!task) return
  editing = { task:task.id,field,draft:task[field] || '',readOnly }
  renderEditor()
  if (!editor.open) editor.showModal()
}

function render() {
  if (!data) return
  const month = monthName(data.month)
  const editableLabels = Object.entries(data.permissions).filter(([,on]) => on).map(([key]) => data.fields[key])
  const unread = data.tasks.reduce((sum,task) => sum + Math.max(0,teamReplies(task.id) - (seen[task.id] || 0)),0)
  const stages = ['todo','doing','review','done'].map(stage => [stage,data.tasks.filter(task => task.stage === stage).length])
  const stageNames = { todo:'Por hacer',doing:'En progreso',review:'En revisión',done:'Completadas' }
  document.title = `${data.brand} · ${month} · Cronograma`
  root.innerHTML = `<section class="share-hero">
      ${data.photo ? `<img class="share-photo" src="${esc(data.photo)}" alt="">` : `<span class="share-photo share-initial">${esc(data.brand.slice(0,1).toUpperCase())}</span>`}
      <div><p class="share-kicker">Cronograma mensual</p><h1>${esc(data.brand)}</h1><p class="share-month">${esc(month)} · ${data.tasks.length} ${data.tasks.length === 1 ? 'publicación' : 'publicaciones'}</p></div>
      <span class="share-live" title="Los cambios se sincronizan automáticamente"><i></i>Sincronizado</span>
    </section>
    <div class="share-summary">
      ${stages.map(([stage,count]) => `<span class="share-chip stage-${stage}">${stageNames[stage]} <b>${count}</b></span>`).join('')}
      ${unread ? `<span class="share-chip share-new">${unread} ${unread === 1 ? 'respuesta nueva' : 'respuestas nuevas'} del equipo</span>` : ''}
    </div>
    <p class="share-help">${editableLabels.length ? `Puedes editar: <strong>${esc(editableLabels.join(', '))}</strong>.` : 'Este cronograma es de solo lectura.'}
      ${data.comments ? 'Usa <strong>Comentarios</strong> para dejar sugerencias o solicitudes de cambios.' : ''}</p>
    ${data.tasks.length ? `<div class="share-table-wrap" tabindex="0" role="region" aria-label="Cronograma de ${esc(data.brand)}">
      <table class="share-table">
        <thead><tr><th>Cliente</th><th>Mes</th><th>Tipo de publicación</th><th>Formato</th><th>Estado</th><th>Tema</th><th>Observaciones de la pieza</th><th>Copy</th><th>Comentarios</th></tr></thead>
        <tbody>${data.tasks.map(task => {
          const count = threadFor(task.id).length
          const fresh = Math.max(0,teamReplies(task.id) - (seen[task.id] || 0))
          return `<tr>
            <td class="share-meta">${esc(data.brand)}</td>
            <td class="share-meta">${esc(month)}</td>
            ${cell(task,'postType',esc(task.postType))}
            <td><span class="share-pill">${esc(task.format || 'Sin formato')}</span></td>
            <td><span class="share-pill stage-${esc(task.stage)}">${esc(task.status)}</span>${changed.get(task.id)?.has('status') ? '<span class="share-updated">Actualizado</span>' : ''}</td>
            ${cell(task,'title',`<strong>${esc(task.title)}</strong>${task.publishOn ? `<small class="share-date">Publicación: ${esc(shortDay(task.publishOn))}</small>` : ''}`,'share-topic')}
            ${cell(task,'notes',esc(task.notes),'share-long')}
            ${cell(task,'copy',esc(task.copy),'share-long')}
            <td><button class="share-btn share-comments-btn" type="button" data-comments="${esc(task.id)}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg> ${count ? count : ''} ${data.comments ? 'Comentarios' : 'Ver comentarios'}${fresh ? `<span class="share-badge">${fresh} nueva${fresh > 1 ? 's' : ''}</span>` : ''}</button></td>
          </tr>`
        }).join('')}</tbody>
      </table></div>` : '<p class="share-empty-month">Aún no hay publicaciones en este mes.</p>'}
    <footer class="share-foot">Los cambios se guardan y sincronizan automáticamente con el equipo de diseño.</footer>`
  if (openTask) renderComments()
}

function renderComments() {
  const task = data.tasks.find(entry => entry.id === openTask)
  if (!task) { dialog.close(); return }
  const entries = threadFor(task.id)
  const draft = dialog.querySelector('textarea')?.value || ''
  const kind = dialog.querySelector('select')?.value || 'comment'
  dialog.innerHTML = `<header class="share-dialog-head"><div><p class="share-kicker">Comentarios</p><h2 id="share-comments-title">${esc(task.title)}</h2></div>
      <button class="share-btn" type="button" data-close aria-label="Cerrar">✕</button></header>
    <ol class="share-thread">${entries.length ? entries.map(entry => `<li class="${entry.team ? 'team' : 'client'}">
      <div class="share-thread-meta"><strong>${esc(entry.team ? 'Equipo de diseño' : 'Cliente')}</strong>${entry.author && entry.author !== 'Cliente' ? ` · ${esc(entry.author)}` : ''}
        ${!entry.team && entry.kind && entry.kind !== 'comment' ? `<span class="share-pill kind">${esc(kinds[entry.kind])}</span>` : ''}</div>
      <p>${esc(entry.text)}</p><time datetime="${esc(entry.at)}">${esc(stampFormat.format(new Date(entry.at)))}</time></li>`).join('') : '<li class="share-thread-empty">Todavía no hay comentarios en esta publicación.</li>'}</ol>
    ${data.comments ? `<form class="share-comment-form">
      <label>Tipo<select name="kind">${Object.entries(kinds).map(([value,label]) => `<option value="${value}" ${value === kind ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label>Tu comentario<textarea name="text" rows="3" maxlength="1200" required placeholder="Escribe tu comentario, sugerencia o cambio que necesitas">${esc(draft)}</textarea></label>
      <button class="share-btn primary" type="submit">Enviar comentario</button>
    </form>` : '<p class="share-help">Los comentarios están desactivados para este enlace.</p>'}`
  const list = dialog.querySelector('.share-thread')
  list.scrollTop = list.scrollHeight
  seen[task.id] = teamReplies(task.id)
  store.set(seenKey,seen)
}

function diff(previous,next) {
  const result = new Map()
  if (!previous) return result
  const before = new Map(previous.tasks.map(task => [task.id,task]))
  for (const task of next.tasks) {
    const old = before.get(task.id)
    if (!old) continue
    const fields = new Set(['title','notes','copy','postType','status'].filter(key => old[key] !== task[key]))
    if (fields.size) result.set(task.id,fields)
  }
  return result
}

async function load(fromTeam = false) {
  try {
    const next = await request()
    const updates = diff(data,next)
    data = next
    if (fromTeam && updates.size && Date.now() > ownChangeUntil) {
      changed = updates
      toast('El equipo actualizó el cronograma.','info')
      setTimeout(() => { changed = new Map(); render() },6000)
    }
    render()
  } catch (error) {
    if (error.status === 404) {
      root.innerHTML = `<section class="share-closed"><h1>Enlace no disponible</h1><p>${esc(error.message)}</p></section>`
      data = null
      if (dialog.open) dialog.close()
    }
  }
}

let saveTimer
async function saveEdit(form) {
  clearTimeout(saveTimer)
  const value = form.elements.value.value.trim()
  const { task,field } = form.dataset
  const original = data.tasks.find(entry => entry.id === task)?.[field] || ''
  if (field === 'title' && !value) { toast('El tema no puede quedar vacío.','error'); return false }
  if (value === original) return true
  form.classList.add('saving')
  ownChangeUntil = Date.now() + 2500
  try {
    data = await request('/field',{ task,field,value,name:nameInput.value })
    toast('✓ Cambio guardado y enviado al equipo.')
    return true
  } catch (error) {
    toast(error.message,'error')
    return false
  } finally {
    form.classList.remove('saving')
  }
}
function finishEdit() {
  clearTimeout(saveTimer)
  editing = null
  pending = null
  if (editor.open) editor.close()
  render()
}
// Cerrar con ✕ o tocando fuera guarda lo escrito; Cancelar o Esc salen sin guardar.
async function closeEditor() {
  const form = editor.querySelector('.share-edit')
  if (form && !await saveEdit(form)) return
  finishEdit()
}

root.addEventListener('click',async event => {
  const edit = event.target.closest('[data-edit],[data-view]')
  if (edit) return openEditor(edit.dataset.edit || edit.dataset.view,edit.dataset.field,!edit.dataset.edit)
  const comments = event.target.closest('[data-comments]')
  if (comments) {
    openTask = comments.dataset.comments
    renderComments()
    dialog.showModal()
    render()
  }
})
editor.addEventListener('click',event => {
  const edit = event.target.closest('[data-edit]')
  if (edit) return openEditor(edit.dataset.edit,edit.dataset.field)
  if (event.target.closest('[data-cancel]')) return finishEdit()
  if (event.target === editor || event.target.closest('[data-close]')) closeEditor()
})
editor.addEventListener('cancel',event => { event.preventDefault(); finishEdit() })
editor.addEventListener('close',() => { if (editing) { editing = null; render() } })
editor.addEventListener('submit',async event => {
  const form = event.target.closest('.share-edit')
  if (!form) return
  event.preventDefault()
  if (await saveEdit(form)) finishEdit()
})
editor.addEventListener('input',event => {
  const form = event.target.closest('.share-edit')
  if (!form || !editing) return
  editing.draft = event.target.value
  clearTimeout(saveTimer)
  // Guardado automático tras 1,5 s sin escribir.
  saveTimer = setTimeout(() => saveEdit(form),1500)
})
editor.addEventListener('keydown',event => {
  const form = event.target.closest('.share-edit')
  if (!form) return
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) form.requestSubmit()
})
dialog.addEventListener('click',event => {
  if (event.target === dialog || event.target.closest('[data-close]')) dialog.close()
})
dialog.addEventListener('close',() => { openTask = null; if (!editing) render() })
dialog.addEventListener('submit',async event => {
  event.preventDefault()
  const form = event.target
  const button = form.querySelector('button[type=submit]')
  button.disabled = true
  try {
    data = await request('/comment',{ task:openTask,text:form.elements.text.value,kind:form.elements.kind.value,name:nameInput.value })
    form.elements.text.value = ''
    renderComments()
    if (!editing) render()
    toast('✓ Comentario enviado al equipo.')
  } catch (error) {
    toast(error.message,'error')
  } finally {
    const again = dialog.querySelector('button[type=submit]')
    if (again) again.disabled = false
  }
})

// Sincronización automática: el servidor avisa de cada cambio y la página se actualiza sola.
let lastEvent = 0
function connect() {
  if (typeof EventSource !== 'function') return
  const source = new EventSource(api + '/events')
  const update = () => { lastEvent = Date.now(); load(true) }
  source.addEventListener('revision',event => { if (data && Number(event.data) !== data.revision) update() })
  source.addEventListener('comments',update)
  source.addEventListener('share',update)
}
setInterval(() => { if (!document.hidden && Date.now() - lastEvent > 20000) load(true) },20000)
document.addEventListener('visibilitychange',() => { if (!document.hidden) load(true) })
load().then(connect)
