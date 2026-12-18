// Controles compartidos por el espacio de trabajo y los enlaces de clientes.
const styles = document.createElement('link')
styles.rel = 'stylesheet'
styles.href = '/controls.css'
document.head.append(styles)

export const approvedClass = label => /^(?:aprobado|aprobada|aprobadas|aprobados|approved)$/i.test(label?.trim()) ? ' is-approved' : ''

// El select conserva el valor, la validación del formulario y los eventos de la aplicación.
function singleSelect(target) {
  return target instanceof HTMLSelectElement && !target.disabled && !target.multiple && target.size <= 1 && target.options.length
}

function openOptions(select) {
  if (!select.isConnected) return
  const menu = document.createElement('div')
  menu.className = 'choice-menu'
  menu.popover = 'auto'
  menu.setAttribute('role','listbox')
  menu.setAttribute('aria-label',select.getAttribute('aria-label') || 'Opciones')
  const controls = []
  for (const option of select.options) {
    if (option.hidden || (!option.value && select.required)) continue
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('role','option')
    button.setAttribute('aria-selected',String(option.selected))
    button.disabled = option.matches(':disabled')
    button.textContent = option.text
    button.tabIndex = -1
    button.onclick = () => {
      menu.hidePopover()
      select.focus({ preventScroll:true })
      if (select.selectedIndex === option.index) return
      select.selectedIndex = option.index
      select.dispatchEvent(new Event('input',{ bubbles:true }))
      select.dispatchEvent(new Event('change',{ bubbles:true }))
    }
    menu.append(button)
    if (!button.disabled) controls.push(button)
  }
  if (!controls.length) return
  const controller = new AbortController()
  const position = () => {
    if (!select.isConnected || !select.getClientRects().length) return menu.hidePopover()
    const box = select.getBoundingClientRect()
    const viewport = window.visualViewport
    const top = (viewport?.offsetTop || 0) + 8
    const end = top + (viewport?.height || innerHeight) - 16
    const below = end - box.bottom - 5
    const above = box.top - top - 5
    const up = below < Math.min(menu.scrollHeight,300) && above > below
    menu.style.width = Math.min(innerWidth-16,Math.max(box.width,222)) + 'px'
    menu.style.maxHeight = Math.min(340,Math.max(96,up ? above : below),end-top) + 'px'
    menu.style.left = Math.max(8,Math.min(box.left,innerWidth-menu.offsetWidth-8)) + 'px'
    menu.style.top = Math.max(top,Math.min(end-menu.offsetHeight,up ? box.top-menu.offsetHeight-5 : box.bottom+5)) + 'px'
  }
  let typed = '',last = 0
  menu.onkeydown = event => {
    if (event.key === 'Tab') return menu.hidePopover()
    if (event.key === 'Escape') {
      event.preventDefault()
      menu.hidePopover()
      select.focus({ preventScroll:true })
      return
    }
    const i = controls.indexOf(event.target)
    const count = controls.length
    const index = { ArrowDown:(i+1)%count,ArrowUp:(i+count-1)%count,Home:0,End:count-1 }[event.key]
    let next = controls[index]
    if (event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey) {
      typed = (Date.now()-last > 650 ? '' : typed) + event.key.toLowerCase()
      last = Date.now()
      next = controls.find(button => button.textContent.toLowerCase().startsWith(typed))
    }
    if (next) {
      event.preventDefault()
      next.focus({ preventScroll:true })
      next.scrollIntoView({ block:'nearest' })
    }
  }
  const host = select.closest('[popover],dialog') || document.body
  host.append(menu)
  menu.onbeforetoggle = event => {
    if (event.newState !== 'closed') return
    controller.abort()
    select.removeAttribute('aria-expanded')
    queueMicrotask(() => menu.remove())
  }
  menu.showPopover()
  select.setAttribute('aria-expanded','true')
  position()
  const selected = controls.find(b => b.getAttribute('aria-selected') === 'true') || controls[0]
  selected.focus({ preventScroll:true })
  menu.scrollTop = selected.offsetTop - menu.clientHeight/2 + selected.offsetHeight/2
  const opts = { signal:controller.signal }
  window.addEventListener('resize',position,opts)
  window.visualViewport?.addEventListener('resize',position,opts)
  document.addEventListener('scroll',event => {
    if (!menu.contains(event.target)) position()
  },{ ...opts,capture:true,passive:true })
  host.closest('dialog')?.addEventListener('close',() => menu.hidePopover(),opts)
}

if (typeof HTMLElement.prototype.showPopover === 'function') {
  document.addEventListener('mousedown',event => {
    if (event.button === 0 && singleSelect(event.target)) event.preventDefault()
  },true)
  document.addEventListener('click',event => {
    if (!singleSelect(event.target)) return
    event.preventDefault()
    openOptions(event.target)
  },true)
  document.addEventListener('keydown',event => {
    if (!singleSelect(event.target) || !['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)) return
    event.preventDefault()
    openOptions(event.target)
  },true)
}
