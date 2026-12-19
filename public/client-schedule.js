import { approvedClass } from './controls.js'
// Las dos entradas de clientes usan las mismas vistas. Las acciones dependen del acceso.
const stylesheet = document.createElement('link')
stylesheet.rel = 'stylesheet'
stylesheet.href = '/client-schedule.css'
document.head.append(stylesheet)

const esc = value => String(value ?? '').replace(/[&<>"']/g,c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c])
const dayFormat = new Intl.DateTimeFormat('es',{ day:'numeric',month:'short',timeZone:'UTC' })
const monthFormat = new Intl.DateTimeFormat('es',{ month:'long',year:'numeric',timeZone:'UTC' })
const today = () => new Intl.DateTimeFormat('sv-SE',{ timeZone:'America/Bogota' }).format(new Date())
const date = day => new Date(day + 'T12:00:00Z')
const iso = value => value.toISOString().slice(0,10)
const offset = (day,n) => iso(new Date(date(day).getTime() + n * 86400000))
const weekday = day => (date(day).getUTCDay()+6)%7
const dayName = day => day && Number.isFinite(+date(day)) ? dayFormat.format(date(day)) : 'Sin fecha'
const monthName = month => monthFormat.format(date(month + '-01'))
const taskStateClasses = task => approvedClass(task.status) + (task.stage === 'done' ? ' is-completed' : '')
const pill = task => `<span class="cs-pill cs-${task.stage}">${esc(task.status)}</span>`
const icon = path => `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
const datesIcon = icon('M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2')
const listIcon = icon('M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3')
const arrow = icon('M5 12h14 M13 6l6 6-6 6')

const linkIcon = icon('M10 13l4-4 M8 10l-3 3a4 4 0 0 0 6 6l3-3 M10 8l3-3a4 4 0 0 1 6 6l-3 3')
const statusIcons = {
  todo:icon('M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2'),
  doing:icon('M12 3a9 9 0 1 0 9 9h-9z M16 3.9a9 9 0 0 1 4.1 4.1'),
  review:icon('M2 12Q12-3 22 12Q12 27 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'),
  done:icon('M4 4h16v16H4z M8 12l3 3 5-6')
}
function listPill(label,color,symbol,slot) {
  let style = slot ? ` style="background:var(--palette-${slot});color:var(--on-palette-${slot})"` : ''
  if (slot === 'review') style = ' style="background:var(--ds-review);color:var(--ds-review-ink)"'
  if (/^#[\da-f]{6}$/i.test(color)) {
    const [r,g,b] = [1,3,5].map(start => {
      const c = parseInt(color.slice(start,start+2),16)/255
      return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4
    })
    const ink = .2126*r + .7152*g + .0722*b > .179 ? '#000' : '#fff'
    style = ` style="background:${color};color:${ink}"`
  }
  return `<span class="cs-pill"${style} title="${esc(label)}">${symbol}<span>${esc(label)}</span></span>`
}
const statusSlots = {todo:'purple',doing:'sky',review:'review',done:'green'}
const formatSlots = {reel:'cyan',carrusel:'orchid',historia:'pink',imagen:'gold'}
const statusTag = task => listPill(task.status,task.statusColor,statusIcons[task.stage],statusSlots[task.stage])
const formatTag = task => {
  const slot = task.format && (formatSlots[task.format.toLowerCase()] || 'purple')
  return listPill(task.format || 'Sin formato',task.formatColor,listIcon,slot)
}

function links(value,label,renderLink) {
  return String(value || '').split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => {
    try {
      const url = new URL(line)
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        if (renderLink) return renderLink(url.href,label)
        const host = url.hostname.replace(/^www\./,'')
        const drive = host === 'drive.google.com'
        const logo = drive ? icon('M9 3h6l7 12-3 6H5l-3-6z M9 3l7 12 M15 3L5 21 M8.5 15H22') : linkIcon
        return `<a class="cs-link" href="${esc(url.href)}" title="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${logo}<span>${drive ? 'Drive' : esc(host)}</span></a>`
      }
    } catch {}
    return esc(line)
  }).join('<br>') || '—'
}

function taskList(tasks,fields,actions) {
  const now = today()
  return `<ol class="cs-list" aria-label="Tareas">${tasks.map((task,index) => {
    const toggle = `type="button" data-toggle="${index}" aria-controls="cs-details-${index}" aria-expanded="false"`
    const names = task.people.join(', ') || 'Sin asignar'
    const people = task.people.slice(0,3).map(name => {
      const initials = name.trim().split(/\s+/).slice(0,2).map(part => part.charAt(0)).join('')
      return `<i aria-hidden="true">${esc(initials.toUpperCase())}</i>`
    }).join('')
    const late = task.due && task.due < now && task.stage !== 'done'
    return `<li class="cs-item${taskStateClasses(task)}" data-item="${index}">
      <div class="cs-row">
        <span class="cs-index">${index+1}</span>
        <button class="cs-title" ${toggle} title="${esc(task.title)}">${esc(task.title || 'Sin nombre')}</button>
        <div class="cs-tags">${statusTag(task)}${formatTag(task)}</div>
        <div class="cs-due">
          <small>Entrega</small><b class="${late ? 'cs-late' : ''}">${dayName(task.due)}</b>
          <small>Publicación</small><b>${dayName(task.publishOn)}</b>
        </div>
        <div class="cs-people" title="${esc(names)}">${people}<span>${esc(task.people.length > 1 ? task.people[0].split(' ')[0] + ' +' + (task.people.length-1) : names)}</span></div>
        <div class="cs-review-link">${task.editLink ? links(task.editLink,fields.editLink,actions.link) : 'Sin link'}</div>
        <button class="cs-open" ${toggle}><span>Abrir</span>${icon('M6 9l6 6 6-6')}</button>
      </div>
      <div class="cs-details" id="cs-details-${index}" hidden></div>
    </li>`
  }).join('')}</ol>`
}

function taskDetails(task,fields,actions) {
  function content(key) {
    if (['references','editLink','resourceLink'].includes(key)) return links(task[key],fields[key],actions.link)
    if (key === 'people') return esc(task.people.join(', ') || 'Sin asignar')
    if (key === 'status') return statusTag(task)
    if (key === 'format') return formatTag(task)
    if (key === 'due' || key === 'publishOn') return task[key] ? esc(dayName(task[key]) + ' ' + task[key].slice(0,4)) : 'Sin fecha'
    if (key === 'notes' && actions.notes) return actions.notes(task)
    if (actions.field && ['title','postType','copy','notes'].includes(key)) return actions.field(task,key,esc(task[key]))
    return esc(task[key] || '—')
  }
  const field = key => `<div class="cs-field" data-key="${key}"><dt>${esc(fields[key])}</dt><dd>${content(key)}</dd></div>`
  return `<div class="cs-detail-grid">
    <section><h3>${listIcon}Contenido</h3><dl>${['title','postType','copy','notes'].map(field).join('')}</dl></section>
    <section class="cs-meta"><h3>${datesIcon}Estado y fechas</h3><dl>${['status','format','due','publishOn','project','priority','people'].map(field).join('')}</dl>
      ${actions.comments(task)}
    </section>
    <section class="cs-resources"><h3>${linkIcon}Recursos y enlaces</h3><dl>${['references','editLink','resourceLink'].map(field).join('')}</dl></section>
  </div>`
}

function calendar(events,day) {
  const month = day.slice(0,7)
  const first = month + '-01'
  const start = offset(day,-weekday(day))
  const end = offset(start,6)
  const days = new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()
  const week = [...events.keys()].filter(key => key >= start && key <= end).sort()
  return `<section class="cs-dates" aria-label="Calendario y agenda">
    <div class="cs-calendar">
      <header><h3>${monthName(month)}</h3><div>
        <button type="button" data-month="-1" aria-label="Mes anterior">${icon('M15 6l-6 6 6 6')}</button>
        <button type="button" data-month="1" aria-label="Mes siguiente">${icon('M9 6l6 6-6 6')}</button>
      </div></header>
      <div class="cs-grid">${['L','M','X','J','V','S','D'].map(name => `<span>${name}</span>`).join('')}
        ${Array.from({ length:days },(_,i) => {
          const key = month + '-' + String(i+1).padStart(2,'0')
          const count = events.get(key)?.length || 0
          return `<button type="button" data-day="${key}" aria-label="${dayName(key)}, ${count} eventos" aria-pressed="${day === key}" ${!i ? 'style="grid-column:' + (weekday(first)+1) + '"' : ''} class="${key >= start && key <= end ? 'week' : ''}">${i+1}${count ? '<i></i>' : ''}</button>`
        }).join('')}
      </div>
    </div>
    <div class="cs-agenda">
      <header><h3>Semana · ${dayName(start)} – ${dayName(end)}</h3><div>
        <button type="button" data-day="${offset(day,-7)}" aria-label="Semana anterior">${icon('M15 6l-6 6 6 6')}</button>
        <button type="button" data-day="${offset(day,7)}" aria-label="Semana siguiente">${icon('M9 6l6 6-6 6')}</button>
      </div></header>
      <div class="cs-events">${week.map(key => events.get(key).map(({ task,kind,index }) => `
        <button type="button" data-row="${index}" class="${taskStateClasses(task)} ${day === key ? 'current' : ''}">
          <time datetime="${key}">${dayName(key)}</time><span class="cs-kind ${kind === 'Entrega' ? 'delivery' : ''}">${kind}</span><strong>${esc(task.title)}</strong>${pill(task)}${arrow}
        </button>`).join('')).join('') || '<p>Sin entregas ni publicaciones esta semana.</p>'}</div>
    </div></section>`
}

function board(tasks,actions,stages) {
  const lanes = { todo:[],doing:[],review:[],done:[] }
  tasks.forEach((task,i) => lanes[task.stage].push(`<article class="${taskStateClasses(task)}">
    <button type="button" data-row="${i}">
      <span class="cs-card-top">${task.format ? `<span class="cs-pill">${esc(task.format)}</span>` : pill(task)}${arrow}</span>
      <strong>${esc(task.title)}</strong>
      ${task.format && task.status !== stages[task.stage] ? pill(task) : ''}
      <span class="cs-when">Entrega <b>${dayName(task.due)}</b></span>
      <span class="cs-when">Publicación <b>${dayName(task.publishOn)}</b></span>
    </button>
    <footer><span>${esc(task.people.join(', ') || 'Sin asignar')}</span>${actions.comments(task)}</footer>
  </article>`))
  return `<div class="cs-board">${Object.entries(lanes).map(([key,cards]) => `<section class="cs-lane cs-${key}"><h3>${esc(stages[key])} <span>${cards.length}</span></h3>${cards.join('') || '<p>Sin tareas</p>'}</section>`).join('')}</div>`
}

export function createSchedule() {
  let view = 'list',scope = '',month = '',day = '',brand,expanded
  const drafts = new Map()
  const root = document.createElement('div')
  root.className = 'client-plan'
  return function mount(container,data,actions) {
    if (brand !== data.brand) {
      brand = data.brand
      expanded = null
      drafts.clear()
      root.replaceChildren()
      day = month = scope = ''
    }
    if (!data.tasks.some(task => task.id === expanded)) expanded = null
    const months = [...new Set(data.tasks.map(task => task.month || 'undated'))].sort()
    if (!months.includes(month)) month = ''
    container.append(root)
    let tasks,events
    function rememberDraft() {
      const form = root.querySelector('[data-client-observe]')
      if (!form) return
      const text = form.elements.text.value
      if (text) drafts.set(form.dataset.clientObserve,text)
      else drafts.delete(form.dataset.clientObserve)
    }
    function setOpen(index,open) {
      const row = root.querySelector(`[data-item="${index}"]`)
      const task = tasks[index]
      const panel = row.querySelector('.cs-details')
      row.querySelectorAll('[data-toggle]').forEach(button => button.setAttribute('aria-expanded',String(open)))
      row.querySelector('.cs-open span').textContent = open ? 'Cerrar' : 'Abrir'
      panel.hidden = !open
      if (!open) {
        panel.replaceChildren()
        return
      }
      panel.innerHTML = taskDetails(task,data.fields,actions)
      const form = panel.querySelector('[data-client-observe]')
      if (form && drafts.has(task.id)) {
        form.elements.text.value = drafts.get(task.id)
        form.closest('details').open = true
      }
    }
    function draw() {
      rememberDraft()
      tasks = data.tasks.filter(task => !month || (task.month || 'undated') === month)
      const nowDay = today()
      if (scope === 'open') tasks = tasks.filter(task => task.stage !== 'done')
      if (scope === 'late') tasks = tasks.filter(task => task.stage !== 'done' && task.due && task.due < nowDay)
      if (scope === 'done') tasks = tasks.filter(task => task.stage === 'done')
      const done = tasks.filter(task => task.stage === 'done').length
      const percent = tasks.length ? Math.round(done*100/tasks.length) : 0
      events = new Map()
      tasks.forEach((task,index) => {
        for (const [key,kind] of [[task.due,'Entrega'],[task.publishOn,'Publicación']]) {
          if (!key || !Number.isFinite(+date(key))) continue
          if (!events.has(key)) events.set(key,[])
          events.get(key).push({ task,kind,index })
        }
      })
      if (!day) {
        const keys = [...events.keys()].sort()
        const now = today()
        day = keys.find(key => key >= now) || keys.at(-1) || ((data.month || month) && month !== 'undated' ? (data.month || month) + '-01' : now)
      }
      root.innerHTML = `<div class="cs-tools">
        <div class="cs-tabs" role="group" aria-label="Vista de las tareas">
          <button type="button" data-view-mode="list" aria-pressed="${view === 'list'}">${listIcon}Lista</button>
          <button type="button" data-view-mode="calendar" aria-pressed="${view === 'calendar'}">${datesIcon}Cronograma</button>
        </div>
        ${!data.month && months.length ? `<select aria-label="Mes del tablero"><option value="">Todos los meses</option>${months.map(key => `<option value="${esc(key)}" ${month === key ? 'selected' : ''}>${key === 'undated' ? 'Sin mes' : monthName(key)}</option>`).join('')}</select>` : ''}
        <select data-scope aria-label="Filtrar tareas">
          ${[['','Todas las tareas'],['open','Pendientes'],['late','Vencidas'],['done','Completadas']].map(([key,label]) => `<option value="${key}" ${key === scope ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
        <div class="cs-progress" role="status"><span>${tasks.length} ${tasks.length === 1 ? 'tarea' : 'tareas'} · ${done} ${done === 1 ? 'completada' : 'completadas'}</span><progress value="${percent}" max="100" aria-label="Avance"></progress><b>${percent}%</b></div>
      </div>
      ${!tasks.length ? (scope ? '<p class="cs-empty">No hay tareas con este filtro. <button type="button" data-clear-scope>Ver todas</button></p>' : '<p class="cs-empty">Aún no hay tareas en este cronograma.</p>') : view === 'list' ? taskList(tasks,data.fields,actions) : `<div class="cs-calendar-wrap">${calendar(events,day)}</div>${board(tasks,actions,data.stages)}`}`
      const index = tasks.findIndex(task => task.id === expanded)
      if (view === 'list' && index >= 0) setOpen(index,true)
    }
    root.onchange = event => {
      if (!event.target.matches('.cs-tools select')) return
      const filter = event.target.hasAttribute('data-scope')
      if (filter) scope = event.target.value
      else month = event.target.value
      day = ''
      draw()
      root.querySelector(filter ? 'select[data-scope]' : 'select:not([data-scope])')?.focus({ preventScroll:true })
    }
    root.onclick = event => {
      if (event.target.closest('[data-clear-scope]')) {
        scope = day = ''
        draw()
        root.querySelector('[data-scope]').focus()
        return
      }
      const toggle = event.target.closest('[data-toggle]')
      if (toggle) {
        const index = Number(toggle.dataset.toggle)
        const previous = tasks.findIndex(task => task.id === expanded)
        rememberDraft()
        if (previous >= 0) setOpen(previous,false)
        expanded = previous === index ? null : tasks[index].id
        if (expanded !== null) setOpen(index,true)
        const row = toggle.closest('.cs-row')
        const rect = row.getBoundingClientRect()
        if (rect.top < 0 || (expanded !== null && rect.bottom + 180 > innerHeight)) row.scrollIntoView({ block:'start' })
        return
      }
      const button = event.target.closest('[data-view-mode],[data-row],[data-day],[data-month]')
      if (!button) return
      const target = button.dataset
      if (target.day || target.month) {
        day = target.day || iso(new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7)-1+Number(target.month),1)))
        root.querySelector('.cs-calendar-wrap').innerHTML = calendar(events,day)
        root.querySelector(button.hasAttribute('aria-pressed') ? '[data-day="' + day + '"]' : '[aria-label="' + button.getAttribute('aria-label') + '"]')?.focus({ preventScroll:true })
        root.querySelector('.current')?.scrollIntoView({ block:'nearest' })
        return
      }
      if (target.viewMode === view) return
      if (target.row !== undefined) expanded = tasks[target.row].id
      view = target.viewMode || 'list'
      draw()
      const row = target.row !== undefined && root.querySelector(`[data-item="${target.row}"]`)
      const focus = row ? row.querySelector('.cs-open') : root.querySelector('[data-view-mode][aria-pressed=true]')
      focus.focus({ preventScroll:true })
      if (row) row.scrollIntoView({ block:'start' })
    }
    draw()
  }
}
