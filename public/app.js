import { brandAccentChoice, setBrandAccent, paletteSlots, rgb, neonColor, collections, appearancePalettes, paletteGroups, paletteColor, paletteOrder, finishes, appearanceModes, robotStyles, appearance, hexColor, systemTheme, onColor, saveAppearance, applyAppearance } from './theme.js'
import { approvedClass } from './controls.js'

const app = document.querySelector('#app')
const modal = document.querySelector('#modal')
const toast = document.querySelector('#toast')
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
// Equipos con poca memoria o procesador lento: se omiten las animaciones de paso entre pantallas.
const liteDevice = document.documentElement.classList.contains('lite')
const reducedMotion = { get matches() { return motionQuery.matches || liteDevice } }
const entranceAnimations = new WeakMap()
const navigationEase = 'cubic-bezier(.25,.65,.32,1)'
const glide = 'cubic-bezier(.19,1,.28,1)'
function animateEntrance(element, { x = 0, y = 12, scale = 1, opacity = .5, duration = 300, delay = 0, easing = glide } = {}) {
  if (reducedMotion.matches || document.hidden || typeof element?.animate !== 'function') return
  entranceAnimations.get(element)?.cancel()
  const animation = element.animate([
    { opacity, transform:`translate3d(${x}px,${y}px,0) scale(${scale})` },
    { opacity:1, transform:'none' }
  ], { id:'ideario-entrance',duration,delay,easing,fill:'backwards' })
  entranceAnimations.set(element,animation)
}

function renderWithMotion(selector, x = 0) {
  render()
  animateEntrance(app.querySelector(selector),{ x:x * 2,y:x ? 0 : 14,opacity:.55,duration:280 })
}
const desktopView = new URLSearchParams(location.search).get('vista') === 'escritorio'
// Celulares (app de Android, iPhone o cualquier navegador): navegación de app normal,
// con dock inferior y menú «Más» que sube desde abajo. En tablet y PC se mantiene la barra lateral.
const androidApp = Boolean(window.IdearioAndroid) && !desktopView
const dockNav = !desktopView
if (dockNav) document.documentElement.classList.add('dock-nav')
// PC y tablet: pestañas arriba; el menú completo (marcas por mes, páginas) se abre como cajón.
document.documentElement.classList.add('tabs-nav')
if (androidApp) document.documentElement.classList.add('android-app')
if (desktopView) {
  document.documentElement.classList.add('desktop-view')
  document.querySelector('meta[name="viewport"]').content = 'width=1280, viewport-fit=cover'
  const sheet = document.querySelector('#workspace-style').sheet
  if (sheet) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSMediaRule && /max-width/i.test(rule.media.mediaText)) rule.media.mediaText = 'not all'
    }
  }
}

const idearioLetters = [
  ['i-cap','gold'],['d','purple'],['e','sky'],['a','orchid'],['r','red'],['i','green'],['o','cyan']
]
const idearioLogo = `<svg class="top-brand" viewBox="195 573 1285 388" role="img" aria-label="Ideario App" focusable="false" fill-rule="evenodd">
  <g class="ideario-shadow" transform="translate(33 34)" aria-hidden="true">
    ${idearioLetters.map(([letter]) => `<use href="#ideario-${letter}"/>`).join('')}
  </g>
  <g class="ideario-lettering" aria-hidden="true">
    ${idearioLetters.map(([letter,color],index) => `<use href="#ideario-${letter}" style="--letter-color:var(--palette-${color});--letter-index:${index}" fill="var(--letter-color)"/>`).join('')}
  </g>
</svg>`
function robotPreview(style) {
  return `<svg aria-hidden="true" class="bot-svg" viewBox="0 0 200 200" focusable="false">${robotArt(style,true)}</svg>`
}

function editRobotStyle(fromAppearance = false) {
  let selected = appearance.robot
  openDialog('Estilo de Ario', `<div class="appearance-panel ario-picker">
    <div class="ario-stage">
      <span class="ario-model" data-motion="idle">${robotPreview(selected)}</span>
      <div aria-live="polite"><strong>${robotStyles[selected].label}</strong><small>${robotStyles[selected].tone}</small>
        <button type="button" data-robot-style="classic" aria-pressed="${selected === 'classic'}">Ario original</button>
      </div>
    </div>
    <div class="ario-grid" role="group" aria-label="Estilos del robot">
      ${Object.entries(robotStyles).filter(([key]) => key !== 'classic').map(([key,style]) =>
        `<button type="button" data-robot-style="${key}" aria-pressed="${selected === key}">
          ${robotPreview(key)}<span>${style.label}</span>
          <span class="appearance-mode-check">${menuIcon('check')}</span>
        </button>`).join('')}
    </div>
  </div><footer><button type="button" class="btn" data-cancel>Cancelar</button>
    <button type="button" class="btn primary" data-robot-save>Usar estilo</button></footer>`,'palette')
  const preview = modal.querySelector('.ario-model')
  const choices = modal.querySelectorAll('[data-robot-style]')
  const leave = () => {
    if (!fromAppearance) return modal.close()
    editAppearance()
    modal.querySelector('[data-robot-picker]').focus()
  }
  for (const button of choices) button.onclick = () => {
    if (selected === button.dataset.robotStyle) return
    selected = button.dataset.robotStyle
    for (const option of choices) option.setAttribute('aria-pressed',String(option === button))
    modal.querySelector('.ario-stage strong').textContent = robotStyles[selected].label
    modal.querySelector('.ario-stage small').textContent = robotStyles[selected].tone
    preview.innerHTML = robotPreview(selected)
    animateEntrance(preview,{ y:6,scale:.88,duration:260 })
  }
  modal.querySelector('[data-cancel]').onclick = leave
  modal.querySelector('[data-robot-save]').onclick = () => {
    appearance.robot = selected
    saveAppearance()
    document.querySelectorAll('.assistant-figure .bot-svg').forEach(svg => {
      svg.innerHTML = robotArt(selected)
    })
    decorateArio()
    updateArioTitle()
    if (!assistantPanel.hidden && !assistantHistory.length) renderAssistantConversation()
    leave()
    const persona = robotStyles[selected]
    reactAssistant(persona.gesture,persona.greeting)
  }
}

function editAppearance() {
  const localBrand = currentBrand()

  const initial = { ...appearance }
  const { palette } = initial
  const activeGroup = appearancePalettes[palette].group
  const choices = (key,items) => Object.entries(items).map(([value,label]) =>
    `<button type="button" class="btn" data-theme-${key}="${value}" aria-pressed="${appearance[key] === value}">${label}</button>`
  ).join('')
  const paletteCard = (key,scheme) => {
    const order = paletteOrder(scheme)

    return `<button type="button" class="palette-card" data-theme-palette="${key}" aria-pressed="${appearance.palette === key}">
      <span class="palette-strip" aria-hidden="true">${order.slice(0,9).map(index => `<i style="background:${scheme.colors[index]}"></i>`).join('')}</span>
      <span class="palette-name">${scheme.label}${menuIcon('check')}</span>
    </button>`
  }
  openDialog('Apariencia', `<div class="appearance-panel theme-studio appearance-pro">
    <section class="appearance-themes" aria-labelledby="appearance-themes-heading">
      <div class="appearance-section-head">
        <div><h3 id="appearance-themes-heading">Tema de color</h3><p>Elige una paleta para toda la app.</p></div>
        <span class="appearance-setting-value" data-current-palette></span>
      </div>
      <div class="appearance-palette-groups" role="group" aria-label="Familias de paletas">${Object.entries(paletteGroups).map(([key,label]) =>
        `<button type="button" class="btn" data-palette-group="${key}" aria-controls="appearance-palettes-${key}" aria-pressed="${activeGroup === key}">${label}</button>`
      ).join('')}</div>
      ${Object.keys(paletteGroups).map(group => `<div class="appearance-palettes palette-grid" id="appearance-palettes-${group}" data-palette-panel="${group}" ${activeGroup === group ? '' : 'hidden'}>
        ${Object.entries(appearancePalettes).filter(([,scheme]) => scheme.group === group).map(([key,scheme]) => paletteCard(key,scheme)).join('')}
      </div>`).join('')}
    </section>
    <div class="appearance-side">
      <section class="appearance-block" aria-labelledby="appearance-mode-heading">
        <h3 id="appearance-mode-heading">Modo</h3>
        <div class="theme-segments">${choices('mode',appearanceModes)}</div>
      </section>
      <section class="appearance-block" aria-labelledby="appearance-finish-heading">
        <h3 id="appearance-finish-heading">Acabado</h3>
        <div class="theme-segments finish-options" role="group" aria-labelledby="appearance-finish-heading">${choices('finish',finishes)}</div>
      </section>
      <details class="studio-group"><summary>${menuIcon('palette')}Acento y etiquetas</summary>      <section class="appearance-block" aria-labelledby="appearance-accent-heading">
        <div class="appearance-section-head"><h3 id="appearance-accent-heading">Color de acento</h3><span class="appearance-setting-value" data-current-accent></span></div>
        <div class="appearance-swatches"></div>
        <div class="appearance-custom">
          <input type="color" aria-label="Elegir color personalizado" value="${appearance.customColor}">
          <input type="text" autocapitalize="characters" autocorrect="off" enterkeyhint="done" aria-label="Código hexadecimal del acento" value="${appearance.customColor}" maxlength="7" spellcheck="false" autocomplete="off">
          ${choices('accent',{ custom:'Personalizado' })}
        </div>
      </section>
      <section class="appearance-block" aria-labelledby="appearance-more-heading">
        <h3 id="appearance-more-heading">Ajustes</h3>
        <div class="appearance-settings-list">
          <button type="button" class="appearance-setting-link appearance-neon" data-unified-toggle aria-pressed="${appearance.unified}">
            ${menuIcon('progress')}<span>Unificar el acento en toda la app</span><span class="appearance-switch" aria-hidden="true"><i></i></span>
          </button>
          <button type="button" class="appearance-setting-link appearance-neon" data-neon-toggle aria-pressed="${appearance.neon}">
            ${menuIcon('palette')}<span>Tonos neón</span><span class="appearance-switch" aria-hidden="true"><i></i></span>
          </button>
          <button type="button" class="appearance-setting-link appearance-neon" data-festive-toggle aria-pressed="${appearance.festive}">
            ${menuIcon('calendar')}<span>Decoración por mes y fechas especiales</span><span class="appearance-switch" aria-hidden="true"><i></i></span>
          </button>
          <button type="button" class="appearance-setting-link" data-action="edit-task-colors">
            ${menuIcon('label')}<span>Colores de etiquetas</span>${menuIcon('chevron')}
          </button>
        </div>
      </section>
      </details>
      <details class="studio-group"><summary>${menuIcon('brands')}Marcas y tarjetas</summary>
      <section class="appearance-block studio-detail">
        <h3>Esquinas de tarjetas</h3>
        <div class="theme-segments">${choices('corners',{original:'Actuales',fine:'Rectas',soft:'Curvas'})}</div>
        <h3>Portadas de marcas</h3>
        <div class="theme-segments">${choices('covers',{original:'Original',soft:'Suave',solid:'Sólida'})}</div>
        ${localBrand?.key ? `<div class="brand-choice">
          <h3>Acento de ${esc(localBrand.name)}</h3>
          <div class="theme-segments">
            <button type="button" class="btn" data-brand-style="auto">Portada</button>
            <button type="button" class="btn" data-brand-style="theme">Mi tema</button>
            <label>Propio <input type="color" data-brand-color aria-label="Color propio de esta marca"></label>
          </div>
          <small>Solo en este navegador. Al salir de la marca vuelve tu tema.</small>
        </div>` : '<small>Abre una marca y entra en Apariencia para elegir su acento.</small>'}
      </section>
      </details>
      <button type="button" class="ario-setting" data-robot-picker aria-haspopup="dialog">
        ${robotPreview(appearance.robot)}<span>Estilo de Ario<small>${robotStyles[appearance.robot].label}</small></span>
        ${menuIcon('chevron')}
      </button>
    </div>
  </div><footer><button type="button" class="btn" data-theme-undo>${menuIcon('undo')}Deshacer</button>
    <button type="button" class="btn primary" data-appearance-done>Listo</button></footer>`,'appearance')
  modal.querySelector('[data-robot-picker]').onclick = () => editRobotStyle(true)
  const presetsList = modal.querySelectorAll('[data-collection]')
  const undo = modal.querySelector('[data-theme-undo]')
  const updateUndo = () => { undo.disabled = Object.keys(initial).every(key => appearance[key] === initial[key]) }
  const updatePreset = () => {
    for (const button of presetsList) {
      const key = button.dataset.collection
      button.setAttribute('aria-pressed',String(appearance.palette === key && appearance.accent === 'section' &&
        appearance.neon === Boolean(collections[key].neon) && appearance.unified && appearance.backdrop === 'bento'))
    }
    updateUndo()
  }
  const swatches = modal.querySelector('.appearance-swatches')
  const currentPalette = modal.querySelector('[data-current-palette]')
  const currentAccent = modal.querySelector('[data-current-accent]')
  const automaticAccent = scheme => appearance.unified || (scheme.group !== 'brand' && (scheme.baseIndex !== undefined || scheme.group === 'scales')) ? 'Color base' : 'Por sección'
  const updateAccentButtons = () => {
    updatePreset()
    const scheme = appearancePalettes[appearance.palette]
    const { accent,customColor } = appearance
    currentPalette.textContent = scheme.label
    currentAccent.textContent = accent === 'custom' ? customColor :
      accent === 'section' ? automaticAccent(scheme) : scheme.names[paletteSlots.indexOf(accent)]
    modal.querySelectorAll('[data-theme-accent]').forEach(option => {
      option.setAttribute('aria-pressed',String(option.dataset.themeAccent === accent))
    })
  }
  const updateSwatches = () => {
    const scheme = appearancePalettes[appearance.palette]
    const automatic = automaticAccent(scheme)
    swatches.innerHTML = choices('accent',{ section:automatic }) + paletteOrder(scheme).map(index => {
      const key = paletteSlots[index]
      const name = scheme.names[index]
      const title = `${name} · ${scheme.colors[index]}`
      return `<button type="button" class="btn" data-theme-accent="${key}" aria-pressed="${appearance.accent === key}" aria-label="${name}" title="${title}">
        <span class="appearance-swatch" style="--swatch:var(--palette-${key});--swatch-ink:var(--on-palette-${key})" aria-hidden="true">${menuIcon('check')}</span>
      </button>`
    }).join('')
    updateAccentButtons()
  }
  updateSwatches()
  const groupButtons = modal.querySelectorAll('[data-palette-group]')
  const groupPanels = modal.querySelectorAll('[data-palette-panel]')
  groupButtons.forEach(button => {
    button.onclick = () => {
      groupButtons.forEach(option => option.setAttribute('aria-pressed',String(option === button)))
      groupPanels.forEach(panel => { panel.hidden = panel.dataset.palettePanel !== button.dataset.paletteGroup })
    }
  })
  const picker = modal.querySelector('.appearance-custom input[type="color"]')
  const hexInput = modal.querySelector('.appearance-custom input[type="text"]')
  // El selector nativo puede emitir varios tonos antes del siguiente fotograma.
  let colorFrame = null
  let colorSave = null
  const commitColor = () => {
    if (colorSave === null) return
    clearTimeout(colorSave)
    colorSave = null
    if (colorFrame !== null) cancelAnimationFrame(colorFrame)
    colorFrame = null
    saveAppearance()
  }
  const previewColor = () => {
    colorFrame = null
    applyAppearance()
  }
  const updateCustomColor = value => {
    const color = value.toUpperCase()
    const selecting = appearance.accent !== 'custom'
    if (!selecting && appearance.customColor === color) return
    appearance.customColor = color
    appearance.accent = 'custom'
    if (selecting) updateAccentButtons()
    else {
      currentAccent.textContent = color
      updateUndo()
    }
    if (colorFrame === null) colorFrame = requestAnimationFrame(previewColor)
    clearTimeout(colorSave)
    colorSave = setTimeout(commitColor,250)
  }
  const readPicker = () => {
    hexInput.value = picker.value.toUpperCase()
    hexInput.removeAttribute('aria-invalid')
    updateCustomColor(picker.value)
  }
  picker.addEventListener('input',readPicker)
  picker.addEventListener('change',() => {
    readPicker()
    commitColor()
  })
  window.addEventListener('pagehide',commitColor)
  hexInput.addEventListener('input',() => {
    const value = hexInput.value.startsWith('#') ? hexInput.value : '#' + hexInput.value
    const valid = hexColor(value)
    hexInput.setAttribute('aria-invalid',String(!valid))
    if (valid) {
      picker.value = value
      updateCustomColor(value)
    }
  })
  hexInput.addEventListener('blur',() => {
    commitColor()
    hexInput.value = appearance.customColor
    hexInput.removeAttribute('aria-invalid')
  })
  const selectAccent = event => {
    const button = event.target.closest('[data-theme-accent]')
    if (!button) return
    appearance.accent = button.dataset.themeAccent
    saveAppearance()
    updateAccentButtons()
  }
  swatches.onclick = selectAccent
  modal.querySelector('.appearance-custom').onclick = selectAccent
  const brandPicker = modal.querySelector('[data-brand-color]')
  const syncBrand = () => {
    if (!brandPicker) return
    const choice = brandAccentChoice(localBrand.key)
    brandPicker.value = hexColor(choice) ? choice : appearance.customColor
    brandPicker.parentElement.classList.toggle('chosen',hexColor(choice))
    modal.querySelectorAll('[data-brand-style]').forEach(button =>
      button.setAttribute('aria-pressed',String(button.dataset.brandStyle === choice)))
  }
  if (brandPicker) {
    const setChoice = value => {
      const styles = { ...appearance.brandStyles, [localBrand.key]:value }
      if (value === 'auto') delete styles[localBrand.key]
      appearance.brandStyles = styles
      updateUndo()
    }
    modal.querySelectorAll('[data-brand-style]').forEach(button => {
      button.onclick = () => { setChoice(button.dataset.brandStyle); syncBrand(); saveAppearance() }
    })
    brandPicker.oninput = () => {
      setChoice(brandPicker.value)
      if (colorFrame === null) colorFrame = requestAnimationFrame(previewColor)
      clearTimeout(colorSave)
      colorSave = setTimeout(commitColor,250)
    }
    brandPicker.onchange = () => { setChoice(brandPicker.value); syncBrand(); saveAppearance() }
    syncBrand()
  }
  const syncSettings = () => {
    syncBrand()
    for (const key of ['mode','finish','palette','backdrop','corners','covers']) {
      modal.querySelectorAll(`[data-theme-${key}]`).forEach(option => {
        option.setAttribute('aria-pressed',String(appearance[key] === option.getAttribute(`data-theme-${key}`)))
      })
    }
    for (const key of ['neon','unified','festive']) {
      modal.querySelector(`[data-${key}-toggle]`).setAttribute('aria-pressed',String(appearance[key]))
    }
    updateAccentButtons()
  }
  const setTheme = settings => {
    Object.assign(appearance,settings)
    refreshCelebration()
    saveAppearance()
    picker.value = appearance.customColor
    hexInput.value = appearance.customColor
    const group = appearancePalettes[appearance.palette].group
    modal.querySelector(`[data-palette-group="${group}"]`).click()
    syncSettings()
    updateSwatches()
  }
  undo.onclick = () => setTheme(initial)
  for (const button of presetsList) button.onclick = () => {
    const key = button.dataset.collection
    setTheme({ palette:key,accent:'section',backdrop:'bento',neon:Boolean(collections[key].neon),unified:true })
  }
  for (const key of ['mode','finish','palette','backdrop','corners','covers']) {
    modal.querySelectorAll(`[data-theme-${key}]`).forEach(button => {
      button.onclick = () => {
        appearance[key] = button.getAttribute(`data-theme-${key}`)
        if (key === 'palette') appearance.accent = 'section'
        if (key === 'mode' && appearance.backdrop === 'white') appearance.backdrop = 'graphite'
        if (key === 'backdrop' && appearance.backdrop === 'white') appearance.mode = 'light'
        saveAppearance()
        syncSettings()
        if (key === 'palette') updateSwatches()
      }
    })
  }
  modal.addEventListener('close',() => {
    window.removeEventListener('pagehide',commitColor)
    commitColor()
  }, { once:true })
  modal.querySelector('[data-appearance-done]').onclick = () => modal.close()
  for (const key of ['neon','unified','festive']) {
    modal.querySelector(`[data-${key}-toggle]`).onclick = () => {
      appearance[key] = !appearance[key]
      saveAppearance()
      syncSettings()
      if (key === 'unified') updateSwatches()
      if (key === 'festive') refreshCelebration()
    }
  }
}

applyAppearance()
systemTheme.addEventListener('change',() => { if (appearance.mode === 'system') applyAppearance() })

const statuses = [
  ['todo', 'Por hacer'], ['doing', 'En progreso'], ['review', 'En revisión'], ['done', 'Completadas']
]
const types = { text: 'Párrafo', heading: 'Encabezado', image: 'Imagen', check: 'Casilla de tarea', table: 'Base de datos' }
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const id = () => crypto.randomUUID()
const nameBy = (items, key) => items.find(item => item.id === key)
let state
// Los cuatro estados base se pueden renombrar desde «Editar etiquetas»; su id (etapa) no cambia.
const baseStatusNames = Object.fromEntries(statuses)
const baseStatusName = (id,data = state) => data?.taskStatusNames?.[id] || baseStatusNames[id]
const statusPairs = () => statuses.map(([id]) => [id,baseStatusName(id)])
const normalizeRoute = value => value === 'tasks' ? 'brands' : value.replace(/^tasks\/brand\//,'brands/')
const monthPattern = /^[0-9]{4}-(0[1-9]|1[0-2])$/
function workspaceLocation(hash = location.hash) {
  const [path,query] = hash.slice(1).split('?')
  const next = normalizeRoute(path || 'home')
  const month = new URLSearchParams(query).get('mes')
  return { next, month: next.startsWith('brands/') && (monthPattern.test(month) || month === 'all' || month === 'undated') ? month : '' }
}
let route = workspaceLocation().next
let brandsMenuOpen = route === 'brands' || route.startsWith('brands/')
const expandedBrandMenus = new Map()
let summaryFilter = 'all'
let renderedDay
let calendarRenderedDay
let calendarUndatedOpen = false
let selectedMonth = workspaceLocation().month || sessionStorage.getItem('nexo-month') || ''
function chooseMonth(month) {
  selectedMonth = month
  sessionStorage.setItem('nexo-month',month)
}
let personFilter = ''
let projectFilter = ''
let mobileMenu = false
const mobileLayout = matchMedia('(max-width: 700px)')
let sidebarCollapsed = false
try {
  // En tablet el menú empieza plegado (franja de iconos) para dejar más espacio; el botón lo despliega.
  const savedSidebar = localStorage.getItem('nexo-sidebar')
  sidebarCollapsed = savedSidebar ? savedSidebar === 'compact' : matchMedia('(max-width: 1100px)').matches
} catch {}
function syncSidebar() {
  // En el celular la barra lateral queda como una franja de iconos; al abrir el menú se muestra completa.
  const phone = !desktopView && mobileLayout.matches
  const compact = phone ? !mobileMenu && !dockNav : false
  document.documentElement.classList.toggle('sidebar-compact',compact)
  const toggle = app.querySelector('[data-action="sidebar-toggle"]')
  if (toggle) {
    const label = compact ? 'Expandir menú' : 'Plegar menú'
    toggle.setAttribute('aria-expanded',String(!compact))
    toggle.setAttribute('aria-label',label)
    toggle.title = label
  }
}
mobileLayout.addEventListener('change',syncSidebar)
let saving = false
// Avisos emergentes con un máximo de tres tarjetas,
// se pausan al pasar el mouse y se cierran con la X o deslizándolos.
const noticeStatus = { success:'Listo',error:'Error',warning:'Requiere atención',info:'Aviso' }
const noticeClock = new Intl.DateTimeFormat('es-CO',{ hour:'numeric',minute:'2-digit',hour12:true })
const noticeDate = new Intl.DateTimeFormat('es-CO',{ day:'numeric',month:'short' })
const reminderTime = new Intl.DateTimeFormat('es-CO',{ day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'America/Bogota' })
function noticeTime(at,reminder = false) {
  const date = new Date(at)
  if (reminder) return `<time datetime="${date.toISOString()}">${menuIcon('clock')}${esc(reminderTime.format(date))}</time>`
  const day = date.toDateString() === new Date().toDateString() ? '' : noticeDate.format(date) + ' · '
  return `<time datetime="${date.toISOString()}">${menuIcon('clock')}${esc(day + noticeClock.format(date))}</time>`
}

function noticeAvatar(person,icon = 'bell') {
  const photo = workspaceImage(person?.photo)
  const picture = photo ? `<span class="notice-photo">${framedPhoto(photo,person.photoFrame,true)}</span>`
    : person?.name ? `<span>${esc(initials(person.name))}</span>` : menuIcon(icon)
  return `<span class="notice-picture" aria-hidden="true">${picture}${person && icon === 'chat' ? menuIcon('chat') : ''}</span>`
}

function noticeCard({ category,title,body,person,details,time,status,tone = 'info',actions = '',compact = false }) {
  const icon = tone === 'success' ? 'check' : ['warning','error'].includes(tone) ? 'alert' :
    category === 'Mención' ? 'chat' : compact ? 'clock' : 'bell'
  return `<div class="notice-card notice-${tone}${compact ? ' notice-compact' : ''}">
    ${noticeAvatar(person,icon)}
    <div class="notice-text">
      <div class="notice-meta"><span>${esc(category)}</span>${time}</div>
      <div class="notice-copy"><strong>${esc(title)}</strong>${body ? `<span>${esc(body)}</span>` : ''}</div>
      ${details || ''}
      ${actions ? `<div class="notice-actions">${actions}</div>` : ''}
    </div>
    <span class="notice-status" title="${esc(status)}">${esc(status)}</span>
  </div>`
}
const toastTimers = new Map()
let toastPaused = false
const toastType = message => /^(No se pudo|Error)/i.test(message) ? 'error'
  : /^(Elige|Escribe|Completa|Guarda o cancela|Espera|Cada formato)|no puede/i.test(message) ? 'warning'
  : /(actualizad|cread|eliminad|copiad|generad|revocad|activad|programad|quitad|trasladad|duplicad|instalad)/i.test(message) ? 'success'
  : 'info'

function raiseToaster() {
  toast.hidden = false
  if (typeof toast.showPopover !== 'function') return
  try {
    // Por encima de una ventana abierta: se vuelve a abrir para quedar al frente.
    if (toast.matches(':popover-open') && modal.open) toast.hidePopover()
    if (!toast.matches(':popover-open')) toast.showPopover()
  } catch {}
}

function startToastTimer(item) {
  clearTimeout(toastTimers.get(item))
  if (toastPaused || item.classList.contains('leaving')) return
  if (!Number.isFinite(Number(item.dataset.duration))) return
  toastTimers.set(item,setTimeout(() => dismissToast(item),Number(item.dataset.duration)))
}

function dismissToast(item, direction = '') {
  if (!item.isConnected || item.classList.contains('leaving')) return
  clearTimeout(toastTimers.get(item))
  toastTimers.delete(item)
  item.classList.add('leaving')
  if (direction) item.dataset.leave = direction
  const remove = () => {
    if (!item.isConnected) return
    item.remove()
    if (!toast.children.length) {
      toast.hidden = true
      try { if (toast.matches(':popover-open')) toast.hidePopover() } catch {}
    }
    if (item.dataset.message.startsWith('inbox-')) showInboxAlerts()
  }
  if (reducedMotion.matches) remove()
  else { item.addEventListener('animationend',remove,{ once:true }); setTimeout(remove,400) }
}

function notify(message, type = toastType(String(message)), options = {}) {
  message = String(message)
  const key = options.key || message
  const same = [...toast.children].find(item => item.dataset.message === key && !item.classList.contains('leaving'))
  if (same) {
    same.classList.remove('nudge'); void same.offsetWidth; same.classList.add('nudge')
    startToastTimer(same)
    raiseToaster()
    return
  }
  const item = document.createElement('li')
  const brief = !options.action && !options.details && (!options.body || options.category === 'Actualización')
  item.className = brief ? 'toast-item toast-brief' : 'toast-item'
  item.dataset.message = key
  item.dataset.duration = options.duration ?? (options.action ? 9000 : type === 'error' || type === 'warning' ? 6000 : 4000)
  item.setAttribute('role',type === 'error' ? 'alert' : 'status')
  const actions = options.action ? `<button class="toast-action" type="button">${menuIcon('external')}${esc(options.action.label)}</button>
    ${options.link ? `<a class="toast-link" href="${esc(options.link)}" target="_blank" rel="noopener noreferrer" data-safari-link>${menuIcon('link')}Enlace</a>` : ''}
    <button class="toast-close" type="button">${menuIcon('close')}Cerrar</button>` : ''
  item.innerHTML = noticeCard({
    category:options.category || 'Ideario App',title:message,body:options.body,person:options.person,details:options.details,
    time:noticeTime(options.at ?? Date.now()),status:options.status || noticeStatus[type],tone:type,actions
  })
  if (!options.action) {
    item.querySelector('.notice-card').insertAdjacentHTML('beforeend',`<button class="toast-close" type="button" aria-label="Cerrar aviso">${menuIcon('close')}</button>`)
  } else {
    item.querySelector('.toast-action').addEventListener('click',() => { dismissToast(item); options.action.run() })
    item.querySelector('.toast-link')?.addEventListener('click',() => dismissToast(item))
  }
  item.addEventListener('animationend',event => { if (event.target === item && !item.classList.contains('leaving')) item.classList.add('shown') })
  toast.append(item)
  raiseToaster()
  const active = [...toast.children].filter(entry => !entry.classList.contains('leaving'))
  // Mantener accesible la página, también en horizontal y con mensajes largos.
  const available = window.innerHeight * .65
  let height = 0
  const sizes = active.reverse().map(entry => entry.offsetHeight + 10)
  active.forEach((entry,index) => {
    height += sizes[index]
    if (index && (index >= 3 || height > available)) dismissToast(entry)
  })
  startToastTimer(item)
}

toast.addEventListener('click',event => {
  const close = event.target.closest('.toast-close')
  if (close) dismissToast(close.closest('.toast-item'))
})
const pauseToasts = paused => {
  toastPaused = paused
  for (const item of toast.children) paused ? clearTimeout(toastTimers.get(item)) : startToastTimer(item)
}
toast.addEventListener('pointerenter',event => { if (event.pointerType === 'mouse') pauseToasts(true) })
toast.addEventListener('pointerleave',event => { if (event.pointerType === 'mouse') pauseToasts(false) })
toast.addEventListener('focusin',() => pauseToasts(true))
toast.addEventListener('focusout',event => { if (!toast.contains(event.relatedTarget)) pauseToasts(false) })
// El gesto lateral cierra el aviso. El vertical táctil desplaza la página.
toast.addEventListener('pointerdown',event => {
  const item = event.target.closest('.toast-item')
  if (!item || event.target.closest('.toast-close,.toast-action,.toast-link') || event.button > 0) return
  const start = { x:event.clientX,y:event.clientY }
  let axis = ''
  item.setPointerCapture(event.pointerId)
  const move = moveEvent => {
    const dx = moveEvent.clientX - start.x, dy = moveEvent.clientY - start.y
    if (!axis && Math.hypot(dx,dy) > 6) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (!axis || (axis === 'y' && moveEvent.pointerType === 'touch')) return
    item.classList.add('dragging')
    // Hacia abajo solo cede un poco: no es una dirección para cerrar.
    item.style.transform = axis === 'x' ? `translateX(${dx}px)` : `translateY(${dy < 0 ? dy : dy / 6}px)`
    item.style.opacity = String(1 - Math.min(.6,Math.abs(axis === 'x' ? dx : Math.min(dy,0)) / 260))
  }
  const end = upEvent => {
    item.removeEventListener('pointermove',move)
    item.removeEventListener('pointerup',end)
    item.removeEventListener('pointercancel',end)
    const dx = upEvent.clientX - start.x, dy = upEvent.clientY - start.y
    item.classList.remove('dragging')
    const upward = axis === 'y' && upEvent.pointerType !== 'touch' && dy < -36 && mobileLayout.matches
    if (upEvent.type === 'pointerup' && ((axis === 'x' && Math.abs(dx) > 70) || upward)) {
      item.style.setProperty('--drag-x',axis === 'x' ? dx + 'px' : '0px')
      item.style.setProperty('--drag-y',axis === 'y' ? dy + 'px' : '0px')
      item.style.transform = ''
      dismissToast(item,axis === 'x' ? (dx > 0 ? 'right' : 'left') : 'up')
    } else {
      item.style.transform = ''
      item.style.opacity = ''
    }
  }
  item.addEventListener('pointermove',move)
  item.addEventListener('pointerup',end)
  item.addEventListener('pointercancel',end)
})

// El servidor estampa la versión en este archivo antes de comprimirlo.
const build = '__IDEARIO_BUILD__'
let appVersion = /^[a-f0-9]{12}$/.test(build) ? build : ''
let versionNoticeShown = false
const versionKey = 'ideario-version'
const releaseNotes = 'Tu paleta ahora acompaña toda la interfaz. Renovamos la agenda, el avance del equipo y las gráficas en ambos modos.'

async function applyUpdate() {
  if (saving || hasInlineDraft() || outlineBusy() || modal.open) {
    notify('Termina la edición y cierra los diálogos antes de actualizar.','info',{ action:{ label:'Actualizar',run:applyUpdate } })
    return
  }
  try {
    // Actualizar los tres archivos juntos antes de recargar evita volver a abrir la copia anterior.
    if (navigator.serviceWorker?.controller && 'caches' in window) {
      const cache = await caches.open('ideario-shell-v1')
      await cache.addAll(['/','/app.js','/style.css','/theme.js','/controls.js','/controls.css'].map(path => new Request(path,{ cache:'reload' })))
    }
    location.reload()
  } catch {
    notify('No se pudo descargar la actualización. Revisa tu conexión.','error',{ action:{ label:'Reintentar',run:applyUpdate } })
  }
}

function offerUpdate() {
  if (versionNoticeShown) return
  versionNoticeShown = true
  notify('Hay una versión nueva de Ideario.','info',{ duration:Infinity,action:{ label:'Actualizar',run:applyUpdate } })
}

function checkVersion(response) {
  const current = response.headers.get('X-Ideario-Version')
  if (!current || (!response.ok && response.status !== 304)) return
  if (!appVersion) appVersion = current
  if (current !== appVersion) return offerUpdate()
  if (versionNoticeShown) return
  try {
    const previous = localStorage.getItem(versionKey)
    if (previous === current) return
    const returning = previous || localStorage.getItem('nexo-appearance') || localStorage.getItem('nexo-profile')
    const freshNotes = localStorage.getItem('ideario-release-notes') !== releaseNotes
    localStorage.setItem(versionKey,current)
    localStorage.setItem('ideario-release-notes',releaseNotes)
    if (returning) notify('Ideario se actualizó.','success',{
      category:'Actualización',duration:6000,
      body:freshNotes ? releaseNotes : 'Ya estás usando la versión más reciente.'
    })
  } catch {}
}
// Red: ninguna petición se queda esperando para siempre (servidor despertando o señal débil).
function fetchWithTimeout(url, options = {}, ms = 25000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(),ms)
  return fetch(url,{ ...options,signal:controller.signal }).finally(() => clearTimeout(timer))
}
// Copia local del espacio de trabajo: la app abre al instante con lo último que vio este equipo
// mientras el servidor responde. Se borra al cerrar sesión.
let workspaceTag = ''
const offlineCache = 'ideario-datos-v1', offlineWorkspace = '/__ideario/workspace', offlineSession = '/__ideario/session'
const offlineReady = () => 'caches' in window && !window.IDEARIO_PREVIEW
function storeOffline(key, body) {
  if (!offlineReady()) return
  caches.open(offlineCache).then(cache => cache.put(key,new Response(body,{ headers:{ 'Content-Type':'application/json' } }))).catch(() => {})
}
async function readOffline(key) {
  if (!offlineReady()) return null
  try {
    const hit = await (await caches.open(offlineCache)).match(key)
    return hit ? await hit.json() : null
  } catch { return null }
}
const forgetOffline = () => offlineReady() ? caches.delete(offlineCache).catch(() => {}) : Promise.resolve()
let offlineTimer
function rememberWorkspace() {
  if (!offlineReady() || !state) return
  clearTimeout(offlineTimer)
  offlineTimer = setTimeout(() => {
    const save = () => { if (state) storeOffline(offlineWorkspace,JSON.stringify(state)) }
    'requestIdleCallback' in window ? requestIdleCallback(save,{ timeout:4000 }) : save()
  },3000)
}
// Envío comprimido: los cambios suben más rápido con datos móviles lentos.
async function workspacePayload(text) {
  if (typeof CompressionStream !== 'function' || text.length < 8192) return { body:text,headers:{} }
  try {
    const body = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
    return { body,headers:{ 'Content-Encoding':'gzip' } }
  } catch { return { body:text,headers:{} } }
}

// Guardado liviano: se envía solo lo que cambió, más una huella del resultado completo.
// El servidor aplica los cambios y comprueba la huella; si no coincide, se envía todo como antes.
let patchSupported = true
function workspacePatch(base,next) {
  const changes = {}
  const unique = list => Array.isArray(list) && list.every(item => item && typeof item === 'object' && typeof item.id === 'string') &&
    new Set(list.map(item => item.id)).size === list.length
  for (const key of new Set([...Object.keys(base),...Object.keys(next)])) {
    if (key === 'revision') continue
    const before = base[key], after = next[key]
    if (after === undefined) {
      if (before !== undefined) changes[key] = { drop:true }
      continue
    }
    if (unique(before) && unique(after)) {
      const old = new Map(before.map(item => [item.id,item]))
      const items = after.filter(item => !old.has(item.id) || JSON.stringify(old.get(item.id)) !== JSON.stringify(item))
      const order = after.map(item => item.id)
      const sameOrder = order.length === before.length && order.every((id,index) => before[index].id === id)
      if (items.length || !sameOrder) changes[key] = sameOrder ? { items } : { items,order }
    } else if (JSON.stringify(before) !== JSON.stringify(after)) changes[key] = { set:after }
  }
  return changes
}
async function workspaceHash(text) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2,'0')).join('')
}
async function saveWorkspace(base,draft,text) {
  if (patchSupported && crypto.subtle && base.revision === draft.revision) {
    let payload = null
    try {
      payload = await workspacePayload(JSON.stringify({ revision:draft.revision,changes:workspacePatch(base,draft),hash:await workspaceHash(text) }))
    } catch {}
    if (payload) {
      const response = await fetchWithTimeout('/api/workspace', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json',...payload.headers }, body: payload.body
      },45000)
      if (response.status === 404 || response.status === 405) patchSupported = false
      // 422: el servidor no pudo reproducir exactamente estos datos; se envían completos.
      if (![404,405,422].includes(response.status)) return { response,patch:true }
    }
  }
  const payload = await workspacePayload(text)
  const response = await fetchWithTimeout('/api/workspace', {
    method: 'PUT', headers: { 'Content-Type': 'application/json',...payload.headers }, body: payload.body
  },45000)
  return { response,patch:false }
}

async function refresh() {
  lastRefresh = Date.now()
  // Si el servidor ya tiene la misma revisión responde 304 y no se vuelve a descargar todo.
  const response = await fetchWithTimeout('/api/workspace',state && workspaceTag ? { headers:{ 'If-None-Match':workspaceTag } } : {})
  if (response.status === 403 && loginEnabled()) {
    forgetOffline()
    location.assign('/')
    return
  }
  let latest = null
  if (response.status !== 304) {
    if (!response.ok) throw Error()
    if (offlineReady()) storeOffline(offlineWorkspace,response.clone().body)
    latest = await response.json()
  }
  if (inlineEdit) return
  if (latest && !saving && latest.revision >= (state?.revision ?? -1)) workspaceTag = response.headers.get('ETag') || ''
  if (latest && (state?.revision ?? -1) < latest.revision && !saving) {
    const firstView = !state
    state = latest
    render()
    if (firstView) {
      animateNavigation()
      if (route === 'home' && assistantMotion === 'idle') reactAssistant('greet')
    }
  } else if (!saving && ((['home','brands'].includes(route) && renderedDay !== localDay()) ||
    (['calendar','timeline'].includes(route) && calendarRenderedDay !== calendarToday()))) {
    render()
  }
  checkVersion(response)
}

// Vibración suave solo en momentos importantes (tarea completada, error al guardar).
function haptic(kind = 'tap') {
  try {
    if (typeof window.IdearioAndroid?.haptic === 'function') return window.IdearioAndroid.haptic(kind)
    if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(kind === 'error' ? [24,60,24] : kind === 'success' ? 18 : 8)
  } catch {}
}

// Si se intenta cerrar la página mientras un cambio se está guardando, el navegador avisa antes.
addEventListener('beforeunload', event => {
  if (!saving) return
  event.preventDefault()
  event.returnValue = ''
})
async function change(update) {
  if (saving) return false
  const savedRoute = route
  saving = true
  try {
    var previous = state, optimistic = null
    const sameData = (a,b) => JSON.stringify({ ...a,revision:0 }) === JSON.stringify({ ...b,revision:0 })
    for (let attempt = 0; attempt < 3; attempt++) {
      const base = state
      const draft = structuredClone(state)
      update(draft)
      // Se muestra el cambio al instante; si el servidor responde distinto, se corrige después.
      if (attempt === 0) {
        state = optimistic = draft
        render()
        // Al completar una tarea se siente al instante, sin esperar al servidor.
        if (draft.tasks.filter(task => task.status === 'done').length > previous.tasks.filter(task => task.status === 'done').length) haptic('success')
        if (route === savedRoute) animateEntrance(app.querySelector('.content'),{ y:4,scale:1,opacity:.82,duration:180 })
      }
      const text = JSON.stringify(draft)
      // Una foto nueva viaja como texto una sola vez: el servidor la guarda aparte y devuelve su enlace.
      const newImage = text.includes('"data:image/')
      const { response,patch } = await saveWorkspace(base,draft,text)
      if (response.status === 409) {
        state = await response.json()
        continue
      }
      if (!response.ok) {
        const reason = (await response.json().catch(() => ({}))).error
        throw Object.assign(Error(reason || ''),{ spanish:Boolean(reason) })
      }
      const doneBefore = previous.tasks.filter(task => task.status === 'done').length
      const tasksBefore = previous.tasks.length
      const tag = response.headers.get('ETag') || ''
      const savedRevision = Number(/^"w(\d+)-/.exec(tag)?.[1])
      if ((attempt === 0 || patch) && !newImage && savedRevision === draft.revision + 1) {
        // El servidor guardó exactamente lo enviado: no hace falta volver a descargarlo ni redibujar.
        response.body?.cancel().catch(() => {})
        draft.revision = savedRevision
        state = draft
        if (attempt > 0) render()
      } else {
        const saved = await response.json()
        const changed = !sameData(saved,draft)
        state = saved
        if (attempt > 0 || changed) render()
      }
      workspaceTag = tag
      rememberWorkspace()
      const doneAfter = state.tasks.filter(task => task.status === 'done').length
      if (doneAfter > doneBefore) reactAssistant('celebrate')
      else if (state.tasks.length > tasksBefore) reactAssistant('saved')
      return true
    }
    throw Error()
  } catch (error) {
    // Si no se pudo guardar, la pantalla vuelve a como estaba.
    if (optimistic && state === optimistic) state = previous
    haptic('error')
    reactAssistant('alert')
    notify(error.spanish ? error.message : 'No se pudo guardar el cambio. Revisa tu conexión e inténtalo de nuevo.','error')
    render()
    return false
  } finally {
    saving = false
  }
}

// Medir solo los primeros bloques evita recorrer listas largas o animar toda la página.
const motionGroups = '.home-v3,.home-day,.day-side,.home-fx,.section-kpis,.brand-directory,.projects-side,.projects-stats,.timeline-board-stats,.brand-overview-grid,.people-grid,.calendar-shell,.timeline-page,.timeline-layout,.projects-page,.projects-layout,.projects-main,.brand-board,.brand-workspace,.document'
let navigationFrame = 0
// Gráficos: las barras crecen al entrar en una pantalla (solo transform, sin afectar el diseño).
function growBars(content) {
  const horizontal = content.querySelectorAll('.fx-brand-bar>span,.brand-progress i,.status-track i,.open-meter i')
  const grow = (element,i,axis) => element.animate([
    { transform:`scale${axis}(0)`,transformOrigin:axis === 'Y' ? '50% 100%' : '0 50%' },
    { transform:'none',transformOrigin:axis === 'Y' ? '50% 100%' : '0 50%' }
  ],{ duration:250,delay:Math.min(60 + i * 12,120),easing:navigationEase,fill:'backwards' })
  horizontal.forEach((element,i) => i < 20 && grow(element,i,'X'))
}
function animateNavigation(source) {
  if (reducedMotion.matches || document.hidden || !app.animate) return
  const content = app.querySelector('.content')
  if (!content) return
  const compact = mobileLayout.matches
  const height = innerHeight
  const width = innerWidth
  const visible = []
  const limit = compact ? 5 : 12
  let budget = compact ? 14 : 28
  function collect(parent) {
    for (const element of parent.children) {
      if (--budget < 0 || (compact && visible.length >= limit + 1)) break
      if (element.matches(motionGroups)) {
        collect(element)
        continue
      }
      const box = element.getBoundingClientRect()
      if (box.height && box.bottom > 0 && box.top < height && box.right > 0 && box.left < width && box.height < height * 1.6) {
        visible.push({ element,box })
      }
    }
  }
  collect(content)
  growBars(content)
  // En móvil el orden visual de las tarjetas puede cambiar con CSS Grid.
  visible.sort((a,b) => a.box.top - b.box.top || a.box.left - b.box.left)
  visible.slice(0,limit).forEach(({ element,box },i) => {
    if (source && element.matches('.brand-cover')) {
      const dx = source.left + source.width / 2 - box.left - box.width / 2
      const dy = source.top + source.height / 2 - box.top - box.height / 2
      animateEntrance(element,{ x:Math.max(-box.left,Math.min(dx * .35,width - box.right)),y:dy * .45,scale:.97,opacity:.5,duration:250,easing:navigationEase })
      return
    }
    // La cabecera abre la vista y las tarjetas suben en orden de lectura.
    const delay = Math.min(i * (compact ? 22 : 16),120)
    animateEntrance(element,{
      y:i ? (compact ? 8 : 12) : 5,
      opacity:i ? .12 : .45, duration:250, delay, easing:navigationEase
    })
    if (element.matches('.agenda')) {
      const rows = element.querySelector('.agenda-list')?.children
      for (let n = 0; rows && n < Math.min(rows.length,6); n++) {
        animateEntrance(rows[n],{ y:4,opacity:.25,duration:220,delay:delay + 28 + n * 16,easing:navigationEase })
      }
    }
  })
}

function go(next, { showSidebar = false, month, person = '', source } = {}) {
  const navigated = route !== next
  route = next
  if (month) chooseMonth(month)
  if (next === 'brands' || next.startsWith('brands/')) brandsMenuOpen = true
  const brand = currentBrand()
  mobileMenu = showSidebar
  if (navigated) brandToolsOpen = false
  projectFilter = ''
  personFilter = person
  brandSearch = ''
  brandStatusFilter = ''
  location.hash = brand ? brandAddress(brand.key,brandMonth()) : next
  render()
  window.scrollTo(0, 0)
  cancelAnimationFrame(navigationFrame)
  navigationFrame = requestAnimationFrame(() => {
    if (route !== next || reducedMotion.matches) return
    if (navigated) animateNavigation(source)
    app.querySelectorAll('.nav.active,.mobile-nav [aria-current="page"]').forEach(item => item.classList.add('nav-flash'))
  })
}
window.addEventListener('hashchange', () => {
  if (!state || workspaceSession.role !== 'team') return
  const target = hashFocus()
  if (target) return openHashFocus(target)
  const { next,month } = workspaceLocation()
  if (next !== route || (month && brandMonth() !== month)) go(next,{ month })
})
const findPage = (data = state) => nameBy(data.pages, route.startsWith('page/') ? route.slice(5) : '')
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
function avatar(person, small = false) {
  if (!person) return ''
  const photo = workspaceImage(person.photo)
  return `<span class="avatar ${esc(person.color)} ${small ? 'small' : ''} ${photo ? 'has-photo' : ''}" title="${esc(person.name)}">${photo ? framedPhoto(photo,person.photoFrame) : esc(initials(person.name))}</span>`
}
const iconShapes = {
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  send:'<path d="M21 3 3 10l7 3 3 7zM10 13 21 3"/>',
  camera:'<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  undo:'<path d="m8 4-5 5 5 5M3 9h12a6 6 0 0 1 0 12h-4"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4h14l-3 5 3 5H5Z"/>',
  clip:'<path d="m9 12 6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9a6 6 0 0 1 8 9L11 21"/>',
  signout:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  sort:'<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>',
  spark:'<path d="M10 3c0 6-2 9-8 10 6 1 8 4 8 9 1-5 3-8 9-9-6-1-8-4-9-10ZM19 2v6m-3-3h6"/>',
  readAll:'<path d="m1 12 5 5L17 6M9 13l4 4L23 7"/>',
  bolt:'<path d="M13.5 2 4 14h6.5L10 22l10-13h-7z"/>',
  house:'<path d="m3 11 9-8 9 8M5.5 9v10a1 1 0 0 0 1 1H10v-5h4v5h3.5a1 1 0 0 0 1-1V9"/>',
  home:'<path d="M3 10 10 4a3 3 0 0 1 4 0l7 6v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM9 16h6"/>',
  brands:'<path d="M3 9.5 12 4l9 5.5-9 5.4zM3 14l9 5.5 9-5.5"/>',
  calendar:'<rect x="3" y="4.5" width="18" height="17" rx="4"/><path d="M7 2.5v4m10-4v4M3 10h18m-13 5 2.5 2.5 5-5"/>',
  month:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M3 15h18M11 10v10"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  dots:'<path d="M5 12h.1m6.9 0h.1m6.9 0h.1"/>',
  duplicate:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  trash:'<path d="M3 6h18M9 6V4h6v2M6 6l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M10 10v6m4-6v6"/>',
  link:'<path d="m10 13 4-4m-6 6-1 1a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m2 6a3 3 0 0 0 4 0l4-4a3 3 0 0 0-4-4l-1 1"/>',
  external:'<path d="M13 4h7v7m0-7-9 9m7 0v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
  timeline:'<path d="M4 4v16M8 6h9M12 12h9M8 18h6" stroke-width="2.4"/>',
  projects:'<path d="M3 8V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8zm0 2h18"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m5 9v-2a4 4 0 0 0-3-4"/>',
  page:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
  search:'<circle cx="10.7" cy="10.7" r="6.1"/><path d="m15.3 15.3 4.2 4.2"/>',
  menu:'<rect x="3" y="5" width="18" height="5" rx="2.5"/><rect x="3" y="14" width="18" height="5" rx="2.5"/><path d="M8 7.5h.1m7.9 9h.1"/>',
  edit:'<path d="m14.5 5.5 4 4M5 19l4.5-1 10-10a2.8 2.8 0 1 0-4-4l-10 10z"/>',
  palette:'<path d="M12 3a9 9 0 0 0 0 18h1a1.7 1.7 0 0 0 1.2-2.9 1.6 1.6 0 0 1 1.2-2.7H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><path d="M7.5 11h.1M10 7.5h.1m4 0h.1m3 3h.1"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.3"/><path d="m4 17 5-4 3 3 4-5 4 5"/>',
  label:'<path d="M4 5h7l9 9-6 6-9-9z"/><path d="M8 8h.1"/>',
  appearance:'<path d="M3 7h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  add:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8m-4-4h8"/>',
  close:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m9 9 6 6m0-6-6 6"/>',
  left:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m13.5 8-4 4 4 4"/>',
  right:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m10.5 8 4 4-4 4"/>',
  more:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1"/>',
  chat:'<path d="M8 19 3 21l1.2-5A9.4 9.4 0 1 1 8 19Z"/><path d="M8 11.5h.2m3.8 0h.2m3.8 0h.2"/>',
  bell:'<path d="M9.5 20a2.5 2.5 0 0 0 5 0m-9-3h13l-1.5-2.5V10a5 5 0 0 0-10 0v4.5z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  progress:'<path d="M12 3a9 9 0 1 0 9 9h-9Z"/><path d="M16 3.9a9 9 0 0 1 4.1 4.1"/>',
  filters:'<path d="M3 6h6m4 0h8M3 18h10m4 0h4M3 12h2m4 0h12"/><circle cx="11" cy="6" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
  review:'<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  check:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 12 2.5 2.5L16 9"/>',
  alert:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v5m0 3h.1"/>',
  chevron:'<path d="m10 6 6 6-6 6"/>',
  up:'<path d="M12 20V4m-6 6 6-6 6 6"/>',
  down:'<path d="M12 4v16m-6-6 6 6 6-6"/>',
  drag:'<path d="M9 5h.1m5.9 0h.1M9 12h.1m5.9 0h.1M9 19h.1m5.9 0h.1"/>'
}
const menuIcon = name => `<span class="ico menu-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${iconShapes[name]}</svg></span>`
const nav = (key, label, action = 'nav') => {
  const icon = key.startsWith('brands/') ? 'brands' : key.startsWith('page/') ? 'page' : key
  return `<button class="nav ${route === key ? 'active' : ''}" data-action="${action}" data-id="${esc(key)}" aria-label="${esc(label)}" title="${esc(label)}" ${route === key ? 'aria-current="page"' : ''}>${menuIcon(icon)}<span>${esc(label)}</span></button>`
}
const options = (items, selected) => items.map(([value, label]) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`).join('')
const entities = (items, empty) => [['', empty], ...items.map(item => [item.id, item.name])]
const dateLabelFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' })
const dateLabel = value => value ? dateLabelFormat.format(new Date(value + 'T12:00:00')) : 'Sin fecha'

let sidebarProfile = { name:'', role:'', photo:'' }
try {
  const saved = JSON.parse(localStorage.getItem('nexo-profile'))
  if (typeof saved?.name === 'string') sidebarProfile.name = saved.name.slice(0,80)
  if (typeof saved?.role === 'string') sidebarProfile.role = saved.role.slice(0,80)
  if (typeof saved?.photo === 'string') sidebarProfile.photo = saved.photo
  if (saved?.photoFrame && typeof saved.photoFrame === 'object') sidebarProfile.photoFrame = saved.photoFrame
} catch {
  // The profile can still be edited for this session.
}

// Integrante del Equipo que corresponde a la cuenta con la que se inició sesión.
const plainText = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
function myPerson() {
  const email = plainText(workspaceSession.user?.email)
  return email && state ? state.people.find(person => plainText(person.email) === email) : undefined
}
function myProfile() {
  const person = myPerson()
  return person ? { name:person.name,role:person.role || '',photo:person.photo || '',photoFrame:person.photoFrame || null } : sidebarProfile
}

const framedPhoto = (image,frame,lazy = false) => `<img draggable="false" ${lazy ? 'loading="lazy" ' : ''}decoding="async" class="person-framed-image" src="${esc(image)}" style="${personFrameStyle(frame)}" alt="">`

function profileCard() {
  const { name,role,photo,photoFrame } = myProfile()
  const image = workspaceImage(photo)
  const letters = esc(initials(name || 'Mi perfil'))
  return `<button class="sidebar-profile-shortcut" data-action="edit-profile" type="button" aria-label="Editar perfil" title="Editar perfil">
    ${image ? framedPhoto(image,photoFrame) : letters}
  </button>
  ${menuProfileCard(image,letters,name,role,photoFrame)}`
}

function menuProfileCard(image,letters,name,role,photoFrame,account = false) {
  const stats = myStats()
  return `<section class="menu-profile-card" aria-label="Mi perfil">
    <div class="mpc-identity">
      <span class="mpc-photo">${image ? framedPhoto(image,photoFrame) : letters}</span>
      <div><strong class="mpc-name">${esc(name || 'Mi perfil')}</strong>${role ? `<small class="mpc-role">${esc(role)}</small>` : ''}</div>
    </div>
    ${stats.person ? `<dl class="mpc-stats">
        <div><dt>${menuIcon('clock')}Abiertas</dt><dd>${stats.open}</dd></div>
        <div><dt>Hechas</dt><dd>${stats.done}</dd></div>
        <div><dt>${menuIcon('alert')}Vencidas</dt><dd>${stats.late}</dd></div>
        ${account ? `<div><dt>Semana</dt><dd>${stats.week}</dd></div>` : ''}
    </dl>
    <div class="mpc-progress"><span>Progreso</span><b>${stats.percent}%</b><i style="--p:${stats.percent}%"></i></div>` :
    account ? '<p class="account-nocard">Vincula tu correo en Equipo para ver tus estadísticas.</p>' : ''}
    <div class="mpc-actions">
      <button class="btn menu-profile-edit" data-action="edit-profile" type="button" ${account ? 'role="menuitem"' : ''}>${menuIcon('edit')}Editar perfil</button>
      ${stats.person ? `<button class="btn primary" type="button" data-action="person-tasks" data-id="${esc(stats.person.id)}" ${account ? 'role="menuitem"' : ''}>${menuIcon('check')}Mis tareas</button>` : ''}
    </div>
  </section>`
}

function editProfile() {
  const stats = myStats()
  const person = stats.person
  const { name,role,photo,photoFrame } = myProfile()
  const startFrame = personImageFrame(photoFrame)
  let draftPhoto = photo
  let removed = false
  let loading = false
  const form = editForm('Editar perfil',
    `<div class="profile-editor">
      <section class="profile-identity" aria-label="Vista previa del perfil">
        <div class="profile-head">
          <button class="profile-photo-pick" type="button" aria-label="Cambiar foto de perfil">
            <span class="profile-photo-preview"></span>
            <span class="profile-photo-badge">${menuIcon('camera')}</span>
          </button>
          <div class="profile-head-text">
            <strong data-profile-name></strong>
            <span data-profile-role></span>
            ${person ? `<div class="profile-progress">
              <span>${stats.open} abiertas · ${stats.done} completadas</span><b>${stats.percent}%</b>
              <progress max="100" value="${stats.percent}" aria-label="Tareas completadas"></progress>
            </div>` : ''}
          </div>
        </div>
        <div class="profile-photo-actions">
          <input type="file" accept="image/*" data-profile-photo hidden>
          <button type="button" data-pick-photo>${menuIcon('image')}<span></span></button>
          <button type="button" data-adjust-photo aria-expanded="false" aria-controls="profile-frame">${menuIcon('appearance')}Ajustar</button>
          <button type="button" data-remove-photo></button>
        </div>
        <div id="profile-frame" class="profile-photo-adjust" hidden>
          <div class="profile-frame-title"><strong>Encuadre</strong><button type="button" data-frame-reset>Restablecer</button></div>
          <div class="profile-frame-grid">
            <div class="profile-crop" aria-hidden="true"></div>
            <div class="profile-sliders">
              ${['zoom','x','y'].map(axis => {
                const { label,min,max } = personFrameControls[axis]
                return `<label><span>${label}</span><input type="range" data-frame-axis="${axis}" min="${min}" max="${max}" value="${startFrame[axis]}" aria-label="${label}"><span data-frame-value aria-hidden="true"></span></label>`
              }).join('')}
            </div>
          </div>
          <p>Acerca la foto y arrástrala para encuadrarla.</p>
        </div>
        <p class="profile-message" role="status"></p>
      </section>
      <div class="profile-fields">
        ${field('Nombre','name',name,'required maxlength="80" autocomplete="name" placeholder="Tu nombre"')}
        ${field('Cargo','role',role,'maxlength="80" autocomplete="organization-title" placeholder="Tu cargo en el equipo"')}
      </div>
      ${pushSettings()}
    </div>`,
    async (values,form) => {
      const message = form.querySelector('.profile-message')
      if (loading) return false
      const nextPhoto = removed ? '' : draftPhoto
      const nextFrame = nextPhoto ? readPersonImageFrame(form.querySelector('.profile-photo-adjust')) : null
      if (person) {
        // Con sesión iniciada, el perfil es la tarjeta del Equipo: el cambio se ve en todos los dispositivos.
        const saved = await change(data => {
          const target = nameBy(data.people,person.id)
          if (!target) throw Error('Integrante eliminado')
          target.name = values.name
          target.role = values.role
          if (nextPhoto !== photo) target.photo = nextPhoto
          target.photoFrame = nextPhoto ? nextFrame : null
        })
        if (saved) notify('Perfil actualizado.')
        return saved
      }
      const next = { name:values.name,role:values.role,photo:nextPhoto,photoFrame:nextPhoto ? nextFrame : null }
      try { localStorage.setItem('nexo-profile',JSON.stringify(next)) }
      catch {
        message.textContent = 'No se pudo guardar el perfil en este navegador.'
        return false
      }
      sidebarProfile = next
      render()
      const profileButton = document.documentElement.classList.contains('sidebar-compact')
        ? '.sidebar-profile-shortcut' : '.menu-profile-edit'
      app.querySelector(profileButton)?.focus({ preventScroll:true })
      notify('Perfil actualizado.')
      return true
    }, null,'Guardar perfil')
  const input = form.querySelector('[data-profile-photo]')
  const pick = form.querySelector('[data-pick-photo]')
  const remove = form.querySelector('[data-remove-photo]')
  const adjust = form.querySelector('[data-adjust-photo]')
  const panel = form.querySelector('.profile-photo-adjust')
  const avatar = form.querySelector('.profile-photo-preview')
  const crop = form.querySelector('.profile-crop')
  const message = form.querySelector('.profile-message')
  const nameField = form.elements.namedItem('name')
  const roleField = form.elements.namedItem('role')
  const sliders = [...panel.querySelectorAll('[data-frame-axis]')]
  function updateIdentity() {
    const displayName = nameField.value.trim() || 'Mi perfil'
    form.querySelector('[data-profile-name]').textContent = displayName
    form.querySelector('[data-profile-role]').textContent = roleField.value.trim()
    if (!avatar.querySelector('img')) avatar.textContent = initials(displayName)
  }
  function setFrame(frame = readPersonImageFrame(panel)) {
    const style = personFrameStyle(frame)
    for (const slider of sliders) {
      slider.value = frame[slider.dataset.frameAxis]
      slider.nextElementSibling.textContent = slider.value + '%'
      slider.setAttribute('aria-valuetext',slider.value + '%')
    }
    for (const img of form.querySelectorAll('.person-framed-image')) img.style.cssText = style
  }
  function showFrame(open) {
    panel.hidden = !open
    adjust.setAttribute('aria-expanded',String(open))
  }
  function updatePhoto(open) {
    const url = removed ? '' : workspaceImage(draftPhoto)
    const image = url ? framedPhoto(url,readPersonImageFrame(panel)) : ''
    avatar.innerHTML = crop.innerHTML = image
    pick.querySelector('span:last-child').textContent = url ? 'Cambiar foto' : 'Subir foto'
    adjust.hidden = !url
    remove.hidden = !draftPhoto
    remove.innerHTML = removed ? `${menuIcon('undo')}Deshacer` : `${menuIcon('trash')}Quitar`
    remove.setAttribute('aria-label',removed ? 'Restaurar foto' : 'Quitar foto')
    showFrame(open && !!url)
    updateIdentity()
  }
  nameField.oninput = roleField.oninput = updateIdentity
  form.querySelector('.profile-photo-pick').onclick = pick.onclick = () => input.click()
  adjust.onclick = () => showFrame(panel.hidden)
  remove.onclick = () => {
    removed = !removed
    message.textContent = ''
    updatePhoto(false)
  }
  panel.oninput = () => setFrame()
  panel.querySelector('[data-frame-reset]').onclick = () => setFrame(personImageFrame())
  input.onchange = async () => {
    const file = input.files[0]
    if (!file || loading) return
    input.value = ''
    loading = true
    const buttons = form.querySelectorAll('[data-pick-photo],.profile-photo-pick,[data-remove-photo],button[type=submit]')
    buttons.forEach(button => { button.disabled = true })
    message.textContent = 'Preparando la foto…'
    try {
      // Usar la misma imagen en la vista previa y en el perfil guardado.
      draftPhoto = await cropWorkspaceImage(file,person ? null : .8,person ? 720 : 640)
      removed = false
      setFrame(personImageFrame())
      updatePhoto(true)
      message.textContent = ''
    } catch {
      message.textContent = 'Elige una imagen compatible de hasta 20 MB.'
    } finally {
      loading = false
      buttons.forEach(button => { button.disabled = false })
    }
  }
  setupProfileDrag(crop,panel,setFrame)
  updatePhoto(false)
  setFrame(startFrame)
  setupPushSettings(form)
}

function setupProfileDrag(crop,panel,setFrame) {
  let drag
  crop.onpointerdown = event => {
    const image = crop.querySelector('img')
    if (!event.isPrimary || event.button !== 0 || !image?.naturalWidth) return
    const frame = readPersonImageFrame(panel)
    // Desplazar solo la parte de la imagen que queda fuera del círculo tras aplicar el zoom.
    const size = crop.clientWidth
    const scale = size / Math.min(image.naturalWidth,image.naturalHeight) * frame.zoom / 100
    drag = { id:event.pointerId,frame,x:event.clientX,y:event.clientY,
      width:image.naturalWidth * scale - size,height:image.naturalHeight * scale - size }
    crop.setPointerCapture(event.pointerId)
  }
  crop.onpointermove = event => {
    if (drag?.id !== event.pointerId) return
    const { frame,x,y,width,height } = drag
    setFrame(personImageFrame({
      x:width > 0.5 ? Math.round(frame.x - (event.clientX - x) * 100 / width) : frame.x,
      y:height > 0.5 ? Math.round(frame.y - (event.clientY - y) * 100 / height) : frame.y,
      zoom:frame.zoom
    }))
  }
  crop.onlostpointercapture = () => { drag = null }
}

// Notificaciones push (app instalada desde Chrome/Safari/Edge).
// App de Android propia (no navegador): avisos nativos a través de su puente con la página.
const nativeApp = window.IdearioAndroid
const nativePushState = () => { try { return nativeApp.pushState() } catch { return 'unavailable' } }
function nativePush() {
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(Error('timeout')),60000)
    window.idearioNativePush = result => { clearTimeout(timer); resolve(result) }
    nativeApp.requestPush()
  })
}
async function registerNativePush() {
  const result = await nativePush()
  if (result.state !== 'granted' || !result.token) return result
  await accessRequest('/api/push/native','POST',{ token:result.token })
  return result
}
const pushSupported = () => nativeApp ? nativePushState() !== 'unavailable'
  : 'serviceWorker' in navigator && 'Notification' in window && !window.IDEARIO_PREVIEW && (!appleDevice() || installedApp())
// En un celular Android los avisos llegan solo por Ideario App: así al tocarlos se abre la app y no el navegador.
const androidBrowser = () => !nativeApp && /Android/i.test(navigator.userAgent) && !window.IDEARIO_PREVIEW
async function dropBrowserPush() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    const subscription = await registration?.pushManager?.getSubscription()
    if (!subscription) return
    await accessRequest('/api/push/unsubscribe','POST',{ subscription:subscription.toJSON() }).catch(() => {})
    await subscription.unsubscribe()
  } catch {}
}
const isAppleBrowser = () => appleDevice() || /Mac/.test(navigator.platform) || /Macintosh/.test(navigator.userAgent)
const appleDevice = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installedApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

function chromeDestination(url) {
  const agent = navigator.userAgent
  if (nativeApp || /Android/i.test(agent)) {
    const inChrome = navigator.userAgentData?.brands?.some(({ brand }) => brand === 'Google Chrome')
      ?? (/Chrome\//.test(agent) && !/; wv\)|SamsungBrowser|EdgA|OPR\//.test(agent))
    if (!nativeApp && inChrome) return ''
    // Chrome para Android lee la URL completa a partir del prefijo, incluidos parámetros y fragmento.
    return 'googlechrome://navigate?url=' + url
  }
  if (appleDevice() && !/CriOS\//.test(agent)) return url.replace(/^http/, 'googlechrome')
  return ''
}

// Links de tareas: «Abrir con…» deja elegir el navegador. Solo se ofrecen los que el equipo puede abrir
// desde una página web (en Mac y en computadoras sin Edge solo queda este navegador y copiar el enlace).
// El instalador de Windows (3.1) deja un ayudante y abre Ideario con ?navegadores=chrome,edge,… :
// esa lista se guarda para ofrecer en la PC los navegadores que hay instalados.
const windowsBrowsers = { chrome:'Google Chrome',edge:'Microsoft Edge',firefox:'Firefox',brave:'Brave',opera:'Opera' }
try {
  const found = new URLSearchParams(location.search).get('navegadores')
  if (found !== null) localStorage.setItem('ideario-navegadores',found.split(',').filter(key => Object.hasOwn(windowsBrowsers,key)).join(','))
} catch {}
function browserChoices(url) {
  const agent = navigator.userAgent
  const android = Boolean(nativeApp) || /Android/i.test(agent)
  const intent = pkg => {
    const target = new URL(url)
    return `intent://${target.host}${target.pathname}${target.search}${target.hash}#Intent;scheme=${target.protocol.slice(0,-1)};package=${pkg};S.browser_fallback_url=${encodeURIComponent(url)};end`
  }
  const here = [appleDevice() ? 'Safari' : 'Este navegador',url]
  const browsers = [['Google Chrome',intent('com.android.chrome')],['Microsoft Edge',intent('com.microsoft.emmx')],
    ['Firefox',intent('org.mozilla.firefox')],['Samsung Internet',intent('com.sec.android.app.sbrowser')]]
  // App de Android 3.0.9 o más nueva: muestra la lista del teléfono con todos los navegadores instalados.
  if (nativeApp && typeof nativeApp.openWith === 'function') return [['Elegir navegador del teléfono…','chooser'],...browsers]
  // Apps anteriores solo saben abrir Chrome; se ofrece actualizar para ver todos.
  if (nativeApp) return [['Google Chrome','googlechrome://navigate?url=' + url],['Actualizar la app para elegir cualquier navegador','update']]
  if (android) return [here,...browsers]
  if (appleDevice()) return [['Safari',url],['Google Chrome',url.replace(/^http/,'googlechrome')],
    ['Microsoft Edge','microsoft-edge-' + url],['Firefox','firefox://open-url?url=' + encodeURIComponent(url)]]
  if (/Windows/i.test(agent)) {
    let helper = null
    try { helper = localStorage.getItem('ideario-navegadores') } catch {}
    // La app instalada abre «este navegador» en el predeterminado: ahí solo se ofrecen los elegibles.
    const current = installedApp() ? [] : [here]
    if (helper !== null) {
      const keys = helper ? helper.split(',') : ['edge']
      return [...current,...keys.map(key => [windowsBrowsers[key],`ideario-abrir:${key}/${url}`])]
    }
    return [...current,...(/Edg\//.test(agent) ? [] : [['Microsoft Edge','microsoft-edge:' + url]]),
      ['Instalar el ayudante para elegir cualquier navegador','windows-helper']]
  }
  return [here]
}
let linkMenu = null
function closeLinkMenu() {
  linkMenu?.remove()
  linkMenu = null
}
function openLinkMenu(link,url) {
  closeLinkMenu()
  const host = new URL(url).hostname.replace(/^www\./,'')
  const choices = browserChoices(url)
  linkMenu = document.createElement('div')
  linkMenu.className = 'link-menu'
  linkMenu.setAttribute('role','menu')
  linkMenu.setAttribute('aria-label','Abrir con')
  linkMenu.innerHTML = `<p class="link-menu-head"><strong>Abrir con…</strong><small>${esc(host)}</small></p>
    ${choices.map(([name,destination],index) => `<button type="button" role="menuitem" data-link-choice="${index}"${destination === 'chooser' ? ' class="is-main"' : ''}>${menuIcon(destination === 'update' || destination === 'windows-helper' ? 'down' : destination === 'chooser' ? 'more' : 'external')}<span>${esc(name)}</span></button>`).join('')}
    <button type="button" role="menuitem" data-link-copy>${menuIcon('link')}<span>Copiar enlace</span></button>`
  document.body.append(linkMenu)
  const box = link.getBoundingClientRect()
  if (!mobileLayout.matches) {
    const width = linkMenu.offsetWidth
    const height = linkMenu.offsetHeight
    const left = Math.max(8,Math.min(box.left,innerWidth - width - 8))
    const top = box.bottom + 6 + height > innerHeight ? Math.max(8,box.top - height - 6) : box.bottom + 6
    Object.assign(linkMenu.style,{ left:left + 'px',top:top + 'px' })
  } else linkMenu.classList.add('is-sheet')
  animateEntrance(linkMenu,{ y:mobileLayout.matches ? 16 : -4,scale:.98,opacity:0,duration:180 })
  linkMenu.querySelector('button')?.focus({ preventScroll:true })
  linkMenu.addEventListener('click',async event => {
    const choice = event.target.closest('[data-link-choice]')
    if (event.target.closest('[data-link-copy]')) {
      closeLinkMenu()
      try {
        await navigator.clipboard.writeText(url)
        notify('Enlace copiado. Pégalo en el navegador que quieras.','success')
      } catch { notify('No se pudo copiar el enlace.','error') }
      return
    }
    if (!choice) return
    const [name,destination] = choices[Number(choice.dataset.linkChoice)]
    closeLinkMenu()
    if (destination === url) { window.open(url,'_blank','noopener,noreferrer'); return }
    if (destination === 'chooser') { nativeApp.openWith(url); return }
    if (destination === 'windows-helper') {
      notify('Se está descargando el instalador de Ideario para Windows.','info',{
        body:'Abre el ZIP, abre Ideario-App-Setup.exe y sigue los pasos. Al terminar podrás elegir el navegador de cada link.'
      })
      location.assign('/descargas/Ideario-Windows.zip')
      return
    }
    if (destination === 'update') {
      notify('Se está descargando la nueva versión de Ideario App. Ábrela al terminar y toca Instalar.','info')
      location.assign('/descargas/Ideario-App.apk')
      return
    }
    clearTimeout(chromeFallbackTimer)
    // En Windows el otro navegador abre su propia ventana sin ocultar esta: no hay aviso de respaldo.
    if (/^(ideario-abrir|microsoft-edge):/.test(destination)) { location.assign(destination); return }
    chromeFallbackTimer = setTimeout(() => {
      if (!document.hidden) notify(`¿No se abrió ${name}?`,'info',{
        key:'browser:' + url, body:'Puede que no esté instalado en este equipo.',
        action:{ label:'Abrir aquí',run:() => window.open(url,'_blank','noopener,noreferrer') }
      })
    },2000)
    location.assign(destination)
  })
  linkMenu.addEventListener('keydown',event => {
    const items = [...linkMenu.querySelectorAll('button')]
    const index = items.indexOf(document.activeElement)
    if (event.key === 'Escape') { closeLinkMenu(); link.focus(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); items[(index + 1) % items.length].focus() }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(index - 1 + items.length) % items.length].focus() }
  })
}
document.addEventListener('pointerdown',event => { if (linkMenu && !linkMenu.contains(event.target)) closeLinkMenu() },true)
// Solo se cierra con un gesto de la persona: el desplazamiento por inercia o la barra del navegador
// que se esconde en el celular no deben cerrarlo justo después de abrirlo.
addEventListener('wheel',event => { if (linkMenu && !linkMenu.contains(event.target)) closeLinkMenu() },{ passive:true })
document.addEventListener('click',event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const link = event.target.closest('a.task-link[href]')
  const url = link && safeHttpUrl(link.href)
  if (!url) return
  event.preventDefault()
  event.stopPropagation()
  openLinkMenu(link,url)
},true)

let chromeFallbackTimer
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(chromeFallbackTimer)
})
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const link = event.target.closest('a[target="_blank"][href]:not([download])')
  if (!link || link.origin === location.origin) return
  // En iPhone y iPad, el botón «Link» de los avisos abre el enlace en Safari, sin pasar por Chrome.
  if (appleDevice() && link.hasAttribute('data-safari-link')) return
  const url = safeHttpUrl(link.href)
  const destination = url && chromeDestination(url)
  if (!destination) return
  event.preventDefault()
  clearTimeout(chromeFallbackTimer)
  chromeFallbackTimer = setTimeout(() => {
    if (!document.hidden) notify('¿No se abrió Chrome?', 'info', {
      key:'chrome:' + url, body:link.hostname,
      action:{ label:'Abrir normalmente',run:() => window.open(url,'_blank','noopener,noreferrer') }
    })
  }, 2000)
  location.assign(destination)
})

// Instalar la app en el dispositivo (Android, iPhone/iPad, Windows y Mac) conectada al servidor del equipo.
let installPrompt = null
const devicePlatform = () => appleDevice() ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android'
  : /Mac/i.test(navigator.platform || navigator.userAgent) ? 'mac' : 'windows'
const installOffered = () => !window.IDEARIO_PREVIEW && !installedApp() && !nativeApp
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault()
  installPrompt = event
})
window.addEventListener('appinstalled',() => {
  installPrompt = null
  if (modal.open && modal.querySelector('.install-guide')) modal.close()
  notify('Ideario App quedó instalada. Ábrela desde su ícono y activa las notificaciones en Editar perfil.')
  if (state && !inlineEdit && !modal.open && !dragging && !outlineBusy()) render()
})
const installSteps = {
  android:['Android','Abre esta dirección en <strong>Chrome</strong>.','Toca el menú <strong>⋮</strong> (arriba a la derecha).','Elige <strong>Instalar app</strong> o <strong>Agregar a la pantalla principal</strong> y confirma.','Abre <strong>Ideario App</strong> desde su ícono.'],
  ios:['iPhone y iPad','Abre esta dirección en <strong>Safari</strong>.','Toca el botón <strong>Compartir</strong> (el cuadro con la flecha hacia arriba).','Elige <strong>Agregar a pantalla de inicio</strong> y luego <strong>Agregar</strong>.','Abre <strong>Ideario App</strong> desde su ícono. Desde ahí se pueden activar las notificaciones.'],
  windows:['Windows','Abre esta dirección en <strong>Microsoft Edge</strong> o <strong>Google Chrome</strong>.','En Edge: menú <strong>⋯</strong> → <strong>Aplicaciones</strong> → <strong>Instalar este sitio como aplicación</strong>. En Chrome: toca el ícono de instalar en la barra de direcciones o menú <strong>⋮</strong> → <strong>Transmitir, guardar y compartir</strong> → <strong>Instalar página como app</strong>.','Confirma con <strong>Instalar</strong>. Queda en el menú Inicio y puedes anclarla a la barra de tareas.'],
  mac:['Mac','Abre esta dirección en <strong>Safari</strong>, <strong>Chrome</strong> o <strong>Edge</strong>.','En Safari: menú <strong>Archivo</strong> → <strong>Agregar al Dock</strong>. En Chrome: ícono de instalar en la barra de direcciones o menú <strong>⋮</strong> → <strong>Transmitir, guardar y compartir</strong> → <strong>Instalar página como app</strong>.','Confirma. Queda en el Dock y en la carpeta Aplicaciones.']
}
async function installApp() {
  const current = devicePlatform()
  const downloads = [
    ['android','Android','/descargas/Ideario-App.apk','Descargar APK para Android','Abre el archivo descargado y toca <strong>Instalar</strong>. Si el teléfono lo pide, permite instalar apps de esta fuente. Es una app propia: abre sola el inicio con Google y los avisos llegan como <strong>Ideario App</strong>.'],
    ['windows','Windows','/descargas/Ideario-Windows.zip','Descargar instalador para Windows','Abre el ZIP descargado y abre <strong>Ideario-App-Setup.exe</strong>. Al terminar se abre Edge: pulsa <strong>Instalar Ideario App</strong>. Si Windows muestra un aviso azul, pulsa <strong>Más información → Ejecutar de todas formas</strong>.']
  ].sort((a,b) => (b[0] === current) - (a[0] === current))
  const order = ['ios','mac',...['android','windows']].filter(key => key in installSteps)
  const guide = key => {
    const [name,...steps] = installSteps[key]
    return `<details class="install-guide-item" ${key === current && ['ios','mac'].includes(key) ? 'open' : ''}><summary>${esc(name)}${key === current ? ' <small>(este dispositivo)</small>' : ''}</summary><ol>${steps.map(step => `<li>${step}</li>`).join('')}</ol></details>`
  }
  openDialog('Instalar Ideario App',`<div class="install-guide">
    <p>La app instalada queda <strong>conectada al equipo</strong>: los mismos datos, inicio con Google, cambios en vivo y notificaciones.</p>
    <p class="install-address">Dirección del equipo:<br><code>${esc(location.origin)}</code> <button class="btn" type="button" data-copy-address>Copiar</button></p>
    ${downloads.map(([key,name,href,label,help]) => `<div class="install-download">
      <a class="btn ${key === current || !['android','windows'].includes(current) ? 'primary' : ''}" href="${href}" download>${menuIcon('down')}<span>${esc(label)}</span></a>
      <small>${help}</small>
    </div>`).join('')}
    ${installPrompt ? '<button class="btn" type="button" data-browser-install>Instalar desde este navegador</button>' : ''}
    <p class="install-note">iPhone, iPad o Mac: no usan archivo, se instalan desde el navegador.</p>
    ${order.filter(key => ['ios','mac'].includes(key)).map(guide).join('')}
    <p class="install-note">Después de instalarla, entra con Google y activa los avisos en <strong>Editar perfil → Notificaciones</strong>.</p>
  </div>`,'down')
  modal.querySelector('[data-copy-address]').onclick = async event => {
    try {
      await navigator.clipboard.writeText(location.origin)
      event.target.textContent = 'Copiada'
    } catch { notify('No se pudo copiar. Copia la dirección manualmente.') }
  }
  const browserInstall = modal.querySelector('[data-browser-install]')
  if (browserInstall) browserInstall.onclick = async () => {
    const prompt = installPrompt
    installPrompt = null
    browserInstall.remove()
    try { await prompt?.prompt() } catch {}
  }
}
function pushSettings() {
  if (!workspaceSession.user?.email) return ''
  return `<section class="profile-notifications" data-push-settings>
    <span class="profile-bell">${menuIcon('bell')}</span>
    <div><strong>Notificaciones</strong>
      <p data-push-status role="status">Revisando este dispositivo…</p>
    </div>
    <div class="profile-notification-actions">
      <button class="btn" type="button" data-push-enable hidden>Activar en este dispositivo</button>
      <button class="btn" type="button" data-push-test hidden>Enviar prueba</button>
      <button class="btn" type="button" data-push-renew hidden>Renovar avisos</button>
    </div>
  </section>`
}
function pushKeyBytes(key) {
  const base64 = (key + '='.repeat((4 - key.length % 4) % 4)).replace(/-/g,'+').replace(/_/g,'/')
  return Uint8Array.from(atob(base64),char => char.charCodeAt(0))
}
// Preparar la clave antes del toque para que Safari conserve la activación del usuario.
async function prepareWebPush() {
  let timer
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_,reject) => { timer = setTimeout(() => reject(Error('El servicio de avisos no respondió.')),12000) })
  ]).finally(() => clearTimeout(timer))
  if (!registration.pushManager) throw Error('Este navegador no admite notificaciones web.')
  const { publicKey } = await accessRequest('/api/push/key')
  const key = pushKeyBytes(publicKey)
  let subscription = await registration.pushManager.getSubscription()
  const current = subscription?.options?.applicationServerKey
  if (subscription && current && btoa(String.fromCharCode(...new Uint8Array(current))) !== btoa(String.fromCharCode(...key))) {
    await subscription.unsubscribe()
    subscription = null
  }
  return { manager:registration.pushManager,key,subscription }
}

async function connectWebPush(device) {
  device.subscription ??= await device.manager.subscribe({ userVisibleOnly:true,applicationServerKey:device.key })
  await accessRequest('/api/push/subscribe','POST',{ subscription:device.subscription.toJSON() })
}
function setupPushSettings(form) {
  const section = form.querySelector('[data-push-settings]')
  if (!section) return
  const status = section.querySelector('[data-push-status]')
  const enable = section.querySelector('[data-push-enable]')
  const test = section.querySelector('[data-push-test]')
  const renew = section.querySelector('[data-push-renew]')
  let device
  function retry(message) {
    status.textContent = message
    test.hidden = renew.hidden = true
    enable.hidden = false
    enable.textContent = 'Conectar de nuevo'
  }
  function connected() {
    enable.hidden = true
    test.hidden = renew.hidden = false
    status.textContent = 'Este dispositivo está registrado. Pulsa «Enviar prueba» para comprobar los avisos.'
  }
  async function update() {
    enable.hidden = test.hidden = true
    if (nativeApp) {
      const current = nativePushState()
      if (current === 'unavailable') { status.textContent = 'Esta versión de la app aún no tiene los avisos configurados.'; return }
      if (current === 'denied') {
        status.textContent = 'Las notificaciones de Ideario App están desactivadas en el teléfono.'
        enable.hidden = false
        enable.textContent = 'Abrir ajustes del teléfono'
        enable.dataset.native = 'settings'
        return
      }
      const active = current === 'granted'
      enable.textContent = active ? 'Conectar de nuevo' : 'Activar en este dispositivo'
      delete enable.dataset.native
      if (active) {
        // Con permiso: se conecta el teléfono a los avisos ahora mismo y se muestra el resultado real.
        status.textContent = 'Conectando este teléfono a los avisos… (puede tardar hasta un minuto)'
        try {
          const result = await registerNativePush()
          if (result.state === 'granted' && result.token) {
            status.textContent = 'Activas en este teléfono para menciones, tareas y fechas importantes.'
            test.hidden = false
          } else {
            status.textContent = 'Este teléfono no pudo conectarse a los avisos de Firebase' + (result.error ? ': ' + result.error : '.')
            enable.hidden = false
          }
        } catch (error) {
          status.textContent = 'Este teléfono no pudo registrarse en el servidor: ' + (error.message === 'timeout' ? 'Firebase no respondió a tiempo.' : error.message)
          enable.hidden = false
        }
        return
      }
      status.textContent = 'Recibe avisos de menciones, tareas completadas o vencidas, cambios y el resumen semanal.'
      enable.hidden = false
      test.hidden = !active
      return
    }
    if (androidBrowser()) {
      dropBrowserPush()
      status.innerHTML = 'En el celular los avisos llegan por <b>Ideario App</b>: al tocarlos se abre la app directamente. <a href="/descargas/Ideario-App.apk" download>Descargar Ideario App</a>'
      return
    }
    if (!window.isSecureContext) {
      status.textContent = 'Abre Ideario mediante HTTPS para activar los avisos.'
      return
    }
    if (appleDevice() && !installedApp()) {
      status.textContent = 'En iPhone o iPad con iOS o iPadOS 16.4 o posterior, abre Ideario en Safari. Toca Compartir → Añadir a pantalla de inicio. Abre la app desde el icono, inicia sesión y vuelve a Editar perfil → Notificaciones.'
      return
    }
    if (!pushSupported()) {
      status.textContent = 'Este navegador no admite notificaciones. En dispositivos Apple, actualiza el sistema y usa Safari.'
      return
    }
    if (Notification.permission === 'denied') {
      status.textContent = appleDevice()
        ? 'Ve a Ajustes → Notificaciones → Ideario App y activa Permitir notificaciones. Vuelve a abrir la app.'
        : 'Permite los avisos de Ideario en el navegador y en los ajustes de notificaciones del sistema. Después vuelve a abrir la app.'
      return
    }
    try {
      device = await prepareWebPush()
      if (Notification.permission === 'granted' && device.subscription) {
        await connectWebPush(device)
        connected()
      } else {
        status.textContent = 'Recibe avisos de menciones, tareas y fechas importantes. Toca Activar y elige Permitir.'
        enable.hidden = false
      }
    } catch (error) {
      retry('No se pudo registrar este dispositivo. ' + error.message)
    }
  }
  enable.addEventListener('click', async () => {
    if (enable.dataset.native === 'settings') return nativeApp.openNotificationSettings()
    enable.disabled = true
    if (nativeApp) {
      try {
        const result = await registerNativePush()
        if (result.state === 'granted') notify('Notificaciones activadas en este teléfono.')
        else status.textContent = 'No se concedió el permiso de notificaciones.'
      } catch { status.textContent = 'No se pudieron activar las notificaciones. Inténtalo de nuevo.' }
      enable.disabled = false
      return update().catch(() => {})
    }
    if (!device) return update().finally(() => { enable.disabled = false })
    try {
      if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') {
        if (Notification.permission === 'denied') return update()
        status.textContent = 'Autoriza las notificaciones para recibir avisos.'
        return
      }
      await connectWebPush(device)
      connected()
    } catch (error) {
      retry('No se pudieron activar los avisos. ' + error.message)
    } finally {
      enable.disabled = false
    }
  })
  renew.addEventListener('click',async () => {
    renew.disabled = test.disabled = true
    try {
      const old = device.subscription
      const subscription = old.toJSON()
      await old.unsubscribe()
      device.subscription = null
      await accessRequest('/api/push/unsubscribe','POST',{ subscription }).catch(() => {})
      device = await prepareWebPush()
      await connectWebPush(device)
      connected()
      status.textContent = 'Registro renovado. Pulsa «Enviar prueba» y deja abierta esta ventana.'
    } catch {
      device = null
      retry('Vuelve a conectar este dispositivo para terminar de renovar los avisos.')
    } finally {
      renew.disabled = test.disabled = false
    }
  })
  test.addEventListener('click', async () => {
    test.disabled = renew.disabled = true
    const testId = nativeApp ? null : crypto.randomUUID()
    let timer,received = false
    const finish = () => {
      clearTimeout(timer)
      if (testId) navigator.serviceWorker.removeEventListener('message',receipt)
      test.disabled = renew.disabled = false
    }
    const receipt = event => {
      if (event.data?.type !== 'push-test' || event.data.testId !== testId) return
      received = true
      status.textContent = event.data.shown
        ? 'Prueba recibida en este dispositivo. Si no viste el aviso, revisa las tiras de notificación, el resumen programado y el modo Concentración.'
        : 'La prueba llegó, pero el sistema no permitió mostrar el aviso. Revisa los permisos de notificaciones de Ideario.'
      finish()
    }
    if (testId) {
      navigator.serviceWorker.addEventListener('message',receipt)
      status.textContent = 'Enviando prueba a este dispositivo…'
    }
    try {
      const result = await accessRequest('/api/push/test','POST',nativeApp ? {} : { endpoint:device.subscription.endpoint,testId })
      if (!nativeApp) {
        if (received) return
        if (result.sent) {
          status.textContent = 'El servicio aceptó la prueba. Esperando confirmación de este dispositivo…'
          timer = setTimeout(() => {
            status.textContent = 'Sin confirmación tras 15 segundos. Si no llegó el aviso, pulsa «Renovar avisos» y repite la prueba.'
            finish()
          },15000)
          return
        }
        else if (result.expired) {
          await device.subscription.unsubscribe().catch(() => {})
          device.subscription = null
          retry('El registro de este dispositivo venció. Vuelve a conectarlo.')
        } else if (!result.browsers) retry('Este dispositivo no está registrado en tu cuenta.')
        else status.textContent = result.webError || 'El servicio no aceptó la prueba. Inténtalo de nuevo.'
      } else if (result.phones === undefined) status.textContent = result.sent ? 'Prueba enviada. Debería llegar en unos segundos.' : 'No hay dispositivos activos para tu cuenta.'
      else if (nativeApp && !result.phones) status.textContent = 'El servidor no tiene registrado este teléfono. Toca «Conectar de nuevo».'
      else if (nativeApp && !result.phonesSent) status.textContent = 'Firebase no entregó el aviso: ' + (result.phoneError || 'sin detalle') + '. Muestra este mensaje a la administración.'
      else status.textContent = result.sent ? 'Prueba enviada' + (result.phones !== undefined ? ` (${result.phonesSent || 0} ${result.phonesSent === 1 ? 'teléfono' : 'teléfonos'} con la app, ${result.browsers || 0} ${result.browsers === 1 ? 'navegador' : 'navegadores'})` : '') + '. Debería llegar en unos segundos.' : 'No hay dispositivos activos para tu cuenta.'
    } catch (error) {
      if (!received) status.textContent = error.message
    } finally {
      if (!timer) finish()
    }
  })
  update().catch(() => { status.textContent = 'No se pudo revisar el estado de las notificaciones.' })
}

// Al iniciar sesión con Google: enlaza la cuenta con su integrante del Equipo y actualiza la foto.
async function linkTeamProfile() {
  const user = workspaceSession.user
  if (!user?.email || !state) return
  let person = myPerson()
  if (!person && workspaceSession.mode === 'google') {
    const name = plainText(user.name)
    const first = name.split(/\s+/)[0]
    const unlinked = state.people.filter(entry => !entry.email)
    person = unlinked.find(entry => plainText(entry.name) === name) ||
      (first && unlinked.filter(entry => plainText(entry.name).split(/\s+/)[0] === first).length === 1
        ? unlinked.find(entry => plainText(entry.name).split(/\s+/)[0] === first) : undefined)
    const personId = person?.id || id()
    const created = !person
    if (!await change(data => {
      const target = nameBy(data.people,personId)
      if (target) target.email = user.email
      else if (created) data.people.push({ id:personId,name:user.name || user.email,color:'lavender',email:user.email })
      else throw Error('Integrante eliminado')
    })) return
    person = myPerson()
  }
  if (!person || !user.photo || person.googlePhoto === user.photo) return
  const response = await fetch('/api/profile-photo',{ cache:'no-store' })
  if (!response.ok) return
  const photo = await cropWorkspaceImage(await response.blob(),null,720)
  await change(data => {
    const target = nameBy(data.people,person.id)
    if (!target) return
    target.photo = photo
    target.photoFrame = null
    target.googlePhoto = user.photo
  })
}

// Sincronización en vivo: el servidor avisa cada cambio y la app lo trae al instante.
let liveSync = false
let liveRevision = -1
let lastRefresh = 0
function startLiveSync() {
  if (window.IDEARIO_PREVIEW || typeof EventSource !== 'function') return
  try {
    const source = new EventSource('/api/events')
    source.addEventListener('open', () => { if (inboxReady) loadInbox(true) })
    source.addEventListener('revision', event => {
      liveSync = true
      liveRevision = Number(event.data)
      if (liveRevision > (state?.revision ?? -1) && !saving && !modal.open && !dragging && !inlineEdit && !outlineBusy()) refresh().catch(() => {})
    })
    source.addEventListener('error', () => { liveSync = false })
    source.addEventListener('activity', () => loadClientActivity(true))
    source.addEventListener('inbox', () => loadInbox(true))
    source.addEventListener('comments', () => liveComments?.())
    source.addEventListener('team-notes',event => {
      const notes = document.querySelector('team-notes')
      if (notes && notes.dataset.task === JSON.parse(event.data)) notes.load()
    })
    source.addEventListener('open',() => document.querySelector('team-notes')?.load())
  } catch {}
}

function topTabs() {
  const active = route.startsWith('brands/') ? 'brands' : route.startsWith('page/') ? 'more' : route.split('/')[0]
  const items = [['home','Inicio','house'],['brands','Marcas','brands'],['calendar','Calendario','calendar'],['timeline','Cronograma','clock'],['projects','Proyectos','projects'],['people','Equipo','people']]
  const tab = ([key,label,icon]) => key === 'brands'
    ? `<button type="button" class="top-tab top-tab-drop" popovertarget="tab-menu-brands" aria-haspopup="dialog" data-dock="brands" ${active === key ? 'aria-current="page"' : ''} title="${label}">${menuIcon(icon)}<span class="top-tab-label">${label}</span><span class="top-tab-caret" aria-hidden="true">▾</span></button>`
    : `<button type="button" class="top-tab" data-action="nav" data-id="${key}" data-dock="${key === 'people' || key === 'projects' ? 'more' : key}" ${active === key ? 'aria-current="page"' : ''} title="${label}">${menuIcon(icon)}<span class="top-tab-label">${label}</span></button>`
  return `<nav class="top-tabs" aria-label="Secciones">
    ${items.map(tab).join('')}
    ${myPerson() ? `<button type="button" class="rail-only top-tab" data-action="all-pending">${menuIcon('check')}Mis pendientes</button>` : ''}
    <button type="button" class="top-tab top-tab-drop" popovertarget="tab-menu-more" aria-haspopup="menu" ${active === 'more' ? 'aria-current="page"' : ''} title="Más">${menuIcon('page')}<span class="top-tab-label">Más</span><span class="top-tab-caret" aria-hidden="true">▾</span></button>
    <div class="rail-only rail-brands">
      <button type="button" class="rail-heading" data-action="nav" data-id="brands">Todas las marcas ${menuIcon('chevron')}</button>
      ${listedBrands().map(([key,name]) => `<button type="button" data-action="open-brand" data-id="${esc(brandRoute(key))}" title="${esc(name)}" style="${brandTone(key)}" ${route === brandRoute(key) ? 'aria-current="page"' : ''}>
        ${brandLogo(name,workspaceImage(state.brandProfiles?.find(entry => entry.key === key)?.photo))}<span>${esc(name)}</span></button>`).join('')}
      <button type="button" data-action="new-sidebar-brand">${menuIcon('plus')}Nueva marca</button>
    </div>
  </nav>
  ${topBrandsMenu()}
  ${topMoreMenu()}`
}

function listedBrands() {
  const entries = [...brandEntries()].sort(([,a],[,b]) => a.localeCompare(b,'es'))
  if (showUnbranded(entries)) entries.push(['','Sin marca'])
  return entries
}

function brandHash(key) {
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.codePointAt(0)) >>> 0
  return hash
}

function brandSlot(key) {
  const hash = brandHash(key)
  return homeTones[((hash ^ (hash >>> 16)) >>> 0) % homeTones.length]
}

function brandTone(key) {
  const tone = brandSlot(key)
  return `--brand-tone:var(--palette-${tone});--brand-ink:var(--palette-${tone}-ink)`
}

function brandLogo(name,photo) {
  return `<span class="brand-logo" aria-hidden="true">${photo
    ? `<img decoding="async" loading="lazy" src="${esc(photo)}" alt="">` : esc(initials(name))}</span>`
}

function brandFinder() {
  return `<label class="brand-finder">${menuIcon('search')}<input type="search" data-find-brand aria-label="Buscar marca" placeholder="Buscar marca" autocomplete="off" enterkeyhint="search"></label>`
}

function filterBrandDirectory(directory) {
  const query = searchKey(directory.querySelector('[data-find-brand]').value.trim())
  const health = directory.querySelector('[data-brand-health]')?.value
  let count = 0
  for (const entry of directory.querySelectorAll('[data-brand-name]')) {
    entry.hidden = !entry.dataset.brandName.includes(query) || Boolean(health && entry.dataset.health !== health)
    if (!entry.hidden) count++
  }
  directory.querySelector('.brand-no-results').hidden = count > 0
}

function topBrandsMenu() {
  const entries = listedBrands()
  const activeKey = route.startsWith('brands/') ? currentBrand()?.key : null
  return `<div class="tab-menu" id="tab-menu-brands" data-brand-directory popover role="dialog" aria-label="Marcas">
    ${brandFinder()}
    <button type="button" class="tab-menu-item tab-menu-all" data-action="nav" data-id="brands" ${route === 'brands' ? 'aria-current="page"' : ''}>${menuIcon('brands')}<span>Todas las marcas</span><small>${entries.length}</small></button>
    <div class="tab-menu-list">${entries.map(([key,name]) => {
      const total = tasksForBrand(state,key).length
      const photo = workspaceImage(state.brandProfiles?.find(entry => entry.key === key)?.photo)
      return `<button type="button" class="tab-menu-item" data-brand-name="${esc(searchKey(name))}" style="${brandTone(key)}"
          data-action="nav" data-id="${esc(brandRoute(key))}" title="${esc(name)}" ${activeKey === key ? 'aria-current="page"' : ''}>
          ${brandLogo(name,photo)}<span>${esc(name)}</span><small>${total}<span class="sr-only"> ${total === 1 ? 'tarea' : 'tareas'}</span></small>
        </button>`
    }).join('')}
      <p role="status" class="brand-no-results" hidden>Sin coincidencias</p>
    </div>
    <button type="button" class="tab-menu-item tab-menu-new" data-action="new-sidebar-brand">${menuIcon('plus')}<span>Nueva marca</span></button>
  </div>`
}

// "Más": páginas del equipo y búsqueda.
function topMoreMenu() {
  return `<div class="tab-menu" id="tab-menu-more" popover role="menu" aria-label="Más">
    <button type="button" class="tab-menu-item" data-action="search">${menuIcon('search')}<span>Buscar</span><small>Ctrl K</small></button>
    <div class="tab-menu-label">PÁGINAS</div>
    <div class="tab-menu-list">${state.pages.map(page => `<button type="button" class="tab-menu-item" data-action="nav" data-id="${esc('page/' + page.id)}" ${route === 'page/' + page.id ? 'aria-current="page"' : ''}>${menuIcon('page')}<span>${esc(page.title)}</span></button>`).join('')}</div>
    <button type="button" class="tab-menu-item tab-menu-new" data-action="new-page">${menuIcon('add')}<span>Nueva página</span></button>
  </div>`
}

// Cómo voy: cifras de la persona que entró.
function myStats() {
  const person = myPerson()
  const today = localDay()
  const weekEnd = calendarShift ? calendarShift(today,7) : today
  const tasks = person ? state.tasks.filter(task => assigneeIds(task).includes(person.id)) : []
  const done = tasks.filter(task => task.status === 'done').length
  return {
    person,total:tasks.length,done,open:tasks.length - done,
    late:tasks.filter(task => isOverdue(task,today)).length,
    week:tasks.filter(task => task.status !== 'done' && task.due && task.due >= today && task.due <= weekEnd).length,
    percent:tasks.length ? Math.round(done / tasks.length * 100) : 0
  }
}

function topAvatar() {
  const { name,role,photo,photoFrame } = myProfile()
  const image = workspaceImage(photo)
  const item = (action,icon,label) => `<button type="button" role="menuitem" data-action="${action}">${menuIcon(icon)}<span>${label}</span></button>`
  const picture = image ? framedPhoto(image,photoFrame) : `<span>${esc(initials(name || 'Mi perfil'))}</span>`
  return `<button type="button" class="top-avatar top-account" popovertarget="account-menu" aria-haspopup="menu" aria-label="Mi cuenta: ${esc(name || 'Mi perfil')}" title="Mi cuenta">
    <span class="top-account-photo">${picture}</span>
    <span class="top-account-text"><small>${esc(role || 'Mi cuenta')}</small><strong>${esc(name || 'Mi perfil')}</strong></span>
  </button>
  <div class="account-menu" id="account-menu" popover role="menu" aria-label="Mi cuenta">
    ${menuProfileCard(image,esc(initials(name || 'Mi perfil')),name,role,photoFrame,true)}
    <div class="account-items">
      ${workspaceSession.user?.email && !window.IDEARIO_PREVIEW ? item('inbox','bell','Notificaciones') : ''}
      ${item('appearance','appearance','Apariencia')}
      ${installOffered() ? item('install-app','down','Instalar app') : ''}
      ${workspaceSession?.user ? item('logout','signout','Cerrar sesión') : ''}
    </div>
  </div>`
}

function mobileNavigation() {
  const active = route.startsWith('brands/') ? 'brands' : route
  const items = [['home','Inicio','house'],['brands','Marcas','brands'],['calendar','Calendario','calendar'],['timeline','Cronograma','clock']]
  const more = !items.some(([key]) => key === active)
  return `<nav class="mobile-nav" aria-label="Navegación móvil">
    ${items.map(([key,label,icon]) => `<button type="button" data-action="nav" data-id="${key}" data-dock="${key}" aria-label="${label}" title="${label}"
      ${active === key ? 'aria-current="page"' : ''}><span class="mobile-nav-item">${menuIcon(icon)}<span class="mobile-nav-label">${label}</span></span></button>`).join('')}
    <button type="button" data-action="menu" data-dock="more" aria-label="Más" title="Más" aria-controls="workspace-sidebar"
      aria-expanded="${mobileMenu}" ${more ? 'aria-current="true"' : ''}>
      <span class="mobile-nav-item">${menuIcon(more ? (({ projects:'projects',people:'people' })[active] || (active.startsWith('page/') ? 'page' : 'menu')) : 'menu')}<span class="mobile-nav-label">${more ? esc(({ projects:'Proyectos',people:'Equipo' })[active] || findPage()?.title || 'Más') : 'Más'}</span></span>
    </button>
  </nav>`
}

function brandNavigation(activeBrand) {
  const entries = [...brandEntries()].sort(([,a],[,b]) => a.localeCompare(b,'es'))
  if (showUnbranded(entries)) entries.push(['','Sin marca'])
  return `<div class="sidebar-brands">
    <div class="sidebar-brands-head">
      ${nav('brands','Marcas')}
      ${brandRowAction('plus','new-sidebar-brand','', 'Añadir marca')}
      <button type="button" class="sidebar-brands-toggle" data-action="toggle-brand-menu" aria-label="Lista de marcas" aria-expanded="${brandsMenuOpen}" aria-controls="sidebar-brand-list">${menuIcon('chevron')}</button>
    </div>
    <ul id="sidebar-brand-list" class="sidebar-brand-list" ${brandsMenuOpen ? '' : 'hidden'}>
      ${brandsMenuOpen ? entries.map(([key,name],index) => {
        const active = activeBrand?.key === key
        const expanded = expandedBrandMenus.get(key) ?? false
        const planned = tasksForBrand(state,key).map(monthOf)
        const months = new Set([...planned,...savedBrandMonths(state,key)].filter(month => monthPattern.test(month)))
        const undated = planned.includes('')
        const showYear = new Set([...months].map(month => month.slice(0,4))).size > 1
        const items = [...months].sort().map(month => {
          const label = monthLabel(month)
          return [month,label,showYear ? label.replace(' de ',' ') : label.split(' de ')[0]]
        })
        if (undated) items.push(['undated','Sin mes','Sin mes'])
        return `<li>
          <div class="sidebar-brand-row sidebar-brand-heading">
            <button type="button" class="sidebar-brand-name" data-action="toggle-brand-months" data-id="${esc(key)}" aria-expanded="${expanded}" aria-controls="sidebar-brand-months-${index}" title="${esc(name)}">${menuIcon('chevron')}<span>${esc(name)}</span></button>
            ${brandRowAction('plus','add-brand-month',key,'Añadir mes a ' + name)}
            ${brandRowAction('dots','sidebar-brand-options',JSON.stringify([key]),'Opciones de ' + name)}
          </div>
          <ul class="sidebar-brand-months" id="sidebar-brand-months-${index}" aria-label="${esc(name)}" ${expanded ? '' : 'hidden'}>
            ${items.map(([month,label,shortLabel]) => {
              const entry = JSON.stringify([key,month])
              return `<li class="sidebar-brand-row">
                <button type="button" class="nav sidebar-brand-month" data-action="brand-menu-month" data-id="${esc(entry)}" title="${esc(label)}" aria-label="${esc(label)}" ${active && brandMonth() === month ? 'aria-current="page"' : ''}>${menuIcon('month')}<span>${esc(shortLabel)}</span></button>
                ${brandRowAction('plus','add-brand-month-task',entry,'Añadir tarea a ' + label)}
                ${brandRowAction('dots','sidebar-brand-options',entry,'Opciones de ' + label)}
              </li>`
            }).join('')}
          </ul>
        </li>`
      }).join('') : ''}
    </ul>
  </div>`
}

function brandRowAction(icon,action,value,label) {
  const popup = icon === 'dots' ? 'aria-expanded="false" aria-controls="brand-options"' : ''
  return `<button type="button" class="sidebar-brand-control" data-action="${action}" data-id="${esc(value)}" aria-label="${esc(label)}" title="${esc(label)}" ${popup}>${menuIcon(icon)}</button>`
}

// El índice solo vive durante el render síncrono. Las ediciones siempre leen datos actuales.
let renderBrandIndex
function render() {
  const previous = renderBrandIndex
  renderBrandIndex = null
  try {
    renderWorkspace()
  } finally {
    renderBrandIndex = previous
  }
}

function renderWorkspace() {
  app.querySelector(':is(.date-popover,.brand-filter-panel):popover-open')?.hidePopover()
  inlineEdit?.cleanup?.()
  inlineEdit = null
  document.body.classList.toggle('home-view', route === 'home')
  const page = findPage()
  const brand = currentBrand()
  const profile = brand && state.brandProfiles?.find(item => item.key === brand.key)
  const artwork = workspaceImage(profile?.cover) || workspaceImage(profile?.photo)
  const fallback = brand?.key ? paletteColor(appearancePalettes[appearance.palette],paletteSlots.indexOf(brandSlot(brand.key))) : ''
  setBrandAccent(brandColors.get(artwork) || fallback,brand?.key || '')
  applyAppearance(route)
  const sidebarScroll = app.querySelector('.sidebar-body')?.scrollTop
  const title = brand?.name || page?.title || ({ home: 'Inicio', brands: 'Marcas', calendar: 'Calendario', timeline: 'Cronograma', projects: 'Proyectos', people: 'Equipo' })[route] || 'Página'
  const oldTimelineBoard = app.querySelector('.timeline-board-scroll')
  const openBrands = new Set([...app.querySelectorAll('.brand-week[open]')].map(el => el.dataset.brandKey))
  app.innerHTML = `
    <button class="skip-link" type="button" data-action="skip-content">Saltar al contenido</button>
    <aside id="workspace-sidebar" class="sidebar ${mobileMenu ? 'open' : ''}" aria-label="Menú del espacio de trabajo">
      <div class="sidebar-toolbar">
        <button class="icon-btn sidebar-toggle" type="button" data-action="sidebar-toggle" aria-controls="workspace-sidebar" aria-label="Plegar menú">${menuIcon('left')}</button>
        <button class="icon-btn sidebar-close" type="button" data-action="menu" aria-label="Cerrar menú">${menuIcon('close')}</button>
      </div>
      <div class="sidebar-body">
      ${profileCard()}
      <button class="search" data-action="search" aria-label="Buscar" title="Buscar">${menuIcon('search')}<span>Buscar</span><kbd>Ctrl K</kbd></button>
      <div class="section-label">ESPACIO DE TRABAJO</div>
      ${nav('home', 'Resumen')}${brandNavigation(brand)}${nav('calendar', 'Calendario')}${nav('timeline', 'Cronograma')}${nav('projects', 'Proyectos')}${nav('people', 'Equipo')}
      <div class="section-label page-label">PÁGINAS <button class="icon-btn" data-action="new-page" aria-label="Nueva página">${menuIcon('add')}</button></div>
      ${state.pages.map(p => nav('page/' + p.id, p.title)).join('')}
      <button class="nav new-page" data-action="new-page" aria-label="Nueva página" title="Nueva página">${menuIcon('add')}<span>Nueva página</span></button>
      <div class="section-label sheet-only">AJUSTES</div>
      <button class="nav sheet-only" type="button" data-action="appearance" aria-label="Apariencia" title="Apariencia">${menuIcon('appearance')}<span>Apariencia</span></button>
      ${installOffered() ? `<button class="nav sheet-only" type="button" data-action="install-app" aria-label="Instalar app" title="Instalar app">${menuIcon('down')}<span>Instalar app</span></button>` : ''}
      ${workspaceSession.user ? `<button class="nav" type="button" data-action="logout" aria-label="Cerrar sesión" title="Cerrar sesión">${menuIcon('signout')}<span>Cerrar sesión</span></button>` : ''}
      </div>
      <div class="sidebar-foot"><span class="workspace-mark" aria-hidden="true"><svg viewBox="195 619 142 305" focusable="false"><use href="#ideario-i-cap"/></svg></span><div><strong>Mi espacio</strong><small>${state.people.length} integrantes</small></div></div>
    </aside>
    ${mobileMenu ? '<button class="scrim" data-action="menu" aria-label="Cerrar menú"></button>' : ''}
    ${dockNav ? mobileNavigation() : ''}
    <main>
      <header class="top">
        <button class="top-menu" type="button" data-action="menu" aria-label="Menú completo: marcas, páginas y búsqueda" title="Menú completo" aria-controls="workspace-sidebar" aria-expanded="${mobileMenu}">${menuIcon('menu')}</button>
        <strong class="top-section" title="${esc(title)}"><span>${brand ? 'Marcas' : 'Mi espacio'}</span>${menuIcon('chevron')}${esc(title)}</strong>
        ${idearioLogo}
        ${topTabs()}
        <div class="top-actions">
          <button class="btn quick-find" type="button" data-action="search" aria-label="Buscar en Ideario" aria-keyshortcuts="Control+k Meta+k" title="Buscar en Ideario (Ctrl o ⌘ + K)">${menuIcon('search')}<span>Buscar</span><kbd>${isAppleBrowser() ? '⌘ K' : 'Ctrl K'}</kbd></button>
          ${workspaceSession?.user?.email && !window.IDEARIO_PREVIEW ? `<button class="btn inbox-button" type="button" data-action="inbox" aria-label="${inboxLabel()}" title="Avisos">
            ${menuIcon('bell')}<span class="top-action-label">Avisos</span>${inboxBadge()}
          </button>` : ''}
          ${clientActivityButton()}
          ${installOffered() ? `<button class="btn install-app-button legacy-action" type="button" data-action="install-app" aria-label="Instalar app en este dispositivo" title="Instalar app en este dispositivo">
            ${menuIcon('down')}<span class="top-action-label">Instalar app</span>
          </button>` : ''}
          <button class="btn appearance-button legacy-action" type="button" data-action="appearance" aria-label="Apariencia" title="Apariencia">
            ${menuIcon('appearance')}<span class="top-action-label">Apariencia</span>
          </button>
          ${workspaceSession?.user ? topAvatar() : ''}
          <button class="top-plus" type="button" data-action="new-task" aria-label="Nueva tarea" title="Nueva tarea">${menuIcon('plus')}</button>
          <button class="btn top-team" type="button" data-action="nav" data-id="people" aria-label="Ver equipo" title="Ver equipo">
            ${state.people.length ? `<span class="stack" aria-hidden="true">${state.people.slice(0,3).map(p => avatar(p,true)).join('')}</span>` : ''}
            ${menuIcon('people')}<span class="top-action-label">Equipo</span>
          </button>
        </div>
      </header>
      <div class="content ${route === 'calendar' ? 'calendar-content' : ''}" id="contenido" tabindex="-1">${route === 'calendar' ? renderCalendar() : route === 'timeline' ? renderTimeline() : brand ? renderBrandTasks(brand) : page ? renderPage(page) : route === 'projects' ? renderProjects() : route === 'people' ? renderPeople() : route === 'home' ? renderSummary(openBrands) : route === 'brands' || route.startsWith('brands/') ? renderBrands() : '<h1>Página no disponible</h1>'}</div>
    </main>
    <div id="task-options" class="brand-options" popover></div>
    <div id="brand-options" class="brand-options" popover></div>`
  refreshCelebration()
  if (route.startsWith('brands')) syncBrandColors()
  syncAssistantPosition()
  syncSidebar()
  if (sidebarScroll) app.querySelector('.sidebar-body').scrollTop = sidebarScroll
  const newTimelineBoard = app.querySelector('.timeline-board-scroll')
  if (oldTimelineBoard && newTimelineBoard && oldTimelineBoard.dataset.brand === newTimelineBoard.dataset.brand) {
    newTimelineBoard.scrollLeft = oldTimelineBoard.scrollLeft
  }
  renderAssistantShell(true)
  watchOffscreenMotion()
  flushDeferredRows()
  syncCovered()
}

// Los personajes animados que no se ven en pantalla se pausan: ahorra batería y el scroll va más suelto.
const offscreenMotion = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.toggleAttribute('data-offscreen',!entry.isIntersecting)
}) : null
function watchOffscreenMotion() {
  if (!offscreenMotion) return
  offscreenMotion.disconnect()
  document.querySelectorAll('.assistant-home-art,.assistant-figure,.holiday-flakes').forEach(element => offscreenMotion.observe(element))
}
document.addEventListener('visibilitychange',() => document.documentElement.toggleAttribute('data-hidden',document.hidden))

const metrics = [
  ['todo', 'Pendientes', 'clock'],
  ['doing', 'En progreso', 'progress'],
  ['review', 'En revisión', 'review'],
  ['done', 'Completadas', 'check'],
  ['late', 'Vencidas', 'alert']
]
const statusLabel = status => Object.hasOwn(baseStatusNames,status) ? baseStatusName(status) : 'Sin estado'
function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-')
}
const isActiveTask = task => !task.deleted && !task.deletedAt
const pendingForPerson = (task,id) => task.status !== 'done' && assigneeIds(task).includes(id)
const isOverdue = (task, today) => task.status !== 'done' && Boolean(task.due) && task.due < today

const brandKey = name => name?.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('es') || ''

const brandEntries = () => new Map(state.projects.filter(project => brandKey(project.brand))
  .map(project => [brandKey(project.brand),project.brand.trim()]))
const brandRoute = key => 'brands/' + encodeURIComponent(key)
const brandAddress = (key,month) => brandRoute(key) + '?mes=' + month
const savedBrandMonths = (data,key) => (data.brandMonths ?? []).filter(entry => entry.key === key).map(entry => entry.month)
// "Sin marca" solo aparece cuando tiene tareas o meses guardados (o si todavía no hay marcas).
const showUnbranded = entries => !entries.length || tasksForBrand(state,'').length > 0 || savedBrandMonths(state,'').length > 0
function rememberBrandMonth(data,key,month) {
  const months = data.brandMonths ??= []
  if (!months.some(entry => entry.key === key && entry.month === month)) months.push({ key,month })
}
function forgetBrandMonth(data,key,month) {
  data.brandMonths = (data.brandMonths ?? []).filter(entry => entry.key !== key || entry.month !== month)
}
function brandForKey(key) {
  const name = key ? brandEntries().get(key) : 'Sin marca'
  return name ? { key,name } : null
}
function currentBrand() {
  if (route === brandRoute('')) return { key:'', name:'Sin marca' }
  if (!route.startsWith('brands/')) return null
  for (const [key,name] of brandEntries()) {
    if (route === brandRoute(key)) return { key,name }
  }
  return null
}
const assigneeIds = task => task.people ?? (task.person ? [task.person] : [])
const assignees = task => assigneeIds(task).map(id => nameBy(state.people,id)).filter(Boolean)
const assigneeNames = task => assignees(task).map(person => person.name).join(', ') || 'Sin asignar'

const calendarTodayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone:'America/Bogota' })
const calendarToday = () => calendarTodayFormat.format(new Date())
let calendarDate = ''
let calendarQuickDraft = {}
let calendarFiltersOpen = false
let calendarView = !desktopView && matchMedia('(max-width: 700px)').matches ? 'day' : 'week'
const calendarHidden = new Set()
const calendarKinds = [
  ['delivery','Entregas'], ['publication','Publicaciones'], ['holiday','Festivos'], ['observance','Fechas importantes']
]
const calendarISO = date => date.toISOString().slice(0,10)
const calendarObject = day => new Date(day + 'T12:00:00Z')
function calendarShift(day, amount) {
  const date = calendarObject(day)
  date.setUTCDate(date.getUTCDate() + amount)
  return calendarISO(date)
}
const weekStart = day => calendarShift(day,-((calendarObject(day).getUTCDay() + 6) % 7))
const nextMonday = day => calendarShift(day,(8 - calendarObject(day).getUTCDay()) % 7)
// El día de Bogotá rige la decoración, independientemente de la zona del dispositivo.
function celebrationFor(day) {
  const month = day.slice(5,7)
  const date = day.slice(5)
  const theme = { '07':'colombia', '08':'cometas', '09':'amistad', '10':'octubre', '12':'navidad' }[month] || ''
  // Los detalles de un día se superponen a la temporada, sin interrumpirla.
  let detail = { '01-01':'chispas', '08-07':'colombia', '12-07':'velitas', '12-31':'chispas' }[date] || ''
  if (date === '07-20' || date === '10-31' ||
      (date >= '09-15' && date <= '09-21' && calendarObject(day).getUTCDay() === 6)) detail = 'chispas'
  return { theme,detail }
}

const flagColors = [appearancePalettes.nexo.colors[0],appearancePalettes['teamwork-blue'].colors[4],appearancePalettes.nexo.colors[3]]
const celebrationArt = {
  cometas:[['sky','purple'],['pink','red'],['green','cyan']].map(([a,b],i) =>
    `<g transform="translate(${38+i*52} ${i===1?0:6}) rotate(${i===1?14:-16} 0 14)">
      <path d="M0 26C-16 28 8 37-10 41" fill="none" stroke="currentColor"/>
      <path d="M-9 30L0 35V30L-9 35Z" fill="var(--palette-${b})"/>
      <path d="M0 0L-14 10L0 28L14 10Z" fill="var(--palette-${a})" stroke="currentColor" stroke-opacity=".48"/>
      <path d="M0 0V10H14ZM-14 10H0V28Z" fill="var(--palette-${b})"/>
    </g>`).join(''),
  octubre:`<circle cx="90" cy="24" r="21" fill="var(--frost)"/>
    ${[[-1,15],[0,26],[1,13]].map(([i,y]) => `<path transform="translate(${90+i*47} ${y}) scale(${i ? .72 : 1})" fill="var(--palette-purple)" stroke="currentColor" stroke-width=".65" d="M-28-10Q-10-11-4-1L-4-7L0-4L4-7L4-1Q10-11 28-10Q19-5 20 3Q12 0 10 7Q4 5 0 13Q-4 5-10 7Q-12 0-20 3Q-19-5-28-10Z"/>`).join('')}`,
  colombia:`<path d="M0 1Q90 29 180 1" stroke="currentColor" fill="none"/>
    ${Array.from({length:9},(_,i) => `<path transform="translate(${10+i*20} ${15-.00173*(80-i*20)**2}) rotate(${(4-i)*4})" stroke="currentColor" stroke-opacity=".5" fill="${flagColors[i%3]}" d="M-8 0H8L0 20Z"/>`).join('')}`,
  velitas:[-2,-1,0,1,2].map(i => `<g transform="translate(${90+i*25} ${Math.abs(i)*4})">
    <path fill="var(--palette-gold)" stroke="var(--palette-red)" stroke-width="1.5" d="M0 0Q12 15 0 16Q-9 14 0 0"/>
    <path fill="var(--frost)" d="M0 7Q5 14 0 15Q-4 14 0 7"/>
    <rect x="-7" y="18" width="14" height="${26-Math.abs(i)*4}" rx="3" fill="var(--palette-${i%2?'pink':'purple'})"/>
    <path d="M-3 21v12" stroke="var(--frost)" opacity=".6" stroke-width="2"/></g>`).join(''),
  amistad:[-2,-1,0,1,2].map(i => `<path transform="translate(${90+i*29} ${6+Math.abs(i)*4}) rotate(${i*9}) scale(${1.2-Math.abs(i)*.22})" fill="var(--palette-${i%2?'red':'pink'})" d="M0 5C-12-9-24 9 0 24C24 9 12-9 0 5"/>`).join(''),
  chispas:[-2,-1,0,1,2].map(i => `<path transform="translate(${90+i*30} ${i%2?30:17}) scale(${i%2 ? .6 : 1})" d="M0-15V-6M0 6V15M-15 0H-6M6 0H15M-11-11L-4-4M4 4L11 11M-11 11L-4 4M4-4L11-11" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`).join(''),
}

// La composición se mantiene estable al navegar o sincronizar el espacio.
function winterLandscape() {
  const forest = (count,base,range,color) => {
    const trees = Array.from({length:count},(_,i) => {
      const x = Math.round(i * 680 / count + (i * 13) % 9)
      const y = Math.round(base + Math.sin(x/43)*10 + i%8)
      const scale = (13 + ((i*37+11) % range))/100
      return `<use href="#holiday-pine" transform="translate(${x} ${y}) scale(${scale})"/>`
    })
    return `<g fill="${color}">${trees.join('')}</g>`
  }
  return `<div class="holiday-landscape" aria-hidden="true"><svg viewBox="0 0 680 172">
<defs><path id="holiday-pine" d="M0-100L-9-76L-4-78L-15-58L-8-61L-21-39L-13-42L-28-19L-19-21L-33 0H33L19-21L28-19L13-42L21-39L8-61L15-58L4-78L9-76Z"/>
<radialGradient id="holiday-sun"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="holiday-fade"><stop stop-color="#000"/><stop offset=".28" stop-color="#fff"/><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="holiday-horizon"><rect width="680" height="172" fill="url(#holiday-fade)"/></mask></defs>
<g mask="url(#holiday-horizon)"><circle cx="334" cy="74" r="124" fill="url(#holiday-sun)" opacity=".86"/><circle fill="#fffef2" cx="334" cy="74" r="41"/>
<path fill="#ec904a" opacity=".58" d="M0 130L112 58L143 83L199 41L246 75L267 65L333 111L418 60L458 84L495 45L680 124V172H0Z"/>
<path fill="#ffebbb" d="M164 71L199 41L246 75L208 56L213 65L192 52Z M393 75L418 60L449 79L420 69L425 76L412 68Z"/>
${forest(95,145,49,'#be663e')}
<path fill="#673946" d="M0 90Q123 95 288 144Q488 107 680 112V172H0Z"/>
${forest(52,159,74,'#673946')}
<path fill="#fff4db" d="M0 160Q180 123 315 144T680 115V172H0Z"/>
<g transform="translate(333 141)"><path d="M-33 0V-24L0-53 33-24V0Z" fill="#412634"/><path fill="#412634" d="M-24-26V-51H-16V-26Z"/><path d="M-39-19L0-56L40-19" fill="none" stroke="#fff5e4" stroke-width="6" stroke-linecap="round"/>
<path fill="#ffc454" d="M-6-36H6V-25H-6ZM-22-18H-12V-8H-22ZM12-18H22V-8H12ZM-5-17H5V0H-5Z"/>
<circle r="24" cy="-15" fill="url(#holiday-sun)" opacity=".25"/></g>
<path d="M0 170Q191 149 346 169Q496 113 680 160V172H0" fill="#c6b2bf"/>
${forest(13,182,103,'#2c2436')}
<path d="M0 165Q220 143 331 172Q598 128 680 165V172H0" fill="#2c2436"/></g>
  </svg></div>`
}

const snowflakes = `<svg class="holiday-flakes" aria-hidden="true" viewBox="0 0 1200 160" preserveAspectRatio="xMidYMid slice">
  ${[1,2,3].map(layer => {
    const dots = Array.from({length:40},(_,i) =>
      `<circle cx="${(i*137+layer*229)%1200}" cy="${(i*59+layer*37)%160}" r="${layer*.8}" opacity="${.25+i%5*.12}"/>`
    ).join('')
    return `<g>${dots}<g transform="translate(0 -160)">${dots}</g></g>`
  }).join('')}
</svg>`
const snowBank = `<svg class="holiday-snow" aria-hidden="true" viewBox="0 0 440 25" preserveAspectRatio="none"><path fill="#cce3f6" d="M1 17 Q8 7 31 8T70 6Q83 3 110 9T164 9Q185 5 202 9Q260 15 280 9Q319 1 354 8T385 9Q417 4 439 16Q416 14 400 17T338 15Q310 14 297 20T271 19Q255 16 240 17Q224 20 208 17T169 16Q133 15 116 20T94 19Q83 15 73 19T45 17Q26 14 1 17"/><path fill="#fff" d="M1 16Q8 7 31 8T70 6Q83 3 110 9T164 9Q185 5 202 9Q260 15 280 9Q319 1 354 8T385 9Q417 4 439 16Q412 9 388 14T335 11T298 15T244 14Q200 16 175 13T120 16Q91 12 70 14T1 16"/></svg>`
const winterStars = `<svg class="holiday-stars" aria-hidden="true" viewBox="0 0 360 160">
  ${[[43,28],[72,85],[29,98],[291,68],[322,32],[309,109]].map(([x,y],i) =>
    `<path transform="translate(${x} ${y}) scale(${i%2 ? .55 : .96})" style="animation-delay:-${i*.6}s" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z"/>`
  ).join('')}
</svg>`
function decorateArio() {
  // El gorro se ajusta a la cabeza clásica y acompaña sus gestos.
  if (appearance.robot !== 'classic') return
  const head = app.querySelector('#contenido[data-occasion=navidad] #ario-inicio .bot-tilt')
  if (!head || head.querySelector('.holiday-hat')) return
  const grad = (id,colors) => `<radialGradient id="${id}" cx="32%" cy="23%" r="82%">
    ${colors.map((color,i) => `<stop offset="${i/(colors.length-1)}" stop-color="${color}"/>`).join('')}
  </radialGradient>`
  head.insertAdjacentHTML('beforeend',`<g class="holiday-hat" aria-hidden="true" transform="rotate(-8 100 65)" stroke="#151217" stroke-width="2.7">
<defs>${grad('holiday-velvet',['#ff6860','#ec2337','#a00928','#5e0d21'])}${grad('holiday-fur',['#fff','#fff8ee','#daced1'])}</defs>
<path d="M48 62Q53 15 97 6Q153-6 171 46L151 53Q144 39 129 37L147 62Z" fill="url(#holiday-velvet)"/>
<path stroke="none" fill="#8c0b22" d="M126 26Q137 34 144 51L129 42Z"/>
<path d="M49 55Q70 43 105 45Q148 47 151 58Q155 70 141 71Q95 58 54 73Q40 78 39 65Q38 58 49 55Z" fill="url(#holiday-fur)"/>
<path d="M47 63Q69 50 106 52" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
<circle cx="166" cy="50" r="15" fill="url(#holiday-fur)"/></g>`)
}

function refreshCelebration() {
  const content = app.querySelector('#contenido')
  if (!content) return
  const { theme,detail } = appearance.festive ? celebrationFor(calendarToday()) : { theme:'',detail:'' }
  if ((content.dataset.occasion || '') === theme && (content.dataset.detail || '') === detail) return
  content.querySelectorAll('.holiday-snow,.holiday-art,.holiday-flakes,.holiday-landscape,.holiday-stars,.holiday-hat').forEach(el => el.remove())
  content.dataset.occasion = theme
  content.dataset.detail = detail
  if (!theme && !detail) return
  const banner = content.querySelector('.home-start,.intro h1,.cal-toolbar h1')
  const art = (key,kind) => `<svg class="holiday-art ${kind}" viewBox="0 0 180 48" aria-hidden="true">${celebrationArt[key]}</svg>`
  if (banner?.matches('.home-start')) {
    if (theme && theme !== 'navidad') banner.querySelector('.home-greeting').insertAdjacentHTML('afterend',art(theme,'month-art'))
    if (detail) banner.insertAdjacentHTML('beforeend',art(detail,'day-art'))
  } else if (banner && (detail || theme !== 'navidad')) {
    banner.insertAdjacentHTML('beforeend',art(detail || theme,'day-art'))
  }
  if (theme !== 'navidad') return
  if (banner?.matches('.home-start')) {
    banner.querySelector('.home-greeting').insertAdjacentHTML('afterend',winterLandscape() + snowflakes)
    offscreenMotion?.observe(content.querySelector('.holiday-flakes'))
    content.querySelector('.assistant-home-art')?.insertAdjacentHTML('beforeend',winterStars)
    decorateArio()
  }
  content.querySelectorAll('#agenda,#avance,#ario-inicio,.home-fx>.fx-card,.metric-tile,.calendar-board').forEach(card => {
    card.insertAdjacentHTML('beforeend',snowBank)
  })
}
document.addEventListener('visibilitychange',() => { if (!document.hidden) refreshCelebration() })

const calendarFormats = new Map()
const calendarFormat = (day, options) => {
  const key = JSON.stringify(options)
  if (!calendarFormats.has(key)) calendarFormats.set(key,new Intl.DateTimeFormat('es-CO', { ...options, timeZone:'UTC' }))
  return calendarFormats.get(key).format(calendarObject(day))
}

function easterSunday(year) {
  const lunarCycle = year % 19
  const century = Math.floor(year / 100)
  const yearOfCentury = year % 100
  const correction = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3)
  const moon = (19 * lunarCycle + century - Math.floor(century / 4) - correction + 15) % 30
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor(yearOfCentury / 4) - moon - yearOfCentury % 4) % 7
  const adjustment = Math.floor((lunarCycle + 11 * moon + 22 * weekday) / 451)
  const date = moon + weekday - 7 * adjustment + 114
  return [year,Math.floor(date / 31),date % 31 + 1].map((n,i) => String(n).padStart(i ? 2 : 4,'0')).join('-')
}

function colombianDates(year) {
  const date = value => String(year).padStart(4,'0') + '-' + value
  const easter = easterSunday(year)
  const fixed = [
    ['01-01','Año Nuevo'], ['05-01','Día del Trabajo'], ['07-20','Independencia de Colombia'],
    ['08-07','Batalla de Boyacá'], ['12-08','Inmaculada Concepción'], ['12-25','Navidad']
  ].map(([day,title]) => [date(day),title])
  const moved = [
    ['01-06','Día de Reyes'], ['03-19','San José'], ['06-29','San Pedro y San Pablo'],
    ['08-15','Asunción de la Virgen'], ['10-12','Día de la Diversidad Étnica y Cultural'],
    ['11-01','Todos los Santos'], ['11-11','Independencia de Cartagena']
  ].map(([day,title]) => [nextMonday(date(day)),title])
  const religious = [
    [-3,'Jueves Santo'], [-2,'Viernes Santo'], [43,'Ascensión del Señor'],
    [64,'Corpus Christi'], [71,'Sagrado Corazón de Jesús']
  ].map(([offset,title]) => [calendarShift(easter,offset),title])
  const nthWeekday = (month, weekday, nth) => {
    const start = date(month + '-01')
    return calendarShift(start,(weekday - calendarObject(start).getUTCDay() + 7) % 7 + (nth-1)*7)
  }
  const observances = [
    [date('03-08'),'Día Internacional de la Mujer'],
    [calendarShift(nthWeekday('05',6,1),-7),'Día de la Niñez'],
    [nthWeekday('05',0,2),'Día de la Madre'],
    [date('06-05'),'Día Mundial del Medio Ambiente'],
    [nthWeekday('09',6,3),'Día de Amor y Amistad'],
    [date('12-07'),'Día de las Velitas']
  ]
  return [...fixed,...moved,...religious].map(([day,title]) => ({ day,title,kind:'holiday' }))
    .concat(observances.map(([day,title]) => ({ day,title,kind:'observance' })))
}

function monthDays(anchor) {
  const month = anchor.slice(0,7)
  const first = weekStart(month + '-01')
  const last = calendarShift(offsetMonth(month,1) + '-01',-1)
  const days = []
  for (let day = first; day <= calendarShift(weekStart(last),6); day = calendarShift(day,1)) days.push(day)
  return days
}

const calendarOrder = ['holiday','observance','late','delivery','publication']
const calendarTone = event => event.late ? 'late' : event.kind

function calendarCard(event, compact = false, showPeople = !compact) {
  const { task, kind, title, late } = event
  const label = { delivery:late ? 'Entrega vencida' : 'Entrega', publication:'Publicación', holiday:'Festivo nacional', observance:'Fecha importante' }[kind]
  const project = !compact && task && nameBy(state.projects,task.project)
  const meta = project?.brand || project?.name
  const people = showPeople && task ? assignees(task) : []
  const shortLabel = { late:'Vencida',holiday:'Festivo',observance:'Especial' }[calendarTone(event)]
  const icon = { delivery:'clock',late:'alert',publication:'send',holiday:'calendar',observance:'flag' }[calendarTone(event)]
  const content = `<span class="cal-event-type" title="${label}">${menuIcon(icon)}<span>${label}</span>${shortLabel ? `<span class="cal-short" aria-hidden="true">${shortLabel}</span>` : ''}</span><strong>${esc(title)}</strong>
    ${!compact && meta ? `<small>${esc(meta)}</small>` : ''}
    ${people.length ? `<span class="cal-avatars" aria-label="${esc(people.map(person => person.name).join(', '))}">${people.slice(0,3).map(person => avatar(person,true)).join('')}${people.length > 3 ? `<small>+${people.length-3}</small>` : ''}</span>` : ''}`
  return task
    ? `<button title="${esc(title)}" data-cal-tone="${calendarTone(event)}" class="cal-event${taskStateClasses(task)} cal-${kind} ${late ? 'cal-late' : ''}" data-action="edit-task" data-id="${esc(task.id)}">${content}</button>`
    : `<div data-cal-tone="${calendarTone(event)}" class="cal-event cal-${kind}">${content}</div>`
}

function calendarDayEvents(day,items,compact) {
  if (!items.length) return calendarView === 'day' ? '<p class="cal-day-empty">No hay entregas ni fechas este día. Usa <strong>+</strong> para añadir una.</p>' : ''
  if (!compact) return items.map(item => calendarCard(item)).join('')
  const first = calendarCard(items[0],true,true)
  if (items.length === 1) return first
  const extra = items.length - 1
  const label = extra === 1 ? { delivery:'entrega',publication:'publicación',holiday:'festivo',observance:'fecha' }[items[1].kind] : 'eventos'
  return first + `<button type="button" data-action="cal-day" data-id="${day}" class="cal-more" title="+${extra} ${label}" data-cal-tone="${calendarTone(items[1])}" aria-label="Ver los ${items.length} eventos del ${dateLabel(day)}">+${extra} <span>${label}</span></button>`
}

function renderCalendar() {
  const today = calendarToday()
  calendarRenderedDay = today
  const anchor = calendarDate || today
  const month = anchor.slice(0,7)
  const miniDays = monthDays(anchor)
  const monday = weekStart(anchor)
  const days = calendarView === 'month' ? miniDays : calendarView === 'day' ? [anchor]
    : Array.from({ length:7 }, (_,i) => calendarShift(monday,i))
  const undated = state.tasks.filter(task => task.status !== 'done' && !task.due)
  const events = []
  for (const task of state.tasks) {
    if (task.due && task.status !== 'done') events.push({ day:task.due, kind:'delivery', title:task.title, task, late:isOverdue(task,today) })
    if (task.publishOn) events.push({ day:task.publishOn, kind:'publication', title:task.title, task })
  }
  const years = new Set(days.concat(miniDays).map(day => Number(day.slice(0,4))))
  for (const year of years) events.push(...colombianDates(year))
  const visible = events.filter(event => !calendarHidden.has(event.kind))
  const eventsByDay = new Map()
  for (const event of visible) {
    if (!eventsByDay.has(event.day)) eventsByDay.set(event.day,[])
    eventsByDay.get(event.day).push(event)
  }
  // El color del día depende solo de las categorías visibles, nunca del orden de las tareas.
  const tonesByDay = new Map()
  for (const [day,items] of eventsByDay) {
    if (day < miniDays[0] || day > miniDays.at(-1)) continue
    items.sort((a,b) => calendarOrder.indexOf(calendarTone(a)) - calendarOrder.indexOf(calendarTone(b)))
    tonesByDay.set(day,[...new Set(items.map(calendarTone))])
  }
  const nextDelivery = visible.filter(event => event.kind === 'delivery' && event.day >= today)
    .sort((a,b) => a.day.localeCompare(b.day))[0]
  const dayLabel = day => calendarFormat(day,{ day:'numeric', month:'long', weekday:'long', year:'numeric' })
  const weekLabel = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
  return `<div class="calendar-shell">
    <section class="calendar-board" aria-label="Agenda">
      <div class="cal-toolbar"><div><h1>${monthLabel(month)}</h1>
        <p>${calendarView === 'week' ? `${dateLabel(days[0])} – ${dateLabel(days.at(-1))}` : calendarView === 'day' ? dayLabel(anchor) : 'Calendario mensual'}</p></div>
        <div class="cal-tools"><div class="toggle" aria-label="Vista de calendario">
          ${[['month','Mes'],['week','Semana'],['day','Día']].map(([key,label]) => `<button class="${calendarView === key ? 'selected' : ''}" data-action="cal-view" data-id="${key}" aria-pressed="${calendarView === key}">${label}</button>`).join('')}
        </div><div class="cal-nav">
          <button class="icon-btn" data-action="cal-step" data-id="-1" aria-label="Período anterior">${menuIcon('left')}</button>
          <button class="btn" data-action="cal-select" data-id="${today}">Hoy</button>
          <button class="icon-btn" data-action="cal-step" data-id="1" aria-label="Período siguiente">${menuIcon('right')}</button>
        </div><button class="btn primary cal-board-add" data-action="cal-new" data-id="${anchor}">${menuIcon('plus')} Nueva tarea</button></div>
      </div>
      <div class="cal-scroll" tabindex="0" role="region" aria-label="Fechas y eventos del calendario">
        <div class="cal-grid cal-view-${calendarView}">
          ${calendarView === 'month' ? weekLabel.map(day => `<div class="cal-month-label">${day}</div>`).join('') : ''}
          ${days.map(day => {
            const items = eventsByDay.get(day) || []
            const tones = tonesByDay.get(day) || []
            const compact = calendarView === 'month'
            const label = dayLabel(day)
            const count = items.length ? `, ${items.length} ${items.length === 1 ? 'evento' : 'eventos'}` : ''
            return `<section class="cal-day ${day === today ? 'cal-current' : ''} ${compact && day.slice(0,7) !== month ? 'cal-outside' : ''} ${tones.length > 1 ? 'cal-mixed' : ''}" ${tones.length ? `data-cal-tone="${tones[0]}"` : ''} aria-label="${label}">
              <div class="cal-day-head">
                <button data-action="cal-day" data-id="${day}" aria-label="Abrir ${label}${count}" ${day === today ? 'aria-current="date"' : ''}>
                  ${compact ? '' : `<small>${calendarFormat(day,{ weekday:'short' })}</small>`}<strong>${Number(day.slice(8))}</strong>
                </button>
                <button class="icon-btn" data-action="cal-new" data-id="${day}" aria-label="Añadir tarea para ${label}">${menuIcon('add')}</button>
              </div>
              ${compact && items.length ? `<span class="cal-day-marks" aria-hidden="true">${tones.map(tone => `<i data-cal-tone="${tone}"></i>`).join('')}${items.length > 1 ? `<b>${items.length}</b>` : ''}</span>` : ''}
              <div class="cal-day-events">${calendarDayEvents(day,items,compact)}</div>
            </section>`
          }).join('')}
        </div>
      </div>
    </section>
    <aside class="calendar-aside" aria-label="Fecha y tareas">
      <div class="cal-side-main">
        <div class="cal-mini" aria-label="Calendario mensual">
          <div class="cal-mini-head"><strong>${monthLabel(month)}</strong>
            <span><button class="icon-btn" data-action="cal-mini-step" data-id="-1" aria-label="Mes anterior">${menuIcon('left')}</button><button class="icon-btn" data-action="cal-mini-step" data-id="1" aria-label="Mes siguiente">${menuIcon('right')}</button></span>
          </div>
          <div class="cal-mini-grid">${weekLabel.map(day => `<span>${day}</span>`).join('')}
            ${miniDays.map(day => `<button ${tonesByDay.has(day) ? `data-cal-tone="${tonesByDay.get(day)[0]}"` : ''} class="${day === anchor ? 'cal-picked' : ''} ${day === today ? 'cal-today' : ''} ${day.slice(0,7) !== month ? 'cal-outside' : ''}" data-action="cal-select" data-id="${day}" aria-label="${dayLabel(day)}" aria-pressed="${day === anchor}" ${day === today ? 'aria-current="date"' : ''}>${Number(day.slice(8))}${eventsByDay.has(day) ? '<i aria-hidden="true"></i>' : ''}</button>`).join('')}
          </div>
          <p class="cal-mini-key"><span><i data-key="holiday"></i>Festivo</span><span><i data-key="observance"></i>Fecha especial</span></p>
        </div>
      </div>
      <div class="cal-side-details">
        <details class="cal-filters" ${calendarFiltersOpen ? 'open' : ''}>
          <summary>${menuIcon('appearance')} Mostrar en el calendario</summary>
          <fieldset class="cal-legend" aria-label="Tipos de eventos">
            ${calendarKinds.map(([kind,label]) => `<label><input type="checkbox" data-cal-kind="${kind}" ${calendarHidden.has(kind) ? '' : 'checked'}><span class="cal-dot cal-${kind}"></span>${label}</label>`).join('')}
          </fieldset>
        </details>
        ${nextDelivery ? `<section class="cal-next"><h2 class="cal-next-title">Próxima entrega</h2><p>${calendarFormat(nextDelivery.day,{ day:'numeric',month:'long' })}</p>${calendarCard(nextDelivery,true)}</section>` : ''}
        <details class="cal-undated" ${calendarUndatedOpen ? 'open' : ''}><summary>Pendientes sin fecha de entrega <strong>${undated.length}</strong></summary>
          ${undated.length ? undated.map(task => calendarCard({ task,title:task.title,kind:'delivery' },true)).join('') : '<p>Todas las tareas pendientes tienen fecha de entrega.</p>'}
        </details>
      </div>
    </aside>
  </div>`
}

function stepCalendar(offset, unit = calendarView) {
  const anchor = calendarDate || calendarToday()
  calendarDate = unit === 'month' ? shiftDate(anchor,offset) : calendarShift(anchor,offset * (unit === 'week' ? 7 : 1))
  renderWithMotion('.cal-grid',Math.sign(offset) * 12)
}

app.addEventListener('submit',async event => {
  const form = event.target.closest('[data-cal-quick]')
  if (!form) return
  event.preventDefault()
  const { title,due,project } = Object.fromEntries(new FormData(form))
  const name = title.trim()
  if (!name) {
    form.elements.title.focus()
    notify('Escribe un nombre para la tarea.')
    return
  }
  const submit = form.querySelector('[type="submit"]')
  submit.disabled = true
  const task = { id:id(),title:name,due,project,status:'todo',priority:'Media',people:[],person:'',description:'' }
  const saved = await change(data => {
    if (project && !nameBy(data.projects,project)) throw Error('El proyecto ya no está disponible.')
    data.tasks.push(task)
  })
  submit.disabled = false
  if (!saved) return
  calendarQuickDraft = {}
  if (route === 'calendar') {
    calendarDate = due
    renderWithMotion('.cal-grid')
    app.querySelector('[data-cal-quick] input[name="title"]')?.focus({ preventScroll:true })
  }
  notify('Tarea creada.')
})

const weekFields = { brand:'Marca',pending:'Pendientes',due:'Próxima entrega',team:'Equipo',health:'Estado',progress:'Avance' }
const weekSort = { field:'brand',direction:1 }
function weekHead() {
  return Object.entries(weekFields).map(([key,label]) => {
    const active = key === weekSort.field
    const icon = active ? (weekSort.direction === 1 ? 'up' : 'down') : 'sort'
    return `<button type="button" data-sort-week="${key}" aria-pressed="${active}" aria-label="Ordenar por ${label}${active ? (weekSort.direction === 1 ? ', ascendente' : ', descendente') : ''}">${label}${menuIcon(icon)}</button>`
  }).join('')
}

function weeklyGroup(key,group,today) {
  const tasks = group.tasks.sort((a,b) => a.due.localeCompare(b.due))
  const counts = Object.fromEntries(metrics.map(([id]) => [id,0]))
  const ids = new Set()
  let due = ''
  for (const task of tasks) {
    if (Object.hasOwn(counts,task.status)) counts[task.status]++
    if (isOverdue(task,today)) counts.late++
    if (!due && task.status !== 'done') due = task.due
    for (const id of assigneeIds(task)) ids.add(id)
  }
  const people = state.people.filter(person => ids.has(person.id))
  const pending = tasks.length - counts.done
  const progress = tasks.length ? Math.round(100 * counts.done / tasks.length) : -1
  const [tone,health] = counts.late ? ['late','Con retraso']
    : !tasks.length ? ['neutral','Sin entregas'] : !pending ? ['done','Completada']
    : counts.review ? ['review','En revisión'] : ['doing','Al día']
  return { key,brand:group.name,tasks,counts,people,team:people.length,pending,progress,due,tone,health }
}

function weekRow(row,today,open) {
  const { key,brand,tasks,counts,people,pending,progress,due,tone,health } = row
  const photo = workspaceImage(state.brandProfiles?.find(item => item.key === key)?.photo)
  const names = people.map(p => p.name).join(', ')
  return `<details class="brand-week${tone === 'done' ? ' is-completed' : ''}" data-brand-key="${esc(key)}" ${open ? 'open' : ''}>
    <summary class="week-grid">
      <span class="week-brand">${menuIcon('chevron')}<span class="week-logo" aria-hidden="true">${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" decoding="async">` : esc(initials(brand))}</span><strong>${esc(brand)}</strong></span>
      <span class="week-pending" data-unit="${pending === 1 ? 'pendiente' : 'pendientes'}">${pending} <small>de ${tasks.length}</small><span class="sr-only"> pendientes</span></span>
      <span class="week-date ${counts.late ? 'late' : ''}">${due ? menuIcon('calendar') + (due === today ? 'Hoy' : esc(dateLabel(due))) : '—'}</span>
      <span class="week-team" title="${esc(names)}">${people.length ? `<span class="sr-only">${esc(names)}</span><span class="stack" aria-hidden="true">${people.slice(0,3).map(person => avatar(person,true)).join('')}${people.length > 3 ? `<small>+${people.length-3}</small>` : ''}</span>` : '—'}</span>
      <span class="week-health ${tone}">${menuIcon(tone === 'done' ? 'check' : tone === 'late' ? 'alert' : tone === 'review' ? 'review' : 'clock')}${health}</span>
      <span class="week-progress">${progress < 0 ? '—' : `${progressDial(progress)}${progress}%`}</span>
    </summary>
    ${tasks.length ? `<div class="brand-week-counts">${metrics.map(([id,label]) => `<span${counts[id] ? '' : ' class="is-zero"'}><strong>${label}</strong> ${counts[id]}</span>`).join('')}</div>${renderList(tasks,today,!open)}` : '<p class="brand-week-empty">Sin entregas para este período.</p>'}
  </details>`
}

function taskPeople(task) {
  const people = assignees(task)
  if (!people.length) return 'Sin asignar'
  const names = esc(people.map(person => person.name).join(', '))
  const label = people.length > 1 ? esc(people[0].name.split(' ')[0]) + ' +' + (people.length - 1) : names
  return `<span class="brand-task-people" title="${names}"><span class="stack" aria-hidden="true">${people.slice(0,3).map(person => avatar(person,true)).join('')}</span><span>${label}</span></span>`
}


function homeTasks(today, { includePastReviews = false } = {}) {
  const start = weekStart(today)
  return state.tasks.filter(task => {
    const day = task.due || task.publishOn
    return isActiveTask(task) && (!day || day >= start || (includePastReviews && task.status === 'review'))
  })
}

function renderWeeklyBrands(today, openBrands, tasks = homeTasks(today)) {
  const start = weekStart(today)
  const end = calendarShift(start,6)
  const groups = new Map()
  const brandsByProject = new Map()
  for (const project of state.projects) {
    const key = brandKey(project.brand)
    if (!groups.has(key)) groups.set(key, { name: project.brand?.trim() || 'Sin marca', tasks: [] })
    brandsByProject.set(project.id,key)
  }
  for (const task of tasks) {
    if (!task.due || task.due > end) continue
    const key = brandsByProject.get(task.project) || ''
    if (!groups.has(key)) groups.set(key, { name: 'Sin marca', tasks: [] })
    groups.get(key).tasks.push(task)
  }
  const rows = [...groups].map(([key,group]) => weeklyGroup(key,group,today))
  const { field,direction } = weekSort
  rows.sort((a,b) => {
    if (field === 'due' && Boolean(a.due) !== Boolean(b.due)) return a.due ? -1 : 1
    const delta = typeof a[field] === 'number' ? a[field]-b[field] : a[field].localeCompare(b[field],'es')
    return direction * delta || a.brand.localeCompare(b.brand,'es')
  })
  return `<section class="dashboard-panel weekly-brands" aria-labelledby="weekly-title">
    <div class="dashboard-task-head"><div><h2 id="weekly-title">Pendientes semanales</h2>
      <p>${dateLabel(start)} – ${dateLabel(end)}</p></div>
      <button class="btn" data-action="nav" data-id="brands" aria-label="Ver marcas">Ver marcas ${menuIcon('chevron')}</button>
    </div>
    ${rows.length ? `<div class="week-ledger">
      <div class="week-grid week-head">${weekHead()}</div>
      ${rows.map(row => weekRow(row,today,openBrands.has(row.key))).join('')}
    </div>` : '<p>Añade un proyecto y asígnale una marca para empezar.</p>'}
  </section>`
}

app.addEventListener('click',event => {
  const button = event.target.closest('[data-sort-week]')
  if (!button) return
  if (hasInlineDraft()) return notify('Guarda o cancela la edición antes de ordenar.')
  if (inlineEdit) closeInlineEdit(false)
  const field = button.dataset.sortWeek
  weekSort.direction = weekSort.field === field ? -weekSort.direction : 1
  weekSort.field = field
  const section = button.closest('.weekly-brands')
  const expanded = new Set([...section.querySelectorAll('.brand-week[open]')].map(el => el.dataset.brandKey))
  section.outerHTML = renderWeeklyBrands(localDay(),expanded)
  flushDeferredRows(app.querySelector('.weekly-brands'))
  app.querySelector(`[data-sort-week="${field}"]`).focus({ preventScroll:true })
})


// ===== Inicio nuevo: gráfica del mes, calendario pequeño, dona y marcas =====
const homeTones = ['purple','sky','pink','green','gold','cyan','orchid','red']
function homeBrandGroups() {
  const groups = new Map()
  const byProject = new Map()
  for (const project of state.projects) {
    const key = brandKey(project.brand)
    if (!key) continue
    if (!groups.has(key)) groups.set(key,{ key,name:project.brand.trim(),tasks:[] })
    byProject.set(project.id,key)
  }
  for (const task of state.tasks) if (isActiveTask(task)) groups.get(byProject.get(task.project))?.tasks.push(task)
  return [...groups.values()].sort((a,b) => b.tasks.length - a.tasks.length || a.name.localeCompare(b.name,'es'))
}

function renderHomeChart(today) {
  const month = today.slice(0,7)
  const days = new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate()
  const brands = homeBrandGroups().slice(0,6)
  const inMonth = state.tasks.filter(task => task.due?.startsWith(month))
  const lines = brands.map(brand => {
    let total = 0
    return { ...brand,points:Array.from({ length:days },(_,i) => {
      const day = month + '-' + String(i + 1).padStart(2,'0')
      total += brand.tasks.filter(task => task.due === day).length
      return total
    }) }
  })
  const max = Math.max(1,...lines.map(line => line.points.at(-1)))
  const W = 600, H = 170
  const x = i => Math.round(i / (days - 1) * W)
  const y = v => Math.round(H - 8 - v / max * (H - 24))
  const todayX = x(Number(today.slice(8,10)) - 1)
  return `<section class="dashboard-panel home-chart" aria-label="Entregas del mes">
    <div class="home-chart-head">
      <div><strong class="home-chart-total">${inMonth.length}</strong><span>${inMonth.length === 1 ? 'entrega' : 'entregas'} en ${esc(monthLabel(month))}</span></div>
      <ul class="home-chart-legend">${lines.map((line,i) => `<li><span style="--tone:var(--plot-${homeTones[i]})"></span>${esc(line.name)}</li>`).join('')}</ul>
    </div>
    <svg class="home-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      ${[0.25,0.5,0.75].map(f => `<line class="grid" x1="0" x2="${W}" y1="${Math.round(H * f)}" y2="${Math.round(H * f)}"/>`).join('')}
      <line class="today" x1="${todayX}" x2="${todayX}" y1="0" y2="${H}"/>
      ${lines.map((line,i) => `<polyline style="--tone:var(--plot-${homeTones[i]})" points="${line.points.map((v,d) => x(d) + ',' + y(v)).join(' ')}"/>`).join('')}
    </svg>
    ${lines.length ? '' : '<p class="dashboard-empty">Asigna marcas a los proyectos para ver la gráfica.</p>'}
  </section>`
}

function renderHomeCalendar(today) {
  const [year,month] = [Number(today.slice(0,4)),Number(today.slice(5,7))]
  const first = new Date(year,month - 1,1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(year,month,0).getDate()
  const busy = new Set(state.tasks.filter(task => task.status !== 'done' && task.due?.startsWith(today.slice(0,7))).map(task => Number(task.due.slice(8,10))))
  const title = new Intl.DateTimeFormat('es',{ month:'long',year:'numeric' }).format(first)
  return `<section class="dashboard-panel home-calendar" aria-label="Calendario de ${esc(title)}">
    <div class="home-card-head"><h2>${esc(title.charAt(0).toUpperCase() + title.slice(1))}</h2><button class="home-add" type="button" data-action="nav" data-id="calendar" aria-label="Abrir calendario" title="Abrir calendario">${menuIcon('calendar')}</button></div>
    <div class="home-cal-grid">
      ${['L','M','X','J','V','S','D'].map(day => `<span class="home-cal-dow">${day}</span>`).join('')}
      ${'<span></span>'.repeat(lead)}
      ${Array.from({ length:days },(_,i) => i + 1).map(day => `<button type="button" data-action="nav" data-id="calendar" class="home-cal-day${day === Number(today.slice(8,10)) ? ' is-today' : ''}${busy.has(day) ? ' is-busy' : ''}" aria-label="${day}${busy.has(day) ? ', con entregas' : ''}">${day}</button>`).join('')}
    </div>
  </section>`
}

function homeDonut(parts,percent) {
  const total = parts.reduce((sum,[,n]) => sum + n,0) || 1
  let offset = 0
  return `<div class="home-donut-ring"><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <circle cx="50" cy="50" r="38" class="track"/>
    ${parts.map(([key,n]) => {
      const length = n / total * 100
      const piece = `<circle cx="50" cy="50" r="38" pathLength="100" class="seg ${key}" stroke-dasharray="${Math.max(0,length - 1.5)} 100" stroke-dashoffset="${-offset}"/>`
      offset += length
      return n ? piece : ''
    }).join('')}
  </svg><span><strong>${percent}%</strong><small>completado</small></span></div>`
}

function renderHomeBrands(today) {
  const brands = homeBrandGroups().slice(0,4)
  if (!brands.length) return ''
  return `<section class="home-brands" aria-label="Marcas">${brands.map((brand,i) => {
    const done = brand.tasks.filter(task => task.status === 'done').length
    const late = brand.tasks.filter(task => isOverdue(task,today)).length
    const percent = brand.tasks.length ? Math.round(done / brand.tasks.length * 100) : 0
    const photo = workspaceImage(state.brandProfiles?.find(entry => entry.key === brand.key)?.photo)
    return `<button type="button" class="home-brand" data-action="open-brand" data-id="${esc(brandRoute(brand.key))}" style="--tone:var(--plot-${homeTones[i]})">
      <span class="home-brand-logo">${photo ? `<img decoding="async" src="${esc(photo)}" alt="">` : esc(initials(brand.name))}</span>
      <small>Marca</small><strong>${esc(brand.name)}</strong>
      <span class="home-brand-count">${brand.tasks.length} ${brand.tasks.length === 1 ? 'tarea' : 'tareas'}</span>
      <span class="home-brand-percent">${percent}%</span><small>${late ? late + ' vencida' + (late === 1 ? '' : 's') : 'avance'}</small>
    </button>`
  }).join('')}</section>`
}

const agenda = { filter:'all',person:'',page:0 }
const agendaLabels = { all:'Todas',today:'Hoy',late:'Vencidas',next:'Próximas',undated:'Sin fecha' }

function renderAgenda(tasks,today) {
  const perPage = mobileLayout.matches ? 3 : 5
  if (agenda.person && agenda.person !== 'unassigned' && !nameBy(state.people,agenda.person)) agenda.person = ''
  const groups = { today:[],late:[],next:[],undated:[] }
  for (const task of tasks) {
    if (task.status === 'done') continue
    const people = assigneeIds(task)
    if (agenda.person === 'unassigned' ? people.length : agenda.person && !people.includes(agenda.person)) continue
    const group = !task.due ? 'undated' : task.due === today ? 'today' : task.due < today ? 'late' : 'next'
    groups[group].push(task)
  }
  groups.late.sort((a,b) => a.due.localeCompare(b.due))
  groups.next.sort((a,b) => a.due.localeCompare(b.due))
  groups.all = [...groups.today,...groups.late,...groups.next,...groups.undated]
  const items = groups[agenda.filter]
  const last = Math.max(0,Math.ceil(items.length / perPage)-1)
  agenda.page = Math.max(0,Math.min(agenda.page,last))
  const start = agenda.page * perPage
  const visible = items.slice(start,start + perPage)
  const me = myPerson()
  const people = [['','Todo el equipo'],...(me ? [[me.id,'Mis tareas']] : []),
    ...state.people.filter(person => person !== me).map(person => [person.id,person.name]),['unassigned','Sin asignar']]
  const status = quickStatusRenderer()
  const tomorrow = calendarShift(today,1)
  return `<div class="agenda-head">
    <div><h2 id="agenda-title">Agenda <span class="agenda-total">${groups[agenda.filter].length}</span></h2><small>Desde esta semana</small></div>
    <label>${menuIcon('people')}<select aria-label="Filtrar tareas por responsable" data-agenda-person>${options(people,agenda.person)}</select></label>
  </div>
  <div class="agenda-filters" role="group" aria-label="Filtrar por fecha de entrega">
    ${Object.entries(agendaLabels).map(([key,label]) => `<button type="button" data-agenda-filter="${key}" aria-pressed="${key === agenda.filter}">${label}<strong>${groups[key].length}</strong></button>`).join('')}
  </div>
  <div class="agenda-list">
    ${visible.map(task => {
      const project = nameBy(state.projects,task.project)
      const late = isOverdue(task,today)
      const day = task.due === today ? 'Hoy' : task.due === tomorrow ? 'Mañana' : dateLabel(task.due)
      const brand = project?.brand || project?.name || 'Sin marca'
      const key = brandKey(project?.brand)
      const logo = workspaceImage(state.brandProfiles?.find(item => item.key === key)?.photo)
      const label = [brand,assigneeNames(task)].join(' · ')
      return `<div class="agenda-row${taskStateClasses(task)}">
        <button type="button" data-action="find-task" data-id="${esc(task.id)}" title="Abrir tarea en ${esc(brand)}">
          <span class="agenda-logo" style="${brandTone(key || brand)}">${brandLogo(brand,logo)}</span>
          <span class="agenda-title"><strong>${esc(task.title || 'Sin nombre')}</strong>
          <small title="${esc(label)}"><b>${esc(brand)}</b> · ${esc(assigneeNames(task))}</small></span>
          <span class="agenda-due${late ? ' late' : task.due === today ? ' today' : ''}">${menuIcon(late ? 'alert' : 'calendar')}<span class="sr-only">${late ? 'Vencida' : 'Entrega'}</span>${esc(day)}</span>
          ${menuIcon('chevron')}
        </button>
        ${status(task)}
      </div>`
    }).join('') || `<div class="agenda-empty">${menuIcon('check')}<strong>${agenda.filter === 'today' ? 'No hay entregas pendientes hoy.' : agenda.filter === 'late' ? 'No hay tareas vencidas.' : 'No hay tareas con estos filtros.'}</strong>
      ${agenda.filter !== 'all' || agenda.person ? '<button type="button" class="btn" data-agenda-reset>Ver todas las tareas abiertas</button>' : '<button type="button" class="btn" data-action="new-task">Crear una tarea</button>'}</div>`}
  </div>
  <footer>
    <button type="button" data-action="nav" data-id="calendar">${menuIcon('calendar')}Calendario</button>
    <span role="status">${items.length ? `${start+1}–${start+visible.length} de ${items.length}` : '0 tareas'}</span>
    ${last ? `<button type="button" aria-label="Tareas anteriores" data-agenda-page="-1" ${!start ? 'disabled' : ''}>${menuIcon('chevron')}</button>
      <button type="button" aria-label="Tareas siguientes" data-agenda-page="1" ${agenda.page === last ? 'disabled' : ''}>${menuIcon('chevron')}</button>` : ''}
  </footer>`
}

function updateAgenda(control) {
  const panel = control.closest('.agenda')
  const { agendaFilter,agendaPage } = control.dataset
  if (agendaFilter) agenda.filter = agendaFilter
  if (control.hasAttribute('data-agenda-person')) agenda.person = control.value
  if (control.hasAttribute('data-agenda-reset')) Object.assign(agenda,{ filter:'all',person:'' })
  agenda.page = agendaPage ? agenda.page + Number(agendaPage) : 0
  const today = localDay()
  const snow = panel.querySelector('.holiday-snow')
  panel.innerHTML = renderAgenda(homeTasks(today),today)
  if (snow) panel.append(snow)
  const selector = agendaPage ? `[data-agenda-page="${agendaPage}"]:enabled` :
    agendaFilter ? `[data-agenda-filter="${agendaFilter}"]` : '[data-agenda-person]'
  const focus = panel.querySelector(selector) || panel.querySelector('[data-agenda-page]:enabled')
  focus?.focus({ preventScroll:true })
  animateEntrance(panel.querySelector('.agenda-list'),{ y:4,opacity:.75,duration:160 })
}
app.addEventListener('click',event => {
  const button = event.target.closest('[data-agenda-filter],[data-agenda-page],[data-agenda-reset]')
  if (button) updateAgenda(button)
})
app.addEventListener('change',event => {
  if (event.target.matches('[data-agenda-person]')) updateAgenda(event.target)
})

function renderSummary(openBrands) {
  const now = new Date()
  const today = localDay(now)
  renderedDay = today
  const weeklyTasks = homeTasks(today)
  const tasks = homeTasks(today, { includePastReviews:true })
  const scope = tasks.length > weeklyTasks.length ? 'Desde esta semana y revisiones anteriores' : 'Desde esta semana'
  const matching = Object.fromEntries(metrics.map(([key]) => [
    key, tasks.filter(task => key === 'late' ? isOverdue(task,today) : task.status === key)
  ]))
  const total = tasks.length
  const percent = total ? Math.round(matching.done.length / total * 100) : 0
  const nextPublication = tasks.filter(task => task.publishOn && task.publishOn >= today)
    .sort((a,b) => a.publishOn.localeCompare(b.publishOn))[0]
  const openTasks = tasks.filter(task => task.status !== 'done')
  const unassigned = openTasks.filter(task => !assigneeIds(task).length).length
  const undated = openTasks.filter(task => !task.due).length
  const filtered = summaryFilter === 'open' ? openTasks : matching[summaryFilter] ?? tasks
  const date = new Intl.DateTimeFormat('es', { dateStyle: 'full' }).format(now)

  const next = openTasks.filter(task => task.due >= today).sort((a,b) => a.due.localeCompare(b.due))[0]
  const daysLeft = next ? Math.round((Date.parse(next.due + 'T12:00:00') - Date.parse(today + 'T12:00:00')) / 864e5) : null
  const first = (myProfile().name || '').split(' ')[0]
  const me = myPerson()
  const pending = me ? state.tasks.filter(task => isActiveTask(task) && pendingForPerson(task,me.id)).length : 0
  return `<div id="inicio" class="overview home-v3">
    <div class="home-start">
      <div class="home-greeting"><h1 class="home-welcome">Hola${first ? `, ${esc(first)}` : ''}</h1>
        <time datetime="${today}">${menuIcon('calendar')}${esc(date)}</time></div>
      <div class="home-tools">
        <button type="button" data-action="search">${menuIcon('search')}Buscar<kbd>${/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd></button>
        ${me ? `<button type="button" data-action="all-pending">${menuIcon('check')}Mis pendientes <strong>${pending}</strong></button>` : ''}
        <button type="button" data-action="new-task">${menuIcon('plus')}Nueva tarea</button>
      </div>
    </div>
    <div class="home-day">
      <section id="agenda" class="agenda fx-card" aria-labelledby="agenda-title">${renderAgenda(weeklyTasks,today)}</section>
      ${renderAssistantHome({ matching,total,percent,scope })}
    </div>
    <h2 class="home-section-title">Resumen del equipo</h2>
    <div id="resumen" class="home-fx">
      <section class="fx-card fx-open">
        <div class="fx-head"><h2>Tareas abiertas</h2><button class="fx-go" type="button" data-action="summary-filter" data-id="open" aria-label="Ver tareas abiertas" title="Ver tareas abiertas">${menuIcon('chevron')}</button></div>
        <strong class="fx-big">${openTasks.length}<small> de ${total}</small></strong>
        <div class="open-meter" aria-hidden="true"><i style="width:${total ? openTasks.length / total * 100 : 0}%"></i></div>
        <div class="open-facts">
          <span>${menuIcon('clock')}Vencidas<b>${matching.late.length}</b></span>
          <span>${menuIcon('people')}Sin responsable<b>${unassigned}</b></span>
          <span>${menuIcon('calendar')}Sin fecha<b>${undated}</b></span>
        </div>
        <p class="fx-scope">${scope}</p>
      </section>
      <section class="fx-card fx-next">
        <div class="fx-next-main">
          <h2>${menuIcon('calendar')}Próxima entrega</h2>
          ${next ? `<strong class="fx-big">${next.due.slice(8,10)}<small> ${esc(new Intl.DateTimeFormat('es',{ month:'short' }).format(new Date(next.due + 'T12:00:00')).replace('.',''))}</small></strong>
          <span class="next-brand">${esc(nameBy(state.projects,next.project)?.brand || 'Sin marca')}</span>
          <button class="fx-next-task" type="button" data-action="edit-task" data-id="${esc(next.id)}">${esc(next.title)}</button>
          <div class="next-owner">${menuIcon('people')}${esc(assigneeNames(next))}</div>
          <div class="next-meta">${taskStatus(next)}${next.publishOn ? `<span>Publicación · ${esc(dateLabel(next.publishOn))}</span>` : ''}</div>` : '<p class="fx-sub">Sin entregas próximas.</p>'}
        </div>
        ${next ? `<div class="fx-days ${daysLeft <= 2 ? 'is-soon' : 'is-ok'}" aria-label="${daysLeft === 0 ? 'Se entrega hoy' : 'Faltan ' + daysLeft + (daysLeft === 1 ? ' día' : ' días')}">
          ${daysLeft === 0 ? '<strong class="fx-days-today">Hoy</strong>' : `<strong>${daysLeft}</strong><small>${daysLeft === 1 ? 'día' : 'días'}</small>`}
        </div>` : ''}
      </section>
      ${renderMonthBars(today)}
      <section class="fx-card fx-states" aria-label="Tareas por estado">
        <div class="fx-head"><h2>Por estado</h2></div>
        <div class="status-breakdown">${metrics.map(([key,label,icon]) => {
          const share = matching[key].length / Math.max(1,...metrics.map(([id]) => matching[id].length))
          return `<button type="button" class="home-bar" data-action="summary-filter" data-id="${key}" aria-pressed="${summaryFilter === key}" aria-controls="summary-tasks" aria-label="${label}: ${matching[key].length}">
            <span class="status-name">${menuIcon(icon)}${label}</span><span class="status-track" aria-hidden="true">${share ? `<i style="width:${share * 100}%"></i>` : ''}</span><strong>${matching[key].length}</strong>
          </button>`
        }).join('')}</div>
      </section>
      ${renderHomeBrandUsage(today)}
    </div>
    <div class="home-extra">
      ${renderWeeklyBrands(today,openBrands,weeklyTasks)}
      <div class="home-extra-side">
        <section class="dashboard-panel dashboard-publishing"><h2>Próxima publicación</h2>
          ${nextPublication ? `<button class="dashboard-publish-task" type="button" data-action="edit-task" data-id="${esc(nextPublication.id)}">
            <span class="dashboard-publish-date">${nextPublication.publishOn === today ? 'Hoy' : dateLabel(nextPublication.publishOn)}</span>
            <strong>${esc(nextPublication.title)}</strong>
            <small>${esc(assigneeNames(nextPublication))}</small>
          </button>` : '<p class="dashboard-empty">No hay publicaciones programadas.</p>'}
        </section>
        <section class="dashboard-panel dashboard-attention"><h2>Por organizar</h2>
          <dl class="dashboard-attention-list">
            <div><dt>Sin responsable</dt><dd>${unassigned}</dd></div>
            <div><dt>Sin fecha de entrega</dt><dd>${undated}</dd></div>
          </dl>
        </section>
      </div>
    </div>
    <section class="dashboard-task-section" id="summary-tasks" aria-label="Detalle de tareas">
      <div class="dashboard-task-head"><div><h2>Detalle de tareas</h2><p aria-live="polite">${filtered.length} ${filtered.length === 1 ? 'tarea' : 'tareas'} · ${summaryFilter === 'open' ? 'Abiertas' : metrics.find(([key]) => key === summaryFilter)?.[1] || 'Todas'}</p></div>
      <div class="dashboard-task-actions"><button class="btn" data-action="edit-field-labels">Editar nombres</button><button class="btn" data-action="summary-filter" data-id="all" aria-pressed="${summaryFilter === 'all'}">Todas</button><button class="btn" data-action="nav" data-id="brands">Ver marcas</button></div></div>
      ${renderList(filtered,today)}
    </section>
  </div>`
}

const currentMonth = () => localDay().slice(0,7)
const brandMonth = () => selectedMonth || currentMonth()
const monthOf = task => task.planningMonth || (task.publishOn || task.due || '').slice(0,7)
const monthNumber = month => Number(month.slice(0,4)) * 12 + Number(month.slice(5,7)) - 1
const offsetMonth = (month, offset) => {
  const value = monthNumber(month) + offset
  return String(Math.floor(value / 12)).padStart(4,'0') + '-' + String(value % 12 + 1).padStart(2,'0')
}
const monthLabelFormat = new Intl.DateTimeFormat('es', { month:'long', year:'numeric', timeZone:'UTC' })
const monthLabel = month => monthLabelFormat
  .format(new Date(month + '-01T12:00:00Z'))
function shiftDate(date, offset) {
  if (!date) return ''
  const month = offsetMonth(date.slice(0,7),offset)
  const next = new Date(offsetMonth(month,1) + '-01T12:00:00Z')
  next.setUTCDate(0)
  const day = Math.min(Number(date.slice(8,10)),next.getUTCDate())
  return month + '-' + String(day).padStart(2,'0')
}
function tasksForBrand(data, key) {
  if (data === state && renderBrandIndex !== undefined) {
    if (!renderBrandIndex) {
      const projects = new Map(data.projects.map(project => [project.id,brandKey(project.brand)]))
      renderBrandIndex = new Map()
      for (const task of data.tasks) {
        if (!isActiveTask(task)) continue
        const brand = projects.get(task.project) || ''
        if (!renderBrandIndex.has(brand)) renderBrandIndex.set(brand,[])
        renderBrandIndex.get(brand).push(task)
      }
    }
    return renderBrandIndex.get(key) || []
  }
  const projects = new Map(data.projects.map(project => [project.id,brandKey(project.brand)]))
  return data.tasks.filter(task => isActiveTask(task) && (projects.get(task.project) || '') === key)
}
let timelineWeek = ''
let timelineDate = ''
let timelineMonth = ''
let timelineView = 'board'
let timelineBrandKey
const timelineDays = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']

function timelineBrands() {
  const brands = [...brandEntries()].sort(([,a],[,b]) => a.localeCompare(b,'es'))
  if (tasksForBrand(state,'').length || !brands.length) brands.push(['','Sin marca'])
  return brands
}

function selectedTimelineBrand(brands = timelineBrands()) {
  const [key,name] = brands.find(([key]) => key === timelineBrandKey) ?? brands[0]
  return { key,name }
}

function renderTimeline() {
  const today = calendarToday()
  calendarRenderedDay = today
  const brands = timelineBrands()
  const brand = selectedTimelineBrand(brands)
  const tasks = tasksForBrand(state,brand.key)
  const day = timelineDate || today
  const events = new Map()
  for (const task of tasks) {
    for (const [date,kind] of [[task.due,'delivery'],[task.publishOn,'publication']]) {
      if (!date) continue
      if (!events.has(date)) events.set(date,[])
      events.get(date).push({ task,kind })
    }
  }
  return `<section class="timeline-page">
    <div class="intro timeline-intro"><div><h1>Cronograma</h1><p>Organiza las tareas y fechas de cada marca.</p></div>
      <div class="timeline-access-actions">
        ${brand.key && canShareClients() ? '<button class="btn" type="button" data-action="brand-access">Acceso de clientes</button>' : ''}
        <button class="btn primary" type="button" data-action="timeline-add" data-id="todo">${menuIcon('plus')} Nueva tarea</button>
      </div>
    </div>
    <nav class="timeline-brands" aria-label="Marcas del cronograma">
      ${brands.map(([key,name]) => {
        const photo = workspaceImage(state.brandProfiles?.find(profile => profile.key === key)?.photo)
        return `<button type="button" data-action="timeline-brand" data-id="${esc(key)}" title="${esc(name)}" aria-pressed="${key === brand.key}">
          <span class="timeline-brand-icon" aria-hidden="true">${photo ? `<img decoding="async" src="${esc(photo)}" alt="">` : esc(initials(name))}</span>
          <span>${esc(name)}</span></button>`
      }).join('')}
    </nav>
    <div class="timeline-layout">
      ${renderTimelineStats(tasks,today)}
      ${renderTimelineBrandSummary(brand,tasks)}
      <div class="timeline-insights">
        ${renderTimelineActivity(events,day)}
        ${renderTimelineAgenda(events,day)}
      </div>
      <aside class="timeline-side" aria-label="Calendario y entregas">
        ${renderTimelineMiniCalendar(events,day,today)}
        ${renderTimelineUpcoming(tasks,today)}
      </aside>
      <section class="timeline-workspace" aria-labelledby="timeline-workspace-title">
        <div class="timeline-toolbar timeline-view-bar">
          <h2 id="timeline-workspace-title">Tareas de ${esc(brand.name)}</h2>
          <div class="toggle" aria-label="Vista del cronograma">
            <button type="button" data-action="timeline-view" data-id="board" class="${timelineView === 'board' ? 'selected' : ''}" aria-pressed="${timelineView === 'board'}">Tablero</button>
            <button type="button" data-action="timeline-view" data-id="week" class="${timelineView === 'week' ? 'selected' : ''}" aria-pressed="${timelineView === 'week'}">Semana</button>
          </div>
        </div>
        ${timelineView === 'board' ? renderTimelineBoard(tasks,today,brand.key) : renderTimelineWeek(brand,today,tasks,events)}
      </section>
    </div>
  </section>`
}

function renderTimelineStats(tasks,today) {
  const counts = { todo:tasks.length,doing:0,review:0,done:0,late:0 }
  for (const task of tasks) {
    if (['doing','review','done'].includes(task.status)) counts[task.status]++
    if (isOverdue(task,today)) counts.late++
  }
  return `<dl class="timeline-board-stats">${metrics.map(([stage,label,icon]) => {
    const total = stage === 'todo'
    return `<div class="metric-tile ${stage}${counts[stage] ? '' : ' is-zero'}">
      <dt>${menuIcon(total ? 'page' : icon)}<span>${total ? 'Tareas' : label}</span></dt>
      <dd>${counts[stage]}</dd>${!total && tasks.length ? progressDial(Math.round(counts[stage] / tasks.length * 100)) : ''}
    </div>`
  }).join('')}</dl>`
}

function renderTimelineBrandSummary(brand,tasks) {
  const photo = workspaceImage(state.brandProfiles?.find(profile => profile.key === brand.key)?.photo)
  const completed = tasks.filter(task => task.status === 'done').length
  const progress = tasks.length ? Math.round(completed / tasks.length * 100) : 0
  return `<section class="timeline-panel timeline-snapshot" aria-label="Avance de ${esc(brand.name)}">
    <div class="timeline-snapshot-head">
      <span class="timeline-brand-icon" aria-hidden="true">${photo ? `<img decoding="async" src="${esc(photo)}" alt="">` : esc(initials(brand.name))}</span>
      <div><h2>${esc(brand.name)}</h2><p>${completed} de ${tasks.length} tareas completadas</p></div>
      <strong>${progress}%</strong>
    </div>
    <progress max="100" value="${progress}" aria-label="Porcentaje de tareas completadas">${progress}%</progress>
  </section>`
}

function renderTimelineActivity(events,day) {
  const start = weekStart(day)
  const days = timelineDays.map((label,index) => {
    const date = calendarShift(start,index)
    return { label,date,count:events.get(date)?.length || 0 }
  })
  const maximum = Math.max(1,...days.map(item => item.count))
  return `<section class="timeline-panel" aria-labelledby="timeline-activity-title">
    <header class="timeline-panel-heading"><div><h2 id="timeline-activity-title">Actividad semanal</h2><p>Entregas y publicaciones</p></div>
      <span class="timeline-week-chip">${dateLabel(start)} – ${dateLabel(days.at(-1).date)}</span></header>
    <div class="timeline-activity-chart">
      ${days.map(({ label,date,count }) => `<button type="button" class="timeline-chart-day" data-action="timeline-select-day" data-id="${date}"
        aria-pressed="${day === date}" aria-label="${calendarFormat(date,{ dateStyle:'full' })}, ${count} ${count === 1 ? 'actividad' : 'actividades'}">
        <span class="timeline-chart-count">${count}</span><span class="timeline-chart-track" aria-hidden="true">
          <span class="${count ? 'has-activity' : ''}" style="--bar-size:${count / maximum * 100}%"></span>
        </span><span>${label}</span>
        <span class="activity-hint" aria-hidden="true">${dateLabel(date)} · ${count} ${count === 1 ? 'actividad' : 'actividades'}</span>
      </button>`).join('')}
    </div>
  </section>`
}

function renderTimelineAgenda(events,day) {
  const items = events.get(day) ?? []
  return `<section class="timeline-panel" id="timeline-agenda" aria-labelledby="timeline-agenda-title">
    <header class="timeline-panel-heading"><div><h2 id="timeline-agenda-title">Agenda del día</h2>
      <p>${calendarFormat(day,{ dateStyle:'full' })}</p></div>
      <button class="icon-btn" type="button" data-action="timeline-add-day" data-id="${day}" aria-label="Añadir tarea a la agenda">${menuIcon('add')}</button>
    </header>
    ${items.length ? `<ul class="timeline-panel-list timeline-agenda-list">${items.map(({ task,kind }) => `<li>
      <button type="button" data-action="edit-task" data-id="${esc(task.id)}">
        <span class="timeline-list-icon timeline-${kind}">${menuIcon(kind === 'delivery' ? 'calendar' : 'up')}</span>
        <span><strong>${esc(task.title)}</strong><small>${kind === 'delivery' ? 'Entrega' : 'Publicación'} · ${esc(assigneeNames(task))}</small></span>
        ${menuIcon('chevron')}
      </button></li>`).join('')}</ul>` : '<p class="timeline-panel-empty">Sin actividades programadas para este día.</p>'}
  </section>`
}

function renderTimelineMiniCalendar(events,selected,today) {
  const month = timelineMonth || selected.slice(0,7)
  return `<section class="timeline-panel timeline-mini" aria-labelledby="timeline-calendar-title">
    <header class="timeline-panel-heading"><div><h2 id="timeline-calendar-title">Calendario</h2><p>${monthLabel(month)}</p></div>
      <div class="timeline-mini-controls">
        <button type="button" class="icon-btn" data-action="timeline-step-month" data-id="-1" aria-label="Mes anterior">${menuIcon('left')}</button>
        <button type="button" class="icon-btn" data-action="timeline-step-month" data-id="1" aria-label="Mes siguiente">${menuIcon('right')}</button>
      </div>
    </header>
    <div class="timeline-mini-grid">
      ${timelineDays.map(label => `<span aria-hidden="true">${label.slice(0,2)}</span>`).join('')}
      ${monthDays(month + '-01').map(day => `<button type="button" data-action="timeline-select-day" data-id="${day}"
        class="${day.startsWith(month) ? '' : 'outside-month'}" aria-pressed="${day === selected}" ${day === today ? 'aria-current="date"' : ''}
        aria-label="${calendarFormat(day,{ dateStyle:'full' })}${events.has(day) ? ', con actividades' : ''}">
        ${Number(day.slice(8))}${events.has(day) ? '<span class="timeline-date-dot" aria-hidden="true"></span>' : ''}
      </button>`).join('')}
    </div>
  </section>`
}

function renderTimelineUpcoming(tasks,today) {
  const upcoming = tasks.filter(task => task.due && task.due >= today && task.status !== 'done')
    .sort((a,b) => a.due.localeCompare(b.due)).slice(0,5)
  return `<section class="timeline-panel" aria-labelledby="timeline-upcoming-title">
    <header class="timeline-panel-heading"><h2 id="timeline-upcoming-title">Próximas entregas</h2></header>
    ${upcoming.length ? `<ul class="timeline-panel-list">${upcoming.map(task => `<li>
      <button type="button" data-action="edit-task" data-id="${esc(task.id)}">
        <span class="timeline-list-icon timeline-delivery">${menuIcon('clock')}</span>
        <span><strong>${esc(task.title)}</strong><small>${esc(assigneeNames(task))}</small></span>
        <time datetime="${esc(task.due)}">${task.due === today ? 'Hoy' : dateLabel(task.due)}</time>
      </button></li>`).join('')}</ul>` : '<p class="timeline-panel-empty">No hay entregas pendientes con fecha próxima.</p>'}
  </section>`
}

function renderTimelineBoard(tasks,today,key) {
  const stages = Object.fromEntries(statuses.map(([stage]) => [stage,[]]))
  for (const task of tasks) (stages[task.status] ?? stages.todo).push(task)
  const choices = statusOptions(state)
  return `<div class="timeline-board-scroll" data-brand="${esc(key)}" role="region" aria-label="Tablero por estado" tabindex="0">
    <div class="timeline-board">
      ${statusPairs().map(([stage,label]) => `<section class="timeline-lane ${stage}" data-timeline-stage="${stage}" aria-label="${label}">
        <header class="timeline-lane-header">
          <h3><span class="lane-symbol" aria-hidden="true"></span>${label}<span class="count">${stages[stage].length}</span></h3>
          <button type="button" class="lane-create" data-action="timeline-add" data-id="${stage}" aria-label="Añadir tarea en ${label}" title="Añadir tarea">${menuIcon('plus')}</button>
        </header>
        <div class="timeline-lane-cards">${stages[stage].map(task => renderTimelineTask(task,today,choices)).join('')}</div>
        <button type="button" class="timeline-add" data-action="timeline-add" data-id="${stage}">${menuIcon('plus')} Añadir tarea</button>
      </section>`).join('')}
    </div>
  </div>`
}

function renderTimelineTask(task,today,choices) {
  const people = assignees(task)
  const project = nameBy(state.projects,task.project)
  const late = isOverdue(task,today)
  const current = nameBy(choices,task.statusOption) || nameBy(choices,task.status) || choices[0]
  const summary = (task.description || task.copy || task.notes || '').trim()
  const resources = (task.references || '').split('\n').filter(line => line.trim()).length
  const priority = { Alta:'high', Media:'medium', Baja:'low' }[task.priority]
  const names = esc(assigneeNames(task) || 'Sin asignar')
  const id = esc(task.id)
  const title = esc(task.title)
  return `<article class="timeline-card${taskStateClasses(task)}" draggable="true" data-timeline-task="${id}">
    <button type="button" class="timeline-card-main" data-action="edit-task" data-id="${id}" aria-label="Editar tarea: ${title}">
      <span class="board-title">
        ${menuIcon(task.format ? 'page' : 'check')}
        <strong>${title}</strong>
        ${priority ? `<span class="board-priority ${priority}" title="Prioridad ${esc(priorityName(task.priority))}" aria-label="Prioridad ${esc(priorityName(task.priority))}">${menuIcon('flag')}</span>` : ''}
      </span>
      ${summary ? `<span class="board-description">${esc(summary.slice(0,260))}</span>` : ''}
      <span class="board-tags">
        <span class="board-date${late ? ' is-late' : ''}" title="Fecha de entrega">${menuIcon('calendar')}${task.due ? (late ? 'Vencida · ' : '') + dateLabel(task.due) : 'Sin fecha'}</span>
        ${task.publishOn ? `<span class="board-date" title="Publicación">${menuIcon('clock')}Publicación · ${dateLabel(task.publishOn)}</span>` : ''}
        ${task.format ? taskFormat(task) : ''}
        ${project ? taskPill('project',project) : ''}
      </span>
    </button>
    <div class="timeline-card-footer">
      ${resources ? `<button class="board-tool" type="button" data-action="task-resources" data-id="${id}" title="Recursos" aria-label="Recursos de ${title} (${resources})">${menuIcon('clip')}${resources}</button>` : ''}
      ${loginEnabled() && brandKey(project?.brand) ? `<button type="button" class="board-tool" data-action="task-comments" data-id="${id}" title="Comentarios" aria-label="Comentarios de ${title}">${menuIcon('chat')}</button>` : ''}
      <span class="board-status" style="${taskPillStyle('status',current)}">
        <select aria-label="Cambiar estado de ${title}" data-timeline-status="${id}" title="${esc(current.name)}">
          ${options(choices.map(option => [option.id,option.name]),current.id)}
        </select>${menuIcon('chevron')}
      </span>
      <span class="board-people" title="${names}" aria-label="${names}">
        ${people.length ? people.slice(0,3).map(person => avatar(person,true)).join('') : menuIcon('people')}
        ${people.length > 3 ? `<small>+${people.length-3}</small>` : ''}
      </span>
    </div>
  </article>`
}


function renderTimelineWeek(brand,today,tasks,events) {
  const monday = timelineWeek || weekStart(today)
  const days = timelineDays.map((label,i) => [calendarShift(monday,i),label])
  const sunday = days.at(-1)[0]
  const yearsDiffer = monday.slice(0,4) !== sunday.slice(0,4)
  const rangeDate = day => calendarFormat(day,{ day:'numeric',month:'short',...(yearsDiffer ? { year:'numeric' } : {}) })
  const range = `${rangeDate(monday)} – ${rangeDate(sunday)}${yearsDiffer ? '' : ' ' + monday.slice(0,4)}`
  return `<div class="timeline-toolbar">
      <div><h3>${esc(range)}</h3><div class="timeline-legend"><span class="timeline-delivery">Entregas</span><span class="timeline-publication">Publicaciones</span></div></div>
      <div class="timeline-step">
        <button type="button" class="btn" data-action="timeline-week" data-id="-1" aria-label="Semana anterior">‹</button>
        <button type="button" class="btn" data-action="timeline-today">Esta semana</button>
        <button type="button" class="btn" data-action="timeline-week" data-id="1" aria-label="Semana siguiente">›</button>
      </div>
    </div>
    <div class="timeline-scroll" role="region" aria-label="Cronograma semanal por marca" tabindex="0">
      <div class="timeline-grid">
        <div class="timeline-head" aria-hidden="true"><span>Marca</span>${days.map(([day,label]) => `<span class="${day === today ? 'timeline-today' : ''}">${label} <strong>${Number(day.slice(8))}</strong></span>`).join('')}</div>
        ${renderBrandTimeline(brand,days,today,tasks,events)}
      </div>
    </div>`
}

async function changeTimelineStatus(taskId,selected) {
  const task = nameBy(state.tasks,taskId)
  if (!task || selected === (task.statusOption || task.status)) return false
  const saved = await change(data => {
    const current = nameBy(data.tasks,taskId)
    if (!current) throw Error('La tarea fue eliminada.')
    applyTaskChoice(data,current,'status',{ selected })
  })
  if (saved) notify('Estado actualizado.')
  return saved
}

function renderBrandTimeline({ key,name },days,today,tasks,events) {
  const weekEvents = days.flatMap(([day]) => events.get(day) ?? [])
  const deliveries = weekEvents.filter(event => event.kind === 'delivery').length
  const publications = weekEvents.length - deliveries
  const profile = state.brandProfiles?.find(profile => profile.key === key)
  const photo = workspaceImage(profile?.photo)
  const undated = tasks.filter(task => task.status !== 'done' && !task.due && !task.publishOn).length
  return `<section class="timeline-brand" aria-label="Cronograma de ${esc(name)}">
    <header class="timeline-brand-head">
      <div class="brand-overview-icon stat-icon lavender" aria-hidden="true">${photo ? `<img decoding="async" src="${esc(photo)}" alt="">` : esc(initials(name))}</div>
      <h3><button type="button" class="text-btn" data-action="open-brand" data-id="${esc(brandRoute(key))}">${esc(name)}</button></h3>
      <p>${deliveries || publications ? `${deliveries} ${deliveries === 1 ? 'entrega' : 'entregas'} · ${publications} ${publications === 1 ? 'publicación' : 'publicaciones'}` : 'Sin fechas esta semana'}</p>
      ${undated ? `<p class="timeline-undated">${undated} ${undated === 1 ? 'pendiente sin fecha' : 'pendientes sin fecha'}</p>` : ''}
    </header>
    ${days.map(([day,label]) => {
      const items = events.get(day) ?? []
      return `<div class="timeline-day ${day === today ? 'timeline-today' : ''} ${items.length ? '' : 'timeline-empty'}">
        ${items.length ? `<div class="timeline-day-label"><time datetime="${day}">${label} ${dateLabel(day)}</time></div>
          ${items.map(({ task,kind }) => {
            const late = kind === 'delivery' && isOverdue(task,today)
            const label = kind === 'publication' ? 'Publicación' : late ? 'Entrega vencida' : 'Entrega'
            return `<button type="button" class="timeline-event${taskStateClasses(task)} timeline-${kind} ${late ? 'timeline-late' : ''}" data-action="edit-task" data-id="${esc(task.id)}">
              <small>${label}</small><strong>${esc(task.title)}</strong><span>${esc(assigneeNames(task))}</span>
            </button>`
          }).join('')}` : ''}
      </div>`
    }).join('')}
  </section>`
}

function monthOptions(tasks, selected, key) {
  const months = new Set([
    ...Array.from({ length:25 }, (_,i) => offsetMonth(currentMonth(),i-12)),
    ...tasks.map(monthOf).filter(month => monthPattern.test(month)),
    ...savedBrandMonths(state,key)
  ])
  if (monthPattern.test(selected)) months.add(selected)
  return [['all','Todos los meses'], ...[...months].sort().reverse().map(month => [month,monthLabel(month)]), ['undated','Sin mes']]
}

const brandHealth = { doing:'Activa',late:'Con retraso',done:'Completada',neutral:'Sin tareas' }

function renderBrands() {
  const today = localDay()
  renderedDay = today
  const person = nameBy(state.people,personFilter)
  const brands = listedBrands().map(([key,name]) => ({
    key,name,tasks:tasksForBrand(state,key).filter(task => !personFilter || assigneeIds(task).includes(personFilter))
  }))
  return `<div class="intro"><div><h1>Marcas</h1>${person ? `<p>Tareas de ${esc(person.name)}</p>` : ''}</div>
    <div class="brand-overview-actions"><button class="btn" data-action="new-project">${menuIcon('projects')}Nuevo proyecto</button><button class="btn primary" data-action="new-sidebar-brand">${menuIcon('plus')}Nueva marca</button></div></div>
    ${renderSectionKpis(brands.flatMap(brand => brand.tasks),today,[['Marcas',brands.filter(brand => brand.key).length,'brands','purple']])}
    <section class="brand-directory" data-brand-directory aria-label="Tableros de marcas">
      <div class="brand-directory-tools">
        ${brandFinder()}
        <label class="brand-state-filter">${menuIcon('filters')}<select data-brand-health aria-label="Estado de la marca">
          <option value="">Todos</option>
          ${Object.entries(brandHealth).map(([value,label]) => `<option value="${value}">${label}</option>`).join('')}
        </select></label>
      </div>
      <div class="brand-overview-grid">${brands.map(brand => renderBrandOverview(brand,today)).join('')}</div>
      <p role="status" class="brand-no-results" hidden>No hay marcas que coincidan con la búsqueda y el estado.</p>
    </section>`
}

// Fila de cifras grandes (como en el Resumen) para Marcas, el tablero de una marca y Equipo.
function renderSectionKpis(tasks,today,extra = []) {
  const open = tasks.filter(task => task.status !== 'done').length
  const late = tasks.filter(task => isOverdue(task,today)).length
  const done = tasks.filter(task => task.status === 'done').length
  const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0
  const items = [...extra,['Tareas abiertas',open,'clock','sky','todo'],['Vencidas',late,'alert','red','late'],['Avance',percent + '%','check','green','done']]
  return `<div class="section-kpis">${items.map(([label,value,icon,tone,stage]) => `<div class="section-kpi metric-tile" data-stage="${stage || 'total'}" style="--kpi:var(--palette-${tone});--kpi-edge:var(--aurora-${tone});--kpi-ink:var(--palette-${tone}-ink,var(--palette-${tone}));--kpi-on:var(--on-palette-${tone})">
    <span class="section-kpi-label">${menuIcon(icon)}${label}</span><strong>${value}</strong>
    ${tone === 'green' && tasks.length ? progressDial(percent) : ''}
  </div>`).join('')}</div>`
}

function brandSummary(tasks,today) {
  const open = tasks.filter(task => task.status !== 'done')
  const late = open.filter(task => isOverdue(task,today)).length
  const percent = tasks.length ? Math.round((tasks.length - open.length) / tasks.length * 100) : 0
  const health = !tasks.length ? 'neutral' : late ? 'late' : open.length ? 'doing' : 'done'
  const stats = `<div class="brand-summary">
    <dl>
      <div><dt>${menuIcon('page')}Tareas</dt><dd>${tasks.length}</dd></div>
      <div><dt>${menuIcon('clock')}Abiertas</dt><dd>${open.length}</dd></div>
      <div ${late ? 'class="has-delay"' : ''}><dt>${menuIcon('alert')}Vencidas</dt><dd>${late}</dd></div>
    </dl>
    <div class="brand-progress">${progressDial(percent)}Avance<span aria-hidden="true"><i style="width:${percent}%"></i></span><strong>${percent}%</strong></div>
  </div>`
  return { open,health,stats }
}

// Muestreo local de imágenes de trabajo. No se guarda en los datos de la marca.
const brandColors = new Map()
function dominantBrandColor(img) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const context = canvas.getContext('2d')
  context.drawImage(img,0,0,32,32)
  const pixels = context.getImageData(0,0,32,32).data
  const buckets = new Map()
  let best
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i+3] < 160) continue
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2]
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
    const bin = buckets.get(key) || { count:0, score:0, sum:[0,0,0] }
    buckets.set(key,bin)
    bin.count++
    bin.score += Math.max(r,g,b) - Math.min(r,g,b) < 18 ? .18 : 1
    bin.sum[0] += r
    bin.sum[1] += g
    bin.sum[2] += b
    if (!best || bin.score > best.score) best = bin
  }
  return best && '#' + best.sum.map(v => Math.round(v / best.count).toString(16).padStart(2,'0')).join('')
}

function syncBrandColors() {
  for (const card of app.querySelectorAll('.brand-overview-card,.brand-banner')) {
    const cover = card.querySelector('.brand-cover-image')
    const logo = card.querySelector('.brand-logo img')
    function paint(img) {
      if (!img || !card.isConnected) return
      const src = img.src
      const fallback = () => { if (img === cover) paint(logo) }
      const ready = () => {
        if (!card.isConnected) return
        let color = brandColors.get(src)
        if (!color) {
          if (!img.naturalWidth) return fallback()
          try { color = dominantBrandColor(img) } catch { return fallback() }
          if (!color) return fallback()
          if (brandColors.size >= 100) brandColors.delete(brandColors.keys().next().value)
          brandColors.set(src,color)
        }
        card.style.setProperty('--brand-tone',color)
        card.dataset.coverTone = ''
        if (card.classList.contains('brand-banner')) {
          setBrandAccent(color)
          applyAppearance(route)
        }
      }
      if (brandColors.has(src) || img.complete) ready()
      else {
        if (card.classList.contains('brand-banner')) img.loading = 'eager'
        img.addEventListener('load',ready,{ once:true })
        img.addEventListener('error',fallback,{ once:true })
      }
    }
    paint(cover || logo)
  }
}

function brandArtwork(key,cover,frame) {
  if (cover) return `<div class="brand-art" aria-hidden="true"><img class="brand-cover-image" loading="lazy" decoding="async" src="${esc(cover)}" style="${brandCoverStyle(frame)}" alt=""></div>`
  // La misma marca conserva su ilustración al cambiar de vista u ordenar el directorio.
  const patterns = [
    '<path d="M-15 80 Q88 -45 175 44 T370 0" stroke-width="43"/><path d="M-15 112 Q88 -13 175 76 T370 32" stroke-width="5"/>',
    '<circle cx="88" cy="2" r="50" stroke-width="45"/><circle cx="88" cy="2" r="85" stroke-width="5"/><circle cx="271" cy="91" r="72" stroke-width="54"/>',
    '<path d="M-20 82 60 2l80 80 80-80 80 80 80-80" stroke-width="33"/><path d="M-20 48 60-32l80 80 80-80 80 80 80-80" stroke-width="6"/>',
    '<path d="M0 108 100-18m-6 126L194-18m-6 126L288-18m-6 126L382-18" stroke-width="42"/>',
    '<path d="M-30 88Q60 -30 150 88T330 88T510 88" stroke-width="74"/><path d="M-30 30Q60 -88 150 30T330 30T510 30" stroke-width="9"/>'
  ]
  const index = (brandHash(key) >>> 2) % patterns.length
  return `<div class="brand-art brand-print" aria-hidden="true"><svg viewBox="0 0 360 88" preserveAspectRatio="none" fill="none" stroke="currentColor">${patterns[index]}</svg></div>`
}

function renderBrandOverview({ key,name,tasks },today) {
  const { open,health,stats } = brandSummary(tasks,today)
  const upcoming = open.reduce((next,task) => task.due && task.due >= today && (!next || task.due < next.due) ? task : next,null)
  const undated = open.filter(task => !task.due).length
  const profile = state.brandProfiles?.find(entry => entry.key === key)
  const photo = workspaceImage(profile?.photo)
  const cover = workspaceImage(profile?.cover)
  return `<article class="brand-overview-card" data-brand-name="${esc(searchKey(name))}" data-health="${health}" style="${brandTone(key)}">
    ${brandArtwork(key,cover,profile?.coverFrame)}
    <span class="brand-health">${brandHealth[health]}</span>
    <h2><button type="button" class="brand-card-link" data-action="open-brand" data-id="${esc(brandRoute(key))}" title="Abrir tablero de ${esc(name)}">
      ${brandLogo(name,photo)}<span class="sr-only">Abrir tablero de </span><span class="brand-card-name">${esc(name)}</span>${menuIcon('chevron')}
    </button></h2>
    ${stats}
    <div class="brand-next">
      <span>Próxima entrega${undated ? ` · ${undated} sin fecha` : ''}</span>
      ${upcoming ? `<button type="button" data-action="edit-task" data-id="${esc(upcoming.id)}" title="${esc(upcoming.title)}">${esc(upcoming.title)}</button>
        <time datetime="${esc(upcoming.due)}">${menuIcon('calendar')}${upcoming.due === today ? 'Hoy' : dateLabel(upcoming.due)}</time>`
        : `<span>${health === 'done' ? 'Todo al día' : 'Sin entregas programadas'}</span>`}
    </div>
  </article>`
}

function editBrandMonth(brand,source,move = false) {
  if (!brand || !monthPattern.test(source)) return
  const title = move ? 'Mover a otro mes' : 'Duplicar mes'
  const instructions = move ? 'Las tareas se trasladan al mes de destino y sus fechas se ajustan. Si ese mes ya tiene tareas, se agregan a las existentes.' : 'Las tareas se copian con sus fechas ajustadas y empiezan en Por hacer.'
  editForm(title, `<p class="month-help"><strong>${esc(brand.name)} · ${esc(monthLabel(source))}</strong><br>${instructions}</p>` +
    field('Mes de destino','target',offsetMonth(source,1),'type="month" required pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="AAAA-MM"'),
    async ({ target }) => {
      if (!monthPattern.test(target) || target.startsWith('0000-') || source === target) {
        notify('Elige un mes de destino distinto del original.')
        return false
      }
      const offset = monthNumber(target) - monthNumber(source)
      const saved = await change(data => {
        requireBrand(data,brand.key)
        const tasks = tasksForBrand(data,brand.key)
        const originals = tasks.filter(task => monthOf(task) === source)
        if (!originals.length && !savedBrandMonths(data,brand.key).includes(source)) throw Error('El mes ya no existe')
        const existing = new Set(tasks.filter(task => monthOf(task) === target).map(task => task.copiedFrom))
        for (const task of originals) {
          const dates = { planningMonth:target, due:shiftDate(task.due,offset), publishOn:shiftDate(task.publishOn,offset) }
          if (move) Object.assign(task,dates)
          else if (!existing.has(task.id)) {
            data.tasks.push({ ...task,...dates,id:id(),copiedFrom:task.id,status:'todo',statusOption:'' })
          }
        }
        if (move) forgetBrandMonth(data,brand.key,source)
        rememberBrandMonth(data,brand.key,target)
      })
      if (saved) {
        go(brandRoute(brand.key),{ month:target })
        notify(move ? 'Mes trasladado.' : 'Mes duplicado.')
      }
      return saved
    }, null,title)
}

function requireBrand(data,key) {
  if (key && !data.projects.some(project => brandKey(project.brand) === key)) throw Error('La marca ya no existe')
}

function addBrandMonth(brand) {
  if (!brand) return
  editForm('Añadir mes',`<p class="month-help">${esc(brand.name)}</p>` +
    field('Mes','month',currentMonth(),'type="month" required'), async ({ month }) => {
      if (!monthPattern.test(month) || month.startsWith('0000-')) return false
      const saved = await change(data => {
        requireBrand(data,brand.key)
        rememberBrandMonth(data,brand.key,month)
      })
      if (saved) go(brandRoute(brand.key),{ month })
      return saved
    },null,'Añadir mes')
}

function createSidebarBrand(source) {
  const title = source ? 'Duplicar marca' : 'Nueva marca'
  const suggested = source ? (source.name.slice(0,72) + ' (copia)') : ''
  editForm(title,field('Nombre de la marca','name',suggested,'required maxlength="80"') +
    (source ? '<p class="month-help">Se copian los proyectos, meses y tareas. La copia tendrá sus propios accesos y comentarios.</p>' : ''),
    async ({ name }) => {
      const key = brandKey(name)
      const taken = data => data.projects.some(project => brandKey(project.brand) === key)
      if (key === 'sin marca' || taken(state)) {
        notify('Elige un nombre distinto para la marca.')
        return false
      }
      const saved = await change(data => {
        if (taken(data)) throw Error('La marca ya existe')
        if (!source) {
          data.projects.push({ id:id(),name:'General',brand:name,color:'lavender' })
          return
        }
        requireBrand(data,source.key)
        const projects = data.projects.filter(project => brandKey(project.brand) === source.key)
        const copies = new Map(projects.map(project => [project.id,id()]))
        data.projects.push(...projects.map(project => ({ ...project,id:copies.get(project.id),brand:name })))
        const tasks = data.tasks.filter(task => copies.has(task.project))
        for (const { copiedFrom,...task } of tasks) {
          data.tasks.push({ ...task,id:id(),project:copies.get(task.project) })
        }
        for (const month of savedBrandMonths(data,source.key)) rememberBrandMonth(data,key,month)
        const profile = data.brandProfiles?.find(entry => entry.key === source.key)
        if (profile) data.brandProfiles.push({ ...profile,key })
      })
      if (saved) go(brandRoute(key),{ month:'all' })
      return saved
    },null,title)
}

function removeBrandTable(brand,month) {
  if (!monthPattern.test(month) && month !== 'undated') return
  const label = month === 'undated' ? 'Sin mes' : monthLabel(month)
  const tableTasks = data => tasksInBrandMonth(tasksForBrand(data,brand.key),month)
  const tasks = tableTasks(state)
  const confirmed = new Set(tasks.map(task => task.id))
  const hidden = route === brandRoute(brand.key) ? tasks.length - filteredBrandTasks(tasks).length : 0
  const count = tasks.length === 1 ? 'su única tarea' : 'sus ' + tasks.length + ' tareas'
  editForm('Eliminar lista',`<div class="table-delete-confirm">
    <strong>${esc(brand.name)} · ${esc(label)}</strong>
    <p>Se eliminará esta lista${tasks.length ? ' junto con ' + count : ' vacía'} para todo el equipo. Esta acción no se puede deshacer.</p>
    ${hidden ? `<p class="table-delete-warning">${hidden === 1 ? 'Se incluye 1 tarea oculta' : 'Se incluyen ' + hidden + ' tareas ocultas'} por los filtros actuales.</p>` : ''}
  </div>`,async () => {
    const saved = await change(data => {
      requireBrand(data,brand.key)
      // Si hay un conflicto, no borrar tareas que no estaban en la confirmación.
      const current = tableTasks(data)
      if (current.length !== confirmed.size || current.some(task => !confirmed.has(task.id))) {
        throw Object.assign(Error('La lista cambió. Cancela y vuelve a revisar las tareas antes de eliminarla.'),{ spanish:true })
      }
      data.tasks = data.tasks.filter(task => !confirmed.has(task.id))
      forgetBrandMonth(data,brand.key,month)
    })
    if (saved) {
      if (route === brandRoute(brand.key) && brandMonth() === month) go(route,{ month:'all' })
      notify('Lista eliminada.')
    }
    return saved
  },null,'Eliminar lista',true)
}

function removeBrandEntry(brand,month) {
  if (month) return removeBrandTable(brand,month)
  const title = 'Eliminar marca'
  if (!brand.key) {
    const count = tasksForBrand(state,'').length
    editForm('Eliminar Sin marca',`<p class="month-help">${count ? `Se eliminarán las ${count} ${count === 1 ? 'tarea' : 'tareas'} que no tienen marca. Esta acción es permanente.` : 'No hay tareas sin marca.'} Los proyectos sin marca se conservan en Proyectos.</p>`,async () => {
      const saved = await change(data => {
        const removed = new Set(tasksForBrand(data,'').map(task => task.id))
        data.tasks = data.tasks.filter(task => !removed.has(task.id))
        data.brandMonths = (data.brandMonths ?? []).filter(entry => entry.key !== '')
      })
      if (saved) {
        go('brands')
        notify('Sin marca eliminada.')
      }
      return saved
    },null,'Eliminar',true)
    return
  }
  const detail = `Se eliminará ${esc(brand.name)} de Marcas. Los proyectos, las tareas y los meses guardados quedarán en Sin marca y la portada y la foto de la marca se eliminarán.`
  editForm(title,`<p class="month-help">${detail}</p>`,async () => {
    const saved = await change(data => {
      requireBrand(data,brand.key)
      for (const project of data.projects) {
        if (brandKey(project.brand) === brand.key) project.brand = ''
      }
      for (const saved of savedBrandMonths(data,brand.key)) rememberBrandMonth(data,'',saved)
      data.brandMonths = (data.brandMonths ?? []).filter(entry => entry.key !== brand.key)
      data.brandProfiles = (data.brandProfiles ?? []).filter(entry => entry.key !== brand.key)
    })
    if (saved) {
      go('brands')
      notify('Marca eliminada.')
    }
    return saved
  },null,title,true)
}

function editBrandName(brand = currentBrand()) {
  if (!brand) return
  editForm('Cambiar nombre de la marca', field('Nombre de la marca','name',brand.key ? brand.name : '', 'required maxlength="80"'), async ({ name }) => {
    const nextKey = brandKey(name)
    const nameTaken = data => nextKey !== brand.key && data.projects.some(project => brandKey(project.brand) === nextKey)
    if (nextKey === 'sin marca' || nameTaken(state)) {
      notify('Elige otro nombre para diferenciar esta marca.')
      return false
    }
    if (name === brand.name) return true
    const saved = await change(data => {
      const projects = data.projects.filter(project => brandKey(project.brand) === brand.key)
      if (nameTaken(data) || (brand.key && !projects.length)) throw Error('La lista de marcas cambió.')
      for (const project of projects) project.brand = name
      for (const entry of data.brandMonths ?? []) {
        if (entry.key === brand.key) entry.key = nextKey
      }
      if (!brand.key) {
        const projectIds = new Set(data.projects.map(project => project.id))
        const unassigned = data.tasks.filter(task => !projectIds.has(task.project))
        if (unassigned.length || !projects.length) {
          const project = { id:id(), name:'General', brand:name, color:'lavender' }
          data.projects.push(project)
          for (const task of unassigned) task.project = project.id
        }
      }
      const profile = (data.brandProfiles ?? []).find(entry => entry.key === brand.key)
      if (profile) profile.key = nextKey
    })
    if (saved) go(brandRoute(nextKey))
    return saved
  }, null, 'Guardar nombre')
}

// Imágenes del espacio de trabajo: el servidor las guarda aparte (/img/…). Una foto recién subida llega como texto (data URL); en pantalla se muestran desde una
// copia en memoria (blob). Así cada redibujado no vuelve a copiar ni a descodificar cientos de KB por foto.
const imageUrlCache = new Map()
const workspaceImage = value => {
  if (!value || typeof value !== 'string') return ''
  const cached = imageUrlCache.get(value)
  if (cached !== undefined) return cached
  let url = /^\/img\/[a-f0-9]{32}\.(?:webp|png)$/.test(value) ? value : ''
  if (/^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    url = value
    try {
      const comma = value.indexOf(','), binary = atob(value.slice(comma + 1)), bytes = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
      url = URL.createObjectURL(new Blob([bytes],{ type:value.slice(5,value.indexOf(';')) }))
    } catch {}
  }
  if (imageUrlCache.size >= 400) {
    const [oldest,oldUrl] = imageUrlCache.entries().next().value
    imageUrlCache.delete(oldest)
    if (oldUrl.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(oldUrl),60000)
  }
  imageUrlCache.set(value,url)
  return url
}

// Fotos en buena calidad: se reducen por pasos con suavizado alto (sin bordes dentados)
// y se guardan en WebP de alta calidad; solo si la foto queda muy pesada se comprime un poco más.
async function cropWorkspaceImage(file,ratio,maxWidth) {
  if (!file.type.startsWith('image/') || file.size > 25_000_000) throw Error()
  const image = await createImageBitmap(file)
  const width = ratio ? Math.min(image.width,image.height * ratio) : image.width
  const height = ratio ? width / ratio : image.height
  const scale = Math.min(1,maxWidth / (ratio ? width : Math.max(width,height)))
  const targetWidth = Math.max(1,Math.floor(width * scale))
  const targetHeight = Math.max(1,Math.round(ratio ? targetWidth / ratio : height * scale))
  let canvas = document.createElement('canvas')
  try {
    // Recorte a tamaño original y luego reducción a la mitad hasta acercarse al tamaño final.
    canvas.width = Math.max(1,Math.round(width))
    canvas.height = Math.max(1,Math.round(height))
    let context = canvas.getContext('2d')
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image,(image.width-width)/2,(image.height-height)/2,width,height,0,0,canvas.width,canvas.height)
    while (canvas.width / 2 > targetWidth) {
      const half = document.createElement('canvas')
      half.width = Math.round(canvas.width / 2)
      half.height = Math.round(canvas.height / 2)
      context = half.getContext('2d')
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(canvas,0,0,half.width,half.height)
      canvas.width = 0
      canvas = half
    }
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      const final = document.createElement('canvas')
      final.width = targetWidth
      final.height = targetHeight
      context = final.getContext('2d')
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(canvas,0,0,targetWidth,targetHeight)
      canvas.width = 0
      canvas = final
    }
  } finally {
    image.close()
  }
  // Límite por foto para que el espacio de trabajo siga cargando rápido en todos los equipos.
  const budget = maxWidth >= 1400 ? 460_000 : 220_000
  let source = ''
  for (const quality of [.92,.86,.8,.72]) {
    source = canvas.toDataURL('image/webp',quality)
    if (source.length <= budget) break
  }
  canvas.width = 0
  if (!workspaceImage(source)) throw Error()
  return source
}

async function uploadBrandImage(input, field) {
  const brand = currentBrand()
  const file = input.files[0]
  if (!brand || !file) return
  const cover = field === 'cover'
  const button = app.querySelector(cover ? '[data-action="brand-cover-upload"]' : '[data-action="brand-photo"]')
  button.disabled = true
  try {
    const source = await cropWorkspaceImage(file,0,cover ? 1800 : 512)
    if (saving) {
      notify('Espera a que termine el guardado y vuelve a elegir la imagen.')
      return
    }
    const saved = await change(data => {
      if (brand.key && !data.projects.some(project => brandKey(project.brand) === brand.key)) throw Error('La marca cambió.')
      const profiles = data.brandProfiles ??= []
      const profile = profiles.find(entry => entry.key === brand.key)
      if (profile) profile[field] = source
      else profiles.push({ key:brand.key,[field]:source })
      if (cover) delete profiles.find(entry => entry.key === brand.key).coverFrame
    })
    if (saved) notify(cover ? 'Portada actualizada.' : 'Foto de la marca actualizada.')
  } catch {
    notify('Elige una imagen compatible de hasta 20 MB.')
  } finally {
    input.value = ''
    button.disabled = false
  }
}

function brandCoverStyle(frame) {
  const { x,y,zoom } = personImageFrame(frame)
  return `object-position:${x}% ${y}%;transform:scale(${zoom / 100});transform-origin:${x}% ${y}%`
}

function adjustBrandCover() {
  const brand = currentBrand()
  const profile = state.brandProfiles?.find(entry => entry.key === brand?.key)
  const cover = workspaceImage(profile?.cover)
  if (!brand || !cover) return
  const frame = personImageFrame(profile.coverFrame)
  const form = editForm('Ajustar portada',`<div class="cover-adjust">
    <p>Mueve la imagen y acércala hasta que se vea como quieres.</p>
    <div class="cover-adjust-preview"><img decoding="async" src="${esc(cover)}" style="${brandCoverStyle(frame)}" alt=""><span class="cover-adjust-name">${esc(brand.name)}</span></div>
    <div class="cover-adjust-sliders">${Object.entries(personFrameControls).map(([axis,{ label,min,max }]) =>
      `<label><span>${label}</span><input type="range" data-frame-axis="${axis}" min="${min}" max="${max}" value="${frame[axis]}"></label>`).join('')}
      <button class="btn" type="button" data-cover-reset>Centrar</button>
    </div>
  </div>`, () => change(data => {
    const target = data.brandProfiles?.find(entry => entry.key === brand.key)
    if (target) target.coverFrame = readPersonImageFrame(form)
  }), null,'Guardar ajuste')
  const preview = form.querySelector('.cover-adjust-preview img')
  const live = app.querySelector('.brand-cover-image')
  if (live?.clientHeight) form.querySelector('.cover-adjust-preview').style.aspectRatio = live.clientWidth / live.clientHeight
  const original = live?.getAttribute('style') || ''
  const update = () => { const style = brandCoverStyle(readPersonImageFrame(form)); preview.setAttribute('style',style); live?.setAttribute('style',style) }
  form.addEventListener('input',event => { if (event.target.matches('[data-frame-axis]')) update() })
  form.querySelector('[data-cover-reset]').onclick = () => {
    const initial = personImageFrame()
    form.querySelectorAll('[data-frame-axis]').forEach(input => { input.value = initial[input.dataset.frameAxis] })
    update()
  }
  modal.addEventListener('close',() => { if (live?.isConnected) live.setAttribute('style',original) },{ once:true })
}

async function removeBrandCover() {
  const brand = currentBrand()
  if (!brand) return
  const saved = await change(data => {
    const profile = data.brandProfiles?.find(entry => entry.key === brand.key)
    if (profile) delete profile.cover
  })
  if (saved) notify('Portada quitada.')
}

let brandLayout = (() => { try { return localStorage.getItem('nexo-brand-layout') === 'table' ? 'table' : 'list' } catch { return 'list' } })()
let compactBrand = mobileLayout.matches
try { compactBrand = (localStorage.getItem('ideario-compact-brand') ?? String(compactBrand)) === 'true' } catch {}
let brandSearch = ''
let brandStatusFilter = ''
let brandSort = 'original'
let brandToolsOpen = false
let openOutline = ''
const outlineDrafts = new Map()
const collapsedMonths = new Set()
const searchKey = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es')
function filteredBrandTasks(monthlyTasks) {
  const query = searchKey(brandSearch.trim())
  const results = monthlyTasks.filter(task =>
    (!personFilter || assigneeIds(task).includes(personFilter)) &&
    (!projectFilter || task.project === projectFilter) &&
    (brandStatusFilter === 'pending' ? task.status !== 'done' : !brandStatusFilter || task.status === brandStatusFilter) &&
    (!query || [task.title,task.format,task.description,task.postType,task.copy,task.notes,task.references,assigneeNames(task)].some(value => searchKey(value).includes(query))))
  if (brandSort === 'title') return results.sort((a,b) => a.title.localeCompare(b.title,'es'))
  if (brandSort === 'due' || brandSort === 'publishOn') {
    return results.sort((a,b) => (a[brandSort] || '9999').localeCompare(b[brandSort] || '9999'))
  }
  return results
}
const tasksInBrandMonth = (tasks, month) => tasks.filter(task => month === 'all' || monthOf(task) === (month === 'undated' ? '' : month))
const brandTaskCount = tasks => `${tasks.length} ${tasks.length === 1 ? 'tarea' : 'tareas'}`

function renderBrandTaskGroups(tasks,brand,month) {
  const groups = new Map()
  if (!tasks.length) {
    const emptyMonth = monthPattern.test(month) && savedBrandMonths(state,brand.key).includes(month) &&
      !tasksInBrandMonth(tasksForBrand(state,brand.key),month).length
    if (!emptyMonth) return '<div class="brand-month-group"><p class="empty">No hay tareas en esta vista.</p></div>'
    groups.set(month,[])
  }
  for (const task of tasks) {
    const key = monthOf(task)
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key).push(task)
  }
  return [...groups.keys()].sort().reverse().map(key => {
    const groupTasks = groups.get(key)
    const label = monthPattern.test(key) ? monthLabel(key) : 'Sin mes'
    const groupKey = JSON.stringify([brand.key,key])
    const open = month !== 'all' || brandSearch.trim() || !collapsedMonths.has(groupKey)
    return `<details class="brand-month-group" data-month-group="${esc(groupKey)}" ${open ? 'open' : ''}>
      <summary><strong>${esc(label)}</strong><span class="brand-month-count">${brandTaskCount(groupTasks)}</span></summary>
      <div class="brand-month-share">
        ${monthPattern.test(key) && brand.key ? shareMonthButton(brand.key,key) : ''}
        <button type="button" class="btn brand-delete-table" data-action="remove-brand-table"
          data-id="${esc(JSON.stringify([brand.key,key || 'undated']))}" title="Eliminar lista" aria-label="Eliminar lista de ${esc(brand.name)} · ${esc(label)}">${menuIcon('trash')}<span>Eliminar lista</span></button>
      </div>
      ${brandLayout === 'table' ? renderBrandTable(groupTasks,label,!open) : renderTaskOutline(groupTasks,label)}
    </details>`
  }).join('')
}

// «Lista»: una fila compacta por tarea; «Abrir» despliega ahí mismo toda la información para leerla y editarla.
function renderTaskOutline(tasks,label) {
  if (!tasks.length) return ''
  const renderItem = outlineItemRenderer()
  const headings = ['N.º',taskFieldLabel('title'),taskFieldLabel('status'),taskFieldLabel('format'),'Fechas',taskFieldLabel('people'),taskFieldLabel('editLink'),'Aprobado','Acciones']
  return `<div class="task-outline-head" aria-hidden="true">${headings.map(text => `<span title="${esc(text)}">${esc(text)}</span>`).join('')}</div>
    <ol class="task-outline" aria-label="Tareas: ${esc(label)}">${tasks.map(renderItem).join('')}</ol>`
}

// Efecto al aprobar: la fila se ilumina con el acento y la marca de verificación aparece con un pequeño salto.
function celebrateApproval(key) {
  requestAnimationFrame(() => {
    const row = app.querySelector(`[data-outline="${CSS.escape(key)}"]`)
    if (!row) return
    row.classList.add('just-approved')
    setTimeout(() => app.querySelector(`[data-outline="${CSS.escape(key)}"]`)?.classList.remove('just-approved'),900)
  })
}

function taskStateClasses(task) {
  const option = task.statusOption && nameBy(state.taskStatuses || [],task.statusOption)
  const approved = task.approved ? ' is-approved' : approvedClass(option?.name || baseStatusName(task.status,state))
  return approved + (task.status === 'done' ? ' is-completed' : '')
}

function quickStatusRenderer() {
  const choices = statusOptions(state)
  const pairs = choices.map(({ id,name }) => [id,name])
  const menus = new Map()
  const menu = selected => {
    if (!menus.has(selected)) menus.set(selected,options(pairs,selected))
    return menus.get(selected)
  }
  return task => `<span class="quick-status">
        ${taskStatus(task,choices)}${menuIcon('chevron')}
        <select data-timeline-status="${esc(task.id)}" aria-label="Cambiar estado de ${esc(task.title)}" title="Cambiar estado">
          ${menu(task.statusOption || task.status)}
        </select>
      </span>`
}

function outlineItemRenderer() {
  const status = quickStatusRenderer()
  return (task,index) => renderOutlineItem(task,index,status)
}

function renderOutlineItem(task,index,status) {
  const open = openOutline === task.id
  const project = nameBy(state.projects,task.project)
  const late = isOverdue(task,localDay())
  const people = assignees(task)
  const review = safeHttpUrl(task.editLink || '')
  return `<li class="task-outline-item${taskStateClasses(task)}${open ? ' is-open' : ''}" data-outline="${esc(task.id)}">
    <div class="task-outline-row">
      <span class="task-outline-num">${index + 1}</span>
      <button type="button" class="task-outline-name" data-outline-toggle="${esc(task.id)}" aria-expanded="${open}" aria-controls="outline-${esc(task.id)}"
        title="${esc([task.title,project?.name].filter(Boolean).join(' · '))}"><strong>${esc(task.title || 'Sin nombre')}</strong></button>
      <span class="task-outline-tags"><span class="task-outline-status">${open ? taskStatus(task) : status(task)}</span><span class="task-outline-format">${taskFormat(task)}</span></span>
      <span class="task-outline-when">
        <span class="task-outline-date${late ? ' is-late' : ''}${task.due ? '' : ' is-empty'}" title="${esc(taskFieldLabel('due'))}"><small>${esc(shortTaskLabels.due)}</small>${task.due ? dateLabel(task.due) : 'Sin fecha'}</span>
        <span class="task-outline-date${task.publishOn ? '' : ' is-empty'}" title="${esc(taskFieldLabel('publishOn'))}"><small>${esc(shortTaskLabels.publishOn)}</small>${task.publishOn ? dateLabel(task.publishOn) : 'Sin fecha'}</span>
      </span>
      <span class="task-outline-people">${people.length ? taskPeople(task) : '<span class="task-outline-none">Sin asignar</span>'}</span>
      <span class="task-outline-review" title="${esc(taskFieldLabel('editLink'))}">${review ? taskLink(review,taskFieldLabel('editLink')) : '<span class="task-outline-none" aria-label="Sin link">—</span>'}</span>
      <button type="button" class="task-outline-approve" data-action="toggle-approved" data-id="${esc(task.id)}" aria-pressed="${Boolean(task.approved)}" title="${task.approved ? 'Quitar la aprobación' : 'Marcar como aprobada'}">${menuIcon('check')}<span>${task.approved ? 'Aprobado' : 'Aprobar'}</span></button>
      <span class="task-outline-actions">
        <button type="button" class="task-outline-open" data-outline-toggle="${esc(task.id)}" aria-expanded="${open}" aria-controls="outline-${esc(task.id)}">${open ? 'Cerrar' : 'Abrir'}${menuIcon('chevron')}</button>
        ${taskDetails(task)}
      </span>
    </div>
    ${open ? renderOutlinePanel(task) : ''}
  </li>`
}

// El borrador interno no forma parte de los campos que guarda la tarea.
const noteDrafts = new Map()
function noteText(text) {
  let html = esc(text)
  const names = state.people.map(person => person.name).filter(Boolean).sort((a,b) => b.length - a.length)
  for (const name of names) html = html.split('@' + esc(name)).join(`<mark class="note-mention">@${esc(name)}</mark>`)
  return html
}
const teamNotesPanel = task => `<team-notes data-task="${esc(task.id)}" role="region" aria-label="Observación de tarea"></team-notes>`
customElements.define('team-notes',class extends HTMLElement {
  connectedCallback() {
    this.task = this.dataset.task
    this.innerHTML = `<div class="notes-head">
        <strong>${menuIcon('chat')}Observación de tarea</strong>
        <span>${menuIcon('lock')}Solo equipo</span>
      </div>
      <div class="notes-thread" role="log" aria-label="Observación de tarea" aria-live="polite"></div>
      <div class="notes-composer">
        <div class="notes-reply" hidden><span></span><button type="button" data-note="cancel" aria-label="Cancelar respuesta">${menuIcon('close')}</button></div>
        <div class="notes-entry">
          <textarea rows="1" maxlength="1200" aria-label="Observación interna" placeholder="Escribe una observación… Usa @ para mencionar"></textarea>
          <div class="notes-mentions" role="listbox" aria-label="Mencionar a" hidden></div>
          <button type="button" data-note="send" aria-label="Enviar observación" title="Enviar observación (Ctrl + Enter)">${menuIcon('send')}</button>
        </div>
      </div>`
    this.thread = this.querySelector('.notes-thread')
    this.input = this.querySelector('textarea')
    this.send = this.querySelector('[data-note=send]')
    this.reply = this.querySelector('.notes-reply')
    if (!workspaceSession.user?.email) {
      this.thread.textContent = 'Inicia sesión con tu cuenta del equipo para comentar.'
      this.querySelector('.notes-composer').hidden = true
      return
    }
    this.draft = { text:'',replyTo:null,...noteDrafts.get(this.task) }
    this.input.value = this.draft.text
    this.send.disabled = !this.input.value.trim()
    this.input.oninput = event => {
      event.stopPropagation()
      this.draft.text = this.input.value
      this.remember()
    }
    this.input.onchange = event => event.stopPropagation()
    this.mentions = this.querySelector('.notes-mentions')
    this.input.addEventListener('input',() => this.suggest())
    this.input.addEventListener('blur',() => setTimeout(() => this.suggest(true),150))
    this.mentions.onmousedown = event => event.preventDefault()
    this.mentions.onclick = event => {
      const option = event.target.closest('[data-mention]')
      if (option) this.pick(this.matches[Number(option.dataset.mention)])
    }
    this.onkeydown = event => {
      event.stopPropagation()
      if (event.target === this.input && !this.mentions.hidden) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          this.active = (this.active + (event.key === 'ArrowDown' ? 1 : -1) + this.matches.length) % this.matches.length
          return this.paint()
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault()
          return this.pick(this.matches[this.active])
        }
        if (event.key === 'Escape') return this.suggest(true)
      }
      if (event.key === 'Escape' && this.draft.replyTo) this.setReply(null)
      if (event.target === this.input && event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        this.send.click()
      }
    }
    this.onclick = event => {
      const button = event.target.closest('[data-note]')
      if (!button || this.sending) return
      const action = button.dataset.note
      const id = button.closest('[data-note-id]')?.dataset.noteId
      if (action === 'retry') return this.load()
      if (action === 'reply' || action === 'cancel') {
        this.setReply(id || null)
        this.input.focus()
      } else if (action === 'send' && this.draft.text.trim()) {
        this.load({ action:'comment',text:this.draft.text,replyTo:this.draft.replyTo })
      } else if (action === 'react') {
        this.load({ action,id,emoji:button.getAttribute('aria-pressed') === 'true' ? '' : button.dataset.emoji })
      } else if (action === 'delete' && confirm('¿Eliminar tu observación de esta tarea?')) {
        this.load({ action,id })
      }
    }
    this.thread.textContent = 'Cargando observaciones…'
    this.load()
  }

  remember() {
    if (this.draft.text || this.draft.replyTo) noteDrafts.set(this.task,this.draft)
    else noteDrafts.delete(this.task)
    this.send.disabled = this.sending || !this.draft.text.trim()
  }

  setReply(id) {
    const parent = this.byId?.get(id)
    this.draft.replyTo = parent?.id || null
    this.reply.hidden = !parent
    this.reply.firstElementChild.textContent = parent ? 'Respondiendo a ' + parent.author : ''
    this.remember()
  }

  async load(body) {
    if (!this.input || !this.draft) return
    if (this.sending) { this.refreshPending = true; return }
    const request = this.request = {}
    if (body) {
      this.sending = true
      this.input.readOnly = this.send.disabled = true
    }
    try {
      const data = body
        ? await accessRequest('/api/team-notes','POST',{ ...body,task:this.task })
        : await accessRequest('/api/team-notes?' + new URLSearchParams({ task:this.task }))
      if (request !== this.request) return
      if (body?.action === 'comment') {
        if (noteDrafts.get(this.task) === this.draft) noteDrafts.delete(this.task)
        this.input.value = this.draft.text = ''
        this.draft.replyTo = null
      }
      if (!this.isConnected) return
      this.renderThread(data,body?.action === 'comment')
    } catch (error) {
      if (request !== this.request) return
      if (body) notify('No se pudo guardar la observación. ' + error.message,'error')
      else if (!this.byId) this.thread.innerHTML = 'No se pudo cargar el hilo. <button type="button" data-note="retry">Reintentar</button>'
    } finally {
      if (body) {
        this.sending = this.input.readOnly = false
        this.send.disabled = !this.draft.text.trim()
        if (this.refreshPending && this.isConnected) {
          this.refreshPending = false
          this.load()
        }
      }
    }
  }

  suggest(close) {
    const before = this.input.value.slice(0,this.input.selectionStart)
    const match = !close && before.match(/(?:^|\s)@([\p{L}\p{N}]*(?: [\p{L}\p{N}]*)?)$/u)
    const query = match ? plainText(match[1]) : ''
    this.matches = match ? state.people.filter(person => person.email && person.name && person.email.trim().toLowerCase() !== workspaceSession.user.email.trim().toLowerCase() &&
      plainText(person.name).split(/\s+/).some((word,i,words) => words.slice(i).join(' ').startsWith(query))).slice(0,6) : []
    this.mentionStart = match ? before.length - match[1].length - 1 : -1
    this.active = 0
    this.mentions.hidden = !this.matches.length
    this.input.setAttribute('aria-expanded',String(!this.mentions.hidden))
    this.paint()
  }
  paint() {
    if (this.mentions.hidden) return
    this.mentions.innerHTML = this.matches.map((person,i) => `<button type="button" role="option" data-mention="${i}" aria-selected="${i === this.active}" tabindex="-1">${avatar(person,true)}<span>${esc(person.name)}</span></button>`).join('')
  }
  pick(person) {
    if (!person) return
    const value = this.input.value
    const end = this.input.selectionStart
    const insert = `@${person.name} `
    this.input.value = value.slice(0,this.mentionStart) + insert + value.slice(end)
    const caret = this.mentionStart + insert.length
    this.input.setSelectionRange(caret,caret)
    this.draft.text = this.input.value
    this.send.disabled = !this.draft.text.trim()
    this.remember()
    this.suggest(true)
    this.input.focus()
  }

  renderThread({items,reactions},sent) {
    const list = this.thread
    const latest = sent || list.scrollHeight - list.scrollTop - list.clientHeight < 24
    const focus = list.contains(document.activeElement) ? document.activeElement : null
    const focusedId = focus?.closest('[data-note-id]')?.dataset.noteId
    this.byId = new Map(items.map(item => [item.id,item]))
    this.setReply(this.draft.replyTo)
    list.innerHTML = items.map(item => {
      const parent = this.byId.get(item.replyTo)
      const person = nameBy(state.people,item.person) || { name:item.author,color:'lavender' }
      return `<article class="${item.mine ? 'note-own' : 'note-peer'}" data-note-id="${esc(item.id)}">
        <div class="note-author">${avatar(person,true)}<strong>${esc(item.author)}</strong>${noticeTime(item.at)}
          ${item.mine ? `<button type="button" data-note="delete" aria-label="Eliminar mi observación" title="Eliminar mi observación">${menuIcon('trash')}</button>` : ''}
        </div>
        ${item.replyTo ? `<blockquote>${parent ? `<b>${esc(parent.author)}</b> ${esc(parent.text)}` : 'Observación eliminada'}</blockquote>` : ''}
        <p>${noteText(item.text)}</p>
        <div class="note-reactions">
          <span>${reactions.map(emoji => `<button type="button" data-note="react" data-emoji="${esc(emoji)}" aria-pressed="${item.reaction === emoji}" aria-label="Reaccionar con ${esc(emoji)} · ${item.counts[emoji] || 0}">${esc(emoji)}${item.counts[emoji] ? `<b>${item.counts[emoji]}</b>` : ''}</button>`).join('')}
          </span>
          <button type="button" data-note="reply">${menuIcon('undo')}Responder</button>
        </div>
      </article>`
    }).join('') || '<div class="notes-empty">Comparte una idea o un ajuste para esta tarea.</div>'
    if (latest) list.scrollTop = list.scrollHeight
    if (focusedId) {
      const row = list.querySelector(`[data-note-id="${CSS.escape(focusedId)}"]`)
      const target = [...(row?.querySelectorAll('button') || [])].find(button =>
        button.dataset.note === focus.dataset.note && button.dataset.emoji === focus.dataset.emoji)
      target?.focus({ preventScroll:true })
    }
  }
})

function taskCopyField(key,value = '',view = 'editor') {
  const label = esc(taskFieldLabel(key))
  const id = `task-${view}-${key}`
  const caption = key === 'postType'
  const outline = view === 'outline'
  const rows = caption ? 2 : outline ? Math.min(10,Math.max(3,String(value).split('\n').length + 1)) : 4
  return `<div class="task-copy-field${outline ? ' task-outline-field' : ''}">
    <label for="${id}">${label}</label>
    <button type="button" data-copy-field="${key}" aria-label="Copiar ${label}" ${value?.trim() ? '' : 'disabled'}>
      ${menuIcon('duplicate')}<span aria-live="polite">Copiar</span>
    </button>
    ${caption && !outline ? `<input id="${id}" name="${key}" value="${esc(value)}" maxlength="60">` :
      `<textarea id="${id}" name="${key}" rows="${rows}" ${caption ? 'maxlength="60" autocomplete="off"' : ''}>${esc(value)}</textarea>`}
  </div>`
}

async function copyTaskField(button) {
  const field = button.form.elements.namedItem(button.dataset.copyField)
  const text = field.value
  if (!text.trim()) return
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    field.focus()
    field.select()
    try {
      if (!document.execCommand('copy')) throw new Error()
    } catch {
      notify('Seleccioné el texto. Usa la opción Copiar de tu dispositivo.','info')
      return
    }
  }
  const label = button.querySelector('span[aria-live]')
  label.textContent = 'Copiado'
  clearTimeout(button.copyTimer)
  button.copyTimer = setTimeout(() => { label.textContent = 'Copiar' },1600)
}

document.addEventListener('input',event => {
  const button = event.target.closest('.task-copy-field')?.querySelector('[data-copy-field]')
  if (!button) return
  button.disabled = !event.target.value.trim()
  button.querySelector('span[aria-live]').textContent = 'Copiar'
})

function renderOutlinePanel(task) {
  const draft = outlineDrafts.get(task.id)
  const value = key => draft ? (draft[key] ?? '') : (task[key] ?? '')
  const people = draft ? draft.people : assigneeIds(task)
  const shown = { ...task,...(draft || {}) }
  if (draft) {
    const option = nameBy(statusOptions(state),draft.status)
    shown.status = option?.stage || task.status
    shown.statusOption = option && option.id !== option.stage ? option.id : ''
  }
  return `<form class="task-outline-panel" id="outline-${esc(task.id)}" data-outline-form="${esc(task.id)}" ${draft ? 'data-dirty="1"' : ''} novalidate>
    <nav class="outline-jumps" aria-label="Ir a una sección de la tarea">
      <button type="button" data-jump="task-outline-texts">${menuIcon('page')}Contenido</button>
      <button type="button" data-jump="task-outline-meta">${menuIcon('calendar')}Estado y fechas</button>
      <button type="button" data-jump="team-notes">${menuIcon('chat')}Equipo</button>
      <button type="button" data-jump="task-resource-group">${menuIcon('link')}Enlaces</button>
    </nav>
    <label class="task-outline-title">${esc(taskFieldLabel('title'))}
      <textarea name="title" rows="2" maxlength="150" required autocomplete="off">${esc(value('title'))}</textarea></label>
    <div class="task-outline-cols">
      <section class="task-outline-texts" aria-label="Contenido">
        <h3>${menuIcon('page')}Contenido</h3>
        ${['description','postType','copy'].map(key => `<div class="field-stack">
          ${taskCopyField(key,value(key),'outline')}${key === 'postType' ? '' : linkPreview(key,value(key))}
        </div>`).join('')}
        <div class="field-stack">
          <label class="task-outline-field">${esc(taskFieldLabel('notes'))}
            <textarea name="notes" rows="${Math.min(10,Math.max(3,String(value('notes')).split('\n').length + 1))}">${esc(value('notes'))}</textarea>
          </label>${linkPreview('notes',value('notes'))}
        </div>
      </section>
      <section class="task-outline-meta" aria-label="Estado, fechas y responsables">
        <h3>${menuIcon('check')}Estado y fechas</h3>
        <div class="task-outline-choices">
          ${taskChoices('status',shown)}
          ${taskChoices('format',shown)}
          ${taskChoices('priority',shown)}
        </div>
        <div class="task-outline-dates">
          ${dateField(taskFieldLabel('due'),'due',value('due'))}
          ${dateField(taskFieldLabel('publishOn'),'publishOn',value('publishOn'))}
        </div>
        <fieldset class="task-outline-people-pick"><legend>${esc(taskFieldLabel('people'))}</legend>
          <div class="task-assignees">
            ${state.people.map(person => `<label class="assignee-pick"><input type="checkbox" name="people" value="${esc(person.id)}" ${people.includes(person.id) ? 'checked' : ''}>${avatar(person,true)}<span>${esc(person.name)}</span></label>`).join('') || '<small>Añade integrantes en Equipo.</small>'}
          </div>
        </fieldset>
        ${teamNotesPanel(task)}
      </section>
    </div>
    ${taskResourceFields(shown)}
    <footer class="task-outline-foot">
      <span class="outline-dirty" role="status">Cambios sin guardar</span>
      <button type="button" class="icon-btn" data-jump="task-outline-title" aria-label="Volver al nombre de la tarea" title="Volver al inicio">${menuIcon('chevron')}</button>
      <button type="button" class="btn" data-outline-cancel>Cancelar</button>
      <button type="submit" class="btn primary">Guardar cambios</button>
    </footer>
  </form>`
}

// Lo escrito queda guardado aquí hasta que se guarda o se cancela, aunque la pantalla se vuelva a dibujar.
function rememberOutline(form) {
  const fields = new FormData(form)
  const draft = Object.fromEntries([...fields].filter(([key]) => key !== 'people'))
  draft.people = fields.getAll('people')
  outlineDrafts.set(form.dataset.outlineForm,draft)
  form.dataset.dirty = '1'
}
const outlineBusy = () => Boolean(app.querySelector('.task-outline-panel[data-dirty], .task-outline-panel[aria-busy], team-notes textarea:focus, team-notes textarea[readonly]'))
function toggleOutline(id) {
  const form = app.querySelector('.task-outline-panel')
  if (form?.dataset.dirty && !confirm('Tienes cambios sin guardar en esta tarea. ¿Descartarlos?')) return
  const previous = openOutline
  if (previous) outlineDrafts.delete(previous)
  openOutline = previous === id ? '' : id
  const renderItem = outlineItemRenderer()
  // Mantener las demás filas evita reconstruir la marca y perder el desplazamiento.
  for (const key of new Set([previous,id])) {
    if (!key) continue
    const row = app.querySelector(`[data-outline="${CSS.escape(key)}"]`)
    const task = row && nameBy(state.tasks,key)
    if (task) row.outerHTML = renderItem(task,Number(row.querySelector('.task-outline-num').textContent) - 1)
  }
  const item = app.querySelector(`[data-outline="${CSS.escape(id)}"]`)
  if (openOutline && !mobileLayout.matches) item?.querySelector('.task-outline-panel [name="title"]')?.focus({ preventScroll:true })
  else item?.querySelector('.task-outline-open')?.focus({ preventScroll:true })
  item?.scrollIntoView({ block:openOutline ? 'start' : 'nearest',behavior:reducedMotion.matches ? 'auto' : 'smooth' })
}
async function saveOutline(form) {
  const id = form.dataset.outlineForm
  const fields = new FormData(form)
  const values = Object.fromEntries([...fields].filter(([key]) => key !== 'people').map(([key,value]) => [key,String(value).trim()]))
  for (const key of ['title','postType']) values[key] = values[key].replace(/[\r\n]+/g,' ')
  if (!values.title) {
    form.elements.namedItem('title').focus()
    notify('Escribe el nombre de la tarea.','warning')
    return
  }
  const invalid = taskLinkFields.find(key => !validTaskLink(values[key]))
  if (invalid) return form.elements.namedItem(invalid).focus()
  rememberOutline(form)
  form.setAttribute('aria-busy','true')
  const people = fields.getAll('people')
  const saved = await change(data => {
    const current = nameBy(data.tasks,id)
    if (!current) throw Object.assign(Error('La tarea fue eliminada.'),{ spanish:true })
    for (const key of ['title','postType','copy','notes','references','description',...taskLinkFields,'due','publishOn','priority']) {
      if (key in values) current[key] = values[key]
    }
    current.people = people
    current.person = people[0] || ''
    applyTaskChoice(data,current,'status',readTaskChoice(fields,'status'))
    applyTaskChoice(data,current,'format',readTaskChoice(fields,'format'))
  })
  if (!saved) return
  outlineDrafts.delete(id)
  if (openOutline === id) openOutline = ''
  render()
  notify('Tarea actualizada.')
  app.querySelector(`[data-outline="${CSS.escape(id)}"] .task-outline-open`)?.focus({ preventScroll:true })
}
app.addEventListener('input',event => {
  const form = event.target.closest?.('.task-outline-panel')
  if (form) rememberOutline(form)
})
app.addEventListener('change',event => {
  const form = event.target.closest?.('.task-outline-panel')
  if (!form) return
  if (event.target.name === 'priority') {
    const value = event.target.closest('.task-priority')?.querySelector('.priority-value')
    if (value) value.textContent = priorityName(event.target.value)
  }
  rememberOutline(form)
})
app.addEventListener('click',event => {
  const toggle = event.target.closest('[data-outline-toggle]')
  if (toggle) return toggleOutline(toggle.dataset.outlineToggle)
  const form = event.target.closest('.task-outline-panel')
  if (!form) return
  const jump = event.target.closest('[data-jump]')
  if (jump) {
    const key = jump.dataset.jump
    const target = form.querySelector(key === 'team-notes' ? key : '.' + key)
    if (!target) return
    target.tabIndex = -1
    target.focus({ preventScroll:true })
    target.scrollIntoView({ block:'start',behavior:reducedMotion.matches ? 'instant' : 'smooth' })
    return
  }
  if (event.target.closest('[data-outline-cancel]')) {
    if (form.dataset.dirty && !confirm('¿Descartar los cambios de esta tarea?')) return
    delete form.dataset.dirty
    toggleOutline(form.dataset.outlineForm)
    return
  }
  // Los selectores de estado, formato y fecha cambian campos ocultos: se recuerdan después del clic.
  if (event.target.closest('[data-task-option],[data-clear-link],.date-popover')) setTimeout(() => form.isConnected && rememberOutline(form))
})
app.addEventListener('submit',event => {
  const form = event.target.closest('.task-outline-panel')
  if (!form) return
  event.preventDefault()
  if (!form.hasAttribute('aria-busy')) saveOutline(form).finally(() => form.removeAttribute('aria-busy'))
})
app.addEventListener('keydown',event => {
  const form = event.target.closest?.('.task-outline-panel')
  if (!form) return
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); form.requestSubmit() }
  else if (event.key === 'Escape' && !event.target.closest('[popover]') && !event.defaultPrevented) {
    event.preventDefault()
    form.querySelector('[data-outline-cancel]').click()
  }
})

const monthAbbreviation = new Intl.DateTimeFormat('es',{ month:'short',timeZone:'UTC' })

function brandFilterChoice(value, label, selected, short = label) {
  return `<button type="button" data-filter-value="${esc(value)}" aria-label="${esc(label)}" aria-pressed="${value === selected}">
    <span>${esc(short)}</span>${short === label ? menuIcon('check') : ''}
  </button>`
}

function renderBrandMonthFilter(entries, selected) {
  const months = new Map(entries.filter(([month]) => monthPattern.test(month)))
  const years = [...new Set([...months.keys()].map(month => month.slice(0,4)))].sort()
  const year = (monthPattern.test(selected) ? selected : currentMonth()).slice(0,4)
  return `<header class="date-popover-head">
    <button type="button" class="icon-btn" data-year-step="-1" aria-label="Año anterior">${menuIcon('left')}</button>
    <strong aria-live="polite">${year}</strong>
    <button type="button" class="icon-btn" data-year-step="1" aria-label="Año siguiente">${menuIcon('right')}</button>
  </header>
  ${years.map(entry => `<div class="brand-month-grid" data-filter-year="${entry}" ${entry === year ? '' : 'hidden'}>
    ${Array.from({ length:12 },(_,index) => {
      const month = offsetMonth(entry + '-01',index)
      const short = monthAbbreviation.format(calendarObject(month + '-01')).replace(/\.$/,'')
      return months.has(month) ? brandFilterChoice(month,months.get(month),selected,short) :
        `<button type="button" disabled aria-label="${monthLabel(month)}">${short}</button>`
    }).join('')}
  </div>`).join('')}
  <div class="brand-month-shortcuts">
    ${entries.filter(([value]) => !months.has(value)).map(([value,label]) => brandFilterChoice(value,label,selected)).join('')}
  </div>
  <footer class="date-popover-actions">
    <button class="btn" type="button" data-filter-command="cancel">Cancelar</button>
    <button class="btn primary" type="button" data-filter-command="apply">Elegir mes</button>
  </footer>`
}

function renderBrandFilter(id, label, entries, selected) {
  const isMonth = id === 'brandMonth'
  const active = entries.find(([value]) => value === selected) ?? entries[0]
  const shortMonth = isMonth && monthPattern.test(active[0]) ?
    monthAbbreviation.format(calendarObject(active[0] + '-01')) + ' ' + active[0].slice(0,4) : ''
  return `<div class="brand-filter">
    <button class="brand-filter-toggle" id="${id}" type="button" data-brand-filter="${esc(active[0])}"
      aria-label="${esc(label + ': ' + active[1])}" aria-haspopup="dialog" aria-controls="${id}-panel" aria-expanded="false">
      <span>${esc(active[1])}</span>${shortMonth ? `<span class="short-month">${esc(shortMonth)}</span>` : ''}${menuIcon('chevron')}
    </button>
    <div id="${id}-panel" class="brand-filter-panel ${isMonth ? 'date-popover' : 'brand-filter-list'}"
      popover="auto" role="dialog" aria-label="${esc(label)}">
      ${isMonth ? renderBrandMonthFilter(entries,active[0]) : entries.map(([value,text]) => brandFilterChoice(value,text,active[0])).join('')}
    </div>
  </div>`
}

function renderBrandTasks(brand) {
  const projects = state.projects.filter(project => brandKey(project.brand) === brand.key)
  const month = brandMonth()
  const profile = state.brandProfiles?.find(entry => entry.key === brand.key)
  const photo = workspaceImage(profile?.photo)
  const cover = workspaceImage(profile?.cover)
  const brandTasks = tasksForBrand(state,brand.key)
  const monthlyTasks = tasksInBrandMonth(brandTasks,month)
  const tasks = filteredBrandTasks(monthlyTasks)
  const me = myPerson()
  const mine = me && personFilter === me.id && brandStatusFilter === 'pending'
  const filterCount = [personFilter,projectFilter,brandStatusFilter,brandSort !== 'original'].filter(Boolean).length
  const { stats } = brandSummary(monthlyTasks,localDay())
  const coverMonth = monthPattern.test(month) ? monthLabel(month).replace(/^./,c => c.toUpperCase()) : month === 'undated' ? 'Sin mes' : 'Todos los meses'
  return `<section class="brand-board">
    <div class="brand-cover brand-banner${compactBrand ? ' compact-brand' : ''}" style="${brandTone(brand.key)}">
      ${brandArtwork(brand.key,cover,profile?.coverFrame)}
      <div class="brand-banner-tools">
        <button type="button" data-action="nav" data-id="brands" aria-label="Volver a Marcas">${menuIcon('chevron')}Marcas</button>
        ${cover ? `<button type="button" popovertarget="cover-tools" aria-haspopup="dialog">${menuIcon('image')}Portada${menuIcon('chevron')}</button>` : `<button type="button" data-action="brand-cover-upload">${menuIcon('image')}Añadir portada</button>`}
        <input type="file" accept="image/*" id="brandCover" hidden>
      </div>
      <div class="brand-banner-main">
        <button type="button" class="brand-logo-edit" data-action="brand-photo" aria-label="${photo ? 'Cambiar' : 'Subir'} foto de la marca">
          ${brandLogo(brand.name,photo)}${menuIcon('camera')}
        </button>
        <input type="file" accept="image/*" id="brandPhoto" hidden>
        <div class="brand-banner-title">
          <div><h1>${esc(brand.name)}</h1><button type="button" data-action="rename-brand" aria-label="Cambiar nombre de la marca" title="Cambiar nombre de la marca">${menuIcon('edit')}</button>
            <button type="button" data-action="toggle-brand-summary" aria-label="Portada y resumen de marca" title="Portada y resumen de marca" aria-expanded="${!compactBrand}">${menuIcon('chevron')}</button>
          </div>
          <p>${projects.length} ${projects.length === 1 ? 'proyecto' : 'proyectos'} <span>${menuIcon('calendar')}${esc(coverMonth)}</span></p>
        </div>
        ${stats}
      </div>
    </div>
    ${cover ? `
      <div id="cover-tools" class="tab-menu" popover role="dialog" aria-label="Editar portada">
        <button type="button" class="tab-menu-item" data-action="brand-cover-upload">${menuIcon('image')}Cambiar portada</button>
        <button type="button" class="tab-menu-item" data-action="brand-cover-adjust">${menuIcon('appearance')}Ajustar portada</button>
        <button type="button" class="tab-menu-item" data-action="brand-cover-remove">${menuIcon('trash')}Quitar portada</button>
      </div>` : ''}
    <div class="brand-board-head">
      <div><h2>Tareas</h2><p aria-live="polite"><span class="brand-board-count">${brandTaskCount(tasks)}</span><span class="brand-help"> · ${brandLayout === 'table' ? 'Selecciona una celda para editar.' : 'Cambia el estado o abre la tarea para editarla.'}</span></p></div>
      <div class="brand-shortcuts">
        ${me ? `<button type="button" data-action="my-pending" aria-pressed="${mine}" title="Mis tareas sin completar en este mes">${menuIcon('check')}Mis pendientes</button>` : ''}
        <button type="button" data-action="reset-brand-filters" ${filterCount || brandSearch ? '' : 'hidden'}>${menuIcon('close')}Limpiar filtros</button>
      </div>
    </div>
    <div class="brand-workspace">
      <nav class="brand-views" aria-label="Vistas de la marca">
        ${[['list','Lista','page'],['table','Tabla','menu']].map(([id,label,icon]) => brandLayout === id
          ? `<span class="brand-view-current" aria-current="page">${menuIcon(icon)} ${label}</span>`
          : `<button type="button" data-action="brand-layout" data-id="${id}">${menuIcon(icon)} ${label}</button>`).join('')}
        <button type="button" data-action="brand-timeline" data-id="${esc(brand.key)}">${menuIcon('timeline')} Cronograma</button>
      </nav>
      <div class="brand-toolbar">
        <div class="brand-toolbar-main">
          <button class="btn primary" data-action="new-task">${menuIcon('plus')} Nueva tarea</button>
          <label class="brand-task-search">${menuIcon('search')}<input type="search" enterkeyhint="search" id="brandSearch" aria-label="Buscar tareas" placeholder="Buscar" value="${esc(brandSearch)}" autocomplete="off"></label>
        </div>
        <div class="filters brand-task-filters">
          ${renderBrandFilter('brandMonth','Mes del tablero',monthOptions(brandTasks,month,brand.key),month)}
          <button type="button" class="brand-tools-toggle" aria-controls="brand-tools brand-actions" aria-expanded="${brandToolsOpen}">
            ${menuIcon('filters')}Filtros y más${filterCount ? ' (' + filterCount + ')' : ''}
          </button>
          <div id="brand-tools">
          ${renderBrandFilter('personFilter','Filtrar por responsable',entities(state.people,'Responsables'),personFilter)}
          ${renderBrandFilter('projectFilter','Filtrar por proyecto',entities(projects,'Proyectos'),projectFilter)}
          ${renderBrandFilter('brandStatus','Filtrar por estado',[['','Estados'],['pending','Sin completar'],...statusPairs()],brandStatusFilter)}
          ${renderBrandFilter('brandSort','Ordenar tareas',[['original','Ordenar'],['due','Por entrega'],['publishOn','Por publicación'],['title','Por nombre']],brandSort)}
          </div>
        </div>
        <div class="brand-toolbar-actions" id="brand-actions">
          <button class="btn" type="button" popovertarget="brand-more-tools" aria-haspopup="menu">${menuIcon('more')}Más opciones</button>
          <div id="brand-more-tools" class="tab-menu" popover role="menu" aria-label="Más opciones">
            <button type="button" class="tab-menu-item" role="menuitem" data-action="duplicate-month" ${monthPattern.test(month) && monthlyTasks.length ? '' : 'disabled'}>${menuIcon('duplicate')}<span>Duplicar mes</span></button>
            <button type="button" class="tab-menu-item" role="menuitem" data-action="edit-field-labels">${menuIcon('edit')}<span>Editar nombres</span></button>
            <button type="button" class="tab-menu-item" role="menuitem" data-action="edit-labels">${menuIcon('label')}<span>Editar etiquetas</span></button>
            <button type="button" class="tab-menu-item" role="menuitem" data-action="edit-task-colors">${menuIcon('palette')}<span>Colores de etiquetas</span></button>
          </div>
        </div>
      </div>
      <div class="brand-task-groups">${renderBrandTaskGroups(tasks,brand,month)}</div>
    </div>
  </section>`
}

const inlineFields = {
  description:'Descripción',
  title:'Nombre de la tarea', due:'Fecha de entrega', publishOn:'Fecha de publicación',
  status:'Estado', format:'Formato', copy:'Texto o copy', references:'Recursos referentes',
  people:'Responsables', project:'Proyecto', priority:'Prioridad',
  postType:'Caption', notes:'Observaciones de la pieza', editLink:'Link de edición', resourceLink:'Link de recursos'
}
const summaryColumns = { title:'Tarea',status:'Estado',people:'Responsable',project:'Proyecto',due:'Fecha',priority:'Prioridad',
  postType:inlineFields.postType,editLink:inlineFields.editLink,resourceLink:inlineFields.resourceLink }
const shortTaskLabels = { due:'Entrega',publishOn:'Publicación',references:'Referentes',notes:'Observaciones' }
const taskFieldLabel = (key, fallback = inlineFields[key]) => state.taskFieldLabels?.[key] || fallback

function taskHeader(key,label) {
  const name = esc(taskFieldLabel(key,label))
  return `<button type="button" class="cell-trigger" data-action="edit-field-labels" data-id="${key}" aria-haspopup="dialog" title="${name} · Editar nombre de columna" aria-label="Editar nombre de columna: ${name}">${name}</button>`
}

function editFieldLabels(column) {
  const defaults = { ...inlineFields,planningMonth:'Mes del tablero',rowNumber:'N.º' }
  const fields = route === 'home' ? { ...defaults,...summaryColumns } : defaults
  const single = Object.hasOwn(fields,column)
  const keys = single ? [column] : Object.keys(fields)
  const inputs = keys.map(key => field(fields[key],key,taskFieldLabel(key,fields[key]),`maxlength="48" placeholder="${esc(fields[key])}"`))
  const form = editForm(single ? 'Editar nombre de columna' : 'Editar nombres',
    single ? inputs[0] : `<div class="task-editor-grid">${inputs.join('')}</div>`,values => {
    const changed = keys.filter(key => values[key] !== taskFieldLabel(key,fields[key]))
    if (!changed.length) return true
    return change(data => {
      const labels = data.taskFieldLabels ??= {}
      for (const key of changed) {
        if (!values[key] || values[key] === fields[key]) delete labels[key]
        else labels[key] = values[key]
      }
    })
  },null,single ? 'Guardar nombre' : 'Guardar nombres')
  if (single) form.querySelector('input').select()
}

const taskLabelFields = ['status','format','project','priority']
// Textos largos: se muestran resumidos en la tabla y se leen o editan en una ventana flotante.
const taskLinkFields = ['editLink','resourceLink']
const taskTextFields = ['description','copy','notes','references','postType',...taskLinkFields]
const priorities = [['Baja','Baja'],['Media','Media'],['Alta','Alta']]
// Las prioridades guardan siempre Baja/Media/Alta; aquí solo cambia el nombre que se ve y el orden.
const priorityName = (id,data = state) => data?.taskPriorityNames?.[id] || id
function priorityPairs(data = state) {
  const order = Array.isArray(data?.taskPriorityOrder) ? data.taskPriorityOrder : []
  const rank = id => order.includes(id) ? order.indexOf(id) : order.length
  return priorities.map(([id],index) => [id,priorityName(id,data),index]).sort((a,b) => rank(a[0]) - rank(b[0]) || a[2] - b[2]).map(([id,name]) => [id,name])
}
let inlineEdit

function taskCell(task, key, content, extra = '', separate = '') {
  const label = 'Editar ' + taskFieldLabel(key).toLocaleLowerCase('es') + (key === 'people' ? ': ' + assigneeNames(task) : '')
  return `<td role="cell" data-task-field="${key}" data-task-label="${esc(taskFieldLabel(key))}"${shortTaskLabels[key] ? ` data-task-short="${esc(taskFieldLabel(key,shortTaskLabels[key]))}"` : ''} class="task-cell ${extra}"><div class="task-cell-view">
    <button class="cell-trigger" type="button" data-inline-task="${esc(task.id)}" data-inline-field="${key}" title="${esc(label)}" aria-label="${esc(label)}" ${taskLabelFields.includes(key) || taskTextFields.includes(key) ? 'aria-haspopup="dialog" aria-expanded="false"' : ''}>${content}</button>
    ${separate}
  </div></td>`
}

const taskDetails = task => `<button class="icon-btn task-details" type="button" data-action="task-options" aria-controls="task-options" aria-expanded="false" data-id="${esc(task.id)}" aria-label="Más opciones de ${esc(task.title)}">${menuIcon('more')}</button>`
const taskStatus = (task,choices = statusOptions(state)) => taskPill('status',nameBy(choices,task.statusOption || task.status) ??
  { id:task.status,stage:task.status,name:statusLabel(task.status) })
const taskFormat = task => taskPill('format',{ id:task.format || '',name:task.format || 'Sin formato' })

function inlineControl(task, key) {
  const label = taskFieldLabel(key)
  switch (key) {
    case 'people':
      return `<fieldset class="task-assignees"><legend>${esc(label)}</legend>
        ${state.people.map(person => `<label class="assignee-pick"><input type="checkbox" name="people" value="${esc(person.id)}" ${assigneeIds(task).includes(person.id) ? 'checked' : ''}>${avatar(person,true)}<span>${esc(person.name)}</span></label>`).join('') || '<small>Añade integrantes en Equipo.</small>'}
      </fieldset>`
    case 'status':
    case 'format':
    case 'project':
    case 'priority': return taskChoices(key,task,undefined,true)
    case 'editLink':
    case 'resourceLink': return taskLinkField(task,key)
    case 'description':
    case 'postType':
    case 'copy': return taskCopyField(key,task[key],'cell')
    case 'notes':
    case 'references': return area(label,key,task[key])
    case 'due':
    case 'publishOn': return dateField(label,key,task[key])
    case 'title': return field(label,key,task[key],'required maxlength="150"')
    default: return field(label,key,task[key],'maxlength="60"')
  }
}

function inlineValue(form, key) {
  const data = new FormData(form)
  if (key === 'status' || key === 'format') return readTaskChoice(data,key)
  return key === 'people' ? data.getAll(key) : data.get(key).trim()
}
function hasInlineDraft() {
  return inlineEdit && (inlineEdit.busy || JSON.stringify(inlineValue(inlineEdit.form,inlineEdit.key)) !== inlineEdit.initial)
}
function closeInlineEdit(restoreFocus = true) {
  const { form, button, cleanup } = inlineEdit
  inlineEdit = null
  cleanup?.()
  form.querySelector('.date-popover:popover-open')?.hidePopover()
  form.remove()
  button.parentElement.hidden = false
  if (restoreFocus) button.focus({ preventScroll:true })
}
const dateDisplay = date => date ? date.split('-').reverse().join('/') : 'dd/mm/aaaa'

function dateField(label, name, value = '', required = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(calendarObject(value).getTime()) ||
      calendarISO(calendarObject(value)) !== value) value = ''
  return `<div class="date-field">
    <span>${esc(label)}</span>
    <input type="hidden" name="${name}" value="${esc(value)}">
    <button type="button" class="date-field-toggle" data-date-toggle aria-haspopup="dialog" aria-expanded="false"
      aria-label="${esc(label)}: ${value ? dateDisplay(value) : 'Sin fecha'}">
      <span>${dateDisplay(value)}</span>${menuIcon('calendar')}
    </button>
    <div class="date-popover" popover="auto" role="dialog" aria-label="${esc(label)}" ${required ? 'data-date-required' : ''}></div>
  </div>`
}

function toggleDatePicker(trigger) {
  const field = trigger.closest('.date-field')
  const input = field.querySelector('input')
  const picker = field.querySelector('.date-popover')
  if (picker.matches(':popover-open')) {
    picker.hidePopover()
    return
  }

  const label = field.firstElementChild.textContent
  const today = calendarToday()
  let date = input.value
  let focusedDay = date || today
  let month = focusedDay.slice(0,7)
  const required = picker.hasAttribute('data-date-required')
  const position = () => positionTaskPicker(picker,trigger)
  const controller = new AbortController()

  function draw() {
    picker.innerHTML = `<header class="date-popover-head">
      <button type="button" class="icon-btn" data-date-step="-1" aria-label="Mes anterior">${menuIcon('left')}</button>
      <strong aria-live="polite">${monthLabel(month)}</strong>
      <button type="button" class="icon-btn" data-date-step="1" aria-label="Mes siguiente">${menuIcon('right')}</button>
    </header>
    <div class="cal-mini-grid">
      ${['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(day => `<span>${day}</span>`).join('')}
      ${monthDays(month + '-01').map(day => `<button type="button" data-date-day="${day}" tabindex="${day === focusedDay ? 0 : -1}"
        aria-label="${calendarFormat(day,{ dateStyle:'full' })}" aria-pressed="${day === date}"
        ${day === today ? 'aria-current="date"' : ''}
        class="${day === date ? 'cal-picked' : ''} ${day === today ? 'cal-today' : ''} ${day.slice(0,7) !== month ? 'cal-outside' : ''}">${Number(day.slice(8))}</button>`).join('')}
    </div>
    <div class="date-popover-shortcuts">
      <button type="button" class="btn" data-date-command="today">Hoy</button>
      ${required ? '' : '<button type="button" class="btn" data-date-command="clear">Borrar</button>'}
    </div>
    <footer class="date-popover-actions">
      <button type="button" class="btn" data-date-command="cancel">Cancelar</button>
      <button type="button" class="btn primary" data-date-command="apply" ${!date && !input.value ? 'disabled' : ''}>${date || !input.value ? 'Elegir fecha' : 'Quitar fecha'}</button>
    </footer>`
  }

  const focusDay = () => picker.querySelector('[tabindex="0"]')?.focus({ preventScroll:true })
  function showDay(day) {
    focusedDay = day
    month = day.slice(0,7)
    draw()
    position()
    focusDay()
  }
  function close() {
    picker.hidePopover()
    trigger.focus({ preventScroll:true })
  }

  picker.onclick = event => {
    const button = event.target.closest('button')
    if (!button) return
    const { dateDay,dateStep,dateCommand } = button.dataset
    if (dateStep) {
      month = offsetMonth(month,Number(dateStep))
      focusedDay = month + '-01'
      draw()
      position()
      picker.querySelector(`[data-date-step="${dateStep}"]`).focus()
      return
    }
    switch (dateCommand) {
      case 'cancel': close(); return
      case 'apply':
        input.value = date
        trigger.querySelector('span').textContent = dateDisplay(date)
        trigger.setAttribute('aria-label', label + ': ' + (date ? dateDisplay(date) : 'Sin fecha'))
        input.dispatchEvent(new Event('input',{ bubbles:true }))
        close()
        return
      case 'today': date = today; break
      case 'clear': date = ''; break
      default: date = dateDay
    }
    showDay(date || focusedDay)
  }

  picker.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    const day = event.target.dataset.dateDay
    const step = { ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7 }[event.key]
    if (!day || !step) return
    event.preventDefault()
    showDay(calendarShift(day,step))
  }

  draw()
  picker.showPopover({ source:trigger })
  trigger.setAttribute('aria-expanded','true')
  picker.addEventListener('beforetoggle', event => {
    if (event.newState !== 'closed') return
    trigger.setAttribute('aria-expanded','false')
    controller.abort()
  },{ signal:controller.signal })
  window.addEventListener('resize',position,{ signal:controller.signal })
  document.addEventListener('scroll',event => {
    if (!picker.contains(event.target)) position()
  },{ capture:true,passive:true,signal:controller.signal })
  position()
  focusDay()
}

function openInlineEdit(button) {
  if (hasInlineDraft()) {
    notify('Guarda o cancela la edición de la celda antes de continuar.')
    return
  }
  if (inlineEdit) closeInlineEdit()
  const key = button.dataset.inlineField
  const task = nameBy(state.tasks,button.dataset.inlineTask)
  if (!task || !Object.hasOwn(inlineFields,key)) return
  const cell = button.closest('td')
  const form = document.createElement('form')
  const textPanel = taskTextFields.includes(key)
  const floating = taskLabelFields.includes(key) || textPanel
  form.className = textPanel ? 'inline-task-form task-picker task-text-panel' : floating ? 'inline-task-form task-picker' : 'inline-task-form'
  if (floating) {
    form.setAttribute('popover','manual')
    form.setAttribute('role','dialog')
    form.setAttribute('aria-label','Editar ' + taskFieldLabel(key).toLocaleLowerCase('es'))
  }
  const autoSave = key === 'title'
  form.innerHTML = (textPanel ? `<small class="task-text-task">${esc(task.title)}</small>` : '') + inlineControl(task,key) + (autoSave ? '' :
    '<div class="inline-task-actions"><button type="submit" class="btn primary">Guardar</button><button type="button" class="btn" data-inline-cancel>Cancelar</button></div>')
  button.parentElement.hidden = !floating
  cell.append(form)
  const edit = { form, button, key, initial:JSON.stringify(inlineValue(form,key)), busy:false }
  inlineEdit = edit
  if (floating) {
    form.showPopover({ source:button })
    const position = () => textPanel ? positionTextPanel(form,button) : positionTaskPicker(form,button)
    const controller = new AbortController()
    const observer = new ResizeObserver(position)
    observer.observe(form)
    window.addEventListener('resize',position,{ signal:controller.signal })
    document.addEventListener('scroll',position,{ capture:true,passive:true,signal:controller.signal })
    button.setAttribute('aria-expanded','true')
    edit.cleanup = () => {
      observer.disconnect()
      controller.abort()
      button.setAttribute('aria-expanded','false')
    }
    position()
  }
  const cancel = form.querySelector('[data-inline-cancel]')
  if (cancel) cancel.onclick = () => closeInlineEdit()
  let leaving = false
  if (autoSave) {
    const input = form.elements.title
    input.addEventListener('blur', () => {
      if (inlineEdit !== edit || edit.busy) return
      leaving = true
      if (!input.value.trim()) {
        closeInlineEdit(false)
        notify('El nombre de la tarea no puede quedar vacío.')
      } else form.requestSubmit()
    })
  }
  form.onkeydown = event => {
    // Ctrl/Cmd + Enter guarda el texto sin tener que buscar el botón.
    if (textPanel && event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      form.requestSubmit()
      return
    }
    if (event.key === 'Escape' && !edit.busy && !form.querySelector(':popover-open')) {
      event.stopPropagation()
      closeInlineEdit()
    }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    if (saving || edit.busy) return
    const value = inlineValue(form,key)
    if (key === 'title' && !value) {
      notify('Escribe un nombre para la tarea.')
      return
    }
    if (taskLinkFields.includes(key) && !validTaskLink(value)) return
    if (JSON.stringify(value) === edit.initial) {
      closeInlineEdit(!leaving)
      return
    }
    edit.busy = true
    const table = cell.closest('.table-wrap')
    const wraps = [...app.querySelectorAll('.table-wrap')]
    const scrollLeft = table?.scrollLeft || 0
    const tableIndex = wraps.indexOf(table)
    const controls = [...form.elements]
    controls.forEach(control => { control.disabled = true })
    const saved = await change(data => {
      const current = nameBy(data.tasks,task.id)
      if (!current) throw Error('La tarea fue eliminada.')
      if (key === 'status' || key === 'format') applyTaskChoice(data,current,key,value)
      else current[key] = value
      if (key === 'people') current.person = value[0] || ''
    })
    if (!saved) {
      controls.forEach(control => { control.disabled = false })
      edit.busy = false
      form.querySelector('[aria-pressed="true"],input:not([type=hidden]),select,textarea')?.focus({ preventScroll:true })
      return
    }
    const newTable = app.querySelectorAll('.table-wrap')[tableIndex]
    if (newTable) {
      newTable.scrollLeft = scrollLeft
      if (!leaving) newTable.querySelector(`[data-inline-task="${CSS.escape(task.id)}"][data-inline-field="${key}"]`)?.focus({ preventScroll:true })
    }
    notify('Tarea actualizada.')
  }
  const focusTarget = form.querySelector('[aria-pressed="true"],input:checked') || form.querySelector('input:not([type=hidden]),select,textarea,button:not([data-copy-field])')
  if (!floating && cell.closest('.brand-table')) form.scrollIntoView({ block:'nearest',inline:'nearest',behavior:'instant' })
  focusTarget.focus({ preventScroll:true })
  // En la ventana de texto el cursor queda al final, listo para seguir escribiendo.
  if (textPanel && focusTarget.matches('textarea')) focusTarget.setSelectionRange(focusTarget.value.length,focusTarget.value.length)
  if (focusTarget.matches('[data-date-toggle]')) toggleDatePicker(focusTarget)
}

function taskResourceFields(task) {
  return `<section class="task-resource-group" aria-label="Recursos y enlaces">
    <h3>${menuIcon('link')}Recursos y enlaces</h3>
    <div class="field-stack">
      ${area(taskFieldLabel('references'),'references',task?.references,'placeholder="Un enlace o recurso por línea"')}
      ${linkPreview('references',task?.references)}
    </div>
    ${taskLinkFields.map(key => `<div class="field-stack">${taskLinkField(task,key)}${linkPreview(key,task?.[key])}</div>`).join('')}
  </section>`
}

function taskLinkField(task,key) {
  const label = taskFieldLabel(key)
  return `<div class="link-editor">
    ${field(label,key,task?.[key],'type="url" placeholder="https://…"')}
    <button type="button" class="link-trash" data-clear-link="${key}" aria-label="Quitar enlace de ${esc(label)}" title="Quitar enlace">${menuIcon('trash')}</button>
  </div>`
}

function validTaskLink(value) {
  if (!value || safeHttpUrl(value)) return true
  notify('Usa un enlace que empiece por https:// o http://.','error')
  return false
}

const linkServices = {
  'github.com':['GitHub','github'], 'github.io':['GitHub','github'],
  'drive.google.com':['Drive','googledrive'], 'drive.google':['Drive','googledrive'],
  'photos.google.com':['Fotos','googlephotos'], 'photos.app.goo.gl':['Fotos','googlephotos'],
  'forms.gle':['Forms','googleforms'], 'google.com':['Google','google'],
  'canva.com':['Canva','canva'], 'figma.com':['Figma','figma'],
  'dropbox.com':['Dropbox','dropbox'], 'dropboxusercontent.com':['Dropbox','dropbox'],
  '1drv.ms':['OneDrive','onedrive'], 'onedrive.live.com':['OneDrive','onedrive'],
  'sharepoint.com':['SharePoint','sharepoint'], 'adobe.com':['Adobe','adobe'],
  'wetransfer.com':['WeTransfer','wetransfer'], 'we.tl':['WeTransfer','wetransfer'],
  'notion.so':['Notion','notion'], 'notion.site':['Notion','notion'],
  'youtube.com':['YouTube','youtube'], 'youtu.be':['YouTube','youtube'],
  'instagram.com':['Instagram','instagram'], 'facebook.com':['Facebook','facebook'],
  'tiktok.com':['TikTok','tiktok'], 'pinterest.com':['Pinterest','pinterest'], 'pin.it':['Pinterest','pinterest'],
  'behance.net':['Behance','behance'], 'trello.com':['Trello','trello'],
  'wa.me':['WhatsApp','whatsapp'], 'whatsapp.com':['WhatsApp','whatsapp']
}
const googleFiles = {
  spreadsheets:['Sheets','googlesheets'], presentation:['Slides','googleslides'], forms:['Forms','googleforms']
}
function taskLink(url,label) {
  const { hostname,pathname } = new URL(url)
  const host = hostname.replace(/^www\./,'').replace(/\.$/,'')
  let domain = host
  while (domain.includes('.') && !Object.hasOwn(linkServices,domain)) domain = domain.slice(domain.indexOf('.') + 1)
  const kind = pathname.split('/')[1]
  const [name,icon] = host === 'docs.google.com'
    ? (Object.hasOwn(googleFiles,kind) ? googleFiles[kind] : ['Docs','googledocs'])
    : Object.hasOwn(linkServices,domain) ? linkServices[domain] : [host,null]
  const logo = icon ? `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#service-${icon}"/></svg>` : menuIcon('link')
  return `<a class="task-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(url)}" aria-label="Abrir ${esc(label)} en ${esc(name)}">${logo}<span>${esc(name)}</span></a>`
}

// Vista previa de enlaces: al escribir o pegar un link se ve el logo de la página (Drive, Figma, Canva…).
function linkChips(text) {
  const urls = [...new Set((String(text || '').match(/https?:\/\/[^\s<>"']+/gi) || []).map(url => safeHttpUrl(url.replace(/[),.;]+$/,''))).filter(Boolean))]
  return urls.slice(0,8).map(url => taskLink(url,'enlace')).join('')
}
const linkPreview = (name,text) => `<div class="link-preview" data-link-preview="${name}" aria-live="polite">${linkChips(text)}</div>`
document.addEventListener('input',event => {
  const field = event.target
  if (!field.name || !field.form) return
  const preview = field.form.querySelector(`[data-link-preview="${CSS.escape(field.name)}"]`)
  if (preview) preview.innerHTML = linkChips(field.value)
})

function linkTrash(key,index = '') {
  const label = esc(taskFieldLabel(key))
  return `<button type="button" class="link-trash" data-action="remove-link" data-index="${index}" aria-label="Eliminar enlace de ${label}" title="Eliminar enlace">${menuIcon('trash')}</button>`
}

async function removeTaskLink(button) {
  const cell = button.closest('[data-task-field]')
  const key = cell.dataset.taskField
  const taskId = cell.querySelector('[data-inline-task]').dataset.inlineTask
  const url = button.previousElementSibling.href
  if (!confirm(`¿Eliminar este enlace de «${taskFieldLabel(key)}»? Se conservará la tarea.`)) return
  const table = cell.closest('.table-wrap')
  const index = [...app.querySelectorAll('.table-wrap')].indexOf(table)
  const scrollLeft = table.scrollLeft
  const saved = await change(data => {
    const task = nameBy(data.tasks,taskId)
    const lines = String(task?.[key] || '').split('\n')
    const line = Number(button.dataset.index)
    if (!task || safeHttpUrl(lines[line]?.trim()) !== url) {
      throw Object.assign(Error('El enlace ya cambió. Revisa la tarea antes de eliminarlo.'),{ spanish:true })
    }
    lines.splice(line,1)
    task[key] = lines.join('\n')
  })
  if (!saved) return
  const updated = app.querySelectorAll('.table-wrap')[index]
  if (updated) {
    updated.scrollLeft = scrollLeft
    updated.querySelector(`[data-inline-task="${CSS.escape(taskId)}"][data-inline-field="${key}"]`)?.focus({ preventScroll:true })
  }
  notify('Enlace eliminado.')
}

function taskLinkCell(task,key) {
  const url = task[key] && safeHttpUrl(task[key])
  return taskCell(task,key,url ? menuIcon('edit') : '—',url ? 'task-link-cell' : '',url ? taskLink(url,taskFieldLabel(key)) + linkTrash(key) : '')
}

const brandColumns = [
  'rowNumber','title','description','postType','copy','notes',
  'status','format','priority','due','publishOn','people','teamNotes',
  'references',...taskLinkFields
]

function renderBrandTable(tasks,label,lazy) {
  const today = localDay()
  const headers = brandColumns.map(key => {
    const heading = key === 'teamNotes' ? 'Observación de tarea' : taskHeader(key,key === 'rowNumber' ? 'N.º' : inlineFields[key])
    return `<th scope="col" data-task-field="${key}">${heading}</th>`
  }).join('')
  const row = (task,index) => `<tr class="${taskStateClasses(task)}">${brandColumns.map(key => {
    switch (key) {
      case 'rowNumber': return `<td data-task-field="rowNumber">${index + 1}</td>`
      case 'title': return taskCell(task,key,esc(task.title),'task-title-cell',taskDetails(task))
      case 'status': return taskCell(task,key,taskStatus(task))
      case 'format': return taskCell(task,key,taskFormat(task))
      case 'priority': return taskCell(task,key,priorityTag(task))
      case 'due': return taskCell(task,key,dateLabel(task.due),isOverdue(task,today) ? 'delivery-late' : '')
      case 'publishOn': return taskCell(task,key,dateLabel(task.publishOn))
      case 'people': return taskCell(task,key,taskPeople(task))
      case 'teamNotes': return `<td data-task-field="teamNotes"><button type="button" class="btn"
        data-action="task-team-notes" data-id="${esc(task.id)}" aria-haspopup="dialog"
        aria-label="Abrir observación de tarea de ${esc(task.title)}">${menuIcon('chat')} Abrir</button></td>`
      case 'references': return brandResourceCell(task)
      default: return taskLinkFields.includes(key) ? taskLinkCell(task,key) :
        taskCell(task,key,task[key] ? `<span class="cell-clamp">${esc(task[key])}</span>` : '—','brand-copy')
    }
  }).join('')}</tr>`
  return `<div class="table-wrap task-list-table brand-table" tabindex="0" role="region" aria-label="Tabla de tareas por marca: ${esc(label)}">
    <table><thead><tr>${headers}</tr></thead><tbody>${deferRows(tasks,row,lazy)}</tbody></table>
  </div>`
}

function brandResourceCell(task) {
  const resourceLines = (task.references || '').split('\n')
  const resources = task.references?.trim() ? `<ul class="brand-references">${resourceLines.map((text,index) => {
    const line = text.trim()
    if (!line) return ''
    const url = safeHttpUrl(line)
    return `<li>${url ? taskLink(url,taskFieldLabel('references')) + linkTrash('references',index) : esc(line)}</li>`
  }).join('')}</ul>` : ''
  return taskCell(task,'references',resources ? menuIcon('edit') : '—',resources ? 'resource-cell task-link-cell' : 'resource-cell',resources)
}

const projectTag = task => {
  const project = nameBy(state.projects, task.project)
  return taskPill('project',project || { id:'',name:'Sin proyecto' })
}
const priorityTag = task => taskPill('priority',{ id:task.priority || '',name:task.priority ? priorityName(task.priority) : 'Sin prioridad' })
// Listas largas: se dibujan las primeras filas al instante y el resto justo después, en pequeños bloques.
const deferredRows = new Map()
let deferredSeq = 0
function deferRows(rows, renderRow, lazy) {
  const first = lazy ? 0 : (liteDevice || mobileLayout.matches ? 12 : 24)
  if (!lazy && rows.length <= first + 8) return rows.map(renderRow).join('')
  const id = ++deferredSeq
  deferredRows.set(id,{ rows,renderRow,offset:first })
  return rows.slice(0,first).map(renderRow).join('') + `<tr hidden data-defer-rows="${id}"></tr>`
}
// Una cola por vista. Las tablas cerradas esperan a que se abran.
// El tiempo real de cada lote determina cuántas filas preparar en el siguiente.
function flushDeferredRows(root = app) {
  const queue = []
  let scheduled = false
  let batch = liteDevice || mobileLayout.matches ? 4 : 10
  function schedule() {
    if (scheduled || !queue.length) return
    scheduled = true
    if (window.requestIdleCallback) window.requestIdleCallback(step,{ timeout:100 })
    else setTimeout(step,24)
  }
  function step() {
    scheduled = false
    const job = queue.shift()
    const { marker,details,rows,renderRow,offset } = job
    if (!marker.isConnected) return schedule()
    if (details && !details.open) {
      waitForOpen(job)
    } else {
      const start = performance.now()
      const end = Math.min(rows.length,offset + batch)
      marker.insertAdjacentHTML('beforebegin',rows.slice(offset,end).map((row,index) => renderRow(row,offset + index)).join(''))
      const elapsed = performance.now() - start
      if (elapsed > 5) batch = Math.max(1,Math.floor(batch / 2))
      else if (elapsed < 3) batch = Math.min(20,batch + 2)
      job.offset = end
      if (end < rows.length) queue.push(job)
      else marker.remove()
    }
    schedule()
  }
  function waitForOpen(job) {
    job.details.addEventListener('toggle',function opened() {
      if (!this.open) return
      this.removeEventListener('toggle',opened)
      queue.unshift(job)
      schedule()
    })
  }
  for (const marker of root.querySelectorAll('tr[data-defer-rows]')) {
    const id = Number(marker.dataset.deferRows)
    const job = deferredRows.get(id)
    deferredRows.delete(id)
    if (!job) { marker.remove(); continue }
    job.marker = marker
    job.details = marker.closest('.brand-week,.brand-month-group')
    if (job.details && !job.details.open) waitForOpen(job)
    else queue.push(job)
  }
  schedule()
}
function renderList(tasks, today, lazy = false) {
  return `<div class="table-wrap task-list-table"><table role="table"><thead role="rowgroup"><tr role="row">${Object.entries(summaryColumns).map(([key,label]) => `<th scope="col" role="columnheader" data-task-field="${key}">${taskHeader(key,label)}</th>`).join('')}</tr></thead><tbody role="rowgroup">
  ${deferRows(tasks,task => {
    const late = today && isOverdue(task,today)
    return `<tr role="row" class="${taskStateClasses(task)}">
      ${taskCell(task,'title',esc(task.title),'task-title-cell',taskDetails(task))}
      ${taskCell(task,'status',taskStatus(task))}
      ${taskCell(task,'people',taskPeople(task))}
      ${taskCell(task,'project',projectTag(task))}
      ${taskCell(task,'due',dateLabel(task.due) + (late ? ' <span class="late-label">Vencida</span>' : ''),late ? 'late-date' : '')}
      ${taskCell(task,'priority',priorityTag(task))}
      ${taskCell(task,'postType',esc(task.postType || '—'))}
      ${taskLinkFields.map(key => taskLinkCell(task,key)).join('')}
    </tr>`
  },lazy)}
  </tbody></table>${tasks.length ? '' : '<p class="empty">No hay tareas con estos filtros.</p>'}</div>`
}

let projectWeek = ''

function renderProjects() {
  const today = calendarToday()
  const projects = new Map(state.projects.map(project => [project.id,{ project,tasks:[],done:0 }]))
  const upcoming = []
  let total = 0
  let completed = 0
  for (const task of state.tasks) {
    const entry = projects.get(task.project)
    if (!entry) continue
    entry.tasks.push(task)
    total++
    if (task.status === 'done') {
      entry.done++
      completed++
    } else if (task.due && task.due >= today) upcoming.push({ task,project:entry.project })
  }
  const entries = [...projects.values()]
  const percent = total ? Math.round(completed / total * 100) : 0
  const summaries = [['Proyectos',entries.length,'projects'],['Tareas abiertas',total - completed,'clock'],['Completadas',completed,'check']]
  return `<section class="projects-page">
    <div class="intro"><div><h1>Proyectos</h1><p>Consulta el avance de cada proyecto.</p></div><button class="btn primary" data-action="new-project">${menuIcon('plus')} Nuevo proyecto</button></div>
    <div class="projects-layout">
      <div class="projects-main">
        <dl class="projects-stats">${summaries.map(([label,count,icon]) => `<div class="project-panel metric-tile"><dt>${menuIcon(icon)}${label}</dt><dd>${count}</dd></div>`).join('')}</dl>
        ${renderProjectActivity(entries,today)}
        <section class="project-panel" aria-labelledby="project-list-title">
          <h2 id="project-list-title">Lista de proyectos</h2>
          ${entries.length ? `<ul class="projects-list">${entries.map(({ project,tasks,done }) => `<li>
            <span class="project-list-icon ${esc(project.color)}">${menuIcon('projects')}</span>
            <div class="project-list-name"><strong>${esc(project.name)}</strong><small>${esc(project.brand || 'Sin marca')}</small></div>
            <div class="project-list-progress"><small>${done} de ${tasks.length} completadas</small><progress aria-label="Avance de ${esc(project.name)}" value="${done}" max="${tasks.length || 1}"></progress></div>
            <div class="item-actions"><button class="btn" data-action="project-tasks" data-id="${esc(project.id)}">Ver tareas ${menuIcon('chevron')}</button><button class="btn" data-action="edit-project" data-id="${esc(project.id)}">Editar</button></div>
          </li>`).join('')}</ul>` : '<p class="projects-empty">Aún no hay proyectos.</p>'}
        </section>
      </div>
      <aside class="projects-side" aria-label="Seguimiento de proyectos">
        <section class="project-panel projects-completion"><h2>Avance general</h2><strong>${progressDial(percent)}<span>${percent}<small>%</small></span></strong><p>${completed} de ${total} tareas completadas</p>
          <progress aria-label="Avance general" value="${percent}" max="100"></progress>
        </section>
        <section class="project-panel" aria-labelledby="project-deliveries-title"><h2 id="project-deliveries-title">Próximas entregas</h2>
          ${upcoming.length ? `<ul class="projects-deliveries">${upcoming.sort((a,b) => a.task.due.localeCompare(b.task.due)).slice(0,5).map(({ task,project }) => `<li>
            <button type="button" data-action="edit-task" data-id="${esc(task.id)}"><span class="project-list-icon ${esc(project.color)}">${menuIcon('calendar')}</span>
              <span><strong>${esc(task.title)}</strong><small>${esc(project.name)}</small></span><time datetime="${esc(task.due)}">${task.due === today ? 'Hoy' : dateLabel(task.due)}</time></button>
          </li>`).join('')}</ul>` : '<p class="projects-empty">No hay entregas próximas.</p>'}
        </section>
      </aside>
    </div>
  </section>`
}

function renderProjectActivity(entries,today) {
  const monday = projectWeek || weekStart(today)
  const days = Array.from({ length:7 },(_,index) => calendarShift(monday,index))
  return `<section class="project-panel" aria-labelledby="project-activity-title">
    <div class="project-activity-heading"><div><h2 id="project-activity-title">Entregas de la semana</h2><p>${dateLabel(monday)} – ${dateLabel(days.at(-1))}</p></div>
      <div class="project-week-controls">
        <button class="icon-btn" type="button" data-action="project-week" data-id="-1" aria-label="Semana anterior">${menuIcon('left')}</button>
        <button class="icon-btn" type="button" data-action="project-week" data-id="1" aria-label="Semana siguiente">${menuIcon('right')}</button>
      </div>
    </div>
    ${entries.length ? `<div class="project-activity-scroll"><table class="project-activity-table">
      <thead><tr><th scope="col">Proyecto</th>${days.map(day => `<th scope="col" title="${calendarFormat(day,{ dateStyle:'full' })}">${Number(day.slice(8))}</th>`).join('')}</tr></thead>
      <tbody>${entries.map(({ project,tasks }) => {
        const counts = new Map()
        for (const { due } of tasks) counts.set(due,(counts.get(due) || 0) + 1)
        return `<tr><th scope="row">${esc(project.name)}</th>${days.map(day => {
          const count = counts.get(day) || 0
          return `<td><span class="project-activity-count" data-count="${Math.min(count,3)}" aria-label="${count} ${count === 1 ? 'entrega' : 'entregas'}">${count || '–'}</span></td>`
        }).join('')}</tr>`
      }).join('')}</tbody>
    </table></div>` : '<p class="projects-empty">Añade un proyecto para ver sus entregas.</p>'}
  </section>`
}
const personFrameControls = {
  x:{ label:'Horizontal', min:0,max:100,initial:50 },
  y:{ label:'Vertical', min:0,max:100,initial:50 },
  zoom:{ label:'Zoom', min:100,max:250,initial:100 }
}

function personImageFrame(frame) {
  return Object.fromEntries(Object.entries(personFrameControls).map(([axis,{ min,max,initial }]) => [
    axis, Number.isFinite(frame?.[axis]) ? Math.min(max,Math.max(min,frame[axis])) : initial
  ]))
}

function personFrameStyle(frame) {
  const { x,y,zoom } = personImageFrame(frame)
  return `--image-x:${x}%;--image-y:${y}%;--image-zoom:${zoom / 100}`
}

function savedPersonFrame(person,key) {
  return personImageFrame(person?.[key + 'Frame'] ?? (key === 'cover' && person?.cover ? { x:100 } : null))
}

const profileGradientStyle = slot => paletteSlots.includes(slot) ? `--person-main:var(--palette-${slot});--person-on:var(--on-palette-${slot})` : ''
const profileBackground = person => person?.profileBackground === 'gradient' || !workspaceImage(person?.cover) ? 'gradient' : 'cover'

function renderPeople() {
  const today = localDay()
  return `<div class="intro"><div><h1>Equipo</h1><p>Consulta quién se encarga de cada tarea.</p></div><div class="intro-actions">${loginEnabled() && workspaceSession.admin ? `<button class="btn" type="button" data-action="connection-status">${menuIcon('check')} Estado de la conexión</button>` : ''}<button class="btn primary" data-action="new-person">${menuIcon('plus')} Añadir integrante</button></div></div>
    ${loginEnabled() ? '<p class="people-access-note">Cada integrante entra con el <strong>correo de Google</strong> escrito en su tarjeta. Sin correo no puede entrar ni recibir avisos.</p>' : ''}
    ${renderSectionKpis(state.tasks,today,[['Integrantes',state.people.length,'people','sky']]).replace('Tareas abiertas','Abiertas del equipo')}
    <div class="people-grid">${state.people.map(person => {
      const photo = workspaceImage(person.photo)
      const cover = profileBackground(person) === 'cover' ? workspaceImage(person.cover) : ''
      const assigned = state.tasks.filter(task => assigneeIds(task).includes(person.id))
      const done = assigned.filter(task => task.status === 'done').length
      const percent = assigned.length ? Math.round(done / assigned.length * 100) : 0
      return `<article class="person-card profile-pro-card" style="${profileGradientStyle(person.gradientColor)}">
        <span class="profile-pro-photo">${photo ? framedPhoto(photo,person.photoFrame) : `<span>${esc(initials(person.name || '?'))}</span>`}</span>
        <span class="profile-pro-badge">${percent}% al día</span>
        <h2 class="profile-pro-name">${esc(person.name)}</h2>
        ${person.role ? `<p class="profile-pro-role">${esc(person.role)}</p>` : ''}
        ${loginEnabled() && !person.email?.trim() ? `<p class="person-card-noaccess">${menuIcon('alert')} Sin correo: no puede entrar</p>` : ''}
        ${loginEnabled() && workspaceSession.admin && person.email?.trim() && accountEmailOf(person) !== accountEmailOf({ email:workspaceSession.user?.email }) ? `<button type="button" class="person-qr-toggle" data-action="toggle-share-permission" data-id="${esc(person.id)}" aria-pressed="${Boolean(person.canShareClients)}" title="Permitir que comparta el código y QR con clientes">
            <span class="person-qr-switch" aria-hidden="true"></span><span>Compartir QR con clientes</span>
          </button>` : loginEnabled() && person.canShareClients ? `<p class="person-qr-badge">${menuIcon('check')} Puede compartir QR con clientes</p>` : ''}
        <dl class="profile-pro-stats">
          <div><dt>${menuIcon('clock')}Abiertas</dt><dd>${assigned.length - done}</dd></div>
          <div><dt>${menuIcon('check')}Completadas</dt><dd>${done}</dd></div>
          <div><dt>Avance</dt><dd>${progressDial(percent)}${percent}%</dd></div>
        </dl>
        <div class="profile-pro-actions">
          <button type="button" class="profile-pro-btn" data-action="edit-person" data-id="${esc(person.id)}" title="Editar perfil de ${esc(person.name)}">Editar</button>
          <button type="button" class="profile-pro-btn is-main" data-action="person-tasks" data-id="${esc(person.id)}">Ver tareas</button>
        </div>
      </article>`
    }).join('') || '<p class="empty">Aún no hay integrantes.</p>'}</div>`
}
const safeHttpUrl = value => {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {}
  return ''
}
function renderBlock(block) {
  if (block.type === 'heading') return `<h2>${esc(block.text)}</h2>`
  if (block.type === 'text') return `<p class="paragraph">${esc(block.text)}</p>`
  if (block.type === 'check') return `<label class="check"><input type="checkbox" data-check="${esc(block.id)}" ${block.checked ? 'checked' : ''}> ${esc(block.text)}</label>`
  if (block.type === 'image') {
    const url = safeHttpUrl(block.text)
    return url ? `<figure><img decoding="async" src="${esc(url)}" alt="${esc(block.alt)}" referrerpolicy="no-referrer" loading="lazy"><figcaption>${esc(block.alt)}</figcaption></figure>` : '<p>Agrega una URL de imagen.</p>'
  }
  return `<div class="table-wrap"><table><thead><tr>${block.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(row => `<tr>${block.headers.map((_,i) => `<td>${esc(row[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function renderPage(page) {
  return `<div class="document"><div class="intro"><div><div class="stat-icon lavender">${menuIcon('page')}</div><h1>${esc(page.title)}</h1></div><button class="btn" data-action="rename-page">Editar página</button></div>
    ${page.blocks.map((block,i) => `<article class="block" data-block="${esc(block.id)}"><div class="block-body">${renderBlock(block)}</div><div class="block-tools">
      <button class="icon-btn" draggable="true" data-drag-block="${esc(block.id)}" aria-label="Arrastrar bloque">${menuIcon('drag')}</button>
      <button class="icon-btn" data-action="block-up" data-id="${esc(block.id)}" aria-label="Subir bloque" ${i === 0 ? 'disabled' : ''}>${menuIcon('up')}</button>
      <button class="icon-btn" data-action="block-down" data-id="${esc(block.id)}" aria-label="Bajar bloque" ${i === page.blocks.length - 1 ? 'disabled' : ''}>${menuIcon('down')}</button>
      <button class="btn" data-action="edit-block" data-id="${esc(block.id)}">Editar</button>
      </div></article>`).join('')}
    <button class="btn primary add-block" data-action="new-block">${menuIcon('plus')} Añadir bloque</button></div>`
}

modal.addEventListener('close', () => { modal.querySelector('.date-popover:popover-open')?.hidePopover(); syncCovered() })
// Con una ventana o el menú abiertos, lo de atrás (el robot) se pausa: todo responde más rápido.
function syncCovered() {
  document.documentElement.toggleAttribute('data-covered',modal.open || mobileMenu)
}

function openDialog(title, body, icon) {
  modal.querySelector('.date-popover:popover-open')?.hidePopover()
  modal.setAttribute('aria-labelledby','workspace-dialog-title')
  modal.innerHTML = `<header><h2 id="workspace-dialog-title">${icon ? menuIcon(icon) : ''}${esc(title)}</h2><button class="icon-btn" data-close aria-label="Cerrar">${menuIcon('close')}</button></header>${body}`
  modal.querySelector('[data-close]').onclick = () => modal.close()
  if (!modal.open) modal.showModal() // La apertura ya tiene una transición CSS.
  else animateEntrance(modal,{ y:13,scale:.98,duration:240 })
  syncCovered()
}
const field = (label, name, value = '', extra = '') => `<label>${esc(label)}<input name="${name}" value="${esc(value)}" ${extra}></label>`
const select = (label, name, list, value) => `<label>${label}<select name="${name}" aria-label="${esc(label)}">${options(list,value)}</select></label>`
const area = (label, name, value = '', extra = '') => `<label>${esc(label)}<textarea name="${name}" rows="4" ${extra}>${esc(value)}</textarea></label>`
function editForm(title, body, save, remove, submitLabel = remove ? 'Guardar cambios' : 'Crear', destructive = false) {
  openDialog(title, `<form class="workspace-form">
    <div class="workspace-form-body">${body}</div>
    <footer>${remove ? '<button type="button" class="btn danger" data-remove>Eliminar</button>' : ''}
      <button class="btn" type="button" data-cancel>Cancelar</button>
      <button type="submit" class="btn ${destructive ? 'danger' : 'primary'}">${submitLabel}</button>
    </footer>
  </form>`,destructive ? 'alert' : 'edit')
  const form = modal.querySelector('form')
  const cancel = form.querySelector('[data-cancel]')
  cancel.onclick = () => modal.close()
  if (destructive) cancel.focus()
  async function submit(callback, submitter) {
    const buttons = [...form.querySelectorAll('button:not([disabled])')]
    buttons.forEach(b => { b.disabled = true })
    // Si tarda, el botón muestra que está trabajando (sin parpadeo cuando responde rápido).
    const main = submitter || form.querySelector('button[type="submit"]'), original = main?.innerHTML
    const busy = setTimeout(() => { if (main) { main.setAttribute('aria-busy','true'); main.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span>Guardando…` } },250)
    try { if (await callback()) modal.close() }
    finally {
      clearTimeout(busy)
      if (main?.hasAttribute('aria-busy')) { main.removeAttribute('aria-busy'); main.innerHTML = original }
      buttons.forEach(b => { b.disabled = false })
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(form))
    for (const key of Object.keys(values)) values[key] = values[key].trim()
    const blank = [...form.elements].find(input => input.required && !values[input.name])
    if (blank) {
      blank.focus()
      notify('Completa los campos obligatorios.')
      return
    }
    submit(() => save(values,form,event.submitter),event.submitter)
  }
  form.querySelector('[data-remove]')?.addEventListener('click', () => {
    if (confirm(form.dataset.removeConfirm || '¿Eliminar este elemento?')) submit(remove)
  })
  return form
}
function upsert(items, item, editing) {
  const index = items.findIndex(old => old.id === item.id)
  if (index !== -1) items[index] = { ...items[index], ...item }
  else if (!editing) items.push(item)
  else throw Error('Elemento eliminado')
}
const defaultFormats = ['Reel','Carrusel','Historia','Imagen']
const taskFormats = () => state.taskFormats ?? defaultFormats

function statusOptions(data) {
  const options = statuses.map(([id]) => ({ id,name:baseStatusName(id,data),stage:id })).concat(data.taskStatuses ?? [])
  // Orden elegido en «Editar etiquetas»; los estados nuevos van al final.
  const order = Array.isArray(data.taskStatusOrder) ? data.taskStatusOrder : []
  if (!order.length) return options
  const rank = id => order.includes(id) ? order.indexOf(id) : order.length
  return options.map((option,index) => [option,index]).sort((a,b) => rank(a[0].id) - rank(b[0].id) || a[1] - b[1]).map(([option]) => option)
}

const labelColorKey = (key,value) => key + ':' + (key === 'format' ? value.normalize('NFC').toLocaleLowerCase('es') : value)
const statusPillSlots = { todo:'purple',doing:'sky',review:'pink',done:'green' }
const formatPillSlots = { reel:'cyan',carrusel:'orchid',historia:'pink',imagen:'gold' }
const projectPillSlots = { lavender:'purple',blue:'sky',rose:'pink',green:'green',amber:'gold' }
const priorityPillSlots = { baja:'green',media:'gold',alta:'red' }
// Las etiquetas personalizadas del equipo tienen prioridad sobre el tema.
function teamSlotColor(slot) {
  const base = rgb(paletteColor(appearancePalettes[appearance.palette],paletteSlots.indexOf(slot)))
  return '#' + (appearance.neon ? neonColor(base) : base).map(x => x.toString(16).padStart(2,'0')).join('')
}
function taskPillSlot(key,option) {
  const slots = { status:statusPillSlots,format:formatPillSlots,project:projectPillSlots,priority:priorityPillSlots }[key]
  const tone = key === 'status' ? option.stage : key === 'project'
    ? nameBy(state.projects,option.id)?.color : option.id.toLocaleLowerCase('es')
  return Object.hasOwn(slots,tone) ? slots[tone] : 'purple'
}
function taskPillStyle(key,option) {
  const value = option.id
  const custom = state.taskLabelColors?.[labelColorKey(key,value)]
  if (!value) return '--task-pill-fill:var(--raised);--task-pill-ink:var(--muted)'
  if (hexColor(custom)) return `--tag-custom:${custom};--task-pill-fill:${custom};--task-pill-ink:${onColor(rgb(custom))}`
  if (key === 'status' && Object.hasOwn(statusPillSlots,option.stage)) {
    return `--task-pill-fill:var(--timeline-${option.stage});--task-pill-ink:var(--on-stage-${option.stage})`
  }
  const slot = taskPillSlot(key,option)
  return `--task-pill-fill:var(--palette-${slot});--task-pill-ink:var(--on-palette-${slot})`
}
function taskPill(key,option) {
  const icon = key === 'status' ? metrics.find(([stage]) => stage === option.stage)?.[2] || 'clock'
    : { format:'page',project:'projects',priority:'alert' }[key]
  return `<span class="task-pill${option.id ? '' : ' is-empty'}" style="${taskPillStyle(key,option)}" title="${esc(option.name)}">${menuIcon(icon)}<span>${esc(option.name)}</span></span>`
}

function taskChoices(key, task, initialStatus, inline = false, projects = entities(state.projects,'Sin proyecto')) {
  const isStatus = key === 'status'
  const stage = task?.status || initialStatus || 'todo'
  const statusList = statusOptions(state)
  const selected = isStatus ? (nameBy(statusList,task?.statusOption)?.id || stage)
    : (task?.[key] || (key === 'priority' ? 'Media' : ''))
  const choicePairs = key === 'project' ? projects : key === 'priority' ? priorityPairs()
    : [['','Sin formato'],...[...new Set(taskFormats().concat(selected || []))].map(name => [name,name])]
  const choices = isStatus ? statusList : choicePairs.map(([id,name]) => ({ id,name }))
  if (!choices.length) choices.push({ id:'',name:'Sin proyecto' })
  const chosen = nameBy(choices,selected) || choices[0]
  const pickerId = inline ? '' : 'task-picker-' + id()
  const label = esc(taskFieldLabel(key))
  if (!inline && key === 'priority') {
    return `<div class="task-choices task-priority" role="radiogroup" aria-label="${label}">
      <span class="task-choice-label">${label}</span>
      <div class="priority-options">
        ${choices.map(option => `<label title="${esc(option.name)}" style="${taskPillStyle(key,option)}">
          <input type="radio" name="priority" value="${esc(option.id)}" aria-label="${esc(option.name)}" ${option === chosen ? 'checked' : ''}>
          <span aria-hidden="true"></span>
        </label>`).join('')}
        <span class="priority-value">${esc(chosen.name)}</span>
      </div>
    </div>`
  }
  const noun = isStatus ? 'estado' : 'formato'
  return `<div class="task-choices">
    <span class="task-choice-label">${label}</span>
    ${inline ? '' : `<button type="button" class="task-choice-toggle" data-choice-toggle aria-controls="${pickerId}" aria-expanded="false" aria-label="${label}: ${esc(chosen.name)}">
      ${taskPill(key,chosen)}${menuIcon('chevron')}
    </button>`}
    <input type="hidden" name="${key}" value="${esc(chosen.id)}">
    <div class="task-picker-options ${inline ? '' : 'task-picker'}" ${inline ? '' : `id="${pickerId}" popover`} role="group" aria-label="${label}">
      ${!inline && choices.length > 5 ? `<label class="picker-search">${menuIcon('search')}<input type="search" data-choice-search autocomplete="off" placeholder="Buscar…" aria-label="Buscar en ${label}"></label>
        <p class="picker-empty" hidden>Sin coincidencias</p>` : ''}
      ${choices.map(option => `<button type="button" data-task-option="${esc(option.id)}" aria-pressed="${option.id === chosen.id}">${taskPill(key,option)}${menuIcon('check')}</button>`).join('')}
    </div>
    ${isStatus || key === 'format' ? `<button class="btn task-choice-add" type="button" data-reveal-choice="${noun}" aria-expanded="false">${menuIcon('plus')}<span>Añadir ${noun}</span></button>
    <div class="task-choice-extra" hidden>
      ${field('Nombre del nuevo ' + noun,key + 'New','','maxlength="60"')}
      ${isStatus ? select('Contar en','statusStage',statusPairs(),stage) : ''}
    </div>` : ''}
  </div>`
}

const taskLabelSwatches = [
  ['Amarillo','#FFCA68'],['Coral','#FF795F'],['Rosa','#F7589A'],
  ['Fucsia','#CF52D9'],['Morado','#8E59E4'],['Azul','#538CEC'],
  ['Celeste','#59C9E6'],['Turquesa','#4AD5BB'],['Verde','#65CE57']
]

function editTaskColors() {
  const formats = new Map()
  for (const name of [...taskFormats(),...state.tasks.map(task => task.format).filter(Boolean)]) {
    const key = labelColorKey('format',name)
    if (!formats.has(key)) formats.set(key,{ id:name,name })
  }
  const rows = (key,items) => items.map(option => {
    const colorKey = labelColorKey(key,option.id)
    const custom = state.taskLabelColors?.[colorKey]
    return `<details name="task-label-colors" class="task-color-row" data-label-color="${esc(colorKey)}" data-label-slot="${taskPillSlot(key,option)}">
      <summary aria-label="Cambiar color de ${esc(option.name)}">
        ${taskPill(key,option)}${menuIcon('chevron')}
      </summary>
      <div class="task-color-controls">
        <div class="task-color-swatches" role="group" aria-label="Gama de colores">
          ${taskLabelSwatches.map(([name,color]) => `<button type="button" data-label-swatch="${color}" aria-label="${name}" title="${name}" aria-pressed="false"
            style="--swatch:${color};--swatch-ink:${onColor(rgb(color))}">${menuIcon('check')}</button>`).join('')}
        </div>
        <div class="task-color-actions">
          <label><input type="color" aria-label="Color de ${esc(option.name)}" value="${hexColor(custom) ? custom : '#000000'}"> Personalizado</label>
          <button class="btn" type="button" data-reset-label-color aria-label="Restablecer color de ${esc(option.name)}" ${hexColor(custom) ? '' : 'disabled'}>Restablecer</button>
        </div>
      </div>
    </details>`
  }).join('')
  const pending = new Map()
  const form = editForm('Colores de etiquetas',`<div class="task-color-settings">
    <fieldset><legend>Estados</legend>${rows('status',statusOptions(state))}</fieldset>
    <fieldset><legend>Formatos</legend>${formats.size ? rows('format',[...formats.values()]) : '<p>No hay formatos guardados.</p>'}</fieldset>
    <fieldset><legend>Proyectos</legend>${state.projects.length ? rows('project',state.projects) : '<p>No hay proyectos guardados.</p>'}</fieldset>
    <fieldset><legend>Prioridades</legend>${rows('priority',priorityPairs().map(([id,name]) => ({ id,name })))}</fieldset>
  </div>`, () => !pending.size || change(data => {
    const colors = data.taskLabelColors ??= {}
    for (const [key,color] of pending) {
      if (color) colors[key] = color
      else delete colors[key]
    }
  }), null,'Guardar colores')
  for (const row of form.querySelectorAll('.task-color-row')) {
    const key = row.dataset.labelColor
    const input = row.querySelector('input')
    const reset = row.querySelector('[data-reset-label-color]')
    const pill = row.querySelector('.task-pill')
    const swatches = row.querySelector('.task-color-swatches')
    const slot = row.dataset.labelSlot
    const defaultHex = teamSlotColor(slot)
    if (reset.disabled) input.value = defaultHex
    const markSwatch = () => {
      swatches.querySelectorAll('[data-label-swatch]').forEach(button => {
        button.setAttribute('aria-pressed',String(button.dataset.labelSwatch.toLowerCase() === input.value))
      })
    }
    const updateColor = color => {
      if (color !== null && !hexColor(color)) return
      pending.set(key,color)
      input.value = color || defaultHex
      reset.disabled = color === null
      pill.style.setProperty('--tag-custom',color || '')
      pill.style.setProperty('--task-pill-fill',color || defaultHex)
      pill.style.setProperty('--task-pill-ink',onColor(rgb(color || defaultHex)))
      markSwatch()
    }
    markSwatch()
    input.oninput = () => updateColor(input.value)
    reset.onclick = () => updateColor(null)
    swatches.onclick = event => {
      const button = event.target.closest('[data-label-swatch]')
      if (button) updateColor(button.dataset.labelSwatch)
    }
  }
}

function readTaskChoice(data, key) {
  const name = (data.get(key + 'New') || '').trim()
  return { selected:data.get(key) || '', name, stage:name && key === 'status' ? data.get('statusStage') : '' }
}

function applyTaskChoice(data, task, key, { selected, name, stage }) {
  const sameName = (a,b) => a.normalize('NFC').toLocaleLowerCase('es') === b.normalize('NFC').toLocaleLowerCase('es')
  if (key === 'format') {
    const formats = data.taskFormats ?? defaultFormats
    task.format = name ? (formats.find(format => sameName(format,name)) || name) : selected
    if (name && !formats.includes(task.format)) data.taskFormats = [...formats,task.format]
    return
  }

  const choices = statusOptions(data)
  let chosen = name ? choices.find(choice => sameName(choice.name,name)) : nameBy(choices,selected)
  if (name && !chosen) {
    chosen = { id:id(),name,stage }
    data.taskStatuses = [...(data.taskStatuses ?? []),chosen]
  }
  if (!chosen) return
  task.status = chosen.stage
  task.statusOption = chosen.id === chosen.stage ? '' : chosen.id
}

function editFormats() {
  editForm('Editar formatos', area('Formatos sugeridos (uno por línea)','formats',taskFormats().join('\n')),
    ({ formats }) => {
      const names = formats.split('\n').map(name => name.trim()).filter(Boolean)
      if (names.some(name => name.length > 60)) {
        notify('Cada formato puede tener hasta 60 caracteres.')
        return false
      }
      const unique = new Map()
      for (const name of names) {
        const key = name.normalize('NFC').toLocaleLowerCase('es')
        if (!unique.has(key)) unique.set(key,name)
      }
      return change(data => { data.taskFormats = [...unique.values()] })
    }, null, 'Guardar formatos')
}

// Editar etiquetas: cambiar el nombre, el orden y eliminar estados y formatos.
function editLabels() {
  const norm = value => String(value).normalize('NFC').toLocaleLowerCase('es')
  const formats = new Map()
  for (const name of [...taskFormats(),...state.tasks.map(task => task.format).filter(Boolean)]) {
    if (!formats.has(norm(name))) formats.set(norm(name),name)
  }
  let count = 0
  const row = (kind,option,fixed) => `<li class="label-edit-row" data-kind="${kind}" data-id="${esc(option.id)}">
      <span class="label-edit-dot" style="${taskPillStyle(kind,option)}" aria-hidden="true"></span>
      <input type="text" name="label-${count++}" value="${esc(option.name)}" maxlength="60" autocomplete="off" aria-label="Nombre de la etiqueta ${esc(option.name)}">
      <button type="button" class="icon-btn" data-label-move="-1" aria-label="Subir ${esc(option.name)}" title="Subir">${menuIcon('up')}</button>
      <button type="button" class="icon-btn" data-label-move="1" aria-label="Bajar ${esc(option.name)}" title="Bajar">${menuIcon('down')}</button>
      ${fixed ? '<span class="label-edit-fixed" aria-hidden="true"></span>' : `<button type="button" class="icon-btn label-edit-delete" data-label-delete aria-label="Eliminar ${esc(option.name)}" title="Eliminar">${menuIcon('trash')}</button>`}
    </li>`
  const statusRows = statusOptions(state).map(option => row('status',option,Object.hasOwn(baseStatusNames,option.id))).join('')
  const formatRows = [...formats.values()].map(name => row('format',{ id:name,name },false)).join('')
  const priorityRows = priorityPairs().map(([id,name]) => row('priority',{ id,name },true)).join('')
  const form = editForm('Editar etiquetas',`<div class="label-edit">
    <fieldset><legend>Estados</legend>
      <p class="label-edit-hint">Los 4 estados principales se pueden renombrar y mover, pero no eliminar: cuentan en el avance.</p>
      <ol class="label-edit-list" data-list="status">${statusRows}</ol>
    </fieldset>
    <fieldset><legend>Formatos</legend>
      <ol class="label-edit-list" data-list="format">${formatRows}</ol>
      <div class="label-edit-add">
        <input type="text" data-label-new maxlength="60" autocomplete="off" placeholder="Nuevo formato" aria-label="Nombre del nuevo formato">
        <button type="button" class="btn" data-label-add>${menuIcon('plus')}Añadir</button>
      </div>
    </fieldset>
    <fieldset><legend>Prioridades</legend>
      <p class="label-edit-hint">Se pueden renombrar y mover. Solo cambia el nombre: la importancia de cada una sigue igual.</p>
      <ol class="label-edit-list" data-list="priority">${priorityRows}</ol>
    </fieldset>
  </div>`,() => {
    const read = kind => [...form.querySelectorAll(`.label-edit-row[data-kind="${kind}"]`)].map(item => ({ id:item.dataset.id,name:item.querySelector('input').value.trim(),input:item.querySelector('input') }))
    const statusList = read('status'), formatList = read('format'), priorityList = read('priority')
    for (const list of [statusList,formatList,priorityList]) {
      const empty = list.find(item => !item.name)
      if (empty) { empty.input.focus(); notify('Escribe un nombre para cada etiqueta.','warning'); return false }
      const seen = new Set()
      const repeated = list.find(item => seen.size === seen.add(norm(item.name)).size)
      if (repeated) { repeated.input.focus(); notify(`Hay dos etiquetas llamadas «${repeated.name}».`,'warning'); return false }
    }
    const gone = removed.status.length + removed.format.length
    if (gone && !confirm(gone === 1 ? 'Se eliminará 1 etiqueta. Las tareas que la tenían quedan en su estado principal o «Sin formato». ¿Continuar?'
      : `Se eliminarán ${gone} etiquetas. Las tareas que las tenían quedan en su estado principal o «Sin formato». ¿Continuar?`)) return false
    return change(data => {
      // Estados: nombres, eliminados y orden.
      const names = { ...(data.taskStatusNames || {}) }
      for (const { id,name } of statusList) {
        if (Object.hasOwn(baseStatusNames,id)) {
          if (name === baseStatusNames[id]) delete names[id]
          else names[id] = name
        } else {
          const custom = data.taskStatuses?.find(option => option.id === id)
          if (custom) custom.name = name
        }
      }
      if (Object.keys(names).length) data.taskStatusNames = names
      else delete data.taskStatusNames
      const goneStatus = new Set(removed.status)
      if (goneStatus.size) {
        data.taskStatuses = (data.taskStatuses || []).filter(option => !goneStatus.has(option.id))
        for (const task of data.tasks) if (goneStatus.has(task.statusOption)) task.statusOption = ''
        for (const id of goneStatus) delete data.taskLabelColors?.[labelColorKey('status',id)]
      }
      const order = statusList.map(item => item.id)
      data.taskStatusOrder = [...order,...(data.taskStatuses || []).map(option => option.id).filter(id => !order.includes(id))]
      // Formatos: nombres (también en las tareas), eliminados y orden.
      const renamed = new Map(formatList.filter(item => item.id && item.name !== item.id).map(item => [norm(item.id),item.name]))
      const goneFormat = new Set(removed.format.map(norm))
      for (const task of data.tasks) {
        if (!task.format) continue
        const key = norm(task.format)
        if (goneFormat.has(key)) task.format = ''
        else if (renamed.has(key)) task.format = renamed.get(key)
      }
      const colors = data.taskLabelColors
      if (colors) {
        for (const key of goneFormat) delete colors['format:' + key]
        for (const [key,name] of renamed) {
          const color = colors['format:' + key]
          if (!color) continue
          delete colors['format:' + key]
          colors[labelColorKey('format',name)] = color
        }
      }
      // Prioridades: solo el nombre que se ve y el orden.
      const priorityNames = {}
      for (const { id,name } of priorityList) if (name !== id) priorityNames[id] = name
      if (Object.keys(priorityNames).length) data.taskPriorityNames = priorityNames
      else delete data.taskPriorityNames
      data.taskPriorityOrder = priorityList.map(item => item.id)
      const known = new Set([...formatList.map(item => item.id).filter(Boolean),...removed.format,...formatList.map(item => item.name)].map(norm))
      data.taskFormats = [...formatList.map(item => item.name),...(data.taskFormats ?? defaultFormats).filter(name => !known.has(norm(name)))]
    })
  },null,'Guardar etiquetas')
  const removed = { status:[],format:[] }
  form.querySelector('.label-edit').addEventListener('click',event => {
    const item = event.target.closest('.label-edit-row')
    const move = event.target.closest('[data-label-move]')
    if (move && item) {
      const sibling = move.dataset.labelMove === '-1' ? item.previousElementSibling : item.nextElementSibling
      if (!sibling) return
      if (move.dataset.labelMove === '-1') sibling.before(item)
      else sibling.after(item)
      move.focus()
      return
    }
    if (event.target.closest('[data-label-delete]') && item) {
      const list = item.parentElement
      if (item.dataset.id) removed[item.dataset.kind].push(item.dataset.id)
      const next = item.nextElementSibling || item.previousElementSibling
      item.remove()
      ;(next?.querySelector('input') || list.closest('fieldset').querySelector('input'))?.focus()
      return
    }
    if (event.target.closest('[data-label-add]')) addFormat()
  })
  const newName = form.querySelector('[data-label-new]')
  function addFormat() {
    const name = newName.value.trim()
    if (!name) return newName.focus()
    const list = form.querySelector('[data-list="format"]')
    list.insertAdjacentHTML('beforeend',row('format',{ id:'',name },false))
    newName.value = ''
    newName.focus()
  }
  newName.addEventListener('keydown',event => {
    if (event.key === 'Enter') { event.preventDefault(); addFormat() }
  })
}

async function removeTask(task) {
  const saved = await change(data => {
    const current = nameBy(data.tasks,task.id)
    if (!current || current.title !== task.title || current.project !== task.project || monthOf(current) !== monthOf(task)) {
      throw Object.assign(Error('La tarea cambió o ya se eliminó. Cancela y revisa la lista.'),{ spanish:true })
    }
    data.tasks = data.tasks.filter(item => item.id !== task.id)
    const month = monthOf(current)
    const key = brandKey(nameBy(data.projects,current.project)?.brand)
    if (monthPattern.test(month) && !tasksForBrand(data,key).some(item => monthOf(item) === month)) {
      rememberBrandMonth(data,key,month)
    }
  })
  if (saved) notify('Tarea eliminada.')
  return saved
}

function confirmRemoveTask(task) {
  const project = nameBy(state.projects,task.project)
  const month = monthOf(task)
  const context = [project?.brand,project?.name,monthPattern.test(month) ? monthLabel(month) : 'Sin mes'].filter(Boolean)
  editForm('Eliminar tarea',`<div class="table-delete-confirm">
    <strong>${esc(task.title)}</strong>
    <span>${esc(context.join(' · '))}</span>
    <p>Se eliminará solo esta tarea para todo el equipo. Esta acción no se puede deshacer.</p>
  </div>`,() => removeTask(task),null,'Eliminar tarea',true)
}

function editTask(task, initialStatus, presetDue, taskBrand = currentBrand(), previous = null) {
  const key = task?.id || id()
  const brands = [...brandEntries()].sort((a,b) => a[1].localeCompare(b[1],'es'))
  let brand = task ? null : taskBrand ?? (route === 'timeline' ? selectedTimelineBrand() : null)
  if (!task && !brands.length) brand = brandForKey('')
  function projectControl(preferred) {
    const projects = brand ? state.projects.filter(p => brandKey(p.brand) === brand.key) : task ? state.projects : []
    const choices = brand?.key ? projects.map(p => [p.id,p.name]) : entities(projects,'Sin proyecto')
    const project = nameBy(projects,preferred)?.id || (brand?.key ? projects[0]?.id : '')
    return taskChoices('project',{ project },undefined,false,choices)
  }
  const brandOptions = [['','Elige una marca'],...brands.map(([key,name]) => [brandRoute(key),name]),[brandRoute(''),'Sin marca']]
  const brandChoice = task ? '' : `<label class="task-brand"><span>${menuIcon('brands')}Marca</span>
    <select required data-task-brand name="taskBrand" aria-label="Marca">${options(brandOptions,brand ? brandRoute(brand.key) : '')}</select></label>`
  const selectedPeople = task || previous ? assigneeIds(task || previous) : personFilter ? [personFilter] : []
  // Una tarea nueva siempre queda en un mes del tablero (el que se está viendo o el actual),
  // para que aparezca en la lista del mes y en el cronograma compartido con el cliente.
  const planningMonth = task ? task.planningMonth
    : previous ? previous.planningMonth
    : brand && monthPattern.test(brandMonth()) ? brandMonth()
    : presetDue ? presetDue.slice(0,7)
    : route === 'timeline' && monthPattern.test(timelineMonth) ? timelineMonth
    : localDay().slice(0,7)
  const form = editForm(task ? 'Editar tarea' : 'Nueva tarea',`<div class="task-editor-body">
    ${brandChoice}
    <label class="task-name">${esc(taskFieldLabel('title'))}
      <input name="title" value="${esc(task?.title)}" required maxlength="150" placeholder="¿Qué hay que hacer?">
      <span aria-hidden="true" class="task-name-count"></span>
    </label>
    <div class="task-editor-tabs" role="tablist" aria-label="Información de la tarea">
      <button type="button" role="tab" id="task-main-tab" aria-controls="task-main" aria-selected="true">${menuIcon('check')}Detalles</button>
      <button type="button" role="tab" id="task-resources-tab" aria-controls="task-resources" aria-selected="false" tabindex="-1">${menuIcon('clip')}Descripción y recursos</button>
    </div>
    <div id="task-main" role="tabpanel" aria-labelledby="task-main-tab">
      <fieldset class="task-editor-section"><legend>${menuIcon('projects')}Organización</legend>
        <div class="task-editor-grid">
          <div class="task-brand-project">${projectControl(task?.project ?? previous?.project ?? projectFilter)}</div>
          ${taskChoices('priority',task || previous)}
          ${taskChoices('status',task,initialStatus)}
          ${taskChoices('format',task || previous)}
        </div>
      </fieldset>
      <fieldset class="task-editor-section"><legend>${menuIcon('calendar')}Fechas</legend>
        <div class="task-editor-grid task-editor-dates">
          ${dateField(taskFieldLabel('due'),'due',task?.due || presetDue)}
          ${dateField(taskFieldLabel('publishOn'),'publishOn',task?.publishOn)}
          ${field(taskFieldLabel('planningMonth','Mes del tablero'),'planningMonth',planningMonth,'type="month" pattern="[0-9]{4}-(0[1-9]|1[0-2])"')}
        </div>
      </fieldset>
      <fieldset class="task-editor-section"><legend>${menuIcon('people')}${esc(taskFieldLabel('people'))}</legend>
        <div class="task-assignees">
          ${state.people.map(person => `<label class="assignee-pick"><input type="checkbox" name="people" value="${esc(person.id)}" ${selectedPeople.includes(person.id) ? 'checked' : ''}>${avatar(person,true)}<span>${esc(person.name)}</span></label>`).join('') || '<small>Añade integrantes en Equipo.</small>'}
        </div>
      </fieldset>
    </div>
    <div id="task-resources" role="tabpanel" aria-labelledby="task-resources-tab" hidden>
      ${taskCopyField('description',task?.description)}
      ${taskCopyField('postType',task?.postType)}
      <div class="field-stack">${taskCopyField('copy',task?.copy)}${linkPreview('copy',task?.copy)}</div>
      <div class="field-stack">${area(taskFieldLabel('notes'),'notes',task?.notes)}${linkPreview('notes',task?.notes)}</div>
      ${taskResourceFields(task)}
    </div>
  </div>`,
    async (values,form,submitter) => {
      const fields = new FormData(form)
      const invalidLink = taskLinkFields.find(key => !validTaskLink(values[key]))
      if (invalidLink) {
        showPanel('task-resources')
        form.elements.namedItem(invalidLink).focus()
        return false
      }
      const people = fields.getAll('people')
      const { taskBrand, status, statusNew, statusStage, format, formatNew, ...taskValues } = values
      const saved = await change(data => {
        if (!task) {
          const project = nameBy(data.projects,taskValues.project)
          if (!brand || brandRoute(brand.key) !== taskBrand || (taskValues.project && !project) || brandKey(project?.brand) !== brand.key) {
            throw Error('Revisa la marca y el proyecto de la tarea.')
          }
        }
        const next = { id:key, ...taskValues, people, person:people[0] || '', status:task?.status || initialStatus }
        applyTaskChoice(data,next,'status',readTaskChoice(fields,'status'))
        applyTaskChoice(data,next,'format',readTaskChoice(fields,'format'))
        upsert(data.tasks,next,Boolean(task))
      })
      if (saved && submitter?.hasAttribute('data-create-next') && modal.open && form.isConnected) {
        editTask(null,'todo',undefined,brand,nameBy(state.tasks,key))
        return false
      }
      return saved
    },
    task && (() => removeTask(task)))
  const title = form.elements.namedItem('title')
  if (isAppleBrowser() && !previous) {
    // Un gesto del sistema puede enviar cancel al diálogo mientras se escribe.
    const protectDraft = event => {
      const editor = modal.querySelector('.task-editor-body')
      if (editor && (saving || (editor.querySelector('[name=title]').value.trim() && !confirm('¿Cerrar la tarea sin guardar los cambios?')))) {
        event.preventDefault()
      }
    }
    modal.addEventListener('cancel',protectDraft)
    modal.addEventListener('close',() => modal.removeEventListener('cancel',protectDraft),{ once:true })
  }
  if (isAppleBrowser() && window.visualViewport && !previous) {
    const viewport = window.visualViewport
    const update = () => {
      modal.style.setProperty('--visible-height',viewport.height + 'px')
      modal.style.setProperty('--visible-top',viewport.offsetTop + 'px')
    }
    update()
    viewport.addEventListener('resize',update)
    viewport.addEventListener('scroll',update)
    modal.addEventListener('close',() => {
      viewport.removeEventListener('resize',update)
      viewport.removeEventListener('scroll',update)
      modal.style.removeProperty('--visible-height')
      modal.style.removeProperty('--visible-top')
    },{ once:true })
  }
  if (!task) {
    const picker = form.querySelector('[data-task-brand]')
    const project = form.querySelector('.task-brand-project')
    project.querySelector('button').disabled = !brand
    picker.onchange = () => {
      const selected = [...brands,['','Sin marca']].find(([key]) => brandRoute(key) === picker.value)
      brand = selected ? { key:selected[0],name:selected[1] } : null
      project.innerHTML = projectControl()
      project.querySelector('button').disabled = !brand
    }
    form.querySelector('footer').insertAdjacentHTML('beforeend',
      '<button type="submit" class="btn" data-create-next>Crear y añadir otra</button>')
    if (previous) form.querySelector('.task-editor-tabs').insertAdjacentHTML('beforebegin',
      '<p class="task-repeat-hint" role="status">Tarea creada. Conservamos proyecto, mes, responsables, prioridad y formato.</p>')
    if (!touchScreen.matches && !isAppleBrowser()) (brand ? title : picker).focus({ preventScroll:true })
  }
  form.addEventListener('keydown',event => {
    if (event.key === 'Enter' && event.target === title && !event.ctrlKey && !event.metaKey && !event.isComposing) {
      event.preventDefault()
      title.blur()
      return
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault()
      if (!saving) form.requestSubmit()
    }
  })
  const count = form.querySelector('.task-name-count')
  const updateCount = () => { count.textContent = `${title.value.length}/${title.maxLength}` }
  title.oninput = updateCount
  updateCount()
  const priority = form.querySelector('.task-priority')
  priority.onchange = event => {
    priority.querySelector('.priority-value').textContent = priorityName(event.target.value)
  }
  const tabs = [...form.querySelectorAll('[role=tab]')]
  function showPanel(id) {
    for (const tab of tabs) {
      const panel = form.querySelector('#' + tab.getAttribute('aria-controls'))
      const active = panel.id === id
      tab.tabIndex = active ? 0 : -1
      tab.setAttribute('aria-selected',String(active))
      panel.hidden = !active
    }
    form.querySelector('.workspace-form-body').scrollTop = 0
  }
  for (const tab of tabs) {
    tab.onclick = () => showPanel(tab.getAttribute('aria-controls'))
    tab.onkeydown = event => {
      const index = tabs.indexOf(tab)
      const next = { ArrowLeft:(index + tabs.length - 1) % tabs.length, ArrowRight:(index + 1) % tabs.length,
        Home:0, End:tabs.length - 1 }[event.key]
      if (next === undefined) return
      event.preventDefault()
      tabs[next].click()
      tabs[next].focus()
    }
  }
  form.addEventListener('invalid',event => {
    const panel = event.target.closest('[role=tabpanel]')
    if (panel?.hidden && event.target === form.querySelector('input:invalid, textarea:invalid, select:invalid')) showPanel(panel.id)
  },true)
  if (task) form.dataset.removeConfirm = `¿Eliminar la tarea «${task.title}» para todo el equipo? Esta acción no se puede deshacer.`
}

function personImageField(key,label,removeLabel,person) {
  const image = workspaceImage(person?.[key])
  const frame = savedPersonFrame(person,key)
  return `<details class="appearance-setting person-image-editor" data-frame-editor="${key}">
    <summary>${menuIcon(key === 'photo' ? 'people' : 'image')}<span>${key === 'photo' ? 'Foto de perfil' : 'Portada'}</span>
      <span class="appearance-setting-value" data-person-image-status>${image ? 'Cargada' : 'Añadir'}</span>${menuIcon('chevron')}
    </summary>
    <div class="appearance-setting-body">
    <label>${label} <input type="file" accept="image/*"></label>
    ${image ? `<label class="check profile-remove-photo"><input type="checkbox"> ${removeLabel}</label>` : ''}
    <div class="person-image-adjustments"${image ? '' : ' hidden'}>
      <div class="person-image-preview person-image-preview-${key}">
        <img decoding="async" class="person-framed-image"${image ? ` src="${esc(image)}"` : ''} style="${personFrameStyle(frame)}" alt="">
      </div>
      <div class="person-image-sliders">${Object.entries(personFrameControls).map(([axis,{ label:axisLabel,min,max }]) =>
        `<label>${axisLabel}<input type="range" data-frame-axis="${axis}" min="${min}" max="${max}" value="${frame[axis]}" aria-label="${axisLabel} · ${label}"></label>`
      ).join('')}</div>
    </div>
    </div>
  </details>`
}

const readPersonImageFrame = editor => personImageFrame(Object.fromEntries(
  [...editor.querySelectorAll('[data-frame-axis]')].map(input => [input.dataset.frameAxis,input.valueAsNumber])
))

function editEntity(kind, item) {
  const project = kind === 'projects'
  const key = item?.id || id()
  const label = project ? 'proyecto' : 'integrante'
  const brands = brandEntries()
  const brandField = project
    ? field('Marca','brand',item?.brand,'maxlength="80" list="known-brands" placeholder="Escribe o elige una marca"') +
      `<datalist id="known-brands">${[...brands.values()].map(name => `<option value="${esc(name)}"></option>`).join('')}</datalist>`
    : ''
  const scheme = appearancePalettes[appearance.palette]
  const gradientColors = [['','Automático'],...paletteOrder(scheme).map(index => [paletteSlots[index],scheme.names[index]])]
  const colors = [['lavender','Lavanda'],['blue','Azul'],['rose','Rosa'],['green','Verde'],['amber','Ámbar']]
  const colorField = select(project ? 'Color' : 'Color del avatar','color',colors,item?.color || 'lavender')
  const nameField = field('Nombre','name',item?.name,'required maxlength="80"')
  const cover = workspaceImage(item?.cover)
  const backgroundStyle = profileBackground(item)
  const check = `<span class="appearance-mode-check">${menuIcon('check')}</span>`
  const body = project ? `<div class="project-editor-fields">${nameField}<div>${brandField}${colorField}</div></div>` :
    `<div class="person-settings">
      <fieldset class="appearance-display" hidden><legend>Fondo de la tarjeta</legend>
        <input type="hidden" name="profileBackground" value="${backgroundStyle}">
        <div class="appearance-modes person-background-options">
          <button class="appearance-mode" type="button" data-profile-background="gradient" aria-pressed="${backgroundStyle === 'gradient'}">
            <span class="appearance-mode-preview person-gradient" style="${profileGradientStyle(item?.gradientColor)}" aria-hidden="true">${check}</span>
            <span>Color sólido</span>
          </button>
          <button class="appearance-mode" type="button" data-profile-background="cover" aria-pressed="${backgroundStyle === 'cover'}">
            <span class="appearance-mode-preview person-cover-option" aria-hidden="true">
              ${menuIcon('image')}<img decoding="async" class="person-framed-image" ${cover ? `src="${esc(cover)}"` : 'hidden'} style="${personFrameStyle(savedPersonFrame(item,'cover'))}" alt="">
              ${check}
            </span>
            <span>Imagen de portada</span>
          </button>
        </div>
      </fieldset>
      <section class="appearance-settings">
        <h3>Foto</h3>
        <div class="appearance-settings-list">
          ${personImageField('photo','Subir foto de perfil','Quitar foto de perfil',item)}
          <div hidden>${personImageField('cover','Subir imagen de portada','Quitar imagen de portada',item)}</div>
        </div>
      </section>
      <section class="appearance-settings">
        <h3>Perfil</h3>
        <div class="appearance-settings-list person-settings-fields">
          ${nameField}${field('Cargo','role',item?.role,'maxlength="80"')}
          ${field('Correo de Google','email',item?.email,'type="email" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="120" autocomplete="off" placeholder="nombre@gmail.com"' + (loginEnabled() && !workspaceSession.admin ? ' readonly title="Solo la administración cambia los correos del Equipo"' : ''))}
          ${loginEnabled() ? `<p class="month-help">${workspaceSession.admin ? 'Con este correo la persona entra con Google y recibe sus avisos. Al quitarlo pierde el acceso.' : 'Solo la administración cambia los correos del Equipo.'}</p>` : ''}
        </div>
      </section>
      ${loginEnabled() ? `<section class="appearance-settings">
        <h3>Permisos</h3>
        <div class="appearance-settings-list">
          <label class="share-permission"><input type="checkbox" name="canShareClients" value="yes" ${item?.canShareClients ? 'checked' : ''} ${workspaceSession.admin ? '' : 'disabled'}>
            <span><strong>Puede compartir el código y QR con clientes</strong><small>${workspaceSession.admin ? 'Podrá generar y retirar el acceso de clientes de cada marca desde el Cronograma.' : 'Solo la administración da o quita este permiso.'}</small></span>
          </label>
        </div>
      </section>` : ''}
      <section class="appearance-settings">
        <h3>Colores</h3>
        <div class="appearance-settings-list person-settings-fields">
          ${select('Color de la tarjeta','gradientColor',gradientColors,item?.gradientColor || '')}
          ${colorField}
        </div>
      </section>
      <p class="profile-message" role="status"></p>
    </div>`
  const form = editForm(item ? 'Editar ' + label : (project ? 'Nuevo proyecto' : 'Añadir integrante'),body,
    async (values,form) => {
      const next = { id:key,...values }
      // El permiso de compartir el QR solo lo cambia la administración.
      if (!project) {
        if (loginEnabled() && workspaceSession.admin) next.canShareClients = values.canShareClients === 'yes'
        else delete next.canShareClients
      }
      try {
        for (const editor of form.querySelectorAll('[data-frame-editor]')) {
          const field = editor.dataset.frameEditor
          const frameKey = field + 'Frame'
          const file = editor.querySelector('input[type="file"]').files[0]
          const frame = readPersonImageFrame(editor)
          if (file) {
            next[field] = await cropWorkspaceImage(file,null,field === 'photo' ? 720 : 1400)
            next[frameKey] = frame
          } else if (editor.querySelector('input[type="checkbox"]')?.checked) {
            next[field] = ''
            next[frameKey] = null
          } else if (workspaceImage(item?.[field]) && JSON.stringify(frame) !== JSON.stringify(savedPersonFrame(item,field))) {
            next[frameKey] = frame
          }
        }
      } catch {
        form.querySelector('.profile-message').textContent = 'Elige imágenes compatibles de hasta 20 MB.'
        return false
      }
      return change(data => upsert(data[kind],next,Boolean(item)))
    },
    // Eliminar integrante: también se quita de las tareas y recordatorios donde estaba asignado.
    item && !project ? () => change(data => {
      data.people = data.people.filter(person => person.id !== key)
      for (const task of data.tasks) {
        if (!assigneeIds(task).includes(key)) continue
        task.people = assigneeIds(task).filter(personId => personId !== key)
        task.person = task.people[0] || ''
      }
      for (const reminder of data.reminders ?? []) if (reminder.person === key) reminder.person = ''
    }) : null, item ? 'Guardar cambios' : 'Crear')
  if (item && !project) form.dataset.removeConfirm = `¿Eliminar a ${item.name} del equipo? Sus tareas quedarán sin esta persona asignada.`
  const previews = new Set()
  if (project) return
  const background = form.elements.profileBackground
  const backgroundButtons = [...form.querySelectorAll('[data-profile-background]')]
  const coverEditor = form.querySelector('[data-frame-editor="cover"]')
  const coverInput = coverEditor.querySelector('input[type="file"]')
  const coverSample = form.querySelector('.person-cover-option img')
  function setBackground(value) {
    background.value = value
    backgroundButtons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.profileBackground === value)))
  }

  const gradientColor = form.elements.gradientColor
  if (item?.gradientColor && paletteSlots.includes(item.gradientColor) &&
      !Array.from(gradientColor.options).some(option => option.value === item.gradientColor)) {
    gradientColor.add(new Option('Color de la paleta anterior',item.gradientColor))
    gradientColor.value = item.gradientColor
  }
  const sample = form.querySelector('.person-background-options .person-gradient')
  gradientColor.addEventListener('change',() => { sample.style.cssText = profileGradientStyle(gradientColor.value) })
  backgroundButtons.forEach(button => button.addEventListener('click',() => {
    if (button.dataset.profileBackground === 'cover' && coverSample.hidden) {
      coverEditor.open = true
      coverInput.click()
      return
    }
    setBackground(button.dataset.profileBackground)
  }))
  for (const editor of form.querySelectorAll('[data-frame-editor]')) {
    const field = editor.dataset.frameEditor
    const fileInput = editor.querySelector('input[type="file"]')
    const remove = editor.querySelector('input[type="checkbox"]')
    const preview = editor.querySelector('img')
    const adjustments = editor.querySelector('.person-image-adjustments')
    const source = workspaceImage(item?.[field])
    let objectUrl
    const imageStatus = editor.querySelector('[data-person-image-status]')
    function syncImage() {
      const available = Boolean((objectUrl || source) && !remove?.checked)
      imageStatus.textContent = available ? 'Cargada' : 'Añadir'
      adjustments.hidden = !available
      if (field !== 'cover') return
      coverSample.hidden = !available
      if (available) {
        coverSample.src = preview.src
        coverSample.style.cssText = preview.style.cssText
      } else {
        coverSample.removeAttribute('src')
        setBackground('gradient')
      }
    }
    fileInput.addEventListener('change',() => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
        previews.delete(objectUrl)
      }
      const file = fileInput.files[0]
      objectUrl = file ? URL.createObjectURL(file) : ''
      if (objectUrl) {
        previews.add(objectUrl)
        if (remove) remove.checked = false
      }
      const frame = file ? personImageFrame() : savedPersonFrame(item,field)
      editor.querySelectorAll('[data-frame-axis]').forEach(input => { input.value = frame[input.dataset.frameAxis] })
      if (objectUrl || source) preview.src = objectUrl || source
      else preview.removeAttribute('src')
      preview.style.cssText = personFrameStyle(frame)
      syncImage()
      if (file && field === 'cover') setBackground('cover')
    })
    remove?.addEventListener('change',() => {
      if (remove.checked && fileInput.files.length) {
        fileInput.value = ''
        fileInput.dispatchEvent(new Event('change'))
      }
      syncImage()
    })
    editor.addEventListener('input',event => {
      if (event.target.matches('[data-frame-axis]')) {
        preview.style.cssText = personFrameStyle(readPersonImageFrame(editor))
        if (field === 'cover') coverSample.style.cssText = preview.style.cssText
      }
    })
  }
  modal.addEventListener('close',() => previews.forEach(url => URL.revokeObjectURL(url)),{ once:true })
}
function editPage(page) {
  const key = page?.id || id()
  editForm(page ? 'Editar página' : 'Nueva página', field('Título','title',page?.title,'required maxlength="100"'), async values => {
    const ok = await change(data => upsert(data.pages, { id:key, ...(page ? {} : { blocks: [] }), ...values }, Boolean(page)))
    if (ok) go('page/' + key)
    return ok
  }, page && (async () => {
    const ok = await change(data => { data.pages = data.pages.filter(p => p.id !== key) })
    if (ok) go('home')
    return ok
  }))
}
function editBlock(page, block) {
  const key = block?.id || id()
  const form = editForm(block ? 'Editar bloque' : 'Añadir bloque',
    select('Tipo','type',Object.entries(types),block?.type || 'text') + '<div id="block-fields"></div>',
    values => change(data => {
      const entry = { id:key, type:values.type }
      if (values.type === 'table') {
        entry.headers = values.headers.split('|').map(value => value.trim())
        entry.rows = values.rows.trim() ? values.rows.split('\n').map(row => row.split('|').map(value => value.trim())) : []
        if (entry.rows.some(row => row.length !== entry.headers.length)) throw Error('Columnas desiguales')
      } else {
        entry.text = values.text
        if (values.type === 'image') entry.alt = values.alt
        if (values.type === 'check') entry.checked = block?.checked || false
      }
      upsert(nameBy(data.pages,page.id).blocks, entry, Boolean(block))
    }), block && (() => change(data => {
      const p = nameBy(data.pages,page.id)
      p.blocks = p.blocks.filter(b => b.id !== key)
    })))
  function fields() {
    const type = form.elements.type.value
    const previous = block?.type === type ? block : null
    form.querySelector('#block-fields').innerHTML = type === 'table'
      ? field('Columnas (separadas por |)','headers',previous?.headers.join(' | ') || 'Nombre | Estado','required') +
        area('Filas (una por línea, con celdas separadas por |)','rows',previous?.rows.map(row => row.join(' | ')).join('\n'))
      : type === 'image'
        ? field('URL de la imagen','text',previous?.text,'type="url" inputmode="url" autocapitalize="off" spellcheck="false" pattern="https?://.+" required') + field('Descripción de la imagen','alt',previous?.alt)
        : area('Contenido','text',previous?.text,'required')
    const rows = form.elements.rows
    if (rows) {
      const validate = () => {
        const width = form.elements.headers.value.split('|').length
        const invalid = rows.value.trim() && rows.value.split('\n').some(row => row.split('|').length !== width)
        rows.setCustomValidity(invalid ? 'Cada fila debe tener tantas celdas como columnas.' : '')
      }
      rows.addEventListener('input',validate)
      form.elements.headers.addEventListener('input',validate)
      validate()
    }
  }
  form.elements.type.onchange = fields
  fields()
}
function search(mine = false) {
  if (outlineBusy() || saving) {
    notify(saving ? 'Espera a que termine el guardado.' : 'Guarda o cancela la edición antes de buscar.','warning')
    return
  }
  const me = myPerson()
  const today = localDay()
  const projects = new Map(state.projects.map(project => [project.id,project]))
  const entries = listedBrands().map(([key,title]) => ({
    title,action:'nav',id:brandRoute(key),detail:'Marca',icon:'brands',terms:searchKey(title)
  }))
  const tasks = state.tasks.filter(isActiveTask).map(task => {
    const project = projects.get(task.project)
    const brand = project?.brand || 'Sin marca'
    const people = assigneeNames(task)
    const detail = [brand,project?.name,people].filter(Boolean).join(' · ')
    return { task,title:task.title || 'Sin nombre',id:task.id,action:'find-task',detail,
      terms:searchKey([task.title,detail,task.description,task.postType,task.copy,task.format].join(' ')) }
  }).sort((a,b) => Number(a.task.status === 'done') - Number(b.task.status === 'done') ||
    (a.task.due || '9999').localeCompare(b.task.due || '9999'))
  const pages = state.pages.map(page => ({
    title:page.title,action:'nav',id:'page/' + page.id,detail:'Página',icon:'page',
    terms:searchKey([page.title,...page.blocks.map(block => block.text)].join(' '))
  }))
  const pending = me ? tasks.filter(({ task }) => pendingForPerson(task,me.id)) : []
  const all = [...entries,...tasks,...pages]
  openDialog('Buscar en Ideario',`<div class="finder">
    <input id="query" type="search" enterkeyhint="search" autocomplete="off" aria-label="Buscar en Ideario">
    <div class="finder-tools">
      ${me ? `<button type="button" data-scope="all">Todo</button><button type="button" data-scope="mine">Mis pendientes</button>` : ''}
      <span role="status"></span>
    </div>
    <div id="results"></div>
  </div>`,'search')
  const finder = modal.querySelector('.finder')
  const input = finder.querySelector('#query')
  const results = finder.querySelector('#results')
  const choices = statusOptions(state)
  function row({ task,title,action,id,detail,icon }) {
    const late = task && isOverdue(task,today)
    const due = task?.due === today ? 'Hoy' : task ? dateLabel(task.due) : ''
    const year = task?.due && task.due.slice(0,4) !== today.slice(0,4) ? ' ' + task.due.slice(0,4) : ''
    return `<button type="button" class="result" data-action="${action}" data-id="${esc(id)}">
      <span class="find-icon">${menuIcon(icon || 'check')}</span>
      <span class="find-title"><strong>${esc(title)}</strong><small>${esc(detail)}</small></span>
      ${task ? `<span class="find-meta">${taskStatus(task,choices)}<small class="${late ? 'late' : ''}">${late ? 'Vencida · ' : ''}${esc(due + year)}</small></span>` : menuIcon('chevron')}
    </button>`
  }
  let matches
  let shown
  const more = document.createElement('button')
  more.className = 'btn find-more'
  more.type = 'button'
  more.textContent = 'Mostrar más'
  function append() {
    const batch = matches.slice(shown,shown+25)
    shown += batch.length
    results.insertAdjacentHTML('beforeend',batch.map(row).join(''))
    if (shown < matches.length) results.append(more)
  }
  more.onclick = () => {
    const next = shown
    more.remove()
    append()
    results.children[next]?.focus()
  }
  function update() {
    input.placeholder = mine ? 'Filtrar mis pendientes' : 'Marcas, tareas o páginas'
    for (const button of finder.querySelectorAll('[data-scope]')) {
      button.setAttribute('aria-pressed',String((button.dataset.scope === 'mine') === mine))
    }
    const words = searchKey(input.value.trim()).split(/\s+/)
    matches = (mine ? pending : all).filter(item => words.every(word => item.terms.includes(word)))
    finder.querySelector('[role=status]').textContent = matches.length + (matches.length === 1 ? ' resultado' : ' resultados')
    shown = 0
    results.replaceChildren()
    results.scrollTop = 0
    if (matches.length) append()
    else results.innerHTML = `<p class="empty">${mine && !pending.length ? 'No tienes tareas pendientes.' : 'Sin coincidencias. Prueba con otro nombre o marca.'}</p>`
  }
  for (const button of finder.querySelectorAll('[data-scope]')) {
    button.onclick = () => { mine = button.dataset.scope === 'mine'; update() }
  }
  input.oninput = update
  finder.onkeydown = event => {
    if (event.isComposing) return
    const first = results.querySelector('.result')
    if (event.target === input && event.key === 'Enter') {
      event.preventDefault()
      first?.click()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const down = event.key === 'ArrowDown'
      const current = event.target.closest('#results button')
      if (!current && event.target !== input) return
      if (!down && !current) return
      event.preventDefault()
      if (down) (current ? current.nextElementSibling : first)?.focus()
      else (current.previousElementSibling || input).focus()
    }
  }
  update()
  if (!mine) input.focus()
  else finder.querySelector('[aria-pressed=true]')?.focus()
}
function moveBlock(pageId, blockId, target) {
  return change(data => {
    const list = nameBy(data.pages,pageId)?.blocks
    const from = list?.findIndex(b => b.id === blockId) ?? -1
    if (from < 0) return
    const to = typeof target === 'number' ? from + target : list.findIndex(b => b.id === target)
    if (to < 0 || to >= list.length || from === to) return
    list.splice(to, 0, ...list.splice(from,1))
  })
}

function openTaskOptions(key,button) {
  const task = nameBy(state.tasks,key)
  if (!task) return
  const popover = app.querySelector('#task-options')
  popover.setAttribute('aria-label','Opciones de ' + task.title)
  popover.innerHTML = `<p class="brand-options-label">${esc(task.title)}</p>
    <button type="button" data-action="edit-task" data-id="${esc(key)}">${menuIcon('edit')}Editar tarea</button>
    <hr>
    <button type="button" class="brand-option-danger" data-action="remove-task" data-id="${esc(key)}">${menuIcon('trash')}Eliminar tarea</button>`
  showRowOptions(popover,button)
}

function openBrandOptions(entry,button) {
  const [key,month] = JSON.parse(entry)
  const brand = brandForKey(key)
  if (!brand) return
  const popover = app.querySelector('#brand-options')
  const label = month ? (month === 'undated' ? 'Sin mes' : monthLabel(month)) : brand.name
  const item = (icon,action,text,danger = false) => `<button type="button" data-action="${action}" data-id="${esc(entry)}"${danger ? ' class="brand-option-danger"' : ''}>${menuIcon(icon)}${text}</button>`
  const address = new URL(location.href)
  address.hash = brandAddress(key,month || 'all')
  popover.setAttribute('aria-label','Opciones de ' + label)
  popover.innerHTML = `<p class="brand-options-label">${esc(label)}</p>
    ${item('link','copy-brand-link','Copiar enlace')}
    <a href="${esc(address.href)}" target="_blank" rel="noopener">${menuIcon('external')} Abrir en una nueva pestaña</a>
    <hr>
    ${month ? (month === 'undated' ? '' : item('duplicate','duplicate-sidebar-month','Duplicar mes') + item('timeline','move-sidebar-month','Mover a otro mes'))
      : item('page','open-sidebar-brand','Abrir tablero') + item('plus','add-brand-month-option','Añadir mes') +
        (key ? item('duplicate','duplicate-sidebar-brand','Duplicar marca') + item('edit','rename-sidebar-brand','Renombrar marca') : '')}
    ${item('trash','remove-sidebar-brand-entry',month ? 'Eliminar mes' : key ? 'Eliminar marca' : 'Eliminar Sin marca y sus tareas',true)}`
  showRowOptions(popover,button)
}

function showRowOptions(popover,button) {
  if (popover.matches(':popover-open')) {
    const same = button.getAttribute('aria-expanded') === 'true'
    popover.hidePopover()
    if (same) return
  }
  button.setAttribute('aria-expanded','true')
  popover.onbeforetoggle = event => {
    if (event.newState === 'closed') button.setAttribute('aria-expanded','false')
  }
  popover.showPopover({ source:button })
  const bounds = button.getBoundingClientRect()
  const left = Math.min(Math.max(8,bounds.right - popover.offsetWidth),window.innerWidth - popover.offsetWidth - 8)
  const top = bounds.bottom + popover.offsetHeight + 8 <= window.innerHeight
    ? bounds.bottom + 4
    : Math.max(8,bounds.top - popover.offsetHeight - 4)
  popover.style.left = left + 'px'
  popover.style.top = top + 'px'
  popover.querySelector('button').focus({ preventScroll:true })
}

function withBrandEntry(action) {
  return entry => {
    const [key,month] = JSON.parse(entry)
    const brand = brandForKey(key)
    if (!brand) return
    const options = app.querySelector('#brand-options')
    options?.hidePopover()
    action(brand,month)
  }
}

async function copyBrandLink(brand,month) {
  const address = new URL(location.href)
  address.hash = brandAddress(brand.key,month || 'all')
  try {
    await navigator.clipboard.writeText(address.href)
    notify('Enlace copiado.')
  } catch {
    openDialog('Copiar enlace',`<div class="brand-copy-field">${field('Enlace','link',address.href,'readonly')}</div>`)
    modal.querySelector('input').select()
  }
}

const actions = {
  'skip-content': () => {
    const content = document.getElementById('contenido')
    content?.focus({ preventScroll:true })
    content?.scrollIntoView({ block:'start' })
  },
  nav: (key,button) => {
    if (modal.open) modal.close()
    go(key)
  },
  'sidebar-toggle': () => {
    if (!desktopView && mobileLayout.matches) return actions.menu()
    if (mobileMenu) return actions.menu()
    sidebarCollapsed = !sidebarCollapsed
    try { localStorage.setItem('nexo-sidebar',sidebarCollapsed ? 'compact' : 'expanded') } catch {}
    syncSidebar()
  },
  menu: () => {
    mobileMenu = !mobileMenu
    // Celular: abrir o cerrar «Más» solo cambia el menú, sin redibujar toda la app (se siente instantáneo).
    const sidebar = app.querySelector('#workspace-sidebar')
    if (sidebar && dockNav && !desktopView && mobileLayout.matches) {
      sidebar.classList.toggle('open',mobileMenu)
      app.querySelector('.scrim')?.remove()
      if (mobileMenu) sidebar.insertAdjacentHTML('afterend','<button class="scrim" data-action="menu" aria-label="Cerrar menú"></button>')
      app.querySelectorAll('[data-action="menu"][aria-controls="workspace-sidebar"]').forEach(button => button.setAttribute('aria-expanded',String(mobileMenu)))
      syncSidebar()
      syncCovered()
    } else render()
    if (mobileMenu) animateEntrance(app.querySelector('.sidebar'),dockNav && mobileLayout.matches ? { x:0,y:24,scale:1,opacity:1,duration:240 } : { x:-16,y:0,scale:1,duration:220 })
    const focus = mobileMenu ? app.querySelector('.sidebar-close') : app.querySelector('.sidebar-toggle')
    focus?.focus({ preventScroll:true })
  },
  logout: signOut,
  'brand-access': editBrandAccess,
  'toggle-approved': key => {
    const task = nameBy(state.tasks,key)
    if (!task) return
    const approved = !task.approved
    change(data => {
      const current = nameBy(data.tasks,key)
      if (!current) throw Error('La tarea fue eliminada.')
      if (approved) current.approved = true
      else delete current.approved
    }).then(ok => { if (ok !== false) notify(approved ? 'Tarea aprobada.' : 'Se quitó la aprobación.','success') })
      .catch(() => {})
    if (approved) celebrateApproval(key)
  },
  'toggle-share-permission': key => {
    const person = nameBy(state.people,key)
    if (!person || !workspaceSession.admin) return
    const allow = !person.canShareClients
    change(data => { const target = nameBy(data.people,key); if (target) target.canShareClients = allow })
      .then(ok => { if (ok !== false) notify(allow ? `${person.name} ya puede compartir el código y QR con clientes.` : `${person.name} ya no puede compartir el QR.`,"success") })
      .catch(() => {})
  },
  'task-resources': key => {
    const task = nameBy(state.tasks,key)
    if (!task) return
    editTask(task)
    modal.querySelector('#task-resources-tab').click()
    const field = modal.querySelector('[name="references"]')
    field.focus({ preventScroll:true })
    field.scrollIntoView({ block:'center' })
  },
  'task-comments': key => showTaskComments(nameBy(state.tasks,key)),
  'share-month': key => { const [brand,month] = JSON.parse(key); shareMonth(brand,month) },
  'client-activity': showClientActivity,
  inbox: showInbox,
  'connection-status': showConnectionStatus,
  'install-app': installApp,
  appearance: editAppearance,
  'edit-profile': editProfile,
  search: () => search(),
  'all-pending': () => search(true),
  'find-task': id => {
    const task = nameBy(state.tasks,id)
    if (task && isActiveTask(task)) openBrandTask(task)
  },
  'timeline-brand': key => {
    timelineBrandKey = key
    renderWithMotion('.timeline-page')
    app.querySelector('.timeline-brands [aria-pressed="true"]')?.focus({ preventScroll:true })
  },
  'timeline-view': key => {
    timelineView = key
    renderWithMotion('.timeline-page')
    app.querySelector('.timeline-view-bar [aria-pressed="true"]')?.focus({ preventScroll:true })
  },
  'timeline-add': stage => editTask(null,stage,undefined,selectedTimelineBrand()),
  'timeline-add-day': day => editTask(null,'todo',day,selectedTimelineBrand()),
  'timeline-select-day': (day,button) => {
    const source = button.closest('.timeline-mini') ? '.timeline-mini-grid' : '.timeline-activity-chart'
    timelineDate = day
    timelineMonth = day.slice(0,7)
    timelineWeek = weekStart(day)
    renderWithMotion('#timeline-agenda')
    app.querySelector(`${source} [aria-pressed="true"]`)?.focus({ preventScroll:true })
  },
  'timeline-step-month': offset => {
    const month = timelineMonth || (timelineDate || calendarToday()).slice(0,7)
    timelineMonth = offsetMonth(month,Number(offset))
    renderWithMotion('.timeline-mini-grid',Math.sign(Number(offset)) * 8)
    app.querySelector(`.timeline-mini [data-id="${CSS.escape(offset)}"]`)?.focus({ preventScroll:true })
  },
  'timeline-week': offset => { timelineWeek = calendarShift(timelineWeek || weekStart(calendarToday()),Number(offset) * 7); renderWithMotion('.timeline-scroll',Math.sign(Number(offset)) * 12) },
  'timeline-today': () => { timelineWeek = ''; renderWithMotion('.timeline-scroll') },
  'cal-view': key => { calendarView = key; renderWithMotion('.cal-grid') },
  'cal-select': day => { calendarDate = day; renderWithMotion('.cal-grid') },
  'cal-day': day => { calendarDate = day; calendarView = 'day'; renderWithMotion('.cal-grid') },
  'cal-step': offset => stepCalendar(Number(offset)),
  'cal-mini-step': offset => stepCalendar(Number(offset),'month'),
  'cal-new': day => editTask(null,'todo',day),
  'toggle-brand-menu': () => {
    brandsMenuOpen = !brandsMenuOpen
    render()
    app.querySelector('.sidebar-brands-toggle').focus({ preventScroll:true })
  },
  'toggle-brand-months': (key,button) => {
    const expanded = button.getAttribute('aria-expanded') !== 'true'
    expandedBrandMenus.set(key,expanded)
    button.setAttribute('aria-expanded',String(expanded))
    document.getElementById(button.getAttribute('aria-controls')).hidden = !expanded
  },
  'new-sidebar-brand': () => createSidebarBrand(),
  'sidebar-brand-options': openBrandOptions,
  'add-brand-month': key => addBrandMonth(brandForKey(key)),
  'add-brand-month-option': withBrandEntry(addBrandMonth),
  'duplicate-sidebar-brand': withBrandEntry(createSidebarBrand),
  'rename-sidebar-brand': withBrandEntry(editBrandName),
  'open-sidebar-brand': withBrandEntry(brand => go(brandRoute(brand.key),{ month:'all' })),
  'duplicate-sidebar-month': withBrandEntry(editBrandMonth),
  'move-sidebar-month': withBrandEntry((brand,month) => editBrandMonth(brand,month,true)),
  'remove-sidebar-brand-entry': withBrandEntry(removeBrandEntry),
  'remove-brand-table': withBrandEntry(removeBrandTable),
  'copy-brand-link': withBrandEntry(copyBrandLink),
  'add-brand-month-task': withBrandEntry((brand,month) => {
    go(brandRoute(brand.key),{ month })
    editTask(null,'todo')
  }),
  'brand-menu-month': entry => {
    const [key,month] = JSON.parse(entry)
    const fromMobileMenu = mobileMenu
    chooseMonth(month)
    if (route === brandRoute(key) && !fromMobileMenu) {
      location.hash = brandAddress(key,month)
      renderWithMotion('.brand-task-groups')
    } else go(brandRoute(key),{ month })
    const focus = fromMobileMenu
      ? '.mobile-nav [data-id="brands"]'
      : '.sidebar-brand-month[aria-current="page"]'
    app.querySelector(focus)?.focus({ preventScroll:true })
  },
  'toggle-brand-summary': (_,button) => {
    compactBrand = button.closest('.brand-banner').classList.toggle('compact-brand')
    button.setAttribute('aria-expanded',String(!compactBrand))
    try { localStorage.setItem('ideario-compact-brand',String(compactBrand)) } catch {}
  },
  'open-brand': (key,button) => {
    const source = reducedMotion.matches ? null : button?.closest('.brand-overview-card')?.getBoundingClientRect()
    go(key,{ person:personFilter,source })
  },
  'my-pending': () => {
    const me = myPerson()
    if (!me) return
    const clear = personFilter === me.id && brandStatusFilter === 'pending'
    personFilter = clear ? '' : me.id
    brandStatusFilter = clear ? '' : 'pending'
    renderWithMotion('.brand-task-groups')
    app.querySelector('[data-action=my-pending]')?.focus({ preventScroll:true })
  },
  'reset-brand-filters': () => {
    personFilter = projectFilter = brandStatusFilter = brandSearch = ''
    brandSort = 'original'
    renderWithMotion('.brand-task-groups')
    app.querySelector('#brandSearch')?.focus({ preventScroll:true })
  },
  'brand-layout': layout => {
    if (outlineBusy() && !confirm('Tienes cambios sin guardar en una tarea. ¿Descartarlos?')) return
    brandLayout = layout === 'table' ? 'table' : 'list'
    try { localStorage.setItem('nexo-brand-layout',brandLayout) } catch {}
    openOutline = ''
    outlineDrafts.clear()
    render()
  },
  'brand-timeline': key => { timelineBrandKey = key; go('timeline') },
  'task-team-notes': id => {
    const task = nameBy(state.tasks,id)
    if (!task) return
    openDialog(task.title,teamNotesPanel(task),'chat')
    modal.addEventListener('close',() => modal.querySelector('team-notes')?.remove(),{ once:true })
  },
  'duplicate-month': () => editBrandMonth(currentBrand(),brandMonth()),
  'summary-filter': key => {
    summaryFilter = key
    render()
    const control = app.querySelector(`[data-action="summary-filter"][data-id="${key}"]`)
    control?.focus({ preventScroll:true })
    if (key !== 'all') {
      const showTasks = () => {
        if (!control?.isConnected) return
        const section = app.querySelector('#summary-tasks')
        section.scrollIntoView({ block:'start' })
        animateEntrance(section,{ y:6,scale:1,opacity:.74,duration:200 })
      }
      if (reducedMotion.matches) showTasks()
      else setTimeout(showTasks,300)
    }
  },
  'new-task': key => editTask(null,key || 'todo'),
  'edit-formats': editLabels,
  'edit-labels': editLabels,
  'edit-task-colors': editTaskColors,
  'rename-brand': editBrandName,
  'brand-photo': () => app.querySelector('#brandPhoto').click(),
  'brand-cover-upload': () => app.querySelector('#brandCover').click(),
  'brand-cover-remove': removeBrandCover,
  'brand-cover-adjust': adjustBrandCover,
  'edit-field-labels': editFieldLabels,
  'task-options': openTaskOptions,
  'remove-task': key => { const task = nameBy(state.tasks,key); if (task) confirmRemoveTask(task) },
  'remove-link': (_,button) => removeTaskLink(button),
  'edit-task': key => { const task = nameBy(state.tasks,key); if (task) editTask(task) },
  // Desde el robot: abre la tarea en su marca (o en su ventana si no tiene marca o está archivada).
  'go-task': key => {
    const task = nameBy(state.tasks,key)
    if (!task) return
    if (outlineBusy() || saving || hasInlineDraft()) return notify('Guarda tus cambios antes de abrir otra tarea.','warning')
    if (!brandKey(nameBy(state.projects,task.project)?.brand) && isActiveTask(task)) {
      assistantPanel.hidden = true
      renderAssistantShell()
      return editTask(task)
    }
    if (!openTaskFocus(task)) notify('Esta tarea ya no está disponible.','warning')
  },
  'new-project': () => editEntity('projects'),
  'edit-project': key => editEntity('projects',nameBy(state.projects,key)),
  'new-person': () => editEntity('people'),
  'edit-person': key => editEntity('people',nameBy(state.people,key)),
  'project-tasks': key => {
    go(brandRoute(brandKey(nameBy(state.projects,key)?.brand)),{ month:'all' })
    projectFilter = key
    render()
  },
  'project-week': offset => {
    projectWeek = calendarShift(projectWeek || weekStart(calendarToday()),Number(offset) * 7)
    renderWithMotion('.project-activity-table',Math.sign(Number(offset)) * 7)
    app.querySelector(`.project-week-controls [data-id="${CSS.escape(offset)}"]`)?.focus({ preventScroll:true })
  },
  'person-tasks': key => go('brands',{ month:'all',person:key }),
  'new-page': () => editPage(),
  'rename-page': () => editPage(findPage()),
  'new-block': () => editBlock(findPage()),
  'edit-block': key => { const page = findPage(); editBlock(page,nameBy(page.blocks,key)) },
  'block-up': key => moveBlock(findPage().id,key,-1),
  'block-down': key => moveBlock(findPage().id,key,1)
}
function setTaskChoiceExtra(button,expanded) {
  const extra = button.nextElementSibling
  extra.hidden = !expanded
  button.setAttribute('aria-expanded',String(expanded))
  button.lastElementChild.textContent = expanded
    ? 'Cancelar nuevo ' + button.dataset.revealChoice
    : 'Añadir ' + button.dataset.revealChoice
  const input = extra.querySelector('input')
  if (expanded) input.focus()
  else input.value = ''
}

function toggleTaskPicker(button) {
  const picker = document.getElementById(button.getAttribute('aria-controls'))
  if (picker.matches(':popover-open')) {
    picker.hidePopover()
    return
  }
  picker.onbeforetoggle = event => {
    button.setAttribute('aria-expanded',String(event.newState === 'open'))
  }
  const search = picker.querySelector('[data-choice-search]')
  if (search) {
    const choices = [...picker.querySelectorAll('[data-task-option]')]
    search.value = ''
    search.oninput = () => {
      const text = searchKey(search.value.trim())
      for (const option of choices) option.hidden = !searchKey(option.textContent).includes(text)
      picker.querySelector('.picker-empty').hidden = choices.some(option => !option.hidden)
      picker.scrollTop = 0
    }
    search.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing) return
      event.preventDefault()
      choices.find(option => !option.hidden)?.click()
    }
    search.oninput()
  }
  picker.showPopover({ source:button })
  positionTaskPicker(picker,button)
  const selected = picker.querySelector('[aria-pressed="true"]')
  if (search && !touchScreen.matches) search.focus({ preventScroll:true })
  else selected?.focus({ preventScroll:true })
  if (selected) picker.scrollTop = Math.max(0,selected.offsetTop - picker.clientHeight / 2)
}

// Ventana de texto: junto a la celda en pantallas grandes; arriba y a lo ancho en celulares (el teclado ocupa la parte de abajo).
function positionTextPanel(panel,button) {
  if (window.innerWidth < 701) {
    panel.style.left = '8px'
    panel.style.top = 'calc(8px + env(safe-area-inset-top))'
    return
  }
  positionTaskPicker(panel,button)
}

function positionTaskPicker(picker,button) {
  const rect = button.getBoundingClientRect()
  picker.style.left = Math.max(8,Math.min(rect.left,window.innerWidth - picker.offsetWidth - 8)) + 'px'
  const viewport = window.visualViewport
  const minTop = (viewport?.offsetTop || 0) + 8
  const height = viewport?.height || innerHeight
  picker.style.maxHeight = Math.min(360,height - 16) + 'px'
  const maxTop = minTop + height - picker.offsetHeight - 16
  const top = rect.bottom + 4 <= maxTop ? rect.bottom + 4 : rect.top - picker.offsetHeight - 4
  picker.style.top = Math.max(minTop,Math.min(top,maxTop)) + 'px'
}

function applyBrandFilter(trigger, value) {
  if (value === trigger.dataset.brandFilter) return
  if (hasInlineDraft()) {
    notify('Guarda o cancela la edición de la celda antes de cambiar el filtro.')
    return
  }
  switch (trigger.id) {
    case 'brandMonth':
      chooseMonth(value)
      location.hash = brandAddress(currentBrand().key,value)
      break
    case 'personFilter': personFilter = value; break
    case 'projectFilter': projectFilter = value; break
    case 'brandStatus': brandStatusFilter = value; break
    case 'brandSort': brandSort = value; break
  }
  renderWithMotion('.brand-task-groups')
  document.getElementById(trigger.id)?.focus({ preventScroll:true })
}

function toggleBrandFilter(trigger) {
  const panel = trigger.nextElementSibling
  if (panel.matches(':popover-open')) {
    panel.hidePopover()
    return
  }

  const isMonth = trigger.id === 'brandMonth'
  const choices = [...panel.querySelectorAll('[data-filter-value]')]
  const years = [...panel.querySelectorAll('[data-filter-year]')]
  const steps = [...panel.querySelectorAll('[data-year-step]')]
  let selected = trigger.dataset.brandFilter
  const initialYear = (monthPattern.test(selected) ? selected : currentMonth()).slice(0,4)
  let yearIndex = years.findIndex(group => group.dataset.filterYear === initialYear)
  const controller = new AbortController()
  const position = () => positionTaskPicker(panel,trigger)

  function setYear(index) {
    yearIndex = index
    years.forEach((group,i) => { group.hidden = i !== yearIndex })
    panel.querySelector('strong').textContent = years[yearIndex].dataset.filterYear
    steps[0].disabled = yearIndex === 0
    steps[1].disabled = yearIndex === years.length - 1
  }

  function select(value) {
    selected = value
    choices.forEach(choice => choice.setAttribute('aria-pressed',String(choice.dataset.filterValue === selected)))
  }

  function close() {
    panel.hidePopover()
    trigger.focus({ preventScroll:true })
  }

  panel.onclick = event => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.hasAttribute('data-year-step')) {
      setYear(yearIndex + Number(button.dataset.yearStep))
      position()
      if (button.disabled) years[yearIndex].querySelector('[data-filter-value]')?.focus()
      return
    }
    const { filterCommand,filterValue } = button.dataset
    if (isMonth && filterValue !== undefined) {
      select(filterValue)
      return
    }
    close()
    if (filterCommand !== 'cancel') applyBrandFilter(trigger,isMonth ? selected : filterValue)
  }

  panel.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    if (!event.target.hasAttribute('data-filter-value')) return
    const visible = choices.filter(choice => !choice.closest('[hidden]'))
    const index = visible.indexOf(event.target)
    const step = { ArrowLeft:-1,ArrowRight:1,ArrowUp:isMonth ? -3 : -1,ArrowDown:isMonth ? 3 : 1 }[event.key]
    if (step === undefined && !['Home','End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1 :
      Math.max(0,Math.min(visible.length - 1,index + step))
    visible[next]?.focus()
  }

  select(selected)
  if (isMonth) setYear(yearIndex)
  panel.showPopover({ source:trigger })
  trigger.setAttribute('aria-expanded','true')
  panel.addEventListener('beforetoggle',event => {
    if (event.newState !== 'closed') return
    trigger.setAttribute('aria-expanded','false')
    controller.abort()
  },{ signal:controller.signal })
  window.addEventListener('resize',position,{ signal:controller.signal })
  document.addEventListener('scroll',event => {
    if (!panel.contains(event.target)) position()
  },{ capture:true,passive:true,signal:controller.signal })
  position()
  const active = choices.find(choice => choice.dataset.filterValue === selected)
  active?.focus()
}

document.addEventListener('toggle', event => {
  const menu = event.target
  if (!(menu instanceof HTMLElement) || !menu.matches('.tab-menu') || event.newState !== 'open') return
  const tab = app.querySelector(`[popovertarget="${menu.id}"]`)
  if (!tab) return
  const box = tab.getBoundingClientRect()
  const rail = tab.closest('.top-tabs') && getComputedStyle(tab.parentElement).position === 'fixed'
  const top = rail ? Math.max(12,Math.min(box.top,innerHeight - 440)) : Math.round(box.bottom + 10)
  if (menu.id === 'tab-menu-brands') {
    const search = menu.querySelector('[data-find-brand]')
    search.value = ''
    filterBrandDirectory(menu)
    menu.querySelector('.tab-menu-list').scrollTop = 0
    menu.style.maxHeight = `min(560px, calc(100dvh - ${top + 12}px))`
    if (!touchScreen.matches) search.focus({ preventScroll:true })
  }
  if (menu.id === 'cover-tools' || menu.id === 'brand-more-tools') {
    menu.style.top = Math.min(top,innerHeight - menu.offsetHeight - 10) + 'px'
    menu.style.left = Math.max(10,box.right - menu.offsetWidth) + 'px'
    return
  }
  menu.style.top = top + 'px'
  menu.style.left = Math.round(Math.max(12,Math.min(rail ? box.right + 18 : box.left,innerWidth - menu.offsetWidth - 12))) + 'px'
},true)

document.addEventListener('click', event => {
  const copy = event.target.closest('[data-copy-field]')
  if (copy) return copyTaskField(copy)
  const picked = event.target.closest(':is(.account-menu,.tab-menu) [data-action]')
  if (picked) picked.closest('[popover]')?.hidePopover?.()
  const toolsToggle = event.target.closest('.brand-tools-toggle')
  if (toolsToggle) {
    brandToolsOpen = !brandToolsOpen
    toolsToggle.setAttribute('aria-expanded',String(brandToolsOpen))
    return
  }
  const filter = event.target.closest('[data-brand-filter]')
  if (filter) {
    toggleBrandFilter(filter)
    return
  }
  const dateTrigger = event.target.closest('[data-date-toggle]')
  if (dateTrigger) {
    toggleDatePicker(dateTrigger)
    return
  }
  const toggle = event.target.closest('[data-choice-toggle]')
  if (toggle) {
    toggleTaskPicker(toggle)
    return
  }
  const option = event.target.closest('[data-task-option]')
  if (option) {
    const choices = option.closest('.task-choices')
    const input = choices.querySelector('input[type="hidden"]')
    const button = choices.querySelector('[data-choice-toggle]')
    const pill = option.querySelector('.task-pill')
    input.value = option.dataset.taskOption
    const list = option.closest('.task-picker-options')
    list.querySelectorAll('[data-task-option]').forEach(item => {
      item.setAttribute('aria-pressed',String(item === option))
    })
    const add = choices.querySelector('[data-reveal-choice][aria-expanded="true"]')
    if (add) setTaskChoiceExtra(add,false)
    if (button) {
      button.querySelector('.task-pill').replaceWith(pill.cloneNode(true))
      button.setAttribute('aria-label',taskFieldLabel(input.name) + ': ' + pill.textContent.trim())
      list.hidePopover()
      button.focus({ preventScroll:true })
    }
    return
  }
  const addChoice = event.target.closest('[data-reveal-choice]')
  if (addChoice) {
    setTaskChoiceExtra(addChoice,addChoice.nextElementSibling.hidden)
    return
  }

  const clearLink = event.target.closest('[data-clear-link]')
  if (clearLink) {
    const input = clearLink.form.elements[clearLink.dataset.clearLink]
    input.value = ''
    input.dispatchEvent(new Event('input',{ bubbles:true }))
    input.focus()
    return
  }
  const cellButton = event.target.closest('[data-inline-task]')
  if (cellButton) {
    if (inlineEdit?.button === cellButton && inlineEdit.form.hasAttribute('popover') && !hasInlineDraft()) closeInlineEdit()
    else openInlineEdit(cellButton)
    return
  }
  if (inlineEdit?.form.hasAttribute('popover') && !inlineEdit.form.contains(event.target) && !hasInlineDraft()) closeInlineEdit(false)
  const button = event.target.closest('[data-action]')
  if (button?.closest('.rail-brands') && (saving || outlineBusy())) {
    notify('Guarda la tarea antes de cambiar de marca.','warning')
    return
  }
  if (button?.closest('.brand-shortcuts') && outlineBusy()) {
    notify('Guarda o cancela la tarea abierta antes de cambiar los filtros.','warning')
    return
  }
  if (button && button.dataset.action !== 'sidebar-toggle' && hasInlineDraft()) {
    notify('Guarda o cancela la edición de la celda antes de continuar.')
    return
  }
  if (button) {
    const { action,id } = button.dataset
    button.closest('#task-options')?.hidePopover()
    actions[action]?.(id,button)
    if (button.querySelector('.menu-icon') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const selector = `button[data-action="${CSS.escape(action)}"]${id ? `[data-id="${CSS.escape(id)}"]` : ''}`
      const control = button.isConnected ? button : app.querySelector(`${selector}:has(>.menu-icon)`)
      if (control && !control.matches('[aria-current="page"],.icon-flash')) {
        control.classList.add('icon-flash')
        control.addEventListener('animationend',() => control.classList.remove('icon-flash'),{ once:true })
      }
    }
  }
})
document.addEventListener('keydown', event => {
  if (event.target.matches('[data-find-brand]') && !event.isComposing && event.key === 'Enter') {
    const directory = event.target.closest('[data-brand-directory]')
    const results = directory.querySelectorAll('[data-brand-name]:not([hidden])')
    if (results.length === 1) (results[0].querySelector('[data-action="open-brand"]') || results[0]).click()
    return
  }
  const option = event.target.closest('[data-task-option]')
  if (!option || !['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return
  event.preventDefault()
  const options = [...option.parentElement.querySelectorAll('[data-task-option]')]
  const index = options.indexOf(option)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 :
    (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
  options[next].focus()
})
app.addEventListener('input', event => {
  const input = event.target
  if (input.matches('[data-find-brand],[data-brand-health]')) {
    filterBrandDirectory(input.closest('[data-brand-directory]'))
    return
  }
  if (input.closest('[data-cal-quick]')) {
    calendarQuickDraft[input.name] = input.value
    return
  }
  if (input.id !== 'brandSearch') return
  if (hasInlineDraft()) {
    input.value = brandSearch
    notify('Guarda o cancela la edición de la celda antes de cambiar el filtro.')
    return
  }
  const brand = currentBrand()
  if (!brand) return
  brandSearch = input.value
  app.querySelector('[data-action=reset-brand-filters]').hidden = !(brandSearch || personFilter || projectFilter || brandStatusFilter || brandSort !== 'original')
  if (inlineEdit) closeInlineEdit(false)
  const month = brandMonth()
  const tasks = filteredBrandTasks(tasksInBrandMonth(tasksForBrand(state,brand.key),month))
  app.querySelector('.brand-board-count').textContent = brandTaskCount(tasks)
  const groups = app.querySelector('.brand-task-groups')
  groups.innerHTML = renderBrandTaskGroups(tasks,brand,month)
  flushDeferredRows(groups)
})
app.addEventListener('change', async event => {
  const input = event.target
  if (input.dataset.timelineStatus) {
    const task = nameBy(state.tasks,input.dataset.timelineStatus)
    if (input.closest('.quick-status') && outlineBusy()) {
      input.value = task?.statusOption || task?.status
      notify('Guarda o cancela la tarea abierta antes de cambiar otra.','warning')
      return
    }
    if (!await changeTimelineStatus(input.dataset.timelineStatus,input.value)) input.value = task?.statusOption || task?.status
    return
  }
  if (input.id === 'brandPhoto' || input.id === 'brandCover') {
    await uploadBrandImage(input,input.id === 'brandCover' ? 'cover' : 'photo')
    return
  }
  if (input.dataset.calKind) {
    if (input.checked) calendarHidden.delete(input.dataset.calKind)
    else calendarHidden.add(input.dataset.calKind)
    renderWithMotion('.cal-grid')
    app.querySelector(`[data-cal-kind="${input.dataset.calKind}"]`)?.focus({ preventScroll:true })
  }
  if (input.dataset.check) {
    const page = findPage()
    const saved = await change(data => {
      const block = nameBy(nameBy(data.pages,page.id)?.blocks || [],input.dataset.check)
      if (block) block.checked = input.checked
    })
    if (!saved) input.checked = !input.checked
  }
})
app.addEventListener('toggle', event => {
  if (event.target.matches('.cal-undated')) calendarUndatedOpen = event.target.open
  if (event.target.matches('.cal-filters')) calendarFiltersOpen = event.target.open
  if (event.target.matches('.brand-month-group[data-month-group]') && brandMonth() === 'all' && !brandSearch.trim()) {
    const key = event.target.dataset.monthGroup
    if (event.target.open) collapsedMonths.delete(key)
    else collapsedMonths.add(key)
  }
}, true)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileMenu && !modal.open
    && event.target.closest?.('#workspace-sidebar,.mobile-nav,.scrim')) {
    event.preventDefault()
    actions.menu()
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (!modal.open && state && workspaceSession.role === 'team' && !hasInlineDraft()) search()
  }
})
let dragging
app.addEventListener('dragstart', event => {
  const block = event.target.closest('[data-drag-block]')
  const card = event.target.closest('[data-timeline-task]')
  dragging = block ? { id:block.dataset.dragBlock, type:'block' }
    : card ? { id:card.dataset.timelineTask, type:'task' } : null
  if (dragging) {
    event.dataTransfer.setData('text/plain',dragging.id)
    event.dataTransfer.effectAllowed = 'move'
  }
})
const dropTarget = event => dragging && event.target.closest(dragging.type === 'block' ? '[data-block]' : '[data-timeline-stage]')
app.addEventListener('dragover', event => {
  const target = dropTarget(event)
  if (target) {
    event.preventDefault()
    app.querySelectorAll('.drop').forEach(el => { if (el !== target) el.classList.remove('drop') })
    target.classList.add('drop')
  }
})
app.addEventListener('dragend', () => {
  dragging = null
  app.querySelectorAll('.drop').forEach(el => el.classList.remove('drop'))
})
app.addEventListener('drop', event => {
  const target = dropTarget(event)
  if (!target) return
  event.preventDefault()
  target.classList.remove('drop')
  if (dragging.type === 'block') moveBlock(findPage().id,dragging.id,target.dataset.block)
  else if (nameBy(state.tasks,dragging.id)?.status !== target.dataset.timelineStage) {
    changeTimelineStatus(dragging.id,target.dataset.timelineStage)
  }
})

function assistantDotLink() {
  const { dotUrl } = workspaceSession
  return dotUrl ? `<a class="btn assistant-dot-link" href="${esc(dotUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir Dot en ChatGPT (nueva pestaña)">Abrir Dot <span aria-hidden="true"></span></a>` : ''
}

const assistantPanel = document.querySelector('#assistant-panel')
const assistantBubble = document.querySelector('#assistant-bubble')
// En el teléfono el robot comparte la cabecera y deja libres los controles de las tareas.
function syncAssistantPosition() {
  const top = app.querySelector('.top-actions')
  if (!top) return
  const host = mobileLayout.matches && !desktopView && route !== 'home' ? top : assistantPanel.parentElement
  if (assistantBubble.parentElement !== host) host.append(assistantBubble)
}
mobileLayout.addEventListener('change',syncAssistantPosition)
const assistantChat = document.querySelector('#assistant-chat')
const assistantAlerts = document.querySelector('#assistant-alerts')
const assistantMessages = document.querySelector('#assistant-messages')
const assistantComposer = document.querySelector('#assistant-composer')
const assistantInput = document.querySelector('#assistant-input')
const assistantConnection = document.querySelector('#assistant-connection')
let assistantAvailable = null
let assistantProvider = 'local'
let assistantConnectionState
let assistantPage = 'chat'
let assistantPerson = null
const personalAlertsId = () => workspaceSession?.user?.email ? myPerson()?.id ?? null : ''
let assistantBusy = false
let assistantLastLauncher
let assistantAlertsKey
const assistantHistory = []
const announcedReminders = new Set()

let assistantMotion = 'idle'
let assistantMotionTimer
const assistantMotionTimes = {
  greet:1280, listen:960, reply:1000, celebrate:1220, alert:1150, goodbye:1250,
  dance:1650, spin:950, look:1650, peek:1300, hop:840, wake:1050, love:1500,
  wink:1100, scan:1800, saved:1450, stretch:1600
}
// Frases que el personaje dice en el resumen al hacer algunas acciones.
const assistantPhrases = {
  celebrate:['¡Buen trabajo!','¡Lo lograste!','¡Una menos!'],
  dance:['¡A darle!','♪ ♫'], love:['¡Gracias!','♥'], wake:['¡Estoy despierto!','¿Eh? ¡Aquí estoy!'],
  wink:['¡Aquí estoy!','¿En qué te ayudo?'], saved:['¡Tarea guardada!'],
  stretch:['¡Vamos allá!'], goodbye:['¡Hasta luego!'],
  spin:['¡Wiii!'], alert:['¡Ojo con esto!'], look:['¿Qué hay por aquí?'], peek:['¡Te veo!']
}
const pick = items => items[Math.floor(Math.random() * items.length)]

// Manos flotantes en el mismo sistema de coordenadas que la cabeza.
function robotHand(side) {
  return `<g transform="${side === 'left' ? 'translate(200 0) scale(-1 1)' : 'translate(0 0)'}">
    <g class="bot-hand bot-hand-${side}" stroke="#17171b" stroke-width="4" stroke-linejoin="round">
      <path d="M163 164c-7-3-14-12-11-16q3-4 10 1l-3-13c-1-7 7-8 9-2l2 7v-11c0-7 9-7 9 0v12l2-7c2-6 10-4 9 3l-3 16q-1 10-10 12Z" fill="#fdf8ee"/>
      <rect x="160" y="161" width="23" height="11" rx="5" fill="#b28af0" transform="rotate(8 171 166)"/>
    </g></g>`
}

// Accesorios de Ario en el mismo plano que los ojos, las manos y la antena.
function arioGear(style) {
  switch (style) {
    case 'gamer': return `
      <path fill="#b8f400" d="M36 96Q25 46 37 44Q49 41 81 63L65 71Q53 61 46 60L48 82ZM164 96Q175 46 163 44Q151 41 119 63L135 71Q147 61 154 60L152 82Z"/>
      <path fill="none" stroke-width="12" d="M32 108C36 35 164 35 168 108"/>
      <path fill="none" stroke="#56565c" stroke-width="5" d="M32 108C36 35 164 35 168 108"/>
      <path fill="#ff38aa" d="M145 17h6v-5h12v5h5v6h5v-6h5v-5h12v5h5v17h-6v6h-6v6h-6v6h-12v-6h-6v-6h-7v-6h-7Z"/>
      <path stroke="#fff" stroke-width="4" d="M153 25v-4h5"/>`
    case 'vision': return `
      <path fill="#acaeff" d="M38 102h14v15H38zm110 0h14v15h-14Z"/>
      <path fill="#bbbfff" fill-opacity=".2" stroke="#d3d9ff" stroke-width="3" d="M43 105Q43 92 55 91Q100 86 145 91Q157 92 157 105V121Q156 134 140 134Q118 134 111 125Q100 113 89 125Q82 134 60 134Q43 134 43 119Z"/>
      <path fill="none" stroke="#fff" stroke-width="4" d="M50 103l7-6m-5 13 12-12m79 1 6 6"/>`
    case 'sport': return `
      <path fill="#292536" d="M31 99C32 34 168 34 169 99L158 92C143 56 57 56 42 92Z"/>
      <path fill="#f52426" d="M42 98Q42 77 56 73Q103 60 144 73Q158 77 158 98Q100 80 42 98Z"/>
      <path stroke="#ff6960" stroke-width="3" fill="none" d="M50 86Q53 77 74 76"/>
      <path fill="#ffdf00" d="M158 15l15 5-11 12h20l-29 27 7-18h-17Z"/>`
    case 'eco': return `
      <path fill="#91e400" d="M80 62Q42 75 31 36Q70 24 80 62M74 51Q56 19 99 12Q98 38 74 51"/>
      <path fill="none" stroke-width="3" d="M47 45Q77 50 85 66M74 50L87 27"/>
      <path fill="#fff" stroke="#258512" stroke-width="3" d="M153 60l2-10C135 34 150 15 168 15C199 15 196 55 168 54Z"/>
      <path fill="#63d410" stroke="none" d="M168 46C144 29 165 23 168 30C175 21 191 31 168 46"/>`
    case 'genius': return `
      <path fill="none" stroke="#ffe6c2" stroke-width="6" d="M47 113H37m52 0h22m42 0h10"/>
      <path fill="#ffe000" d="M147 40C137 9 187 4 178 37Q176 42 168 47L165 55L152 51Q154 45 147 40Z"/>
      <path fill="#bbbaca" stroke-width="3" d="M151 48l18 5-5 8-12-4Z"/>
      <path stroke="#fff" stroke-width="3" fill="none" d="M152 29Q153 22 161 22M158 46l-1-10 7 2-3 8"/>
      <path stroke="#ffb500" stroke-width="4" d="M136 24l-6-2m12-9-4-5m35 1 2-5m12 14 6-3m-7 20 7 2"/>`
    case 'explorer': return `
      <path fill="#8650af" d="M66 159L64 172L100 190L138 173L135 156Q100 169 66 159Z"/>
      <path stroke="#56376f" stroke-width="3" d="M77 169Q102 179 117 172"/>
      <path fill="#edbd80" d="M11 95Q17 84 36 74Q44 30 99 27Q154 28 164 74Q183 83 189 95Q188 103 166 107L157 88Q100 69 43 88L34 107Q12 103 11 95Z"/>
      <path fill="none" stroke="#a56137" stroke-width="2" d="M77 32Q60 50 60 69M122 32Q141 48 140 70"/>
      <path fill="#b766dc" stroke-width="3" d="M39 63Q104 44 161 63L166 76Q100 56 34 76Z"/>
      <path fill="#ffda9d" stroke-width="2" d="M12 95Q100 37 188 95Q100 55 12 95Z"/>`
    case 'diver': return `
      <path fill="#0ed3ea" d="M31 98Q35 40 100 45Q165 40 169 98L160 91Q146 53 100 57Q54 53 40 91Z"/>
      ${arioGoggles('#16e6ec')}
      <path fill="#9bff30" stroke-width="3" d="M152 26a10 10 0 1 1 20 0a10 10 0 1 1-20 0M174 43a6 6 0 1 1 12 0a6 6 0 1 1-12 0M161 55a4 4 0 1 1 8 0a4 4 0 1 1-8 0"/>
      <path stroke="#fff" d="M158 23l2-2m19 20h1"/>`
    case 'artist': return `
      <path fill="#c041ef" d="M76 61Q62 47 74 42Q84 38 87 54Z"/>
      <path fill="#8624c8" d="M39 101C8 100 12 76 48 65Q84 51 129 43C164 38 183 64 162 94C146 50 82 105 39 101Z"/>
      <path fill="#af40e2" stroke-width="2" d="M30 90C11 79 74 52 130 44Q163 39 165 67Q135 49 91 76Q54 94 30 90Z"/>
      <path fill="#dc5bff" stroke-width="3" d="M56 46Q22 35 33 19C46 8 56 31 56 46M41 54Q13 67 14 52Q18 39 41 54Z"/>
      <path stroke="#f4b3ff" d="M39 24l2-1M22 51h2m15 26 11-5m83-20 7 1"/>`
    case 'digital': return `
      <path stroke="#04cfff" stroke-width="8" d="M29 113h20m42 0h18m42 0h20"/>`
    case 'pilot': return `
      <path fill="#ffae1a" d="M13 94Q19 83 35 80Q42 37 100 35Q158 37 165 80L187 94Q190 103 165 108L154 89Q100 68 46 89L35 108Q10 103 13 94Z"/>
      <path fill="#90502b" stroke-width="3" d="M42 61Q100 46 158 61L165 79Q100 60 35 79Z"/>
      <path fill="#ffcf51" stroke-width="3" d="M14 94Q100 40 186 94Q100 59 14 94Z"/>
      ${arioGoggles('#ffc144')}`
    case 'music': return `
      <path fill="none" stroke-width="15" d="M25 107C24 21 176 21 175 107"/>
      <path fill="none" stroke="#b147e7" stroke-width="8" d="M25 107C24 21 176 21 175 107"/>
      <path fill="none" stroke="#efbbff" stroke-width="2.5" d="M26 92Q31 59 73 49"/>
      <path stroke="#fff" stroke-width="3" fill="none" d="M27 122v-16l9-3v15m-9 3a2 2 0 1 1-4 1a2 2 0 1 1 4-1m9-3a2 2 0 1 1-4 1a2 2 0 1 1 4-1"/>`
    case 'chef': return `
      <path fill="#fa3832" d="M67 159L99 170L137 157Q134 174 110 176L129 190L107 186L99 178L88 189L69 192L88 175Q69 170 67 159Z"/>
      <circle cx="99" cy="174" r="8" fill="#ef291c" stroke-width="3"/>
      <path fill="#fff8f0" d="M58 77L55 62C28 59 34 15 66 23C78 1 112 4 122 22C158 4 171 52 145 60L142 76Q100 60 58 77Z"/>
      <path fill="none" stroke="#d6c9cd" stroke-width="4" d="M58 60Q100 46 142 58M83 51L77 39M113 50L118 38M48 46Q54 55 66 51M129 46Q143 50 149 38"/>`
  }
}

function arioGoggles(color) {
  return `<g transform="translate(0 58)">
    <path stroke-width="9" d="M83 0h34"/>
    ${[74,126].map((x,i) => `<g transform="translate(${x} 0) rotate(${i ? 16 : -16})">
      <ellipse rx="24" ry="17" fill="${color}"/>
      <ellipse rx="18" ry="12" fill="#167699" stroke-width="2"/>
      <path stroke="#b6feff" stroke-width="6" d="M-11 6L3-8"/><path stroke="#fff" stroke-width="3" d="M0 9L13-5"/>
    </g>`).join('')}</g>`
}

function arioEye(kind,right) {
  const curve = '<path d="M-13 4C-9-11 9-11 13 4C14 8 10 9 8 6C4-2-4-2-8 6C-10 9-14 8-13 4" fill="#fff"/>'
  let eye
  switch (kind) {
    case 'joy': eye = curve; break
    case 'calm': eye = '<path d="M-10-3Q0 10 10-3" stroke="#fff" stroke-width="5" fill="none"/>'; break
    case 'happy': eye = '<path d="M-9 4L0-5L9 4" stroke="#fff" stroke-width="5" fill="none"/>'; break
    case 'focus': eye = '<ellipse rx="6" ry="9" fill="white"/><path d="M-10-13L7-6" stroke="#fff" stroke-width="4"/>'; break
    case 'fast': eye = '<path d="M-10-8L7 0L-10 8" stroke="#fff" stroke-width="5" fill="none"/>'; break
    case 'pixel': eye = [0,6,12,6,0].map((x,i) =>
      `<path d="M${x-11} ${i*5-10}h10" stroke="#99ffff" stroke-width="4" stroke-linecap="butt" stroke-dasharray="4 1"/>`).join('')
      break
    case 'wink': eye = curve; break
    case 'bright': eye = '<ellipse rx="7.6" ry="13" fill="#fff"/>'; break
    case 'arrow': eye = `<path fill="#66ffff" d="M-12-4H0V-14L14 0L0 14V4H-12Z"/><path stroke="#126b86" stroke-width="1.5" d="M-6-5V5M0-11V11M6-10V10M0-6H9M0 6H9M-12 0H13"/>`; break
    case 'aqua': eye = '<ellipse rx="9" ry="12" fill="#63edff"/><ellipse rx="6.5" ry="10.5" fill="white"/>'; break
    default: eye = '<ellipse rx="8" ry="12" fill="white"/>'
  }
  return `<g class="bot-eye ${kind === 'wink' ? 'bot-eye-rest ' : ''}bot-eye-${right ? 'r' : 'l'}" transform="translate(${kind === 'wink' ? '71.8 110.4' : kind === 'bright' ? '125.25 110.4' : right ? '123 111' : '77 111'}) scale(${right && kind !== 'arrow' ? -1 : 1} 1)">
    <g class="bot-eye-open">${eye}</g><g class="bot-eye-wink">${kind === 'wink' ? '<ellipse rx="7.6" ry="13" fill="#fff"/>' : curve}</g>
  </g>`
}

function arioEar(right,color) {
  return `<g class="bot-ear bot-ear-${right ? 'r' : 'l'}">
    <g transform="${right ? 'translate(200 0) scale(-1 1)' : 'translate(0 0)'}">
      <path stroke="#040305" stroke-width="2.6" fill="${color}" d="M40 87C10 83 9 145 40 141Z"/>
      <path fill="white" opacity=".35" d="M18.5 113Q20 90 36 88L35 98Q22 99 18.5 113"/>
      <path fill="#461076" opacity=".2" d="M18.7 117Q23 129 36 125L38 140Q22 140 18.7 117"/>
      <path fill="none" stroke="#050409" stroke-width="1.7" d="M22.5 95Q27.5 112 22.5 133"/>
    </g>
  </g>`
}

function arioHead(style) {
  const { color,left,right } = robotStyles[style]
  const glasses = style === 'digital' || style === 'genius'
  const antenna = style === 'eco' ? 121 : 100
  const bulb = style === 'gamer' || style === 'diver' ? '#a5ff00' : style === 'digital' ? '#00edff' : '#ffd012'
  const mouth = style === 'gamer' ? '<path d="M91 121h18m-14 5h11" stroke="#97ffff" stroke-width="4" stroke-linecap="butt" stroke-dasharray="3 2"/>'
    : style === 'chef' ? '<path fill="#ff507f" d="M91 121Q100 125 109 121Q108 136 100 135Q96 135 96 127Z"/>'
    : ['artist','diver','eco'].includes(style) ? '<path d="M92 122Q100 130 108 122" stroke="#ff579a" stroke-width="5" fill="none"/>'
    : glasses ? '' : `<path fill="${style === 'pilot' ? '#ff634f' : '#9d6bd8'}" d="M87 120Q87 118 89 118.5Q100 120 111 118.5Q113 118 113 120C112 142 88 142 87 120Z"/>
      <path fill="#fff" opacity=".39" d="M89 129Q100 123 111 129Q100 145 89 129"/>
      <path stroke="#040305" stroke-width="2" fill="none" d="M87 120Q87 118 89 118.5Q100 120 111 118.5Q113 118 113 120C112 142 88 142 87 120Z"/>`
  return `<g stroke="none" stroke-linejoin="round" stroke-linecap="round">
    ${['explorer','chef'].includes(style) ? '' : `<g>
      <path stroke="#040305" stroke-width="2.6" fill="${color}" d="M74 168C74 157 126 157 126 168C126 183 74 183 74 168"/>
      <path fill="#492073" opacity=".2" d="M78 174Q82 169 90 169H110Q118 169 122 174L126 166Q100 148 74 166Z"/>
      <path stroke="#040305" stroke-width="2.3" fill="#292837" d="M84 157H116V165C112 171 88 171 84 165Z"/>
      <path fill="#484755" d="M89 164Q100 167 111 164V167Q100 170 89 167Z"/>
    </g>`}
    ${style === 'chef' ? '' : `<g transform="translate(${antenna-100} 0)"><g class="bot-antenna">
      <path stroke="#050408" stroke-width="2.6" fill="#454553" d="M96.7 59V43H103.3V59Z"/>
      <circle stroke="#040305" stroke-width="2.7" cx="100" cy="32" r="13" fill="${bulb}"/>
      <path fill="#db5800" opacity=".21" d="M88 35C99 45 112 34 108 22A13 13 0 1 1 88 35"/>
      <ellipse cx="95.6" cy="26" rx="3.8" ry="2.5" transform="rotate(-40 95.6 26)" fill="#fff" opacity=".55"/>
      <circle cx="91.5" cy="31" r="1.2" fill="#fff" opacity=".56"/>
    </g></g>`}
    ${arioEar(false,color)}${arioEar(true,color)}
    <path stroke="#040305" stroke-width="2.8" class="bot-shell" fill="#fff8ed" d="M100 56C49 56 34 76 34 111C34 156 53 160 100 160S166 156 166 111C166 76 151 56 100 56Z"/>
    <path fill="#fff" d="M37 95C43 69 61 57.4 100 57.4S157 69 163 95C154 68 134 60 100 60S46 68 37 95"/>
    <path fill="#eddfcc" d="M35.8 123C41 146 63 155 100 155S159 146 164.2 123C161 155 144 158.7 100 158.7S39 155 35.8 123"/>
    <path class="bot-screen" fill="#101012" stroke="#030304" stroke-width="2.1" d="M100 74.5C59 74.5 45 79 45 110C45 141 56 143 100 143S155 141 155 110C155 79 141 74.5 100 74.5Z"/>
    <path fill="#4b4a51" d="M46.4 111C46.4 81 61 75.9 100 75.9S153.6 81 153.6 111C150 84 137 77.1 100 77.1S50 84 46.4 111"/>
    <g class="bot-face">
      ${arioEye(left,false)}${arioEye(right || left,true)}<g class="bot-mouth">${mouth}</g>
    </g>
    ${style === 'classic' ? '' : `<g stroke="#0a0910" stroke-width="3.4">${arioGear(style)}</g>`}
    ${glasses ? [77,123].map(x => `<circle cx="${x}" cy="113" r="21" fill="none" stroke="${style === 'digital' ? '#00edff' : '#ffe6c2'}" stroke-width="5"/>`).join('') : ''}
  </g>`
}

function robotArt(style,preview = false) {
  const sparks = ['classic','vision','explorer','digital','pilot','music','chef'].includes(style)
  return `<g class="bot-tilt">${arioHead(style)}</g>
    ${preview ? '' : robotHand('left') + robotHand('right')}
    ${sparks ? `<g class="bot-sparks" transform="${style === 'chef' ? 'translate(12 15)' : 'translate(0 0)'}" fill="#ffcf08" stroke="#050406" stroke-width="1.7" stroke-linejoin="round">
      <path d="M147.5 53L152.4 36Q153 33 156 34.6L163 39Q165 40 163.4 42.5L152.3 55.5Q151 57.5 149 56.2Q146.5 55 147.5 53Z"/>
      <path d="M158 59L169.6 50.8Q172 49 173 51L176.7 57Q178 59.4 175 60.1L160 63.6Q158 64.2 157.4 62.2Q156.4 60.3 158 59Z"/>
    </g>` : ''}`
}
function assistantFigure() {
  return `<span class="assistant-figure" data-motion="${assistantMotion}" aria-hidden="true">
    <span class="assistant-pose">
      <svg class="assistant-layer bot-svg" viewBox="0 0 200 200" focusable="false">
        ${robotArt(appearance.robot)}
      </svg>
    </span><span class="bot-shadow"></span><span class="assistant-spark"></span><span class="assistant-zz">z</span><span class="assistant-heart">♥</span>
  </span>`
}

function reactAssistant(motion, message) {
  // Una petición en curso conserva su señal visual aunque se toque el robot.
  if (assistantBusy && motion !== 'thinking') return
  clearTimeout(assistantMotionTimer)
  assistantMotion = motion
  document.querySelectorAll('.assistant-figure').forEach(figure => {
    figure.dataset.motion = motion
  })
  const phrase = message || (motion === 'greet' ? robotStyles[appearance.robot].greeting : assistantPhrases[motion] && pick(assistantPhrases[motion]))
  const say = app.querySelector('.assistant-say')
  if (say && (phrase || motion !== 'idle')) {
    clearTimeout(say.hideTimer)
    say.textContent = phrase || ''
    say.classList.toggle('visible',Boolean(phrase))
    if (phrase) say.hideTimer = setTimeout(() => say.classList.remove('visible'),2300)
  }
  if (assistantMotionTimes[motion]) {
    assistantMotionTimer = setTimeout(() => reactAssistant('idle'),assistantMotionTimes[motion])
  }
}

function updateArioTitle() {
  assistantPanel.querySelector('h2').textContent = appearance.robot === 'classic' ? 'Ario' : `Ario · ${robotStyles[appearance.robot].label}`
}
document.querySelectorAll('[data-robot-mount]').forEach(mount => {
  mount.innerHTML = assistantFigure() + (mount.matches('button') ? menuIcon('edit') : '')
})
updateArioTitle()

// Vida propia del personaje: gestos al azar en reposo, se duerme sin actividad y reacciona al tocarlo.
let assistantLastActivity = Date.now()
let assistantTaps = []
let lastIdleGesture
const idleGestures = ['scan','look','wink','peek','stretch','hop','greet']
function scheduleAssistantIdle() {
  setTimeout(() => {
    const quiet = Date.now() - assistantLastActivity
    if (!document.hidden && !reducedMotion.matches && !assistantBusy && assistantMotion === 'idle' &&
        !modal.open && document.querySelector('.assistant-figure:not([data-offscreen])')) {
      if (quiet > 90000) reactAssistant('sleep')
      else if (assistantPanel.hidden && quiet > 1800) {
        lastIdleGesture = pick(idleGestures.filter(gesture => gesture !== lastIdleGesture))
        reactAssistant(lastIdleGesture)
      }
    }
    scheduleAssistantIdle()
  },4200 + Math.random() * 3500)
}

// Mirada del personaje: sigue el puntero o el dedo, mira lo que escribes y, si no hay actividad, mira a su alrededor.
let assistantGaze = { mode:'wander',x:0,y:0,dx:0,dy:0,at:0 }
let assistantGazeFrame = 0
let assistantPet = { distance:0,since:0 }
let assistantNearGreet = 0
let assistantLean = 0
let assistantLeanTimer
function aimAssistant() {
  assistantGazeFrame = 0
  const still = reducedMotion.matches || document.hidden
  const measured = [...document.querySelectorAll('.assistant-figure:not([data-offscreen])')].map(figure => [figure,figure.getBoundingClientRect()])
  for (const [figure,box] of measured) {
    if (!box.width) continue
    let dx = 0, dy = 0, near = false
    if (!still && !['sleep','spin'].includes(assistantMotion)) {
      if (assistantGaze.mode === 'wander') {
        dx = assistantGaze.dx
        dy = assistantGaze.dy
      } else {
        const cx = box.left + box.width / 2
        const cy = box.top + box.height * .35
        const rx = assistantGaze.x - cx
        const ry = assistantGaze.y - cy
        const reach = Math.max(innerWidth,innerHeight) * .45
        dx = Math.max(-1,Math.min(1,rx / reach))
        dy = Math.max(-1,Math.min(1,ry / reach))
        near = assistantGaze.mode === 'pointer' && Math.hypot(rx,ry) < Math.max(box.width,box.height) * .75
      }
    }
    // Solo se escribe si cambió: menos recálculos de estilo por cuadro.
    const look = dx.toFixed(2) + '|' + dy.toFixed(2) + '|' + assistantLean.toFixed(2)
    if (figure.dataset.look !== look) {
      figure.dataset.look = look
      figure.style.setProperty('--look-x',dx.toFixed(2))
      figure.style.setProperty('--look-y',dy.toFixed(2))
      figure.style.setProperty('--lean',assistantLean.toFixed(2))
    }
    figure.toggleAttribute('data-near',near)
    if (near && assistantMotion === 'idle' && Date.now() - assistantNearGreet > 8000 && figure.closest('.assistant-home-art')) {
      assistantNearGreet = Date.now()
      reactAssistant('greet')
    }
  }
}
const queueAim = () => { if (!reducedMotion.matches && !assistantGazeFrame) assistantGazeFrame = requestAnimationFrame(aimAssistant) }
document.addEventListener('pointermove',event => {
  const petting = event.target.closest?.('.robot-touch')
  if (event.pointerType === 'touch' && !petting) return
  assistantGaze = { ...assistantGaze,mode:'pointer',x:event.clientX,y:event.clientY,at:Date.now() }
  // Caricia: mover el puntero o el dedo sobre el personaje de Inicio lo pone feliz.
  if (!assistantBusy && petting && assistantMotion !== 'love') {
    const now = Date.now()
    if (now - assistantPet.since > 1500) assistantPet = { distance:0,since:now }
    assistantPet.distance += Math.min(60,Math.hypot(event.movementX || 0,event.movementY || 0))
    if (assistantPet.distance > 350) {
      assistantPet = { distance:0,since:now }
      reactAssistant('love')
    }
  }
  queueAim()
},{ passive:true })
document.addEventListener('pointerdown',event => {
  assistantGaze = { ...assistantGaze,mode:'pointer',x:event.clientX,y:event.clientY,at:Date.now() }
  queueAim()
},{ capture:true,passive:true })
document.addEventListener('input',event => {
  if (reducedMotion.matches) return
  const field = event.target.closest?.('input,textarea,[contenteditable]')
  if (!field) return
  const box = field.getBoundingClientRect()
  assistantGaze = { ...assistantGaze,mode:'typing',x:box.left + Math.min(box.width,24 + (field.value?.length || 0) * 7),y:box.top + box.height / 2,at:Date.now() }
  queueAim()
},{ passive:true })
const assistantScrollTops = new WeakMap()
const touchScreen = matchMedia('(pointer:coarse)')
document.addEventListener('scroll',event => {
  // En celular no movemos al robot al desplazar: así el scroll va más fluido.
  if (touchScreen.matches || reducedMotion.matches) return
  const scroller = event.target === document ? document.scrollingElement : event.target
  if (!scroller) return
  const top = scroller.scrollTop
  assistantLean = Math.max(-1,Math.min(1,assistantLean + .35 * Math.sign(top - (assistantScrollTops.get(scroller) ?? top))))
  assistantScrollTops.set(scroller,top)
  clearTimeout(assistantLeanTimer)
  assistantLeanTimer = setTimeout(() => { assistantLean = 0; queueAim() },260)
  queueAim()
},{ passive:true,capture:true })
setInterval(() => {
  if (document.hidden || reducedMotion.matches || !document.querySelector('.assistant-figure:not([data-offscreen])')) return
  if (Date.now() - assistantGaze.at > 3500) {
    // Sin actividad: mira hacia un punto al azar, a veces al frente.
    const front = Math.random() < .35
    assistantGaze = { ...assistantGaze,mode:'wander',dx:front ? 0 : Math.random() * 1.6 - .8,dy:front ? 0 : Math.random() * .9 - .45,at:assistantGaze.mode === 'wander' ? assistantGaze.at : Date.now() - 3500 }
  }
  queueAim()
},1600)
scheduleAssistantIdle()
for (const type of ['pointerdown','keydown']) {
  document.addEventListener(type,() => {
    assistantLastActivity = Date.now()
    if (assistantMotion === 'sleep') reactAssistant('wake')
  },{ capture:true,passive:true })
}
document.addEventListener('click',event => {
  if (!event.target.closest('.robot-touch') || assistantBusy) return
  const now = Date.now()
  assistantTaps = [...assistantTaps.filter(time => now - time < 1200),now]
  if (assistantTaps.length === 3) {
    assistantTaps = []
    reactAssistant('love')
  } else if (assistantTaps.length === 2) {
    reactAssistant(pick(['dance','spin','hop']))
  } else {
    const { ready,today,overdue } = assistantSnapshot()
    const hint = ready.length ? '¿Revisamos los avisos?' : overdue.length ? '¿Vemos las vencidas?' :
      today.length ? '¿Qué toca hoy?' : '¿Planificamos mañana?'
    reactAssistant(robotStyles[appearance.robot].gesture,hint)
  }
})

function assistantSnapshot(person = assistantPerson ?? personalAlertsId()) {
  const today = calendarToday()
  const tomorrow = calendarShift(today,1)
  const time = Date.now()
  const matches = task => person === '' || (person != null && assigneeIds(task).includes(person))
  const tasks = state.tasks.filter(task => isActiveTask(task) && task.status !== 'done' && matches(task))
  const reminders = (state.reminders ?? []).filter(reminder => !reminder.done &&
    (person === '' || !reminder.person || reminder.person === person)).sort((a,b) => a.at.localeCompare(b.at))
  return {
    person,pending:tasks,
    today:tasks.filter(task => task.due === today),
    tomorrow:tasks.filter(task => task.due === tomorrow),
    overdue:tasks.filter(task => isOverdue(task,today)).sort((a,b) => a.due.localeCompare(b.due)),
    ready:reminders.filter(reminder => Date.parse(reminder.at) <= time),
    scheduled:reminders.filter(reminder => Date.parse(reminder.at) > time)
  }
}

function progressDial(percent) {
  return `<svg class="progress-dial" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="17" pathLength="100" stroke-dasharray="${percent} 100"/></svg>`
}

function renderAssistantHome({ matching,total,percent,scope }) {
  const done = matching.done.length
  return `<aside class="day-side" aria-label="Equipo y asistente">
    <section id="avance" class="day-report" aria-labelledby="dashboard-title">
      <div class="day-progress">
        <div class="day-ring" aria-hidden="true">
          <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${percent} 100"/></svg>
          <strong>${total ? `${percent}<small>%</small>` : '—'}</strong>
        </div>
        <div><h2 id="dashboard-title">Avance del equipo</h2>
          <p>${total ? `<b>${done} de ${total}</b> ${total === 1 ? 'tarea completada' : 'tareas completadas'}` : 'Sin tareas registradas'}</p>
          <small>${scope}</small>
        </div>
      </div>
      <div class="day-stages">
        ${metrics.filter(([key]) => ['todo','doing','review'].includes(key)).map(([key,label,icon]) =>
          `<button type="button" data-action="summary-filter" data-id="${key}" aria-controls="summary-tasks" aria-pressed="${summaryFilter === key}" aria-label="Ver ${label.toLowerCase()}: ${matching[key].length}">
            <span>${menuIcon(icon)}${key === 'todo' ? 'Por hacer' : label}</span><strong>${matching[key].length}</strong>
          </button>`).join('')}
      </div>
    </section>
    <section id="ario-inicio" class="fx-robot day-ario" aria-label="Ario">
      <div class="assistant-home-art">
        ${assistantFigure()}
        <button class="robot-touch" type="button" aria-label="Saludar al robot" title="Tócame una, dos o tres veces"></button>
        <span class="assistant-say" aria-hidden="true"></span>
      </div>
      <div class="day-ario-tools">
        <button class="talk-ario" type="button" data-assistant="open-chat" aria-controls="assistant-panel">${menuIcon('chat')}Hablar con Ario</button>
        <div>${assistantDotLink()}
          <button type="button" data-assistant="open-alerts">${menuIcon('bell')}Avisos <b class="day-alert-count" hidden></b></button>
          <button type="button" data-action="nav" data-id="brands">${menuIcon('brands')}Marcas</button>
        </div>
      </div>
    </section>
  </aside>`
}

// Ambas series comparten escala y centros de columna con los controles mensuales.
function renderMonthBars(today) {
  const month = today.slice(0,7)
  const months = Array.from({ length:10 },(_,i) => offsetMonth(month,i - 7))
  const data = months.map(m => {
    const tasks = state.tasks.filter(task => isActiveTask(task) && monthOf(task) === m)
    return [m,tasks.length,tasks.filter(task => task.status === 'done').length]
  })
  const max = Math.max(1,...data.map(([,n]) => n))
  const now = data.find(([m]) => m === month)
  const label = m => new Intl.DateTimeFormat('es',{ month:'short',timeZone:'UTC' }).format(new Date(m + '-01T12:00:00Z')).replace('.','')
  return `<section class="fx-card fx-chart" aria-label="Entregas por mes">
    <div class="fx-head"><h2>Entregas por mes</h2>
      <div class="fx-chips">
      <button class="fx-go" type="button" data-action="nav" data-id="timeline" aria-label="Abrir cronograma" title="Abrir cronograma">${menuIcon('chevron')}</button></div>
    </div>
    <strong class="fx-big">${now[1]}<small> en ${esc(monthLabel(month).split(' de ')[0])}</small></strong>
    <div class="fx-legend"><span class="fx-chip"><i class="total"></i>Programadas</span><span class="fx-chip"><i class="done"></i>Completadas</span></div>
    <div class="fx-bars" role="group" aria-label="Entregas por mes">
      ${data.map(([m,n,d]) => `<div class="fx-bar${m === month ? ' is-now' : ''}" tabindex="0" role="img"
        aria-label="${esc(monthLabel(m))}: ${n} programadas, ${d} completadas">
        <span class="fx-bar-info" aria-hidden="true">${esc(monthLabel(m))}<br>${n} programadas · ${d} completadas</span>
        <span class="fx-bar-value" aria-hidden="true">${n || ''}</span>
        <span class="month-columns" aria-hidden="true"><i style="height:${100*n/max}%"></i><i style="height:${100*d/max}%"></i></span>
        <small>${esc(label(m))}</small>
      </div>`).join('')}
    </div>
  </section>`
}

// Marcas con su avance (como "Usage plan").
function renderHomeBrandUsage(today) {
  const brands = homeBrandGroups().slice(0,8)
  const tones = metrics.map(([stage]) => stage)
  return `<section class="fx-card fx-brands" aria-label="Marcas">
    <div class="fx-head"><h2>Marcas</h2><button class="fx-go" type="button" data-action="nav" data-id="brands" aria-label="Ver marcas" title="Ver marcas">${menuIcon('chevron')}</button></div>
    ${brands.length ? `<ul>${brands.map((brand,i) => {
      const done = brand.tasks.filter(task => task.status === 'done').length
      const percent = brand.tasks.length ? Math.round(done / brand.tasks.length * 100) : 0
      return `<li><button type="button" data-action="open-brand" data-id="${esc(brandRoute(brand.key))}" style="--tone:var(--summary-${tones[i % tones.length]})">
        <span class="fx-brand-name">${progressDial(percent)}<b>${esc(brand.name)}</b></span><span class="fx-brand-pct">${percent}%</span>
        <span class="fx-brand-bar"><span style="width:${percent}%"></span></span>
        <small class="fx-brand-meta">${done} de ${brand.tasks.length} ${brand.tasks.length === 1 ? 'tarea completada' : 'tareas completadas'}</small>
      </button></li>`
    }).join('')}</ul>` : '<p class="dashboard-empty">Asigna marcas a los proyectos.</p>'}
  </section>`
}

// Busca en un texto los nombres exactos de tareas activas (los más largos primero, sin repetir).
function tasksNamedIn(text) {
  const plain = plainText(text)
  const found = []
  const candidates = state.tasks.filter(task => isActiveTask(task) && (task.title || '').trim().length >= 4)
    .sort((a,b) => b.title.length - a.title.length)
  for (const task of candidates) {
    const title = plainText(task.title)
    if (plain.includes(title) && !found.some(other => other.title.length > task.title.length && plainText(other.title).includes(title))) found.push(task)
    if (found.length >= 5) break
  }
  return found.map(task => task.id)
}
function assistantTaskRows(tasks, empty) {
  return tasks.length ? `<ul class="assistant-list">${tasks.map(task => `<li>
    <button type="button" class="assistant-task" data-action="go-task" data-id="${esc(task.id)}">
      ${noticeAvatar(null,'calendar')}
      <span class="notice-copy"><strong>${esc(task.title)}</strong><span>${esc(nameBy(state.projects,task.project)?.brand || 'Sin marca')} · ${dateLabel(task.due)} · ${esc(assigneeNames(task))}</span></span>
      ${menuIcon('chevron')}
    </button></li>`).join('')}</ul>` : `<p class="assistant-empty">${empty}</p>`
}

function assistantReminderRows(reminders, ready) {
  return `<ul class="assistant-list">${reminders.map(reminder => `<li>${noticeCard({
    category:'Recordatorio',time:noticeTime(reminder.at,true),title:reminder.title,compact:true,
    body:nameBy(state.people,reminder.person)?.name || 'Todo el equipo',
    status:ready ? 'Activo' : 'Programado',
    actions:`<button type="button" data-assistant="complete-reminder" data-id="${esc(reminder.id)}">${menuIcon(ready ? 'check' : 'close')}${ready ? 'Marcar como atendido' : 'Cancelar'}</button>`
  })}</li>`).join('')}</ul>`
}

function renderAssistantAlerts(snapshot) {
  const key = JSON.stringify([state.revision,calendarToday(),snapshot.person,snapshot.ready.map(reminder => reminder.id)])
  if (key === assistantAlertsKey) return
  const focused = document.activeElement
  const scroll = assistantAlerts.scrollTop
  assistantAlertsKey = key
  const choices = entities(state.people,'Todo el equipo')
  const unlinked = snapshot.person === null ? '<option disabled selected>Sin perfil vinculado</option>' : ''
  assistantAlerts.innerHTML = `<div class="assistant-alert-tools">
    <select aria-label="Filtrar avisos por integrante" id="assistant-person">${unlinked}${options(choices,snapshot.person)}</select>
    <button class="btn primary" type="button" data-assistant="new-reminder">${menuIcon('plus')} Recordatorio</button>
  </div>
  ${snapshot.ready.length ? '<h3>Recordatorios activos</h3>' + assistantReminderRows(snapshot.ready,true) : ''}
  <h3>Vencidas <span>${snapshot.overdue.length}</span></h3>${assistantTaskRows(snapshot.overdue,'No hay entregas vencidas.')}
  <h3>Entregas de hoy <span>${snapshot.today.length}</span></h3>${assistantTaskRows(snapshot.today,'No hay entregas pendientes para hoy.')}
  <h3>Entregas de mañana <span>${snapshot.tomorrow.length}</span></h3>${assistantTaskRows(snapshot.tomorrow,'No hay entregas pendientes para mañana.')}
  ${snapshot.scheduled.length ? '<h3>Recordatorios programados</h3>' + assistantReminderRows(snapshot.scheduled,false) : ''}`
  assistantAlerts.scrollTop = scroll
  if (focused?.id === 'assistant-person') assistantAlerts.querySelector('#assistant-person').focus({ preventScroll:true })
}

function renderAssistantShell(announce = false) {
  if (!state) return
  const snapshot = assistantSnapshot()
  const mine = personalAlertsId()
  const personal = snapshot.person === mine ? snapshot : assistantSnapshot(mine)
  const count = personal.overdue.length + personal.today.length + personal.ready.length
  if (!assistantPanel.hidden) updateChatTools(snapshot)
  assistantPanel.dataset.connection = assistantConnectionState || 'local'
  const badge = assistantBubble.querySelector('#assistant-badge')
  badge.textContent = count > 99 ? '99+' : String(count)
  badge.hidden = count === 0
  const homeBadge = app.querySelector('.day-alert-count')
  if (homeBadge) {
    homeBadge.textContent = badge.textContent
    homeBadge.hidden = badge.hidden
  }
  assistantBubble.hidden = route === 'home'
  assistantBubble.setAttribute('aria-expanded',String(!assistantPanel.hidden))
  const service = assistantProvider === 'gemini' ? 'Gemini' : 'OpenAI'
  assistantConnection.textContent = assistantAvailable === null ? 'Comprobando conexión…'
    : assistantConnectionState === 'invalid' ? `${service} rechazó el acceso`
    : assistantConnectionState === 'quota' ? `${service} alcanzó el límite de uso`
    : assistantConnectionState === 'connected' ? `Chat conectado a ${service}`
    : assistantAvailable ? `${service} · Conexión por verificar` : 'Avisos y recordatorios disponibles'
  if (!assistantPanel.hidden && assistantPage === 'alerts') {
    renderAssistantAlerts(snapshot)
  }
  if (announce) {
    const pending = personal.ready.filter(reminder => !announcedReminders.has(reminder.id))
    if (pending.length) {
      pending.forEach(reminder => announcedReminders.add(reminder.id))
      reactAssistant('alert')
      notify(pending.length === 1 ? pending[0].title : `Tienes ${pending.length} recordatorios activos.`,'info',{
        category:'Asistente de Ideario',status:'Recordatorio activo',action:{ label:'Ver avisos',run:() => showAssistant('alerts') }
      })
    }
  }
}

function showAssistant(page, launcher) {
  if (launcher) assistantLastLauncher = launcher
  const opening = assistantPanel.hidden
  assistantPanel.hidden = false
  if (opening) animateEntrance(assistantPanel,{ y:12,scale:.985,duration:240 })
  assistantPage = page
  assistantChat.hidden = page !== 'chat'
  assistantAlerts.hidden = page !== 'alerts'
  assistantPanel.querySelector('[data-assistant="chat"]').setAttribute('aria-pressed',String(page === 'chat'))
  assistantPanel.querySelector('[data-assistant="alerts"]').setAttribute('aria-pressed',String(page === 'alerts'))
  if (window.visualViewport) fitAssistant()
  renderAssistantShell()
  if (page === 'chat') {
    if (!assistantHistory.length) renderAssistantConversation()
    else {
      syncComposer()
      updateChatJump()
    }
    if (!touchScreen.matches) assistantInput.focus({ preventScroll:true })
  }
  else assistantAlerts.querySelector('#assistant-person')?.focus({ preventScroll:true })
  reactAssistant(assistantBusy ? 'thinking' : launcher ? 'greet' : page === 'alerts' ? 'alert' : 'listen')
}

const promptLabels = { today:'Hoy', tomorrow:'Mañana', overdue:'Vencidas' }
const promptQuestions = { today:'¿Qué debemos entregar hoy?', tomorrow:'¿Qué entregas hay mañana?', overdue:'¿Qué tareas están vencidas?' }

function updateChatTools(snapshot) {
  const prompts = assistantChat.querySelector('.assistant-prompts')
  if (!prompts.querySelector('strong')) {
    prompts.innerHTML = Object.entries(promptLabels).map(([id,label]) =>
      `<button type="button" data-assistant="${id}">${menuIcon(id === 'overdue' ? 'alert' : id === 'today' ? 'calendar' : 'clock')}${label}<strong></strong></button>`).join('')
  }
  for (const button of prompts.children) {
    const key = button.dataset.assistant
    const count = snapshot[key].length
    if (button.querySelector('strong').textContent !== String(count)) {
      button.querySelector('strong').textContent = count
      button.setAttribute('aria-label',`${promptLabels[key]}, ${count} ${count === 1 ? 'entrega' : 'entregas'}`)
    }
    button.disabled = assistantBusy
  }
}

function chatMessage(message,index) {
  const mine = message.role === 'user'
  const text = mine ? esc(message.content) : esc(message.content).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>')
  const tasks = message.tasks?.map(id => nameBy(state.tasks,id)).filter(Boolean)
  const retry = message.failed && index === assistantHistory.length - 1
  return `<div class="assistant-message ${mine ? 'assistant-user' : 'assistant-reply'}"><div class="chat-copy">${text}</div>${tasks?.length ? assistantTaskRows(tasks,'') : ''}${message.more ? '<button type="button" class="chat-more" data-assistant="alerts">Ver todos los avisos</button>' : ''}${retry ? '<button type="button" class="chat-more" data-assistant="retry">Reintentar</button>' : ''}</div>`
}

function renderAssistantConversation(keepPosition = false) {
  const log = assistantMessages
  const previous = log.scrollTop
  const reading = keepPosition && log.scrollHeight - log.clientHeight - previous > 48
  const welcome = assistantAvailable ? 'Hazme una pregunta o elige qué entregas quieres revisar.' :
    'Consulta entregas, revisa tareas vencidas o crea un recordatorio en Avisos.'
  log.innerHTML = (assistantHistory.length ? assistantHistory.map(chatMessage).join('') :
    `<div class="chat-intro"><span class="chat-spark">${menuIcon('spark')}</span><strong>${robotStyles[appearance.robot].intro}</strong><p>${welcome}</p>${assistantProvider === 'gemini' && assistantAvailable ? '<small>Los accesos de agenda no envían tus tareas a Gemini.</small>' : ''}</div>`) +
    (assistantBusy ? '<div class="assistant-message assistant-reply chat-wait"><i></i><i></i><i></i><span class="sr-only">Preparando la respuesta</span></div>' : '')
  if (state) updateChatTools(assistantSnapshot())
  syncComposer()
  if (reading) log.scrollTop = previous
  else if (!assistantBusy && assistantHistory.length && log.lastElementChild) {
    const last = log.lastElementChild
    log.scrollTop = Math.min(log.scrollHeight - log.clientHeight,last.offsetTop - 10)
  } else log.scrollTop = log.scrollHeight
  updateChatJump()
}

function updateChatJump() {
  const log = assistantMessages
  const jump = assistantChat.querySelector('.chat-jump')
  if (jump) jump.hidden = log.scrollHeight - log.clientHeight - log.scrollTop < 60
}
assistantMessages.addEventListener('scroll',updateChatJump,{ passive:true })

function syncComposer() {
  assistantComposer.querySelector('button').disabled = assistantBusy || !assistantInput.value.trim()
  if (window.CSS?.supports('field-sizing','content')) return
  assistantInput.style.height = 'auto'
  if (assistantInput.value) assistantInput.style.height = assistantInput.scrollHeight + 'px'
}

function assistantLocalReply(kind) {
  const tasks = assistantSnapshot()[kind]
  const label = { today:'Entregas de hoy', tomorrow:'Entregas de mañana', overdue:'Tareas vencidas',pending:'Mis pendientes' }[kind]
  return {
    content:tasks.length ? `${label} (${tasks.length})` : `${label}: ninguna.`,
    tasks:(kind === 'pending' ? tasks : tasks.slice(0,5)).map(task => task.id),
    more:kind !== 'pending' && tasks.length > 5
  }
}

// El teclado virtual puede reducir el área visible sin cambiar el tamaño de la página.
function fitAssistant() {
  if (assistantPanel.hidden) return
  const viewport = window.visualViewport
  const bottom = Math.max(0,innerHeight - viewport.height - viewport.offsetTop)
  assistantPanel.style.setProperty('--chat-bottom',Math.round(bottom) + 'px')
  assistantPanel.style.setProperty('--chat-screen',Math.round(viewport.height) + 'px')
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize',fitAssistant,{ passive:true })
  window.visualViewport.addEventListener('scroll',fitAssistant,{ passive:true })
}

// Órdenes de animación locales. Solo se aceptan frases completas.
const robotCommands = new Map([
  ['baila',['dance','¡Un paso a cada lado! ♫']],
  ['guina un ojo',['wink','¡Va un guiño!']],
  ['da una vuelta',['spin','¡Una vuelta completa!']],
  ['salta',['hop','¡Arriba!']],
  ['estirate',['stretch','¡Listo para seguir!']]
])
async function sendAssistantMessage(content, shortcut) {
  if (!content || assistantBusy) return
  const normalized = content.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es')
  const persona = robotStyles[appearance.robot]
  const phrase = normalized.replace(/[¡!¿?.]/g,'').trim()
  const command = !shortcut && (['hola','saluda','hola ario'].includes(phrase)
    ? [persona.gesture,persona.greeting + ' ' + persona.intro] : robotCommands.get(phrase))
  if (command) {
    const [motion,reply] = command
    assistantHistory.push({ role:'user',content,local:true },{ role:'assistant',content:reply,local:true })
    if (assistantHistory.length > 24) assistantHistory.splice(0,assistantHistory.length - 24)
    renderAssistantConversation()
    reactAssistant(motion)
    return
  }
  const pending = /^(?:que tengo pendiente|(?:muestra(?:me)? |ver |cuales son )?(?:mis )?(?:tareas(?: pendientes)?|pendientes))$/.test(phrase)
  const kind = shortcut || (pending ? 'pending' : /vencid|atrasad/.test(normalized) ? 'overdue' : /\bhoy\b/.test(normalized) ? 'today' : /manana/.test(normalized) ? 'tomorrow' : '')
  const agenda = kind && /tareas?|entregas?|pendientes?|vencid|atrasad|que (?:tengo|tenemos|toca) (?:para )?(?:hoy|manana)/.test(normalized)
  const local = !assistantAvailable || pending || Boolean(shortcut) || (assistantProvider === 'gemini' && Boolean(agenda))
  const question = { role:'user',content,local }
  assistantHistory.push(question)
  let reply
  let failed = false
  const agendaReply = kind && local ? assistantLocalReply(kind) : null
  if (agendaReply) reply = agendaReply.content
  else if (!assistantAvailable) reply = 'Puedes preguntarme por las entregas de hoy, las de mañana o las vencidas. También puedes programar recordatorios en Avisos.'
  else {
    assistantBusy = true
    reactAssistant('thinking')
    renderAssistantConversation()
    try {
      const messages = assistantHistory.filter(message => !message.local).slice(-11).map(({ role,content }) => ({ role,content:content.slice(0,2400) }))
      const response = await fetch('/api/assistant', {
        method:'POST',headers:{ 'Content-Type':'application/json' },body:JSON.stringify({ messages,robot:appearance.robot })
      })
      const data = await response.json()
      reply = response.ok ? data.reply : data.error
      if (data.connection) {
        assistantConnectionState = data.connection
        renderAssistantShell()
      }
      failed = !response.ok
    } catch {
      failed = true
      reply = 'No pude conectar con el chat. Inténtalo de nuevo.'
    } finally {
      assistantBusy = false
    }
  }
  if (failed) question.local = true
  // Las tareas que el robot nombra en su respuesta aparecen debajo para abrirlas con un toque.
  const named = !failed && reply && !agendaReply?.tasks ? tasksNamedIn(reply) : []
  assistantHistory.push({ role:'assistant',local:question.local,failed,content:reply || 'No recibí una respuesta del chat.',...(named.length ? { tasks:named } : {}),...agendaReply })
  if (assistantHistory.length > 24) assistantHistory.splice(0,assistantHistory.length - 24)
  renderAssistantConversation(!local)
  reactAssistant(failed ? 'alert' : 'reply')
}

function newAssistantReminder() {
  reactAssistant('listen')
  const idValue = id()
  editForm('Programar recordatorio',
    field('Mensaje del recordatorio','title','','required maxlength="150"') +
    select('Para','person',entities(state.people,'Todo el equipo'),assistantPerson ?? personalAlertsId()) +
    field('Fecha y hora de Colombia','at','','type="datetime-local" required'),
    async values => {
      const at = new Date(values.at + '-05:00')
      if (!Number.isFinite(at.getTime()) || at.getTime() <= Date.now()) {
        notify('Elige una fecha y hora futura.')
        return false
      }
      const saved = await change(data => {
        const reminders = data.reminders ??= []
        if (!nameBy(reminders,idValue)) reminders.push({ id:idValue,title:values.title,person:values.person,at:at.toISOString(),done:false })
      })
      if (saved) {
        renderAssistantAlerts(assistantSnapshot())
        reactAssistant('celebrate')
        notify('Recordatorio programado.')
      }
      return saved
    }, null,'Programar')
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-assistant]')
  if (!state) return
  if (event.target.closest('.assistant-task')) reactAssistant('listen')
  if (!button) return
  const action = button.dataset.assistant
  if (action === 'close' || (action === 'toggle' && !assistantPanel.hidden)) {
    assistantPanel.hidden = true
    renderAssistantShell()
    reactAssistant('goodbye')
    if (assistantLastLauncher?.isConnected) assistantLastLauncher.focus({ preventScroll:true })
    return
  }
  if (action === 'toggle' || action === 'open-chat') showAssistant('chat',button)
  if (action === 'robot-style') editRobotStyle()
  if (action === 'open-alerts') showAssistant('alerts',button)
  if (action === 'chat' || action === 'alerts') showAssistant(action)
  if (Object.hasOwn(promptQuestions,action)) sendAssistantMessage(promptQuestions[action],action)
  if (action === 'latest') assistantMessages.scrollTop = assistantMessages.scrollHeight
  if (action === 'retry' && !assistantBusy && assistantHistory.at(-1)?.failed) {
    const [question] = assistantHistory.splice(-2)
    sendAssistantMessage(question.content)
  }
  if (action === 'new-reminder') newAssistantReminder()
  if (action === 'complete-reminder') {
    const saved = await change(data => {
      const reminder = nameBy(data.reminders ?? [],button.dataset.id)
      if (reminder) reminder.done = true
    })
    if (saved) {
      renderAssistantAlerts(assistantSnapshot())
      reactAssistant('celebrate')
    }
  }
})
assistantAlerts.addEventListener('change', event => {
  if (event.target.id !== 'assistant-person') return
  assistantPerson = event.target.value
  renderAssistantAlerts(assistantSnapshot())
  assistantAlerts.querySelector('#assistant-person').focus({ preventScroll:true })
  renderAssistantShell()
  reactAssistant('listen')
})
assistantInput.addEventListener('keydown',event => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || touchScreen.matches) return
  event.preventDefault()
  assistantComposer.requestSubmit()
})
assistantInput.addEventListener('input', () => {
  syncComposer()
  if (assistantBusy || !assistantInput.value.trim()) return
  if (assistantMotion !== 'listen') reactAssistant('listen')
  clearTimeout(assistantMotionTimer)
  assistantMotionTimer = setTimeout(() => reactAssistant('idle'),1100)
})
assistantComposer.addEventListener('submit', event => {
  event.preventDefault()
  if (assistantBusy) return
  const content = assistantInput.value.trim()
  if (!content) return
  assistantInput.value = ''
  syncComposer()
  assistantInput.focus({ preventScroll:true })
  sendAssistantMessage(content)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !modal.open && !assistantPanel.hidden && assistantPanel.contains(document.activeElement)) {
    event.preventDefault()
    assistantPanel.querySelector('[data-assistant="close"]').click()
  }
})
document.querySelector('[data-assistant="close"]').innerHTML = menuIcon('close')
assistantComposer.querySelector('button').innerHTML = menuIcon('up')
assistantPanel.querySelector('[data-assistant="chat"]').insertAdjacentHTML('afterbegin',menuIcon('chat'))
assistantPanel.querySelector('[data-assistant="alerts"]').insertAdjacentHTML('afterbegin',menuIcon('bell'))
renderAssistantConversation()
let workspaceSession = { mode:'preview',role:'guest' }
const loginEnabled = () => ['local','google'].includes(workspaceSession.mode)

async function accessRequest(path,method = 'GET',body) {
  const response = await fetch(path,{
    method, headers:body ? { 'Content-Type':'application/json' } : undefined,
    body:body ? JSON.stringify(body) : undefined, cache:'no-store'
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error || 'No se pudo completar la solicitud.')
  return result
}

async function signOut() {
  try {
    await forgetOffline()
    await accessRequest('/api/logout','POST')
    location.assign('/')
  } catch (error) { notify(error.message,'error') }
}

function renderLogin() {
  const status = new URLSearchParams(location.search).get('login')
  const { mode } = workspaceSession
  let detail = 'Ingresa al espacio de trabajo del equipo.'
  if (!loginEnabled()) detail = 'Falta completar la configuración del acceso al servidor.'
  else if (status === 'failed') detail = 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.'
  else if (status === 'unauthorized') detail = 'Ese correo no está en el Equipo. Pide a la administradora que lo escriba en tu tarjeta del Equipo (campo Correo de Google) y vuelve a entrar.'
  app.innerHTML = `<main class="access-shell"><section class="access-signin">
    ${idearioLogo}<h1>Acceso a Ideario App</h1><p>${detail}</p>
    ${mode === 'local' ? `<form class="client-entry-form" data-team-entry>
      <label>Correo<input name="email" type="email" inputmode="email" autocapitalize="off" spellcheck="false" autocomplete="username" maxlength="254" required></label>
      <label>Contraseña<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
      <button class="btn primary" type="submit">Iniciar sesión</button><p class="access-message" role="status"></p>
    </form>` : ''}
    ${mode === 'google' ? `<a class="btn primary access-google" href="/auth/google"><svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continuar con Google</a>` : ''}
    ${loginEnabled() ? '<span class="access-divider">o</span><a class="btn" href="/?cliente=1">Entrar con código de cliente</a>' : ''}
    <a class="access-legal" href="/privacidad">Política de privacidad</a>
  </section></main>`
  const form = app.querySelector('[data-team-entry]')
  if (!form) return
  const submit = form.querySelector('button')
  const message = form.querySelector('.access-message')
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = true
    message.textContent = ''
    try {
      await accessRequest('/api/team-login','POST',{ email:form.elements.email.value,password:form.elements.password.value })
      location.replace('/')
    } catch (error) {
      message.textContent = error.message
      submit.disabled = false
    }
  }
}

function renderClientLogin(code) {
  const enabled = loginEnabled()
  app.innerHTML = `<main class="access-shell"><section class="access-signin">
    ${idearioLogo}<h1>Cronograma para clientes</h1>
    <p>${enabled ? 'Ingresa el código que te compartió la administradora.' : 'El portal de clientes aún no está habilitado.'}</p>
    ${enabled ? `<form class="client-entry-form">
      <label>Código de acceso<input name="code" value="${esc(code)}" required maxlength="32" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <label>Nombre para tus comentarios <small>(opcional)</small><input name="name" maxlength="60" autocomplete="name"></label>
      <button type="submit" class="btn primary">Ver cronograma</button>
      <p class="access-message" role="status"></p>
    </form>` : ''}
    <a class="btn" href="/">Acceso del equipo</a>
  </section></main>`
  const form = app.querySelector('.client-entry-form')
  if (!form) return
  const submit = form.querySelector('button')
  const message = form.querySelector('.access-message')
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = true
    message.textContent = ''
    try {
      await accessRequest('/api/client-login','POST',{ code:form.elements.code.value,name:form.elements.name.value })
      location.replace('/?cliente=1')
    } catch(error) {
      message.textContent = error.message
      submit.disabled = false
    }
  }
}

const accountEmailOf = person => (person?.email || '').trim().toLowerCase()
// Quién puede generar el código y QR para clientes: la administración y quien ella autorice.
function canShareClients() {
  return !loginEnabled() || workspaceSession.admin || Boolean(myPerson()?.canShareClients)
}

async function editBrandAccess() {
  const { key,name } = selectedTimelineBrand()
  if (!key) return
  if (!loginEnabled()) {
    openDialog('Acceso de clientes','<p>Configura el acceso del equipo para que la administradora pueda generar códigos y QR.</p>')
    return
  }
  openDialog('Acceso a ' + name,`<div class="access-editor">
    <p>Genera un código y un QR para que el cliente vea el cronograma y la lista completa de tareas de la marca, incluidos los responsables y enlaces, y pueda comentar.</p>
    <p class="access-expiration"></p>
    <div class="access-actions">
      <button class="btn primary" type="button" data-generate-code disabled>Generar código y QR</button>
      <button class="btn" type="button" data-revoke-code hidden>Retirar acceso</button>
    </div>
    <div class="access-share" hidden>
      <img decoding="async" class="access-qr" alt="Código QR del cronograma">
      <div class="access-share-fields">
        <label>Código para compartir<input data-share-code readonly></label>
        <label>Enlace con el código<input type="url" data-share-link readonly></label>
        <div class="access-actions">
          <button class="btn" type="button" data-copy-code>Copiar código</button>
          <button class="btn" type="button" data-copy-link>Copiar enlace</button>
          <a class="btn" data-download-qr download="ideario-qr.svg">Descargar QR</a>
        </div>
      </div>
    </div>
    <p class="access-message" role="status"></p>
  </div>`)
  const root = modal.querySelector('.access-editor')
  const expiration = root.querySelector('.access-expiration')
  const generate = root.querySelector('[data-generate-code]')
  const revoke = root.querySelector('[data-revoke-code]')
  const share = root.querySelector('.access-share')
  const message = root.querySelector('.access-message')
  const deadline = new Intl.DateTimeFormat('es',{ dateStyle:'medium',timeZone:'America/Bogota' })
  let active = false
  function update(result) {
    active = Boolean(result.expires)
    expiration.textContent = active ? `Código activo hasta el ${deadline.format(new Date(result.expires))}.` : 'Esta marca no tiene un código activo.'
    generate.textContent = active ? 'Generar otro código y QR' : 'Generar código y QR'
    revoke.hidden = !active
    share.hidden = !result.code
    if (result.code) {
      root.querySelector('[data-share-code]').value = result.code
      root.querySelector('[data-share-link]').value = result.link
      root.querySelector('.access-qr').src = result.qrImage
      root.querySelector('[data-download-qr]').href = result.qrImage
    }
    generate.disabled = false
    revoke.disabled = false
  }
  async function save(method) {
    generate.disabled = true
    revoke.disabled = true
    message.textContent = ''
    try {
      update(await accessRequest('/api/brand-access',method,{ brand:key,replace:active }))
      message.textContent = method === 'DELETE' ? 'Acceso retirado.' : 'Copia el código o guarda el QR antes de cerrar.'
    } catch(error) {
      message.textContent = error.message
      generate.disabled = false
      revoke.disabled = false
    }
  }
  generate.onclick = () => {
    if (!active || confirm('El código anterior dejará de funcionar. ¿Generar uno nuevo?')) save('POST')
  }
  revoke.onclick = () => {
    if (confirm('El código y el QR dejarán de funcionar. ¿Retirar el acceso?')) save('DELETE')
  }
  for (const key of ['code','link']) {
    const input = root.querySelector(`[data-share-${key}]`)
    input.addEventListener('focus',() => input.select())
    root.querySelector(`[data-copy-${key}]`).onclick = async () => {
      try {
        await navigator.clipboard.writeText(input.value)
        message.textContent = key === 'code' ? 'Código copiado.' : 'Enlace copiado.'
      } catch {
        input.focus()
        input.select()
        message.textContent = 'Seleccioné el texto para que puedas copiarlo.'
      }
    }
  }
  try { update(await accessRequest('/api/brand-access?' + new URLSearchParams({ brand:key }))) }
  catch(error) { message.textContent = error.message }
}

async function showTaskComments(task,commentId) {
  if (!task) return
  openDialog('Comentarios',`<div class="task-comments">
    <h3>${esc(task.title)}</h3>
    <ol class="task-comment-list"></ol>
    <form><label>Comentario<textarea name="text" required maxlength="1200" rows="3" placeholder="Escribe @nombre para avisarle a alguien del equipo"></textarea></label>
      <button class="btn primary" type="submit">Publicar comentario</button>
    </form>
    <p class="access-message" role="status"></p>
  </div>`)
  const root = modal.querySelector('.task-comments')
  const list = root.querySelector('ol')
  const form = root.querySelector('form')
  const submit = form.querySelector('button')
  const message = root.querySelector('.access-message')
  const dateTime = new Intl.DateTimeFormat('es',{ dateStyle:'medium',timeStyle:'short',timeZone:'America/Bogota' })
  function showComments(comments) {
    list.innerHTML = comments.length ? comments.map(comment => `<li data-comment-id="${esc(comment.id || '')}">
      <div><strong>${esc(comment.author)}</strong> · ${comment.team ? 'Equipo de diseño' : 'Cliente'}${!comment.team && commentKinds[comment.kind] ? ` · <span class="comment-kind">${commentKinds[comment.kind]}</span>` : ''}</div>
      <small><time datetime="${esc(comment.at)}">${esc(dateTime.format(new Date(comment.at)))}</time></small>
      <p>${esc(comment.text)}</p>
    </li>`).join('') : '<li>Aún no hay comentarios.</li>'
    const target = commentId && list.querySelector(`[data-comment-id="${CSS.escape(commentId)}"]`)
    if (target) {
      target.scrollIntoView({ block:'center' })
      target.classList.add('focus-flash')
    } else if (list.lastElementChild) list.scrollTop = list.scrollHeight
    commentId = ''
  }
  submit.disabled = true
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled || !form.elements.text.value.trim()) return
    submit.disabled = true
    message.textContent = ''
    try {
      const result = await accessRequest('/api/task-comments','POST',{ task:task.id,text:form.elements.text.value })
      showComments(result.comments)
      form.reset()
      message.textContent = 'Comentario publicado.'
    } catch(error) { message.textContent = error.message }
    finally { submit.disabled = false }
  }
  const reload = async () => showComments((await accessRequest('/api/task-comments?' + new URLSearchParams({ task:task.id }))).comments)
  liveComments = () => { if (modal.open && modal.contains(root)) reload().catch(() => {}) }
  modal.addEventListener('close',() => { liveComments = null },{ once:true })
  try { await reload() }
  catch(error) { message.textContent = error.message }
  finally { submit.disabled = false }
  if (clientActivity.activity.some(entry => entry.task === task.id && !entry.reviewed)) {
    accessRequest('/api/client-activity','POST',{ task:task.id }).then(() => loadClientActivity()).catch(() => {})
  }
}
const commentKinds = { suggestion:'Sugerencia',change:'Solicitud de cambio',observation:'Observación de la pieza' }
let liveComments = null

// ---- Cronogramas compartidos con clientes (enlace por marca y mes, sin registro) ----
let clientActivity = { enabled:false,pending:0,activity:[] }
function pendingForMonth(brand,month) {
  return clientActivity.activity.filter(entry => !entry.reviewed && entry.brand === brand && entry.month === month).length
}
function shareMonthButton(brand,month) {
  const pendingHere = pendingForMonth(brand,month)
  return `<button class="btn brand-share-button" type="button" data-action="share-month" data-id="${esc(JSON.stringify([brand,month]))}">
    ${menuIcon('link')}<span>Compartir y sincronizar</span>${pendingHere ? `<span class="client-activity-badge" title="Cambios del cliente por revisar">${pendingHere}</span>` : ''}
  </button>`
}
// Avisos dentro de la app: lo mismo que llega al celular o al PC, guardado para cada persona.
let inbox = { items:[],unread:0 }
let inboxReady = false
let inboxLoading = false
let inboxPending = false
const pendingAlerts = new Set()
const inboxFilters = { all:'Todas',unread:'Sin leer',mentions:'Menciones',tasks:'Tareas',clients:'Clientes' }
const noticeWeekday = new Intl.DateTimeFormat('es-CO',{ weekday:'long' })
const relativeTime = new Intl.RelativeTimeFormat('es',{ numeric:'always' })
function inboxAge(at,now) {
  const mins = Math.floor((now - at) / 60000)
  if (mins < 1) return 'Ahora'
  if (mins < 60) return relativeTime.format(-mins,'minute')
  if (mins < 1440) return relativeTime.format(-Math.floor(mins / 60),'hour')
  if (mins < 43200) return relativeTime.format(-Math.floor(mins / 1440),'day')
  if (mins < 525600) return relativeTime.format(-Math.floor(mins / 43200),'month')
  return relativeTime.format(-Math.floor(mins / 525600),'year')
}

function inboxGroup(item) {
  const tag = item.tag || ''
  if (tag.startsWith('client-')) return 'clients'
  if (tag.startsWith('note-') || tag.startsWith('comment-') || /te mencionó/i.test(item.title) || (tag.startsWith('task-') && /te mencionó/i.test(item.body))) return 'mentions'
  if (tag.startsWith('task') || tag === 'overdue' || item.url === '/#brands') return 'tasks'
  return 'other'
}
const inboxDayFormat = new Intl.DateTimeFormat('es',{ day:'numeric',month:'short',timeZone:'UTC' })
function inboxDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return ''
  const today = localDay()
  if (day === today) return 'Hoy'
  if (day === calendarShift(today,1)) return 'Mañana'
  if (day === calendarShift(today,-1)) return 'Ayer'
  return inboxDayFormat.format(new Date(day + 'T12:00:00Z'))
}
function inboxTaskDetails(card) {
  if (!card) return ''
  const task = card.task && nameBy(state.tasks,card.task)
  const brand = (task && nameBy(state.projects,task.project)?.brand) || card.brand
  const names = task ? assignees(task).map(person => person.name) : card.people
  const status = task ? nameBy(statusOptions(state),task.statusOption || task.status)?.name || statusLabel(task.status) : card.status
  const priority = priorityName(task?.priority || card.priority)
  const day = inboxDay(task?.due || card.due)
  const fields = [brand,priority && 'Prioridad ' + priority,day,status,names?.join(', ')].filter(Boolean)
  return fields.length ? `<span class="inbox-details">${fields.map(esc).join(' · ')}</span>` : ''
}
function syncInboxBadge() {
  const button = app.querySelector('.inbox-button')
  if (!button) return
  button.setAttribute('aria-label',inboxLabel())
  button.querySelector('.inbox-badge')?.remove()
  button.insertAdjacentHTML('beforeend',inboxBadge())
}
function inboxLabel() {
  return 'Avisos' + (inbox.unread ? ': ' + inbox.unread + ' sin leer' : '')
}
function inboxBadge() {
  return inbox.unread ? `<span class="client-activity-badge inbox-badge">${inbox.unread > 99 ? '99+' : inbox.unread}</span>` : ''
}
function inboxDetails(item) {
  const group = inboxGroup(item)
  const category = group === 'mentions' ? 'Mención' : group === 'clients' ? 'Actividad de clientes' :
    group === 'tasks' ? 'Tareas' : item.tag === 'weekly' ? 'Resumen semanal' : item.url === '/#calendar' ? 'Calendario' : 'Equipo de Ideario'
  return { category:item.card?.kind || category,person:item.actorId && nameBy(state.people,item.actorId),title:item.title,body:item.body,details:inboxTaskDetails(item.card) }
}
// Enlace de la tarea del aviso (edición o recursos), para el botón «Link».
function inboxLink(item) {
  const id = item.card?.task || /^(?:task|comment|client)-(.+)$/.exec(item.tag || '')?.[1]
  const task = id && state?.tasks ? nameBy(state.tasks,id) : null
  return safeHttpUrl(task?.editLink || '') || safeHttpUrl(task?.resourceLink || '') || safeHttpUrl(item.card?.link || '')
}
function hasBrandTarget(item) {
  return item.card?.task || item.card?.brand || item.url?.startsWith('/#brands')
}
function openBrandTask(task,internal = false) {
  const key = brandKey(nameBy(state.projects,task.project)?.brand)
  openOutline = brandLayout === 'list' && !internal ? task.id : ''
  go(brandRoute(key),{ month:monthOf(task) || 'undated' })
  if (internal) return actions['task-team-notes'](task.id)
  if (brandLayout === 'table') return editTask(task)
  if (modal.open) modal.close()
  const row = app.querySelector(`[data-outline="${CSS.escape(task.id)}"]`)
  row?.querySelector('.task-outline-open')?.focus({ preventScroll:true })
  row?.scrollIntoView({ block:'start' })
}
// Abre la tarea en su marca y lleva al apartado exacto: una observación, un campo o los comentarios.
function openTaskFocus(task,focus = {}) {
  if (!task || !isActiveTask(task)) return false
  if (!assistantPanel.hidden) {
    assistantPanel.hidden = true
    renderAssistantShell()
  }
  const comments = focus.ver === 'comentarios'
  // En la vista Lista la tarea se abre en su fila, con sus observaciones; en Tabla, en su ventana.
  const inRow = brandLayout === 'list'
  if (comments) {
    const key = brandKey(nameBy(state.projects,task.project)?.brand)
    go(brandRoute(key),{ month:monthOf(task) || 'undated' })
    showTaskComments(task,focus.comentario)
    return true
  }
  openBrandTask(task,!inRow && Boolean(focus.nota))
  if (focus.campo === 'project' && inRow) editTask(task)
  if (modal.open && modal.querySelector('#task-resources')?.querySelector(`[name="${CSS.escape(focus.campo || '')}"]`)) {
    modal.querySelector('#task-resources-tab').click()
  }
  const scope = () => modal.open ? modal : app.querySelector(`[data-outline="${CSS.escape(task.id)}"]`)
  const flash = element => {
    if (!element) return
    element.scrollIntoView({ block:'center',behavior:reducedMotion.matches ? 'auto' : 'smooth' })
    element.classList.remove('focus-flash')
    void element.offsetWidth
    element.classList.add('focus-flash')
    setTimeout(() => element.classList.remove('focus-flash'),2200)
  }
  if (focus.nota) {
    // El hilo se carga aparte: se espera a que aparezca la observación.
    const started = Date.now()
    const find = () => {
      const notes = scope()?.querySelector('team-notes')
      const note = notes?.querySelector(`[data-note-id="${CSS.escape(focus.nota)}"]`)
      if (note) return flash(note)
      if (Date.now() - started < 5000) return setTimeout(find,150)
      flash(notes)
    }
    find()
    return true
  }
  if (focus.campo) {
    if (!inRow && !modal.open) editTask(task)
    const find = () => {
      const where = scope()
      const field = where?.querySelector(`[name="${CSS.escape(focus.campo)}"]`)
      return field?.closest('.task-choices,.date-field,.task-assignees,.task-copy-field,label,.field-stack') || field || where
    }
    // La tarea puede volver a dibujarse al terminar de cargar: se marca de nuevo si eso ocurre.
    let marked = find()
    flash(marked)
    const started = Date.now()
    const keep = () => {
      if (Date.now() - started > 3000) return
      if (!marked?.isConnected) {
        marked = find()
        flash(marked)
      }
      setTimeout(keep,200)
    }
    setTimeout(keep,200)
  }
  return true
}
function hashFocus() {
  const [path,query] = location.hash.slice(1).split('?')
  const params = new URLSearchParams(query)
  const id = params.get('tarea')
  if (!id) return null
  const focus = urlFocus(location.hash)
  for (const key of ['tarea','nota','campo','ver','comentario']) params.delete(key)
  history.replaceState(history.state,'','#' + path + (params.size ? '?' + params : ''))
  return { id,focus }
}
// Al tocar un aviso del celular o del navegador, el enlace trae la tarea y el apartado.
async function openHashFocus(target = hashFocus()) {
  if (!target || !state) return
  if (saving || hasInlineDraft() || outlineBusy() || (modal.open && !modal.querySelector('.inbox,.client-activity'))) {
    const brand = currentBrand()
    history.replaceState(history.state,'','#' + (brand ? brandAddress(brand.key,brandMonth()) : route))
    notify('Guarda la edición y vuelve a abrir el aviso.','warning')
    return
  }
  if (!nameBy(state.tasks,target.id)) await refresh().catch(() => {})
  const task = nameBy(state.tasks,target.id)
  if (!openTaskFocus(task,target.focus)) notify('Esta tarea ya no está disponible.','warning')
}
const urlFocus = url => {
  const params = new URLSearchParams(String(url || '').split('#')[1]?.split('?')[1] || '')
  return { comentario:params.get('comentario'),nota:params.get('nota') || '',campo:params.get('campo') || '',ver:params.get('ver') || '' }
}

async function viewInboxBrand(item) {
  if (saving || hasInlineDraft() || outlineBusy() || (modal.open && !modal.querySelector('.inbox'))) {
    notify('Guarda o cancela la edición antes de abrir la marca.','warning')
    return
  }
  if (!item.read) markInboxRead(item)
  if (liveRevision > state.revision || (item.card?.task && !nameBy(state.tasks,item.card.task))) await refresh().catch(() => {})
  const task = item.card?.task && nameBy(state.tasks,item.card.task)
  if (task && isActiveTask(task)) {
    const focus = urlFocus(item.url)
    // Avisos antiguos de observaciones no traen la nota: se abre el hilo de la tarea.
    if (item.tag?.startsWith('note-') && !focus.nota) return openBrandTask(task,true)
    if (item.tag?.startsWith('comment-') && !focus.ver) focus.ver = 'comentarios'
    return openTaskFocus(task,focus)
  }
  if (modal.open) modal.close()
  const { next,month } = workspaceLocation(new URL(item.url || '/',location.origin).hash)
  const key = brandKey(item.card?.brand)
  if (key && brandForKey(key)) return go(brandRoute(key),{ month:month || 'all' })
  const available = next === brandRoute('') || [...brandEntries().keys()].some(key => brandRoute(key) === next)
  go(available ? next : 'brands',{ month:available ? month : '' })
}
function showInboxAlerts() {
  if (document.hidden || modal.open || !pendingAlerts.size || toast.querySelector('[data-message^="inbox-"]')) return
  const item = inbox.items.find(entry => !entry.read && pendingAlerts.has(entry.id))
  if (!item) return pendingAlerts.clear()
  pendingAlerts.delete(item.id)
  notify(item.title,'info',{
    ...inboxDetails(item),key:'inbox-' + item.id,at:item.at,status:'Nuevo aviso',duration:12000,link:inboxLink(item),
    action:hasBrandTarget(item) ? { label:'Ver',run:() => viewInboxBrand(item) } : { label:'Ver avisos',run:showInbox }
  })
}
modal.addEventListener('close',showInboxAlerts)
document.addEventListener('visibilitychange',() => {
  if (!document.hidden && inboxReady) loadInbox(true)
})
async function loadInbox(live = false) {
  if (window.IDEARIO_PREVIEW || !workspaceSession?.user?.email || workspaceSession.role !== 'team') return
  if (inboxLoading) { inboxPending = true; return }
  inboxLoading = true
  try {
    const result = await accessRequest('/api/inbox')
    const before = inbox
    inbox = result
    const fresh = live && inboxReady ? result.items.filter(item => !item.read && !before.items.some(old => old.id === item.id)) : []
    inboxReady = true
    if (modal.open && modal.querySelector('.inbox')) pendingAlerts.clear()
    else for (const item of fresh.slice(0,3)) pendingAlerts.add(item.id)
    showInboxAlerts()
    if (before.unread !== result.unread || before.items.length !== result.items.length || fresh.length) {
      if (modal.open && modal.querySelector('.inbox')) renderInboxList()
      syncInboxBadge()
    }
  } catch {} finally {
    inboxLoading = false
    if (inboxPending) { inboxPending = false; loadInbox(true) }
  }
}
function inboxRow(item,now) {
  const id = esc(item.id)
  const { person,title,body,details } = inboxDetails(item)
  const group = inboxGroup(item)
  const icon = group === 'mentions' || group === 'clients' ? 'chat' : group === 'tasks' ? 'page' : item.url === '/#calendar' ? 'calendar' : 'bell'
  const date = new Date(item.at)
  const category = inboxFilters[group] || 'Aviso'
  const mention = /^(.*?) (te mencionó.*)$/i.exec(title)
  const heading = mention ? `<strong>${esc(mention[1])}</strong> ${esc(mention[2])}` : `<strong>${esc(title)}</strong>`
  const comment = group === 'mentions' || group === 'clients'
  const link = inboxLink(item)
  return `<li data-category="${esc(group)}" class="inbox-row${item.read ? '' : ' unread'}">
    <button type="button" class="inbox-entry" data-inbox-open="${id}">
      ${noticeAvatar(person,icon)}
      <span class="inbox-text">
        <span class="inbox-meta"><b>${esc(category)}</b><time datetime="${date.toISOString()}" title="${esc(date.toLocaleString('es-CO'))}">${esc(noticeClock.format(date))} · ${esc(inboxAge(item.at,now))}</time></span>
        <span class="inbox-title">${heading}</span>
        ${body && !comment ? `<span class="inbox-body">${esc(body)}</span>` : ''}
        ${body && comment ? `<span class="inbox-quote">${esc(body)}</span>` : ''}
        ${details}
      </span>
    </button>
    ${hasBrandTarget(item) || link ? `<span class="inbox-ctas">
      ${hasBrandTarget(item) ? `<button type="button" class="inbox-cta" data-inbox-brand="${id}" aria-label="Ver ${item.card?.task ? 'tarea' : 'marca'} de ${esc(title)}">Ver ${menuIcon('chevron')}</button>` : ''}
      ${link ? `<a class="inbox-cta inbox-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-safari-link data-inbox-link="${id}" aria-label="Abrir el link de ${esc(title)}">${menuIcon('link')}Enlace</a>` : ''}
    </span>` : ''}
    ${item.read ? '' : `<button type="button" data-inbox-read="${id}" title="Marcar como leída" aria-label="Marcar como leída: ${esc(title)}">${menuIcon('check')}</button>`}
  </li>`
}

function renderInboxList(reset = false) {
  const root = modal.querySelector('.inbox')
  if (!root) return
  root.toggleAttribute('data-long',inbox.items.length > 4)
  const filter = root.dataset.filter
  const list = root.querySelector('ol')
  const scroll = reset ? 0 : list.scrollTop
  const groups = { all:inbox.items,unread:inbox.items.filter(item => !item.read),mentions:[],tasks:[],clients:[] }
  for (const item of inbox.items) groups[inboxGroup(item)]?.push(item)
  const items = groups[filter]
  for (const button of root.querySelectorAll('[data-inbox-filter]')) {
    const key = button.dataset.inboxFilter
    button.setAttribute('aria-pressed',String(key === filter))
    button.querySelector('span').textContent = groups[key].length
  }
  modal.querySelector('[data-inbox-all]').disabled = !inbox.unread
  const clear = modal.querySelector('[data-clear-inbox]')
  clear.disabled = !items.length
  clear.title = filter === 'all' ? 'Vaciar todas las notificaciones' : 'Vaciar ' + inboxFilters[filter]
  clear.setAttribute('aria-label',clear.title)
  const now = Date.now()
  const empty = filter === 'all' ? 'Aquí aparecerán las notificaciones de tu equipo.' : 'No hay notificaciones en esta categoría.'
  const focus = document.activeElement?.closest('.inbox-row')?.querySelector('[data-inbox-open]')?.dataset.inboxOpen
  const today = localDay(new Date(now))
  const yesterday = calendarShift(today,-1)
  let lastDay = ''
  list.innerHTML = items.length ? items.map(item => {
    const date = new Date(item.at)
    const day = localDay(date)
    const label = day === today ? 'Hoy' : day === yesterday ? 'Ayer' : noticeDate.format(date)
    const header = day === lastDay ? '' : `<li class="inbox-day">${menuIcon('calendar')}${esc(label)}</li>`
    lastDay = day
    return header + inboxRow(item,now)
  }).join('') : `<li class="inbox-empty">${menuIcon('bell')}<p>${empty}</p></li>`
  list.scrollTop = scroll
  if (focus) Array.from(list.querySelectorAll('[data-inbox-open]')).find(button => button.dataset.inboxOpen === focus)?.focus({ preventScroll:true })
}
async function markInboxRead(item) {
  try {
    inbox = await accessRequest('/api/inbox','POST',item ? { ids:[item.id] } : { all:true })
    renderInboxList()
    syncInboxBadge()
  } catch { notify('No se pudo actualizar la lectura. Inténtalo de nuevo.','error') }
}
function showInbox() {
  pendingAlerts.clear()
  toast.querySelectorAll('[data-message^="inbox-"]').forEach(item => dismissToast(item))
  openDialog('Notificaciones',`<div class="inbox" data-filter="all">
    <div class="inbox-filters" role="group" aria-label="Filtrar notificaciones">
      ${Object.entries(inboxFilters).map(([key,label]) => `<button type="button" data-inbox-filter="${key}" aria-controls="inbox-list">${label} <span></span></button>`).join('')}
    </div>
    <ol id="inbox-list" aria-label="Notificaciones"></ol>
  </div>`)
  const root = modal.querySelector('.inbox')
  modal.querySelector('[data-close]').insertAdjacentHTML('beforebegin',`<div class="notice-tools">
    <button type="button" data-inbox-all>${menuIcon('readAll')}Marcar leídas</button>
    <button type="button" data-clear-inbox class="notice-clear">${menuIcon('trash')}Vaciar</button>
  </div>`)
  modal.querySelector('[data-inbox-all]').onclick = () => markInboxRead()
  modal.querySelector('[data-clear-inbox]').onclick = async event => {
    const button = event.currentTarget
    const filter = root.dataset.filter
    const clearIds = inbox.items.filter(item => filter === 'unread' ? !item.read : filter === 'all' || inboxGroup(item) === filter).map(item => item.id)
    const scope = filter === 'all' ? 'todas tus notificaciones' : 'las notificaciones de «' + inboxFilters[filter] + '»'
    if (!clearIds.length || !confirm('¿Vaciar ' + scope + '? Se quitarán de tu bandeja (' + clearIds.length + '). Las tareas y los comentarios se conservarán.')) return
    button.disabled = true
    try {
      const result = await accessRequest('/api/inbox','POST',{ action:'clear',clearIds })
      if (result.items.some(item => clearIds.includes(item.id))) throw Error()
      inbox = result
      renderInboxList(true)
      syncInboxBadge()
    } catch {
      renderInboxList()
      notify('No se pudieron vaciar las notificaciones. Inténtalo de nuevo.','error')
    }
  }
  renderInboxList()
  root.addEventListener('click',event => {
    const filter = event.target.closest('[data-inbox-filter]')
    if (filter) {
      root.dataset.filter = filter.dataset.inboxFilter
      renderInboxList(true)
      return
    }
    const open = event.target.closest('[data-inbox-open]')
    const read = event.target.closest('[data-inbox-read]')
    const opened = event.target.closest('[data-inbox-link]')
    if (opened) {
      const item = inbox.items.find(entry => entry.id === opened.dataset.inboxLink)
      if (item && !item.read) markInboxRead(item)
      return
    }
    const view = event.target.closest('[data-inbox-brand]')
    if (!open && !read && !view) return
    const item = inbox.items.find(entry => entry.id === (open?.dataset.inboxOpen ?? read?.dataset.inboxRead ?? view.dataset.inboxBrand))
    if (!item) return
    if (view || (open && hasBrandTarget(item))) return viewInboxBrand(item)
    if (!item.read) markInboxRead(item)
    if (!open) return
    const match = /^(task|comment)-(.+)$/.exec(item.tag || '')
    const taskId = match?.[2] || (item.tag === 'overdue' && item.card?.task)
    const task = taskId && nameBy(state.tasks,taskId)
    if (task) return match?.[1] === 'comment' ? showTaskComments(task) : editTask(task)
    if (item.tag?.startsWith('client-') && clientActivity.enabled) return showClientActivity()
    modal.close()
    const hash = new URL(item.url || '/',location.origin).hash.slice(1)
    if (hash && hash !== route) go(hash)
  })
}

// Sin sesión, el punto de corte solo pertenece a este navegador.
const localActivityKey = 'ideario-client-activity-after'
function activityPath(after) {
  return '/api/client-activity' + (after ? '?after=' + encodeURIComponent(after) : '')
}
function clientActivityButton() {
  return clientActivity.enabled ? `<button class="btn client-activity-button" type="button" data-action="client-activity" aria-label="Actividad de clientes${clientActivity.pending ? ': ' + clientActivity.pending + ' por revisar' : ''}" title="Actividad de clientes">
    ${menuIcon('chat')}<span class="top-action-label">Clientes</span>${clientActivity.pending ? `<span class="client-activity-badge">${clientActivity.pending > 99 ? '99+' : clientActivity.pending}</span>` : ''}
  </button>` : ''
}
function syncActivityBadges() {
  const button = app.querySelector('.client-activity-button')
  const pending = clientActivity.pending
  if (button) {
    button.setAttribute('aria-label','Actividad de clientes' + (pending ? ': ' + pending + ' por revisar' : ''))
    button.querySelector('.client-activity-badge')?.remove()
    if (pending) button.insertAdjacentHTML('beforeend',`<span class="client-activity-badge">${pending > 99 ? '99+' : pending}</span>`)
  }
  for (const share of app.querySelectorAll('.brand-share-button[data-id]')) {
    const [brand,month] = JSON.parse(share.dataset.id)
    const count = pendingForMonth(brand,month)
    if (count !== Number(share.querySelector('.client-activity-badge')?.textContent || 0)) share.outerHTML = shareMonthButton(brand,month)
  }
}
async function clearClientActivity(button) {
  const through = clientActivity.activity[0]?.id
  if (!through || !confirm('¿Vaciar todas las notificaciones de clientes de tu vista? Se conservarán los comentarios, los cambios del cronograma y los avisos de los demás.')) return
  button.disabled = true
  try {
    const personal = workspaceSession.user?.email
    const result = personal
      ? await accessRequest('/api/client-activity','POST',{ action:'clear',through })
      : await accessRequest(activityPath(through))
    if (!result.activity || result.activity.some(item => item.id === through)) throw Error()
    if (!personal) localStorage.setItem(localActivityKey,through)
    clientActivity = { enabled:true,...result }
    syncActivityBadges()
    renderClientActivityList()
  } catch {
    button.disabled = false
    notify('No se pudieron vaciar los avisos de clientes. Inténtalo de nuevo.','error')
  }
}
async function loadClientActivity(live = false) {
  if (window.IDEARIO_PREVIEW || !workspaceSession || workspaceSession.role !== 'team') return
  try {
    const before = clientActivity.pending
    const latest = clientActivity.activity[0]?.id
    let after
    if (!workspaceSession.user?.email) {
      try { after = localStorage.getItem(localActivityKey) } catch {}
    }
    const result = await accessRequest(activityPath(after))
    clientActivity = { enabled:true,...result }
    const newest = result.activity[0]
    // El equipo con bandeja ya recibe esta misma novedad por el evento inbox.
    if (live && !myPerson() && newest && newest.id !== latest && !newest.reviewed) {
      notify(newest.brandName,'info',{ category:'Clientes',body:activitySummary(newest),status:'Por revisar',action:{ label:'Ver actividad',run:showClientActivity } })
    }
    if (before !== result.pending || live || !app.querySelector('.client-activity-button')) {
      // Conservar el contenido y su animación mientras llega la actividad inicial.
      if (!app.querySelector('.client-activity-button')) {
        app.querySelector('.top-actions > .legacy-action')?.insertAdjacentHTML('beforebegin',clientActivityButton())
      }
      syncActivityBadges()
      if (modal.open && modal.querySelector('.client-activity')) renderClientActivityList()
    }
  } catch {}
}
const activitySummary = entry => entry.type === 'comment'
  ? `${entry.author} dejó ${entry.kindLabel === 'Comentario' ? 'un comentario' : 'una ' + entry.kindLabel.toLocaleLowerCase('es')} en «${entry.taskTitle}»`
  : `${entry.author} cambió ${entry.fieldLabel.toLocaleLowerCase('es')} en «${entry.taskTitle}»`
function renderClientActivityList() {
  const list = modal.querySelector('.client-activity')
  if (!list) return
  const items = clientActivity.activity
  list.innerHTML = `<div class="client-activity-head"><p>${clientActivity.pending ? `<strong>${clientActivity.pending}</strong> por revisar` : 'Todo revisado'}</p>
      <div class="notice-tools">
        ${clientActivity.pending ? `<button type="button" data-review-all>${menuIcon('readAll')}Marcar todo como revisado</button>` : ''}
        <button type="button" data-clear-activity class="notice-clear" ${items.length ? '' : 'disabled'}>${menuIcon('trash')}Vaciar</button>
      </div></div>
    <ol>${items.length ? items.map(entry => `<li>${noticeCard({
      category:entry.brandName + (monthPattern.test(entry.month) ? ' · ' + monthLabel(entry.month) : ''),
      time:noticeTime(entry.at),title:activitySummary(entry),body:entry.value.slice(0,400),
      status:entry.reviewed ? 'Revisado' : 'Por revisar',tone:entry.reviewed ? 'read' : 'info',
      actions:`<button type="button" data-activity-task="${esc(entry.id)}">${menuIcon('page')}Ver tarea</button>
        <button type="button" data-activity-open="${esc(entry.task)}">${menuIcon('chat')}Responder</button>
        <button type="button" data-activity-go="${esc(JSON.stringify([entry.brand,entry.month]))}">${menuIcon('calendar')}Ver cronograma</button>
        ${entry.reviewed ? '' : `<button type="button" data-activity-review="${esc(entry.id)}">${menuIcon('check')}Revisado</button>`}`
    })}</li>`).join('') : '<li class="client-activity-empty">Cuando un cliente comente o edite su cronograma compartido, lo verás aquí.</li>'}</ol>`
}
// Estado de la conexión (administración): muestra en un solo lugar si todo el equipo está conectado.
async function showConnectionStatus() {
  openDialog('Estado de la conexión','<div class="connection-status"><p class="month-help">Revisando…</p></div>','check')
  const root = modal.querySelector('.connection-status')
  let info
  try { info = await accessRequest('/api/status') } catch (error) { root.innerHTML = `<p class="month-help">${esc(error.message || 'No se pudo revisar el estado.')}</p>`; return }
  const row = (ok,title,detail) => `<li class="${ok ? 'ok' : 'bad'}">${menuIcon(ok ? 'check' : 'alert')}<div><strong>${title}</strong><p>${detail}</p></div></li>`
  const devicesTotal = info.team.reduce((sum,entry) => sum + entry.devices,0)
  root.innerHTML = `<ul class="connection-checks">
      ${row(info.storage === 'firestore','Datos guardados en Firebase',info.storage === 'firestore'
        ? 'Todo el equipo comparte los mismos datos y no se pierden al reiniciar el servidor.'
        : 'Los datos están en archivos del servidor: Render los borra al reiniciar y cada reinicio deja al equipo con datos distintos. En Render, agrega la variable <code>FIREBASE_SERVICE_ACCOUNT</code>.')}
      ${row(info.login === 'google','Entrada con Google',info.login === 'google'
        ? `Activa en <code>${esc(info.origin)}</code>. Todos deben usar esta misma dirección.`
        : 'Falta configurar Google en Render: <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, <code>IDEARIO_ORIGIN</code> e <code>IDEARIO_TEAM_EMAILS</code>.')}
      ${row(info.live > 0,'Sincronización en vivo',`${info.live} ${info.live === 1 ? 'pantalla conectada' : 'pantallas conectadas'} ahora. Los cambios llegan a todas al instante.`)}
      ${row(info.storage === 'firestore' || info.vapidFixed,'Notificaciones',`${devicesTotal} ${devicesTotal === 1 ? 'dispositivo activado' : 'dispositivos activados'}. ${info.storage === 'firestore' || info.vapidFixed ? 'Las claves de avisos se conservan.' : 'Sin Firebase, las claves de avisos se pierden al reiniciar y hay que activarlas de nuevo.'}`)}
      ${row(info.fcm?.ready && !info.fcm?.lastError,'Avisos de la app de Android',!info.fcm?.ready
        ? 'Falta la cuenta de servicio de Firebase (<code>FIREBASE_SERVICE_ACCOUNT</code>) para enviar avisos a la app de Android.'
        : info.fcm.lastError ? `Firebase rechazó el último aviso: ${esc(info.fcm.lastError)}. Revisa que la <b>API de Firebase Cloud Messaging</b> esté habilitada en Google Cloud.`
        : `${info.androidDevices} ${info.androidDevices === 1 ? 'teléfono registrado' : 'teléfonos registrados'} en la app de Android.`)}
      ${row(info.keepAwake,'Servidor despierto',info.keepAwake ? 'El servidor se mantiene activo para enviar los avisos de la mañana.' : 'El servidor puede dormirse y los avisos programados se retrasan.')}
    </ul>
    <h3 class="connection-title">Quién puede entrar</h3>
    <ul class="connection-team">${info.team.map(entry => `<li>
      <span><strong>${esc(entry.name || entry.email)}</strong><small>${esc(entry.email)}</small></span>
      <span class="connection-tags">${entry.admin ? '<em>Administración</em>' : ''}${entry.inTeam ? '' : '<em class="warn">Sin tarjeta en el Equipo</em>'}<em class="${entry.devices ? '' : 'muted'}">${entry.devices ? `${entry.devices} ${entry.devices === 1 ? 'dispositivo' : 'dispositivos'} con avisos` : 'Avisos sin activar'}</em></span>
    </li>`).join('')}</ul>
    ${info.peopleWithoutEmail.length ? `<p class="connection-missing">${menuIcon('alert')} Sin correo (no pueden entrar): ${info.peopleWithoutEmail.map(esc).join(', ')}. Edita su tarjeta y escribe su correo de Google.</p>` : ''}
    <p class="month-help">Versión ${esc(info.version)} · Las apps "Ideario Preview" no se conectan con el equipo: desinstálalas y usa esta dirección o las apps de Descargas.</p>`
}

function showClientActivity() {
  openDialog('Actividad de clientes','<div class="client-activity"></div>','bell')
  renderClientActivityList()
  const root = modal.querySelector('.client-activity')
  root.addEventListener('click',async event => {
    const clear = event.target.closest('[data-clear-activity]')
    if (clear) return clearClientActivity(clear)
    const review = event.target.closest('[data-activity-review]')
    const all = event.target.closest('[data-review-all]')
    const jump = event.target.closest('[data-activity-task]')
    if (jump) {
      const entry = clientActivity.activity.find(item => item.id === jump.dataset.activityTask)
      if (entry) {
        const focus = entry.type === 'comment' ? { ver:'comentarios',comentario:entry.commentId } : { campo:entry.field }
        if (!openTaskFocus(nameBy(state.tasks,entry.task),focus)) notify('Esta tarea ya no está disponible.','warning')
      }
      return
    }
    const open = event.target.closest('[data-activity-open]')
    const goTo = event.target.closest('[data-activity-go]')
    if (review || all) {
      await accessRequest('/api/client-activity','POST',all ? { all:true } : { ids:[review.dataset.activityReview] }).catch(() => {})
      await loadClientActivity()
      renderClientActivityList()
    } else if (open) {
      showTaskComments(nameBy(state.tasks,open.dataset.activityOpen))
    } else if (goTo) {
      const [brand,month] = JSON.parse(goTo.dataset.activityGo)
      modal.close()
      go(brandRoute(brand),{ month })
    }
  })
}
async function shareMonth(brand,month) {
  const name = brandEntries().get(brand) || brand
  openDialog('Compartir y sincronizar',`<div class="share-settings"><p class="share-settings-intro">Cronograma de <strong>${esc(name)}</strong> · ${esc(monthLabel(month))}.
    El cliente lo abre desde el enlace, sin registrarse, y sus cambios llegan aquí al instante.</p><div class="share-settings-body"><p>Cargando…</p></div></div>`,'link')
  const body = modal.querySelector('.share-settings-body')
  let info
  const draw = () => {
    const share = info.share
    if (!share) {
      body.innerHTML = `<p class="month-help">Todavía no hay un enlace para este mes.</p>
        <div class="share-settings-actions"><button class="btn primary" type="button" data-share="create">${menuIcon('link')} Generar enlace para compartir</button></div>`
      return
    }
    body.innerHTML = `<label class="share-link-field">Enlace del cliente<span><input readonly value="${esc(share.link)}" aria-label="Enlace del cronograma">
        <button class="btn primary" type="button" data-share="copy">Copiar enlace</button></span></label>
      <form class="share-config">
        <label class="check"><input type="checkbox" name="enabled" ${share.enabled ? 'checked' : ''}> Acceso activo</label>
        <fieldset><legend>Permisos del cliente: campos que puede editar</legend>
          ${Object.entries(info.fields).map(([key,label]) => `<label class="check"><input type="checkbox" name="perm-${key}" ${share.permissions[key] ? 'checked' : ''}> ${esc(label)}</label>`).join('')}
        </fieldset>
        <label class="check"><input type="checkbox" name="comments" ${share.comments ? 'checked' : ''}> Permitir comentarios, sugerencias y solicitudes de cambios</label>
        <label>Fecha de vencimiento (opcional)<input type="date" name="expires" value="${esc(share.expires)}"></label>
        <p class="month-help">El cliente verá el cronograma y la lista de tareas de este mes, incluidos los responsables y enlaces. No podrá borrar tareas.</p>
        <div class="share-settings-actions">
          <a class="btn" href="${esc(share.link)}" target="_blank" rel="noopener">${menuIcon('external')} Abrir página</a>
          <button class="btn danger" type="button" data-share="revoke">Revocar enlace</button>
          <button class="btn primary" type="submit">Guardar configuración</button>
        </div>
        <p class="access-message" role="status"></p>
      </form>`
  }
  const message = text => { const box = body.querySelector('.access-message'); if (box) box.textContent = text; else notify(text) }
  const send = payload => accessRequest('/api/shares','POST',{ brand,month,...payload })
  try {
    info = await accessRequest('/api/shares?' + new URLSearchParams({ brand,month }))
    draw()
  } catch (error) {
    body.innerHTML = `<p class="month-help">${window.IDEARIO_PREVIEW || error.message.includes('reservado') ? 'Compartir cronogramas funciona cuando la app está publicada en el servidor.' : esc(error.message)}</p>`
    return
  }
  body.addEventListener('click',async event => {
    const button = event.target.closest('[data-share]')
    if (!button) return
    const action = button.dataset.share
    if (action === 'copy') {
      const input = body.querySelector('.share-link-field input')
      try { await navigator.clipboard.writeText(input.value) } catch { input.select(); document.execCommand('copy') }
      return message('Enlace copiado. Ya puedes enviarlo al cliente.')
    }
    if (action === 'revoke' && !confirm('¿Revocar el enlace? El cliente perderá el acceso y el enlace no volverá a funcionar.')) return
    button.disabled = true
    try {
      info = { ...info,...await send({ action }) }
      draw()
      notify(action === 'revoke' ? 'Enlace revocado.' : 'Enlace generado.')
    } catch (error) { message(error.message); button.disabled = false }
  })
  body.addEventListener('submit',async event => {
    event.preventDefault()
    const form = event.target
    try {
      info = { ...info,...await send({ action:'update',enabled:form.elements.enabled.checked,comments:form.elements.comments.checked,
        expires:form.elements.expires.value,permissions:Object.fromEntries(Object.keys(info.fields).map(key => [key,form.elements['perm-' + key].checked])) }) }
      draw()
      message('Configuración guardada.')
    } catch (error) { message(error.message) }
  })
}

let clientScheduleRequest = 0
let mountClientSchedule
function clientNotes(task) {
  return `${task.notes ? `<div class="client-text">${esc(task.notes)}</div>` : ''}
    ${task.observations.length ? `<ul class="client-observations">${task.observations.map(entry => `<li><strong>${esc(entry.author)}</strong><span>${esc(entry.text)}</span></li>`).join('')}</ul>` : ''}
    <details><summary>Añadir observación</summary><form class="client-observe" data-client-observe="${esc(task.id)}"><textarea name="text" rows="2" maxlength="1200" required placeholder="Escribe tu observación" aria-label="Tu observación sobre ${esc(task.title)}"></textarea><button class="btn primary" type="submit">Enviar</button></form></details>`
}

async function renderClientSchedule(key) {
  const request = ++clientScheduleRequest
  try {
    const query = key === undefined ? '' : '?' + new URLSearchParams({ brand:key })
    const [{ brands,selected,tasks,fields,stages },{ createSchedule }] = await Promise.all([
      accessRequest('/api/client-schedule' + query),import('/client-schedule.js')
    ])
    if (request !== clientScheduleRequest) return
    app.innerHTML = `<main class="access-shell client-schedule">
      <header class="client-header">${idearioLogo}<button class="btn" type="button" data-action="logout">Cerrar sesión</button></header>
      <div class="intro"><div><h1>Cronograma de ${esc(selected.name)}</h1><p>${esc(workspaceSession.user.name)}</p></div>
      ${brands.length > 1 ? `<label>Marca<select data-client-brand>${options(brands.map(brand => [brand.key,brand.name]),selected.key)}</select></label>` : ''}
      </div>
      <div data-client-plan></div>
    </main>`
    const plan = app.querySelector('[data-client-plan]')
    mountClientSchedule ??= createSchedule()
    mountClientSchedule(plan,{ brand:selected.name,tasks,fields,stages },{
      link:taskLink,notes:clientNotes,
      comments:task => `<button class="btn" type="button" data-client-task="${esc(task.id)}" aria-label="Comentarios de ${esc(task.title)}">Comentarios</button>`
    })
    app.querySelector('[data-client-brand]')?.addEventListener('change',event => renderClientSchedule(event.target.value))
    plan.addEventListener('click',event => {
      const button = event.target.closest('[data-client-task]')
      if (button) showTaskComments(nameBy(tasks,button.dataset.clientTask))
    })
    plan.addEventListener('submit',async event => {
      const form = event.target.closest('[data-client-observe]')
      if (!form) return
      event.preventDefault()
      const button = form.querySelector('button')
      const text = form.elements.text.value.trim()
      if (!text || button.disabled) return
      button.disabled = true
      try {
        await accessRequest('/api/task-comments','POST',{ task:form.dataset.clientObserve,text,kind:'observation' })
        form.reset()
        notify('Observación enviada al equipo.','success')
        await renderClientSchedule(selected.key)
      } catch(error) { notify(error.message,'error'); button.disabled = false }
    })
    animateEntrance(app.querySelector('.client-schedule'))
  } catch (error) {
    if (request !== clientScheduleRequest) return
    app.innerHTML = `<main class="access-shell"><section class="access-signin"><h1>Cronograma</h1><p>${esc(error.message)}</p>
      <div class="access-actions"><a class="btn" href="/">Volver a intentar</a><button class="btn" type="button" data-action="logout">Cerrar sesión</button></div></section></main>`
  }
}

// Instalador de Windows: abre Edge en ?instalar=1 para instalar Ideario como app de Windows
// (menú Inicio, barra de tareas y avisos con el nombre e ícono de Ideario App).
function offerDesktopInstall() {
  if (!new URLSearchParams(location.search).has('instalar') || installedApp() || nativeApp) return
  history.replaceState(null,'',location.pathname + location.hash)
  const draw = () => {
    const ready = Boolean(installPrompt)
    openDialog('Instalar Ideario App',`<div class="install-guide desktop-install">
      <p>Instala Ideario App como una app de Windows: tendrá su propia ventana, estará en el menú Inicio y los avisos llegarán con el nombre de <strong>Ideario App</strong>.</p>
      ${ready ? '<button class="btn primary" type="button" data-desktop-install>' + menuIcon('down') + ' Instalar Ideario App</button>'
        : `<ol><li>Arriba a la derecha de Edge, toca el menú <strong>⋯</strong>.</li><li>Elige <strong>Aplicaciones → Instalar Ideario App</strong> (o <strong>Instalar este sitio como aplicación</strong>).</li><li>Confirma con <strong>Instalar</strong>.</li></ol>
          <p class="install-note">Si no aparece la opción, puede que ya esté instalada: búscala en el menú Inicio como <strong>Ideario App</strong>.</p>`}
      <p class="install-note">Luego entra con Google y activa los avisos en <strong>Editar perfil → Notificaciones</strong>.</p>
    </div>`,'down')
    const button = modal.querySelector('[data-desktop-install]')
    if (button) button.onclick = async () => {
      const prompt = installPrompt
      installPrompt = null
      try { await prompt.prompt() } catch {}
      modal.close()
    }
  }
  // Edge avisa que se puede instalar unos segundos después de cargar.
  const started = Date.now()
  const wait = setInterval(() => {
    if (installPrompt || Date.now() - started > 4000) { clearInterval(wait); draw() }
  },250)
}

// Mensaje bajo la vista previa de carga cuando el servidor tarda (por ejemplo, al despertar).
function bootNote(text) {
  const boot = app.querySelector('.boot')
  if (!boot) return
  let note = boot.querySelector('.boot-note')
  if (!note) {
    note = document.createElement('p')
    note.className = 'boot-note'
    note.setAttribute('role','status')
    boot.prepend(note)
  }
  note.textContent = text
}
async function loadSession() {
  for (let attempt = 0; ; attempt++) {
    try { return await fetchWithTimeout('/api/session',{ cache:'no-store' },45000) }
    catch (error) {
      if (attempt >= 3) throw error
      bootNote('Reintentando la conexión…')
      await new Promise(resolve => setTimeout(resolve,1500 * (attempt + 1)))
    }
  }
}

async function startWorkspace() {
  setTimeout(offerDesktopInstall,300)
  const slowNote = setTimeout(() => bootNote('Conectando con el servidor… la primera vez del día puede tardar unos segundos.'),3500)
  // Si el servidor tarda, se abre al instante la última copia guardada en este equipo.
  let cachedShown = false, sessionKnown = false
  const linkLogin = new URLSearchParams(location.hash.slice(1)).get('acceso') || new URLSearchParams(location.search).has('cliente')
  const early = linkLogin ? 0 : setTimeout(async () => {
    const [session,cached] = await Promise.all([readOffline(offlineSession),readOffline(offlineWorkspace)])
    if (sessionKnown || state || session?.role !== 'team' || !Array.isArray(cached?.tasks)) return
    workspaceSession = session
    state = cached
    cachedShown = true
    render()
  },700)
  let response
  try { response = await loadSession() }
  catch (error) {
    clearTimeout(slowNote)
    if (!cachedShown) throw error
    notify('Sin conexión con el servidor: estás viendo la última copia guardada en este equipo.','warning')
    return
  }
  sessionKnown = true
  clearTimeout(slowNote)
  clearTimeout(early)
  // Allow the existing local preview to render while its server is being restarted.
  workspaceSession = response.status === 404 ? { mode:'preview',role:'team' } : await response.json()
  if (workspaceSession.role === 'team' && workspaceSession.user) {
    const { mode,role,user,admin } = workspaceSession
    storeOffline(offlineSession,JSON.stringify({ mode,role,user,admin }))
  } else if (workspaceSession.mode !== 'preview') {
    forgetOffline()
    if (cachedShown) { state = null; cachedShown = false }
  }
  document.querySelector('[data-assistant-dot]').innerHTML = assistantDotLink()
  const prefilledCode = new URLSearchParams(location.hash.slice(1)).get('acceso') || ''
  const clientLink = prefilledCode || new URLSearchParams(location.search).has('cliente')
  if (workspaceSession.role === 'client' && !prefilledCode) {
    await renderClientSchedule()
    checkVersion(response)
    return
  }
  if (clientLink) {
    renderClientLogin(prefilledCode)
    return
  }
  if (workspaceSession.role !== 'team') {
    renderLogin()
    return
  }
  fetch('/api/assistant').then(response => response.json()).then(data => {
    assistantProvider = data.provider || 'openai'
    assistantAvailable = data.enabled === true
    assistantConnectionState = data.connection
  }).catch(() => { assistantAvailable = false }).finally(() => {
    renderAssistantShell()
    if (!assistantHistory.length) renderAssistantConversation()
  })
  try { await refresh() }
  catch (error) {
    if (!cachedShown) throw error
    notify('Sin conexión con el servidor: estás viendo la última copia guardada en este equipo. Se actualizará sola.','warning')
  }
  openHashFocus()
  startLiveSync()
  loadClientActivity()
  loadInbox()
  linkTeamProfile().catch(() => {})
  if (workspaceSession.user?.email && nativeApp && pushSupported()) {
    // App de Android: renueva el registro del teléfono o invita a activar los avisos.
    const current = nativePushState()
    if (current === 'granted') registerNativePush().catch(() => {})
    else if (current === 'default') setTimeout(() => notify('Activa las notificaciones para recibir los avisos del equipo en este teléfono.','info',{ action:{ label:'Activar',run:() => registerNativePush().then(result => { if (result.state === 'granted') notify('Notificaciones activadas en este teléfono.') }).catch(() => {}) } }),2500)
  } else if (workspaceSession.user?.email && androidBrowser()) {
    dropBrowserPush()
  } else if (workspaceSession.user?.email && appleDevice() && !installedApp() && !window.IDEARIO_PREVIEW) {
    if (!localStorage.getItem('ideario-ios-install-hint')) {
      localStorage.setItem('ideario-ios-install-hint','1')
      setTimeout(() => notify('Para recibir avisos, añade Ideario a la pantalla de inicio desde Safari.','info',{ action:{ label:'Ver pasos',run:installApp } }),2500)
    }
  } else if (workspaceSession.user?.email && pushSupported()) {
    if (Notification.permission === 'granted') prepareWebPush().then(connectWebPush).catch(() => {})
    else if (Notification.permission === 'default' && !localStorage.getItem('ideario-push-hint')) {
      localStorage.setItem('ideario-push-hint','1')
      setTimeout(() => notify('Activa las notificaciones en Editar perfil para recibir avisos en este dispositivo.','info',{ action:{ label:'Activar',run:editProfile } }),2500)
    }
  }
  setInterval(() => {
    if (!document.hidden) refreshCelebration()
    if (!document.hidden && (!liveSync || !inboxReady)) loadInbox(true)
    if (!document.hidden && !modal.open && !dragging && !inlineEdit && !outlineBusy()) {
      // Con la sincronización en vivo activa, la consulta completa solo se hace si hay cambios o cada 30 s.
      const due = !liveSync || liveRevision > (state?.revision ?? -1) || Date.now() - lastRefresh > 30000
      ;(due ? refresh() : Promise.resolve()).catch(() => {}).finally(() => renderAssistantShell(true))
    }
  },6000)
}

async function showDownload(target) {
  const android = target === 'android'
  app.innerHTML = `<main class="access-shell"><section class="access-signin">
    ${idearioLogo}<h1>${android ? 'Ideario App para Android' : 'Ideario App para servidor propio'}</h1>
    <p>${android ? 'Abre el espacio de trabajo en Chrome. Compatible con Android 6 o posterior.' : 'Incluye la app y las instrucciones de instalación.'}</p>
    <p class="access-message" role="status">Preparando descarga…</p>
  </section></main>`
  const message = app.querySelector('.access-message')
  try {
    if (!android) {
      const path = '/descargas/Ideario-App-Servidor.zip'
      const direct = await fetch(path,{ method:'HEAD' })
      if (direct.ok && direct.headers.get('Content-Type')?.startsWith('application/zip')) {
        const download = document.createElement('a')
        download.className = 'btn primary'
        download.href = path
        download.textContent = 'Descargar paquete'
        message.replaceWith(download)
        return
      }
    }
    const response = await fetch('/manifest.webmanifest')
    if (!response.ok) throw Error()
    const manifest = await response.json()
    const packageData = android ? manifest.ideario_android_apk : manifest.ideario_server_zip
    if (!packageData) throw Error()
    const bytes = Uint8Array.from(atob(packageData),byte => byte.charCodeAt(0))
    const download = document.createElement('a')
    const url = URL.createObjectURL(new Blob([bytes],{ type:android ? 'application/vnd.android.package-archive' : 'application/zip' }))
    download.className = 'btn primary'
    download.href = url
    download.download = android ? 'Ideario-App.apk' : 'Ideario-App-Servidor.zip'
    download.textContent = android ? 'Descargar APK' : 'Descargar paquete'
    message.replaceWith(download)
    window.addEventListener('pagehide',() => URL.revokeObjectURL(url),{ once:true })
  } catch {
    message.textContent = 'No se pudo preparar la descarga. Recarga la página para intentarlo de nuevo.'
  }
}

const downloadTarget = new URLSearchParams(location.search).get('descargar')
if (['android','servidor'].includes(downloadTarget)) showDownload(downloadTarget)
else startWorkspace().catch(() => {
  app.innerHTML = '<main class="access-shell"><section class="access-signin"><h1>No se pudo conectar</h1><p>Revisa tu conexión a internet. Si el problema sigue, espera un minuto: el servidor puede estar despertando.</p><a class="btn primary" href="/">Volver a intentar</a></section></main>'
})
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
  navigator.serviceWorker.addEventListener('message',event => {
    if (event.data === 'ideario-update') offerUpdate()
  })
}

// Selector de color propio en celular: reemplaza la ventana gris del sistema por una con el estilo de la app.
const pickerSwatches = ['#EF4444','#F97316','#F59E0B','#EAB308','#84CC16','#22C55E','#10B981','#14B8A6','#06B6D4','#0EA5E9','#3B82F6','#6366F1','#8B5CF6','#A855F7','#D946EF','#EC4899','#F43F5E','#78716C','#111111','#FFFFFF']
const hexToHsv = hex => {
  const n = parseInt(hex.slice(1),16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r,g,b), d = max - Math.min(r,g,b)
  let h = 0
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h:Math.round((h * 60 + 360) % 360), s:Math.round(max ? d / max * 100 : 0), v:Math.round(max * 100) }
}
const hsvToHex = ({ h,s,v }) => {
  s /= 100; v /= 100
  const f = k => { const x = (k + h / 60) % 6; return v - v * s * Math.max(0,Math.min(x,4 - x,1)) }
  return '#' + [f(5),f(3),f(1)].map(x => Math.round(x * 255).toString(16).padStart(2,'0')).join('').toUpperCase()
}
function openColorPicker(input) {
  const start = /^#[0-9a-f]{6}$/i.test(input.value) ? input.value.toUpperCase() : '#8B5CF6'
  let hsv = hexToHsv(start)
  let exact = start
  const sheet = document.createElement('dialog')
  sheet.className = 'color-sheet'
  sheet.innerHTML = `<form method="dialog">
    <header><h2>Elegir color</h2><span class="color-sheet-preview"></span></header>
    <div class="color-sheet-swatches">${pickerSwatches.map(color => `<button type="button" data-swatch="${color}" style="--sw:${color}" aria-label="${color}"></button>`).join('')}</div>
    <label class="color-sheet-range"><span>Tono</span><input type="range" min="0" max="359" data-hsv="h"></label>
    <label class="color-sheet-range"><span>Intensidad</span><input type="range" min="0" max="100" data-hsv="s"></label>
    <label class="color-sheet-range"><span>Brillo</span><input type="range" min="0" max="100" data-hsv="v"></label>
    <label class="color-sheet-hex"><span>Código</span><input type="text" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters" autocorrect="off" enterkeyhint="done"></label>
    <footer><button type="button" class="btn" data-color-cancel>Cancelar</button><button type="button" class="btn primary" data-color-ok>Usar color</button></footer>
  </form>`
  const hexField = sheet.querySelector('.color-sheet-hex input')
  const paint = (fromHex) => {
    const hex = exact || hsvToHex(hsv)
    sheet.style.setProperty('--pick',hex)
    sheet.style.setProperty('--pick-h',hsv.h)
    sheet.style.setProperty('--pick-full',hsvToHex({ h:hsv.h,s:100,v:100 }))
    sheet.style.setProperty('--pick-gray',hsvToHex({ h:hsv.h,s:0,v:hsv.v }))
    sheet.style.setProperty('--pick-sat',hsvToHex({ h:hsv.h,s:hsv.s,v:100 }))
    sheet.querySelectorAll('[data-hsv]').forEach(range => { range.value = hsv[range.dataset.hsv] })
    if (!fromHex) hexField.value = hex
    sheet.querySelectorAll('[data-swatch]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.swatch === hex)))
  }
  sheet.addEventListener('input',event => {
    const key = event.target.dataset.hsv
    if (key) { hsv = { ...hsv,[key]:Number(event.target.value) }; exact = ''; paint() }
    else if (event.target === hexField) {
      const value = hexField.value.trim().replace(/^#?/,'#')
      if (/^#[0-9a-f]{6}$/i.test(value)) { exact = value.toUpperCase(); hsv = hexToHsv(exact); paint(true) }
    }
  })
  const close = () => { sheet.close(); sheet.remove() }
  sheet.addEventListener('click',event => {
    const swatch = event.target.closest('[data-swatch]')
    if (swatch) { exact = swatch.dataset.swatch; hsv = hexToHsv(exact); paint(); return }
    if (event.target.closest('[data-color-cancel]') || event.target === sheet) return close()
    if (event.target.closest('[data-color-ok]')) {
      input.value = (exact || hsvToHex(hsv)).toLowerCase()
      input.dispatchEvent(new Event('input',{ bubbles:true }))
      input.dispatchEvent(new Event('change',{ bubbles:true }))
      close()
    }
  })
  sheet.addEventListener('cancel',event => { event.preventDefault(); close() })
  document.body.append(sheet)
  paint()
  sheet.showModal()
}
document.addEventListener('click',event => {
  const input = event.target.closest?.('input[type="color"]') || event.target.closest?.('label')?.querySelector(':scope > input[type="color"]')
  if (!input || !touchScreen.matches || input.disabled) return
  event.preventDefault()
  openColorPicker(input)
},true)

// Botón Atrás (Android y navegador): primero cierra la ventana, el menú o la lista que esté abierta,
// en lugar de cambiar de pantalla y dejarla abierta encima.
;(() => {
  // En WebKit los gestos de navegación y el teclado gestionan sus propias ventanas.
  if (isAppleBrowser()) return
  let pushed = false, ignore = 0, queued = false
  const openPopover = () => {
    // Los avisos (toaster) y una celda que ya se está guardando no cuentan como ventana abierta.
    try { return [...document.querySelectorAll('[popover]')].reverse().find(element => element.matches(':popover-open') && element.id !== 'toast' && !(inlineEdit?.busy && inlineEdit.form === element)) } catch { return null }
  }
  const openDialog = () => [...document.querySelectorAll('dialog[open]')].pop()
  const anyOpen = () => Boolean(openPopover() || openDialog() || mobileMenu)
  function closeTop() {
    const popover = openPopover()
    // Celda en edición: si hay texto sin guardar, Atrás lo guarda y cierra la ventana; no se pierde nada.
    if (popover && inlineEdit?.form === popover) {
      if (hasInlineDraft()) popover.requestSubmit()
      else closeInlineEdit(false)
      return
    }
    if (popover) { popover.hidePopover(); return }
    const dialog = openDialog()
    if (dialog) {
      const cancel = new Event('cancel',{ cancelable:true })
      dialog.dispatchEvent(cancel)
      if (!cancel.defaultPrevented && dialog.open) dialog.close()
      return
    }
    if (mobileMenu) actions.menu()
  }
  function sync() {
    queued = false
    const open = anyOpen()
    if (open && !pushed) {
      if (!history.state?.idearioOverlay) history.pushState({ ...(history.state || {}),idearioOverlay:true },'')
      pushed = true
    } else if (!open && pushed) {
      pushed = false
      const href = location.href
      setTimeout(() => {
        if (!anyOpen() && history.state?.idearioOverlay && location.href === href) { ignore++; history.back() }
      },0)
    }
  }
  const schedule = () => { if (!queued) { queued = true; queueMicrotask(sync) } }
  addEventListener('popstate',() => {
    if (ignore) { ignore--; return }
    if (pushed) {
      pushed = false
      closeTop()
      schedule()
    } else if (history.state?.idearioOverlay && !anyOpen()) { ignore++; history.back() }
  })
  document.addEventListener('toggle',schedule,true)
  document.addEventListener('close',schedule,true)
  new MutationObserver(schedule).observe(document.body,{ subtree:true,attributes:true,attributeFilter:['open','class'],childList:false })
  new MutationObserver(schedule).observe(app,{ childList:true })
})()
