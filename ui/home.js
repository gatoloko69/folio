/* Inicio: crear, seguir por donde ibas y las herramientas por tipo de archivo */
import { $, el, ic, S, call, engine, busy, base, stem, fail, toast } from './core.js'
import * as T from './tools.js'
import { menu } from './extra.js'
import { cards } from './modulos.js'
let app; export const bind = a => { app = a }
const again = fn => (...a) => Promise.resolve(fn(...a)).catch(fail)
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
export const type = p => /\.pdf$/i.test(p) ? 'pdf' : /\.(xls[xm]?|ods|csv|tsv)$/i.test(p) ? 'excel' : /\.(png|jpe?g|jfif|webp|avif|bmp|gif|tiff?|foliofoto)$/i.test(p) ? 'foto' : 'word'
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
    el('button', { className: 'mini', title: on ? 'Quitar de Las tuyas' : 'Fijar en Las tuyas', 'aria-label': `${on ? 'Quitar' : 'Fijar'} ${t.t}`, 'aria-pressed': String(on), html: ic(on ? 'pin-off' : 'pin'), onclick: () => { store.set('fijas', on ? pins().filter(k => k !== t.key) : [...pins(), t.key]); drawTools(); if (!on) toast(`«${t.t}» está ahora en Las tuyas`) } }))
}
const TABS = [['tuyas', 'Las tuyas'], ['word', 'Word'], ['excel', 'Excel'], ['pdf', 'PDF'], ['todas', 'Todas']]
let toolBox
function drawTools(focus) {
  const hm = S.theme.home, ok = T.TOOLS.filter(t => !hm.hide.includes(t.key)), now = TABS.some(x => x[0] === store.get('zona')) ? store.get('zona') : 'tuyas'
  const all = [...new Set(T.TOOLS.map(t => t.g))], order = [...hm.order.filter(g => all.includes(g)), ...all.filter(g => !hm.order.includes(g))]
  const go = k => { store.set('zona', k); drawTools(true) }
  const tabs = el('div', { className: 'zs', role: 'tablist', 'aria-label': 'Herramientas' }, ...TABS.map(([k, l], i) => el('button', { role: 'tab', id: 'z-' + k, 'aria-selected': String(k === now), tabIndex: k === now ? 0 : -1, className: k === now ? 'on' : '', html: isIn[k] ? badge(k) : '', onclick: () => go(k), onkeydown: e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(TABS[(i + d + TABS.length) % TABS.length][0]) } } }, l)))
  const groups = f => order.map(g => [g, ok.filter(t => t.g === g && f(t))]).filter(x => x[1].length)
  const list = now === 'tuyas' ? el('div', { className: 'hg' }, ...mine(ok).map(t => tool(t)))
    : now === 'todas' || now === 'pdf' ? el('div', { className: 'all' }, ...groups(isIn[now] || (() => true)).map(([g, l]) => el('div', { className: 'grp' }, el('h3', { textContent: g }), ...l.map(t => tool(t, true)))))
    : el('div', { className: 'hg' }, ...groups(isIn[now]).flatMap(x => x[1]).map(t => tool(t)))
  if (!$('.tool', list)) list.append(el('p', { className: 'none', textContent: 'Has ocultado todas las de este grupo. Puedes volver a mostrarlas en Personalizar, en el apartado Inicio.' }))
  list.setAttribute('role', 'tabpanel'); list.setAttribute('aria-labelledby', 'z-' + now); toolBox.replaceChildren(tabs, list); if (focus) $('.on', tabs).focus()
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
export async function sheetFrom(name) { const r = await busy('Creando la hoja', async () => engine('sheetOpen', { bytes: await call('sheetTpl', name), name })); await app.openData(r.data, name + '.xlsx', null, true) }
async function drawTemplates(box) {
  const [d, x] = await Promise.all([call('tplList').catch(() => []), call('sheetTpls').catch(() => [])]), row = (k, n, tip, run) => el('button', { className: 'tr1', title: tip, html: badge(k), onclick: again(run) }, el('b', { textContent: n }))
  if (box.isConnected) box.replaceChildren(...x.map(n => row('excel', n, 'Abre una hoja nueva ya montada', () => sheetFrom(n))), ...d.map(n => row('word', n, 'Rellena los huecos y sale el documento', () => app.template(n))))
}

let ro
export function draw() {
  const hm = S.theme.home, door = (k, t, icon, fn) => el('button', { className: 'btn door ' + k, html: `<span class="dp">${ic(icon)}</span>`, onclick: again(fn) }, t), tpl = el('div', { className: 'tpls' })
  recBox = el('div', { className: 'rcb' }); toolBox = el('div', { className: 'tbx' })
  $('#home').replaceChildren(
    el('div', { className: 'panel start' },
      el('h1', { textContent: hm.title || '¿Qué hacemos hoy?' }), el('p', { textContent: hm.text || 'Documentos, hojas de cálculo y PDF en un mismo sitio.' }),
      el('div', { className: 'doors' }, door('word', 'Documento nuevo', 'file-pen-line', () => app.newDoc()), door('excel', 'Hoja nueva', 'table', () => app.newSheet())),
      el('div', { className: 'row' }, el('button', { className: 'btn', html: ic('folder-open') + 'Abrir archivo', onclick: again(() => app.openDialog()) }), S.icon ? el('button', { className: 'btn', html: ic('plus') + 'Crear icono en el escritorio', onclick: again(async () => { await call('shortcut'); S.icon = false; draw(); toast('Icono creado. Ya puedes cerrar la terminal y abrir Folio desde el escritorio.', { ms: 8000 }) }) }) : null),
      el('div', { className: 'hh' }, el('h2', { textContent: 'Empieza con algo hecho' }), el('button', { className: 'lnk', textContent: 'Gestionar', title: 'Cambiar, borrar o añadir plantillas de Word', onclick: again(() => app.templates()) })), tpl),
    el('div', { className: 'panel tools' },
      el('button', { className: 'ask', html: ic('search') + '<span>Escribe lo que quieres hacer: «firmar», «unir excel», «gastos»…</span><kbd>Ctrl K</kbd>', onclick: again(() => app.palette()) }),
      cards(), hm.recents ? recBox : '', hm.tools ? toolBox : ''))
  if (hm.recents) drawRecents(); if (hm.tools) drawTools(); drawTemplates(tpl)
  ro?.disconnect(); let last = recBox.clientWidth; ro = new ResizeObserver(() => { const w = recBox.clientWidth; if (w && Math.abs(w - last) > 20) { last = w; drawRecents() } }); if (hm.recents) ro.observe(recBox)
}
