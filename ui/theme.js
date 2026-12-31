/* Personalización: un tema es un objeto; vars() lo convierte en variables CSS que usan la ventana y los documentos */
import { $, el, ic, S, call, toast, fail, ask, imageBytes } from './core.js'
import { H, hex, rgba, contrast, PRESETS, BASE, clean, derive, fromPreset, sysDark, nightOn, isDark, palette, PAPER, vars, sorpresa, ponModo, conReceta } from './temas.js'
export { contrast, PRESETS, clean, nightOn, isDark, vars }
let app; export const bind = a => { app = a }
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
/** Un tema que llega de fuera, del móvil: se pone encima del de aquí, y se puede deshacer */
export const deFuera = r => change(t => Object.assign(t, conReceta(t, r)), { redraw: true, home: true })
export const setMode = m => change(t => ponModo(t, m), { redraw: true })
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
const surprise = () => change(sorpresa, { redraw: true })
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
    ['color', 'droplet', 'Colores', () => [seg([['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon'], ['auto', 'Automático', 'monitor']], t.mode, (x, v) => ponModo(x, v)),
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
