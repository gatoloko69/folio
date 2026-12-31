/* Excel y CSV <-> modelo de la hoja (formato de Univer) */
import { createRequire } from 'node:module'
import JSZip from 'jszip'
import { prepara } from './dinamicas.mjs'
import { graft, mark, canon, FOTO } from './conserva.mjs'
import { vista } from './vista.mjs'
const X = createRequire(import.meta.url)('./vendor/exceljs.cjs')
const err = m => Object.assign(new Error(m), { user: true, code: 'xlsx' })
export const colName = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s }
export const colIndex = s => [...s.toUpperCase()].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1
export function parseRef(r) { const m = /^(?:(?:'((?:[^']|'')+)'|([^!':]+))!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?$/i.exec(String(r).trim().replace(/^=/, '')); if (!m) return null; const a = [colIndex(m[3]), +m[4] - 1], b = m[5] ? [colIndex(m[5]), +m[6] - 1] : a; return { sheet: (m[1] || m[2] || '').replace(/''/g, "'") || null, startRow: Math.min(a[1], b[1]), endRow: Math.max(a[1], b[1]), startColumn: Math.min(a[0], b[0]), endColumn: Math.max(a[0], b[0]) } }
export const refOf = (r, abs) => { const d = abs ? '$' : '', c = (x, y) => d + colName(x) + d + (y + 1), a = c(r.startColumn, r.startRow), b = c(r.endColumn, r.endRow); return a === b ? a : a + ':' + b }
export const quote = n => /^[\p{L}_][\p{L}\d_.]*$/u.test(n) && !/^[A-Z]{1,3}\d+$/i.test(n) ? n : `'${n.replace(/'/g, "''")}'`
const id = () => Math.random().toString(36).slice(2, 10)
/* ---------- colores ---------- */
const INDEXED = '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'.split(' ')
function tinted(hex, t) {
  if (!t) return hex; const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let l = (mx + mn) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  l = t < 0 ? l * (1 + t) : l * (1 - t) + t; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2, q = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6]
  return q.map(v => Math.round(Math.max(0, Math.min(1, v + m)) * 255).toString(16).padStart(2, '0')).join('')
}
function themeColors(xml) { const o = []; if (!xml) return ['FFFFFF', '000000', 'E7E6E6', '44546A', '4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47', '0563C1', '954F72']; for (const k of ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink']) { const m = new RegExp(`<a:${k}>[\\s\\S]*?(?:lastClr|srgbClr val)="([0-9A-Fa-f]{6})"`).exec(xml); o.push(m ? m[1] : '000000') } return o }
const color = (c, th) => { if (!c) return null; const h = c.argb ? c.argb.slice(-6) : c.theme !== undefined ? tinted(th[c.theme] || '000000', c.tint) : c.indexed !== undefined ? INDEXED[c.indexed] : null; return h ? '#' + h.toLowerCase() : null }
const argb = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || '') || null; if (m) return { argb: 'FF' + m[1].toUpperCase() }; const r = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return r ? { argb: 'FF' + r.slice(1, 4).map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase() } : undefined }
/* ---------- estilos ---------- */
const BORDER = [null, 'thin', 'hair', 'dotted', 'dashed', 'dashDot', 'dashDotDot', 'double', 'medium', 'mediumDashed', 'mediumDashDot', 'mediumDashDotDot', 'slantDashDot', 'thick'], HT = [null, 'left', 'center', 'right', 'justify'], VT = [null, 'top', 'middle', 'bottom']
function styleIn(c, th) {
  const s = {}, f = c.font || {}, a = c.alignment || {}, b = c.border || {}
  if (f.name) s.ff = f.name; if (f.size) s.fs = f.size; if (f.bold) s.bl = 1; if (f.italic) s.it = 1; if (f.underline && f.underline !== 'none') s.ul = { s: 1 }; if (f.strike) s.st = { s: 1 }
  const fc = color(f.color, th); if (fc && fc !== '#000000') s.cl = { rgb: fc }
  if (c.fill?.type === 'pattern' && c.fill.pattern !== 'none') { const g = color(c.fill.pattern === 'solid' ? c.fill.fgColor || c.fill.bgColor : c.fill.bgColor || c.fill.fgColor, th); if (g) s.bg = { rgb: g } } else if (c.fill?.type === 'gradient') { const g = color(c.fill.stops?.[0]?.color, th); if (g) s.bg = { rgb: g } }
  if (HT.indexOf(a.horizontal) > 0) s.ht = HT.indexOf(a.horizontal); else if (a.horizontal === 'centerContinuous') s.ht = 2; s.vt = VT.indexOf(a.vertical) > 0 ? VT.indexOf(a.vertical) : 3; if (a.wrapText) s.tb = 3; if (a.textRotation) s.tr = a.textRotation === 'vertical' ? { a: 0, v: 1 } : { a: -a.textRotation }; if (a.indent) s.pd = { l: 2 + a.indent * 9 }
  const bd = {}; for (const [k, n] of [['t', 'top'], ['b', 'bottom'], ['l', 'left'], ['r', 'right']]) if (b[n]?.style) bd[k] = { s: Math.max(1, BORDER.indexOf(b[n].style)), cl: { rgb: color(b[n].color, th) || '#000000' } }; if (Object.keys(bd).length) s.bd = bd
  if (c.numFmt && c.numFmt !== 'General') s.n = { pattern: c.numFmt }
  return s
}
function styleOut(s, cell) {
  const font = { name: s.ff || 'Calibri', size: s.fs || 11 }; if (s.bl) font.bold = true; if (s.it) font.italic = true; if (s.ul?.s) font.underline = true; if (s.st?.s) font.strike = true; if (s.cl?.rgb) font.color = argb(s.cl.rgb); cell.font = font
  if (s.bg?.rgb) { const c = argb(s.bg.rgb); if (c) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: c } }
  const al = {}; if (s.ht) al.horizontal = HT[s.ht] || 'left'; if (s.vt) al.vertical = VT[s.vt]; if (s.tb === 3) al.wrapText = true; if (s.tr?.v) al.textRotation = 'vertical'; else if (s.tr?.a) al.textRotation = -s.tr.a; if (s.pd?.l > 6) al.indent = Math.round((s.pd.l - 2) / 9); if (Object.keys(al).length) cell.alignment = al
  if (s.bd) { const b = {}; for (const [k, n] of [['t', 'top'], ['b', 'bottom'], ['l', 'left'], ['r', 'right']]) if (s.bd[k]?.s) b[n] = { style: BORDER[s.bd[k].s] || 'thin', color: argb(s.bd[k].cl?.rgb) }; cell.border = b }
  if (s.n?.pattern && s.n.pattern !== 'General') cell.numFmt = s.n.pattern
}
const serial = (d, d1904) => +(d.getTime() / 864e5 + (d1904 ? 24107 : 25569)).toFixed(10)
/* ---------- leer ---------- */
/** El lector falla con algunos dibujos: se quitan de una copia. De las tablas se guarda su rango para traducir Tabla1[Importe] */
async function lighten(zip) {
  const z = await JSZip.loadAsync(await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' })), tables = [], notes = {}, fotos = {}, wbx = await z.file('xl/workbook.xml').async('string'), R = await relsOf(z, 'xl/workbook.xml')
  for (const m of wbx.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
    const name = unx(/name="([^"]*)"/.exec(m[0])?.[1] || ''), f = R.find(r => r.id === /r:id="([^"]+)"/.exec(m[0])?.[1])?.to, file = f && z.file(f); if (!file) continue
    for (const r of (await relsOf(z, f)).filter(r => /\/table$/.test(r.type))) { const x = await z.file(r.to)?.async('string'); if (!x) continue; const g = k => unx(new RegExp(`<table\\b[^>]*\\b${k}="([^"]*)"`).exec(x)?.[1] || ''), ref = parseRef(g('ref')); if (ref) tables.push({ name: g('displayName') || g('name'), sheet: name, ref, totals: +g('totalsRowCount') || 0, cols: [...x.matchAll(/<tableColumn\b[^>]*\bname="([^"]*)"/g)].map(q => unx(q[1]).replace(/_x000a_/gi, '\n')) }) }
    for (const r of (await relsOf(z, f)).filter(r => /\/comments$/.test(r.type))) { const x = await z.file(r.to)?.async('string'); for (const q of x?.matchAll(/<comment\b[^>]*\bref="([A-Z]+\d+)"[^>]*>([\s\S]*?)<\/comment>/g) || []) (notes[name] ||= {})[q[1]] = unx([...q[2].matchAll(/<t\b[^>]*>([^<]*)<\/t>/g)].map(k => k[1]).join('')) }
    const x = await file.async('string'); for (const q of x.matchAll(/<(?:\w+:)?c\b[^>]*\bvm="\d+"[^>]*>(?:<v>#VALUE!<\/v>)?<\/(?:\w+:)?c>/g)) (fotos[name] ||= new Set()).add(/\br="([A-Z]+\d+)"/.exec(q[0])?.[1]); z.file(f, x.replace(/<(?:\w+:)?(drawing|picture|legacyDrawing|legacyDrawingHF)\b[^>]*\/>/g, '').replace(/<(?:\w+:)?tableParts\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?tableParts>)/g, ''))
    const rf = f.replace(/([^/]+)$/, '_rels/$1.rels'), rx = await z.file(rf)?.async('string'); if (rx) z.file(rf, rx.replace(/<Relationship\b[^>]*Type="[^"]*\/(drawing|vmlDrawing|comments|threadedComment|table|pivotTable|image|slicer|ctrlProp|control|oleObject)"[^>]*\/>/g, ''))
  }
  // ExcelJS solo lee las hojas que se llaman «sheetN.xml»: a las demás se les pone ese nombre en esta copia
  let n = 0; for (const r of R) { if (!/\/worksheet$/.test(r.type) || /^xl\/worksheets\/sheet\d+\.xml$/.test(r.to) || !z.file(r.to)) continue; do n++; while (z.file(`xl/worksheets/sheet${n}.xml`)); const a = `xl/worksheets/sheet${n}.xml`, rp = r.to.replace(/([^/]+)$/, '_rels/$1.rels'), W = 'xl/_rels/workbook.xml.rels', wx = await z.file(W).async('string')
    z.file(a, await z.file(r.to).async('string')); if (z.file(rp)) z.file(`xl/worksheets/_rels/sheet${n}.xml.rels`, await z.file(rp).async('string')); z.remove(r.to); z.remove(rp); z.file(W, wx.replace(/<Relationship\b[^>]*>/g, m => m.includes(`Id="${r.id}"`) ? m.replace(/Target="[^"]*"/, `Target="worksheets/sheet${n}.xml"`) : m)) }
  for (const f of Object.keys(z.files)) if (/^xl\/(drawings|comments|threadedComments|persons|charts|tables|pivot|slicer|media)/.test(f)) z.remove(f)
  return { tables, notes, fotos, bytes: await z.generateAsync({ type: 'nodebuffer', compression: 'STORE' }) }
}
const untable = (f, tables, sheet, row) => !tables.length || !f.includes('[') ? f : f.replace(/([\p{L}_][\p{L}\d_.]*)?\[(\[#(?:This Row|Esta fila)\],\s*)?(@)?\[?(#?[^\[\]]*)\]?\]/gu, (m, n, tr, at, col) => {
  const t = n ? tables.find(q => q.name.toLowerCase() === n.toLowerCase()) : tables.find(q => q.sheet === sheet && row >= q.ref.startRow && row <= q.ref.endRow); if (!t) return m
  const q = t.sheet === sheet ? '' : quote(t.sheet) + '!', last = t.ref.endRow - t.totals; if (!col || col === '#Data') return q + refOf({ ...t.ref, startRow: t.ref.startRow + 1, endRow: last }, true); if (col === '#All') return q + refOf(t.ref, true); const i = t.cols.findIndex(c => c.toLowerCase() === col.toLowerCase()); if (i < 0) return m; const c = t.ref.startColumn + i
  return q + refOf(at || tr ? { startRow: row, endRow: row, startColumn: c, endColumn: c } : { startRow: t.ref.startRow + 1, endRow: last, startColumn: c, endColumn: c }, true)
})
/** lo que un archivo puede traer y Folio no enseña. Al guardar se conserva desde el original (conserva.mjs) */
const TRAE = [[/^xl\/media\//, 'fotos'], [/^xl\/pivotTables\//, 'tablas dinámicas'], [/vbaProject\.bin$/, 'macros'], [/^xl\/slicers?\//, 'segmentaciones'], [/^xl\/(ctrlProps|activeX|embeddings)\//, 'botones u objetos'], [/^xl\/chartsheets\//, 'hojas de gráfico'], [/^xl\/externalLinks\//, 'enlaces a otros archivos'], [/^xl\/threadedComments\//, 'hilos de comentarios']]
const SIMPLE = /^(\[Content_Types\]\.xml|_rels\/|docProps\/|xl\/(workbook|styles|sharedStrings|calcChain)\.xml|xl\/_rels\/|xl\/theme\/|xl\/worksheets\/)/
/** ¿hay algo que se perdería al escribirlo desde cero? */
async function special(zip) {
  for (const f of Object.keys(zip.files)) {
    if (zip.files[f].dir) continue; if (!SIMPLE.test(f)) return true; const x = /worksheets\/[^/]+\.xml$|workbook\.xml$|sharedStrings\.xml$|Content_Types/.test(f) && await zip.file(f).async('string'); if (!x) continue
    if (/sharedStrings/.test(f) ? /<(?:\w+:)?r>/.test(x) : /Content_Types/.test(f) ? /macroEnabled/.test(x) : /workbook/.test(f) ? /<definedName\b[^>]*(localSheetId|hidden)=|<workbookProtection\b|<fileSharing\b/.test(x) : /<(?:\w+:)?(sheetProtection|protectedRanges|headerFooter|pageSetup|printOptions|rowBreaks|colBreaks|extLst|scenarios|ignoredErrors)\b|\soutlineLevel="|\slocation="|\st="array"|type="(iconSet|beginsWith|endsWith|notContainsText|containsErrors|notContainsErrors|timePeriod)"/.test(x)) return true
  } return false
}
export async function read(bytes, name = 'Libro', { keep } = {}) {
  let wb, zip; const lost = new Set()
  try { zip = await JSZip.loadAsync(bytes) } catch { throw err(bytes[0] === 0xd0 ? `«${name}» está protegido con contraseña o es un Excel antiguo (.xls). Ábrelo en Excel, quítale la contraseña y guárdalo como .xlsx.` : `«${name}» está dañado o no es un archivo de Excel.`) }
  let tables = [], memo = {}, fotos = {}; try { const c = await lighten(zip); tables = c.tables; memo = c.notes; fotos = c.fotos; wb = new X.Workbook(); await wb.xlsx.load(c.bytes) } catch (e) { throw Object.assign(err(`No se puede leer «${name}». Puede que esté dañado.`), { cause: e }) }
  const files = Object.keys(zip.files), has = r => files.some(f => r.test(f))
  if (has(/^xl\/pivotTables\//)) lost.add('tablas dinámicas'); if (has(/vbaProject\.bin$/)) lost.add('macros'); if (has(/^xl\/slicers?\//)) lost.add('segmentaciones'); if (has(/^xl\/media\//)) lost.add('imágenes'); if (has(/^xl\/externalLinks\//)) lost.add('enlaces a otros archivos'); if (has(/^xl\/tables\//)) lost.add('el diseño de las tablas con formato'); if (has(/^xl\/threadedComments\//)) lost.add('hilos de comentarios')
  const th = themeColors(wb._themes?.theme1), d1904 = !!wb.properties?.date1904, styles = {}, seen = new Map(), out = { id: 'libro', name, appVersion: '1.7.0', locale: 'esES', styles, sheetOrder: [], sheets: {}, resources: [], custom: { charts: [] } }
  const CF = {}, DV = {}, FI = {}, NO = {}, DN = {}, sheetIds = new Map(), sinHacer = /<(?:\w+:)?calcPr\b[^>]*fullCalcOnLoad="(1|true)"/.test(await zip.file('xl/workbook.xml')?.async('string') || '')
  const sid = c => { const s = styleIn(c, th), k = JSON.stringify(s); if (!seen.has(k)) { const i = 's' + seen.size; seen.set(k, i); styles[i] = s } return seen.get(k) }
  for (const ws of wb.worksheets) {
    const key = 'h' + ws.id; sheetIds.set(ws.name, key); const cellData = {}, rowData = {}, columnData = {}, merges = [], notes = {}, cuentas = []; let maxR = 0, maxC = 0
    for (const r of Object.values(ws._merges || {})) merges.push({ startRow: r.top - 1, endRow: r.bottom - 1, startColumn: r.left - 1, endColumn: r.right - 1 })
    const def = ws.properties.defaultColWidth || 9.14
    ws.eachRow({ includeEmpty: true }, (row, n) => {
      const r = n - 1; if (row.height || row.hidden) rowData[r] = { ...(row.height ? { h: Math.round(row.height * 4 / 3), ia: 0 } : {}), ...(row.hidden ? { hd: 1 } : {}) }
      row.eachCell({ includeEmpty: true }, (cell, m) => {
        const c = m - 1, o = {}, slave = cell.isMerged && cell.master !== cell, v = slave ? null : fotos[ws.name]?.has(cell.address) ? FOTO : cell.value; if ((v === null || v === undefined) && !slave && !Object.values(cell.style || {}).some(Boolean)) return; o.s = sid(cell)
        const put = x => { if (x instanceof Date) { o.v = serial(x, d1904); o.t = 2 } else if (typeof x === 'number') { o.v = x; o.t = 2 } else if (typeof x === 'boolean') { o.v = x ? 1 : 0; o.t = 3 } else if (x?.error) { o.v = x.error; o.t = 1 } else if (x?.richText) { o.v = x.richText.map(z => z.text).join(''); o.t = 1 } else if (x !== null && x !== undefined && typeof x !== 'object') { o.v = String(x); o.t = 1 } }
        if (v !== null && v !== undefined) {
          if (cell.type === X.ValueType.Formula) { o.f = '=' + String(cell.formula ?? '').replace(/_xlfn\.(_xlws\.)?|_xlpm\./g, ''); o.f = untable(o.f, tables, ws.name, r); put(cell.result); cuentas.push(o) }
          else if (v.hyperlink !== undefined && v.text !== undefined) { const t = v.text?.richText ? v.text.richText.map(z => z.text).join('') : String(v.text); o.p = link(t, v.hyperlink); o.v = t; o.t = 1 } else put(v)
        }
        ;(cellData[r] ||= {})[c] = o; if (r < 5000 || o.v !== undefined || o.f) maxR = Math.max(maxR, r); maxC = Math.max(maxC, c)
      })
    })
    // hay programas que escriben las fórmulas sin calcular, todas a 0, y piden que se calculen al abrir: sin resultado, la hoja las calcula
    if (sinHacer && cuentas.every(o => !o.v)) for (const o of cuentas) { delete o.v; delete o.t }
    for (const [a, note] of Object.entries(memo[ws.name] || {})) { const q = parseRef(a); (notes[q.startRow] ||= {})[q.startColumn] = { width: 220, height: 90, note, id: id(), row: q.startRow, col: q.startColumn } }
    for (const col of ws.columns || []) if (col.number <= 702 && (col.width || col.hidden)) columnData[col.number - 1] = { ...(col.width ? { w: Math.round(col.width * 7 + 5) } : {}), ...(col.hidden ? { hd: 1 } : {}) }
    const v = ws.views?.[0] || {}, fz = v.state === 'frozen' ? { xSplit: v.xSplit || 0, ySplit: v.ySplit || 0, startRow: v.ySplit || -1, startColumn: v.xSplit || -1 } : { xSplit: 0, ySplit: 0, startRow: -1, startColumn: -1 }
    out.sheetOrder.push(key); out.sheets[key] = { id: key, name: ws.name, tabColor: color(ws.properties.tabColor, th) || '', hidden: ws.state === 'visible' || !ws.state ? 0 : 1, freeze: fz, rowCount: Math.max(200, maxR + 60), columnCount: Math.max(26, maxC + 8), zoomRatio: Math.max(0.3, Math.min(3, (v.zoomScale || 100) / 100)), defaultColumnWidth: Math.round(def * 7 + 5), defaultRowHeight: Math.round((ws.properties.defaultRowHeight || 15) * 4 / 3), mergeData: merges, cellData, rowData, columnData, showGridlines: v.showGridLines === false ? 0 : 1 }
    const cf = (ws.conditionalFormattings || []).flatMap(g => cfIn(g, th, lost)); if (cf.length) CF[key] = cf
    const by = new Map(); for (const [addr, d] of Object.entries(ws.dataValidations?.model || {})) { const k = JSON.stringify(d); by.has(k) ? by.get(k).at.push(addr) : by.set(k, { d, at: [addr] }) }
    const dv = [...by.values()].map(({ d, at }) => dvIn(d, at)).filter(Boolean); if (dv.length) DV[key] = dv
    const af = ws.autoFilter && parseRef(typeof ws.autoFilter === 'string' ? ws.autoFilter : ws.autoFilter.from && ws.autoFilter.to ? `${typeof ws.autoFilter.from === 'string' ? ws.autoFilter.from : colName(ws.autoFilter.from.column - 1) + ws.autoFilter.from.row}:${typeof ws.autoFilter.to === 'string' ? ws.autoFilter.to : colName(ws.autoFilter.to.column - 1) + ws.autoFilter.to.row}` : '') || tables.find(q => q.sheet === ws.name)?.ref; if (af) FI[key] = { ref: { startRow: af.startRow, endRow: af.endRow, startColumn: af.startColumn, endColumn: af.endColumn } }
    if (Object.keys(notes).length) NO[key] = notes
  }
  if (!out.sheetOrder.length) throw err(`«${name}» no tiene ninguna hoja.`)
  for (const d of wb.definedNames?.model || []) if (!/^_xlnm/.test(d.name) && d.ranges?.length) { const k = id(); DN[k] = { id: k, name: d.name, formulaOrRefString: d.ranges.join(',') } }
  const R = (n, d) => { if (Object.keys(d).length) out.resources.push({ name: n, data: JSON.stringify(d) }) }
  R('SHEET_CONDITIONAL_FORMATTING_PLUGIN', CF); R('SHEET_DATA_VALIDATION_PLUGIN', DV); R('SHEET_FILTER_PLUGIN', FI); R('SHEET_NOTE_PLUGIN', NO); R('SHEET_DEFINED_NAME_PLUGIN', DN)
  if (has(/^xl\/charts\/chart/)) { const c = await chartsIn(zip); out.custom.charts = c.list; if (c.lost) lost.add('algún gráfico complejo'); else if (c.simple) lost.add('el formato propio de los gráficos') }
  if (keep && await special(zip)) {
    const xs = (await Promise.all(files.filter(f => /^xl\/worksheets\/[^/]+\.xml$/.test(f)).map(f => zip.file(f).async('string')))), wbx = await zip.file('xl/workbook.xml')?.async('string') || '', list = TRAE.filter(([r]) => has(r)).map(q => q[1]), glob = new Set([...wbx.matchAll(/<(?:\w+:)?definedName\b([^>]*)>/g)].filter(m => !/localSheetId=/.test(m[1])).map(m => unx(/\bname="([^"]*)"/.exec(m[1])?.[1] || '')))
    if (lost.has('algún gráfico complejo')) list.push('gráficos especiales'); if (!has(/^xl\/media\//) && Object.keys(fotos).length) list.unshift('fotos')
    const base = out.custom.base = { sheets: {}, charts: {}, list, macros: has(/vbaProject\.bin$/) || /macroEnabled/.test(await zip.file('[Content_Types].xml').async('string')), names: Object.values(DN).filter(n => glob.has(n.name) && ONE.test(n.formulaOrRefString)).map(n => n.name) }
    const ver = base.ver = await vista(zip, sheetIds, th, tinted).catch(e => (console.error('No se han podido situar las fotos:', e), { fotos: {}, celdas: {}, dinamicas: {}, sin: 1 }))
    for (const p of Object.values(ver.dinamicas).flat()) { const t = !p.ref && tables.find(q => q.name === p.from), n = !p.ref && !t && Object.values(DN).find(q => q.name === p.from), m = n && /^(?:'((?:[^']|'')+)'|([^'!]+))!([$A-Z\d:]+)$/.exec(n.formulaOrRefString.replace(/^=/, '')); if (t) { p.from = t.sheet; p.ref = refOf({ ...t.ref, endRow: t.ref.endRow - (t.totals || 0) }); if (!t.totals) p.tabla = t.name; else p.lleno = 1 } else if (m) { p.from = m[1]?.replace(/''/g, "'") ?? m[2]; p.ref = m[3]; p.lleno = 1 } }
    await prepara(zip, out, ver)
    for (const [k, l] of Object.entries(ver.fotos)) for (const q of l) { const s = out.sheets[k], z = q.b || q.a; if (z && z[0] < 6e4 && z[2] < 702) { s.rowCount = Math.max(s.rowCount, z[0] + 20); s.columnCount = Math.max(s.columnCount, z[2] + 3) } }
    for (const k of out.sheetOrder) { const s = out.sheets[k], rows = Math.min(s.rowCount, 60000), cols = Math.min(s.columnCount, 702); mark(s, rows, cols); base.sheets[k] = { name: s.name, rows, cols } }
    const RW = await relsOf(zip, 'xl/workbook.xml'); base.xf = {}; for (const m of wbx.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) { // qué estilo de Folio le toca a cada estilo del archivo
      const k = sheetIds.get(unx(/name="([^"]*)"/.exec(m[0])?.[1] || '')), f = RW.find(r => r.id === /r:id="([^"]+)"/.exec(m[0])?.[1])?.to, x = k && await zip.file(f)?.async('string'); if (!x) continue
      const slaves = new Set(); for (const g of out.sheets[k].mergeData) if ((g.endRow - g.startRow + 1) * (g.endColumn - g.startColumn + 1) < 5e4) for (let i = g.startRow; i <= g.endRow; i++) for (let j = g.startColumn; j <= g.endColumn; j++) if (i !== g.startRow || j !== g.startColumn) slaves.add(i + ',' + j)
      for (const q of x.matchAll(/<(?:\w+:)?c\b([^>]*)>/g)) { const i = +(/\ss="(\d+)"/.exec(q[1])?.[1] || 0); if (base.xf[i] !== undefined) continue; const a = /\sr="([A-Z]+)(\d+)"/.exec(q[1]); if (!a) continue; const c = colIndex(a[1]), o = out.sheets[k].cellData[a[2] - 1]?.[c]; if (o?.s && !slaves.has(a[2] - 1 + ',' + c)) base.xf[i] = canon(styles[o.s]) }
    }
    for (const k of out.sheetOrder) { if (CF[k]) base.sheets[k].cf = CF[k].map(cfKey); if (DV[k]) base.sheets[k].dv = DV[k].map(dvKey) }
    for (const { id: _, part, ...c } of out.custom.charts) base.charts[part] = { key: sheetIds.get(c.sheet), c }
    // al abrir solo se avisa de lo que no se va a ver
    const some = Object.keys(ver.fotos).length + Object.keys(ver.celdas).length, kept = list.flatMap(q => q === 'fotos' ? !some ? [q] : ver.sin ? ['alguna foto'] : [] : q === 'tablas dinámicas' && Object.keys(ver.dinamicas).length ? [] : [q])
    return { data: out, kept, lost: xs.some(x => /<(?:\w+:)?f\b[^>]*t="dataTable"/.test(x)) ? ['las tablas de datos de hipótesis'] : [] }
  }
  return { data: out, lost: [...lost] }
}
/** Lo escribe partiendo del original. Si algo no encaja no se calla: dice qué se perdería */
export async function writeOver(d, original, { macros } = {}) {
  const base = d.custom.base, res = Object.fromEntries((d.resources || []).map(r => [r.name, safe(r.data)])), charts = (d.custom.charts || []).filter(c => d.sheetOrder.some(k => d.sheets[k].name === c.sheet)), d2 = { ...d, custom: { ...d.custom, charts } }
  try {
    if (!original) throw new Error('falta la copia del original'); const { tables, notes } = await lighten(await JSZip.loadAsync(original)), r = await graft(original, await write({ ...d, custom: {} }), d2, { tables, notes, untable, fxOut, cfKey, dvKey, chartXml, chartsOut, res: n => res[n], macros })
    return { bytes: r.bytes, lost: [...r.lost, ...base.macros && !macros ? ['las macros'] : []] }
  } catch (e) { console.error('No se ha podido conservar el original:', e); return { bytes: await write(d), lost: base.list.length ? base.list : ['parte del formato original'] } }
}
const at = l => l.map(q => refOf({ startRow: q.startRow || 0, startColumn: q.startColumn || 0, endRow: q.endRow ?? 1048575, endColumn: q.endColumn ?? 16383 })).join(' '), cfKey = r => [at(r.ranges), r.rule], dvKey = v => [at(v.ranges), [v.type, v.operator, v.formula1, v.formula2, v.allowBlank !== false, v.errorStyle, v.error]]
const ONE = /^=?('[^']+'|[^!]+)!\$?[A-Z]+\$?\d+(:\$?[A-Z]+\$?\d+)?$/i
export const link = (t, url) => ({ id: 'd', documentStyle: {}, body: { dataStream: t + '\r\n', textRuns: [{ st: 0, ed: t.length, ts: { cl: { rgb: '#1463b8' }, ul: { s: 1 } } }], paragraphs: [{ startIndex: t.length }], customRanges: [{ startIndex: 0, endIndex: t.length - 1, rangeId: id(), rangeType: 0, properties: { url } }] } })
const OP = ['greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual', 'equal', 'notEqual', 'between', 'notBetween']
function cfIn(g, th, lost) {
  const ranges = String(g.ref).split(/[ ,]+/).map(parseRef).filter(Boolean).map(({ sheet, ...r }) => r); if (!ranges.length) return []
  return g.rules.map(r => {
    const st = r.style || {}, style = {}; if (st.font?.bold) style.bl = 1; if (st.font?.italic) style.it = 1; const f = color(st.font?.color, th), b = color(st.fill?.bgColor || st.fill?.fgColor, th); if (f) style.cl = { rgb: f }; if (b) style.bg = { rgb: b }
    const num = v => { const n = Number(v); return v !== '' && v !== undefined && Number.isFinite(n) ? n : null }, fx = r.formulae || [], hi = o => ({ type: 'highlightCell', style, ...o }); let rule
    if (r.type === 'cellIs' && OP.includes(r.operator) && fx.every(x => num(x) !== null)) rule = hi({ subType: 'number', operator: r.operator, value: /etween/.test(r.operator) ? [num(fx[0]), num(fx[1])] : num(fx[0]) })
    else if (r.type === 'cellIs') { const a = refOf({ ...ranges[0], endRow: ranges[0].startRow, endColumn: ranges[0].startColumn }), q = { greaterThan: '>', greaterThanOrEqual: '>=', lessThan: '<', lessThanOrEqual: '<=', equal: '=', notEqual: '<>' }[r.operator]; if (q) rule = hi({ subType: 'formula', value: `=${a}${q}${fx[0]}` }) }
    else if (r.type === 'expression' && fx[0]) rule = hi({ subType: 'formula', value: '=' + fx[0] })
    else if (r.type === 'containsText') rule = hi({ subType: 'text', operator: { containsText: 'containsText', containsBlanks: 'containsBlanks', notContainsBlanks: 'notContainsBlanks' }[r.operator] || 'containsText', value: r.text ?? (/SEARCH\("([^"]*)"/.exec(fx[0] || '') || [])[1] ?? '' })
    else if (r.type === 'top10') rule = hi({ subType: 'rank', isBottom: !!r.bottom, isPercent: !!r.percent, value: r.rank || 10 }); else if (r.type === 'aboveAverage') rule = hi({ subType: 'average', operator: r.aboveAverage === false ? 'lessThan' : 'greaterThan' })
    else if (r.type === 'duplicateValues') rule = hi({ subType: 'duplicateValues' }); else if (r.type === 'uniqueValues') rule = hi({ subType: 'uniqueValues' })
    else if (r.type === 'colorScale') rule = { type: 'colorScale', config: r.cfvo.map((c, i) => ({ index: i, color: color(r.color[i], th) || '#ffffff', value: { type: c.type, value: num(c.value) ?? undefined } })) }
    else if (r.type === 'dataBar') rule = { type: 'dataBar', isShowValue: r.showValue !== false, config: { min: { type: 'min' }, max: { type: 'max' }, isGradient: r.gradient !== false, positiveColor: color(r.color, th) || '#5a8ae0', nativeColor: '#e0605a' } }
    if (!rule) { lost.add('algún formato condicional'); return null } return { cfId: id(), ranges, stopIfTrue: false, rule }
  }).filter(Boolean)
}
function dvIn(d, at) {
  const ranges = squash(at.map(a => parseRef(a)).filter(Boolean)), f = i => { const v = d.formulae?.[i]; return v instanceof Date ? String(serial(v)) : v === undefined ? undefined : String(v) }; if (!ranges.length) return null
  const o = { uid: id(), ranges, allowBlank: d.allowBlank !== false, showErrorMessage: !!d.showErrorMessage, error: d.error, errorStyle: d.errorStyle === 'warning' ? 2 : d.errorStyle === 'information' ? 0 : 1 }
  if (d.type === 'list') { const s = f(0) || ''; return { ...o, type: 'list', renderMode: 1, formula1: /^".*"$/.test(s) ? s.slice(1, -1) : '=' + s.replace(/^=/, '') } }
  if (['whole', 'decimal', 'date', 'textLength'].includes(d.type)) return { ...o, type: d.type, operator: d.operator || 'between', formula1: f(0), formula2: f(1) }; return d.type === 'custom' ? { ...o, type: 'custom', formula1: '=' + (f(0) || '') } : null
}
/** celdas sueltas en vertical → rangos */
function squash(l) { l.sort((a, b) => a.startColumn - b.startColumn || a.startRow - b.startRow); const o = []; for (const { sheet, ...r } of l) { const p = o.at(-1); if (p && p.startColumn === r.startColumn && p.endColumn === r.endColumn && r.startRow <= p.endRow + 1) p.endRow = Math.max(p.endRow, r.endRow); else o.push(r) } return o }
/* ---------- escribir ---------- */
const NEW = 'ACOT|ACOTH|AGGREGATE|ARABIC|BASE|BETA.DIST|BETA.INV|BINOM.DIST|CEILING.MATH|CHOOSECOLS|CHOOSEROWS|CONCAT|DAYS|DECIMAL|DROP|EXPAND|FILTER|FLOOR.MATH|FORMULATEXT|HSTACK|IFNA|IFS|ISFORMULA|ISOWEEKNUM|LAMBDA|LET|MAXIFS|MINIFS|MODE.MULT|MODE.SNGL|NORM.DIST|NORM.INV|NUMBERVALUE|PDURATION|PERCENTILE.EXC|PERCENTILE.INC|QUARTILE.EXC|QUARTILE.INC|RANDARRAY|RANK.AVG|RANK.EQ|RRI|SEQUENCE|SHEET|SHEETS|SORT|SORTBY|STDEV.P|STDEV.S|SWITCH|TAKE|TEXTAFTER|TEXTBEFORE|TEXTJOIN|TEXTSPLIT|TOCOL|TOROW|UNICHAR|UNICODE|UNIQUE|VAR.P|VAR.S|VSTACK|WRAPCOLS|WRAPROWS|XLOOKUP|XMATCH|XOR|BYROW|BYCOL|MAP|REDUCE|SCAN|MAKEARRAY'
const NEWR = new RegExp(`(^|[^A-Z0-9_.])(${NEW.replace(/\./g, '\\.')})(?=\\()`, 'gi')
const fxOut = f => f.replace(/^=/, '').split(/("(?:[^"]|"")*")/).map((s, i) => i % 2 ? s : s.replace(NEWR, (m, a, n) => a + (/^(FILTER|SORT)$/i.test(n) ? '_xlfn._xlws.' : '_xlfn.') + n)).join('')
export async function write(d, { values } = {}) {
  const wb = new X.Workbook(); wb.creator = ''; wb.calcProperties.fullCalcOnLoad = true; const res = Object.fromEntries((d.resources || []).map(r => [r.name, safe(r.data)])), S = s => typeof s === 'string' ? d.styles?.[s] : s
  for (const key of d.sheetOrder) {
    const s = d.sheets[key], fz = s.freeze || {}, frozen = fz.xSplit > 0 || fz.ySplit > 0
    const ws = wb.addWorksheet(s.name, { state: s.hidden ? 'hidden' : 'visible', properties: { tabColor: s.tabColor ? argb(s.tabColor) : undefined, defaultRowHeight: (s.defaultRowHeight || 20) * 0.75, defaultColWidth: Math.max(1, ((s.defaultColumnWidth || 73) - 5) / 7) }, views: [{ state: frozen ? 'frozen' : 'normal', ...(frozen ? { xSplit: fz.xSplit, ySplit: fz.ySplit } : {}), showGridLines: s.showGridlines !== 0, zoomScale: Math.round((s.zoomRatio || 1) * 100) }], pageSetup: s.papel?.pageSetup || { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }, ...(s.papel ? { headerFooter: s.papel.headerFooter } : {}) })
    for (const [c, v] of Object.entries(s.columnData || {})) if (v && +c < 16384) { const col = ws.getColumn(+c + 1); if (v.w) col.width = Math.min(255, Math.max(0.5, (v.w - 5) / 7)); if (v.hd) col.hidden = true }
    const N = res.SHEET_NOTE_PLUGIN?.[key] || {}
    for (const [r, row] of Object.entries(s.cellData || {})) for (const [c, x] of Object.entries(row || {})) {
      if (!x) continue; const st = S(x.s), url = x.p?.body?.customRanges?.find(q => q.rangeType === 0)?.properties?.url, txt = x.p?.body?.dataStream?.replace(/\r\n$/, '').replace(/\r/g, '\n'), empty = x.v === undefined && x.v !== 0 && !x.f && txt === undefined
      if (empty && !st) continue; const cell = ws.getCell(+r + 1, +c + 1), v = txt ?? (x.t === 3 ? !!+x.v || x.v === true : x.t === 2 && typeof x.v === 'string' ? +x.v : x.v), e = typeof v === 'string' && /^#(VALUE!|NAME\?|DIV\/0!|REF!|NUM!|N\/A|NULL!)$/.test(v) ? { error: v } : v
      if (x.f && !values) cell.value = { formula: fxOut(x.f), result: e ?? undefined, ...(x.af ? { shareType: 'array', ref: x.af } : {}) }; else if (url) cell.value = { text: txt, hyperlink: url }; else if (x.rico) cell.value = { richText: x.rico.map(q => { const c = {}; styleOut(q.s, c); return { text: q.t, ...(c.font ? { font: c.font } : {}) } }) }; else if (v !== null && v !== undefined && v !== '') cell.value = e
      if (st) styleOut(st, cell)
    }
    for (const [r, v] of Object.entries(s.rowData || {})) if (v) { const row = ws.getRow(+r + 1); if (v.h && v.ia !== 1) row.height = v.h * 0.75; if (v.hd) row.hidden = true }
    for (const m of s.mergeData || []) try { ws.mergeCells(m.startRow + 1, m.startColumn + 1, m.endRow + 1, m.endColumn + 1) } catch {}
    for (const [r, o] of Object.entries(N)) for (const [c, x] of Object.entries(o || {})) if (x?.note) ws.getCell(+r + 1, +c + 1).note = x.note
    for (const r of res.SHEET_CONDITIONAL_FORMATTING_PLUGIN?.[key] || []) { const o = cfOut(r.rule); if (o) ws.addConditionalFormatting({ ref: r.ranges.map(q => refOf(q)).join(' '), rules: [{ priority: 1, ...o }] }) }
    for (const v of res.SHEET_DATA_VALIDATION_PLUGIN?.[key] || []) { const o = dvOut(v); if (o) for (const q of v.ranges) ws.dataValidations.add(refOf({ ...q, startRow: q.startRow || 0, startColumn: q.startColumn || 0, endRow: Math.min(q.endRow ?? s.rowCount - 1, 1048575), endColumn: q.endColumn ?? s.columnCount - 1 }), o) }
    const f = res.SHEET_FILTER_PLUGIN?.[key]?.ref; if (f) ws.autoFilter = refOf(f)
  }
  for (const n of Object.values(res.SHEET_DEFINED_NAME_PLUGIN || {})) if (n?.name && ONE.test(n.formulaOrRefString)) try { wb.definedNames.add(n.formulaOrRefString.replace(/^=/, ''), n.name) } catch {}
  let b = Buffer.from(await wb.xlsx.writeBuffer()); if (/dataBar/.test(d.resources?.find(r => r.name === 'SHEET_CONDITIONAL_FORMATTING_PLUGIN')?.data)) { const z = await JSZip.loadAsync(b); for (const f of Object.keys(z.files)) if (/worksheets\/[^/]+\.xml$/.test(f)) z.file(f, (await z.file(f).async('string')).replace(/<extLst><ext\b[^>]*><x14:id(?:\/>|><\/x14:id>)<\/ext><\/extLst>/g, '')); b = await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }) } // una barra sin su pareja: Excel la daría por mala
  const ch = (d.custom?.charts || []).filter(c => d.sheetOrder.some(k => d.sheets[k].name === c.sheet))
  return ch.length ? chartsOut(b, ch, d) : b
}
const safe = s => { try { return JSON.parse(s) || {} } catch { return {} } }
function cfOut(r) {
  const s = r.style || {}, style = {}; if (s.bl || s.it || s.cl?.rgb) style.font = { ...(s.bl ? { bold: true } : {}), ...(s.it ? { italic: true } : {}), ...(s.cl?.rgb ? { color: argb(s.cl.rgb) } : {}) }; if (s.bg?.rgb) style.fill = { type: 'pattern', pattern: 'solid', bgColor: argb(s.bg.rgb) }
  if (r.type === 'colorScale') return { type: 'colorScale', cfvo: r.config.map(c => ({ type: c.value.type, value: c.value.value })), color: r.config.map(c => argb(c.color)) }
  if (r.type === 'dataBar') return { type: 'dataBar', cfvo: [{ type: 'min' }, { type: 'max' }], color: argb(r.config.positiveColor), gradient: r.config.isGradient, showValue: r.isShowValue }
  if (r.type !== 'highlightCell') return null
  if (r.subType === 'number') return { type: 'cellIs', operator: r.operator, formulae: [].concat(r.value ?? 0), style }; if (r.subType === 'formula') return { type: 'expression', formulae: [fxOut(r.value || '')], style }
  if (r.subType === 'text' && ['containsText', 'containsBlanks', 'notContainsBlanks'].includes(r.operator)) return { type: 'containsText', operator: r.operator, text: r.value || '', style }
  if (r.subType === 'rank') return { type: 'top10', rank: r.value, percent: !!r.isPercent, bottom: !!r.isBottom, style }; if (r.subType === 'average') return { type: 'aboveAverage', aboveAverage: /greater/.test(r.operator), style }
  return null
}
function dvOut(v) { const b = { allowBlank: v.allowBlank !== false, showErrorMessage: v.errorStyle !== 0, errorStyle: v.errorStyle === 2 ? 'warning' : 'stop', ...(v.error ? { error: v.error } : {}) }, q = x => { const n = Number(x); return x === undefined || x === '' ? undefined : Number.isFinite(n) ? n : String(x).replace(/^=/, '') }; if (v.type === 'list' || v.type === 'listMultiple') return { ...b, type: 'list', formulae: [/^=/.test(v.formula1 || '') ? v.formula1.slice(1) : `"${v.formula1 || ''}"`] }; if (['whole', 'decimal', 'textLength', 'date'].includes(v.type)) return { ...b, type: v.type, operator: v.operator || 'between', formulae: [q(v.formula1), q(v.formula2)].filter(x => x !== undefined) }; return v.type === 'custom' ? { ...b, type: 'custom', formulae: [String(v.formula1 || '').replace(/^=/, '')] } : null }
/* ---------- gráficos nativos de Excel ---------- */
const unx = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const relsOf = async (zip, f) => { const p = f.replace(/([^/]+)$/, '_rels/$1.rels'), x = await zip.file(p)?.async('string'); return x ? [...x.matchAll(/<Relationship\b[^>]*>/g)].map(m => ({ id: /Id="([^"]+)"/.exec(m[0])?.[1], type: /Type="([^"]+)"/.exec(m[0])?.[1] || '', to: new URL(/Target="([^"]+)"/.exec(m[0])?.[1] || '', 'http://x/' + f).pathname.slice(1) })) : [] }
async function chartsIn(zip) {
  const list = []; let lost = 0, simple = 0; const wbx = await zip.file('xl/workbook.xml').async('string'), R = await relsOf(zip, 'xl/workbook.xml')
  for (const m of wbx.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
    const name = unx(/name="([^"]*)"/.exec(m[0])?.[1] || ''), f = R.find(r => r.id === /r:id="([^"]+)"/.exec(m[0])?.[1])?.to; if (!f) continue
    for (const dr of (await relsOf(zip, f)).filter(r => /\/drawing$/.test(r.type))) for (const c of (await relsOf(zip, dr.to)).filter(r => /\/chart(Ex)?$/.test(r.type))) {
      const x = await zip.file(c.to)?.async('string'), k = x && /<(?:c:)?(bar|line|area|pie|doughnut|bar3D|line3D|pie3D|area3D)Chart>/.exec(x); if (!k || (x.match(/<(?:c:)?\w+Chart>/g) || []).length > 1) { lost++; continue }
      const g = (s, t) => { const q = new RegExp(`<(?:c:)?${t}>[\\s\\S]*?<(?:c:)?f>([^<]+)</`).exec(s); return q ? unx(q[1]) : null }, series = [...x.matchAll(/<(?:c:)?ser>([\s\S]*?)<\/(?:c:)?ser>/g)].map(s => ({ name: g(s[1], 'tx'), ref: g(s[1], 'val'), cats: g(s[1], 'cat') })).filter(s => parseRef(s.ref || '')); if (!series.length) { lost++; continue }
      const T = /<(?:c:)?title>([\s\S]*?)<\/(?:c:)?title>/.exec(x), title = T ? [...T[1].matchAll(/<a:t>([^<]*)</g)].map(q => unx(q[1])).join('') : '', kind = k[1].replace('3D', ''), h = /barDir val="bar"/.test(x)
      if (!/folio/i.test(x.slice(0, 400))) simple++; list.push({ id: id(), part: c.to, type: kind === 'bar' ? h ? 'hbar' : 'bar' : kind === 'doughnut' ? 'pie' : kind, title, sheet: name, cats: series[0].cats, series: series.map(({ name, ref }) => ({ name, ref })), stack: /grouping val="stacked"/.test(x) })
    }
  }
  return { list, lost, simple }
}
const PAL = ['257DE0', 'F47230', '00B894', 'F2A600', 'EE7FAC', '008A17', '6A4CE2', 'EC4647']
function chartXml(c, d) {
  const cell = (r, o) => { const p = parseRef(r), s = p && Object.values(d.sheets).find(q => q.name === (p.sheet || c.sheet)), l = []; if (s) for (let i = p.startRow; i <= p.endRow; i++) for (let j = p.startColumn; j <= p.endColumn; j++) l.push(s.cellData?.[i]?.[j]?.v ?? null); return l }, full = r => { const p = parseRef(r); return `${quote(p.sheet || c.sheet)}!${refOf(p, true)}` }
  const str = r => { const l = cell(r); return `<c:strRef><c:f>${esc(full(r))}</c:f><c:strCache><c:ptCount val="${l.length}"/>${l.map((v, i) => v === null ? '' : `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef>` }, num = r => { const l = cell(r); return `<c:numRef><c:f>${esc(full(r))}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${l.length}"/>${l.map((v, i) => typeof v !== 'number' ? '' : `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef>` }
  const fill = h => `<a:solidFill><a:srgbClr val="${h}"/></a:solidFill>`, pie = c.type === 'pie', line = c.type === 'line'
  const ser = c.series.map((s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${s.name ? `<c:tx>${parseRef(s.name) ? str(s.name) : `<c:v>${esc(s.name)}</c:v>`}</c:tx>` : ''}<c:spPr>${line ? `<a:ln w="28575" cap="rnd">${fill(PAL[i % 8])}<a:round/></a:ln>` : pie ? '' : fill(PAL[i % 8])}</c:spPr>${line ? '<c:marker><c:symbol val="none"/></c:marker>' : c.type === 'bar' || c.type === 'hbar' ? '<c:invertIfNegative val="0"/>' : ''}${pie ? cell(s.ref).map((_, j) => `<c:dPt><c:idx val="${j}"/><c:bubble3D val="0"/><c:spPr>${fill(PAL[j % 8])}</c:spPr></c:dPt>`).join('') : ''}${c.cats ? `<c:cat>${str(c.cats)}</c:cat>` : ''}<c:val>${num(s.ref)}</c:val>${line ? '<c:smooth val="0"/>' : ''}</c:ser>`).join('')
  const st = c.stack && c.series.length > 1, ax = '<c:axId val="111"/><c:axId val="222"/>', plot = pie ? `<c:pieChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/></c:pieChart>` : line ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/>${ax}</c:lineChart>` : c.type === 'area' ? `<c:areaChart><c:grouping val="${st ? 'stacked' : 'standard'}"/><c:varyColors val="0"/>${ser}${ax}</c:areaChart>` : `<c:barChart><c:barDir val="${c.type === 'hbar' ? 'bar' : 'col'}"/><c:grouping val="${st ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${ser}<c:gapWidth val="80"/>${st ? '<c:overlap val="100"/>' : ''}${ax}</c:barChart>`
  const h = c.type === 'hbar', axes = pie ? '' : `<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="${h ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${h ? 'l' : 'b'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="222"/><c:crosses val="autoZero"/></c:catAx><c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${h ? 'b' : 'l'}"/><c:majorGridlines><c:spPr><a:ln w="6350">${fill('E1E4E3')}</a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr><c:crossAx val="111"/><c:crosses val="${h ? 'max' : 'autoZero'}"/></c:valAx>`
  const title = c.title ? `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1300" b="1"/></a:pPr><a:r><a:rPr lang="es-ES" sz="1300" b="1"/><a:t>${esc(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` : '<c:autoTitleDeleted val="1"/>'
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<!--Folio--><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>${title}<c:plotArea><c:layout/>${plot}${axes}</c:plotArea>${pie || c.series.length > 1 ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>' : ''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`
}
async function chartsOut(bytes, charts, d) {
  const zip = await JSZip.loadAsync(bytes), wbx = await zip.file('xl/workbook.xml').async('string'), R = await relsOf(zip, 'xl/workbook.xml'); let types = await zip.file('[Content_Types].xml').async('string'), add = ''; const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  let n = 0, dn = 0; const free = (r, i) => { while (zip.file(r(i))) i++; return i }
  for (const m of wbx.matchAll(/<sheet\b[^>]*>/g)) {
    const name = unx(/name="([^"]*)"/.exec(m[0])[1]), mine = charts.filter(c => c.sheet === name); if (!mine.length) continue; const f = R.find(r => r.id === /r:id="([^"]+)"/.exec(m[0])[1]).to, s = Object.values(d.sheets).find(q => q.name === name)
    let last = 0; for (const row of Object.values(s.cellData || {})) for (const [c, v] of Object.entries(row || {})) if (v && (v.v !== undefined || v.f)) last = Math.max(last, +c)
    const own = (await relsOf(zip, f)).find(r => /\/drawing$/.test(r.type))?.to, ownX = own && await zip.file(own)?.async('string'), pre = ownX ? 'rIdF' : 'rId'; for (const q of (ownX || '').matchAll(/<xdr:to>\s*<xdr:col>(\d+)/g)) last = Math.max(last, +q[1])
    dn = free(i => `xl/drawings/drawingFolio${i}.xml`, dn + 1); let an = '', dr = ''
    mine.forEach((c, i) => { n = free(i => `xl/charts/chart${i}.xml`, n + 1); zip.file(`xl/charts/chart${n}.xml`, chartXml(c, d)); add += `<Override PartName="/xl/charts/chart${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`; dr += `<Relationship Id="${pre}${i + 1}" Type="${REL}/chart" Target="/xl/charts/chart${n}.xml"/>`; const top = 1 + i * 17, q = c.sitio, E = v => Math.max(0, Math.round(v * 9525)), tag = q ? 'oneCellAnchor' : 'twoCellAnchor', ptn = (t, c, r, x = 0, y = 0) => `<xdr:${t}><xdr:col>${c}</xdr:col><xdr:colOff>${x}</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>${y}</xdr:rowOff></xdr:${t}>`; an += `<xdr:${tag}>${q ? ptn('from', q.c, q.r, E(q.dx), E(q.dy)) + `<xdr:ext cx="${E(q.w)}" cy="${E(q.h)}"/>` : ptn('from', last + 2, top) + ptn('to', last + 9, top + 16)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + (ownX ? 90001 : 2)}" name="Gráfico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${pre}${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:${tag}>` })
    if (ownX) { // ya hay dibujos en esta hoja: los nuevos se añaden a los suyos
      const rn = own.replace(/([^/]+)$/, '_rels/$1.rels'), rx = await zip.file(rn)?.async('string'), NSX = `xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"`, open = (ownX.match(/<(?:\w+:)?wsDr\b[^>]*?>/) || [''])[0], anc = an.replace(/<xdr:(two|one)CellAnchor>/g, (m, a) => `<xdr:${a}CellAnchor ${NSX}>`)
      zip.file(own, /\/>$/.test(open) ? ownX.replace(open, () => `<xdr:wsDr ${NSX}>${anc}</xdr:wsDr>`) : ownX.replace(/<\/(?:\w+:)?wsDr>\s*$/, q => anc + q)); zip.file(rn, rx ? rx.replace(/<Relationships\b([^>]*?)\/>/, '<Relationships$1></Relationships>').replace('</Relationships>', dr + '</Relationships>') : `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${dr}</Relationships>`); continue
    }
    const D = `xl/drawings/drawingFolio${dn}.xml`; zip.file(D, `${H}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}">${an}</xdr:wsDr>`); zip.file(`xl/drawings/_rels/drawingFolio${dn}.xml.rels`, `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${dr}</Relationships>`); add += `<Override PartName="/${D}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
    const rf = f.replace(/([^/]+)$/, '_rels/$1.rels'), rel = `<Relationship Id="rIdFolio" Type="${REL}/drawing" Target="../drawings/drawingFolio${dn}.xml"/>`, old = await zip.file(rf)?.async('string'); zip.file(rf, old && /<\/Relationships>/.test(old) ? old.replace('</Relationships>', rel + '</Relationships>') : `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`)
    let x = await zip.file(f).async('string'); const at = x.search(/<(legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b|<\/worksheet>/); x = x.slice(0, at) + '<drawing r:id="rIdFolio"/>' + x.slice(at); if (!/xmlns:r=/.test(x)) x = x.replace('<worksheet ', `<worksheet xmlns:r="${REL}" `); zip.file(f, x)
  }
  zip.file('[Content_Types].xml', types.replace('</Types>', add + '</Types>')); return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
/* ---------- CSV ---------- */
const NUM = /^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/, NUME = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/
export function csvRows(buf) {
  let t = Buffer.from(buf).toString('utf8'); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(buf); t = t.replace(/^\ufeff/, ''); const m = /^sep=(.)\r?\n/i.exec(t); if (m) t = t.slice(m[0].length)
  const head = t.slice(0, 5000).replace(/"[^"]*"/g, ''), sep = m?.[1] || [';', '\t', ',', '|'].map(s => [s, head.split(s).length]).sort((a, b) => b[1] - a[1])[0][0], rows = []; let row = [], f = '', q = false
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c } else if (c === '"' && !f) q = true; else if (c === sep) { row.push(f); f = '' } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = '' } else f += c }
  if (f || row.length) { row.push(f); rows.push(row) } return { rows, sep }
}
export const typed = (rows, sep) => { const all = rows.slice(0, 3000).flat().map(s => s.trim()), dmy = !all.some(s => /^\d{1,2}[/-](1[3-9]|2\d|3[01])[/-]\d{4}$/.test(s)), es = sep !== ',' && !all.some(s => /^-?\d+\.\d{1,2}$/.test(s)) || all.some(s => /^-?[\d.]+,\d{1,2}$/.test(s)); return s => { const x = s.trim(); if (!x) return null; if (/^0\d/.test(x) || x.replace(/\D/g, '').length > 15) return { v: s, t: 1 }; if (es ? NUM.test(x) : NUME.test(x)) return { v: +(es ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, '')), t: 2 }; const e = /^(-?[\d.]+(?:,\d+)?) ?€$/.exec(x); if (e && NUM.test(e[1])) return { v: +e[1].replace(/\./g, '').replace(',', '.'), t: 2, s: { n: { pattern: '#,##0.00 "€"' } } }; const f = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(x); if (f && dmy && +f[1] >= 1 && +f[1] <= 31 && +f[2] >= 1 && +f[2] <= 12) { const u = new Date(Date.UTC(+f[3], f[2] - 1, +f[1])); if (u.getUTCDate() === +f[1] && +f[3] >= 1900) return { v: serial(u), t: 2, s: { n: { pattern: 'dd/mm/yyyy' } } } } return { v: s, t: 1 } } }
export function fromRows(rows, name, sheet = 'Hoja 1') { const cellData = {}; let w = 0; rows.forEach((r, i) => { w = Math.max(w, r.length); r.forEach((v, j) => { const c = v && typeof v === 'object' ? v : v === null || v === undefined || v === '' ? null : typeof v === 'number' ? { v, t: 2 } : { v: String(v), t: 1 }; if (c) (cellData[i] ||= {})[j] = c }) }); const columnData = {}; for (let j = 0; j < Math.min(w, 200); j++) { let n = 8; for (const r of rows.slice(0, 200)) { const v = r[j]; n = Math.max(n, String((v && typeof v === 'object' ? v.v : v) ?? '').length + (v?.s?.n ? 5 : 0)) } columnData[j] = { w: Math.min(320, n * 7 + 22) } } return { id: 'libro', name, locale: 'esES', styles: {}, sheetOrder: ['h1'], sheets: { h1: { id: 'h1', name: sheet, cellData, columnData, rowCount: Math.max(200, rows.length + 60), columnCount: Math.max(26, w + 8) } }, resources: [], custom: { charts: [] } } }
export function readCsv(buf, name) { const { rows, sep } = csvRows(buf), t = typed(rows, sep); return { data: fromRows(rows.map(r => r.map(t)), name), lost: [] } }
export function writeCsv(rows) { return Buffer.from('\ufeff' + rows.map(r => r.map(v => { const s = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(';')).join('\r\n'), 'utf8') }
