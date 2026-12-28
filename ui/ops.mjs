/* Operaciones con tablas. No dependen de la pantalla: las usan la ventana y el motor */
const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
export const isDatePat = p => typeof p === 'string' && /[dy]|m{2,}|h/i.test(p.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''))
export const toDate = n => new Date(Math.round((n - 25569) * 864e5)), fromDate = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 25569
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const NUM = /^([+-]?)\s*(?:€\s*)?((?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?|\d+\.\d{1,2})\s*(€|%)?$/
/** texto que en realidad es un número. No toca códigos postales, teléfonos con prefijo ni referencias largas */
export function textNumber(s) { const m = NUM.exec(String(s).trim()); if (!m || /^0\d/.test(m[2]) || m[2].replace(/\D/g, '').length > 15) return null; const v = (/^\d+\.\d{1,2}$/.test(m[2]) ? +m[2] : +m[2].replace(/\./g, '').replace(',', '.')) * (m[1] === '-' ? -1 : 1); return m[3] === '%' ? v / 100 : v }
export function textDate(s) {
  const t = String(s).trim().toLowerCase(); let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t), y, mo, d
  if (m) [d, mo, y] = [+m[1], +m[2], +m[3]]; else if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) [y, mo, d] = [+m[1], +m[2], +m[3]]; else if ((m = /^(\d{1,2}) (?:de )?([a-z]{3,10})\.? (?:de )?(\d{4})$/.exec(t))) { d = +m[1]; mo = MONTHS.findIndex(x => x.startsWith(m[2].slice(0, 3))) + 1; y = +m[3] } else return null
  if (y < 100) y += y < 50 ? 2000 : 1900; if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900) return null; const n = fromDate(y, mo, d), q = toDate(n); return q.getUTCDate() === d ? n : null
}
const title = s => s.toLowerCase().replace(/(^|[\s\-/('])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|El|Y|E|En|A)(?= )/g, m => m.toLowerCase())
/** celdas: [{v, f, pat}]. Devuelve qué cambia, sin tocar la hoja: {set: [[fila, col, valor, formato]], drop: [filas], count} */
export function clean(rows, o) {
  const set = new Map(), drop = new Set(), count = {}, hit = k => { count[k] = (count[k] || 0) + 1 }, cur = rows.map(r => r.map(c => ({ ...c }))), put = (i, j, v, pat) => { cur[i][j].v = v; if (pat) cur[i][j].pat = pat; set.set(i + ',' + j, [i, j, v, pat]) }
  cur.forEach((r, i) => r.forEach((c, j) => {
    if (c.f) return; if (typeof c.v === 'string') {
      if (o.spaces) { const t = c.v.replace(/[\u00a0\u200b\ufeff]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim(); if (t !== c.v) { put(i, j, t); hit('spaces') } }
      if (i && o.dates) { const n = textDate(c.v); if (n !== null) { put(i, j, n, 'dd/mm/yyyy'); hit('dates'); return } }
      if (i && o.numbers) { const n = textNumber(c.v); if (n !== null) { put(i, j, n, /€/.test(c.v) ? '#,##0.00 "€"' : /%/.test(c.v) ? '0%' : undefined); hit('numbers'); return } }
      if (i && o.case && o.cols?.includes(j)) { const t = o.case === 'title' ? title(c.v) : o.case === 'upper' ? c.v.toUpperCase() : c.v.toLowerCase(); if (t !== c.v) { put(i, j, t); hit('case') } }
    }
  }))
  if (o.fill) for (let i = 2; i < cur.length; i++) for (const j of o.cols || []) { const c = cur[i][j], p = cur[i - 1][j]; if (!c.f && (c.v === null || c.v === undefined || c.v === '') && p.v !== null && p.v !== undefined && p.v !== '' && cur[i].some(x => x.f || (x.v ?? '') !== '')) { put(i, j, p.v, p.pat); hit('fill') } }
  if (o.empty) cur.forEach((r, i) => { if (i && r.every(c => !c.f && (c.v ?? '') === '')) { drop.add(i); hit('empty') } })
  if (o.dups) { const seen = new Set(); cur.forEach((r, i) => { if (!i || drop.has(i)) return; const l = o.key >= 0 ? [r[o.key]] : r, k = l.map(c => plain(c.v)).join('\u0001'); if (!k.replace(/\u0001/g, '')) return; if (seen.has(k)) { drop.add(i); hit('dups') } else seen.add(k) }) }
  return { set: [...set.values()].filter(x => !drop.has(x[0])), drop: [...drop].sort((a, b) => a - b), count }
}
/* ---------- resumen (tabla dinámica) ---------- */
const bucket = (c, g) => { const v = c?.v; if ((v ?? '') === '') return ['(vacío)', '\uffff']; if (typeof v === 'number' && g && g !== 'none' && isDatePat(c.pat)) { const d = toDate(v), y = d.getUTCFullYear(), m = d.getUTCMonth(); return g === 'year' ? [String(y), y] : g === 'quarter' ? [`${y} T${Math.floor(m / 3) + 1}`, y * 10 + Math.floor(m / 3)] : g === 'month' ? [`${MONTHS[m].slice(0, 3)} ${y}`, y * 100 + m] : [d.toLocaleDateString('es-ES', { timeZone: 'UTC' }), v] } if (typeof v === 'number' && isDatePat(c.pat)) return [toDate(v).toLocaleDateString('es-ES', { timeZone: 'UTC' }), v]; return [typeof v === 'number' ? String(v).replace('.', ',') : String(v).trim(), v] }
const OPS = { sum: l => l.reduce((a, b) => a + b, 0), avg: l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null, max: l => l.length ? l.reduce((a, b) => Math.max(a, b)) : null, min: l => l.length ? l.reduce((a, b) => Math.min(a, b)) : null }
/** o: {row, col?, val, op: sum|count|avg|max|min|unique, group} con números de columna */
export function pivot(rows, o) {
  const R = new Map(), C = new Map(), T = new Map(), add = (k, c) => { if (!T.has(k)) T.set(k, []); T.get(k).push(c) }, key = (M, [l, s]) => { const k = plain(l); if (!M.has(k)) M.set(k, { l, s }); return k }
  const many = o.col >= 0
  for (const r of rows.slice(1)) { if (r.every(c => (c?.v ?? '') === '')) continue; const a = key(R, bucket(r[o.row], o.group)), b = many ? key(C, bucket(r[o.col], o.group)) : ''; add(a + '\u0001', r[o.val]); add('\u0001', r[o.val]); if (many) { add(a + '\u0001' + b, r[o.val]); add('\u0001' + b, r[o.val]) } }
  const val = k => { const l = T.get(k); if (!l) return null; if (o.op === 'count') return l.filter(c => (c?.v ?? '') !== '').length; if (o.op === 'unique') return new Set(l.map(c => plain(c?.v)).filter(Boolean)).size; const n = l.map(c => c?.v).filter(v => typeof v === 'number'); return n.length ? +OPS[o.op](n).toPrecision(15) : null }
  const ord = M => [...M].sort((a, b) => typeof a[1].s === 'number' && typeof b[1].s === 'number' ? a[1].s - b[1].s : typeof a[1].s === 'number' ? -1 : typeof b[1].s === 'number' ? 1 : a[1].s === '\uffff' ? 1 : b[1].s === '\uffff' ? -1 : a[1].l.localeCompare(b[1].l, 'es', { numeric: true })), rs = ord(R), cs = ord(C)
  if (o.sort) rs.sort((a, b) => (val(b[0] + '\u0001') ?? -Infinity) - (val(a[0] + '\u0001') ?? -Infinity))
  const N = { sum: 'Suma de', count: 'Cuenta de', avg: 'Media de', max: 'Máximo de', min: 'Mínimo de', unique: 'Distintos de' }[o.op] + ' ' + (rows[0][o.val]?.v ?? 'valor')
  return [[rows[0][o.row]?.v ?? 'Grupo', ...(many ? [...cs.map(c => c[1].l), 'Total'] : [N])], ...rs.map(([k, x]) => [x.l, ...(many ? cs.map(c => val(k + '\u0001' + c[0])) : []), val(k + '\u0001')]), ['Total', ...(many ? cs.map(c => val('\u0001' + c[0])) : []), val('\u0001')]]
}
/* ---------- cruzar ---------- */
export function cross(rows, key, other, okey, cols) { const M = new Map(); let dup = 0; other.slice(1).forEach(r => { const k = plain(r[okey]?.v); if (!k) return; if (M.has(k)) dup++; else M.set(k, r) }); let miss = 0; const out = rows.map((r, i) => { if (!i) return cols.map(c => ({ v: other[0][c]?.v ?? '' })); const k = plain(r[key]?.v), m = k && M.get(k); if (k && !m) miss++; return cols.map(c => m ? { v: m[c]?.v ?? null, pat: m[c]?.pat } : { v: null }) }); return { out, miss, dup } }
/* ---------- comparar ---------- */
/** columna que identifica cada fila: casi sin huecos ni repetidos y compartida por las dos tablas. Los importes no valen */
export function guessKey(a, b) {
  let best = -1, top = 0; const n = Math.min(a[0]?.length || 0, 12), busy = r => r.some(c => (c?.v ?? '') !== '')
  for (let j = 0; j < n; j++) {
    if (!plain(a[0][j]?.v) || plain(a[0][j]?.v) !== plain(b[0]?.[j]?.v)) continue
    const L = [a, b].map(t => t.slice(1).filter(busy).map(r => r[j])), bad = L.flat().some(c => typeof c?.v === 'number' && (!Number.isInteger(c.v) || /[€$%]|0\.0/.test(c.pat || ''))); if (bad) continue
    const [x, y] = L.map(l => l.map(c => plain(c?.v)).filter(Boolean)), sx = new Set(x), sy = new Set(y); if (x.length < 2 || !y.length || x.length < L[0].length * .9 || y.length < L[1].length * .9 || sx.size !== x.length || sy.size !== y.length) continue
    const same = x.filter(v => sy.has(v)).length / Math.min(x.length, y.length); if (same >= .5 && same > top) { top = same; best = j }
  } return best
}
export function diffTables(a, b, key, match) {
  const H = b[0].map(c => plain(c?.v)), ha = a[0].map(c => plain(c?.v)), took = new Set(), map = H.map((h, j) => { const i = h ? ha.findIndex((x, q) => x === h && !took.has(q)) : -1; if (i >= 0) took.add(i); return i >= 0 ? i : ha[j] === undefined || ha[j] ? -1 : j }), out = [], S = (x, y) => (x?.v ?? '') === (y?.v ?? '') && ((x?.v ?? '') !== '' || (x?.f || '') === (y?.f || '')) || (typeof x?.v === 'number' && typeof y?.v === 'number' && Math.abs(x.v - y.v) < 1e-9)
  // sin columna clave se buscan las filas iguales y lo de en medio se empareja por orden
  const aligned = () => {
    const kb = b.slice(1).map(r => r.map(c => plain(c?.v)).join('\u0001')), ka = a.slice(1).map(r => H.map((_, k) => plain(r[map[k]]?.v)).join('\u0001')), out = []; let i = 0, j = 0
    for (const [x, y] of [...match(ka, kb), [ka.length, kb.length]]) { while (i < x || j < y) out.push([i < x ? ++i : 0, j < y ? ++j : 0]); if (x < ka.length && y < kb.length) { out.push([x + 1, y + 1]); i = x + 1; j = y + 1 } } return out
  }
  const pair = key >= 0 ? (() => { const kb = key, ka = map[key] >= 0 ? map[key] : key, M = new Map(a.slice(1).map((r, i) => [plain(r[ka]?.v), i + 1])), used = new Set(), l = b.slice(1).map((r, i) => { const m = M.get(plain(r[kb]?.v)); if (m) used.add(m); return [m || 0, i + 1] }); return [...l, ...a.slice(1).map((_, i) => i + 1).filter(i => !used.has(i)).map(i => [i, 0])] })() : match ? aligned() : Array.from({ length: Math.max(a.length, b.length) - 1 }, (_, i) => [i + 1 < a.length ? i + 1 : 0, i + 1 < b.length ? i + 1 : 0])
  const blank = r => !r || r.every(c => (c?.v ?? '') === ''); for (const [i, j] of pair) { const x = i && a[i], y = j && b[j]; if (blank(x) && blank(y)) continue; if (blank(x)) out.push({ t: 'add', row: j, name: key >= 0 ? y[key]?.v : null, nc: y[key] }); else if (blank(y)) out.push({ t: 'del', row: i, name: key >= 0 ? x[map[key] >= 0 ? map[key] : key]?.v : null, nc: x[map[key] >= 0 ? map[key] : key], cells: x }); else y.forEach((c, k) => { if (map[k] >= 0 && !S(x[map[k]], c)) out.push({ t: 'mod', row: j, col: k, name: key >= 0 ? y[key]?.v : null, nc: y[key], a: x[map[k]], b: c }) }) }
  return { list: out, newCols: H.map((h, j) => map[j] < 0 && h ? b[0][j].v : null).filter(x => x !== null), oldCols: ha.map((h, i) => h && !map.includes(i) ? a[0][i].v : null).filter(x => x !== null) }
}
/* ---------- detector de fallos ---------- */
const REF = /(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(])/g, ci = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1
export const relative = (f, r, c) => f.split(/("(?:[^"]|"")*")/).map((s, i) => i % 2 ? s : s.toUpperCase().replace(REF, (m, a, col, b, row) => `${b ? 'R' + row : `R[${+row - 1 - r}]`}${a ? 'C' + col : `C[${ci(col) - c}]`}`)).join('')
export function review(cells) { // cells: filas de {v, f, pat} desde A1
  const out = [], add = (sev, r, c, msg) => out.push({ sev, r, c, msg }), H = cells.length, W = Math.max(0, ...cells.map(r => r.length)), at = (r, c) => cells[r]?.[c]
  for (let c = 0; c < W; c++) {
    const col = []; for (let r = 0; r < H; r++) { const x = at(r, c); if (!x) continue; if (typeof x.v === 'string' && /^#(VALUE!|NAME\?|DIV\/0!|REF!|NUM!|N\/A|NULL!)$/.test(x.v)) add(3, r, c, { '#DIV/0!': 'Divide entre cero o entre una celda vacía.', '#REF!': 'Apunta a una celda que ya no existe.', '#NAME?': 'Hay un nombre de función o de rango mal escrito.', '#VALUE!': 'Opera con un texto donde esperaba un número.', '#N/A': 'La búsqueda no encuentra el dato.', '#NUM!': 'El número no es válido para esta función.' }[x.v] || 'La fórmula da error.'); if ((x.v ?? '') !== '' || x.f) col.push([r, x]) }
    const nums = col.filter(([, x]) => typeof x.v === 'number').length; for (const [r, x] of col) if (!x.f && typeof x.v === 'string' && nums >= 2 && textNumber(x.v) !== null) add(2, r, c, `«${x.v}» está guardado como texto, así que no se suma.`)
    for (let i = 1; i < col.length - 1; i++) { const [r0, a] = col[i - 1], [r, x] = col[i], [r2, b] = col[i + 1]; if (r0 !== r - 1 || r2 !== r + 1 || !a.f || !b.f) continue; const ra = relative(a.f, r0, c); if (ra !== relative(b.f, r2, c)) continue; if (!x.f) add(3, r, c, 'Es un número escrito a mano entre fórmulas iguales: no se actualizará.'); else if (relative(x.f, r, c) !== ra) add(3, r, c, 'La fórmula es distinta de las de arriba y abajo.') }
    for (const [r, x] of col) { if (!x.f) continue; for (const m of x.f.matchAll(/\bSUM\(\$?([A-Z]{1,3})\$?(\d+):\$?([A-Z]{1,3})\$?(\d+)\)/g)) if (m[1] === m[3] && ci(m[1]) === c && +m[4] < r) { const miss = []; for (let k = +m[4]; k < r; k++) if (typeof at(k, c)?.v === 'number') miss.push(k + 1); if (miss.length) add(3, r, c, `La suma se deja fuera ${miss.length === 1 ? 'la fila ' + miss[0] : 'filas ' + miss[0] + ' a ' + miss.at(-1)}.`) } }
  }
  const seen = new Map(); cells.forEach((r, i) => { if (!i || r.filter(c => (c?.v ?? '') !== '').length < 3) return; const k = r.map(c => plain(c?.v)).join('\u0001'); if (seen.has(k)) add(1, i, 0, `La fila es idéntica a la ${seen.get(k) + 1}.`); else seen.set(k, i) })
  return out.sort((a, b) => b.sev - a.sev || a.r - b.r || a.c - b.c)
}
export { plain }
