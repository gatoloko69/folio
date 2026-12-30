/* Personalización: un tema es un objeto; vars() lo convierte en variables CSS que usan la ventana y los documentos */
import { $, el, ic, S, call, toast, fail, ask, imageBytes } from './core.js'
let app; export const bind = a => { app = a }
/* ---------- color ---------- */
const H = /^#[0-9a-f]{6}$/i
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)) }
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
const readable = (bg, dark, light) => contrast(bg, dark) >= contrast(bg, light) ? dark : light
/* ---------- temas ---------- */
const SPOTS = [[8, 0], [96, 8], [78, 104], [18, 100]]
const wall = (...c) => c.map((v, i) => ({ c: v, x: SPOTS[i][0], y: SPOTS[i][1] }))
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
const BASE = { v: 1, name: 'Bosque', mode: 'light', accent: '#1b6a53', light: PRESETS[0].light, dark: null, bg: { type: 'grad', blur: 0, dim: 0, ver: 0 }, glass: { alpha: 0.66, blur: 26, sat: 170 }, radius: 1, shadow: 1, density: 1, zoom: 100, font: '', weight: 0, stroke: 1.65, paper: 'white', bright: 1, night: { mode: 'off', from: '21:00', to: '08:00', dim: 0.93, warm: 0, dark: true }, rest: 0, labels: true, sideRight: false, status: true, home: { title: '', text: '', recents: true, tools: true, hide: [], order: [] } }
const num = (v, d, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? Math.max(a, Math.min(b, +v)) : d, col = (v, d) => H.test(v) ? v.toLowerCase() : d, str = (v, d, n = 60) => typeof v === 'string' ? v.slice(0, n) : d, one = (v, l, d) => l.includes(v) ? v : d
const hour = (v, d) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d
function pal(p, d) {
  if (!p || typeof p !== 'object') return d; const o = { surface: col(p.surface, d.surface), base: col(p.base, d.base), wall: [0, 1, 2, 3].map(i => ({ c: col(p.wall?.[i]?.c, d.wall[i].c), x: num(p.wall?.[i]?.x, d.wall[i].x, -10, 110), y: num(p.wall?.[i]?.y, d.wall[i].y, -10, 110) })) }
  for (const k of ['ink', 'bar', 'panel', 'status']) if (H.test(p[k])) o[k] = p[k].toLowerCase(); return o
}
/** La versión oscura sale de los colores claros si el tema no trae la suya */
const derive = t => ({ surface: mix('#1b1e21', t.accent, 0.07), base: mix('#0f1113', t.accent, 0.06), wall: t.light.wall.map(w => ({ ...w, c: mix(mix('#0f1113', w.c, 0.24), t.accent, 0.08) })) })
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
const fromPreset = (p, cur) => clean({ ...(cur || BASE), name: p.name, mode: p.mode || (cur?.mode === 'auto' ? 'auto' : 'light'), accent: p.accent, light: { ...p.light, ink: p.lightInk }, dark: p.dark, bg: { ...(cur || BASE).bg, type: cur?.bg.type === 'win' ? 'win' : 'grad' }, glass: p.glass || BASE.glass, radius: p.radius ?? 1, shadow: p.shadow ?? 1 })
const sysDark = matchMedia('(prefers-color-scheme: dark)')
/** ¿Toca modo noche? El horario puede cruzar la medianoche */
export const nightOn = (t, d = new Date()) => { const n = t.night; if (!n || n.mode !== 'auto') return n?.mode === 'on'; const now = d.toTimeString().slice(0, 5); return n.from <= n.to ? now >= n.from && now < n.to : now >= n.from || now < n.to }
export const isDark = t => (nightOn(t) && t.night.dark) || t.mode === 'dark' || (t.mode === 'auto' && sysDark.matches)
const palette = t => isDark(t) ? t.dark || derive(t) : t.light
const PAPER = { white: 'none', cream: 'sepia(.38) saturate(.85) brightness(.985)', gray: 'brightness(.88) contrast(.96)', dark: 'invert(.89) hue-rotate(180deg)' }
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
/* ---------- aplicar y guardar ---------- */
let saveT, undo = [], mine = []
export function apply(t, { save = true } = {}) {
  S.theme = t; const V = vars(t), r = document.documentElement; for (const [k, v] of Object.entries(V)) r.style.setProperty(k, v)
  document.body.classList.toggle('nolabels', !t.labels); document.body.classList.toggle('sideright', t.sideRight); document.body.classList.toggle('nostatus', !t.status)
  const nw = nightOn(t), k = nw ? t.night.warm : 0, wm = $('#warm'); wm.hidden = !k; wm.style.background = `rgb(255,${Math.round(255 - 75 * k)},${Math.round(255 - 165 * k)})`; $('#nightBtn')?.classList.toggle('on', nw); $('#nightBtn')?.setAttribute('aria-pressed', String(nw))
  const w = $('#wallimg'); w.hidden = t.bg.type !== 'image'
  if (t.bg.type === 'image') { w.style.backgroundImage = `url("folio://app/user/fondo?v=${t.bg.ver}")`; w.style.filter = t.bg.blur ? `blur(${t.bg.blur}px)` : ''; w.style.inset = t.bg.blur ? -t.bg.blur * 2 + 'px' : '0'; $('#walldim').style.background = rgba(t.bg.dim < 0 ? '#000000' : '#ffffff', Math.abs(t.bg.dim) / 100) }
  $('#walldim').hidden = t.bg.type !== 'image'
  app.frames()
  if (save) { clearTimeout(saveT); saveT = setTimeout(() => call('theme', { theme: t, mine, symbol: V['--bar-ink'] }).catch(fail), 250) }
}
export const frameVars = () => vars(S.theme)
export function init(d) { mine = (d?.mine || []).map(clean); apply(clean(d?.theme || BASE), { save: false }); call('theme', { theme: S.theme, mine, symbol: vars(S.theme)['--bar-ink'] }); sysDark.addEventListener('change', () => { apply(S.theme); if (box) draw() }) }
/* ---------- panel ---------- */
let box, open = 'temas', group
function change(fn, { redraw, home } = {}) {
  const now = Date.now(); if (!group || now - group > 900) { undo.push(structuredClone(S.theme)); if (undo.length > 80) undo.shift() } group = now
  const t = structuredClone(S.theme); fn(t); apply(clean(t)); if (home) app.home(); if (box) { if (redraw) draw(); else marks() }
}
const cur = t => { if (isDark(t)) { t.dark ||= derive(t); return t.dark } return t.light } // la paleta que se está viendo
const marks = () => { const u = $('#tu', box); if (u) u.disabled = !undo.length; const w = $('#tw', box); if (w) { const V = vars(S.theme), s = V['--solid'], bad = contrast(V['--ink'], s) < 4.5; w.hidden = !bad } }
const mode = (t, m) => { t.mode = m; if (m === 'light' && nightOn(t)) t.night.dark = false } // si pides claro de noche, manda lo que pides
export const setMode = m => change(t => mode(t, m), { redraw: true })
export function toggleNight() {
  const was = nightOn(S.theme), auto = S.theme.night.mode === 'auto'; change(t => { t.night.mode = was ? 'off' : 'on' }, { redraw: true })
  toast(was ? 'Modo noche apagado' : 'Modo noche encendido', auto && was ? { action: 'Volver al horario', fn: () => change(t => { t.night.mode = 'auto' }, { redraw: true }) } : was ? {} : { action: 'Ajustar', fn: () => toggle('noche') })
}
export const setPaper = p => change(t => { t.paper = p }, { redraw: true })
/* cada medio minuto: si empieza o acaba la noche, y si toca descansar la vista */
let before = null, worked = 0, away = 0
setInterval(() => {
  if (!S.theme) return; const n = nightOn(S.theme); if (before !== null && n !== before && S.theme.night.mode === 'auto') { apply(S.theme); if (box) draw() } before = n
  if (!document.hasFocus()) { if (++away >= 10) worked = 0; return } away = 0; if (!S.theme.rest) { worked = 0; return }
  worked += 0.5; if (worked >= S.theme.rest) { worked = 0; toast('Descansa la vista: mira algo que esté lejos durante 20 segundos.', { ms: 20000 }) }
}, 30000)
export const isOpen = () => !!box
export function toggle(sec) {
  if (sec) open = sec
  if (box && !sec) { box.remove(); box = null; stopPick(); document.body.classList.remove('tuning'); app.resize(); return }
  if (!box) { box = el('aside', { id: 'tune', 'aria-label': 'Personalizar' }); document.body.append(box); document.body.classList.add('tuning'); app.resize() }
  draw()
}
const row = (l, ...c) => el('div', { className: 'tr' }, el('span', { textContent: l }), ...c)
function slider(l, get, set, min, max, step, fmt, o) {
  const v = el('output', { textContent: fmt(get()) }), i = el('input', { type: 'range', min, max, step, value: get(), 'aria-label': l }); i.oninput = () => { v.textContent = fmt(+i.value); change(t => set(t, +i.value), o) }
  return el('label', { className: 'ts' }, el('span', {}, l, v), i)
}
const SW = ['#1b6a53', '#0f8f8c', '#1463b8', '#4c5fd7', '#6b46c1', '#b0368f', '#c2415b', '#d1481f', '#b7791f', '#5c6b00', '#3f4b55', '#111111']
function color(l, key, get, set, auto) {
  const i = el('input', { type: 'color', value: get() || '#888888', 'aria-label': l }); i.oninput = () => change(t => set(t, i.value)); i.onchange = () => draw()
  const h = el('input', { type: 'text', className: 'hx', value: get() || '', placeholder: 'Auto', maxLength: 7, 'aria-label': l + ' en hexadecimal' }); h.onchange = () => { const v = h.value.trim().replace(/^#?/, '#'); if (H.test(v)) change(t => set(t, v), { redraw: true }); else draw() }
  const r = row(l, h, auto ? el('button', { className: 'mini', title: 'Volver al color automático', disabled: !auto(), html: ic('refresh-cw'), onclick: () => change(t => set(t, undefined), { redraw: true }) }) : null, i); r.dataset.zone = key; return r
}
const seg = (opts, val, set, o) => el('div', { className: 'seg2 full' }, ...opts.map(([v, l, icon]) => el('button', { className: v === val ? 'on' : '', html: (icon ? ic(icon) : '') + l, onclick: () => change(t => set(t, v), { redraw: true, ...o }) })))
const toggleRow = (l, val, set, o) => { const i = el('input', { type: 'checkbox', className: 'sw', checked: val }); i.onchange = () => change(t => set(t, i.checked), { redraw: true, ...o }); return el('label', { className: 'tr' }, el('span', { textContent: l }), i) }
function card(t, { del } = {}) {
  const c = el('button', { className: 'tc' + (S.theme.name === t.name && S.theme.accent === t.accent ? ' on' : ''), title: t.name }, el('span', { className: 'tp' }, el('i', { className: 'a' }), el('i', { className: 'b' }), el('i', { className: 'c' }, el('i'), el('i'), el('i', { className: 'd' }))), el('span', { textContent: t.name }))
  const V = vars({ ...t, bg: { ...t.bg, type: t.bg.type === 'solid' ? 'solid' : 'grad' } }); for (const [k, v] of Object.entries(V)) c.firstChild.style.setProperty(k, v)
  c.onclick = () => change(x => Object.assign(x, structuredClone(t), { night: x.night, rest: x.rest, bright: x.bright }), { redraw: true, home: true })
  return del ? el('div', { className: 'tcw' }, c, el('button', { className: 'mini', title: 'Borrar este tema', html: ic('x'), onclick: () => { mine = mine.filter(m => m !== t); apply(S.theme); draw() } })) : c
}
function gradient() { // los puntos de color se arrastran encima de la muestra
  const p = palette(S.theme), g = el('div', { className: 'gr' }), paint = () => { const V = vars(S.theme); g.style.background = V['--wall'].replaceAll('58vw 58vh', '75% 95%') }
  p.wall.forEach((w, i) => {
    const d = el('label', { className: 'dot', title: 'Arrastra para moverlo. Pincha para cambiar el color.', style: { left: Math.max(4, Math.min(96, w.x)) + '%', top: Math.max(6, Math.min(94, w.y)) + '%', background: w.c } }), inp = el('input', { type: 'color', value: w.c, 'aria-label': 'Color del fondo ' + (i + 1) })
    inp.oninput = () => { change(t => { cur(t).wall[i].c = inp.value }); d.style.background = inp.value; paint() }; d.append(inp); let moved = false
    d.onpointerdown = e => { moved = false; const b = g.getBoundingClientRect(), x = e.clientX, y = e.clientY; d.setPointerCapture(e.pointerId); d.onpointermove = m => { if (!moved && Math.hypot(m.clientX - x, m.clientY - y) < 4) return; moved = true; const px = Math.max(0, Math.min(100, (m.clientX - b.left) / b.width * 100)), py = Math.max(0, Math.min(100, (m.clientY - b.top) / b.height * 100)); d.style.left = px + '%'; d.style.top = py + '%'; change(t => Object.assign(cur(t).wall[i], { x: Math.round(px), y: Math.round(py) })); paint() }; d.onpointerup = () => { d.onpointermove = null } }
    d.onclick = e => { if (moved) e.preventDefault() }; g.append(d)
  }); paint(); return g
}
async function pickWall() {
  const [f] = await call('pick', { kind: 'image' }); if (!f) return
  const im = await imageBytes(await call('readImage', f)), k = Math.min(1, 2400 / Math.max(im.w, im.h)), c = el('canvas', { width: Math.round(im.w * k), height: Math.round(im.h * k) }), i = new Image(); i.src = im.url; await i.decode(); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height)
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88)); await call('wall', new Uint8Array(await b.arrayBuffer())); change(t => { t.bg.type = 'image'; t.bg.ver = Date.now() }, { redraw: true })
}
const surprise = () => { const h = Math.random() * 360, hs = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }; return hex([f(0), f(8), f(4)]) }; change(t => { t.name = 'Sorpresa'; t.accent = hs(h, 0.6, 0.38); t.light = { surface: hs(h, 0.4, 0.98), base: hs(h, 0.3, 0.92), wall: [0, 40, 150, -35].map((d, i) => ({ c: hs((h + d + 360) % 360, 0.7, 0.84), x: Math.round(Math.random() * 100), y: Math.round(Math.random() * 100) })) }; t.dark = null; if (t.bg.type === 'solid') t.bg.type = 'grad' }, { redraw: true }) }
const pc = v => Math.round(v * 100) + ' %', px = v => Math.round(v) + ' px'
function sections() {
  const t = S.theme, p = palette(t), V = vars(t), groups = app.groups()
  const order = [...t.home.order.filter(g => groups.some(x => x.g === g)), ...groups.map(x => x.g).filter(g => !t.home.order.includes(g))]
  return [
    ['temas', 'palette', 'Temas', () => [el('div', { className: 'tg' }, ...PRESETS.map(x => card(fromPreset(x, t))), ...mine.map(x => card(x, { del: true }))),
      el('div', { className: 'bt' }, el('button', { className: 'btn', html: ic('brush') + 'Sorpréndeme', onclick: surprise }), el('button', { className: 'btn', html: ic('plus') + 'Guardar el mío', onclick: saveMine }))]],
    ['noche', 'moon', 'Noche y vista', () => { const n = t.night, tm = (k, l) => { const i = el('input', { type: 'time', value: n[k], 'aria-label': l }); i.onchange = () => i.value && change(x => { x.night[k] = i.value }, { redraw: true }); return row(l, i) }
      return [seg([['off', 'Apagado'], ['on', 'Encendido'], ['auto', 'Con horario']], n.mode, (x, v) => { x.night.mode = v }), ...(n.mode === 'auto' ? [tm('from', 'Empieza a las'), tm('to', 'Acaba a las'), el('p', { className: 'nt', textContent: nightOn(t) ? 'Ahora está encendido.' : 'Ahora está apagado: se encenderá solo.' })] : []),
        ...(n.mode === 'off' ? [el('p', { className: 'nt', textContent: 'Oscurece Folio y baja el brillo del folio, que sigue siendo blanco.' })] : [slider('Brillo del folio de noche', () => t.night.dim, (x, v) => { x.night.dim = v }, 0.5, 1, 0.01, pc), slider('Luz cálida', () => t.night.warm, (x, v) => { x.night.warm = v }, 0, 1, 0.01, pc), el('p', { className: 'nt', textContent: 'A 0 el folio se queda blanco. Si la subes, toda la ventana se vuelve más amarilla.' }), toggleRow('Poner el tema oscuro', n.dark, (x, v) => { x.night.dark = v })]),
        el('p', { className: 'sbt', textContent: 'Aviso para descansar la vista' }), seg([[0, 'Nunca'], [20, '20 min'], [40, '40 min'], [60, '1 hora']], t.rest, (x, v) => { x.rest = v }), el('p', { className: 'nt', textContent: 'Te recuerda que mires algo lejos durante 20 segundos.' })] }],
    ['color', 'droplet', 'Colores', () => [seg([['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon'], ['auto', 'Automático', 'monitor']], t.mode, (x, v) => mode(x, v)),
      el('div', { className: 'sws' }, ...SW.map(c => el('button', { title: c, className: c === t.accent ? 'on' : '', style: { background: c }, onclick: () => change(x => { x.accent = c }, { redraw: true }) }))),
      color('Color principal', 'accent', () => t.accent, (x, v) => { x.accent = v }), color('Superficies', 'surface', () => p.surface, (x, v) => { cur(x).surface = v }), color('Texto', 'ink', () => p.ink || V['--ink'], (x, v) => { cur(x).ink = v }, () => p.ink),
      color('Barra de arriba', 'bar', () => p.bar || p.surface, (x, v) => { cur(x).bar = v }, () => p.bar), color('Paneles', 'panel', () => p.panel || p.surface, (x, v) => { cur(x).panel = v }, () => p.panel), color('Barra de abajo', 'status', () => p.status || p.bar || p.surface, (x, v) => { cur(x).status = v }, () => p.status),
      el('p', { className: 'warn', id: 'tw', hidden: true }, 'El texto se lee mal con estos colores. ', el('button', { textContent: 'Arreglar', onclick: () => change(x => { delete cur(x).ink }, { redraw: true }) }))]],
    ['fondo', 'image', 'Fondo', () => [seg([['grad', 'Degradado'], ['solid', 'Liso'], ['image', 'Foto'], ...(S.canWin ? [['win', 'Windows']] : [])], t.bg.type, (x, v) => { x.bg.type = v === 'image' && !x.bg.ver ? x.bg.type : v }),
      t.bg.type === 'grad' ? gradient() : null, t.bg.type !== 'image' ? color('Color de base', 'base', () => p.base, (x, v) => { cur(x).base = v }) : null,
      el('button', { className: 'btn', html: ic('image-plus') + (t.bg.ver ? 'Cambiar la foto' : 'Poner una foto mía'), onclick: () => pickWall().catch(fail) }),
      ...(t.bg.type === 'image' ? [slider('Desenfoque de la foto', () => t.bg.blur, (x, v) => { x.bg.blur = v }, 0, 40, 1, px), slider('Oscurecer o aclarar', () => t.bg.dim, (x, v) => { x.bg.dim = v }, -80, 80, 5, v => (v > 0 ? '+' : '') + v)] : []), t.bg.type === 'win' ? el('p', { className: 'nt', textContent: 'Se adivina lo que hay detrás de la ventana.' }) : null]],
    ['cristal', 'layers', 'Cristal y formas', () => [slider('Transparencia', () => 1 - t.glass.alpha, (x, v) => { x.glass.alpha = 1 - v }, 0, 0.85, 0.01, pc), slider('Desenfoque', () => t.glass.blur, (x, v) => { x.glass.blur = v }, 0, 60, 1, px), slider('Viveza', () => t.glass.sat, (x, v) => { x.glass.sat = v }, 50, 250, 5, v => v + ' %'), slider('Esquinas redondeadas', () => t.radius, (x, v) => { x.radius = v }, 0, 2, 0.05, pc), slider('Sombras', () => t.shadow, (x, v) => { x.shadow = v }, 0, 2.5, 0.05, pc),
      el('button', { className: 'btn', textContent: 'Quitar transparencia (más rápido)', onclick: () => change(x => { x.glass.alpha = 1; x.glass.blur = 0 }, { redraw: true }) })]],
    ['letra', 'type', 'Letra y tamaños', () => { const f = el('select', {}, el('option', { value: '', textContent: 'La de Folio' }), ...S.fonts.map(x => el('option', { value: x.name, textContent: x.name }))); f.value = t.font; f.onchange = () => change(x => { x.font = f.value })
      return [row('Letra', f), slider('Tamaño de todo', () => t.zoom, (x, v) => { x.zoom = v }, 70, 160, 5, v => v + ' %'), slider('Grosor de la letra', () => t.weight, (x, v) => { x.weight = v }, -100, 200, 10, v => (v > 0 ? '+' : '') + v), slider('Espacio entre elementos', () => t.density, (x, v) => { x.density = v }, 0.8, 1.35, 0.01, pc), slider('Grosor de los iconos', () => t.stroke, (x, v) => { x.stroke = v }, 0.8, 3, 0.05, v => v.toFixed(2).replace('.', ','))] }],
    ['papel', 'file-text', 'Hoja', () => [el('div', { className: 'pg' }, ...[['white', 'Blanca'], ['cream', 'Crema'], ['gray', 'Gris'], ['dark', 'Oscura']].map(([v, l]) => el('button', { className: t.paper === v ? 'on' : '', onclick: () => change(x => { x.paper = v }, { redraw: true }) }, el('span', { style: { filter: PAPER[v] } }, el('i'), el('i'), el('i')), l))), ...(t.paper === 'dark' ? [] : [slider('Brillo del folio', () => t.bright, (x, v) => { x.bright = v }, 0.5, 1, 0.01, pc)]), el('p', { className: 'nt', textContent: 'Vale para Word, Excel y PDF, con el tema claro o el oscuro. Solo cambia cómo la ves. Al guardar o imprimir sale igual que siempre.' })]],
    ['inicio', 'house', 'Pantalla de inicio', () => {
      const f = (v, ph, k) => { const i = el('input', { type: 'text', value: v, placeholder: ph, maxLength: 160, 'aria-label': ph }); i.oninput = () => change(x => { x.home[k] = i.value }, { home: true }); return i }
      return [f(t.home.title, 'Escribe tu propio saludo', 'title'), f(t.home.text, 'Texto de debajo', 'text'), toggleRow('Archivos recientes', t.home.recents, (x, v) => { x.home.recents = v }, { home: true }), toggleRow('Herramientas', t.home.tools, (x, v) => { x.home.tools = v }, { home: true }),
        ...(t.home.tools ? order.map((g, i) => el('div', { className: 'og' }, el('div', { className: 'tr' }, el('b', { textContent: g }), el('button', { className: 'mini', title: 'Subir', disabled: !i, html: ic('chevron-up'), onclick: () => change(x => { const o = [...order]; o.splice(i - 1, 0, o.splice(i, 1)[0]); x.home.order = o }, { home: true, redraw: true }) }), el('button', { className: 'mini', title: 'Bajar', disabled: i === order.length - 1, html: ic('chevron-down'), onclick: () => change(x => { const o = [...order]; o.splice(i + 1, 0, o.splice(i, 1)[0]); x.home.order = o }, { home: true, redraw: true }) })),
          el('div', { className: 'chips' }, ...groups.find(x => x.g === g).tools.map(([k, l]) => { const off = t.home.hide.includes(k); return el('button', { className: off ? '' : 'on', title: off ? 'Mostrar' : 'Ocultar', textContent: l, onclick: () => change(x => { x.home.hide = off ? x.home.hide.filter(y => y !== k) : [...x.home.hide, k] }, { home: true, redraw: true }) }) })))) : [])] }],
    ['barras', 'sliders-horizontal', 'Barras y paneles', () => [toggleRow('Texto en los botones', t.labels, (x, v) => { x.labels = v }), toggleRow('Páginas a la derecha', t.sideRight, (x, v) => { x.sideRight = v }), toggleRow('Barra de abajo', t.status, (x, v) => { x.status = v })]],
    ...S.mods.filter(m => m.oculto).map(m => { const a = m.acciones?.[0]; return ['m-' + m.id, m.icono, m.nombre, () => [el('p', { className: 'nt', textContent: a?.descripcion || m.descripcion || '' }), el('button', { className: 'btn', textContent: a?.titulo || 'Abrir', onclick: () => { toggle(); Promise.resolve(app.modulo(m.id, a?.clave)).catch(fail) } })]] })
  ]
}
function draw() {
  const keep = $('.tb', box)?.scrollTop || 0
  box.replaceChildren(el('header', {}, el('h2', { textContent: 'Personalizar' }), el('button', { className: 'mini', id: 'tu', title: 'Deshacer el último cambio de aspecto', html: ic('undo-2'), onclick: () => { const u = undo.pop(); if (u) { group = 0; apply(u); app.home(); draw() } } }), el('button', { className: 'mini', title: 'Cerrar', html: ic('x'), onclick: () => toggle() })),
    el('button', { className: 'btn pick', html: ic('pipette') + 'Pincha en lo que quieras cambiar', onclick: startPick }),
    el('div', { className: 'tb' }, ...sections().map(([k, icon, l, body]) => el('section', { className: open === k ? 'open' : '' }, el('button', { className: 'sh', 'aria-expanded': open === k, html: ic(icon) + `<span>${l}</span>` + ic('chevron-down'), onclick: () => { open = open === k ? '' : k; draw() } }), open === k ? el('div', { className: 'sb' }, ...body()) : null))),
    el('footer', {}, el('button', { className: 'btn', title: 'Guardar este aspecto en un archivo', html: ic('download') + 'Exportar', onclick: () => call('themeExport', S.theme).then(r => r && toast('Tema exportado')).catch(fail) }), el('button', { className: 'btn', title: 'Usar un tema de un archivo', html: ic('upload') + 'Importar', onclick: () => call('themeImport').then(r => r && change(x => Object.assign(x, clean({ ...r, bg: { ...r.bg, type: r.bg?.type === 'image' || (r.bg?.type === 'win' && !S.canWin) ? 'grad' : r.bg?.type } })), { redraw: true, home: true })).catch(fail) }), el('button', { className: 'btn', textContent: 'Restaurar', onclick: async () => { if (await ask('¿Volver al aspecto original?', 'Se pierde el aspecto actual. Tus temas guardados se quedan.', [{ label: 'Cancelar' }, { label: 'Restaurar', value: 1, cls: 'pri' }])) change(x => Object.assign(x, clean(BASE)), { redraw: true, home: true }) } })))
  $('.tb', box).scrollTop = keep; marks()
}
async function saveMine() {
  const { modal } = await import('./core.js'), i = el('input', { type: 'text', value: `Mi tema ${mine.length + 1}`, maxLength: 40 })
  modal({ title: 'Guardar tema', width: 420, body: el('div', { className: 'fd' }, el('label', { textContent: 'Nombre' }), i), buttons: [{ label: 'Cancelar' }, { label: 'Guardar', cls: 'pri', fn: c => { const n = i.value.trim(); if (!n) return; mine = [...mine.filter(m => m.name !== n), clean({ ...S.theme, name: n })]; c(); change(x => { x.name = n }, { redraw: true }); toast('Tema guardado') } }] })
}
/* ---------- pinchar en la ventana para cambiar esa parte ---------- */
const ZONES = [['.btn.pri,.rb.pri,.tool .ic,.fav .ic,.rec>.ic', 'color', 'accent', 'Color principal'], ['#status', 'color', 'status', 'Barra de abajo'], ['.rb,.q,#ribbon', 'barras', null, 'Botones'], ['#chrome', 'color', 'bar', 'Barra de arriba'], ['.start h1,.start>p', 'inicio', null, 'Saludo'], ['.tool,.fav', 'inicio', null, 'Herramientas de inicio'], ['#side,.panel,#find', 'color', 'panel', 'Panel'], ['.page', 'papel', null, 'Hoja']]
let pick; const stopPick = () => { pick?.remove(); pick = null }
function startPick() {
  if (pick) return stopPick()
  const b = el('div', { className: 'pb' }, el('span')); pick = el('div', { id: 'pick' }, b); document.body.append(pick)
  const at = e => {
    for (const x of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (x === pick || pick.contains(x)) continue
      if (x.tagName === 'IFRAME') { const d = x.contentDocument, q = d.elementFromPoint(e.clientX, e.clientY), bar = d.querySelector('#bar'), pg = q?.closest?.('.ts-page'); return bar.contains(q) ? [bar.getBoundingClientRect(), 'color', 'bar', 'Barra de arriba'] : pg ? [pg.getBoundingClientRect(), 'papel', null, 'Hoja'] : [document.body.getBoundingClientRect(), 'fondo', null, 'Fondo'] }
      for (const [s, sec, z, l] of ZONES) { const m = x.closest(s); if (m) return [m.getBoundingClientRect(), sec, z, l] }
    } return [document.body.getBoundingClientRect(), 'fondo', null, 'Fondo']
  }
  pick.onpointermove = e => { const [r, , , l] = at(e); Object.assign(b.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); b.classList.toggle('in', r.top < 26); b.firstChild.textContent = l }
  pick.onclick = e => { const [, sec, z] = at(e); stopPick(); toggle(sec); const r = box.querySelector(z ? `[data-zone=${z}]` : 'section.open'); r?.scrollIntoView({ block: 'nearest' }); if (z && r) { r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1600) } }
}
addEventListener('keydown', e => { if (e.key === 'Escape' && pick) { e.stopPropagation(); stopPick() } }, true)
