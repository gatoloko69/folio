/* Guardar un Excel sin perder lo que Folio no maneja: fotos, tablas dinámicas, macros, segmentaciones, botones…
   Se parte del archivo original y solo se cambian las piezas que Folio conoce: celdas, estilos, anchos, notas, filtros y gráficos editados.
   Las filas y columnas llevan una marca con su sitio de origen, así se sabe adónde ha ido a parar cada cosa. */
import JSZip from 'jszip'
import { axis } from '../ui/sitios.mjs'
import { sinEstirar } from './vista.mjs'
import { alDia } from './dinamicas.mjs'
const NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const unx = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([\da-f]+);/gi, (m, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&amp;/g, '&'), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const nope = m => { throw Object.assign(new Error(m), { conserva: true }) }
/* ---------- XML, lo justo ---------- */
const TAG = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<(\/?)([\w:.-]+)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g
const ATR = new Map()
export const attr = (t, k) => { let r = ATR.get(k); if (!r) ATR.set(k, r = new RegExp(`(?:^|\\s)${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)); const m = r.exec(t); return m ? unx(m[1] ?? m[2]) : null }
export const setAttr = (tag, k, v) => { const r = new RegExp(`\\s${k}\\s*=\\s*(?:"[^"]*"|'[^']*')`), x = ` ${k}="${v === null ? '' : esc(v)}"`; return v === null ? tag.replace(r, '') : r.test(tag) ? tag.replace(r, () => x) : tag.replace(/^<[\w:.-]+/, a => a + x) }
/** parte un documento en su etiqueta principal y sus hijos directos; las celdas van de golpe porque pueden ser muchísimas */
export function kids(xml) {
  const out = []; let depth = 0, at = 0, open = null, name = ''; TAG.lastIndex = 0; let m
  while ((m = TAG.exec(xml))) {
    if (!m[2]) continue; const [all, end, n, , self] = m
    if (!open) { open = all; if (self) return { open: all.replace(/\/>$/, '>'), kids: [], name: n }; name = n; continue }
    if (!end) { if (!depth) { at = m.index; if (self) { out.push({ n, x: all }); continue } if (n === 'sheetData' || n === 'sst') { const z = xml.indexOf(`</${n}>`, TAG.lastIndex) + n.length + 3; out.push({ n, x: xml.slice(at, z) }); TAG.lastIndex = z; continue } } if (!self) depth++ }
    else { depth--; if (depth < 0) break; if (!depth) out.push({ n, x: xml.slice(at, TAG.lastIndex) }) }
  }
  return { open, kids: out, name }
}
export const join = k => HEAD + k.open + k.kids.map(q => q.x).join('') + `</${k.name}>`
/** algunos programas escriben <x:row> en vez de <row> */
export const plain = xml => { const m = /^\ufeff?(?:\s|<\?[\s\S]*?\?>|<!--[\s\S]*?-->)*<(\w+):\w+/.exec(xml.slice(0, 3000)); xml = xml.replace(/^\ufeff/, ''); return m ? xml.replace(new RegExp(`(</?)${m[1]}:`, 'g'), '$1').replace(`xmlns:${m[1]}=`, 'xmlns=') : xml }
const nsJoin = (a, b) => { for (const m of b.matchAll(/\sxmlns:(\w+)="[^"]*"/g)) if (!new RegExp(`\\sxmlns:${m[1]}=`).test(a)) a = a.replace(/\s*\/?>$/, m[0] + '>'); const i = [...new Set([...(attr(a, 'mc:Ignorable') || '').split(/\s+/), ...(attr(b, 'mc:Ignorable') || '').split(/\s+/)])].filter(p => p && new RegExp(`\\sxmlns:${p}=`).test(a)); return i.length && /xmlns:mc=/.test(a) ? setAttr(a, 'mc:Ignorable', i.join(' ')) : a }
/* ---------- piezas y enlaces entre ellas ---------- */
const relPath = f => f.replace(/([^/]*)$/, '_rels/$1.rels'), absOf = (from, to) => decodeURI(new URL(to, 'http://x/' + from).pathname.slice(1))
class Pack {
  static async of(bytes) { const p = new Pack(); p.zip = await JSZip.loadAsync(bytes); p.low = new Map(Object.keys(p.zip.files).map(f => [f.toLowerCase(), f])); return p }
  real(f) { return this.zip.files[f] ? f : this.low.get(f.toLowerCase()) || f }
  text(f) { return this.zip.file(this.real(f))?.async('string') }
  put(f, x) { this.zip.file(this.real(f), x) }
  async rels(f) { const x = await this.text(relPath(f)); return x ? [...x.matchAll(/<(?:\w+:)?Relationship\b(?:"[^"]*"|'[^']*'|[^'">])*>/g)].map(([t]) => { const ext = attr(t, 'TargetMode') === 'External', to = attr(t, 'Target') || ''; return { id: attr(t, 'Id'), type: attr(t, 'Type') || '', ext, target: to, to: ext ? null : absOf(f, to) } }) : [] }
  setRels(f, l) { const p = relPath(f); if (!l.length) return this.zip.remove(this.real(p)); this.put(p, `${HEAD}<Relationships xmlns="${PKG}relationships">${l.map(r => `<Relationship Id="${esc(r.id)}" Type="${esc(r.type)}" Target="${esc(r.ext ? r.target : '/' + encodeURI(r.to))}"${r.ext ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`) }
}
const kind = (r, k) => new RegExp(`/${k}$`, 'i').test(r.type)
/* ---------- adónde ha ido cada fila, columna y hoja ---------- */
const colName = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s }, colIndex = s => [...s.toUpperCase()].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1
const quote = n => /^[\p{L}_][\p{L}\d_.]*$/u.test(n) && !/^[A-Z]{1,3}\d+$/i.test(n) ? n : `'${n.replace(/'/g, "''")}'`
/** deja en cada fila y columna usada una marca con su número: el motor de la hoja la mueve con ella */
export function mark(sheet, rows, cols) { for (let r = 0; r < Math.min(rows, 60000); r++) (sheet.rowData[r] ||= {}).custom = { f: r }; for (let c = 0; c < Math.min(cols, 702); c++) (sheet.columnData[c] ||= {}).custom = { f: c } }
function places(d, base) {
  const S = {}; for (const [key, b] of Object.entries(base.sheets)) { const s = d.sheetOrder.includes(key) && d.sheets[key]; S[key] = s ? { key, old: b.name, name: s.name, rows: axis(s.rowData, b.rows), cols: axis(s.columnData, b.cols) } : { key, old: b.name, gone: true } }
  const byOld = new Map(Object.values(S).map(s => [s.old.toLowerCase(), s])), same = Object.values(S).every(s => !s.gone && s.name === s.old && s.rows.same && s.cols.same)
  const pair = (ax, a, b) => { if (a > b) [a, b] = [b, a]; const x = ax.at(a, 1), y = ax.at(b, -1); return x === null || y === null || x > y ? null : [x, y] }
  const REF = /(?<![\p{L}\d_.\]\[$!'])((?:'(?:[^']|'')+'|[\p{L}_][\p{L}\d_.]*)!)?(?:(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?::(\$?)([A-Z]{1,3})(\$?)(\d{1,7}))?|(\$?)([A-Z]{1,3}):(\$?)([A-Z]{1,3})|(\$?)(\d{1,7}):(\$?)(\d{1,7}))(?![\p{L}\d_.(!\[])/gu
  /** traduce las referencias de una fórmula. home: la hoja a la que se refieren las que no llevan nombre */
  const formula = (f, home) => same ? f : f.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : part.replace(REF, (m, sh, d1, c1, d2, r1, d3, c2, d4, r2, e1, k1, e2, k2, g1, n1, g2, n2) => {
    const nm = sh && (sh[0] === "'" ? sh.slice(1, -2).replace(/''/g, "'") : sh.slice(0, -1)); if (nm && /\[/.test(nm)) return m; const s = nm ? byOld.get(nm.toLowerCase()) : home; if (!s) return m; if (s.gone) return '#REF!'; const pre = nm ? quote(s.name) + '!' : ''
    if (c1) { const C = pair(s.cols, colIndex(c1), colIndex(c2 || c1)), R = pair(s.rows, r1 - 1, (r2 || r1) - 1); if (!C || !R) return pre + '#REF!'; const a = `${d1}${colName(C[0])}${d2}${R[0] + 1}`; return pre + (c2 ? `${a}:${d3}${colName(C[1])}${d4}${R[1] + 1}` : a) }
    if (k1) { const C = pair(s.cols, colIndex(k1), colIndex(k2)); return C ? `${pre}${e1}${colName(C[0])}:${e2}${colName(C[1])}` : pre + '#REF!' } const R = pair(s.rows, n1 - 1, n2 - 1); return R ? `${pre}${g1}${R[0] + 1}:${g2}${R[1] + 1}` : pre + '#REF!'
  })).join('')
  const sq = (v, s) => s.rows.same && s.cols.same ? v : v.split(/\s+/).map(r => formula(r, s)).filter(r => !/#REF/.test(r)).join(' ')
  return { S, same, formula, sq, byOld }
}
const rect = r => { const m = /^\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?$/i.exec(r || ''); if (!m) return null; const a = [colIndex(m[1]), m[2] - 1], b = m[3] ? [colIndex(m[3]), m[4] - 1] : a; return { c0: Math.min(a[0], b[0]), r0: Math.min(a[1], b[1]), c1: Math.max(a[0], b[0]), r1: Math.max(a[1], b[1]) } }, refOf = q => { const a = colName(q.c0) + (q.r0 + 1), b = colName(q.c1) + (q.r1 + 1); return a === b ? a : a + ':' + b }, over = (a, b) => a && b && a.c0 <= b.c1 && b.c0 <= a.c1 && a.r0 <= b.r1 && b.r0 <= a.r1
/** mueve los dibujos con sus filas y columnas, sin que se queden sin tamaño */
function anchors(xml, s) {
  if (s.rows.same && s.cols.same) return xml; const P = '((?:\\w+:)?)', num = (x, k) => +(new RegExp(`<(?:\\w+:)?${k}>\\s*(\\d+)`).exec(x) || [])[1], set = (x, k, v) => x.replace(new RegExp(`(<(?:\\w+:)?${k}>)\\s*\\d+`), `$1${v}`)
  return xml.replace(new RegExp(`<${P}from>([\\s\\S]*?)</\\1from>(?:(\\s*)<${P}to>([\\s\\S]*?)</\\4to>)?`, 'g'), (m, p, a, gap, p2, b) => {
    const r = num(a, 'row'), c = num(a, 'col'), top = s.rows.at(r) ?? s.rows.at(r, -1) ?? 0, left = s.cols.at(c) ?? s.cols.at(c, -1) ?? 0, one = `<${p}from>${set(set(a, 'row', top), 'col', left)}</${p}from>`; if (b === undefined) return one
    const R = num(b, 'row'), C = num(b, 'col'), low = s.rows.at(R) ?? top + R - r, right = s.cols.at(C) ?? left + C - c; return `${one}${gap}<${p2}to>${set(set(b, 'row', low > top || R === r ? low : top + R - r), 'col', right > left || C === c ? right : left + C - c)}</${p2}to>`
  })
}
const vml = (x, s) => s.rows.same && s.cols.same ? x : x.replace(/<x:Anchor>([^<]*)<\/x:Anchor>/g, (m, v) => { const n = v.split(',').map(Number); if (n.length !== 8) return m; const l = s.cols.at(n[0]) ?? n[0], t = s.rows.at(n[2]) ?? n[2]; return `<x:Anchor>${[l, n[1], t, n[3], Math.max(l + (n[4] > n[0] ? 1 : 0), s.cols.at(n[4]) ?? l + n[4] - n[0]), n[5], Math.max(t + (n[6] > n[2] ? 1 : 0), s.rows.at(n[6]) ?? t + n[6] - n[2]), n[7]].join(', ')}</x:Anchor>` }).replace(/<x:Row>(\d+)<\/x:Row>/g, (m, v) => `<x:Row>${s.rows.at(+v) ?? v}</x:Row>`).replace(/<x:Column>(\d+)<\/x:Column>/g, (m, v) => `<x:Column>${s.cols.at(+v) ?? v}</x:Column>`)
/* ---------- el orden que exige Excel dentro de una hoja ---------- */
const ORDER = 'sheetPr dimension sheetViews sheetFormatPr cols sheetData sheetCalcPr sheetProtection protectedRanges scenarios autoFilter sortState dataConsolidate customSheetViews mergeCells phoneticPr conditionalFormatting dataValidations hyperlinks printOptions pageMargins pageSetup headerFooter rowBreaks colBreaks customProperties cellWatches ignoredErrors smartTags drawing legacyDrawing legacyDrawingHF drawingHF picture oleObjects controls webPublishItems tableParts extLst'.split(' ')
const rank = k => { const i = ORDER.indexOf(k.n === 'mc:AlternateContent' ? /<controls\b/.test(k.x) ? 'controls' : /<oleObjects\b/.test(k.x) ? 'oleObjects' : 'drawing' : k.n); return i < 0 ? 99 : i }
const OURS = new Set(['dimension', 'sheetViews', 'sheetFormatPr', 'cols', 'sheetData', 'mergeCells', 'conditionalFormatting', 'dataValidations', 'autoFilter', 'legacyDrawing', 'hyperlinks', 'sortState', 'customSheetViews', 'phoneticPr', 'sheetCalcPr', 'cellWatches', 'smartTags'])
const RAWCF = /\btype="(iconSet|beginsWith|endsWith|notContainsText|containsErrors|notContainsErrors|timePeriod)"/
/* ---------- estilos ---------- */
/** se quedan los del original y solo se añaden los que se hayan cambiado en Folio */
function styles(oX, wX) {
  const o = kids(plain(oX)), w = kids(plain(wX)), of = n => o.kids.find(k => k.n === n), inner = (d, n) => { const k = d.kids.find(k => k.n === n); return k ? kids(k.x).kids.map(q => q.x) : [] }
  const L = {}, W = {}; for (const n of ['fonts', 'fills', 'borders', 'cellXfs', 'dxfs', 'numFmts']) { L[n] = inner(o, n); W[n] = inner(w, n) } const n0 = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.length])), dxf = i => add('dxfs', W.dxfs[i])
  const add = (n, x) => { const i = L[n].indexOf(x); return i >= 0 ? i : L[n].push(x) - 1 }, FO = 'b i strike condense extend outline shadow u vertAlign sz color name family charset scheme'.split(' '), font = x => { const k = kids(x); return `<font>${k.kids.sort((a, b) => FO.indexOf(a.n) - FO.indexOf(b.n)).map(q => q.x).join('')}</font>` }, made = new Map(), prots = new Map()
  const fmt = id => { if (+id < 164) return id; const x = W.numFmts.find(q => attr(q, 'numFmtId') === String(id)), code = x && attr(x, 'formatCode'), had = L.numFmts.find(q => attr(q, 'formatCode') === code); if (!x) return 0; if (had) return attr(had, 'numFmtId'); const n = Math.max(163, ...L.numFmts.map(q => +attr(q, 'numFmtId'))) + 1; L.numFmts.push(`<numFmt numFmtId="${n}" formatCode="${esc(code)}"/>`); return n }
  /** estilo de Folio → su número en el libro */
  const use = i => { if (!made.has(i)) { let x = W.cellXfs[i] || W.cellXfs[0], t = /^<xf\b[^>]*>/.exec(x)[0], q = t; q = setAttr(q, 'fontId', add('fonts', font(W.fonts[+attr(t, 'fontId') || 0]))); q = setAttr(q, 'fillId', add('fills', W.fills[+attr(t, 'fillId') || 0])); q = setAttr(q, 'borderId', add('borders', W.borders[+attr(t, 'borderId') || 0])); q = setAttr(q, 'numFmtId', fmt(attr(t, 'numFmtId') || 0)); q = setAttr(q, 'xfId', 0); for (const k of ['applyFont', 'applyFill', 'applyBorder', 'applyNumberFormat']) q = setAttr(q, k, 1); made.set(i, add('cellXfs', q + x.slice(t.length))) } return made.get(i) }
  const prot = L.cellXfs.map(x => { const m = /<protection\b[^>]*>/.exec(x); return m && (/locked="(0|false)"/.test(m[0]) || /hidden="(1|true)"/.test(m[0])) ? m[0].replace(/\/?>$/, '/>') : null })
  /** el mismo estilo, pero en una celda sin bloquear */
  const free = (i, p) => { const k = i + p; if (!prots.has(k)) { const x = L.cellXfs[i], t = /^<xf\b[^>]*>/.exec(x)[0], body = /\/>$/.test(t) ? '' : x.slice(t.length).replace(/<\/xf>$/, '').replace(/<protection\b[^>]*\/>/g, ''); prots.set(k, add('cellXfs', setAttr(t.replace(/\/>$/, '>'), 'applyProtection', 1) + body + p + '</xf>')) } return prots.get(k) }
  const done = () => { const SO = 'numFmts fonts fills borders cellStyleXfs cellXfs cellStyles dxfs tableStyles colors extLst'.split(' '); for (const n of Object.keys(L)) if (L[n].length !== n0[n]) { const k = of(n), x = `${k ? setAttr(kids(k.x).open, 'count', L[n].length) : `<${n} count="${L[n].length}">`}${L[n].join('')}</${n}>`; k ? k.x = x : o.kids.push({ n, x }) } return join({ open: nsJoin(o.open, w.open), name: 'styleSheet', kids: o.kids.sort((a, b) => SO.indexOf(a.n) - SO.indexOf(b.n)) }) }
  return { dxf, prot, free, use, done, n: n0.cellXfs }
}
/** dos estilos de Folio son iguales aunque cambie el orden de sus datos */
export const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(e => e[1] !== null && e[1] !== undefined).sort((a, b) => a[0] < b[0] ? -1 : 1)) : x)
/* ---------- celdas ---------- */
const ROW = /<row\b((?:"[^"]*"|[^">])*?)(\/>|>([\s\S]*?)<\/row>)/g, CELL = /<c\b((?:"[^"]*"|[^">])*?)(?:\/>|>([\s\S]*?)<\/c>)/g
/** lo que las celdas originales traían y el modelo de Folio no guarda */
function extras(xml, rich, st, guarded, s) {
  const out = new Map(), rows = new Map(), xfs = new Map(); let r = -1
  for (const m of (/<sheetData>([\s\S]*)<\/sheetData>/.exec(xml.replace(/<sheetData\s[^>]*>/, '<sheetData>'))?.[1] || '').matchAll(ROW)) {
    r = attr(m[1], 'r') ? attr(m[1], 'r') - 1 : r + 1; const nr = s.rows.has(r) ? s.rows.at(r) : null; if (nr === null) continue; const ol = attr(m[1], 'outlineLevel'), cl = attr(m[1], 'collapsed'); const rs = attr(m[1], 's'), line = []; xfs.set(nr, line); if (ol || cl || rs) rows.set(nr, (rs ? ` s="${rs}" customFormat="1"` : '') + (ol ? ` outlineLevel="${ol}"` : '') + (cl ? ` collapsed="${cl}"` : ''))
    let c = -1; for (const q of (m[3] || '').matchAll(CELL)) {
      const a = q[1], ref = attr(a, 'r'); c = ref ? colIndex(ref.replace(/\d+/, '')) : c + 1; if (s.cols.has(c)) line[s.cols.at(c)] = +(attr(a, 's') || 0); const body = q[2] || '', o = {}, vm = attr(a, 'vm'), t = attr(a, 't'), xf = +(attr(a, 's') || 0)
      if (vm && !/<f\b/.test(body)) o.vm = { vm, body, t }; if (t === 's') { const x = rich.get(+/<v>(\d+)/.exec(body)?.[1]); if (x) o.rich = x } else if (t === 'inlineStr' && /<r>/.test(body)) { const x = /<is>([\s\S]*)<\/is>/.exec(body)?.[1]; if (x) o.rich = { x: `<si>${x}</si>`, text: siText(x) } }
      const f = /<f\b([^>]*)>([^<]*)<\/f>/.exec(body), ft = f && attr(f[1], 't'); if (f && (ft === 'array' || !ft && /\[/.test(f[2]))) o.f = { raw: f[0], text: f[2], cm: attr(a, 'cm') }; if (guarded && st.prot[xf]) o.p = st.prot[xf]
      if (Object.keys(o).length && s.cols.has(c)) out.set(colName(s.cols.at(c)) + (nr + 1), o)
    }
  }
  return { cells: out, rows, xfs }
}
const siText = x => [...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([^<]*)<\/t>)/g)].map(m => unx(m[1] || '')).join('')
export const FOTO = 'Foto'
/**
 * original: los bytes del archivo tal como se abrió. nuevo: lo que Folio escribiría desde cero. d: el modelo de la hoja.
 * tools: { tables, notes, untable, chartXml, chartsOut, macros }
 */
export async function graft(original, nuevo, d, tools) {
  const O = await Pack.of(original), W = await Pack.of(nuevo), base = d.custom.base, lost = [], P = places(d, base), { S } = P
  const root = (await O.rels('')).find(r => kind(r, 'officeDocument'))?.to, wbX = root && await O.text(root); if (!wbX || /purl\.oclc\.org/.test(wbX)) nope('formato no previsto')
  const wb = kids(plain(wbX)), wbk = n => wb.kids.find(k => k.n === n), oR = await O.rels(root), wR = await W.rels('xl/workbook.xml'), wWb = kids(plain(await W.text('xl/workbook.xml')))
  let types = await O.text('[Content_Types].xml'); const over_ = [], partType = (f, t) => over_.push([f, t]), T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const one = k => oR.find(r => kind(r, k)), dir = root.replace(/[^/]*$/, ''), stF = one('styles')?.to || dir + 'styles.xml', ssF = one('sharedStrings')?.to || dir + 'sharedStrings.xml'
  const st = styles(await O.text(stF) || await W.text('xl/styles.xml'), await W.text('xl/styles.xml')), look = new Map(), lookOf = x => { const k = typeof x === 'string' ? x : null; if (k === null) return canon(x || {}); if (!look.has(k)) look.set(k, canon(d.styles?.[k] || {})); return look.get(k) }, sAll = x => x.replace(/(<c\b[^>]*?\ss=")(\d+)"/g, (m, a, n) => `${a}${st.use(+n)}"`)
  /* textos: los de Folio, más los que llevaban letras de varios colores */
  const rich = new Map(); [...(await O.text(ssF) || '').matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].forEach((m, i) => { if (m[1] && /<(?:\w+:)?r>/.test(m[1])) rich.set(i, { x: plain0(m[0]), text: siText(plain0(m[1])) }) })
  let ss = await W.text('xl/sharedStrings.xml') || `${HEAD}<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"></sst>`; const wSi = [...ss.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => siText(m[1] || '')), addSi = [], siAt = new Map(), richIx = x => { if (!siAt.has(x)) { siAt.set(x, wSi.length + addSi.length); addSi.push(x) } return siAt.get(x) }
  /* hojas */
  const oSheets = kids(wbk('sheets').x).kids.map(k => ({ tag: k.x, name: attr(k.x, 'name'), id: attr(k.x, 'sheetId'), rel: attr(k.x, 'r:id') || attr(k.x, '\\w+:id') })), wSheets = kids(wWb.kids.find(k => k.n === 'sheets').x).kids.map(k => ({ name: attr(k.x, 'name'), rel: attr(k.x, 'r:id'), state: attr(k.x, 'state') }))
  const rels = oR.filter(r => !kind(r, 'calcChain')), order = []; let nextId = Math.max(0, ...oSheets.map(s => +s.id)) + 1, nNew = 0
  const yaHay = Object.keys(O.zip.files), ocupa = n => oR.some(r => r.id === `rIdFolio${n}`) || yaHay.some(f => new RegExp(`(^|/)(sheet${n}\\.xml|nueva${n}-[^/]*)$`, 'i').test(f))
  const sheetFile = new Map(), renamed = [], cutCols = [], tableFiles = []
  for (const [i, key] of d.sheetOrder.entries()) {
    const ws = wSheets[i], wf = wR.find(r => r.id === ws.rel).to, wx = kids(plain(await W.text(wf))), wrel = await W.rels(wf), s = S[key], from = s && oSheets.find(q => q.name === s.old)
    for (const k of wx.kids) { if (k.n === 'sheetData') k.x = k.x.replace(/ x14ac:dyDescent="[^"]*"/g, ''); if (k.n === 'sheetFormatPr') k.x = k.x.replace(/ x14ac:\w+="[^"]*"/g, '') } const dxf = () => { for (const k of wx.kids) if (k.n === 'conditionalFormatting') k.x = k.x.replace(/dxfId="(\d+)"/g, (m, n) => `dxfId="${st.dxf(+n)}"`) }
    if (!from) { // una hoja que no estaba: va tal cual
      do nNew++; while (ocupa(nNew)); const f = `${dir}worksheets/sheet${nNew}.xml`, id = `rIdFolio${nNew}`, R = []; // el nombre «sheetN» importa: hay lectores que solo miran esos for (const r of wrel) { if (!r.ext) { const to = r.to.replace(/([^/]+)$/, `nueva${nNew}-$1`); O.put(to, await W.text(r.to)); if (kind(r, 'comments')) partType(to, T + 'comments+xml'); R.push({ ...r, to }) } else R.push(r) }
      dxf(); for (const k of wx.kids) if (k.n === 'sheetData') k.x = sAll(k.x); O.put(f, join(wx)); O.setRels(f, R); partType(f, T + 'worksheet+xml'); rels.push({ id, type: NS + '/worksheet', to: f }); order.push({ name: ws.name, state: ws.state, id: nextId++, rel: id }); sheetFile.set(key, f); continue
    }
    const f = oR.find(r => r.id === from.rel).to, raw = plain(await O.text(f)), ox = kids(raw), orel = await O.rels(f), guarded = ox.kids.some(k => k.n === 'sheetProtection'), take = n => ox.kids.filter(k => k.n === n), ref = r => P.formula(r, s)
    let R = orel.filter(r => !kind(r, 'hyperlink')); const parts = wx.kids.filter(k => OURS.has(k.n)); for (const k of ox.kids) if (!OURS.has(k.n)) parts.push(k)
    /* tablas con formato */
    const wsTables = [], gone = new Set(), forced = new Map(), merges = [...(wx.kids.find(k => k.n === 'mergeCells')?.x || '').matchAll(/ref="([^"]+)"/g)].map(m => rect(m[1])), data = d.sheets[key].cellData || {}, wFilter = rect(attr(parts.find(k => k.n === 'autoFilter')?.x || '', 'ref')); let firstTable = true
    for (const r of R.filter(r => kind(r, 'table'))) {
      const t = kids(plain(await O.text(r.to))), o = rect(attr(t.open, 'ref')), at = P.same ? o : rect(ref(attr(t.open, 'ref'))), head = attr(t.open, 'headerRowCount') !== '0', tot = +(attr(t.open, 'totalsRowCount') || 0), totIn = tot && s.rows.has(o.r1)
      { const mas = !tot && Math.max(0, ...Object.values(base.ver?.dinamicas || {}).flat().filter(p => p.nueva && p.mas && p.tabla === attr(t.open, 'name')).map(p => p.mas)); if (mas && at) at.r1 += mas } // las filas añadidas debajo entran en la tabla
      if (!at || head && !s.rows.has(o.r0) || merges.some(m => over(m, at))) { gone.add(r.id); if (at) lost.push('el diseño de alguna tabla con formato'); continue }
      if (at.r1 - at.r0 < (head ? 1 : 0) + (totIn ? 1 : 0)) at.r1 = at.r0 + (head ? 1 : 0) + (totIn ? 1 : 0); wsTables.push(at); 
      const back = s.cols.same ? null : s.cols.back(), tc = kids(t.kids.find(k => k.n === 'tableColumns').x).kids.map(k => k.x), used = new Set(), cols = []; let id = Math.max(...tc.map(x => +attr(x, 'id'))) + 1
      for (let c = at.c0; c <= at.c1; c++) {
        const old = back ? back.has(c) ? back.get(c) : null : c, own = old !== null && old >= o.c0 && old <= o.c1 ? tc[old - o.c0] : null, cell = head ? data[at.r0]?.[c] : null, was = own && unx(attr(own, 'name') || '').replace(/_x000a_/gi, '\n'); let name = head ? String(cell?.p?.body?.dataStream?.replace(/\r\n$/, '') ?? cell?.v ?? '').replace(/\r\n?/g, '\n') : was || ''
        const typed = name; if (!name.trim()) name = `Columna${c - at.c0 + 1}`; const b = name; for (let n = 2; used.has(name.toLowerCase()); n++) name = b + n; used.add(name.toLowerCase()); if (own && was !== name) renamed.push([was, name]); if (head && (name !== typed || typeof cell?.v !== 'string' || cell?.f)) forced.set(colName(c) + (at.r0 + 1), name)
        const wire = name.replace(/\n/g, '_x000a_'); if (!own) cols.push(`<tableColumn id="${id++}" name="${esc(wire)}"/>`); else { let x = own.replace(/^<tableColumn\b(?:"[^"]*"|[^">])*>/, m => { let q = was === name ? m : setAttr(m, 'name', wire); if (tot && !totIn) for (const a of ['totalsRowLabel', 'totalsRowFunction', 'totalsRowDxfId', 'totalsRowCellStyle']) q = setAttr(q, a, null); return q }); if (tot && !totIn) x = x.replace(/<totalsRowFormula\b[\s\S]*?<\/totalsRowFormula>/, ''); if (!P.same) x = x.replace(/(<(?:calculatedColumn|totalsRow)Formula\b[^>]*>)([^<]*)/g, (m, a, q) => a + esc(P.formula(unx(q), s))); cols.push(x) }
      }
      if (!s.cols.same) tc.forEach((x, i) => { if (!s.cols.has(o.c0 + i)) cutCols.push(unx(attr(x, 'name')).replace(/_x000a_/gi, '\n')) }); tableFiles.push(r.to)
      const cut = t.kids.findIndex(k => k.n === 'tableColumns'); t.kids[cut].x = `<tableColumns count="${cols.length}">${cols.join('')}</tableColumns>`; let open = setAttr(t.open, 'ref', refOf(at)); if (tot && !totIn) { open = setAttr(setAttr(open, 'totalsRowCount', null), 'totalsRowShown', '0') }
      t.kids = t.kids.filter(k => !(k.n === 'autoFilter' && (firstTable && !wFilter) || k.n === 'sortState' && !P.same)); for (const k of t.kids) if (k.n === 'autoFilter') { const z = refOf({ ...at, r1: at.r1 - (totIn ? 1 : 0) }); k.x = s.cols.same ? k.x.replace(/^<autoFilter\b[^>]*>/, m => setAttr(m, 'ref', z)) : `<autoFilter ref="${z}"/>` }
      firstTable = false; O.put(r.to, join({ ...t, open }))
    }
    if (gone.size) { if (oR.some(r => /slicerCache/i.test(r.type))) nope('tabla quitada con segmentaciones'); R = R.filter(r => !gone.has(r.id)); const i = parts.findIndex(k => k.n === 'tableParts'), l = kids(parts[i].x).kids.filter(k => !gone.has(attr(k.x, 'r:id'))); l.length ? parts[i] = { n: 'tableParts', x: `<tableParts count="${l.length}">${l.map(k => k.x).join('')}</tableParts>` } : parts.splice(i, 1) }
    /* el filtro de la hoja: el de una tabla ya va dentro de ella; si no se ha tocado, se queda con lo que tenía elegido */
    const fi = parts.findIndex(k => k.n === 'autoFilter'), oF = take('autoFilter')[0], res = tools.res('SHEET_FILTER_PLUGIN')?.[key]; let filter = fi >= 0
    if (fi >= 0) { if (wsTables.some(t => over(t, wFilter))) { parts.splice(fi, 1); filter = false } else if (oF && !res?.filterColumns?.length && s.cols.same && ref(attr(oF.x, 'ref')).replace(/\$/g, '') === attr(parts[fi].x, 'ref')) parts[fi] = { n: 'autoFilter', x: oF.x.replace(/^<autoFilter\b[^>]*>/, m => setAttr(m, 'ref', attr(parts[fi].x, 'ref'))) } }
    /* celdas */
    const X = extras(raw, rich, st, guarded, s), sd = parts.find(k => k.n === 'sheetData'); sd.x = sd.x.replace(ROW, (m, a, tail, body) => {
      const n = +attr(a, 'r') - 1; let inside = body || ''; if (forced.size) for (const [ref, name] of forced) if (rect(ref).r0 === n && !new RegExp(`<c r="${ref}"`).test(inside)) { const c = rect(ref).c0, z = [...inside.matchAll(/<c r="([A-Z]+)\d+"/g)].find(q => colIndex(q[1]) > c); const cell = `<c r="${ref}"/>`; inside = z ? inside.slice(0, z.index) + cell + inside.slice(z.index) : inside + cell }
      const cells = inside.replace(CELL, (q, at, b = '') => {
        const r = attr(at, 'r'), o = X.cells.get(r), c = colIndex(r.replace(/\d+/, '')), was = X.xfs.get(n)?.[c]; let sty = attr(at, 's'), name = forced.get(r)
        { const mine = data[n]?.[c]?.s, keep = was !== undefined && base.xf?.[was] !== undefined && lookOf(mine) === base.xf[was]; let z = keep ? was : sty ? st.use(+sty) : 0; if (!keep && o?.p) z = st.free(z, o.p); sty = z ? String(z) : null; at = setAttr('<c' + at.replace(/^(?=\S)/, ' '), 's', sty).slice(2); q = `<c${at}${b ? `>${b}</c>` : '/>'}` }
        if (name !== undefined) return `<c r="${r}"${sty ? ` s="${sty}"` : ''} t="inlineStr"><is><t xml:space="preserve">${esc(name)}</t></is></c>`; if (!o) return q; const t = attr(at, 't')
        if (t === 's' && (o.rich || o.vm)) { const now = wSi[+/<v>(\d+)/.exec(b)?.[1]]; if (o.vm && now === FOTO) return `<c r="${r}"${sty ? ` s="${sty}"` : ''}${o.vm.t ? ` t="${o.vm.t}"` : ''} vm="${o.vm.vm}">${o.vm.body}</c>`; if (o.rich && now === o.rich.text.replace(/\r\n?/g, '\n')) return q.replace(/<v>\d+/, `<v>${richIx(o.rich.x)}`) }
        if (o.f && P.same && !(renamed.length && /\[/.test(o.f.text))) { const w = /<f>([^<]*)<\/f>/.exec(b); if (w && unx(w[1]) === tools.fxOut('=' + tools.untable(unx(o.f.text).replace(/_xlfn\.(_xlws\.)?|_xlpm\./g, ''), tools.tables, s.name, n))) return (o.f.cm ? q.replace(/^<c\b/, `<c cm="${o.f.cm}"`) : q).replace(/<f>[^<]*<\/f>/, () => o.f.raw) } return q
      }); return `<row${a.replace(/ (outlineLevel|collapsed|s|customFormat)="[^"]*"/g, '')}${X.rows.get(n) || ''}${cells ? `>${cells}</row>` : '/>'}`
    })
    /* columnas: agrupadas, desbloqueadas y las que quedan más allá de lo que Folio enseña */
    const oCols = take('cols').flatMap(k => kids(k.x).kids).map(k => k.x), special = oCols.filter(x => attr(x, 'outlineLevel') || attr(x, 'collapsed') || +attr(x, 'max') > 702 || +attr(x, 'style'))
    if (special.length) {
      const M = new Map(), tail = []; for (const k of kids(parts.find(q => q.n === 'cols')?.x || '<cols></cols>').kids) for (let c = +attr(k.x, 'min'); c <= Math.min(+attr(k.x, 'max'), 702); c++) M.set(c, { width: attr(k.x, 'width'), hidden: attr(k.x, 'hidden') === '1' ? '1' : null })
      for (const x of special) { for (let c = +attr(x, 'min'); c <= Math.min(702, +attr(x, 'max')); c++) { if (!s.cols.has(c - 1)) continue; const n = s.cols.at(c - 1) + 1, q = M.get(n) || { width: attr(x, 'width'), hidden: attr(x, 'hidden') }; M.set(n, { ...q, outlineLevel: attr(x, 'outlineLevel'), collapsed: attr(x, 'collapsed'), style: +attr(x, 'style') || null }) } if (+attr(x, 'max') > 702 && s.cols.same) tail.push(setAttr(x, 'min', Math.max(703, +attr(x, 'min')))) }
      const i = parts.findIndex(q => q.n === 'cols'), x = `<cols>${[...M].sort((a, b) => a[0] - b[0]).map(([c, q]) => `<col min="${c}" max="${c}"${Object.entries({ width: q.width || '9.14', style: q.style, hidden: q.hidden, customWidth: '1', outlineLevel: q.outlineLevel, collapsed: q.collapsed }).filter(e => e[1] !== null && e[1] !== undefined).map(([k, v]) => ` ${k}="${v}"`).join('')}/>`).join('')}${tail.join('')}</cols>`; i >= 0 ? parts[i].x = x : parts.push({ n: 'cols', x })
    }
    const fp = parts.findIndex(k => k.n === 'sheetFormatPr'), oP = take('sheetFormatPr')[0]; if (oP) fp >= 0 ? parts[fp] = oP : parts.push(oP)
    /* vista: la suya, salvo que se haya cambiado la cuadrícula, el zoom o los paneles fijos */
    const vw = parts.find(k => k.n === 'sheetViews'), oV = take('sheetViews')[0]; if (vw && oV) { const pane = x => { const p = /<pane\b[^>]*>/.exec(x)?.[0] || '', on = attr(p, 'state') === 'frozen'; return on ? `${+attr(p, 'xSplit') || 0},${+attr(p, 'ySplit') || 0}` : '0,0' }, w = /<sheetView\b[^>]*>/.exec(vw.x)[0]; if (pane(oV.x) === pane(vw.x)) vw.x = oV.x.replace(/<sheetView\b[^>]*>/, m => { const z = attr(w, 'zoomScale') || '100'; if ((attr(m, 'zoomScale') || '100') !== z) m = setAttr(m, 'zoomScale', z); const g = attr(w, 'showGridLines') === '0'; return g !== /^(0|false)$/.test(attr(m, 'showGridLines') || '') ? setAttr(m, 'showGridLines', g ? '0' : null) : m }) }
    /* color de la pestaña */
    const wPr = wx.kids.find(k => k.n === 'sheetPr')?.x || '', tab = /<tabColor\b[^>]*\/>/.exec(wPr)?.[0] || '', pr = parts.find(k => k.n === 'sheetPr'); if (pr) { const q = kids(pr.x), l = q.kids.filter(k => k.n !== 'tabColor').map(k => k.x).join(''); pr.x = tab + l ? `${q.open}${tab}${l}</sheetPr>` : q.open.replace(/>$/, '/>') } else if (tab) parts.push({ n: 'sheetPr', x: `<sheetPr>${tab}</sheetPr>` })
    /* reglas de color y de validación: si no se han tocado, las suyas enteras. Si no, las de Folio y las que él no maneja */
    const same = (was, now) => { const m = l => l.map(q => canon([q[0].split(/\s+/).sort().join(' '), q[1]])).sort().join('\n'); return m((was || []).map(([a, q]) => [P.sq(a, s), q]).filter(q => q[0])) === m(now) }, cfOk = take('conditionalFormatting').length && same(base.sheets[key].cf, (tools.res('SHEET_CONDITIONAL_FORMATTING_PLUGIN')?.[key] || []).map(tools.cfKey)), dvOk = take('dataValidations').length && same(base.sheets[key].dv, (tools.res('SHEET_DATA_VALIDATION_PLUGIN')?.[key] || []).map(tools.dvKey)), out_ = n => { for (let i = parts.length - 1; i >= 0; i--) if (parts[i].n === n) parts.splice(i, 1) }, move = x => P.same ? x : x.replace(/(<formula[12]?>)([^<]*)/g, (m, a, f) => a + esc(ref(unx(f))))
    if (cfOk) { out_('conditionalFormatting'); for (const k of take('conditionalFormatting')) { const q = kids(k.x), at = P.sq(attr(q.open, 'sqref'), s); if (at) parts.push({ n: k.n, x: `${setAttr(q.open, 'sqref', at)}${move(q.kids.map(z => z.x).join(''))}</conditionalFormatting>` }) } }
    if (dvOk) { out_('dataValidations'); const q = kids(take('dataValidations')[0].x), l = q.kids.map(k => { const at = P.sq(attr(k.x, 'sqref'), s); return at && move(k.x.replace(/^<dataValidation\b[^>]*>/, m => setAttr(m, 'sqref', at))) }).filter(Boolean); if (l.length) parts.push({ n: 'dataValidations', x: `${setAttr(q.open, 'count', l.length)}${l.join('')}</dataValidations>` }) }
    if (!cfOk) dxf(); if (!cfOk) for (const k of take('conditionalFormatting')) { const q = kids(k.x), l = q.kids.filter(z => RAWCF.test(z.x)), at = l.length && P.sq(attr(q.open, 'sqref'), s); if (at) parts.push({ n: k.n, x: `${setAttr(q.open, 'sqref', at)}${l.map(z => P.same ? z.x : z.x.replace(/<formula>([^<]*)/g, (m, f) => '<formula>' + esc(ref(unx(f))))).join('')}</conditionalFormatting>` }) }
    if (!cfOk) { let p = 1; for (const k of parts) if (k.n === 'conditionalFormatting') k.x = k.x.replace(/(<cfRule\b(?:"[^"]*"|[^">])*?)\spriority="-?\d+"/g, (m, a) => `${a} priority="${p++}"`) }
    /* enlaces: los de Folio y los que llevan a otro sitio del libro */
    const hl = parts.findIndex(k => k.n === 'hyperlinks'), links = hl >= 0 ? kids(parts.splice(hl, 1)[0].x).kids.map(k => k.x.replace(/r:id="([^"]+)"/, 'r:id="enlace$1"')) : [], at = new Set(links.map(x => attr(x, 'ref'))); for (const r of wrel) if (kind(r, 'hyperlink')) R.push({ ...r, id: 'enlace' + r.id })
    for (const k of take('hyperlinks').flatMap(k => kids(k.x).kids)) if (!attr(k.x, 'r:id') && attr(k.x, 'location')) { const q = P.sq(attr(k.x, 'ref'), s); if (q && !at.has(q)) links.push(setAttr(setAttr(k.x, 'ref', q), 'location', ref(attr(k.x, 'location')))) } if (links.length) parts.push({ n: 'hyperlinks', x: `<hyperlinks>${links.join('')}</hyperlinks>` })
    /* notas: si no se han tocado se quedan las suyas, con su tamaño, sus fotos y sus respuestas */
    const N = tools.notes[s.old] || {}, now = {}, then = {}; for (const [r, row] of Object.entries(tools.res('SHEET_NOTE_PLUGIN')?.[key] || {})) for (const [c, x] of Object.entries(row || {})) if (x?.note) now[colName(+c) + (+r + 1)] = x.note; for (const [a, t] of Object.entries(N)) { const q = rect(a); if (t && s.rows.has(q.r0) && s.cols.has(q.c0)) then[ref(a)] = t }
    const li = parts.findIndex(k => k.n === 'legacyDrawing'); if (li >= 0) parts.splice(li, 1); const oL = take('legacyDrawing')[0], equal = JSON.stringify(Object.entries(now).sort()) === JSON.stringify(Object.entries(then).sort()), vr = oL && R.find(r => r.id === attr(oL.x, 'r:id')), cm = R.filter(r => /\/(comments|threadedComment)$/.test(r.type))
    if (equal && Object.values(N).length === Object.keys(then).length) {
      if (oL) parts.push(oL); if (vr) O.put(vr.to, vml(await O.text(vr.to), s)); if (!P.same) for (const r of cm) { const x = await O.text(r.to); O.put(r.to, x.replace(/(<(?:\w+:)?(?:comment|threadedComment)\b[^>]*?\bref=")([A-Z]+\d+)"/g, (m, a, q) => `${a}${ref(q)}"`)) }
    } else {
      if (cm.some(r => /threadedComment$/.test(r.type))) lost.push('las respuestas de los comentarios de una hoja'); R = R.filter(r => !cm.includes(r) && r !== vr); const wc = wrel.find(r => kind(r, 'comments')), wv = wrel.find(r => kind(r, 'vmlDrawing')); let v = wv && await W.text(wv.to)
      const shapes = vr ? [...(await O.text(vr.to)).matchAll(/<v:shape\b[\s\S]*?<\/v:shape>/g)].map(m => m[0]).filter(x => !/ObjectType="Note"/.test(x)) : []
      if (shapes.length) { const old = await O.text(vr.to), l = vml(shapes.join(''), s); v = v ? old.replace(/<v:shape\b[\s\S]*?<\/v:shape>\s*/g, '').replace(/<\/xml>\s*$/, () => (/id="_x0000_t202"/.test(old) ? '' : /<v:shapetype\b[\s\S]*?<\/v:shapetype>/.exec(v)?.[0] || '') + l + [...v.matchAll(/<v:shape\b[\s\S]*?<\/v:shape>/g)].map((m, i) => m[0].replace(/id="_x0000_s\d+"/, `id="_x0000_s${900000 + i}"`)).join('') + '</xml>') : old.replace(/<v:shape\b[\s\S]*?<\/v:shape>\s*/g, '').replace(/<\/xml>\s*$/, () => l + '</xml>') }
      if (wc) { const to = `${dir}notasFolio${i + 1}.xml`; O.put(to, await W.text(wc.to)); partType(to, T + 'comments+xml'); R.push({ id: 'rIdNotas', type: NS + '/comments', to }) }
      if (v) { const to = `${dir}drawings/notasFolio${i + 1}.vml`; O.put(to, v); if (vr) O.setRels(to, await O.rels(vr.to)); R.push({ id: 'rIdVml', type: NS + '/vmlDrawing', to }); parts.push({ n: 'legacyDrawing', x: '<legacyDrawing r:id="rIdVml"/>' }) }
    }
    /* dibujos, botones, tablas dinámicas y demás: se mueven con sus celdas */
    const quietas = base.ver?.fotos?.[s.key]?.some(q => q.fin) && R.find(r => kind(r, 'drawing')); if (quietas && P.same) O.put(quietas.to, sinEstirar(await O.text(quietas.to), base.ver.fotos[s.key]))
    if (!P.same) {
      for (const r of R) if (kind(r, 'drawing')) O.put(r.to, sinEstirar(drawingRefs(anchors(await O.text(r.to), s), q => P.formula(q, s)), base.ver?.fotos?.[s.key])); else if (kind(r, 'pivotTable')) { const x = await O.text(r.to); O.put(r.to, plain(x).replace(/<location\b[^>]*>/, m => { const o = rect(attr(m, 'ref')), a = [s.cols.at(o.c0) ?? o.c0, s.rows.at(o.r0) ?? o.r0]; return setAttr(m, 'ref', refOf({ c0: a[0], r0: a[1], c1: a[0] + o.c1 - o.c0, r1: a[1] + o.r1 - o.r0 })) })) } else if (kind(r, 'ctrlProp')) { const x = await O.text(r.to); O.put(r.to, x.replace(/\b(fmlaLink|fmlaRange|fmlaTxbx|fmlaGroup)="([^"]*)"/g, (m, a, q) => `${a}="${esc(ref(unx(q)))}"`)) }
      for (const k of parts) if (rank(k) >= ORDER.indexOf('protectedRanges') && k.n !== 'sheetData' && !OURS.has(k.n)) { k.x = anchors(k.x, s); if (k.n === 'scenarios') { k.x = ''; lost.push('los escenarios') } if (k.n === 'protectedRanges' || k.n === 'ignoredErrors') k.x = k.x.replace(/sqref="([^"]*)"/g, (m, q) => `sqref="${P.sq(q, s)}"`); if (k.n === 'rowBreaks' || k.n === 'colBreaks') k.x = k.x.replace(/(<brk\b[^>]*?\bid=")(\d+)"/g, (m, a, q) => `${a}${(k.n[0] === 'r' ? s.rows : s.cols).at(+q) ?? q}"`); if (/controls|oleObjects|AlternateContent/.test(k.n)) k.x = k.x.replace(/\b(linkedCell|listFillRange)="([^"]*)"/g, (m, a, q) => `${a}="${esc(ref(unx(q)))}"`) }
    }
    /* extras de versiones modernas: minigráficos, segmentaciones, listas que miran a otra hoja. Los formatos condicionales nuevos, solo los que Folio no hace */
    const ei = parts.findIndex(k => k.n === 'extLst'), wE = wx.kids.find(k => k.n === 'extLst'), exts = []; if (ei >= 0) { const E = kids(parts.splice(ei, 1)[0].x), ns = [...E.open.matchAll(/\sxmlns:(\w+)="[^"]*"/g)]; for (const e of E.kids) {
      let x = e.x.replace(/^<ext\b[^>]*>/, m => ns.reduce((t, n) => t.includes(`xmlns:${n[1]}=`) ? t : t.replace(/>$/, () => n[0] + '>'), m)); if (/<x14:conditionalFormattings\b/.test(x) && !cfOk) { x = x.replace(/<x14:conditionalFormatting\b[\s\S]*?<\/x14:conditionalFormatting>/g, m => /<x14:cfRule\b[^>]*type="dataBar"/.test(m) ? '' : m); if (!/<x14:conditionalFormatting\b/.test(x)) continue } else if (/<x14:dataValidations\b/.test(x)) { const l = [...x.matchAll(/<x14:dataValidation\b[\s\S]*?<\/x14:dataValidation>/g)].map(m => m[0]); x = x.replace(/<x14:dataValidations\b[^>]*>/, m => setAttr(m, 'count', l.length)) }
      if (!P.same) { x = x.replace(/<xm:f>([^<]*)<\/xm:f>/g, (m, q) => `<xm:f>${esc(P.formula(unx(q), s))}</xm:f>`).replace(/<xm:sqref>([^<]*)<\/xm:sqref>/g, (m, q) => `<xm:sqref>${P.sq(q, s)}</xm:sqref>`).replace(/<x14:sparkline>(?:(?!<\/x14:sparkline>)[\s\S])*<xm:sqref><\/xm:sqref>\s*<\/x14:sparkline>/g, '').replace(/<x14:sparklineGroup\b(?:(?!<x14:sparkline>)[\s\S])*?<x14:sparklines>\s*<\/x14:sparklines>\s*<\/x14:sparklineGroup>/g, ''); if (/<xm:sqref><\/xm:sqref>|<x14:sparklineGroups\b[^>]*>\s*<\/x14:sparklineGroups>/.test(x)) continue } exts.push(x)
    }
    }
    if (wE && !(cfOk && dvOk)) for (const e of kids(wE.x).kids) { if (cfOk && /conditionalFormattings/.test(e.x)) continue; const same = exts.findIndex(x => attr(/^<ext\b[^>]*>/.exec(x)[0], 'uri') === attr(/^<ext\b[^>]*>/.exec(e.x)[0], 'uri')); if (same < 0) exts.push(e.x); else if (/conditionalFormattings/.test(e.x)) exts[same] = exts[same].replace(/<\/x14:conditionalFormattings>/, () => [...e.x.matchAll(/<x14:conditionalFormatting\b[\s\S]*?<\/x14:conditionalFormatting>/g)].map(m => m[0]).join('') + '</x14:conditionalFormattings>') } if (exts.length) parts.push({ n: 'extLst', x: `<extLst>${exts.join('')}</extLst>` })
    parts.sort((a, b) => rank(a) - rank(b)); let open = nsJoin(ox.open, wx.open.replace(/ xmlns:x14ac="[^"]*"| mc:Ignorable="[^"]*"/g, '')); if (!/xmlns:r=/.test(open)) open = open.replace(/>$/, ` xmlns:r="${NS}">`)
    O.put(f, join({ open, name: 'worksheet', kids: parts })); O.setRels(f, R); order.push({ name: ws.name, state: from.tag.includes('veryHidden') && ws.state === 'hidden' ? 'veryHidden' : ws.state, id: +from.id, rel: from.rel, filter, key }); sheetFile.set(key, f)
  }
  /* hojas que Folio no enseña (de gráfico, de macros antiguas): se quedan detrás de la que tenían delante */
  const known = new Set(Object.values(base.sheets).map(s => s.name)), out = []; oSheets.forEach((q, i) => { if (known.has(q.name) || !tools.macros && /Macrosheet$/i.test(oR.find(r => r.id === q.rel)?.type)) return; const prev = oSheets.slice(0, i).reverse().find(z => order.some(o => o.rel === z.rel)); out.push({ after: prev?.rel, o: { name: q.name, state: attr(q.tag, 'state'), id: +q.id, rel: q.rel } }) }); for (const { after, o } of out.reverse()) order.splice(after ? order.findIndex(q => q.rel === after) + 1 : 0, 0, o)
  const goneSheets = oSheets.filter(q => !order.some(o => o.rel === q.rel)); if (goneSheets.length && oR.some(r => /slicerCache|timelineCache/i.test(r.type))) nope('se ha quitado una hoja de un libro con segmentaciones')
  /* si cambia el título de una columna, cambia también en las fórmulas de las tablas */
  const cols = f => { for (const [a, b] of renamed) f = f.split(`[${a}]`).join(`[${b}]`); return cutCols.some(c => f.includes(`[${c}]`)) ? null : f }
  if (renamed.length || cutCols.length) for (const f of tableFiles) O.put(f, (await O.text(f)).replace(/<(calculatedColumn|totalsRow)Formula\b[^>]*>([^<]*)<\/\1Formula>/g, (m, k, q) => { const n = cols(unx(q)); return n === null ? '' : m.replace(`>${q}<`, () => `>${esc(n)}<`) }))
  /* gráficos */
  const mine = [...(d.custom.charts || [])], fresh = []
  for (const c of mine) if (!c.part || !base.charts?.[c.part] || mine.find(q => q.part === c.part) !== c) fresh.push(c)
  for (const [part, was] of Object.entries(base.charts || {})) {
    const s = S[was.key]; if (!s || s.gone) continue; const c = mine.find(q => q.part === part && q.sheet === s.name), f = sheetFile.get(was.key), dr = (await O.rels(f)).find(r => kind(r, 'drawing')); if (!dr) continue
    if (!c) { const rl = await O.rels(dr.to), r = rl.find(q => q.to === part); if (r) { O.put(dr.to, dropAnchor(await O.text(dr.to), r.id)); O.setRels(dr.to, rl.filter(q => q !== r)) } if (mine.some(q => q.part === part)) fresh.push(...mine.filter(q => q.part === part && !fresh.includes(q))); continue }
    const eq = r => r ? P.formula(r, s).replace(/\$/g, '').toLowerCase().replace(/^(?=[a-z]+\d+(:|$))/, quote(s.name).toLowerCase() + '!') : '', norm = (q, m) => JSON.stringify([q.type, q.title, !!q.stack, m(q.cats), q.series.map(z => [m(z.name), m(z.ref)])]), asIs = r => r ? r.replace(/\$/g, '').toLowerCase().replace(/^(?=[a-z]+\d+(:|$))/, quote(s.name).toLowerCase() + '!') : ''
    if (norm(c, asIs) !== norm(was.c, eq)) O.put(part, tools.chartXml(c, d)); else if (!P.same) O.put(part, chartRefs(await O.text(part), q => P.formula(q, s)))
  }
  if (!P.same) for (const f of Object.keys(O.zip.files)) if (/\/charts\/chart[^/]*\.xml$|\/charts\/chartEx[^/]*\.xml$/i.test(f) && !base.charts?.[f]) O.put(f, chartRefs(await O.text(f), q => P.formula(q, null)))
  /* tablas dinámicas: Excel las recalcula al abrir, por si han cambiado los datos */
  const pc = []; for (const r of rels.filter(r => kind(r, 'pivotCacheDefinition'))) pc.push(r.to)
  for (const f of pc) {
    let x = plain(await O.text(f)), ok = false; x = x.replace(/<worksheetSource\b[^>]*>/, m => { if (attr(m, 'r:id')) return m; const sh = attr(m, 'sheet'), s = sh && P.byOld.get(sh.toLowerCase()), r = attr(m, 'ref'); if (!sh) { ok = true; return m } if (!s || s.gone) return m; ok = true; const n = r && P.formula(r, s); if (n && /#REF/.test(n)) { ok = false; return m } return setAttr(n ? setAttr(m, 'ref', n) : m, 'sheet', s.name) })
    const mas = Math.max(0, ...Object.values(base.ver?.dinamicas || {}).flat().filter(p => p.nueva && p.mas && p.cache === f).map(p => p.mas)); if (mas) x = x.replace(/<worksheetSource\b[^>]*>/, m => { const q = rect(attr(m, 'ref')); return q ? setAttr(m, 'ref', refOf({ ...q, r1: q.r1 + mas })) : m })
    if (ok) x = x.replace(/<pivotCacheDefinition\b[^>]*>/, m => setAttr(m, 'refreshOnLoad', '1')); O.put(f, x)
  }
  await alDia(O, d, base, S, refOf)
  /* libro */
  const all = new Set(kids(wbk('definedNames')?.x || '<definedNames></definedNames>').kids.map(k => attr(k.x, 'name').toLowerCase())), nm = kids(wWb.kids.find(k => k.n === 'definedNames')?.x || '<definedNames></definedNames>').kids.map(k => k.x), names = [], wAt = i => order.findIndex(o => o.name === wSheets[i]?.name), had = new Set((base.names || []).map(n => n.toLowerCase())), seen = new Set()
  for (const k of kids(wbk('definedNames')?.x || '<definedNames></definedNames>').kids) { const n = attr(k.x, 'name'), l = attr(k.x, 'localSheetId'); if (/^_xlnm\._FilterDatabase$/i.test(n) || l === null && had.has(n.toLowerCase())) continue; const old = l !== null && oSheets[+l], at = old ? order.findIndex(o => o.rel === old.rel) : null; if (old && at < 0) continue; const m = /^(<definedName\b(?:"[^"]*"|[^">])*>)([\s\S]*)<\/definedName>$/.exec(k.x); if (!m) continue; const s = old && Object.values(S).find(q => q.old === old.name), f = cols(P.formula(unx(m[2]), s || null)) ?? '#REF!'; if (/^_xlnm\./.test(n) && /#REF/.test(f)) continue; seen.add(n.toLowerCase() + '|' + (at ?? '')); names.push(`${at === null ? m[1] : setAttr(m[1], 'localSheetId', at)}${esc(f)}</definedName>`) }
  for (const x of nm) { const n = attr(x, 'name'), l = attr(x, 'localSheetId'), at = l === null ? null : wAt(+l); if (/^_xlnm\.Print/.test(n) || l === null && all.has(n.toLowerCase()) && !had.has(n.toLowerCase())) continue; if (/_FilterDatabase/.test(n) && order[at]?.key && !order[at].filter) continue; if (!seen.has(n.toLowerCase() + '|' + (at ?? ''))) names.push(at === null ? x : x.replace(/^<definedName\b[^>]*>/, m => setAttr(m, 'localSheetId', at))) }
  names.sort((a, b) => attr(a, 'name').toLowerCase() < attr(b, 'name').toLowerCase() ? -1 : 1)
  const WO = 'fileVersion fileSharing workbookPr mc:AlternateContent xr:revisionPtr workbookProtection bookViews sheets functionGroups externalReferences definedNames calcPr oleSize customWorkbookViews pivotCaches smartTagPr smartTagTypes webPublishing fileRecoveryPr webPublishObjects extLst'.split(' '), set = (n, x) => { wb.kids = wb.kids.filter(k => k.n !== n); if (x) wb.kids.push({ n, x }) }
  const wasOn = oSheets[+(attr(/<workbookView\b[^>]*>/.exec(wbk('bookViews')?.x || '')?.[0] || '', 'activeTab') || 0)]; let on = order.findIndex(o => o.rel === wasOn?.rel); if (on < 0 || order[on].state && order[on].state !== 'visible') on = order.findIndex(o => !o.state || o.state === 'visible'); on = Math.max(0, on)
  set('bookViews', wbk('bookViews') ? wbk('bookViews').x.replace(/<workbookView\b[^>]*>/, m => setAttr(setAttr(m, 'activeTab', on), 'firstSheet', null)) : `<bookViews><workbookView activeTab="${on}"/></bookViews>`)
  for (const [i, o] of order.entries()) { const f = rels.find(r => r.id === o.rel)?.to, x = f && await O.text(f); if (x) O.put(f, x.replace(/<sheetView\b[^>]*>/, m => setAttr(m, 'tabSelected', i === on ? '1' : null))) }
  const rp = /xmlns:(\w+)="[^"]*officeDocument\/2006\/relationships"/.exec(wb.open)?.[1] || 'r'; if (!new RegExp(`xmlns:${rp}=`).test(wb.open)) wb.open = wb.open.replace(/>$/, ` xmlns:${rp}="${NS}">`); set('sheets', `<sheets>${order.map(o => `<sheet name="${esc(o.name)}" sheetId="${o.id}"${o.state && o.state !== 'visible' ? ` state="${o.state}"` : ''} ${rp}:id="${o.rel}"/>`).join('')}</sheets>`)
  set('definedNames', names.length ? `<definedNames>${names.join('')}</definedNames>` : ''); set('calcPr', setAttr(setAttr(/<calcPr\b[^>]*>/.exec(wbk('calcPr')?.x || '')?.[0] || '<calcPr/>', 'fullCalcOnLoad', '1'), 'calcId', attr(wbk('calcPr')?.x || '', 'calcId') || '191029').replace(/\/?>$/, '/>')); const wp = wbk('workbookPr'); if (wp) wp.x = setAttr(wp.x, 'date1904', null); set('customWorkbookViews', '')
  wb.kids.sort((a, b) => (WO.indexOf(a.n) + 1 || 99) - (WO.indexOf(b.n) + 1 || 99)); O.put(root, join(wb))
  if (!one('styles')) rels.push({ id: 'rIdEstilos', type: NS + '/styles', to: stF }); if (!one('sharedStrings')) rels.push({ id: 'rIdTextos', type: NS + '/sharedStrings', to: ssF }); partType(stF, T + 'styles+xml'); partType(ssF, T + 'sharedStrings+xml')
  O.put(stF, st.done()); O.put(ssF, ss.replace(/<sst\b[^>]*?\/>/, m => m.replace('/>', '></sst>')).replace(/<sst\b[^>]*>/, m => setAttr(setAttr(m, 'count', null), 'uniqueCount', null)).replace('</sst>', () => addSi.join('') + '</sst>'))
  /* macros */
  let keep = rels.filter(r => !goneSheets.some(q => q.rel === r.id)); const macro = keep.some(r => /vbaProject$/.test(r.type)) && tools.macros; if (!tools.macros) keep = keep.filter(r => !/\/(vbaProject|wordVbaData)$/.test(r.type)); O.setRels(root, keep)
  partType(root, macro || tools.macros ? 'application/vnd.ms-excel.sheet.macroEnabled.main+xml' : T + 'sheet.main+xml')
  /* lo que ya nadie usa, fuera */
  const live = new Set(['[Content_Types].xml']), walk = async f => { if (f) { if (live.has(f)) return; live.add(f) } if (O.zip.file(O.real(relPath(f)))) live.add(O.real(relPath(f))); for (const r of await O.rels(f)) if (r.to) await walk(O.real(r.to)) }; await walk('')
  for (const [f, t] of over_) { const p = '/' + O.real(f), E = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); types = types.replace(new RegExp(`<Override\\b[^>]*PartName="${E}"[^>]*/>`, 'i'), '').replace('</Types>', `<Override PartName="${esc(p)}" ContentType="${t}"/></Types>`) }
  if (!/Extension="vml"/i.test(types)) types = types.replace(/(<Types\b[^>]*>)/, '$1<Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>')
  for (const f of Object.keys(O.zip.files)) if (O.zip.files[f].dir || !live.has(f)) delete O.zip.files[f]
  types = types.replace(/<Override\b[^>]*PartName="([^"]*)"[^>]*\/>/g, (m, p) => O.zip.file(O.real(decodeURI(unx(p)).slice(1))) ? m : ''); O.put('[Content_Types].xml', types)
  let bytes = await O.zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }); if (fresh.length) bytes = await tools.chartsOut(bytes, fresh, d); const before = new Set(await check(original)), bad = (await check(bytes)).filter(q => !before.has(q)); if (bad.length) nope(bad.join('; ')); return { bytes, lost: [...new Set(lost)] }
}
const plain0 = x => x.replace(/(<\/?)x:/g, '$1')
const chartRefs = (x, f) => x.replace(/(<(?:\w+:)?f(?:\s[^>]*)?>)([^<]+)(<\/(?:\w+:)?f>)/g, (m, a, q, z) => a + esc(f(unx(q))) + z), drawingRefs = (x, f) => x.replace(/\btextlink="([^"]+)"/g, (m, q) => `textlink="${esc(f(unx(q)))}"`)
function dropAnchor(xml, rid) { const k = kids(xml); k.kids = k.kids.filter(q => !new RegExp(`r:id="${rid}"`).test(q.x)); return join(k) }
/** ningún enlace puede quedar en el aire: Excel diría que el archivo está dañado */
export async function check(bytes) {
  const p = await Pack.of(bytes), bad = [], types = await p.text('[Content_Types].xml')
  for (const f of Object.keys(p.zip.files)) {
    if (/\.rels$/.test(f)) { const own = f.replace(/_rels\/([^/]*)\.rels$/, '$1'), l = await p.rels(own), ids = new Set(); for (const r of l) { if (ids.has(r.id)) bad.push(`enlace repetido en ${own}`); ids.add(r.id); if (r.to && !p.zip.file(p.real(r.to)) && r.to !== 'NULL') bad.push(`falta ${r.to}, que usa ${own}`) } }
    else if (/\.xml$/.test(f) && f[0] !== '[') { if (/^xl\/(worksheets|drawings)\/[^/]+$/.test(f) || /workbook\.xml$/.test(f)) { const x = (await p.text(f)).replace(/<sheetData>[\s\S]*<\/sheetData>/, ''), ids = new Set((await p.rels(f)).map(r => r.id)); for (const m of x.matchAll(/\sr:(?:id|embed|link|pict)="([^"]+)"/g)) if (!ids.has(m[1])) bad.push(`enlace ${m[1]} sin destino en ${f}`) } }
    if (!p.zip.files[f].dir && f !== '[Content_Types].xml' && !types.toLowerCase().includes(`partname="/${encodeURI(f).toLowerCase()}"`) && !new RegExp(`Extension="${f.split('.').pop()}"`, 'i').test(types)) bad.push(`no se sabe de qué tipo es ${f}`)
  }
  return bad
}
