// Catálogo de paletas y roles de color compartidos por el equipo y los clientes.
const paletteSlots = ['gold','sky','green','red','cyan','pink','purple','orchid','cream','neutral-100']
const shadeNames = ['Muy claro','Claro suave','Claro','Medio claro','Medio','Medio oscuro','Oscuro','Oscuro profundo','Muy oscuro']
const rgb = hex => [1,3,5].map(start => parseInt(hex.slice(start,start+2),16))
// Tonos neón: los mismos colores de la paleta, llevados a su versión fluorescente (más saturada y luminosa).
const neonBrand = { '#FFC800':'#FFE81A','#86D2DB':'#4FE3FF','#3FF18B':'#2BFF7A','#FF240E':'#FF2D3D','#00E8FC':'#00F6FF',
  '#FF3E96':'#FF2FB4','#752A9E':'#B23BFF','#D890D3':'#F35CFF','#FFEDE6':'#FFF4EE' }
function neonColor(color) {
  const hex = '#' + color.map(value => value.toString(16).padStart(2,'0')).join('').toUpperCase()
  if (neonBrand[hex]) return rgb(neonBrand[hex])
  const [r,g,b] = color.map(value => value / 255)
  const max = Math.max(r,g,b), min = Math.min(r,g,b), light = (max + min) / 2, delta = max - min
  if (delta < .12 || light > .9 || light < .08) return color
  const sat = delta / (1 - Math.abs(2 * light - 1))
  let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  hue = (hue * 60 + 360) % 360
  const s2 = Math.min(1,Math.max(sat,.96)), l2 = Math.min(.62,Math.max(light,.52))
  const c = (1 - Math.abs(2 * l2 - 1)) * s2, x = c * (1 - Math.abs((hue / 60) % 2 - 1)), m = l2 - c / 2
  const [r2,g2,b2] = hue < 60 ? [c,x,0] : hue < 120 ? [x,c,0] : hue < 180 ? [0,c,x] : hue < 240 ? [0,x,c] : hue < 300 ? [x,0,c] : [c,0,x]
  return [r2,g2,b2].map(value => Math.round((value + m) * 255))
}
const mixColor = (color,target,amount) => color.map(value => Math.round(value + (target - value) * amount))
const tintHex = (hex,amount) => '#' + mixColor(rgb(hex),255,amount)
  .map(value => value.toString(16).padStart(2,'0')).join('').toUpperCase()
const shadeSteps = [.95,.84,.70,.56,.42,.29,.17,.08,0]
const scalePalettes = {
  poppy: ['Amapola','#FF3D00'],
  cerise: ['Cereza','#F51D7E'],
  violet: ['Violeta','#A200F2'],
  imperial: ['Púrpura','#651DFF'],
  crayola: ['Azul Crayola','#2979FF'],
  azure: ['Azul celeste','#009DFF'],
  gunmetal: ['Gris acero','#38454C'],
  aqua: ['Turquesa','#00BCD4'],
  amazonite: ['Amazonita','#00BFA5'],
  harlequin: ['Arlequín','#64DD17'],
  chrome: ['Amarillo cromo','#FFAB00'],
  blaze: ['Naranja intenso','#FF6F00'],
  chestnut: ['Castaño','#915039']
}
const mixPalettes = {
  garnet: ['Granate','#C94F4E','#713046','#582133','#430D27'],
  tropical: ['Tropical','#107A8A','#2CB977','#83E85A','#3B5441'],
  sorbet: ['Sorbete','#FFF691','#FF8B5C','#F6587B','#E31748'],
  peony: ['Peonía','#E97DC8','#F090D8','#F2A1E4','#F6E8E7'],
  clay: ['Arcilla','#E7B4B3','#3F3B3A','#575151','#FDB062'],
  emerald: ['Esmeralda','#DEE0EC','#E9C100','#0B8457','#11316C'],
  ochre: ['Ocre','#FEFEB8','#E6C173','#C86F5D','#A03231'],
  ink: ['Tinta y rojo','#F5ECED','#D72324','#3E3536','#000000'],
  coast: ['Costa','#000000','#226089','#4592AE','#E3C4A8'],
  glacier: ['Glaciar','#3D6DB9','#01D1FF','#00FFF1','#FAFBF6'],
  lagoon: ['Laguna','#1E6261','#2D767F','#B4F2F1','#ECFFFB'],
  iris: ['Iris','#A66CC1','#A7ACEC','#ACE7EF','#CEFFF0'],
  coral: ['Coral','#FF5959','#FAD05A','#49BEB6','#075F63'],
  ice: ['Hielo','#E8FFE8','#A7FFF3','#74F9FE','#00E1FF'],
  opal: ['Ópalo','#34B5C4','#5BD2E9','#C59BEF','#F6BFE8'],
  candy: ['Caramelo','#FBB1B0','#F0F696','#97F7D2','#F4B5FC']
}
const teamworkPalettes = {
  'teamwork-pink': ['Rosa Teamwork','#F6C7E4','#FF93D7','#FF1BA7','#FF5CBD','#83145C','60'],
  'teamwork-slate': ['Pizarra Teamwork','#757691','#454962','#1C1C35','#35364F','#0D1021','60'],
  'teamwork-purple': ['Morado','#D4C5F8','#A98CF3','#895CF5','#6135DB','#403170','80'],
  'teamwork-indigo': ['Índigo','#C3CBF8','#8C9DF0','#6D83E6','#435ACB','#2C3890','80'],
  'teamwork-blue': ['Azul','#A5DFF8','#62C0EF','#469BEC','#3788E4','#2956A3','80'],
  'teamwork-teal': ['Verde azulado','#B4EFEF','#82E7E9','#1CC7D5','#0091A5','#00586A','80'],
  'teamwork-green': ['Verde','#B5F6DE','#8CF0C0','#7BDEA5','#54C38F','#4B8974','80'],
  'teamwork-yellow': ['Amarillo','#FFEBB4','#FFD66C','#FFC638','#FFB41D','#D19252','80'],
  'teamwork-orange': ['Naranja','#FFCDB5','#FF9E77','#FF7643','#F65322','#A82218','80'],
  'teamwork-red': ['Rojo','#F8A5BE','#FF819F','#F12A60','#C8093F','#900519','80'],
  'teamwork-brown': ['Marrón','#E4B589','#CF7C40','#C46318','#B34B00','#6D3612','80']
}
const teamworkNeutral = {
  label:'Neutros',
  group:'teamwork',
  colors:['#F7F8FA','#F4F5F8','#EDF0F4','#E7EAF0','#DFE4ED','#D6DEE7','#CAD4DF','#C3C8D9','#AFB5C8','#A4AAC0'],
  names:Array.from({ length:10 },(_,index) => `Tono ${(index + 1) * 10}`),
  baseIndex:6,
  timelineIndexes:[0,2,4,6,9]
}
const referenceSpectrum = {
  group:'mixes',
  colors:['#FEC35B','#5A8FEC','#68D552','#FD6F57','#59CFF2','#F95CA6','#9258F1','#DE5BED','#4BDAB8'],
  names:['Amarillo','Azul','Verde','Coral','Celeste','Rosa','Morado','Fucsia','Turquesa'],
  order:[0,3,5,7,6,1,4,8,2],
  timelineIndexes:[6,1,5,2,3]
}
// Las colecciones coordinan el color principal, las superficies y las gráficas.
const collections = {
  nexo:{ name:'Ideario',tint:'#787882',neon:true },
  graphiteLime:{ name:'Lima',tint:'#899575' },
  marine:{ name:'Océano',tint:'#468DE5' },
  bloom:{ name:'Orquídea',tint:'#AA76E6' },
  dune:{ name:'Terracota',tint:'#D68251' },
  forestMint:{ name:'Bosque',tint:'#379F81' }
}
const accentNames = ['Principal','Azul','Verde','Coral','Turquesa','Rosa','Violeta','Naranja','Crema']
const appearancePalettes = {
  ...Object.fromEntries(Object.entries({
    marine:['#68BBFF','#7DD8FC','#54D3A0','#FF7766','#40D9D6','#FD8BB7','#998BFF','#FFBB65','#F4EDCD'],
    bloom:['#C7A0FF','#7EBAFA','#6BD89C','#FF8970','#67DAED','#FF80B3','#916AF5','#FFA76F','#FFDBCE'],
    dune:['#FF9064','#81BFF1','#92CB93','#EB5F52','#74CCCC','#FF8F9E','#AA8EF2','#FFC267','#FFE8C5'],
    forestMint:['#5DE1AA','#72B0FF','#96D565','#FF715E','#62E5DA','#FF8CBB','#B18DEA','#F4AC55','#F1E5AB']
  }).map(([key,colors]) => [key,{ label:collections[key].name,group:'brand',colors,names:accentNames }])),

  graphiteLime:{
    label:'Lima',group:'brand',baseIndex:0,
    colors:['#BEFA23','#7FC6FF','#42DCA0','#FF7967','#49E2DA','#FD80B4','#BCA0FF','#FFB052','#F8ECAE'],
    names:['Lima','Azul','Menta','Coral','Turquesa','Rosa','Lavanda','Naranja','Crema']
  },
  nexo: {
    label:'Ideario',
    group:'brand',
    colors:['#FFC800','#86D2DB','#3FF18B','#FF240E','#00E8FC','#FF3E96','#752A9E','#D890D3','#FFEDE6'],
    names:['Amarillo','Azul cielo','Verde','Rojo','Cian','Rosa','Morado','Orquídea','Crema'],
    order:[0,6,1,7,3,2,4,5,8]
  },
  ...Object.fromEntries(Object.entries(scalePalettes).map(([key,[label,base]]) => [
    key,{ label,group:'scales',colors:shadeSteps.map(step => tintHex(base,step)),names:shadeNames }
  ])),
  ...Object.fromEntries(Object.entries(mixPalettes).map(([key,[label,...colors]]) => [
    key,{ label,group:'mixes',colors,names:colors.map((_,index) => 'Color ' + (index + 1)) }
  ])),
  ...Object.fromEntries(Object.entries(teamworkPalettes).map(([key,[label,tint20,tint40,base,middle,deep,level]]) => [
    key,{
      label,group:'teamwork',colors:[tint20,tint40,base,middle,deep],
      names:['Tono 20','Tono 40','Base','Tono ' + level,'Tono 100'],
      order:level === '60' ? [0,1,3,2,4] : undefined,baseIndex:2
    }
  ])),
  'teamwork-neutral':teamworkNeutral,
  spectrum:{ ...referenceSpectrum,label:'Espectro' },
  'spectrum-pastel':{ ...referenceSpectrum,label:'Espectro pastel',colors:referenceSpectrum.colors.map(color => tintHex(color,.52)) }
}
const paletteGroups = { brand:'Ideario', scales:'Escalas de color', mixes:'Combinaciones', teamwork:'Teamwork' }
const previousPalettes = {
  electric:'nexo',
  ocean:'glacier', forest:'tropical', sunset:'sorbet', plum:'garnet', raspberry:'cerise', papaya:'poppy',
  tangerine:'blaze', amber:'chrome', lime:'harlequin', leaf:'tropical', mint:'amazonite', turquoise:'aqua',
  petrol:'lagoon', lavender:'iris', cherry:'cerise', mineral:'gunmetal', coffee:'chestnut'
}
const paletteColor = (palette,index) => palette.colors[index % palette.colors.length]
const paletteOrder = palette => palette.order ?? palette.colors.map((_,index) => index)
const normalizedAccent = () => {
  const index = paletteSlots.indexOf(appearance.accent)
  return index < 0 ? appearance.accent : paletteSlots[index % appearancePalettes[appearance.palette].colors.length]
}
const finishes = { graphite:'Grafito', ink:'Tinta', aurora:'Aurora' }
const appearanceModes = { light:'Claro', dark:'Oscuro', system:'Sistema' }
const robotStyles = {
  classic:{ label:'Ario', color:'#b88ae8',left:'wink',right:'bright',
    tone:'Cercano y alegre',greeting:'¡Qué bueno verte!',intro:'¿En qué te ayudo hoy?',gesture:'greet' },
  gamer:{ label:'Gamer', color:'#c6f700',left:'pixel',
    tone:'Juguetón y competitivo',greeting:'¡A jugar!',intro:'¿Cuál es la misión de hoy?',gesture:'spin' },
  vision:{ label:'Visor', color:'#bb83f5',left:'open',
    tone:'Curioso y preciso',greeting:'¡Todo a la vista!',intro:'¿Qué detalle quieres revisar?',gesture:'scan' },
  sport:{ label:'Deportista', color:'#ff2929',left:'fast',
    tone:'Enérgico y motivador',greeting:'¡Vamos con todo!',intro:'¿Qué meta nos ponemos hoy?',gesture:'hop' },
  eco:{ label:'Eco', color:'#a5f300',left:'joy',
    tone:'Tranquilo y paciente',greeting:'Vamos con calma.',intro:'¿Por dónde te gustaría empezar?',gesture:'love' },
  genius:{ label:'Genio', color:'#ffc20d',left:'calm',
    tone:'Analítico y didáctico',greeting:'¡Tengo una idea!',intro:'¿Qué quieres entender mejor?',gesture:'look' },
  explorer:{ label:'Explorador', color:'#a265db',left:'focus',
    tone:'Aventurero y curioso',greeting:'¡En marcha!',intro:'¿Qué vamos a descubrir hoy?',gesture:'peek' },
  diver:{ label:'Buzo', color:'#00e1e8',left:'joy',right:'aqua',
    tone:'Sereno y reflexivo',greeting:'¡Al agua!',intro:'¿En qué tema profundizamos?',gesture:'stretch' },
  artist:{ label:'Artista', color:'#bc41f7',left:'happy',
    tone:'Creativo y expresivo',greeting:'¡A crear!',intro:'¿A qué idea le damos forma?',gesture:'dance' },
  digital:{ label:'Digital', color:'#00bfff',left:'joy',right:'arrow',
    tone:'Ágil y directo',greeting:'¡En línea!',intro:'¿Qué necesitas resolver?',gesture:'scan' },
  pilot:{ label:'Piloto', color:'#ffb12a',left:'joy',right:'aqua',
    tone:'Decidido y organizado',greeting:'¡Despegamos!',intro:'¿Qué rumbo tomamos hoy?',gesture:'hop' },
  music:{ label:'DJ', color:'#ae51ea',left:'joy',right:'open',
    tone:'Rítmico y divertido',greeting:'¡Que suene!',intro:'¿Qué le da ritmo a tu día?',gesture:'dance' },
  chef:{ label:'Chef', color:'#ff2828',left:'joy',right:'aqua',
    tone:'Práctico e ingenioso',greeting:'¡Manos a la masa!',intro:'¿Qué vamos a preparar hoy?',gesture:'wink' }
}
const appearance = { festive:true, corners:'original', covers:'original', brandStyles:{}, robot:'classic', finish:'graphite', mode:'light', palette:'nexo', accent:'section', customColor:'#7C5CFC', neon:false, unified:true, backdrop:'bento' }
const hexColor = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
const sectionColors = { home:'gold', brands:'purple', calendar:'cyan', timeline:'green', projects:'pink', people:'sky', page:'orchid' }
const appearanceSection = view => (view.split('/')[0] === 'tasks' ? 'brands' : view.split('/')[0]) || 'home'
const systemTheme = matchMedia('(prefers-color-scheme: dark)')
try {
  const saved = JSON.parse(localStorage.getItem('nexo-appearance'))
  if (typeof saved?.robot === 'string' && Object.hasOwn(robotStyles,saved.robot)) appearance.robot = saved.robot
  if (Object.hasOwn(finishes,saved?.finish)) appearance.finish = saved.finish
  if (Object.hasOwn(appearanceModes,saved?.mode)) appearance.mode = saved.mode
  const palette = Object.hasOwn(previousPalettes,saved?.palette) ? previousPalettes[saved.palette] : saved?.palette
  if (Object.hasOwn(appearancePalettes,palette)) appearance.palette = palette
  if (paletteSlots.includes(saved?.accent) || saved?.accent === 'custom') appearance.accent = saved.accent
  if (hexColor(saved?.customColor)) appearance.customColor = saved.customColor
  if (['soft','fine'].includes(saved?.corners)) appearance.corners = saved.corners
  if (['soft','solid'].includes(saved?.covers)) appearance.covers = saved.covers
  if (saved?.brandStyles && typeof saved.brandStyles === 'object' && !Array.isArray(saved.brandStyles)) {
    appearance.brandStyles = Object.fromEntries(Object.entries(saved.brandStyles)
      .filter(([,value]) => value === 'theme' || hexColor(value)))
  }
  if (saved?.festive === false) appearance.festive = false
  if (saved?.unified === false) appearance.unified = false
  if (typeof saved?.neon === 'boolean') appearance.neon = saved.neon
  // Bento es el único fondo: los demás fondos y los temas se quitaron de Apariencia.
  appearance.backdrop = 'bento'
  appearance.accent = normalizedAccent()
} catch {
  // Appearance remains usable when storage is unavailable.
}

function luminance(values) {
  return values.map(value => value / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((total,value,i) => total + value * [.2126,.7152,.0722][i],0)
}

function contrast(a,b) {
  const l1 = luminance(a)
  const l2 = luminance(b)
  return (Math.max(l1,l2) + .05) / (Math.min(l1,l2) + .05)
}

const onColor = color => contrast(color,[0,0,0]) >= contrast(color,[255,255,255]) ? '#000000' : '#ffffff'

// En escalas monocromáticas, dos posiciones distintas pueden verse iguales.
// Conserva el tono principal y busca un extremo legible de la misma gama.
function tonalEdge(base,ink,tones) {
  let edge = base
  for (const tone of tones) {
    if (contrast(tone,ink) >= 4.6 && contrast(base,tone) > contrast(base,edge)) edge = tone
  }
  if (contrast(base,edge) >= 1.9) return edge
  // Amplía la gama solo cuando sus extremos legibles son demasiado cercanos.
  for (const target of [ink[0],255 - ink[0]]) {
    for (let step = 1; step <= 20; step++) {
      const tone = mixColor(base,target,step / 20)
      if (contrast(tone,ink) < 4.55) break
      if (contrast(base,tone) > contrast(base,edge)) edge = tone
      if (contrast(base,edge) >= 2.15) return edge
    }
  }
  return edge
}

// Distancia perceptual (OKLab) para que una categoría no se confunda con el acento activo.
function colorDistance(a,b) {
  const lab = values => {
    const [r,g,b] = values.map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b)
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b)
    const n = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
    return [.2104542553 * l + .793617785 * m - .0040720468 * n,
      1.9779984951 * l - 2.428592205 * m + .4505937099 * n,
      .0259040371 * l + .7827717662 * m - .808675766 * n]
  }
  const other = lab(b)
  return Math.hypot(...lab(a).map((value,i) => value - other[i]))
}

// Festivo y fecha especial: el primer tono de cada lista que se distingue del acento y entre sí.
const calendarTones = { holiday:['#F59E0B','#EA580C','#DB2777'], observance:['#8B5CF6','#2563EB','#C026D3'] }

function readableAccent(accent,dark) {
  const background = dark ? [63,64,69] : [218,219,223]
  const target = dark ? 255 : 0
  let legible = accent
  for (let step = 1; contrast(legible,background) < 5 && step <= 20; step++) {
    legible = mixColor(accent,target,step / 20)
  }
  return `rgb(${legible.join(' ')})`
}

const timelinePaletteSlots = {
  todo:'purple', doing:'cyan', review:'pink', done:'green', late:'red'
}
const timelinePaletteIndexes = {
  scales:[3,5,6,7,8],
  mixes:[null,0,1,2,3],
  teamwork:[0,1,2,3,4]
}

let lastPalette, lastAppearance, artworkAccent = '', activeBrandKey = ''
export function brandAccentChoice(key) {
  return key && Object.hasOwn(appearance.brandStyles,key) ? appearance.brandStyles[key] : 'auto'
}
export function setBrandAccent(color,key = activeBrandKey) {
  artworkAccent = color
  activeBrandKey = key
}
function saveAppearance() {
  try { localStorage.setItem('nexo-appearance',JSON.stringify(appearance)) } catch {}
  applyAppearance()
}

function applyAppearance(view = location.hash.slice(1)) {
  const root = document.documentElement
  // El fondo blanco usa siempre los colores claros.
  const dark = appearance.backdrop !== 'white' && (appearance.mode === 'dark' || (appearance.mode === 'system' && systemTheme.matches))
  root.dataset.corners = appearance.corners
  root.dataset.covers = appearance.covers
  const choice = brandAccentChoice(activeBrandKey)
  const brandAccent = choice === 'theme' ? '' : choice === 'auto' ? artworkAccent : choice
  const palette = appearancePalettes[appearance.palette]
  // El acento automático se mantiene al navegar cuando el tema está unificado.
  const slot = appearance.unified ? sectionColors.home : sectionColors[appearanceSection(view)] || 'gold'
  const defaultIndex = !appearance.unified && palette.group === 'brand' ? paletteSlots.indexOf(slot)
    : palette.baseIndex ?? (palette.group === 'scales' ? palette.colors.length - 1 : paletteSlots.indexOf(slot))
  const accentIndex = appearance.accent === 'section' ? defaultIndex : paletteSlots.indexOf(appearance.accent)
  const key = [appearance.palette,appearance.accent,appearance.customColor,appearance.neon,
    brandAccent,appearance.finish,appearance.unified,appearance.backdrop,dark,accentIndex].join('/')
  if (key === lastAppearance) return
  const glow = color => appearance.neon ? neonColor(color) : color
  const accent = brandAccent ? rgb(brandAccent) : appearance.accent === 'custom' ? rgb(appearance.customColor) : glow(rgb(paletteColor(palette,accentIndex)))
  const tones = ['scales','teamwork'].includes(palette.group)
    ? palette.colors.map(hex => glow(rgb(hex))) : null
  // Los extremos y la interpolación en luz lineal mantienen el contraste del texto.
  const edge = (name,base,slot) => {
    const ink = rgb(onColor(base))
    const other = glow(rgb(paletteColor(palette,paletteSlots.indexOf(slot))))
    const blend = base.map((v,i) => Math.round(v * .2 + other[i] * .8))
    let end = tones ? tonalEdge(base,ink,tones) : blend
    for (let step = 1; contrast(end,ink) < 4.6 && step <= 20; step++) {
      end = mixColor(blend,255 - ink[0],step / 20)
    }
    root.style.setProperty('--aurora-' + name,`rgb(${end.join(' ')})`)
  }
  edge('accent',accent,'pink')
  // Usar el mismo contraste que la transición cromática de Inicio.
  for (const slot of ['sky','cyan','purple','gold']) edge('season-' + slot,accent,slot)
  if (appearance.finish === 'aurora') {
    for (const [name,slot] of [['purple','pink'],['green','sky'],['sky','purple']]) {
      edge(name,glow(rgb(paletteColor(palette,paletteSlots.indexOf(name)))),slot)
    }
  }
  root.toggleAttribute('data-brand-theme',Boolean(brandAccent))
  const tint = brandAccent || (appearance.accent === 'custom' ? appearance.customColor :
    collections[appearance.palette]?.tint || paletteColor(palette,accentIndex))
  root.style.setProperty('--theme-tint',tint)
  root.classList.toggle('unified',appearance.unified)
  root.classList.toggle('neon',appearance.neon)
  root.classList.toggle('bg-neon',appearance.backdrop === 'neon')
  root.classList.toggle('bg-white',appearance.backdrop === 'white')
  root.classList.toggle('bg-bento',appearance.backdrop === 'bento')
  root.dataset.finish = appearance.finish
  root.dataset.theme = dark ? 'dark' : 'light'
  root.dataset.palette = appearance.palette
  root.style.setProperty('--accent',`rgb(${accent.join(' ')})`)
  root.style.setProperty('--on-accent',onColor(accent))
  const ink = readableAccent(accent,dark)
  root.style.setProperty('--accent-ink',ink)
  // Los colores de origen permanecen intactos. Las series necesitan contraste sobre la tarjeta.
  const chartSurface = dark ? [42,42,42] : [232,232,232]
  const plotColor = color => {
    let visible = color
    for (let i = 1; contrast(visible,chartSurface) < 3 && i <= 20; i++) {
      visible = mixColor(color,dark ? 255 : 0,i / 20)
    }
    return `rgb(${visible.join(' ')})`
  }
  root.style.setProperty('--plot-primary',plotColor(accent))
  const taken = [accent]
  for (const [name,options] of Object.entries(calendarTones)) {
    const gap = tone => Math.min(...taken.map(other => colorDistance(tone,other)))
    const tones = options.map(rgb)
    const color = tones.find(tone => gap(tone) >= .14) || tones.reduce((best,tone) => gap(tone) > gap(best) ? tone : best)
    taken.push(color)
    root.style.setProperty('--' + name,`rgb(${color.join(' ')})`)
    root.style.setProperty('--on-' + name,onColor(color))
    root.style.setProperty('--' + name + '-ink',readableAccent(color,dark))
  }
  const paletteKey = `${appearance.palette}/${dark}/${appearance.neon}`
  if (lastPalette !== paletteKey) {
    for (const [i,name] of paletteSlots.entries()) {
      const color = glow(rgb(paletteColor(palette,i)))
      root.style.setProperty('--plot-' + name,plotColor(color))
      root.style.setProperty('--palette-' + name,`rgb(${color.join(' ')})`)
      root.style.setProperty('--palette-' + name + '-ink',readableAccent(color,dark))
      root.style.setProperty('--on-palette-' + name,onColor(color))
    }
    const timelineIndexes = palette.timelineIndexes ?? timelinePaletteIndexes[palette.group]
    for (const [index,[stage,name]] of Object.entries(timelinePaletteSlots).entries()) {
      const paletteIndex = timelineIndexes ? timelineIndexes[index] : paletteSlots.indexOf(name)
      const color = paletteIndex === null
        ? mixColor(rgb(palette.colors[0]),128,.72)
        : glow(rgb(palette.colors[paletteIndex]))
      root.style.setProperty('--summary-' + stage,plotColor(color))
      root.style.setProperty('--on-stage-' + stage,onColor(color))
      root.style.setProperty('--plot-' + stage,plotColor(color))
      root.style.setProperty('--timeline-' + stage,`rgb(${color.join(' ')})`)
      root.style.setProperty('--timeline-' + stage + '-ink',readableAccent(color,dark))
    }
    lastPalette = paletteKey
  }
  // La barra del navegador sigue al lienzo incluso con acento personalizado.
  const base = dark ? [11,11,11] : [244,244,242]
  const chrome = appearance.finish === 'graphite' ? base : appearance.unified
    ? accent.map((v,i) => Math.round(base[i] * .75 + v * .25))
    : rgb(tint).map((v,i) => Math.round(base[i] * .87 + v * .05 + accent[i] * .08))
  root.style.setProperty('--b-canvas',`rgb(${chrome.join(' ')})`)
  document.querySelector('meta[name="theme-color"]').content = '#' + chrome.map(value => value.toString(16).padStart(2,'0')).join('')
  lastAppearance = key
}

export { paletteSlots, rgb, neonColor, collections, appearancePalettes, paletteGroups, paletteColor, paletteOrder, finishes, appearanceModes, robotStyles, appearance, hexColor, systemTheme, onColor, saveAppearance, applyAppearance }
