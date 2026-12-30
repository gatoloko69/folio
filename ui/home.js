/* Inicio: crear, seguir por donde ibas y las herramientas por tipo de archivo */
import { $, el, ic, S, call, engine, busy, base, stem, fail, toast } from './core.js'
import * as T from './tools.js'
import { menu } from './extra.js'
import * as Md from './modulos.js'
let app; export const bind = a => { app = a }
const again = fn => (...a) => Promise.resolve(fn(...a)).catch(fail)
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
export const type = p => /\.pdf$/i.test(p) ? 'pdf' : /\.(xls[xm]?|ods|csv|tsv)$/i.test(p) ? 'excel' : /\.(png|jpe?g|jfif|webp|avif|hei[cf]|bmp|gif|tiff?|foliofoto)$/i.test(p) ? 'foto' : 'word'
const NAME = { pdf: 'PDF', excel: 'Excel', word: 'Word', foto: 'Foto' }
export const badge = k => `<span class="tyb ${k}" aria-hidden="true">${{ pdf: 'P', excel: 'X', word: 'W', foto: 'F' }[k]}</span>`

/* ---------- herramientas ---------- */
const WORD = ['newdoc', 'opendoc', 'templ', 'compare', 'office', 'word', 'pdfdoc', 'recipe'], ALSO = ['pdfdoc', 'recipe']
const isIn = { word: t => WORD.includes(t.key), excel: t => t.g === 'Excel' || t.key === 'excel', pdf: t => t.g !== 'Excel' && (!WORD.includes(t.key) || ALSO.includes(t.key) || t.key === 'word' || t.key === 'office') }
const START = ['edit', 'merge', 'sign', 'xpivot', 'compress', 'word', 'xclean', 'compare', 'excel', 'recipe', 'xfx', 'ocr']
const pins = () => store.get('fijas', [])
function mine(ok) {
  const p = pins().map(k => ok.find(t => t.key === k)).filter(Boolean), used = ok.filter(t => S.uses[t.key] > 1 && !['newdoc', 'newsheet'].includes(t.key)).sort((a, b) => S.uses[b.key] - S.uses[a.key])
  return [...new Set([...p, ...used, ...START.map(k => ok.find(t => t.key === k)).filter(Boolean)])].slice(0, Math.max(12, p.length))
}
const tool = (t, small) => {
  const on = pins().includes(t.key)
  return el('div', { className: 'tw' + (on ? ' on' : '') }, el('button', { className: 'tool', title: small ? t.d : '', html: ic(t.icon), onclick: () => T.runTool(t.key) }, el('span', {}, el('b', { textContent: t.t }), small ? null : el('small', { textContent: t.d }))),
    el('button', { className: 'mini', title: on ? 'Dejar de fijar' : 'Fijar en Lo que más usas', 'aria-label': `${on ? 'Quitar' : 'Fijar'} ${t.t}`, 'aria-pressed': String(on), html: ic(on ? 'pin-off' : 'pin'), onclick: () => { store.set('fijas', on ? pins().filter(k => k !== t.key) : [...pins(), t.key]); drawTools(); drawTray(); if (!on) toast(`«${t.t}» está ahora en Lo que más usas`) } }))
}
const shown = () => T.TOOLS.filter(t => !S.theme.home.hide.includes(t.key))
const groups = (ok, f = () => true) => { const all = [...new Set(T.TOOLS.map(t => t.g))], order = [...S.theme.home.order.filter(g => all.includes(g)), ...all.filter(g => !S.theme.home.order.includes(g))]; return order.map(g => [g, ok.filter(t => t.g === g && f(t))]).filter(x => x[1].length) }
const columns = gs => el('div', { className: 'all' }, ...gs.map(([g, l]) => el('div', { className: 'grp' }, el('h3', { textContent: g }), ...l.map(t => tool(t, true)))))
/* abajo: las que más usa, o todas */
let toolBox, every = false
function drawTools(focus) {
  const ok = shown(), sw = el('button', { id: 'z-todas', className: 'lnk', 'aria-expanded': String(every), textContent: every ? 'Ver solo las que más usas' : `Ver las ${ok.length} herramientas`, onclick: () => { every = !every; drawTools(true) } })
  toolBox.replaceChildren(el('div', { className: 'hh' }, el('h2', { textContent: every ? 'Todas las herramientas' : 'Lo que más usas' }), sw), every ? columns(groups(ok)) : el('div', { className: 'tu' }, ...mine(ok).slice(0, Math.max(6, pins().length)).map(t => tool(t, true))))
  if (!ok.length) toolBox.append(el('p', { className: 'none', textContent: 'Has ocultado todas las herramientas. Puedes volver a mostrarlas en Personalizar, en el apartado Inicio.' })); if (focus) sw.focus()
}

/* ---------- las partes de Folio ---------- */
const PARTS = [
  { k: 'word', t: 'Word', d: 'Escribir y plantillas', icon: 'file-pen-line', go: [['Nuevo', 'Documento nuevo', () => app.newDoc()], ['Abrir', 'Abrir un documento', () => app.openDialog(null, 'word')]], off: ['newdoc', 'opendoc', 'templ'] },
  { k: 'excel', t: 'Excel', d: 'Cuentas y tablas', icon: 'table', go: [['Nuevo', 'Hoja nueva', () => app.newSheet()], ['Abrir', 'Abrir una hoja', () => app.openDialog(null, 'sheet')]], off: ['newsheet', 'sheettpl'] },
  { k: 'pdf', t: 'PDF', d: 'Corregir, firmar y unir', icon: 'file-text', go: [['Abrir', 'Abrir un PDF', () => app.openDialog(null, 'pdf')], ['Unir', 'Unir varios PDF', () => T.runTool('merge')], ['Foto', 'Pasar la foto de un papel a PDF', () => T.runTool('papel')]], off: [] }
]
/** Un módulo sale igual que Word o Excel. En su modulo.json: "color", y "corto" en las acciones que quiera enseñar en la tarjeta */
const partOf = m => { const L = m.acciones || [], go = L.filter(a => a.corto).slice(0, 2); return { k: 'm-' + m.id, mod: m, t: m.nombre, d: m.descripcion || '', icon: m.icono, color: /^#[\da-f]{6}$/i.test(m.color || '') ? m.color : '', go: go.map(a => [a.corto, a.titulo, () => Md.open(m.id, a.clave)]), more: L.length > go.length } }
let cardBox, tray, part = null
const opens = k => { part = part === k ? null : k; drawTray() }
function drawTray() {
  for (const c of cardBox.children) { const on = c.k === part, b = $('.mas', c); c.classList.toggle('on', on); if (b) { b.setAttribute('aria-expanded', String(on)); b.lastElementChild.replaceWith(el('span', { html: ic(on ? 'chevron-up' : 'chevron-down') })) } }
  const p = [...PARTS, ...Md.conTarjeta().map(partOf)].find(x => x.k === part); tray.hidden = !p; if (!p) return tray.replaceChildren()
  const h = t => el('h2', { textContent: t }), title = h('Todo lo de ' + p.t)
  if (p.mod) return tray.replaceChildren(el('div', {}, title, el('div', { className: 'hg' }, ...[p.mod, ...Md.hijos(p.mod)].flatMap(m => (m.acciones || []).map(a => [m, a])).map(([m, a]) => el('button', { className: 'tool', html: ic(a.icono || m.icono), onclick: again(() => Md.open(m.id, a.clave)) }, el('span', {}, el('b', { textContent: a.titulo }), el('small', { textContent: a.descripcion || '' })))))))
  const l = shown().filter(t => isIn[p.k](t) && !p.off.includes(t.key)), tpl = el('div', { className: 'tpls' })
  tray.replaceChildren(el('div', {}, title, !l.length ? el('p', { className: 'none', textContent: 'Has ocultado todas las de este grupo. Puedes volver a mostrarlas en Personalizar, en el apartado Inicio.' }) : p.k === 'pdf' ? columns(groups(l)) : el('div', { className: 'hg' }, ...l.map(t => tool(t, true)))),
    p.k === 'pdf' ? '' : el('div', { className: 'side' }, el('div', { className: 'hh' }, h('Con algo hecho'), p.k === 'word' ? el('button', { className: 'lnk', textContent: 'Gestionar', title: 'Cambiar, borrar o añadir plantillas de Word', onclick: again(() => app.templates()) }) : null), tpl))
  if (p.k !== 'pdf') drawTemplates(tpl, p.k)
}
function card(p) {
  const avisan = p.mod ? [p.mod, ...Md.hijos(p.mod)].filter(m => m.avisa) : [], note = avisan.length ? el('em', { hidden: true }) : null, small = el('small', { textContent: p.d }), dp = el('span', { className: 'dp', html: ic(p.icon) }); if (p.color) dp.style.setProperty('--k', p.color)
  const main = p.mod ? again(() => Md.open(p.mod.id)) : () => opens(p.k)
  const c = el('div', { className: 'cd ' + (p.mod ? 'mdk' : p.k), onclick: e => { if (!e.target.closest('button')) main() } },
    el('button', { className: 'cab', onclick: main, title: p.mod ? 'Abrir ' + p.t : 'Todo lo de ' + p.t }, dp, el('span', {}, el('b', { textContent: p.t }), small, note)),
    el('div', { className: 'ac' }, ...p.go.map(([t, d, fn]) => el('button', { textContent: t, title: d, 'aria-label': d, onclick: again(fn) })), !p.mod || p.more ? el('button', { id: 'z-' + p.k, className: 'mas', 'aria-expanded': 'false', 'aria-controls': 'tray', 'aria-label': 'Más de ' + p.t, onclick: () => opens(p.k) }, 'Más', el('span')) : null))
  c.k = p.k; for (const m of avisan) Md.notice(m.id).then(x => { if (x && note.hidden) { note.textContent = x; note.hidden = false; small.hidden = true } }).catch(e => console.error(e))
  return c
}

/* ---------- miniaturas ---------- */
const W = 420, sheetOf = d => {
  const total = Math.min(400, Math.max(280, d.cols.reduce((a, b) => a + b, 0)))
  const e = el('div', { className: 'mp mx', style: { width: total + 'px' } }); e.w = total
  for (const r of d.rows) { if (!r.h) continue; let skip = 0; e.append(el('div', { className: 'mr' + (d.grid ? '' : ' ng'), style: { height: r.h + 'px' } }, ...r.c.map((c, i) => { if (skip > 0) { skip -= d.cols[i]; if (skip > -1) return null } if (c?.w) skip = c.w - d.cols[i]; return d.cols[i] ? el('div', { style: { width: (c?.w || d.cols[i]) + 'px', background: c?.bg || '', color: c?.c || '', fontWeight: c?.b ? 700 : '', fontSize: (c?.s || 11) * 4 / 3 + 'px', textAlign: c?.a || '' } }, el('span', { textContent: c?.t || '' })) : null }))) }
  return e
}
const docOf = d => {
  const e = el('div', { className: 'mp mw', style: { width: d.w + 'px', padding: `${d.mt}px ${d.m}px 0` } }); e.w = d.w
  const p = x => el('div', { style: { fontSize: x.s + 'px', fontWeight: x.b ? 700 : '', color: x.c || '', textAlign: { center: 'center', right: 'right', end: 'right', both: 'justify' }[x.a] || '' }, textContent: x.t || '\u00a0' })
  e.append(...d.p.map(x => x.row ? el('div', { className: 'mt' }, ...x.row.map(p)) : p(x))); return e
}
const cache = new Map()
function put(box, d) {
  if (!d || !d.kind) return
  if (d.kind === 'lock') return box.replaceChildren(el('div', { className: 'tk', html: ic('lock') }))
  const e = d.kind === 'img' ? el('img', { src: d.src, alt: '', draggable: false }) : d.kind === 'sheet' ? sheetOf(d) : docOf(d); box.replaceChildren(e)
  const z = d.kind === 'sheet' ? 1 : 1.24, x = -box.clientWidth * (z - 1) / 2 // las hojas de papel se acercan un poco: los márgenes no dicen nada
  if (e.w) e.style.transform = `translateX(${x}px) scale(${box.clientWidth * z / e.w})`; else Object.assign(e.style, { width: z * 100 + '%', marginLeft: x + 'px' })
}
let turn = 0
async function thumbs(cards) {
  const me = ++turn; for (const [r, box] of cards) { const id = r.path + r.at; if (cache.has(id)) { put(box, cache.get(id)); continue } }
  for (const [r, box] of cards) { const id = r.path + r.at; if (cache.has(id)) continue; const d = await call('thumb', r.path).catch(() => null); cache.set(id, d); if (me !== turn) return; if (box.isConnected) try { put(box, d) } catch (e) { console.error(e) } }
}

/* ---------- recientes ---------- */
const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), ago = at => { if (!at) return ''; const d = new Date(at), n = Math.round((day(new Date()) - day(d)) / 864e5), h = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); return n <= 0 ? 'Hoy, ' + h : n === 1 ? 'Ayer, ' + h : n < 7 ? `Hace ${n} días` : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) }
let recBox, open = false
function drawRecents() {
  const L = [...S.recents].sort((a, b) => (b.pin || 0) - (a.pin || 0) || b.at - a.at), w = recBox.clientWidth || 900, per = Math.max(2, Math.floor((w + 12) / 164)), fit = L.length > per - 1 ? per : L.length, seen = open ? L : L.slice(0, fit < per ? fit : per - 1), cards = []
  const card = r => {
    const k = type(r.path), box = el('div', { className: 'pth', html: `<div class="tk">${ic(k === 'excel' ? 'table' : k === 'foto' ? 'image' : 'file-text')}</div>` }); cards.push([r, box])
    const more = el('button', { className: 'mini', title: 'Más opciones', 'aria-label': 'Más opciones de ' + base(r.path), 'aria-haspopup': 'menu', html: ic('chevron-down') })
    more.onclick = e => { e.stopPropagation(); menu(more, [{ icon: r.pin ? 'pin-off' : 'pin', t: r.pin ? 'Dejar de fijar' : 'Fijar al principio', run: async () => { S.recents = await call('recentPin', r.path); drawRecents() } }, { icon: 'folder-open', t: 'Ver en su carpeta', run: () => call('reveal', r.path) }, { icon: 'x', t: 'Quitar de esta lista', run: async () => { S.recents = await call('forget', r.path); drawRecents() } }]) }
    return el('div', { className: 'rc' + (r.pin ? ' pinned' : '') }, el('button', { className: 'rec', title: r.path, onclick: again(() => app.openFiles([r.path])) }, box, el('span', { className: 'rn', html: badge(k) }, el('b', { textContent: stem(r.path) })), el('small', { textContent: ago(r.at) })), r.pin ? el('span', { className: 'pd', title: 'Fijado', html: ic('pin') }) : null, more)
  }
  const drop = el('button', { className: 'dz', html: ic('download'), onclick: again(() => app.openDialog()) }, el('b', { textContent: L.length ? 'Suelta aquí un archivo' : 'Suelta aquí tu primer archivo' }), el('small', { textContent: L.length ? 'O pulsa para buscarlo' : 'Word, Excel, PDF o fotos. También puedes pulsar para buscarlo.' }))
  const hid = L.length - (open ? 0 : seen.length)
  recBox.replaceChildren(el('div', { className: 'hh' }, el('h2', { textContent: L.length ? 'Sigue por donde ibas' : 'Empieza por aquí' }), (open ? L.length >= per : hid > 0) ? el('button', { className: 'lnk', textContent: open ? 'Ver menos' : `Ver los ${L.length}`, onclick: () => { open = !open; drawRecents() } }) : null), el('div', { className: 'rcs' + (L.length ? '' : ' none1'), style: { gridTemplateColumns: `repeat(${per},minmax(0,1fr))` } }, ...seen.map(card), drop))
  if (L.length) drop.style.gridColumn = `span ${Math.max(1, per - (seen.length % per))}`
  thumbs(cards)
}

/* ---------- plantillas ---------- */
export async function sheetFrom(name) { const r = await busy('Creando la hoja', async () => engine('sheetOpen', { bytes: await call('sheetTpl', name), name })); if (name === 'Mi dinero') { const m = Object.values(r.data.sheets).find(s => s.name === 'Movimientos')?.cellData[4]?.[0], d = new Date(); if (m) m.v = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 25569 } await app.openData(r.data, name + '.xlsx', null, true) }
async function drawTemplates(box, k) {
  const l = await call(k === 'excel' ? 'sheetTpls' : 'tplList').catch(() => []); if (!box.isConnected) return
  box.replaceChildren(...l.map(n => el('button', { className: 'tr1', title: k === 'excel' ? 'Abre una hoja nueva ya montada' : 'Rellena los huecos y sale el documento', html: badge(k), onclick: again(() => k === 'excel' ? sheetFrom(n) : app.template(n)) }, el('b', { textContent: n }))))
}

/* ---------- carteles: con "cartel": true en modulo.json, un módulo puede poner una tira arriba del todo ---------- */
let cartBox
async function carteles() {
  const box = cartBox, l = await Promise.all(S.mods.filter(m => m.cartel).map(async m => { try { return [m, await call('modulo', m.id, 'cartel')] } catch (e) { console.error(e); return [m] } })); if (!box?.isConnected) return
  box.replaceChildren(...l.filter(([, c]) => c).map(([m, c]) => el('div', { className: 'cartel', role: 'status' }, el('span', { className: 'cti', html: ic(m.icono) }), el('span', { className: 'ctt' }, el('b', { textContent: c.titulo }), el('small', { textContent: c.texto })), el('button', { className: 'btn pri', textContent: c.boton, onclick: again(() => Md.open(m.id)) }), el('button', { className: 'mini', title: 'Luego', 'aria-label': 'Luego', html: ic('x'), onclick: again(async () => { await call('modulo', m.id, 'luego'); await carteles() }) }))))
}
window.folio.on('modulo', x => { if (x.evento === 'cartel') carteles() })

let ro
export function draw() {
  const hm = S.theme.home; recBox = el('div', { className: 'rcb' }); toolBox = el('div', { className: 'tbx' }); cartBox = el('div'); tray = el('div', { id: 'tray', hidden: true }); cardBox = el('div', { className: 'cds' }, ...[...PARTS, ...Md.conTarjeta().map(partOf)].map(card))
  $('#home').replaceChildren(el('div', { className: 'panel tools' },
    hm.title || hm.text ? el('div', { className: 'start' }, hm.title ? el('h1', { textContent: hm.title }) : null, hm.text ? el('p', { textContent: hm.text }) : null) : '',
    el('div', { className: 'itop' }, el('button', { className: 'ask', html: ic('search') + '<span>Escribe qué quieres hacer, o algo que ponga en tus documentos</span><kbd>Ctrl K</kbd>', onclick: again(() => app.palette()) }), el('button', { className: 'btn', html: ic('folder-open') + 'Abrir archivo', onclick: again(() => app.openDialog()) }),
      S.icon ? el('button', { className: 'btn', html: ic('plus') + 'Crear icono en el escritorio', onclick: again(async () => { await call('shortcut'); S.icon = false; draw(); toast('Icono creado. Ya puedes abrir Folio desde el escritorio.', { ms: 8000 }) }) }) : null),
    cartBox, cardBox, tray, hm.recents ? recBox : '', hm.tools ? toolBox : ''))
  if (hm.recents) drawRecents(); if (hm.tools) drawTools(); drawTray(); carteles()
  ro?.disconnect(); let last = recBox.clientWidth; ro = new ResizeObserver(() => { const w = recBox.clientWidth; if (w && Math.abs(w - last) > 20) { last = w; drawRecents() } }); if (hm.recents) ro.observe(recBox)
}
