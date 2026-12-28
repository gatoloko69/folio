/* Miniaturas del inicio: un dibujo pequeño de la primera página, sacado del propio archivo */
import JSZip from 'jszip'
import * as O from '../ui/ops.mjs'
const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&amp;/g, '&')
const at = (x, tag, a = 'val') => new RegExp(`<w:${tag}\\s[^>]*?w:${a}="([^"]*)"`).exec(x)?.[1]
const color = c => /^[\da-f]{6}$/i.test(c || '') ? '#' + c : undefined, on = (x, tag) => new RegExp(`<w:${tag}(?:\\s*/>|\\s+w:val="(?:1|true|on)")`).test(x)
export async function docThumb(bytes) {
  const z = await JSZip.loadAsync(bytes), xml = await z.file('word/document.xml').async('string'), sx = await z.file('word/styles.xml')?.async('string') || '', st = {}
  for (const m of sx.matchAll(/<w:style\s[^>]*w:styleId="([^"]*)"[^>]*>([\s\S]*?)<\/w:style>/g)) st[m[1]] = { on: at(m[2], 'basedOn'), s: +at(m[2], 'sz') || 0, b: on(m[2], 'b'), c: color(at(m[2], 'color')), a: at(m[2], 'jc') }
  const base = +at(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/.exec(sx)?.[0] || '', 'sz') || 22
  const look = id => { const o = {}; for (let n = 0; id && st[id] && n < 6; n++, id = st[id].on) for (const k of ['s', 'b', 'c', 'a']) o[k] ||= st[id][k]; return o }
  const para = x => { const p = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(x)?.[0] || '', l = look(at(p, 'pStyle') || 'Normal'), r = /<w:r[\s>][\s\S]*?<w:t[\s>]/.exec(x.slice(p.length))?.[0] || '', t = [...x.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br)(?:\s[^>]*)?\/>/g)].map(m => m[1] !== undefined ? dec(m[1]) : ' ').join('').slice(0, 600); return { t, s: (+at(r, 'sz') || l.s || base) / 2, b: on(r, 'b') || l.b || undefined, c: color(at(r, 'color')) || l.c, a: at(p, 'jc') || l.a } }
  const P = /<w:p[\s>](?:(?!<w:p[\s>])[\s\S])*?<\/w:p>/g, out = []; let left = 900
  for (const m of xml.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>|<w:p[\s>](?:(?!<w:p[\s>])[\s\S])*?<\/w:p>|<w:p(?:\s[^>]*)?\/>/g)) {
    if (m[0].startsWith('<w:tr')) out.push({ row: m[0].split(/<w:tc[\s>]/).slice(1, 9).map(c => (c.match(P) || []).map(para)[0] || { t: '' }) }); else if (m[0].endsWith('/>') && m[0].length < 300 && !m[0].includes('<w:t')) out.push({ t: '', s: 11 }); else out.push(para(m[0]))
    left -= 18; if (left < 0) break
  }
  const sz = /<w:pgSz\s[^>]*>/.exec(xml)?.[0] || '', mg = /<w:pgMar\s[^>]*>/.exec(xml)?.[0] || ''
  return { kind: 'doc', w: (+at(sz, 'pgSz', 'w') || 11906) / 20, m: (+at(mg, 'pgMar', 'left') || 1440) / 20, mt: (+at(mg, 'pgMar', 'top') || 1440) / 20, p: out }
}
const show = (v, pat, t) => { if (t === 3) return +v ? 'VERDADERO' : 'FALSO'; if (typeof v !== 'number') return String(v ?? '').slice(0, 60); if (O.isDatePat(pat)) return O.toDate(v).toLocaleDateString('es-ES', { timeZone: 'UTC' }); if (/%/.test(pat || '')) return Math.round(v * 100) + ' %'; const e = /€/.test(pat || ''); return v.toLocaleString('es-ES', { minimumFractionDigits: e ? 2 : 0, maximumFractionDigits: 2 }) + (e ? ' €' : '') }
export function sheetThumb(d) {
  const vis = d.sheetOrder.map(k => d.sheets[k]).filter(s => !s.hidden), s = vis.find(s => Object.values(s.cellData || {}).some(r => Object.values(r || {}).some(c => (c?.v ?? '') !== ''))) || vis[0]; if (!s) return null
  const cols = [], rows = []; for (let c = 0, w = 0; c < 14 && w < 620; c++) { const n = s.columnData?.[c]?.hd ? 0 : s.columnData?.[c]?.w || s.defaultColumnWidth || 72; cols.push(n); w += n }
  const over = new Set(), span = {}; for (const m of s.mergeData || []) { if (m.startRow > 24) continue; span[m.startRow + ',' + m.startColumn] = cols.slice(m.startColumn, m.endColumn + 1).reduce((a, b) => a + b, 0); for (let r = m.startRow; r <= Math.min(m.endRow, 24); r++) for (let c = m.startColumn; c <= m.endColumn; c++) if (r !== m.startRow || c !== m.startColumn) over.add(r + ',' + c) }
  for (let r = 0, h = 0; r < 24 && h < 480; r++) {
    const rh = s.rowData?.[r]?.hd ? 0 : s.rowData?.[r]?.h || s.defaultRowHeight || 20; h += rh
    rows.push({ h: rh, c: cols.map((_, c) => { const x = s.cellData?.[r]?.[c]; if (!x || over.has(r + ',' + c)) return 0; const y = (typeof x.s === 'string' ? d.styles[x.s] : x.s) || {}, t = show(x.v, y.n?.pattern, x.t), o = { t, bg: y.bg?.rgb, c: y.cl?.rgb, b: y.bl || undefined, s: y.fs, a: y.ht === 2 ? 'center' : y.ht === 3 || (!y.ht && typeof x.v === 'number') ? 'right' : undefined, w: span[r + ',' + c] }; return t || o.bg ? o : 0 }) })
  }
  return { kind: 'sheet', cols, rows, grid: s.showGridlines !== 0 }
}
