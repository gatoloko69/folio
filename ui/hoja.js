/* Hoja de cálculo: cada pestaña vive en su propio marco */
import { EN_ES, toES, toEN, sameLength, esNumber, ERR } from './formulas-es.js'
import { monta } from './hoja-fotos.js'
const U = window.Uni
const shown = new Set() // fórmulas que se están enseñando traducidas
const un = {}
let api, inj, wb, fotos = null, hooks = {}, live = false, editing = false
/* ---------- español ---------- */
function spanish() {
  // nombres de función: el autocompletado y las ayudas los enseñan traducidos
  const D = inj.get(U.IDescriptionService), L = inj.get(U.LocaleService), dot = s => s.replace(/_/g, '.')
  D._descriptions.forEach(i => { const es = EN_ES.get(i.functionName); if (es && es !== i.functionName) i.aliasFunctionName = 'folio-fn.' + dot(i.functionName).replace(/\./g, '_') })
  const names = Object.fromEntries([...EN_ES].map(([a, b]) => [a.replace(/\./g, '_'), b])); L.load({ [U.LocaleType.ES_ES]: { ...L._locales?.[U.LocaleType.ES_ES], 'folio-fn': names } })
  const items = [...D._descriptions.values()]; D._functionService.clearDescriptions(); D._descriptions = new Map(items.map(i => [(EN_ES.get(i.functionName) || i.functionName).toUpperCase(), i])); D._initRegisterDescriptions()
  for (const m of ['hasFunction', 'getFunctionInfo', 'hasDescription', 'hasDefinedNameDescription', 'isFormulaDefinedName']) { const f = D[m].bind(D); D[m] = n => f(EN_ES.get(String(n).toUpperCase()) || n) }
  // mientras se escribe, el editor entiende «;» y la coma decimal
  const P = U.LexerTreeBuilder.prototype, seq = P.sequenceNodesBuilder
  P.sequenceNodesBuilder = function (f) {
    if (!f || !(editing || shown.has(f))) return seq.call(this, f); const r = seq.call(this, sameLength(f)); if (!r) return r; let at = f[0] === '=' ? 1 : 0
    return r.map(n => { const len = typeof n === 'string' ? n.length : n.token.length, t = f.slice(at, at + len); at += len; return typeof n === 'string' ? t : { ...n, token: t } })
  }
  for (const m of ['getFunctionAndParameter', 'checkIfAddBracket']) { const g = P[m]; P[m] = function (f, ...a) { return g.call(this, editing && f ? sameLength(f) : f, ...a) } }
  const I = inj.get(U.SheetInterceptorService)
  // al abrir una celda para editarla se ve en español; al salir se guarda en estándar
  const W = I.writeCellInterceptor, fetch = W.fetchThroughInterceptors.bind(W)
  W.fetchThroughInterceptors = (point, ...o) => { const f = fetch(point, ...o); return point === U.BEFORE_CELL_EDIT ? (c, x) => before(f(c, x), x) : point === U.AFTER_CELL_EDIT ? (c, x) => after(f(pre(c), x), x) : f }
  I.intercept(U.INTERCEPTOR_POINT.CELL_CONTENT, { priority: 5, displayOnly: true, handler: (c, x, next) => { const r = next(c); if (!r) return r; if (typeof r.v === 'string' && r.v[0] === '#' && ERR[r.v]) return { ...r, v: ERR[r.v] }; if (r.t === 3) return { ...r, v: +r.v || r.v === true ? 'VERDADERO' : 'FALSO', t: 1 }; if (typeof r.v === 'number' && !Number.isInteger(r.v)) return { ...r, v: short(r.v), t: 2 }; return r } })
}
const text = c => typeof c?.p?.body?.dataStream === 'string' ? c.p.body.dataStream.replace(/\r\n$/, '') : c?.v
const before = (r, x) => { if (r?.f) { const f = toES(r.f); if (shown.size > 500) shown.clear(); shown.add(f); return { ...r, f } } const raw = x.worksheet.getCellRaw(x.row, x.col); return r && raw && !raw.f && typeof raw.v === 'number' && !Number.isInteger(raw.v) && String(r.v) === String(raw.v) ? { ...r, v: String(raw.v).replace('.', ',') } : r }
const pre = c => { if (!c) return c; if (typeof c.f === 'string' && c.f) return { ...c, f: toEN(c.f) }; const s = text(c); return typeof s === 'string' && /^=./.test(s) ? { ...c, f: toEN(s), v: null, p: null } : c }
/** lo que el motor deja como texto pero en España es un número: 1.250,50 · 12,5 € · 3,5 % */
const after = (c, x) => {
  if (!c || c.f || c.t === U.CellValueType.FORCE_STRING) return c; const s = text(c); if (typeof s === 'string' && /^(verdadero|falso)$/i.test(s)) return { ...c, p: null, v: /^v/i.test(s) ? 1 : 0, t: 3 }; if (typeof s !== 'string' || !/[,€%.]/.test(s)) return c
  const n = esNumber(s), st = x.workbook.getStyles().getStyleByCell(x.worksheet.getCellRaw(x.row, x.col)), had = st?.n?.pattern; if (!n || /^@/.test(had || '')) return c
  const z = n.dec ? '.' + '0'.repeat(Math.min(6, n.dec)) : '', pattern = n.unit === '€' ? `#,##0${z} "€"` : n.unit === '%' ? `0${z}%` : n.group ? `#,##0${z}` : ''
  return { ...c, p: null, v: n.v, t: 2, ...(pattern && !had ? { s: { ...st, ...(typeof c.s === 'object' ? c.s : {}), n: { pattern } } } : {}) }
}
const short = v => { const a = Math.abs(v); return (a >= 1e15 || a < 1e-9 ? v.toExponential(5) : String(+v.toPrecision(11))).replace('.', ',') }
/* ---------- abrir ---------- */
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, '0')).join('')
const theme = c => { const s = { 50: .92, 100: .84, 200: .68, 300: .48, 400: .24, 500: .1, 600: 0 }, p = {}; for (const [k, v] of Object.entries(s)) p[k] = mix(c, '#ffffff', v); for (const [k, v] of [[700, .16], [800, .3], [900, .44]]) p[k] = mix(c, '#000000', v); return { ...U.defaultTheme, primary: p } }
/* ---------- leer y escribir ---------- */
const sheetOf = n => n ? wb.getSheetBySheetId(n) || wb.getSheetByName(n) : wb.getActiveSheet()
const styleOf = c => typeof c?.s === 'string' ? wb.getWorkbook().getStyles().get(c.s) : c?.s
const cellAt = (ws, r, c) => { const x = ws.getSheet().getCellRaw(r, c); return x ? { v: x.p && x.v === undefined ? text(x) : x.v ?? null, f: x.f || (x.si ? ws.getRange(r, c).getFormula() : undefined), t: x.t, pat: styleOf(x)?.n?.pattern } : { v: null } }
const full = c => !!c && ((c.v ?? '') !== '' || !!c.f)
const block = (ws, r) => { const out = []; for (let i = r.startRow; i <= r.endRow; i++) { const l = []; for (let j = r.startColumn; j <= r.endColumn; j++) l.push(cellAt(ws, i, j)); out.push(l) } return { sheet: ws.getSheetName(), id: ws.getSheetId(), ...r, cells: out } }
/** la tabla que rodea a la celda activa, o lo que esté seleccionado */
function region(ws, sel) {
  const m = ws.getSheet(), R = m.getRowCount(), C = m.getColumnCount(), q = (r, c) => r >= 0 && c >= 0 && r < R && c < C && full(m.getCellRaw(r, c)); let { startRow: a, endRow: b, startColumn: x, endColumn: y } = sel
  a = Math.max(0, a || 0); x = Math.max(0, x || 0); b = Math.min(R - 1, Number.isFinite(b) ? b : R - 1); y = Math.min(C - 1, Number.isFinite(y) ? y : C - 1)
  if (a === b && x === y || sel.rangeType === 2 && false) { for (let go = true; go;) { go = false; const any = (r0, r1, c0, c1) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (q(r, c)) return true; return false }; if (any(a - 1, a - 1, x - 1, y + 1)) { a--; go = true } if (any(b + 1, b + 1, x - 1, y + 1)) { b++; go = true } if (any(a, b, x - 1, x - 1)) { x--; go = true } if (any(a, b, y + 1, y + 1)) { y++; go = true } } }
  const l = ws.getLastRow(), k = ws.getLastColumn(); b = Math.min(b, Math.max(a, l)); y = Math.min(y, Math.max(x, k)); const row = r => { for (let c = x; c <= y; c++) if (q(r, c)) return true }, colm = c => { for (let r = a; r <= b; r++) if (q(r, c)) return true }
  while (a < b && !row(a)) a++; while (b > a && !row(b)) b--; while (x < y && !colm(x)) x++; while (y > x && !colm(y)) y--; return { startRow: a, endRow: b, startColumn: x, endColumn: y }
}
const cmd = (id, p) => inj.get(U.ICommandService).executeCommand(id, p)
const cellOut = (v, pat, old) => ({ ...(typeof v === 'string' && v[0] === '=' ? { f: v, v: null } : { v: v ?? null, f: null, t: typeof v === 'number' ? 2 : 1 }), p: null, ...(pat ? { s: { ...old, n: { pattern: pat } } } : {}) })
// la primera vez el motor prepara la búsqueda sin enseñar el cuadro: se le pide de nuevo
const find = async () => { for (let i = 0; i < 4; i++) { await cmd('ui.operation.open-find-dialog'); await new Promise(k => setTimeout(k, 180)); if (document.querySelector('[role=dialog] input')) return } }
/* ---------- herramientas del motor: la barra de Folio (ui/barra.js) las pide por su nombre ---------- */
const depOf = name => { for (let i = inj; i; i = i.parent) for (const c of [i.dependencyCollection, i.resolvedDependencyCollection]) for (const m of Object.values(c || {})) if (m instanceof Map) for (const k of m.keys()) if (String(k.decoratorName || k.name || k) === name) return inj.get(k); throw new Error('No está ' + name) }
const peek = o => { let v; o?.subscribe?.(x => { v = x }).unsubscribe(); return v }, val = o => o?.subscribe ? peek(o) : o
let TL = null
const tools = () => { if (TL) return TL; TL = new Map(); const walk = l => { for (const x of l) if (x.item) { if (!/^docs?\b|^Doc/.test(x.item.id)) TL.set(x.item.id, { ...x.item, kids: (x.children || []).map(k => k.item).filter(Boolean) }) } else walk(x.children || []) }; walk(depOf('univer.menu-manager-service').getMenuByPositionKey('ribbon')); return TL }
// el motor las va añadiendo mientras carga: si falta una, se vuelve a mirar
const toolOf = id => { let i = tools().get(id); if (!i) { TL = null; i = tools().get(id) } if (!i) throw new Error('No está la herramienta ' + id); return i }
const say = l => { const s = typeof l === 'string' ? l : l?.name || ''; return EN_ES.get(s) || inj.get(U.LocaleService).t(s) }
/** todo lo que se puede elegir dentro de una herramienta: [{ id, label, on, off, item }] */
const choices = i => {
  const v = peek(i.value$), sel = (val(i.selections) || []).filter(o => typeof o.label === 'string' || o.label && o.label.hoverable !== false), fn = i.commandId === 'formula-ui.operation.insert-function', main = i.type === 2 && !i.selections && i.kids.length ? [{ id: i.id, label: peek(i.activated$) ? 'Quitar filtro' : 'Poner filtro', cmd: i.commandId || i.id }] : i.subId ? [{ id: i.id, label: 'Una vez', cmd: i.id }, { id: i.subId, label: 'Varias veces', cmd: i.subId }] : []
  return [...main, ...sel.map(o => ({ id: o.id || i.id, label: say(o.label), on: i.type === 1 && v !== undefined && o.value === v, off: o.disabled, cmd: o.id || i.selectionsCommandId || i.commandId || i.id, args: (typeof o.params === 'function' ? o.params(o.value) : o.params) ?? { value: fn ? EN_ES.get(o.value) || o.value : o.value }, title: fn ? about(o.value) : '' })), ...i.kids.filter(k => !peek(k.hidden$)).map(k => ({ id: k.id, label: say(k.title || k.tooltip), on: peek(k.activated$), off: peek(k.disabled$), cmd: k.commandId || k.id, args: typeof k.params === 'function' ? k.params() : k.params }))]
}
const about = n => { try { const t = inj.get(U.IDescriptionService).getFunctionInfo(n)?.abstract; return t ? inj.get(U.LocaleService).t(t) : '' } catch { return '' } }
const tool = {
  ids: () => { TL = null; return [...tools().keys()] },
  state: id => { const i = toolOf(id), v = peek(i.value$); return { on: !!peek(i.activated$), off: !!peek(i.disabled$), value: typeof v === 'string' && /^[a-z-]+\.[\w.-]+$/i.test(v) ? say(v) : v, many: !!(i.kids.length || i.subId || (val(i.selections) || []).length) } },
  options: id => choices(toolOf(id)).map(({ id, label, on, off, title }, n) => ({ n, id, label, on: !!on, off: !!off, title })),
  /** n: cuál de las opciones; v: un valor suelto, como un color */
  run: (id, n, v) => { const i = toolOf(id); window.focus(); if (n !== null && n !== undefined) { const o = choices(i)[n]; return cmd(o.cmd, o.args) } return cmd(i.commandId || i.id, v !== undefined ? { value: v } : typeof i.params === 'function' ? i.params() : i.params) },
  list: l => cmd('data-validation.command.insert-quick-rule', { rule: { type: 'list', formula1: JSON.stringify(l), formula2: '', renderMode: 2 } }),
  pattern: p => { const ws = sheetOf(), values = []; for (const g of wb.getActiveSheet().getSelection()?.getActiveRangeList() || []) { const { startRow: a, endRow: b, startColumn: x, endColumn: y } = g.getRange(); for (let r = Math.max(0, a || 0); r <= Math.min(Number.isFinite(b) ? b : 1e9, ws.getMaxRows() - 1); r++) for (let c = Math.max(0, x || 0); c <= Math.min(Number.isFinite(y) ? y : 1e9, ws.getMaxColumns() - 1); c++) values.push({ row: r, col: c, ...(p ? { pattern: p } : {}) }) } return cmd('sheet.command.numfmt.set.numfmt', { values }) }
}
// El motor oscurece menús y celdas a la vez. Aquí solo se oscurecen los menús: el color del folio lo pone Folio, igual que en Word y PDF
let night = false; const html = document.documentElement, tint = () => { if (html.classList.contains('univer-dark') !== night) html.classList.toggle('univer-dark', night) }
new MutationObserver(tint).observe(html, { attributes: true, attributeFilter: ['class'] })
/* el color del tema, también con la hoja ya abierta */
let puesto; const color = c => { if (api && c && c !== puesto) api.setTheme(theme(puesto = c)) }
const dark = v => { night = !!v; tint() }
window.FolioHoja = {
  async open(data, h = {}) {
    hooks = h; dark(h.dark); const r = U.createUniver({ locale: U.LocaleType.ES_ES, locales: { [U.LocaleType.ES_ES]: U.locale }, theme: theme(puesto = h.accent || '#1b6a53'), darkMode: false, presets: U.presets({ container: 'h', ribbonType: 'classic' }) })
    api = r.univerAPI; inj = r.univer.__getInjector()
    wb = api.createWorkbook(data); spanish(); wb.setNumfmtLocal?.('es')
    try { fotos = monta({ U, inj, wb, base: data.custom?.base, pide: p => hooks.foto?.(p), vieja: n => live && hooks.vieja?.(n), avisa: (n, que) => live && hooks.dinamica?.(n, que) }) } catch (e) { console.error('Fotos:', e) } // sin ellas la hoja se usa igual
    const E = api.Event; api.addEvent(E.SheetEditStarted, () => { editing = true }); api.addEvent(E.SheetEditEnded, () => { editing = false })
    const skip = /selection|scroll|zoom|hover|pointer|activate|editor|operation|formula-calculation|set-formula|other-formula|array-formula|image-formula|feature-calculation|cell-edit|doc\./i
    api.addEvent(E.CommandExecuted, c => { if (live && c.type === 2 && !c.options?.fromFormula && !skip.test(c.id)) hooks.dirty?.(c.id) })
    inj.get(U.IUndoRedoService).undoRedoStatus$.subscribe(s => { un.undo = s.undos > 0; un.redo = s.redos > 0; hooks.state?.() })
    api.addEvent(E.SelectionChanged, () => hooks.select?.()); api.addEvent(E.CommandExecuted, c => { if (live && c.type === 2) hooks.change?.(c.id, c.params) })
    await new Promise(k => setTimeout(k, 300)); live = true
  },
  /** la tabla, saltando hasta dos filas vacías si debajo siguen los datos en las mismas columnas */
  whole() { const sel = wb.getActiveRange()?.getRange(), ws = sheetOf(), r = region(ws, sel || { startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 }); if (sel && (sel.startRow !== sel.endRow || sel.startColumn !== sel.endColumn)) return block(ws, r); for (let go = true; go;) { go = false; for (let k = 2; k <= 3 && !go; k++) { let at = null; for (let c = r.startColumn; c <= r.endColumn && at === null; c++) if (full(ws.getSheet().getCellRaw(r.endRow + k, c))) at = c; if (at === null) continue; const n = region(ws, { startRow: r.endRow + k, endRow: r.endRow + k, startColumn: at, endColumn: at }); if (n.startColumn < r.startColumn || n.endColumn > r.endColumn || n.endRow <= r.endRow) break; r.endRow = n.endRow; go = true } } return block(ws, r) },
  region(ref) { const ws = sheetOf(ref?.sheet), sel = ref || wb.getActiveRange()?.getRange() || { startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 }; return block(ws, region(ws, sel)) },
  grid(name) { const ws = sheetOf(name), l = ws.getLastRow(), c = ws.getLastColumn(); return block(ws, { startRow: 0, endRow: Math.max(0, l), startColumn: 0, endColumn: Math.max(0, c) }) },
  exact(ref) { const ws = sheetOf(ref.sheet); return ws ? block(ws, { startRow: ref.startRow, endRow: Math.min(ref.endRow, ws.getMaxRows() - 1), startColumn: ref.startColumn, endColumn: Math.min(ref.endColumn, ws.getMaxColumns() - 1) }) : null },
  names: () => wb.getSheets().map(s => s.getSheetName()), active: () => { const r = wb.getActiveRange()?.getRange(); return { sheet: wb.getActiveSheet().getSheetName(), ...(r || { startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 }) } },
  /** list: [[fila, columna, valor, formato]] en un solo paso de deshacer */
  async put(name, list) { if (!list.length) return; const ws = sheetOf(name), value = {}; let r1 = 0, c1 = 0; for (const [r, c, v, pat] of list) { (value[r] ||= {})[c] = cellOut(v, pat, pat && styleOf(ws.getSheet().getCellRaw(r, c))); r1 = Math.max(r1, r); c1 = Math.max(c1, c) } if (c1 >= ws.getMaxColumns()) ws.setColumnCount(c1 + 6); if (r1 >= ws.getMaxRows()) ws.setRowCount(r1 + 20); const r0 = Math.min(...list.map(x => x[0])), c0 = Math.min(...list.map(x => x[1])); await cmd('sheet.command.set-range-values', { unitId: wb.getId(), subUnitId: ws.getSheetId(), range: { startRow: r0, endRow: r1, startColumn: c0, endColumn: c1 }, value }) },
  drop(name, rows) { if (rows.length) sheetOf(name).deleteRowsByPoints(rows) },
  add(name, sheet) { const used = this.names().map(n => n.toLowerCase()); let n = name.slice(0, 28), i = 2; while (used.includes(n.toLowerCase())) n = `${name.slice(0, 25)} ${i++}`; const ws = wb.insertSheet(n, { sheet }); ws.activate(); return n },
  goto(r) { const ws = sheetOf(r.sheet); ws.activate(); const g = ws.getRange(r.startRow, r.startColumn, (r.endRow ?? r.startRow) - r.startRow + 1, (r.endColumn ?? r.startColumn) - r.startColumn + 1); g.activate(); try { ws.scrollToCell?.(Math.max(0, r.startRow - 4), Math.max(0, r.startColumn - 2)) } catch {} },
  async calc() { await new Promise(k => { let done = 0; const f = api.getFormula(), end = () => { if (!done++) { d?.dispose?.(); k() } }, d = f.calculationEnd?.(end); setTimeout(end, 900) }) },
  charts: l => { if (l) { wb.setCustomMetadata({ ...wb.getCustomMetadata(), charts: l }); if (live) hooks.dirty?.('charts') } return wb.getCustomMetadata()?.charts || [] },
  display(name) { const all = this.grid(name), ws = sheetOf(name), seen = c => (c?.v ?? '') !== '', h = Math.max(0, all.cells.findLastIndex(r => r.some(seen))) + 1, w = Math.max(0, ...all.cells.map(r => r.findLastIndex(seen))) + 1, g = { ...all, endRow: h - 1, endColumn: w - 1, cells: all.cells.slice(0, h).map(r => r.slice(0, w)) }; return { ...g, text: ws.getRange(0, 0, h, w).getDisplayValues().map((r, i) => r.map((v, j) => g.cells[i][j].t === 3 ? +g.cells[i][j].v ? 'VERDADERO' : 'FALSO' : v)), style: g.cells.map((l, r) => l.map((_, c) => { const x = ws.getSheet().getCell(r, c); return (typeof x?.s === 'string' ? wb.getWorkbook().getStyles().get(x.s) : x?.s) || {} })), widths: Array.from({ length: w }, (_, c) => ws.getSheet().getColVisible(c) ? ws.getColumnWidth(c) : 0), heights: Array.from({ length: h }, (_, r) => ws.getSheet().getRowVisible(r) ? ws.getRowHeight(r) : 0), merges: ws.getMergeData().map(m => m.getRange()) } },
  focus() { window.focus(); document.querySelector('#h canvas')?.focus?.() },
  dark, color, tool, fotos: () => fotos,
  api: () => api, book: () => wb, inj: () => inj, es: { toES, toEN },
  save: () => { fotos?.dia(); return wb.save() }, run: m => m === 'undo' ? api.undo() : m === 'redo' ? api.redo() : m === 'find' ? find() : null, can: m => !!un[m]
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (k === 'f1' || (e.ctrlKey && k === 'tab')) { e.preventDefault(); e.stopPropagation(); return hooks.key?.(k, e.shiftKey) }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && ['s', 'p', 'o', 'w', 'n', 'k', 'f', 'j', ','].includes(k)) { e.preventDefault(); e.stopPropagation(); hooks.key?.(k, e.shiftKey) }
}, true)
for (const t of ['dragenter', 'dragover', 'drop']) addEventListener(t, e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); if (t === 'drop') { e.stopPropagation(); hooks.drop?.([...e.dataTransfer.files]) } }, true)
addEventListener('pagehide', () => fotos?.end()) // al cerrar la pestaña se sueltan las fotos
window.FolioReady = true; window.dispatchEvent(new Event('folio-ready'))
