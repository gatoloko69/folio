/* La barra de Excel: lo de cada día a la vista y lo demás, con su nombre, en «Más». Las órdenes las cumple el motor de la hoja */
import { $, el, ic, S, fail } from './core.js'
const F = 'formula-ui.operation.insert-function.', C = 'sheet.command.'
/* [orden del motor, icono, nombre]. La prueba «barra-excel» avisa si el motor trae una herramienta que no está aquí */
export const TODAS = [
  [['Letra', [[C + 'set-range-font-family', 'type', 'Tipo de letra'], [C + 'set-range-fontsize', 'a-large-small', 'Tamaño'], [C + 'set-range-font-increase', 'a-arrow-up', 'Más grande'], [C + 'set-range-font-decrease', 'a-arrow-down', 'Más pequeña'], [C + 'set-range-bold', 'bold', 'Negrita'], [C + 'set-range-italic', 'italic', 'Cursiva'], [C + 'set-range-underline', 'underline', 'Subrayado'], [C + 'set-range-stroke', 'strikethrough', 'Tachado'], [C + 'set-range-text-color', 'baseline', 'Color de letra']]]],
  [['Celda', [[C + 'set-background-color', 'paint-bucket', 'Color de fondo'], [C + 'set-border-basic', 'grid-2x2', 'Bordes'], [C + 'set-horizontal-text-align', 'text-align-start', 'Alinear a los lados'], [C + 'set-vertical-text-align', 'align-vertical-justify-center', 'Alinear arriba o abajo'], [C + 'set-text-wrap', 'wrap-text', 'Partir texto largo'], [C + 'set-shrink-to-fit', 'shrink', 'Reducir para que quepa'], [C + 'set-text-rotation', 'rotate-cw-square', 'Girar texto'], [C + 'add-worksheet-merge', 'table-cells-merge', 'Combinar celdas'], ['sheet.menu.paste', 'clipboard-paste', 'Pegar'], ['ui.operation.activate-format-painter', 'paintbrush', 'Copiar formato'], ['ui.command.clear-formatting', 'eraser', 'Borrar formato']]]],
  [['Números', [['sheet.operation.open.numfmt.panel', 'hash', 'Formato de número'], [C + 'numfmt.set.currency', 'euro', 'Euros'], [C + 'numfmt.set.percent', 'percent', 'Porcentaje'], [C + 'numfmt.add.decimal.command', 'decimals-arrow-right', 'Más decimales'], [C + 'numfmt.subtract.decimal.command', 'decimals-arrow-left', 'Menos decimales']]],
    ['Insertar', [['sheet.operation.insert-hyper-link-toolbar', 'link', 'Enlace'], ['data-validation.command.insert-quick-rule', 'square-check', 'Casilla'], ['sheet.menu.quick-dropdown', 'list', 'Lista desplegable'], ['sheet.menu.quick-date', 'calendar', 'Fecha'], [C + 'add-data-bar-conditional-rule', 'chart-bar-decreasing', 'Barras en la celda'], [C + 'add-icon-set-conditional-rule', 'traffic-cone', 'Iconos por valor']]]],
  [['Datos', [['sheet.menu.sheets-sort', 'arrow-down-a-z', 'Ordenar'], [C + 'smart-toggle-filter', 'funnel', 'Filtrar'], ['sheet.menu.data-validation', 'shield-check', 'Reglas de escritura'], ['sheet.operation.open.conditional.formatting.panel', 'palette', 'Colores por valor'], ['ui.operation.open-find-dialog', 'replace', 'Buscar y reemplazar'], [C + 'add-range-protection-from-toolbar', 'lock', 'Proteger celdas']]],
    ['Ver', [['sheet.toolbar.sheet-frozen', 'snowflake', 'Fijar filas y columnas'], ['sheet.menu.zoom-ratio', 'zoom-in', 'Zoom'], [C + 'toggle-gridlines', 'grid-3x3', 'Líneas de la hoja'], ['base-ui.operation.toggle-fullscreen', 'maximize', 'Pantalla completa'], ['base-ui.operation.toggle-shortcut-panel', 'keyboard', 'Atajos de teclado'], ['ui.operation.open-feature-search', 'search', 'Buscar una herramienta']]]],
  [['Fórmulas por tema', [[F + 'common', 'star', 'Las más usadas'], [F + 'financial', 'banknote', 'Dinero'], [F + 'logical', 'split', 'Lógica'], [F + 'text', 'text-initial', 'Texto'], [F + 'date', 'calendar-clock', 'Fecha y hora'], [F + 'lookup', 'book-search', 'Buscar datos'], [F + 'math', 'sigma', 'Matemáticas'], [F + 'statistical', 'chart-spline', 'Estadística'], [F + 'engineering', 'wrench', 'Ingeniería'], [F + 'information', 'info', 'Información'], [F + 'database', 'database', 'Base de datos'], ['sheets-formula-ui.operation.calculation-options', 'calculator', 'Cuándo se calcula']]]]
]
const see = (t, id) => { try { return api(t).tool.state(id) } catch { return { off: true } } } // una herramienta que falte no puede tumbar la barra entera
const api = t => t.frame.contentWindow.FolioHoja, done = t => { if (t === S.cur) { api(t).focus(); draw(t) } }
const go = (t, id, n, v) => Promise.resolve(api(t).tool.run(id, n, v)).then(() => done(t)).catch(fail)
/* ---------- ventanitas: una sobre otra, como un menú con sus apartados ---------- */
let pops = []
const shut = (n = 0) => { for (const p of pops.splice(n)) { p.box.remove(); p.btn.setAttribute('aria-expanded', 'false') } if (!pops.length) { removeEventListener('pointerdown', out, true); removeEventListener('keydown', keys, true); removeEventListener('blur', gone) } }
export const closeAll = () => shut()
const gone = () => shut(), out = e => { if (pops.some(p => p.btn.contains(e.target))) return; const n = pops.findLastIndex(p => p.box.contains(e.target)); shut(n + 1) }
const keys = e => {
  const p = pops.at(-1), l = [...p.box.querySelectorAll('button:not(:disabled),input,select')], n = l.indexOf(document.activeElement); if (['INPUT', 'SELECT'].includes(document.activeElement?.tagName) && e.key !== 'Escape') return
  const stop = () => { e.preventDefault(); e.stopPropagation() }, near = side => { const a = document.activeElement.getBoundingClientRect(); return l.map(b => [b, b.getBoundingClientRect()]).filter(([, r]) => side * (r.left - a.left) > 20).sort(([, r], [, s]) => Math.abs(r.left - a.left) * 9 + Math.abs(r.top - a.top) - Math.abs(s.left - a.left) * 9 - Math.abs(s.top - a.top))[0]?.[0] }
  if (e.key === 'Escape') { stop(); const b = p.btn; shut(pops.length - 1); if (pops.length) b.focus(); else if (S.cur?.kind === 'sheet') api(S.cur).focus() }
  else if (e.key === 'Tab') shut()
  else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { stop(); l[e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (n + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus() }
  else if (e.key === 'ArrowRight') { stop(); if (document.activeElement.classList.contains('xsub')) document.activeElement.click(); else near(1)?.focus() }
  else if (e.key === 'ArrowLeft') { stop(); if (pops.length > 1) { const b = p.btn; shut(pops.length - 1); b.focus() } else near(-1)?.focus() }
}
function pop(btn, body, cls = '') {
  const lv = pops.findIndex(p => p.box.contains(btn)) + 1; if (pops[lv]?.btn === btn) return shut(lv); shut(lv)
  const box = el('div', { className: 'menu xpop ' + cls, role: 'menu', tabIndex: -1 }, ...body); if (lv) box.style.maxHeight = innerHeight - 16 + 'px'; document.body.append(box)
  const z = innerWidth / document.documentElement.clientWidth || 1, r = btn.getBoundingClientRect(), W = box.offsetWidth, H = box.offsetHeight, w = innerWidth, h = innerHeight
  let x = r.left / z, y = r.bottom + 5; if (lv) { x = r.right / z + 4; if (x + W > w - 8) x = r.left / z - W - 4; y = r.top - 5 } else if (cls === 'xall') x = r.right / z - W
  Object.assign(box.style, { left: Math.max(8, Math.min(x, w - W - 8)) + 'px', top: Math.max(8, Math.min(y, Math.max(lv ? 8 : y, h - H - 8))) + 'px', ...(lv ? {} : { maxHeight: h - y - 8 + 'px' }) })
  if (!pops.length) { addEventListener('pointerdown', out, true); addEventListener('keydown', keys, true); addEventListener('blur', gone) }
  pops.push({ btn, box }); btn.setAttribute('aria-expanded', 'true'); (box.querySelector('button.on,button:not(:disabled)') || box).focus({ focusVisible: false }); box.querySelector('button.on')?.scrollIntoView({ block: 'nearest' })
}
const row = (label, { icon, on, off, run, note, sub, title } = {}) => { const b = el('button', { role: 'menuitem', className: (on ? 'on' : '') + (sub ? ' xsub' : ''), disabled: !!off, title: title || '' }, el('span', { textContent: label }), note ? el('small', { textContent: note }) : null); if (icon) b.insertAdjacentHTML('afterbegin', ic(icon)); if (sub) b.insertAdjacentHTML('beforeend', ic('chevron-right')); b.onclick = () => { if (sub) return sub(b); shut(); run() }; return b }
/* ---------- lo que se elige con algo más que una lista ---------- */
const TONES = ['#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#efefef', '#ffffff', '#980000', '#e03131', '#f08c00', '#ffd43b', '#2f9e44', '#1098ad', '#1c7ed6', '#7048e8', '#f4cccc', '#ffe3e3', '#fce5cd', '#fff3bf', '#d3f9d8', '#c5f6fa', '#d0ebff', '#e5dbff', '#cc6666', '#ffa8a8', '#ffc078', '#ffe066', '#8ce99a', '#66d9e8', '#74c0fc', '#b197fc']
const swatches = (now, pick) => [el('div', { className: 'xsw' }, ...TONES.map(c => el('button', { title: c, 'aria-label': 'Color ' + c, className: String(now).toLowerCase() === c ? 'on' : '', style: { background: c }, onclick: () => pick(c) }))), (() => { const i = el('input', { type: 'color', value: /^#[\da-f]{6}$/i.test(now) ? now : '#1b6a53' }); i.onchange = () => pick(i.value); return el('label', { className: 'xother' }, i, 'Otro color') })()]
const color = (t, id, none, reset) => { const s = api(t).tool.state(id); return [row(none, { icon: 'eraser', run: () => go(t, id, reset) }), ...swatches(s.value, c => { shut(); go(t, id, null, c) })] }
const line = { type: 'all', color: '#000000', style: 1 }, EDGE = [['all', 'Todos'], ['outside', 'Por fuera'], ['inside', 'Por dentro'], ['none', 'Ninguno'], ['top', 'Arriba'], ['bottom', 'Abajo'], ['left', 'Izquierda'], ['right', 'Derecha'], ['horizontal', 'Entre filas'], ['vertical', 'Entre columnas'], ['tlbr', 'Diagonal ↘'], ['bl_tr', 'Diagonal ↗'], ['tlbc_tlmr', 'Dos diagonales ↘'], ['mltr_bctr', 'Dos diagonales ↗'], ['tlbr_tlbc_tlmr', 'Tres diagonales ↘']]
const LINES = [[1, 'Fina'], [8, 'Media'], [13, 'Gruesa'], [7, 'Doble'], [2, 'Muy fina'], [3, 'Puntos'], [4, 'Rayas'], [5, 'Raya y punto'], [6, 'Raya y dos puntos'], [9, 'Rayas medias'], [10, 'Raya y punto media'], [11, 'Raya y dos puntos media']]
const borders = t => { const s = el('select', { 'aria-label': 'Línea' }, ...LINES.map(([v, l]) => el('option', { value: v, textContent: l }))), c = el('input', { type: 'color', value: line.color, 'aria-label': 'Color de la línea' }); s.value = line.style; s.onchange = () => { line.style = +s.value }; c.onchange = () => { line.color = c.value }; return [el('div', { className: 'xln' }, s, c), el('div', { className: 'x2' }, ...EDGE.map(([k, l]) => row(l, { run: () => go(t, C + 'set-border-basic', null, { ...line, type: k }) })))] }
const PAT = [['General', null, ''], ['Texto', '@', 'Tal cual'], ['Número', '0', '1235'], ['Número con miles', '#,##0.00', '1.234,50'], ['Euros', '#,##0.00 "€"', '1.234,50 €'], ['Euros sin decimales', '#,##0 "€"', '1.235 €'], ['Contabilidad', '"€" #,##0.00_);[Red]("€"#,##0.00)', '€ 1.234,50'], ['Negativos en rojo', '#,##0.00;[Red]#,##0.00', '1.234,50'], ['Porcentaje', '0.00%', '12,50%'], ['Científico', '0.00E+00', '1,23E+03'], ['Fecha', 'dd/mm/yyyy', '31/12/2026'], ['Fecha y hora', 'dd/mm/yyyy hh:mm', '31/12/2026 18:30'], ['Hora', 'hh:mm:ss', '18:30:00'], ['Duración', '[h]:mm:ss', '26:30:00']]
const SPECIAL = {
  [C + 'set-range-font-family']: t => { const now = api(t).tool.state(C + 'set-range-font-family').value; return [...new Set([now, 'Arial', 'Calibri', ...S.fonts.map(f => f.name)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map(n => { const b = row(n, { on: n === now, run: () => go(t, C + 'set-range-font-family', null, n) }); b.firstChild.style.fontFamily = `"${n.replace(/["\\]/g, '')}"`; return b }) },
  [C + 'set-range-fontsize']: t => { const id = C + 'set-range-fontsize', now = api(t).tool.state(id).value, i = el('input', { type: 'number', min: 6, max: 400, value: now || 11, 'aria-label': 'Otro tamaño' }); i.onkeydown = e => { if (e.key === 'Enter' && +i.value) { e.preventDefault(); const v = Math.min(400, Math.max(6, +i.value)); shut(); go(t, id, null, v) } }; return [el('label', { className: 'xnum' }, 'Otro', i), ...api(t).tool.options(id).map(o => row(o.label, { on: +o.label === now, run: () => go(t, id, o.n) }))] },
  [C + 'set-range-text-color']: t => color(t, C + 'set-range-text-color', 'Color normal', 0),
  [C + 'set-background-color']: t => color(t, C + 'set-background-color', 'Sin color', 0),
  [C + 'set-border-basic']: borders,
  'sheet.operation.open.numfmt.panel': t => [...PAT.map(([l, p, ej]) => row(l, { note: ej, run: () => Promise.resolve(api(t).tool.pattern(p)).then(() => done(t)).catch(fail) })), row('Más formatos…', { icon: 'ellipsis', run: () => go(t, 'sheet.operation.open.numfmt.panel') })],
  'sheet.menu.quick-dropdown': t => [...[['Sí', 'No'], ['Sin empezar', 'En marcha', 'Terminado'], ['A', 'B', 'C']].map(l => row(l.join(' / '), { run: () => Promise.resolve(api(t).tool.list(l)).then(() => done(t)).catch(fail) })), ...options(t, 'sheet.menu.quick-dropdown')]
}
const EASY = { [C + 'set-selection-frozen']: 'Hasta la celda elegida', [C + 'set-row-frozen']: 'Hasta esta fila', [C + 'set-col-frozen']: 'Hasta esta columna', [C + 'sort-range-asc']: 'De menor a mayor, solo lo elegido', [C + 'sort-range-asc-ext']: 'De menor a mayor, toda la tabla', [C + 'sort-range-desc']: 'De mayor a menor, solo lo elegido', [C + 'sort-range-desc-ext']: 'De mayor a menor, toda la tabla' }
const options = (t, id) => api(t).tool.options(id).map(o => row(EASY[o.id] || o.label, { on: o.on, off: o.off, title: o.title, run: () => go(t, id, o.n) }))
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
const listOf = id => t => (SPECIAL[id] || (t => options(t, id)))(t)
function item(t, [id, icon, label]) {
  if (id === 'base-ui.operation.toggle-fullscreen') return row(label, { icon, on: !!document.fullscreenElement, run: () => full().catch(fail) })
  if (id === 'ui.operation.open-find-dialog') return row(label, { icon, run: () => Promise.resolve(api(t).run('find')).catch(fail) })
  const s = see(t, id); if (SPECIAL[id] || s.many) return row(label, { icon, on: s.on, off: s.off, sub: b => pop(b, listOf(id)(t)) })
  return row(label, { icon, on: s.on, off: s.off, run: () => go(t, id) })
}
const all = (t, b) => pop(b, TODAS.map(c => el('section', {}, ...c.flatMap(([h, l]) => [el('h4', { textContent: h }), ...l.map(x => item(t, x))]))), 'xall')
/* ---------- la barra ---------- */
let cur = null, soon = 0
/** Al cerrar la hoja: si no, la barra la sujeta entera en memoria */
export const forget = t => { if (cur?.t === t) cur = null }
const DAY = { [C + 'set-range-bold']: ['bold', 'Negrita'], [C + 'set-range-italic']: ['italic', 'Cursiva'], [C + 'set-range-underline']: ['underline', 'Subrayado'], [C + 'numfmt.set.currency']: ['euro', 'Euros'], [C + 'numfmt.set.percent']: ['percent', 'Porcentaje'] }
/** own: las herramientas de Folio, [icono, nombre, explicación, función] */
export function bar(t, own) {
  shut(); const keep = e => { if (t.ready) e.preventDefault() }, ready = fn => e => { if (t.ready) fn(e) } // con «keep» no se pierde lo que se esté escribiendo en la celda
  const text = ([icon, label, d, run]) => el('button', { className: 'rb xk', title: `${label}. ${d}`, html: ic(icon) + `<span class="t">${label}</span>`, onclick: ready(run) })
  const drop = (label, title, fn, cls = '', icon) => { const b = el('button', { className: 'rb drop ' + cls, title, 'aria-label': title, 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: (icon ? ic(icon) : '') + (label === null ? '' : `<span class="${cls.includes('xk') ? 't' : 'xv'}">${label}</span>`) + ic('chevron-down') }); b.onclick = ready(() => fn(b)); return b }
  const list = (id, label, title, cls, icon) => { const b = drop(label, title, b => pop(b, listOf(id)(t)), cls, icon); b.dataset.id = id; return b }
  const one = id => { const b = el('button', { className: 'rb', title: DAY[id][1], 'aria-label': DAY[id][1], html: ic(DAY[id][0]), onmousedown: keep, onclick: ready(() => go(t, id)) }); b.dataset.id = id; return b }
  const by = n => own.find(o => o[1] === n), cut = () => el('i'), box = el('div', { id: 'xbar' },
    drop('Herramientas', 'Herramientas de Folio', b => pop(b, own.map(([icon, l, d, run]) => row(l, { icon, title: d, run }))), 'xk xtools', 'zap'), text(by('Gráfico')), text(by('Fórmulas')), cut(),
    list(C + 'set-range-font-family', '', 'Tipo de letra', 'xfont'), list(C + 'set-range-fontsize', '', 'Tamaño', 'xsize'), cut(),
    one(C + 'set-range-bold'), one(C + 'set-range-italic'), one(C + 'set-range-underline'), cut(),
    list(C + 'set-range-text-color', null, 'Color de letra', 'xcol', 'baseline'), list(C + 'set-background-color', null, 'Color de fondo', 'xcol', 'paint-bucket'), list(C + 'set-border-basic', null, 'Bordes', '', 'grid-2x2'), cut(),
    list(C + 'set-horizontal-text-align', null, 'Alinear', '', 'text-align-start'), list(C + 'add-worksheet-merge', null, 'Combinar celdas', '', 'table-cells-merge'), cut(),
    list('sheet.operation.open.numfmt.panel', '', 'Formato de número', 'xnf'), one(C + 'numfmt.set.currency'), one(C + 'numfmt.set.percent'), cut(),
    drop('Más', 'Todas las herramientas de la hoja', b => all(t, b), 'xk xmore', 'ellipsis'))
  cur = { t, box }; new ResizeObserver((_, o) => box.isConnected ? fit(box) : o.disconnect()).observe($('#modes')); requestAnimationFrame(() => { draw(t); fit(box) }); return box
}
/** si no cabe todo, se va escondiendo lo que menos falta hace: siempre queda en «Más» o en «Herramientas» */
function fit(box) {
  const q = s => [...box.querySelectorAll(s)], id = i => q(`[data-id="${CSS.escape(i)}"]`), step = [() => id(C + 'add-worksheet-merge'), () => id(C + 'numfmt.set.percent'), () => id(C + 'numfmt.set.currency'), () => id('sheet.operation.open.numfmt.panel'), () => q('.xk:nth-of-type(3)>.t'), () => id(C + 'set-range-underline'), () => id(C + 'set-horizontal-text-align'), () => q('.xtools>.t'), () => id(C + 'set-border-basic'), () => id(C + 'set-range-fontsize'), () => id(C + 'set-range-font-family'), () => q('.xk:nth-of-type(2)>.t'), () => id(C + 'set-range-italic'), () => id(C + 'set-range-bold')]
  for (const e of q('.xoff')) e.classList.remove('xoff')
  const lines = () => { let last = true; const k = [...box.children]; k.forEach((e, i) => { if (e.tagName !== 'I') { if (!e.classList.contains('xoff')) last = false } else { e.classList.toggle('xoff', last); last = true } }) }; lines()
  for (const s of step) { if (box.scrollWidth <= box.clientWidth + 1) break; for (const e of s()) e.classList.add('xoff'); lines() }
}
/** la barra enseña cómo es la celda elegida */
export function draw(t) {
  if (soon || t !== S.cur) return; soon = requestAnimationFrame(() => {
    soon = 0; const { box } = cur || {}; if (cur?.t !== t || !box.isConnected || !t.ready || !api(t)?.tool) return
    for (const b of box.querySelectorAll('[data-id]')) { const s = see(t, b.dataset.id), v = b.querySelector('.xv'); b.classList.toggle('on', !!s.on); b.disabled = !!s.off; if (b.dataset.id in DAY) b.setAttribute('aria-pressed', String(!!s.on)); if (v) v.textContent = s.value ?? ''; if (b.classList.contains('xcol')) b.style.setProperty('--xc', s.value || 'transparent') }
  })
}
