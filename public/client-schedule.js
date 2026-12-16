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
const pill = task => `<span class="cs-pill cs-${task.stage}">${esc(task.status)}</span>`
const icon = path => `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
const datesIcon = icon('M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2')
const tableIcon = icon('M3 4h18v16H3z M3 9h18 M3 14h18 M9 9v11')
const arrow = icon('M5 12h14 M13 6l6 6-6 6')

function links(value,label,renderLink) {
  return String(value || '').split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => {
    try {
      const url = new URL(line)
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        if (renderLink) return renderLink(url.href,label)
        return `<a href="${esc(url.href)}" title="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(url.hostname.replace(/^www\./,''))} ↗</a>`
      }
    } catch {}
    return esc(line)
  }).join('<br>') || '—'
}

function taskTable(tasks,fields,actions) {
  const columns = ['rowNumber','title','status','people','due','publishOn','format','postType','copy','notes','references','editLink','resourceLink','project','priority','comments']
  const label = key => esc(key === 'comments' ? 'Comentarios' : fields[key])
  function cell(task,key,i) {
    switch (key) {
      case 'rowNumber': return i+1
      case 'status': return pill(task)
      case 'people': return esc(task.people.join(', ') || 'Sin asignar')
      case 'due': case 'publishOn': return task[key] ? esc(dayName(task[key]) + ' ' + task[key].slice(0,4)) : 'Sin fecha'
      case 'references': case 'editLink': case 'resourceLink': return links(task[key],fields[key],actions.link)
      case 'comments': return actions.comments(task)
      case 'format': return task.format ? `<span class="cs-pill">${esc(task.format)}</span>` : '—'
      case 'title': case 'postType': case 'notes': case 'copy':
        if (actions.field) return actions.field(task,key,esc(task[key]))
        if (key === 'notes') return actions.notes(task)
        if (task[key].length > 100 || task[key].split('\n').length > 3) {
          return `<div class="cs-preview">${esc(task[key])}</div><button type="button" data-expand aria-expanded="false">Ver todo</button>`
        }
    }
    return esc(task[key] || '—')
  }
  return `<div class="cs-scroll" role="region" aria-label="Tabla de tareas" tabindex="0">
    <table class="cs-table" role="table">
      <thead role="rowgroup"><tr role="row">${columns.map(key => `<th role="columnheader" scope="col" data-col="${key}">${label(key)}</th>`).join('')}</tr></thead>
      <tbody role="rowgroup">${tasks.map((task,i) => `<tr role="row" tabindex="-1">${columns.map(key => `<td role="${key === 'title' ? 'rowheader' : 'cell'}" data-col="${key}"><span class="cs-label" aria-hidden="true">${label(key)}</span><div>${cell(task,key,i)}</div></td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`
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
        <button type="button" data-row="${index}" class="${day === key ? 'current' : ''}">
          <time datetime="${key}">${dayName(key)}</time><span class="cs-kind ${kind === 'Entrega' ? 'delivery' : ''}">${kind}</span><strong>${esc(task.title)}</strong>${pill(task)}${arrow}
        </button>`).join('')).join('') || '<p>Sin entregas ni publicaciones esta semana.</p>'}</div>
    </div></section>`
}

function board(tasks,actions,stages) {
  const lanes = { todo:[],doing:[],review:[],done:[] }
  tasks.forEach((task,i) => lanes[task.stage].push(`<article>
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
  let view = 'calendar',month = '',day = '',brand
  const root = document.createElement('div')
  root.className = 'client-plan'
  return function mount(container,data,actions) {
    if (brand !== data.brand) {
      brand = data.brand
      root.replaceChildren()
      day = month = ''
    }
    const drafts = new Map()
    const months = [...new Set(data.tasks.map(task => task.month || 'undated'))].sort()
    if (!months.includes(month)) month = ''
    container.append(root)
    let tasks,events
    function draw() {
      for (const form of root.querySelectorAll('[data-client-observe]')) drafts.set(form.dataset.clientObserve,form.elements.text.value)
      const left = root.querySelector('.cs-scroll')?.scrollLeft || 0
      tasks = data.tasks.filter(task => !month || (task.month || 'undated') === month)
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
          <button type="button" data-view-mode="calendar" aria-pressed="${view === 'calendar'}">${datesIcon}Cronograma</button>
          <button type="button" data-view-mode="table" aria-pressed="${view === 'table'}">${tableIcon}Tabla de tareas</button>
        </div>
        ${!data.month && months.length ? `<select aria-label="Mes del tablero"><option value="">Todos los meses</option>${months.map(key => `<option value="${esc(key)}" ${month === key ? 'selected' : ''}>${key === 'undated' ? 'Sin mes' : monthName(key)}</option>`).join('')}</select>` : ''}
        <div class="cs-progress"><span>${tasks.length} ${tasks.length === 1 ? 'tarea' : 'tareas'} · ${done} ${done === 1 ? 'completada' : 'completadas'}</span><progress value="${percent}" max="100" aria-label="Avance"></progress><b>${percent}%</b></div>
        ${view === 'table' && tasks.length ? `<div class="cs-columns">
          <button type="button" data-columns="-1" aria-label="Columnas anteriores" title="Columnas anteriores">${icon('M15 6l-6 6 6 6')}</button>
          <button type="button" data-columns="1" aria-label="Columnas siguientes" title="Columnas siguientes">${icon('M9 6l6 6-6 6')}</button>
        </div>` : ''}
      </div>
      ${!tasks.length ? '<p class="cs-empty">Aún no hay tareas en este cronograma.</p>' : view === 'table' ? taskTable(tasks,data.fields,actions) : `<div class="cs-calendar-wrap">${calendar(events,day)}</div>${board(tasks,actions,data.stages)}`}`
      for (const form of root.querySelectorAll('[data-client-observe]')) {
        const draft = drafts.get(form.dataset.clientObserve)
        if (draft) {
          form.elements.text.value = draft
          form.closest('details').open = true
        }
      }
      const scroll = root.querySelector('.cs-scroll')
      if (scroll) {
        scroll.scrollLeft = left
        const [prev,next] = root.querySelectorAll('[data-columns]')
        scroll.onscroll = () => {
          prev.disabled = scroll.scrollLeft < 1
          next.disabled = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 1
        }
        requestAnimationFrame(scroll.onscroll)
      }
    }
    root.onchange = event => {
      if (!event.target.matches('.cs-tools select')) return
      month = event.target.value
      day = ''
      draw()
      root.querySelector('select')?.focus({ preventScroll:true })
    }
    root.onclick = event => {
      const shift = event.target.closest('[data-columns]')
      if (shift) {
        const scroll = root.querySelector('.cs-scroll')
        scroll.scrollBy({ left:(scroll.clientWidth-230)*Number(shift.dataset.columns),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        return
      }
      const expand = event.target.closest('[data-expand]')
      if (expand) {
        const show = expand.getAttribute('aria-expanded') === 'false'
        expand.setAttribute('aria-expanded',String(show))
        expand.textContent = show ? 'Ver menos' : 'Ver todo'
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
      view = target.viewMode || 'table'
      draw()
      const row = root.querySelectorAll('tbody tr')[target.row]
      const focus = row || root.querySelector('[data-view-mode][aria-pressed=true]')
      focus.focus({ preventScroll:true })
      if (row) row.scrollIntoView({ block:row.offsetHeight > innerHeight / 2 ? 'start' : 'center',inline:'nearest' })
    }
    draw()
  }
}
