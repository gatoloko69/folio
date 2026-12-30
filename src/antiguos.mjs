/* Excel antiguos (.xls) y hojas de LibreOffice (.ods) → un .xlsx nuevo, sin Office. El archivo original solo se lee.
   Del .xls, los valores y las fórmulas los saca SheetJS; el aspecto, las fotos, los gráficos y las listas se leen aquí. El .ods se lee entero aquí (ods.mjs) */
import { createRequire } from 'node:module'
import zlib from 'node:zlib'
import JSZip from 'jszip'
import { write, refOf, quote, link, typed, readCsv } from './xlsx.mjs'
import { lee as leeOds } from './ods.mjs'
import { isDatePat } from '../ui/ops.mjs'
const err = (m, clave) => Object.assign(new Error(m), { user: true, code: clave ? 'clave' : 'antiguo' }), id = () => Math.random().toString(36).slice(2, 10)
let X = null; const sheetjs = () => X ||= createRequire(import.meta.url)('./vendor/sheetjs.cjs')
const ancho = chars => Math.round(chars * 7 + 5)

/** bytes de un .xls o un .ods → { bytes: el .xlsx, lost: lo que no pasa } */
export async function convierte(b, name = 'Libro') {
  try { return await pasa(b, name) } catch (e) { if (e.user) throw e; console.error(`Al convertir ${name}:`, e.message); throw err(`No se puede leer «${name}». Puede que esté dañado.`) }
}
async function pasa(b, name) {
  const lost = new Set(); let d
  if (b.length < 8) throw err(`«${name}» está vacío.`)
  if (b.readUInt32BE(0) === 0x504b0304) {
    let zip; try { zip = await JSZip.loadAsync(b) } catch { throw err(`«${name}» está dañado.`) }
    if (zip.file('xl/workbook.xml')) return { bytes: b, lost: [] } // un .xlsx con otro apellido
    if (!zip.file('content.xml')) throw err(`«${name}» no es una hoja de cálculo.`); if (/encryption-data/.test(await zip.file('META-INF/manifest.xml')?.async('string') || '')) throw err(`«${name}» tiene contraseña. Ábrelo donde lo creaste, quítasela y vuelve a guardarlo.`, true)
    if (['content.xml', 'styles.xml'].some(f => zip.file(f)?._data?.uncompressedSize > 4e8)) throw err(`«${name}» es demasiado grande para Folio.`)
    d = await leeOds(zip, name, lost)
  } else if (b.readUInt32BE(0) === 0xd0cf11e0) d = xls(b, name, lost)
  else if ([0x0009, 0x0209, 0x0409, 0x0809].includes(b.readUInt16LE(0))) d = xls(b, name, lost, true)
  else d = disfrazado(b, name)
  if (!d.sheetOrder.length) throw err(`«${name}» no tiene ninguna hoja con celdas.`)
  const fotos = d.fotos || {}; delete d.fotos; let out = await write(d); if (Object.keys(fotos).length) out = await conFotos(out, fotos)
  return { bytes: Buffer.from(out), lost: [...lost] }
}
/* ---------- lo que muchos programas y bancos llaman .xls y es una página web o un texto ---------- */
function disfrazado(b, name) {
  const t = b.toString('latin1', 0, 4000); if (!/^\s*(?:\ufeff|ï»¿)?\s*</.test(t)) { if (b.subarray(0, 4000).includes(0) && !(b[0] === 0xff || b[0] === 0xfe)) throw err(`«${name}» está dañado o no es una hoja de cálculo.`); return readCsv(b[0] === 0xff && b[1] === 0xfe ? Buffer.from(b.toString('utf16le')) : b, name).data }
  let wb; const S = sheetjs(), xml = /<\?mso-application|urn:schemas-microsoft-com:office:spreadsheet/.test(t); try { wb = S.read(b, { type: 'buffer', raw: !xml, cellNF: true, cellText: !xml, cellFormula: xml }) } catch { throw err(`«${name}» está dañado o no es una hoja de cálculo.`) }
  const d = vacio(name); wb.SheetNames.forEach((n, i) => {
    const s = nueva(d, n, i), ws = wb.Sheets[n], cs = Object.keys(ws).filter(k => k[0] !== '!'); const val = xml ? null : typed([cs.map(k => String(ws[k].v ?? '').trim())], ';') // en una página web todo es texto: se leen los números como en España
    for (const k of cs) { const c = ws[k], q = S.utils.decode_cell(k); celda(s, q.r, q.c, xml ? valor(c) : val(String(c.v ?? '').trim())); if (xml && c.z && c.z !== 'General') s.cellData[q.r][q.c] && (s.cellData[q.r][q.c].s = { n: { pattern: formato(c.z) } }) }
    s.mergeData = (ws['!merges'] || []).map(rango); medidas(s, true)
  }); return cierra(d)
}
/* ---------- el libro de Folio ---------- */
export const vacio = name => ({ id: 'libro', name, locale: 'esES', styles: {}, sheetOrder: [], sheets: {}, resources: [], custom: { charts: [] }, fotos: {}, extra: { SHEET_NOTE_PLUGIN: {}, SHEET_FILTER_PLUGIN: {}, SHEET_DEFINED_NAME_PLUGIN: {}, SHEET_DATA_VALIDATION_PLUGIN: {}, SHEET_CONDITIONAL_FORMATTING_PLUGIN: {} } })
/** Excel no admite nombres de más de 31 letras ni con estos signos, ni dos iguales */
export function nueva(d, n, i) { const used = new Set(Object.values(d.sheets).map(s => s.name.toLowerCase())), base = (String(n).replace(/[\\/?*[\]:]/g, ' ').replace(/^'|'$/g, '') || `Hoja ${i + 1}`).replace(/^(.{31}).+$/s, (m, a) => a.trimEnd()); let name = base, k = 2; while (used.has(name.toLowerCase())) name = `${base.slice(0, 27)} ${k++}`; const key = 'h' + (i + 1); d.sheetOrder.push(key); return d.sheets[key] = { id: key, name, cellData: {}, rowData: {}, columnData: {}, mergeData: [], defaultRowHeight: 20, defaultColumnWidth: 69 } }
export const celda = (s, r, c, o) => { if (o) (s.cellData[r] ||= {})[c] = { ...s.cellData[r]?.[c], ...o } }
export function medidas(s, solo) {
  let F = 0; for (const [r, row] of Object.entries(s.cellData)) if (+r > F && Object.values(row).some(o => o.v !== undefined || o.f)) F = +r; for (const k of ['cellData', 'rowData']) for (const r of Object.keys(s[k])) if (+r > F + 1000) delete s[k][r] // el aspecto de filas vacías muy por debajo del final solo haría el libro lento
  let R = 0, C = 0; for (const [r, row] of Object.entries(s.cellData)) { R = Math.max(R, +r); for (const c of Object.keys(row)) C = Math.max(C, +c) } s.rowCount = Math.max(200, R + 60); s.columnCount = Math.max(26, C + 8); if (solo) for (let c = 0; c <= Math.min(C, 200); c++) { let n = 8; for (let r = 0; r <= Math.min(R, 200); r++) n = Math.max(n, String(s.cellData[r]?.[c]?.v ?? '').length); s.columnData[c] = { w: Math.min(320, n * 7 + 22) } } }
export const cierra = d => { d.resources = Object.entries(d.extra).filter(([, v]) => Object.keys(v).length).map(([name, v]) => ({ name, data: JSON.stringify(v) })); delete d.extra; return d }
const rango = m => ({ startRow: m.s.r, endRow: m.e.r, startColumn: m.s.c, endColumn: m.e.c })
const valor = c => c.t === 'n' ? Number.isFinite(c.v) ? { v: c.v, t: 2 } : null : c.t === 'b' ? { v: c.v ? 1 : 0, t: 3 } : c.t === 'e' ? { v: c.w || FALLOS[c.v] || '#VALUE!', t: 1 } : c.t === 'd' ? { v: +(new Date(c.v).getTime() / 864e5 + 25569).toFixed(10), t: 2 } : c.t === 's' && c.v !== '' && c.v !== undefined ? { v: String(c.v).replace(/\r\n?/g, '\n').slice(0, 32767), t: 1 } : null
const FALLOS = { 0: '#NULL!', 7: '#DIV/0!', 15: '#VALUE!', 23: '#REF!', 29: '#NAME?', 36: '#NUM!', 42: '#N/A' }
/** las fechas «del sistema» salen al modo de aquí */
const formato = z => ({ 'm/d/yy': 'dd/mm/yyyy', 'mm-dd-yy': 'dd/mm/yyyy', 'm/d/yy h:mm': 'dd/mm/yyyy h:mm' })[z] || z
/* ---------- .xls ---------- */
const BASE = '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF', PALETA = '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'
const OBJ = { 0: 'dibujos', 1: 'dibujos', 2: 'dibujos', 3: 'dibujos', 4: 'dibujos', 6: 'cuadros de texto', 7: 'botones', 9: 'dibujos', 11: 'botones', 12: 'botones', 14: 'cuadros de texto', 16: 'botones', 17: 'botones', 18: 'botones', 30: 'dibujos' }
/** recorre las piezas del archivo y apunta lo que SheetJS no cuenta */
function piel(b, lost) {
  const u = i => b.readUInt16LE(i), W = { fonts: [], fmts: {}, xfs: [], pal: [...BASE.split(' '), ...PALETA.split(' ')], sheets: [], xti: [], blips: [] }; let biff = 8, at = 0, S = null, deep = 0, chart = null, art = null, sst = null, now = []; const bof = new Map(), grupo = []
  const txt = (i, n, wide) => wide ? b.toString('utf16le', i, i + n * 2) : b.toString('latin1', i, i + n)
  while (at + 4 <= b.length) {
    const t = u(at), n = u(at + 2), p = at + 4, end = p + n; if (end > b.length) break; const here = at; at = end; const first = S && deep === 1
    if (t === 0x0809 || t === 0x0009 || t === 0x0209 || t === 0x0409) { if (!deep++) { if (n >= 2 && t === 0x0809) biff = u(p) === 0x0600 ? 8 : 5; else if (t !== 0x0809) biff = 4; S = bof.get(here) || null; if (S) S.on = true } else if (n >= 4 && u(p + 2) === 0x20 && S) { chart = { sheet: S, series: [], type: '', title: '' }; S.charts.push(chart) } continue }
    if (t === 0x0a) { if (deep) deep--; if (deep < 2) chart = null; if (!deep) S = null; continue }
    if (t === 0x2f) throw err('', true) // tiene contraseña
    if (chart && deep > 1) { graf(b, t, p, n, chart, W, txt); continue }
    if (!S) {
      if (t === 0x31 && biff >= 5) W.fonts.push({ size: u(p) / 20, it: !!(u(p + 2) & 2), st: !!(u(p + 2) & 8), icv: u(p + 4), bl: u(p + 6) >= 600, ul: b[p + 10] !== 0, name: biff === 8 ? txt(p + 16, b[p + 14], b[p + 15] & 1) : txt(p + 15, b[p + 14]) })
      else if (t === 0xe0 && biff >= 5) W.xfs.push(biff === 8 ? xf8(b, p) : xf5(b, p))
      else if (t === 0x92) for (let i = 0; i < u(p) && p + 6 + i * 4 <= end; i++) W.pal[8 + i] = b.toString('hex', p + 2 + i * 4, p + 5 + i * 4)
      else if (t === 0x85) { const s = { n: W.sheets.length, dt: b[p + 5], hidden: b[p + 4] & 3, cells: new Map(), isst: new Map(), raro: new Set(), usa: new Map(), unidas: [], papel: {}, cf: [], cols: [], rows: [], charts: [], art: [], dv: [], width: 8, grid: true }; W.sheets.push(s); bof.set(b.readUInt32LE(p), s) }
      else if (t === 0x17 && biff === 8) for (let i = 0; i < u(p) && p + 8 + i * 6 <= end; i++) W.xti.push([u(p + 2 + i * 6), b.readInt16LE(p + 4 + i * 6), b.readInt16LE(p + 6 + i * 6)])
      else if (t === 0x1ae) (W.sup ||= []).push({ k: n === 4 ? { 0x0401: 'propio', 0x3a01: 'extra' }[u(p + 2)] : 'otro', names: [] }); else if (t === 0x23 && W.sup) W.sup.at(-1).names.push(txt(p + 8, b[p + 6], b[p + 7] & 1))
      else if (t === 0x41e) W.fmts[u(p)] = biff === 8 ? txt(p + 5, u(p + 2), b[p + 4] & 1) : txt(p + 3, b[p + 2])
      else if (t === 0xfc) sst = W.sst = [b.subarray(p, end)]; else if (t === 0x3c && sst) sst.push(b.subarray(p, end)); if (t !== 0xfc && t !== 0x3c) sst = null
      if (t === 0xeb) { grupo.push(b.subarray(p, end)); art = grupo } else if (t === 0x3c && art) art.push(b.subarray(p, end)); if (t !== 0xeb && t !== 0x3c) art = null
    } else if (first) {
      const cell = (r, c, x) => S.cells.set(r * 256 + c, x)
      if ([0x201, 0x203, 0x27e, 0xfd, 0x204, 0xd6, 0x06, 0x206, 0x406, 0x205].includes(t) && biff >= 5) cell(u(p), u(p + 2), u(p + 4))
      if (t === 0x06 && biff === 8) ajeno(b, p + 22, p + 22 + u(p + 20), W, S, u(p) * 256 + u(p + 2)); else if (t === 0x221 && biff === 8) { const q = [], k = u(p) * 256 + b[p + 4]; ajeno(b, p + 14, p + 14 + u(p + 12), W, { raro: { add: () => q.push(1) }, usa: S.usa }, k); if (q.length) for (let r = u(p); r <= u(p + 2); r++) for (let c = b[p + 4]; c <= b[p + 5]; c++) S.raro.add(r * 256 + c) }
      else if (t === 0xfd) S.isst.set(u(p) * 256 + u(p + 2), b.readUInt32LE(p + 6)); else if (t === 0xe5) for (let i = 0; i < u(p) && p + 10 + i * 8 <= end; i++) { const [a, z, c, e] = [0, 2, 4, 6].map(k => u(p + 2 + i * 8 + k)); S.unidas.push({ startRow: a, endRow: z, startColumn: c, endColumn: e }) }
      else if (t === 0xbe) for (let c = u(p + 2), i = p + 4; c <= u(end - 2) && i < end - 2; c++, i += 2) cell(u(p), c, u(i)); else if (t === 0xbd) for (let c = u(p + 2), i = p + 4; c <= u(end - 2) && i < end - 2; c++, i += 6) cell(u(p), c, u(i))
      else if (t === 0x208) { const h = u(p + 6), f = u(p + 12); S.rows.push([u(p), h & 0x8000 ? 0 : (h & 0x7fff) / 15, !!(f & 0x20)]) } else if (t === 0x7d) S.cols.push([u(p), Math.min(255, u(p + 2)), u(p + 4) / 256, !!(u(p + 8) & 1)])
      else if (t === 0x55) S.width = u(p); else if (t === 0x99) S.std = u(p) / 256; else if (t === 0x225) S.high = u(p + 2) / 15; else if (t === 0x23e && n >= 10) { S.grid = !!(u(p) & 2); S.frozen = !!(u(p) & 8) } else if (t === 0x41) S.pane = [u(p), u(p + 2)]; else if (t === 0xa0 && u(p + 2)) S.zoom = u(p) / u(p + 2)
      else if (t === 0x862 && n >= 20) S.tab = b.readUInt32LE(p + 16) & 0x7f; else if (t === 0x1b0 && n >= 14) { now = []; for (let i = 0; i < u(p + 12) && p + 22 + i * 8 <= end; i++) { const [a, z, c, e] = [0, 2, 4, 6].map(k => u(p + 14 + i * 8 + k)); now.push({ startRow: a, endRow: z, startColumn: c, endColumn: e }) } } else if (t === 0x1b1) S.cf.push([now, p, end]); else if (t === 0x879) lost.add('algún formato condicional'); else if (t === 0xb0) lost.add('las tablas dinámicas (quedan sus datos)'); else if (t === 0x12 && u(p)) lost.add('la protección de las hojas'); else if (t === 0x1be && biff === 8) S.dv.push([p, end])
      else if (t === 0x5d && biff === 8 && u(p) === 0x15) { const k = u(p + 4), o = OBJ[k]; if (k === 20) S.filtro = true; else if (o) lost.add(o); S.objs ||= new Set(); S.objs.add(k) } else if (t === 0x5d) lost.add('dibujos')
      hojaDePapel(b, t, p, n, S.papel, biff, txt); if (t === 0xec) { art = S.art; art.push(b.subarray(p, end)) } else if (t === 0x3c && (art || n > 8 && (b[p] & 15) === 15 && [0xf003, 0xf004].includes(u(p + 2)))) (art = S.art).push(b.subarray(p, end)); else if (t !== 0x5d) art = null // tras un objeto, el dibujo puede seguir
    }
  }
  W.biff = biff; try { W.blips = blips(Buffer.concat(grupo)) } catch (e) { console.error('Fotos del .xls:', e.message) } return W
}
/** ¿la fórmula mira a otro archivo? Entonces solo vale su resultado */
const LARGO = { 0x20: 7, 0x21: 2, 0x22: 3, 0x23: 4, 0x24: 4, 0x25: 8, 0x26: 6, 0x27: 6, 0x28: 6, 0x29: 2, 0x2a: 4, 0x2b: 8, 0x2c: 4, 0x2d: 8, 0x39: 6, 0x3a: 6, 0x3b: 10, 0x3c: 6, 0x3d: 10, 1: 4, 2: 4, 0x1c: 1, 0x1d: 1, 0x1e: 2, 0x1f: 8 }
function ajeno(b, i, end, W, S, key) {
  while (i < end) {
    const c = b[i++], t = c >= 0x20 ? c & 0x1f | 0x20 : c; if (t === 0x17) { i += 2 + b[i] * (b[i + 1] & 1 ? 2 : 1); continue } if (t === 0x19) { i += 3 + (b[i] & 4 ? 2 * (b.readUInt16LE(i + 1) + 1) : 0); continue } if (t >= 3 && t <= 0x16) continue; if (!LARGO[t]) return S.raro.add(key)
    if (t === 0x3a || t === 0x3b || t === 0x39) { const x = W.xti[b.readUInt16LE(i)], q = x && W.sup?.[x[0]]; if (t !== 0x39 ? q?.k !== 'propio' : q?.k !== 'extra') return S.raro.add(key); if (t === 0x39) S.usa.set(key, [...S.usa.get(key) || [], q.names[b.readUInt16LE(i + 2) - 1]]) } i += LARGO[t]
  }
}
/** márgenes, orientación, encabezado y pie */
function hojaDePapel(b, t, p, n, o, biff, txt) {
  const m = { 0x26: 'left', 0x27: 'right', 0x28: 'top', 0x29: 'bottom' }[t]; if (m && n >= 8) (o.margins ||= {})[m] = b.readDoubleLE(p)
  else if ((t === 0x14 || t === 0x15) && n > 2) o[t === 0x14 ? 'oddHeader' : 'oddFooter'] = biff === 8 ? txt(p + 3, b.readUInt16LE(p), b[p + 2] & 1) : txt(p + 1, b[p]); else if (t === 0x81 && n > 1) o.ajusta = !!(b[p + 1] & 1); else if (t === 0x83) o.horizontalCentered = !!b[p]; else if (t === 0x84) o.verticalCentered = !!b[p]; else if (t === 0x2b) o.showGridLines = !!b[p]
  else if (t === 0xa1 && n >= 32) { const f = b.readUInt16LE(p + 10); if (!(f & 4)) { o.paperSize = b.readUInt16LE(p) || 9; o.scale = b.readUInt16LE(p + 2); o.orientation = f & 2 ? 'portrait' : 'landscape' } o.ancho = b.readUInt16LE(p + 6); o.alto = b.readUInt16LE(p + 8); (o.margins ||= {}).header = b.readDoubleLE(p + 16); o.margins.footer = b.readDoubleLE(p + 24) }
}
/** los textos con letras distintas dentro de la misma celda: número de texto → [[desde, fuente]] */
function ricos(seg) {
  const out = new Map(); if (!seg) return out; let k = 0, i = 8; const sig = () => { while (k < seg.length && i >= seg[k].length) { i -= seg[k].length; k++ } return k < seg.length }, u8 = () => sig() ? seg[k][i++] : 0, u16 = () => u8() | u8() << 8, u32 = () => (u16() | u16() << 16) >>> 0, total = seg[0].readUInt32LE(4)
  for (let s = 0; s < total && sig(); s++) { const n = u16(), f = u8(), runs = f & 8 ? u16() : 0, ext = f & 4 ? u32() : 0; let left = n, w = f & 1; while (left) { if (k >= seg.length) return out; if (i >= seg[k].length) { k++; i = 0; if (k >= seg.length) return out; w = seg[k][i++] & 1 } const q = Math.min(left, seg[k].length - i >> w); if (!q && left) { i = seg[k].length; continue } i += q << w; left -= q } if (runs) { const l = []; for (let q = 0; q < runs; q++) l.push([u16(), u16()]); out.set(s, l) } i += ext }
  return out
}
const xf8 = (b, p) => { const a = b.readUInt32LE(p + 10), c = b.readUInt32LE(p + 14), f = b.readUInt16LE(p + 18); return { font: b.readUInt16LE(p), fmt: b.readUInt16LE(p + 2), ht: b[p + 6] & 7, wrap: b[p + 6] & 8, vt: b[p + 6] >> 4 & 7, rot: b[p + 7], ind: b[p + 8] & 15, l: [a & 15, a >> 16 & 127], r: [a >> 4 & 15, a >> 23 & 127], t: [a >> 8 & 15, c & 127], b: [a >> 12 & 15, c >> 7 & 127], fls: c >>> 26, fore: f & 127, back: f >> 7 & 127 } }
const xf5 = (b, p) => { const u = i => b.readUInt16LE(p + i), a = u(6), f = u(8), g = u(10), h = u(12), k = u(14), o = a >> 8 & 3; return { font: u(0), fmt: u(2), ht: a & 7, wrap: a & 8, vt: a >> 4 & 7, rot: [0, 255, 90, 180][o], ind: 0, fore: f & 127, back: f >> 7 & 127, fls: g & 63, b: [g >> 6 & 7, g >> 9 & 127], t: [h & 7, h >> 9 & 127], l: [h >> 3 & 7, k & 127], r: [h >> 6 & 7, k >> 7 & 127] } }
// grosores: del archivo al motor (ninguna, fina, media, rayas, puntos, gruesa, doble, pelo…)
const LINEA = [0, 1, 8, 4, 3, 13, 7, 2, 9, 5, 10, 6, 11, 12]
const tinta = (W, i) => i < 64 && W.pal[i] ? '#' + W.pal[i].toLowerCase() : null
const letra = (W, i) => { const s = {}, f = W.fonts[i > 4 ? i - 1 : i]; if (f) { s.ff = f.name; s.fs = f.size; if (f.bl) s.bl = 1; if (f.it) s.it = 1; if (f.ul) s.ul = { s: 1 }; if (f.st) s.st = { s: 1 }; const c = tinta(W, f.icv); if (c && c !== '#000000') s.cl = { rgb: c } } return s }
function estilos(W, table) {
  const col = i => tinta(W, i)
  return W.xfs.map(x => {
    const s = letra(W, x.font)
    if (x.fls) { const c = x.fls === 1 ? x.fore === 64 ? '#000000' : col(x.fore) : col(x.back) || (x.back === 65 ? '#ffffff' : null); if (c) s.bg = { rgb: c } }
    if (x.ht) s.ht = [0, 1, 2, 3, 1, 4, 2, 4][x.ht]; s.vt = [1, 2, 3, 2, 2][x.vt] || 3; if (x.wrap) s.tb = 3; if (x.rot === 255) s.tr = { a: 0, v: 1 }; else if (x.rot) s.tr = { a: x.rot <= 90 ? -x.rot : x.rot - 90 }; if (x.ind) s.pd = { l: 2 + x.ind * 9 }
    const bd = {}; for (const k of 'tblr') if (x[k][0]) bd[k] = { s: LINEA[x[k][0]] || 1, cl: { rgb: col(x[k][1]) || '#000000' } }; if (Object.keys(bd).length) s.bd = bd
    const z = formato(W.fmts[x.fmt] ?? (x.fmt > 26 && x.fmt < 59 && !(x.fmt > 36 && x.fmt < 50) ? 'dd/mm/yyyy' : table[x.fmt])); if (z && z !== 'General') s.n = { pattern: z }; return s
  })
}
/** la fórmula lista para Folio, o null si usa otro archivo, un nombre que no cabe o algo que ya estaba roto */
export function comprueba(hojas, sabe, drop) {
  hojas = new Set([...hojas].map(n => n.toLowerCase())); sabe = new Set([...sabe].map(n => n.toLowerCase()))
  return f => {
    const l = f.replace(/^=/, '').split(/("(?:[^"]|"")*")/)
    for (let i = 0; i < l.length; i += 2) {
      l[i] = l[i].replace(/(?:'(?:[^']|'')+'|[\p{L}_\\][\p{L}\d_.\\]*)!([\p{L}_\\][\p{L}\d_.\\]*)(?![\p{L}\d_.(!])/gu, (m, n) => sabe.has(n.toLowerCase()) ? n : m).replace(/_xlfn\./gi, '').replace(/(?<![\p{L}\d_.!'])(true|false)(?![\p{L}\d_.!'])/gu, q => q.toUpperCase()); if (/undefined|\bPtg|SH33TJS|#REF|#NAME|\[/.test(l[i])) return null
      for (const m of l[i].matchAll(/'((?:[^']|'')+)'!|#(?:DIV\/0|N\/A|NUM|NULL|VALUE)[!?]?|\d[\d.]*E[+-]?\d+|([\p{L}_\\][\p{L}\d_.\\]*|\$[A-Z]+\$?\d*)(!|\()?/giu)) {
        const w = m[2]?.toLowerCase(), hoja = m[1]?.replace(/''/g, "'").toLowerCase() ?? (m[3] === '!' ? w : null); if (hoja !== null) { if (!hojas.has(hoja) && !hoja.split(':').every(h => hojas.has(h))) return null } else if (w === undefined || w[0] === '$') continue
        else if (drop.has(w) || /^_xl/.test(w)) return null; else if (m[3] !== '(' && !sabe.has(w) && !/^([a-z]{1,3}\d*|true|false)$/.test(w)) return null
      }
    } return l.join('').trim()
  }
}
/** de lo apuntado en el .xls a lo que escribe ExcelJS */
export function papel(o, names, sheet) {
  const { ajusta, ancho: w, alto: h, oddHeader, oddFooter, ...r } = o, m = r.margins; if (m) r.margins = Object.fromEntries(Object.entries({ left: .75, right: .75, top: 1, bottom: 1, header: .5, footer: .5, ...m }).map(([k, v]) => [k, v >= 0 && v < 50 ? v : .5])); if (!(r.scale >= 10 && r.scale <= 400)) delete r.scale; if (r.paperSize > 118) r.paperSize = 9
  const own = k => names.find(n => n.Name === k)?.Ref?.split(/,(?=(?:[^']*'[^']*')*[^']*$)/).map(x => /^(?:'((?:[^']|'')+)'|([^!]+))!\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(x)).filter(x => x && (x[1] || x[2]).replace(/''/g, "'") === sheet) || [], a = own('_xlnm.Print_Area'); if (a.length) r.printArea = a.map(x => `${x[3]}$${x[4]}:${x[5] || x[3]}$${x[6] || x[4]}`).join('&&')
  for (const x of own('_xlnm.Print_Titles')) if (x[3] === 'A' && x[5] === 'IV') r.printTitlesRow = `${x[4]}:${x[6]}`; else if (x[4] === '1' && +x[6] >= 16384) r.printTitlesColumn = `${x[3]}:${x[5]}`
  return { pageSetup: { ...r, fitToPage: !!ajusta, ...(ajusta ? { fitToWidth: w ?? 1, fitToHeight: h ?? 1 } : {}) }, headerFooter: { ...(oddHeader ? { oddHeader } : {}), ...(oddFooter ? { oddFooter } : {}) } }
}
function xls(b, name, lost, suelto) {
  const S = sheetjs(); let wb, F, W = { sheets: [], xfs: [], fonts: [], blips: [], xti: [] }
  const clave = () => err(`«${name}» tiene contraseña. Ábrelo donde lo creaste, quítasela y vuelve a guardarlo.`, true)
  if (!suelto) {
    try { F = S.CFB.read(b, { type: 'buffer' }) } catch { throw err(`«${name}» está dañado.`) } const has = r => F.FullPaths.some(p => r.test(p)), book = F.FullPaths.findIndex(p => /^[^/]*\/(Workbook|Book)$/i.test(p))
    if (has(/\/EncryptedPackage$/i)) throw clave(); if (book < 0) throw err(has(/\/WordDocument$/i) ? `«${name}» es un documento de Word con apellido de Excel.` : `«${name}» no es una hoja de cálculo.`); if (has(/_VBA_PROJECT/i)) lost.add('macros')
    const w = Buffer.from(F.FileIndex[book].content); try { W = piel(w, lost) } catch (e) { if (e.code === 'clave') throw clave(); console.error('Aspecto del .xls:', e.message) } W.b = w; F.FileIndex[book].content = w
  }
  try { wb = S.read(b, { type: 'buffer', cellNF: true, cellText: false, cellFormula: true, sheetStubs: false }) } catch (e) { throw /password|Encryption/i.test(e.message) ? clave() : err(`No se puede leer «${name}». Puede que esté dañado.`) }
  const d = vacio(name), T = S.SSF.get_table(), st = estilos(W, T), d1904 = !!wb.Workbook?.WBProps?.date1904, names = new Map(), drop = new Set(), sin = f => { lost.add('alguna fórmula (queda su resultado)'); return f }
  // los nombres que no sean una celda o un trozo no caben en Folio: las fórmulas que los usan se quedan con su resultado
  const por = new Map(); for (const n of wb.Workbook?.Names || []) if (!/^_xlnm|^_xlfn|^_xlpm/.test(n.Name)) por.set(n.Name.toLowerCase(), [...por.get(n.Name.toLowerCase()) || [], n])
  for (const [k, l] of por) if (/^('[^']+'|[^!'[\]]+)!\$?[A-Z]+\$?\d+(:\$?[A-Z]+\$?\d+)?$/i.test(l[0].Ref || '') && wb.SheetNames.includes(l[0].Ref.replace(/!.*$/, '').replace(/^'|'$/g, '')) && l.every(n => n.Ref === l[0].Ref)) names.set(l[0].Name, l[0].Ref); else drop.add(k)
  const vale = comprueba(wb.SheetNames, names.keys(), drop)
  /** la fórmula, o null si no se puede llevar entera */
  const pasa = (f, usa) => usa?.some(n => !n || !f.toUpperCase().includes(n.toUpperCase() + '(')) ? null : vale(f), rico = ricos(W.sst), partes = (k, q, t) => { const l = rico.get(q?.isst.get(k)); if (!l || !t) return null; const cut = l.filter(x => x[0] < t.length), o = []; if (cut[0]?.[0] > 0) o.push({ t: t.slice(0, cut[0][0]), s: st[q.cells.get(k)] || {} }); cut.forEach(([a, f], i) => { const x = t.slice(a, cut[i + 1]?.[0]); if (x) o.push({ t: x, s: letra(W, f) }) }); return o.length > 1 ? o : null }
  wb.SheetNames.forEach((n, i) => {
    const ws = wb.Sheets[n], q = W.sheets[i]; if (!ws || q && q.dt || /chart|macro|dialog/.test(ws['!type'] || '')) { lost.add(/chart/.test(ws?.['!type'] || '') || q?.dt === 2 ? 'hojas de gráfico' : 'macros'); return }
    const s = nueva(d, n, i), notes = {}; if (q) q.key = s
    if (q) { // primero el aspecto, también el de las celdas vacías
      for (const [k, x] of q.cells) if (st[x]) celda(s, k >> 8, k & 255, { s: st[x] })
      s.defaultColumnWidth = ancho(q.std || q.width + .71); if (q.high) s.defaultRowHeight = Math.round(q.high); for (const [a, z, w, hd] of q.cols) if (a || z < 255) for (let c = a; c <= z; c++) s.columnData[c] = { w: ancho(w), ...(hd ? { hd: 1 } : {}) }; else s.defaultColumnWidth = ancho(w)
      for (const [r, h, hd] of q.rows) if (h || hd) s.rowData[r] = { ...(h ? { h: Math.round(h), ia: 0 } : {}), ...(hd ? { hd: 1 } : {}) }
      if (q.frozen && q.pane) s.freeze = { xSplit: q.pane[0], ySplit: q.pane[1], startRow: q.pane[1] || -1, startColumn: q.pane[0] || -1 }; if (!q.grid) s.showGridlines = 0; if (q.zoom) s.zoomRatio = Math.max(.3, Math.min(3, q.zoom)); if (q.hidden) s.hidden = 1; if (q.tab && q.tab < 64 && W.pal[q.tab]) s.tabColor = '#' + W.pal[q.tab].toLowerCase()
    }
    for (const k of Object.keys(ws)) {
      if (k[0] === '!') continue; const c = ws[k], p = S.utils.decode_cell(k), o = valor(c) || {}, own = s.cellData[p.r]?.[p.c]
      const K = p.r * 256 + p.c; if (c.f) { const f = q?.raro.has(K) ? null : pasa(c.f, q?.usa.get(K)); if (f) { if (o.t !== 3 || !/^(TRUE|FALSE)$/i.test(f)) o.f = '=' + f; if (c.F) o.af = c.F } else sin() } else if (c.l?.Target && o.t === 1) { const u = c.l.Target; if (/^(https?|mailto|ftp|file):/i.test(u)) o.p = link(String(o.v), u) } else if (o.t === 1 && q) { const l = partes(K, q, String(c.v)); if (l) o.rico = l }
      if (d1904 && o.t === 2 && isDatePat(own?.s?.n?.pattern)) o.v += 1462
      if (Object.keys(o).length) celda(s, p.r, p.c, o); if (!q && c.z && c.z !== 'General' && s.cellData[p.r]?.[p.c]) s.cellData[p.r][p.c].s = { n: { pattern: formato(c.z) } }; if (c.c?.length) (notes[p.r] ||= {})[p.c] = { note: c.c.map(x => typeof x.t === 'string' ? x.t : '').join('\n').trim() }
    }
    s.mergeData = (q?.unidas.length ? q.unidas : (ws['!merges'] || []).map(rango)).filter(m => m.endRow > m.startRow || m.endColumn > m.startColumn); if (q) s.papel = papel(q.papel, (wb.Workbook?.Names || []).filter(x => x.Sheet === i), n); if (Object.keys(notes).length) d.extra.SHEET_NOTE_PLUGIN[s.id] = notes
    const f = ws['!autofilter']?.ref && q?.filtro !== false && S.utils.decode_range(ws['!autofilter'].ref); if (f && f.e.r > f.s.r && q?.filtro) d.extra.SHEET_FILTER_PLUGIN[s.id] = { ref: rango(f) }; medidas(s)
  })
  names.forEach((ref, n) => { d.extra.SHEET_DEFINED_NAME_PLUGIN[n] = { id: n, name: n, formulaOrRefString: ref } })
  const hoja = i => { const x = W.xti[i]; return x && W.sup?.[x[0]]?.k === 'propio' && x[1] >= 0 && x[1] === x[2] ? W.sheets[x[1]]?.key : null }
  for (const q of W.sheets) {
    if (!q.key) continue; for (const [p, end] of q.dv) try { const v = lista(W.b, p, end, hoja, q.key); if (v) (d.extra.SHEET_DATA_VALIDATION_PLUGIN[q.key.id] ||= []).push(v); else if (v === null) lost.add('algunas reglas de validación') } catch { lost.add('algunas reglas de validación') }
    for (const [ranges, p, end] of q.cf) { let v = null; try { v = condicion(W, p, end) } catch {} if (v && ranges.length) (d.extra.SHEET_CONDITIONAL_FORMATTING_PLUGIN[q.key.id] ||= []).push({ cfId: id(), ranges, stopIfTrue: false, rule: v }); else lost.add('algún formato condicional') }
    let marcos = []
    if (q.art.length) try { const l = colocadas(Buffer.concat(q.art), W.blips, q.key); marcos = l.marcos; if (l.falta) lost.add('alguna foto'); if (l.length) d.fotos[q.key.name] = l } catch (e) { lost.add('fotos'); console.error('Fotos del .xls:', e.message) } else if (q.objs?.has(8)) lost.add('fotos')
    for (const [i, c] of q.charts.entries()) { const S0 = c.series.map(s => ({ name: s.t || (s.n && dir(s.n, hoja)) || '', ref: s.v && dir(s.v, hoja), cats: s.c && dir(s.c, hoja) })).filter(s => s.ref); if (c.type && S0.length) d.custom.charts.push({ id: id(), type: c.type, title: c.title, sheet: q.key.name, cats: S0[0].cats || undefined, stack: !!c.stack, ...(marcos.length === q.charts.length && marcos[i]?.w > 20 ? { sitio: marcos[i] } : {}), series: S0.map(({ name, ref }) => ({ name: name || undefined, ref })) }); else lost.add('algún gráfico') }
  }
  return cierra(d)
}
/* trozos de fórmula: solo una celda o un rango, de esta hoja o de otra */
function trozo(b, p, end) { const t = b[p] & 0x1f | 0x20, u = i => b.readUInt16LE(p + i); if (b[p] === 0x17) { const n = b[p + 1]; return p + 3 + n * (b[p + 2] & 1 ? 2 : 1) <= end ? { txt: b[p + 2] & 1 ? b.toString('utf16le', p + 3, p + 3 + n * 2) : b.toString('latin1', p + 3, p + 3 + n) } : null } if (b[p] < 0x20) return null
  if (t === 0x3a && end - p === 7) return { x: u(1), r0: u(3), r1: u(3), c0: u(5) & 255, c1: u(5) & 255 }; if (t === 0x3b && end - p === 11) return { x: u(1), r0: u(3), r1: u(5), c0: u(7) & 255, c1: u(9) & 255 }; if (t === 0x24 && end - p === 5) return { r0: u(1), r1: u(1), c0: u(3) & 255, c1: u(3) & 255 }; if (t === 0x25 && end - p === 9) return { r0: u(1), r1: u(3), c0: u(5) & 255, c1: u(7) & 255 }; return null }
const dir = (q, hoja, own) => { const s = q.x === undefined ? own : hoja(q.x); return s ? `${quote(s.name)}!${refOf({ startRow: q.r0, endRow: q.r1, startColumn: q.c0, endColumn: q.c1 }, true)}` : null }
/** las listas para elegir y los límites de números */
function lista(b, p, end, hoja, own) {
  const f = b.readUInt32LE(p), type = f & 15; let i = p + 4; const str = () => { const n = b.readUInt16LE(i), w = b[i + 2] & 1, s = b.toString(w ? 'utf16le' : 'latin1', i + 3, i + 3 + n * (w ? 2 : 1)); i += 3 + n * (w ? 2 : 1); return s.replace(/\0/g, '') }; str(); const eT = str(); str(); const error = str(), part = () => { const n = b.readUInt16LE(i), a = i + 4; i = a + n; return [a, a + n] }, A = part(), B = part(), n = b.readUInt16LE(i), ranges = []; i += 2
  for (let k = 0; k < n && i + 8 <= end; k++, i += 8) ranges.push({ startRow: b.readUInt16LE(i), endRow: b.readUInt16LE(i + 2), startColumn: b.readUInt16LE(i + 4), endColumn: b.readUInt16LE(i + 6) }); if (!ranges.length || !type) return false // solo un mensaje de ayuda
  const o = { uid: id(), ranges, allowBlank: !!(f & 0x100), showErrorMessage: !!(f & 0x80000), error: error || eT || undefined, errorStyle: [1, 2, 0][f >> 4 & 7] ?? 1 }
  if (type === 3) { const q = trozo(b, ...A); if (!q) return null; if (q.txt !== undefined) return { ...o, type: 'list', renderMode: 1, formula1: q.txt.split(f & 0x80 ? '\0' : ',').join(',') }; const r = dir(q, hoja, own); return r ? { ...o, type: 'list', renderMode: 1, formula1: '=' + r } : null }
  const num = ([a, z]) => b[a] === 0x1e ? b.readUInt16LE(a + 1) : b[a] === 0x1f ? b.readDoubleLE(a + 1) : z === a ? undefined : null, x = num(A), y = num(B), kind = { 1: 'whole', 2: 'decimal', 4: 'date', 6: 'textLength' }[type]; if (!kind || x === null || y === null) return null
  return { ...o, type: kind, operator: ['between', 'notBetween', 'equal', 'notEqual', 'greaterThan', 'lessThan', 'greaterThanOrEqual', 'lessThanOrEqual'][f >> 20 & 15] || 'between', formula1: x === undefined ? undefined : String(x), formula2: y === undefined ? undefined : String(y) }
}
/** «si el número es mayor que 5, en rojo»: solo con números fijos */
function condicion(W, p, end) {
  const b = W.b, u = i => b.readUInt16LE(i); if (b[p] !== 1) return null; const operator = ['between', 'notBetween', 'equal', 'notEqual', 'greaterThan', 'lessThan', 'greaterThanOrEqual', 'lessThanOrEqual'][b[p + 1] - 1], n1 = u(p + 2), n2 = u(p + 4), f = b.readUInt32LE(p + 6), style = {}; let i = p + 12
  const num = (a, n) => { let s = 1; if (n > 1 && b[a + n - 1] === 0x13) { s = -1; n-- } return b[a] === 0x1e && n === 3 ? s * u(a + 1) : b[a] === 0x1f && n === 9 ? s * b.readDoubleLE(a + 1) : null }, x = num(end - n1 - n2, n1), y = n2 ? num(end - n2, n2) : null; if (!operator || x === null || (operator.endsWith('etween') && y === null)) return null
  if (f & 0x2000000) i += b[p + 10] & 1 ? u(i) : 2; if (f & 0x4000000) { const c = b.readInt32LE(i + 80), no = b.readUInt32LE(i + 88); if (!(no & 2)) { if (b[i + 68] & 2) style.it = 1; if (u(i + 72) >= 600) style.bl = 1 } if (c >= 0 && tinta(W, c)) style.cl = { rgb: tinta(W, c) }; i += 118 } if (f & 0x8000000) i += 8; if (f & 0x10000000) i += 8; if (f & 0x20000000) { const z = u(i + 2), c = f & 0x40000 ? f & 0x20000 ? -1 : z & 127 : z >> 7 & 127; if (c >= 0 && tinta(W, c)) style.bg = { rgb: tinta(W, c) } }
  return Object.keys(style).length ? { type: 'highlightCell', style, subType: 'number', operator, value: operator.endsWith('etween') ? [x, y] : x } : null
}
function graf(b, t, p, n, c, W, txt) {
  const k = { 0x1017: 'bar', 0x1018: 'line', 0x1019: 'pie', 0x101a: 'area' }[t]; if (k) { if (c.type && c.type !== k) c.mix = true; c.type ||= k; const f = b.readUInt16LE(t === 0x1017 ? p + 4 : p); if (t === 0x1017 && f & 1) c.type = 'hbar'; if (t === 0x1017 ? f & 2 : t !== 0x1019 && f & 1) c.stack = true }
  else if (t === 0x1003) { c.now = {}; c.series.push(c.now); c.txt = null } else if (t === 0x1025) { c.now = null; c.txt = {} } else if (t === 0x1027) { if (b.readUInt16LE(p) === 1 && c.txt) c.title = c.txt.s || '' }
  else if (t === 0x1051) { const z = b.readUInt16LE(p + 6), q = z ? trozo(b, p + 8, p + 8 + z) : null; if (c.now && q) c.now[['n', 'v', 'c'][b[p]]] ??= q } else if (t === 0x100d) { const s = txt(p + 4, b[p + 2], b[p + 3] & 1); if (c.now) c.now.t ||= s; else if (c.txt) c.txt.s = s }
}
/* ---------- fotos del .xls ---------- */
function* art(b, i = 0, end = b.length) { while (i + 8 <= end) { const v = b.readUInt16LE(i), t = b.readUInt16LE(i + 2), n = Math.min(b.readUInt32LE(i + 4), end - i - 8); if (t < 0xf000) return; yield { t, ver: v & 15, inst: v >> 4, a: i + 8, z: i + 8 + n }; i += 8 + n } }
function blips(b) {
  const out = []; for (const g of art(b)) if (g.t === 0xf000) for (const s of art(b, g.a, g.z)) if (s.t === 0xf001) for (const e of art(b, s.a, s.z)) { if (e.t !== 0xf007) { out.push(null); continue } const at = e.a + 36 + b[e.a + 33]; let f = null; for (const q of art(b, at, e.z)) { f = imagen(b, q); break } out.push(f) } return out
}
function imagen(b, { t, inst, a, z }) {
  const two = i => i.includes(inst) ? 32 : 16
  if (t === 0xf01e) return { ext: 'png', bytes: b.subarray(a + two([0x6e1]) + 1, z) }; if (t === 0xf01d || t === 0xf02a) return { ext: 'jpeg', bytes: b.subarray(a + two([0x46b, 0x6e3]) + 1, z) }
  if (t === 0xf01f) { const d = b.subarray(a + two([0x7a9]) + 1, z); if (d.length < 40) return null; const hs = d.readUInt32LE(0), bits = d.readUInt16LE(14), used = d.readUInt32LE(32), h = Buffer.alloc(14); h.write('BM'); h.writeUInt32LE(14 + d.length, 2); h.writeUInt32LE(14 + hs + (bits <= 8 ? (used || 1 << bits) * 4 : d.readUInt32LE(16) === 3 && hs === 40 ? 12 : 0), 10); return { ext: 'bmp', bytes: Buffer.concat([h, d]) } }
  if (t === 0xf01a || t === 0xf01b) { const at = a + two([0x3d5, 0x217]), raw = b.subarray(at + 34, z); let d = raw; if (b[at + 32] === 0) try { d = zlib.inflateSync(raw, { maxOutputLength: 1e8 }) } catch { return null } return { ext: t === 0xf01a ? 'emf' : 'wmf', bytes: d } } return null
}
/** dónde va cada foto, en puntos desde la celda A1 */
function colocadas(b, blips, s) {
  const out = [], marcos = []; const X = [0], Y = [0], x = c => { for (let i = X.length; i <= c; i++) { const q = s.columnData[i - 1]; X[i] = X[i - 1] + (q?.hd ? 0 : q?.w ?? s.defaultColumnWidth) } return X[c] }, y = r => { for (let i = Y.length; i <= r; i++) { const q = s.rowData[i - 1]; Y[i] = Y[i - 1] + (q?.hd ? 0 : q?.h ?? s.defaultRowHeight) } return Y[r] }
  const shape = (g, box) => {
    let pib = 0, tipo = 0, crop = [0, 0, 0, 0], rot = 0, at = null, fl = 0, inner = null; for (const q of art(b, g.a, g.z)) {
      if (q.t === 0xf00a) { fl = b.readUInt32LE(q.a + 4); tipo = q.inst } else if (q.t === 0xf009) inner = [0, 4, 8, 12].map(i => b.readInt32LE(q.a + i)); else if (q.t === 0xf00b) for (let i = 0; i < q.inst && q.a + i * 6 + 6 <= q.z; i++) { const k = b.readUInt16LE(q.a + i * 6) & 0x3fff, v = b.readInt32LE(q.a + i * 6 + 2); if (k === 0x104) pib = v; else if (k >= 0x100 && k <= 0x103) crop[[1, 3, 0, 2][k - 0x100]] = v / 65536; else if (k === 4) rot = v / 65536 }
      else if (q.t === 0xf010 && q.z - q.a >= 18) { const u = i => b.readUInt16LE(q.a + 2 + i * 2), cx = (c, o) => x(c) + (x(c + 1) - x(c)) * Math.min(o, 1024) / 1024, cy = (r, o) => y(r) + (y(r + 1) - y(r)) * Math.min(o, 256) / 256; at = [cx(u(0), u(1)), cy(u(2), u(3)), cx(u(4), u(5)), cy(u(6), u(7))] }
      else if (q.t === 0xf00f && box?.inner) { const [l, t, r, d] = [0, 4, 8, 12].map(i => b.readInt32LE(q.a + i)), [a, e, c, f] = box.inner, [L, T, R, D] = box.at, kx = (R - L) / (c - a || 1), ky = (D - T) / (f - e || 1); at = [L + (l - a) * kx, T + (t - e) * ky, L + (r - a) * kx, T + (d - e) * ky] }
    } return { pib, tipo, crop, rot, at, fl, inner }
  }
  const walk = (a, z, box) => { let first = box; for (const g of art(b, a, z)) { if (g.t === 0xf004) { const q = shape(g, box); if (q.inner) { first = q.at ? { at: q.at, inner: q.inner } : null; box = first || box; continue } const donde = () => { const [l, t, r, d] = q.at; let R = 0, C = 0; while (C < 255 && x(C + 1) <= l) C++; while (R < 65535 && y(R + 1) <= t) R++; return { r: R, c: C, dx: l - x(C), dy: t - y(R), w: r - l, h: d - t } }; if (q.tipo === 201 && !q.pib) marcos.push(q.at ? donde() : null); if (q.pib && q.at) { const f = blips[q.pib - 1], [l, t, r, d] = q.at; if (!f) out.falta = true; if (f && r - l > 1 && d - t > 1) { out.push({ ...donde(), ...f, crop: q.crop.some(Boolean) ? q.crop : null, rot: q.rot, fh: !!(q.fl & 0x40), fv: !!(q.fl & 0x80) }) } } } else if (g.t === 0xf003) walk(g.a, g.z, box); else if (g.t === 0xf002) walk(g.a, g.z, null) } }
  walk(0, b.length, null); return Object.assign(out, { marcos })
}
/* ---------- las fotos, dentro del .xlsx ---------- */
/** fotos: { hoja: [{ r, c, dx, dy, w, h, ext, bytes, crop, rot, fh, fv }] }, todo en puntos */
export async function conFotos(bytes, fotos) {
  const zip = await JSZip.loadAsync(bytes), REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'), seen = new Map(), exts = new Set(); let T = await zip.file('[Content_Types].xml').async('string'), n = 0, add = ''
  const wr = await zip.file('xl/_rels/workbook.xml.rels').async('string'), emu = v => Math.max(0, Math.round(v * 9525))
  for (const m of (await zip.file('xl/workbook.xml').async('string')).matchAll(/<sheet\b[^>]*>/g)) {
    const l = fotos[un(/name="([^"]*)"/.exec(m[0])[1])]; if (!l?.length) continue; const f = 'xl/' + new RegExp(`<Relationship\\b(?=[^>]*Id="${/r:id="([^"]+)"/.exec(m[0])[1]}")[^>]*Target="([^"]+)"`).exec(wr)[1].replace(/^\/?(xl\/)?/, ''), rf = f.replace(/([^/]+)$/, '_rels/$1.rels'), old = await zip.file(rf)?.async('string') || '', has = /Target="[^"]*?(drawings\/[^"/]+\.xml)"/.exec(old)?.[1]
    const D = has ? 'xl/' + has : `xl/drawings/fotosFolio${++n}.xml`, dr = D.replace(/([^/]+)$/, '_rels/$1.rels'), rels = [], an = l.map((q, i) => {
      const k = q.bytes; if (!seen.has(k)) { const p = `xl/media/folio${seen.size + 1}.${q.ext}`; zip.file(p, k); seen.set(k, p); exts.add(q.ext) } rels.push(`<Relationship Id="rIdP${i + 1}" Type="${REL}/image" Target="/${seen.get(k)}"/>`)
      const c = q.crop, w = Math.max(1, q.w), h = Math.max(1, q.h); return `<xdr:oneCellAnchor xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"><xdr:from><xdr:col>${q.c}</xdr:col><xdr:colOff>${emu(q.dx)}</xdr:colOff><xdr:row>${q.r}</xdr:row><xdr:rowOff>${emu(q.dy)}</xdr:rowOff></xdr:from><xdr:ext cx="${emu(w)}" cy="${emu(h)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${5001 + i}" name="Foto ${i + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdP${i + 1}"/>${c ? `<a:srcRect l="${Math.round(c[0] * 1e5)}" t="${Math.round(c[1] * 1e5)}" r="${Math.round(c[2] * 1e5)}" b="${Math.round(c[3] * 1e5)}"/>` : ''}<a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm${q.rot ? ` rot="${Math.round(((q.rot % 360) + 360) % 360 * 6e4)}"` : ''}${q.fh ? ' flipH="1"' : ''}${q.fv ? ' flipV="1"' : ''}><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`
    }).join('')
    const mete = (x, t) => x ? x.replace(/<\/Relationships>/, () => t + '</Relationships>') : `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${t}</Relationships>`; zip.file(dr, mete(await zip.file(dr)?.async('string'), rels.join('')))
    if (has) { zip.file(D, (await zip.file(D).async('string')).replace(/<\/xdr:wsDr>\s*$/, () => an + '</xdr:wsDr>')); continue }
    zip.file(D, `${H}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing">${an}</xdr:wsDr>`); add += `<Override PartName="/${D}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`; zip.file(rf, mete(old, `<Relationship Id="rIdFotos" Type="${REL}/drawing" Target="/${D}"/>`))
    let x = await zip.file(f).async('string'); const at = x.search(/<(legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b|<\/worksheet>/); x = x.slice(0, at) + '<drawing r:id="rIdFotos"/>' + x.slice(at); if (!/xmlns:r=/.test(x)) x = x.replace('<worksheet ', `<worksheet xmlns:r="${REL}" `); zip.file(f, x)
  }
  const MIME = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', emf: 'image/x-emf', wmf: 'image/x-wmf', tif: 'image/tiff', tiff: 'image/tiff', svg: 'image/svg+xml' }; for (const e of exts) if (!new RegExp(`Extension="${e}"`, 'i').test(T)) T = T.replace(/(<Types\b[^>]*>)/, `$1<Default Extension="${e}" ContentType="${MIME[e] || 'application/octet-stream'}"/>`)
  zip.file('[Content_Types].xml', T.replace('</Types>', add + '</Types>')); return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
