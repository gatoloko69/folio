/* Los temas: qué colores lleva cada uno y cómo se convierten en variables CSS. Sin tocar la pantalla: lo usan la ventana (theme.js), Mi día y su página del móvil */
/* ---------- color ---------- */
export const H = /^#[0-9a-f]{6}$/i
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
export const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
export const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)) }
export const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
const readable = (bg, dark, light) => contrast(bg, dark) >= contrast(bg, light) ? dark : light
/* ---------- temas ---------- */
const SPOTS = [[8, 0], [96, 8], [78, 104], [18, 100]]
export const wall = (...c) => c.map((v, i) => ({ c: v, x: SPOTS[i][0], y: SPOTS[i][1] }))
const P = (name, accent, surface, base, walls, dark, extra = {}) => ({ name, accent, light: { surface, base, wall: wall(...walls) }, dark: dark || null, ...extra })
export const PRESETS = [
  P('Bosque', '#1b6a53', '#f8faf9', '#e6ecea', ['#bfe3d6', '#c6dcf2', '#f3e3bd', '#cfe6ea']),
  P('Océano', '#1463b8', '#f7fafd', '#e3ecf5', ['#b5d6f7', '#bdeceb', '#cfd3fa', '#c6e6f7']),
  P('Lavanda', '#6b46c1', '#fbf9fe', '#ece8f5', ['#d9cbf8', '#f6cfe6', '#c9d8fb', '#e6dafa']),
  P('Melocotón', '#c2415b', '#fffaf8', '#f7ebe6', ['#fcd2c2', '#fbd0dc', '#fce6b8', '#f5d9ea']),
  P('Limón', '#5c6b00', '#fcfdf5', '#eff1dd', ['#e9ee9f', '#c9eec5', '#fbe9a0', '#d6efe0']),
  P('Papel', '#2f3a44', '#ffffff', '#f1f2f3', ['#f1f2f3', '#eceef0', '#f5f5f5', '#eff1f2'], null, { glass: { alpha: 0.92, blur: 12, sat: 100 }, shadow: 0.5, radius: 0.6 }),
  P('Grafito', '#4c9be8', '#f5f6f8', '#e2e5e9', ['#cfd6de', '#dfe4ea', '#c9ced6', '#d8dde3'], { surface: '#24272c', base: '#17191d', wall: wall('#2c333c', '#23303f', '#2a2530', '#1f2a2c') }, { mode: 'dark' }),
  P('Azul noche', '#6db4ff', '#f4f8fd', '#e0eaf5', ['#b3d2f3', '#c3e0f7', '#c9d3f5', '#bcdcf0'], { surface: '#1c456e', base: '#0a1f38', wall: wall('#2c6ea8', '#123a66', '#17578c', '#0b2544') }, { mode: 'dark', glass: { alpha: 0.5, blur: 26, sat: 150 } }),
  P('Medianoche', '#8b7bff', '#f6f5ff', '#e4e2f6', ['#cbc5fb', '#bcd4fb', '#eac9f3', '#c6e0f5'], { surface: '#191a2c', base: '#0e0f1d', wall: wall('#3a2f86', '#123d66', '#5a2468', '#10345a') }, { mode: 'dark' }),
  P('Neón', '#12d6a3', '#f4fffb', '#dff5ee', ['#a8f5dd', '#f9bfe9', '#b9e3ff', '#d6ffd9'], { surface: '#131418', base: '#08090b', wall: wall('#0c5b48', '#5b0f52', '#0b3a66', '#2c1160') }, { mode: 'dark', radius: 1.5 }),
  P('Alto contraste', '#0b4fd6', '#ffffff', '#ffffff', ['#ffffff', '#ffffff', '#ffffff', '#ffffff'], { surface: '#000000', base: '#000000', wall: wall('#000000', '#000000', '#000000', '#000000'), ink: '#ffffff' }, { glass: { alpha: 1, blur: 0, sat: 100 }, shadow: 0, radius: 0.4, lightInk: '#000000' })
]
export const BASE = { v: 1, name: 'Bosque', mode: 'light', accent: '#1b6a53', light: PRESETS[0].light, dark: null, bg: { type: 'grad', blur: 0, dim: 0, ver: 0 }, glass: { alpha: 0.66, blur: 26, sat: 170 }, radius: 1, shadow: 1, density: 1, zoom: 100, font: '', weight: 0, stroke: 1.65, paper: 'white', bright: 1, night: { mode: 'off', from: '21:00', to: '08:00', dim: 0.93, warm: 0, dark: true }, rest: 0, labels: true, sideRight: false, status: true, home: { title: '', text: '', recents: true, tools: true, hide: [], order: [] } }
const num = (v, d, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? Math.max(a, Math.min(b, +v)) : d, col = (v, d) => H.test(v) ? v.toLowerCase() : d, str = (v, d, n = 60) => typeof v === 'string' ? v.slice(0, n) : d, one = (v, l, d) => l.includes(v) ? v : d
const hour = (v, d) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d
function pal(p, d) {
  if (!p || typeof p !== 'object') return d; const o = { surface: col(p.surface, d.surface), base: col(p.base, d.base), wall: [0, 1, 2, 3].map(i => ({ c: col(p.wall?.[i]?.c, d.wall[i].c), x: num(p.wall?.[i]?.x, d.wall[i].x, -10, 110), y: num(p.wall?.[i]?.y, d.wall[i].y, -10, 110) })) }
  for (const k of ['ink', 'bar', 'panel', 'status']) if (H.test(p[k])) o[k] = p[k].toLowerCase(); return o
}
/** La versión oscura sale de los colores claros si el tema no trae la suya */
export const derive = t => ({ surface: mix('#1b1e21', t.accent, 0.07), base: mix('#0f1113', t.accent, 0.06), wall: t.light.wall.map(w => ({ ...w, c: mix(mix('#0f1113', w.c, 0.24), t.accent, 0.08) })) })
/** Deja pasar solo valores válidos: vale para temas guardados y para archivos importados */
export function clean(t = {}) {
  const b = BASE, h = t.home || {}, L = pal(t.light, b.light)
  return {
    v: 1, name: str(t.name, 'Mi tema', 40), mode: one(t.mode, ['light', 'dark', 'auto'], b.mode), accent: col(t.accent, b.accent), light: L, dark: t.dark ? pal(t.dark, derive({ accent: col(t.accent, b.accent), light: L })) : null,
    bg: { type: one(t.bg?.type, ['grad', 'solid', 'image', 'win'], 'grad'), blur: num(t.bg?.blur, 0, 0, 40), dim: num(t.bg?.dim, 0, -80, 80), ver: num(t.bg?.ver, 0, 0, 1e15) },
    glass: { alpha: num(t.glass?.alpha, b.glass.alpha, 0.15, 1), blur: num(t.glass?.blur, b.glass.blur, 0, 60), sat: num(t.glass?.sat, b.glass.sat, 50, 250) },
    radius: num(t.radius, 1, 0, 2), shadow: num(t.shadow, 1, 0, 2.5), density: num(t.density, 1, 0.8, 1.35), zoom: num(t.zoom, 100, 70, 160), font: str(t.font, '', 80).replace(/["'\\;{}<>]/g, ''), weight: num(t.weight, 0, -100, 200), stroke: num(t.stroke, b.stroke, 0.8, 3),
    paper: one(t.paper, ['white', 'cream', 'gray', 'dark'], 'white'), bright: num(t.bright, 1, 0.5, 1), rest: one(+t.rest, [0, 20, 40, 60], 0),
    night: { mode: one(t.night?.mode, ['off', 'on', 'auto'], 'off'), from: hour(t.night?.from, '21:00'), to: hour(t.night?.to, '08:00'), dim: num(t.night?.dim, b.night.dim, 0.5, 1), warm: num(t.night?.warm, b.night.warm, 0, 1), dark: t.night?.dark !== false }, labels: t.labels !== false, sideRight: !!t.sideRight, status: t.status !== false,
    home: { title: str(h.title, '', 80), text: str(h.text, '', 160), recents: h.recents !== false, tools: h.tools !== false, hide: (Array.isArray(h.hide) ? h.hide : []).filter(x => typeof x === 'string').slice(0, 80), order: (Array.isArray(h.order) ? h.order : []).filter(x => typeof x === 'string').slice(0, 20) }
  }
}
export const fromPreset = (p, cur) => clean({ ...(cur || BASE), name: p.name, mode: p.mode || (cur?.mode === 'auto' ? 'auto' : 'light'), accent: p.accent, light: { ...p.light, ink: p.lightInk }, dark: p.dark, bg: { ...(cur || BASE).bg, type: cur?.bg.type === 'win' ? 'win' : 'grad' }, glass: p.glass || BASE.glass, radius: p.radius ?? 1, shadow: p.shadow ?? 1 })
export const sysDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)') // no existe en la parte de sistema ni en los avisos del móvil
/** ¿Toca modo noche? El horario puede cruzar la medianoche */
export const nightOn = (t, d = new Date()) => { const n = t.night; if (!n || n.mode !== 'auto') return n?.mode === 'on'; const now = d.toTimeString().slice(0, 5); return n.from <= n.to ? now >= n.from && now < n.to : now >= n.from || now < n.to }
export const isDark = t => (nightOn(t) && t.night.dark) || t.mode === 'dark' || (t.mode === 'auto' && !!sysDark?.matches)
export const palette = t => isDark(t) ? t.dark || derive(t) : t.light
export const PAPER = { white: 'none', cream: 'sepia(.38) saturate(.85) brightness(.985)', gray: 'brightness(.88) contrast(.96)', dark: 'invert(.89) hue-rotate(180deg)' }
/** filtro de la hoja: su color y, si no es oscura, cuánto brilla */
const paperf = t => { const b = Math.min(t.bright ?? 1, nightOn(t) ? t.night.dim : 1); return [t.paper !== 'white' ? PAPER[t.paper] : '', b < 1 && t.paper !== 'dark' ? `brightness(${b})` : ''].filter(Boolean).join(' ') || 'none' }
export function vars(t) {
  const D = isDark(t), p = palette(t), s = p.surface, ink = p.ink || readable(s, mix('#14181a', t.accent, 0.08), '#f1f4f3'), on = readable(t.accent, '#101312', '#ffffff'), a = t.glass.alpha, up = D ? mix(s, '#ffffff', 0.12) : mix(s, '#ffffff', 0.85), sh = t.shadow
  const bar = p.bar || s, panel = p.panel || s, status = p.status || bar, barInk = p.bar ? readable(bar, ink, contrast(ink, '#ffffff') > 7 ? '#ffffff' : '#14181a') : ink, act = contrast(t.accent, s) < 3 ? mix(t.accent, ink, 0.4) : t.accent
  const grad = p.wall.map(w => `radial-gradient(58vw 58vh at ${w.x}% ${w.y}%,${w.c} 0,transparent 70%)`).join(',')
  return {
    '--ink': ink, '--soft': mix(ink, s, 0.34), '--bar-ink': barInk, '--bar-soft': mix(barInk, bar, 0.32), '--act': act, '--act2': mix(t.accent, D ? '#ffffff' : '#000000', 0.22), '--on': on, '--tint': rgba(t.accent, D ? 0.3 : 0.14), '--tint-ink': D ? mix(t.accent, '#ffffff', 0.55) : mix(t.accent, '#000000', 0.25),
    '--line': rgba(ink, 0.12), '--fill': rgba(ink, D ? 0.1 : 0.075), '--field': rgba(up, D ? 0.6 : 0.75), '--hair': `0 0 0 .5px ${rgba(D ? '#ffffff' : '#101512', D ? 0.14 : 0.2)}`, '--hi': `inset 0 0 0 1px ${rgba('#ffffff', D ? 0.06 : 0.5)}`,
    '--c-bar': rgba(bar, a), '--c-panel': rgba(panel, a), '--c-status': rgba(status, a), '--glass2': rgba(up, D ? 0.55 : 0.6), '--raise': up, '--dlg': rgba(s, Math.max(0.86, a)), '--cristal': rgba(s, a >= 0.995 ? 1 : Math.max(0.7, a)), '--solid': s, '--solid-hover': mix(s, ink, 0.08), '--solid-line': mix(s, ink, 0.18),
    '--blur': a >= 0.995 || !t.glass.blur ? 'none' : `saturate(${t.glass.sat}%) blur(${t.glass.blur}px)`, '--lift': `0 1px 1px rgba(0,0,0,${0.05 * sh}),0 ${10 * sh}px ${34 * sh}px rgba(0,0,0,${(D ? 0.4 : 0.13) * sh})`,
    '--wall': t.bg.type === 'solid' ? p.base : t.bg.type === 'image' ? 'transparent' : t.bg.type === 'win' ? rgba(p.base, D ? 0.5 : 0.45) : `${grad},${p.base}`, '--base': p.base,
    '--r': t.radius, '--d': t.density, '--stroke': t.stroke, '--uifont': t.font ? `"${t.font}",UI,"Segoe UI",sans-serif` : 'UI,"Segoe UI",sans-serif', '--w': t.weight, '--paperf': paperf(t), 'color-scheme': D ? 'dark' : 'light'
  }
}
/** Un tema al azar, con colores que pegan entre sí */
export function sorpresa(t) { const h = Math.random() * 360, hs = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }; return hex([f(0), f(8), f(4)]) }; t.name = 'Sorpresa'; t.accent = hs(h, 0.6, 0.38); t.light = { surface: hs(h, 0.4, 0.98), base: hs(h, 0.3, 0.92), wall: [0, 40, 150, -35].map((d, i) => ({ c: hs((h + d + 360) % 360, 0.7, 0.84), x: Math.round(Math.random() * 100), y: Math.round(Math.random() * 100) })) }; t.dark = null; if (t.bg.type === 'solid') t.bg.type = 'grad' }
/** Lo que hace falta para llevar un tema a otro sitio: los colores y las formas. La foto de fondo, la letra o el inicio son de cada ordenador */
export const receta = t => { const c = clean(t || {}); return { name: c.name, mode: c.mode, accent: c.accent, light: c.light, dark: c.dark, bg: { type: c.bg.type }, glass: c.glass, radius: c.radius, shadow: c.shadow, night: { mode: c.night.mode, from: c.night.from, to: c.night.to, dark: c.night.dark } } }
/** Pone una receta encima de un tema sin tocar lo que no lleva */
export const conReceta = (t, r) => { const c = clean(t || {}), n = receta(r); return clean({ ...c, ...n, bg: { ...c.bg, type: n.bg.type === 'image' && !c.bg.ver ? c.bg.type : n.bg.type }, night: { ...c.night, ...n.night } }) }
/** Claro, oscuro o automático. Si se pide claro de noche, manda lo que se pide */
export const ponModo = (t, m) => { t.mode = m; if (m === 'light' && nightOn(t)) t.night.dark = false }
