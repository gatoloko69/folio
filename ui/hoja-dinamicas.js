/* Las tablas dinámicas que Folio sabe calcular, al día: cuando cambian sus datos se vuelven a hacer solas.
   No cuenta como un paso de deshacer: si se deshace el cambio en los datos, la tabla también vuelve atrás */
import { calcula, dato, forma, fuente, zona } from './dinamicas.mjs'
const vacia = c => dato(c) === null && !c?.f
export function vivas({ U, inj, wb, base, eje, avisa, pinta }) {
  const book = wb.getWorkbook(), sheet = k => book.getSheetBySheetId(k), C = inj.get(U.ICommandService), todas = Object.entries(base.ver.dinamicas).flatMap(([k, l]) => l.filter(p => base.sheets[k]).map(p => ({ p, k, src: Object.keys(base.sheets).find(q => base.sheets[q].name === p.from) }))), l = todas.filter(q => q.p.def), dichas = new Set()
  if (!l.length) return null; const di = (q, que) => { const n = q.k + que; if (dichas.has(n)) return; dichas.add(n); avisa(sheet(q.k)?.getName(), que) }
  const sitio = q => { const E = eje(q.k); return { r: E.rows.at(q.p.r0) ?? q.p.r0, c: E.cols.at(q.p.c0) ?? q.p.c0 } }, dentro = (q, r, c) => { const s = sitio(q), p = q.p; return r >= s.r && r <= s.r + p.r1 - p.r0 && c >= s.c && c <= s.c + p.c1 - p.c0 }
  let mia = false, timer = 0, hecha = false; const cola = new Set()
  /** las filas que tiene ahora: las suyas y las que se hayan escrito justo debajo */
  function datos(q) {
    const { p, src } = q, ws = sheet(src), E = eje(src), z = zona(p.ref), cell = (r, c) => ws.getCellRaw(r, c), r0 = E.rows.at(z.r0), entera = z.r1 > 1048574, fin = entera ? z.r1 : E.rows.at(z.r1, -1); if (r0 === null || fin === null || fin < r0) return null
    const cols = Array.from({ length: z.c1 - z.c0 + 1 }, (_, i) => E.cols.has(z.c0 + i) ? E.cols.at(z.c0 + i) : null), usa = new Set(p.def.campos.filter((c, f) => c.items || p.def.nums.includes(f)).map(c => c.col)); if (cols.some((c, i) => c === null && usa.has(i))) return null
    let mas = 0; if (p.hueco) for (let r = fin + 1; r < ws.getRowCount(); r++) { const v = cols.map(c => c === null ? null : dato(cell(r, c))); if (v.every(x => x === null) || v.some(x => typeof x === 'string' && /^\s*(sub)?total/i.test(x)) || l.some(o => o.k === src && cols.some(c => c !== null && dentro(o, r, c)))) break; mas++ }
    return { mas, rows: fuente(cell, { r0, r1: fin + mas, cols: cols.map((c, i) => usa.has(i) ? c : null) }, ws.getLastRowWithContent()) }
  }
  function haz(q) {
    const { p, k } = q, ws = sheet(k); if (!ws || !sheet(q.src)) return; let t, D; try { D = datos(q); if (!D) return di(q, 'falta'); t = calcula(p.def, D.rows) } catch (e) { if (!e.dinamica) console.error('Tabla dinámica:', e); return di(q, 'no') }
    const s = sitio(q), H = t.cells.length, W = t.cells[0].length, h = p.alto, w = p.ancho, ks = t.cells.map(f => f.map(x => { let i = p.clases.indexOf(x.k); if (i < 0) { p.clases.push(x.k); p.estilos.push(undefined); i = p.clases.length - 1 } return i }))
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if ((r >= h || c >= w) && (!vacia(ws.getCellRaw(s.r + r, s.c + c)) || todas.some(o => o !== q && o.k === k && dentro(o, s.r + r, s.c + c)))) return di(q, 'sitio')
    // el aspecto de cada clase de celda, como esté ahora
    const vistos = new Set(); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = p.ks[r][c]; if (vistos.has(i)) continue; vistos.add(i); p.estilos[i] = ws.getCellRaw(s.r + r, s.c + c)?.s ?? null }
    const como = i => { if (p.estilos[i] !== undefined) return p.estilos[i]; const k = p.clases[i], j = p.clases.findIndex((x, n) => p.estilos[n] !== undefined && p.estilos[n] !== null && x[0] === k[0] && (k[0] !== 'v' || x.split('/')[2] === k.split('/')[2])); return j < 0 ? null : p.estilos[j] }
    const value = {}; let n = 0; const pon = (r, c, x) => { (value[s.r + r] ||= {})[s.c + c] = x; n++ }
    for (let r = 0; r < Math.max(H, h); r++) for (let c = 0; c < Math.max(W, w); c++) {
      const now = ws.getCellRaw(s.r + r, s.c + c), x = t.cells[r]?.[c]; if (!x) { if (r < h && c < w && now && (!vacia(now) || now.s)) pon(r, c, { v: null, f: null, p: null, si: null, t: null, s: null }); continue }
      if (x.libre) { if (r < h && c < w) continue } const old = r < h && c < w ? p.ks[r][c] : -1, v = x.v && typeof x.v === 'object' ? x.v.e : x.v, est = old === ks[r][c] ? undefined : como(ks[r][c]), a = dato(now), b = a && typeof a === 'object' ? a.e : a
      const same = !now?.f && (b ?? '') === (v ?? '') || typeof b === 'number' && typeof v === 'number' && Math.abs(b - v) <= 1e-12 * Math.abs(v); if (same && (est === undefined || est === (now?.s ?? null))) continue
      pon(r, c, { ...(same ? {} : { v: v ?? null, t: v === null || v === undefined ? null : typeof v === 'number' ? 2 : 1, f: null, si: null, p: null }), ...(est === undefined ? {} : { s: est }) })
    }
    // el motor mezcla el aspecto nuevo con el que hubiera: antes se quita
    if (!n && H === h && W === w && !(D.mas > (p.mas || 0))) return false; mia = true; try { const id = { unitId: wb.getId(), subUnitId: k }; if (s.r + H > ws.getRowCount()) C.syncExecuteCommand('sheet.mutation.set-worksheet-row-count', { ...id, rowCount: s.r + H + 20 }); if (s.c + W > ws.getColumnCount()) C.syncExecuteCommand('sheet.mutation.set-worksheet-column-count', { ...id, columnCount: s.c + W + 6 }); for (let c = s.c + w; c < s.c + W; c++) if (ws.getColumnWidth(c) < ws.getColumnWidth(c - 1)) C.syncExecuteCommand('sheet.mutation.set-worksheet-col-width', { ...id, ranges: [{ startRow: 0, endRow: 0, startColumn: c, endColumn: c }], colWidth: ws.getColumnWidth(c - 1) }); if (n) { const set = cellValue => C.syncExecuteCommand('sheet.mutation.set-range-values', { ...id, cellValue }), limpia = {}; for (const [r, f] of Object.entries(value)) for (const [c, x] of Object.entries(f)) if (x.s) (limpia[r] ||= {})[c] = { s: null }; if (Object.keys(limpia).length) set(limpia); set(value) } } finally { mia = false }
    Object.assign(p, forma(t, p.def), { ks, alto: H, ancho: W, r1: p.r0 + H - 1, c1: p.c0 + W - 1, nueva: 1, mas: D.mas }); pinta(); return true
  }
  /** pone al día lo que esté esperando; al guardar se pide sin aguardar */
  function dia() { clearTimeout(timer); timer = 0; const list = [...cola]; cola.clear(); const n = dichas.size; let bien = null; for (const q of list) if (haz(q)) bien = q; if (bien && dichas.size === n && todas.length === l.length && !hecha) { hecha = true; avisa('', 'hecha') } } // los avisos importantes no se tapan con este
  const espera = q => { cola.add(q); clearTimeout(timer); timer = setTimeout(dia, 150) }
  return {
    dia, tiene: p => l.some(q => q.p === p || q.p.part === p.part),
    /** un cambio en el libro. Solo interesa si toca los datos de alguna tabla, o la propia tabla */
    toca(id, v) {
      if (mia) return; if (/move-range$/.test(id)) { for (const q of l) if ([v?.from?.subUnitId, v?.to?.subUnitId].some(k => k === q.src || k === q.k)) espera(q); return } if (!v?.subUnitId) return; const k = v.subUnitId, celdas = /set-range-values$/.test(id) ? Object.entries(v.cellValue || {}).flatMap(([r, f]) => Object.entries(f || {}).filter(([, x]) => !x || 'v' in x || 'f' in x || 'p' in x).map(([c]) => [+r, +c])) : null; if (celdas ? !celdas.length : !/\.(insert|remove|move|reorder|delete)-/.test(id)) return
      for (const q of l) { if (q.src === k) espera(q); if (q.k === k && celdas?.some(([r, c]) => dentro(q, r, c))) { espera(q); di(q, 'mano') } }
    },
    abre() { for (const q of l) if (q.p.pide) haz(q) }
  }
}
