/* Calcular una tabla dinámica de Excel a partir de sus datos. Sin pantalla ni archivos: lo usan la hoja, al cambiar un dato, y el que guarda.
   def la prepara src/dinamicas.mjs leyendo el Excel. Un dato es null, un número, un texto, true/false o { e: '#N/A' } */
export const clave = v => v === null || v === undefined ? 'm' : typeof v === 'number' ? 'n' + (Number.isInteger(v) ? v : +v.toPrecision(13)) : typeof v === 'boolean' ? 'b' + +v : typeof v === 'object' ? 'e' + v.e : 's' + v.toLowerCase()
/** lo que hay en una celda de la hoja, como dato */
export const dato = c => { const v = c?.p && c.v === undefined ? c.p.body?.dataStream?.replace(/\r\n$/, '') : c?.v; return v === null || v === undefined || v === '' && !c.f ? null : c.t === 3 ? !!+v || v === true : typeof v === 'string' && /^#(N\/A|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|NULL!)$/.test(v) ? { e: v } : v }
/** los datos de una tabla dinámica. cell(fila, columna) lee la hoja; q: { r0, r1, cols }, con la fila de títulos en r0; ultima: la última fila con algo escrito */
export function fuente(cell, q, ultima) { const out = []; for (let r = q.r0 + 1; r <= Math.min(q.r1, ultima); r++) out.push(q.cols.map(c => c === null ? null : dato(cell(r, c)))); if (q.r1 > ultima) out.push([]); return out }
/** el sitio de los datos que apunta el archivo: A1:D9 o A:D */
export const zona = ref => { const m = /^([A-Z]+)(\d+)?:([A-Z]+)(\d+)?$/.exec((ref || '').replace(/\$/g, '')), ci = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1; return m ? { r0: (m[2] || 1) - 1, c0: ci(m[1]), r1: (m[4] || 1048576) - 1, c1: ci(m[3]) } : null }
const DIA = 864e5, fecha = n => new Date(Math.round((n - 25569) * 86400) * 1000), rango = v => typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : v ? 3 : 4
/** el orden de Excel: números, textos, verdadero o falso, errores y, al final, lo vacío */
export const orden = (a, b) => rango(a) - rango(b) || (typeof a === 'string' ? a.localeCompare(b, 'es', { sensitivity: 'base' }) || a.localeCompare(b, 'es') : typeof a === 'object' ? 0 : a - b)
const no = m => { throw Object.assign(new Error(m), { dinamica: true }) }
/* ---------- grupos: por años, meses, tramos de números… ---------- */
function grupo(g, items, values) {
  let { by, start, end, step } = g, list = items, mueve = null
  if (g.map) return { list, mueve, of: (v, i) => i < g.map.length ? g.map[i] : no('hay valores nuevos en un campo agrupado a mano') }
  const nums = values.filter(v => typeof v === 'number'); let lo = Infinity, hi = -Infinity; for (const v of nums) { if (v < lo) lo = v; if (v > hi) hi = v }
  if (nums.length && (g.auto0 && lo < start || g.auto1 && (by === 'range' ? hi > end : hi >= end))) {
    if (by === 'range') no('hay números fuera de los tramos'); const y0 = fecha(start).getUTCFullYear(), n0 = list.length
    if (g.auto0 && lo < start) start = Math.floor(lo); if (g.auto1 && hi >= end) end = Math.floor(hi) + 1
    if (by === 'years') { const a = fecha(start).getUTCFullYear(), z = fecha(end - 1).getUTCFullYear(); list = [list[0], ...Array.from({ length: z - a + 1 }, (_, i) => String(a + i)), list.at(-1)]; mueve = i => i === 0 ? 0 : i === n0 - 1 ? list.length - 1 : i + y0 - a } else if (by === 'days' && step > 1) no('hay fechas fuera de los tramos')
  }
  const last = list.length - 1, y0 = fecha(start).getUTCFullYear(), of = v => {
    if (v === null && !/^</.test(list[0])) return 0; if (typeof v !== 'number') return no('hay un dato que no se puede agrupar'); if (v < start) return 0; if (by === 'range' ? v > end : v >= end) return last
    if (by === 'range') return Math.min(last - 1, Math.floor((v - start) / step + 1e-9) + 1); const d = fecha(v)
    if (by === 'years') return d.getUTCFullYear() - y0 + 1; if (by === 'quarters') return Math.floor(d.getUTCMonth() / 3) + 1; if (by === 'months') return d.getUTCMonth() + 1
    if (by === 'days') return step > 1 ? Math.floor((v - start) / step) + 1 : Math.round((Date.UTC(2020, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(2020, 0, 1)) / DIA) + 1
    if (by === 'hours') return d.getUTCHours() + 1; if (by === 'minutes') return d.getUTCMinutes() + 1; if (by === 'seconds') return d.getUTCSeconds() + 1; return no('grupo que Folio no conoce')
  }
  return { list, mueve, of, start, end }
}
/* ---------- sumas ---------- */
const nuevo = () => ({ n: 0, c: 0, s: 0, p: 1, a: Infinity, z: -Infinity, m: 0, q: 0, e: null })
function mete(k, v) { if (v === null || v === undefined) return; k.n++; if (typeof v === 'object') { k.e ||= v; return } if (typeof v !== 'number') return; k.c++; k.s += v; k.p *= v; if (v < k.a) k.a = v; if (v > k.z) k.z = v; const d = v - k.m; k.m += d / k.c; k.q += d * (v - k.m) }
const DIV = { e: '#DIV/0!' }
const OPS = { sum: k => k.s, count: k => k.n, countNums: k => k.c, average: k => k.c ? k.s / k.c : DIV, max: k => k.c ? k.z : 0, min: k => k.c ? k.a : 0, product: k => k.c ? k.p : 0, stdDev: k => k.c > 1 ? Math.sqrt(k.q / (k.c - 1)) : DIV, stdDevp: k => k.c ? Math.sqrt(k.q / k.c) : DIV, var: k => k.c > 1 ? k.q / (k.c - 1) : DIV, varp: k => k.c ? k.q / k.c : DIV }
export const operaciones = Object.keys(OPS)
/** la fórmula de un campo calculado, ya partida: números, signos y { f: campo } */
function opera(toks, val) {
  let i = 0; const num = v => { if (v && typeof v === 'object') throw v; return v ?? 0 }
  const uno = () => { const t = toks[i++]; if (t === '(') { const v = sumas(); i++; return v } if (t === '-') return -uno(); if (t === '+') return uno(); return typeof t === 'object' ? num(val(t.f)) : t }, pot = () => { let v = uno(); while (toks[i] === '^') { i++; v = v ** uno() } return v }
  const mult = () => { let v = pot(); while (toks[i] === '*' || toks[i] === '/') if (toks[i++] === '*') v *= pot(); else { const d = pot(); if (!d) throw DIV; v /= d } return v }, sumas = () => { let v = mult(); while (toks[i] === '+' || toks[i] === '-') v = toks[i++] === '+' ? v + mult() : v - mult(); return v }
  try { return sumas() } catch (e) { if (e?.e) return e; throw e }
}
/* ---------- la tabla ---------- */
/** rows: los datos, sin la fila de títulos; cada uno con las columnas en el orden del Excel.
    Devuelve { cells: [[{ v, k }]], R, C, campos }: k dice de qué clase es la celda, para darle el mismo aspecto que a sus iguales */
export function calcula(def, rows) {
  const F = def.campos, used = [...new Set([...def.rows, ...def.cols, ...def.pages.map(p => p.f)])].filter(f => f >= 0), st = new Map()
  /* a qué elemento de cada campo va cada dato; los que no estaban se añaden */
  const plano = f => { let q = st.get('p' + f); if (q) return q; const c = F[f], items = [...c.items], by = new Map(items.map((v, i) => [clave(v), i])), at = rows.map(r => { const v = r[c.col] ?? null, k = clave(v); let i = by.get(k); if (i === undefined) { by.set(k, i = items.length); items.push(v) } return i }); st.set('p' + f, q = { items, at }); return q }
  for (const f of used) {
    const c = F[f]; let items, at, mueve = null, g = null
    if (c.g) { const b = F[c.g.base], vals = rows.map(r => r[b.col] ?? null), ids = c.g.map ? plano(c.g.base).at : []; g = grupo(c.g, c.items, vals); items = g.list; mueve = g.mueve; at = vals.map((v, i) => g.of(v, ids[i])) } else ({ items, at } = plano(f))
    let it = c.it.map(q => mueve ? { ...q, x: mueve(q.x) } : q); const have = new Set(it.map(q => q.x)), add = []; if (c.g) { for (const x of new Set(at)) if (!have.has(x)) add.push({ x }) } else for (let x = c.items.length; x < items.length; x++) add.push({ x })
    const val = q => items[q.x], cmp = c.g ? (a, b) => a.x - b.x : (a, b) => orden(val(a), val(b)); let dir = c.sort === 'desc' ? -1 : c.sort === 'asc' ? 1 : it.every((q, i) => !i || cmp(it[i - 1], q) <= 0) ? 1 : 0
    // con un filtro puesto, lo nuevo entra sin marcar, como en Excel, salvo que el campo diga lo contrario
    const filtra = it.some(q => q.h) && !c.nuevos; if (filtra) for (const q of add) q.h = 1
    it = it.map(q => ({ ...q })); if (add.length) { add.sort(cmp); if (dir) { it = [...it, ...add]; it.sort((a, b) => dir * cmp(a, b)) } else it.push(...add) }
    const pos = []; it.forEach((q, i) => { pos[q.x] = i }); st.set(f, { items, it, at, pos, mueve, grupo: g })
  }
  const pag = def.pages.filter(p => p.item !== null).map(p => { const s = st.get(p.f); return [s.at, s.mueve ? s.mueve(p.item) : p.item] }), tapa = used.map(f => st.get(f)).filter(s => s.it.some(q => q.h)).map(s => [s.at, new Set(s.it.filter(q => q.h).map(q => q.x))])
  const RF = def.rows.filter(f => f >= 0), CF = def.cols.filter(f => f >= 0), nums = def.nums, sums = new Map(), ra = RF.map(f => st.get(f).at), ca = CF.map(f => st.get(f).at)
  rows.forEach((r, n) => {
    for (const [at, x] of pag) if (at[n] !== x) return; for (const [at, h] of tapa) if (h.has(at[n])) return
    let a = ''; for (let i = 0; i <= ra.length; i++) { if (i) a += (i > 1 ? ',' : '') + ra[i - 1][n]; let b = a + '|'; for (let j = 0; j <= ca.length; j++) { if (j) b += (j > 1 ? ',' : '') + ca[j - 1][n]; let l = sums.get(b); if (!l) sums.set(b, l = nums.map(nuevo)); nums.forEach((f, k) => mete(l[k], r[F[f].col] ?? null)) } }
  })
  const campo = (key, f, op) => { const l = sums.get(key); if (!l) return null; if (F[f].calc) return opera(F[f].calc, g => campo(key, g, 'sum')); const k = l[nums.indexOf(f)]; if (k.e && op !== 'count' && op !== 'countNums') return k.e; return k.n ? OPS[op](k) : null }
  const bruto = (a, b, d) => campo(a + '|' + b, def.data[d].f, def.data[d].op)
  const parte = (v, t) => v === null ? null : typeof v === 'object' ? v : t && typeof t === 'object' ? t : t ? v / t : DIV
  const valor = (a, b, d) => { const v = bruto(a, b, d), s = def.data[d].como; return !s ? v : parte(v, s === 'total' ? bruto('', '', d) : s === 'fila' ? bruto(a, '', d) : bruto('', b, d)) }
  /* filas y columnas que salen */
  const hojas = (axis, isRow) => {
    const out = [], L = axis.length, real = axis.filter(f => f >= 0), D = axis.includes(-2), all = def.data.map((_, i) => i), key = p => isRow ? p + '|' : '|' + p
    const go = (l, x, path, d, r) => {
      const f = axis[l], dato = f === -2, s = !dato && st.get(f), rest = axis.slice(l + 1).some(q => q >= 0)
      let nodes = dato ? all.map(i => ({ i })) : s.it.map((q, i) => ({ i, x: q.x, sd: q.sd, h: q.h })).filter(q => !q.h && (sums.has(key(path + (path ? ',' : '') + q.x)) || F[f].todo))
      if (!dato && F[f].por !== undefined && F[f].por !== null) { const val = q => { const p = path + (path ? ',' : '') + q.x, v = isRow ? valor(p, '', F[f].por) : valor('', p, F[f].por); return typeof v === 'number' ? v : -Infinity }; nodes = nodes.map(q => [val(q), q]).sort((a, b) => a[0] - b[0]).map(q => q[1]); if (F[f].sort === 'desc') nodes.reverse() }
      nodes.forEach((q, n) => {
        const X = [...x, q.i], P = dato ? path : path + (path ? ',' : '') + q.x, dd = dato ? q.i : d, R0 = n ? l : r
        if (l === L - 1 || q.sd === 0) { out.push({ x: X, path: P, d: dd, r: R0, lv: l, t: q.sd === 0 && l < L - 1 ? 'cerrado' : 'data' }); return }
        const fuera = isRow && (dato ? def.dataOutline : F[f].outline), sub = !dato && rest && F[f].sub, solo = !D || dd !== null, arriba = fuera && sub && F[f].top && solo
        if (fuera) { out.push({ x: X, path: P, d: dd, r: R0, lv: l, t: 'data', titulo: true, vacio: !arriba }); go(l + 1, X, P, dd, l + 1) } else go(l + 1, X, P, dd, R0)
        if (sub && !arriba) for (const i of solo ? [dd] : all) out.push({ x: X, path: P, d: i, r: l, lv: l, t: 'default', i: solo ? 0 : i, multi: !solo })
      })
    }
    if (!L) return [{ x: [], path: '', d: null, r: 0, lv: -1, t: 'data' }]; go(0, [], '', null, 0)
    if (real.length && (isRow ? def.rowGrand : def.colGrand)) for (const i of D ? all : [null]) out.push({ x: [0], path: '', d: i, r: 0, lv: 0, t: 'grand', i: i ?? 0, multi: D && all.length > 1 })
    return out
  }
  const R = hojas(def.rows, true), C = hojas(def.cols, false), T = def.txt || {}, W = def.side + C.length, cells = Array.from({ length: def.head + R.length }, () => Array(W).fill(null)); if (cells.length > 2e5 || W > 5000 || cells.length * W > 3e6) no('sale demasiado grande')
  const name = (f, i) => { if (f === -2) return def.data[i].name; const s = st.get(f), q = s.it[i], v = s.items[q.x]; return q.n ?? T.lab?.[f]?.[clave(v)] ?? (v === null ? T.blank || '(en blanco)' : typeof v === 'boolean' ? v ? 'VERDADERO' : 'FALSO' : typeof v === 'object' ? v.e : v) }
  const cab = l => { let c = 0; for (let i = 0; i < l; i++) c += (def.rows[i] === -2 ? def.dataCompact && def.dataOutline : F[def.rows[i]].compact && F[def.rows[i]].outline) ? 0 : 1; return c }, lugar = def.rows.map((_, l) => cab(l))
  const puesto = (e, axis) => { const tit = e.t === 'grand', d = e.multi ? def.data[e.i].name : ''; if (tit) return e.multi ? (T.grandN ?? 'Total {}').replace('{}', () => d) : T.grand ?? 'Total general'; const n = name(axis[e.lv], e.x[e.lv]); return e.multi ? (T.subN ?? '{} {d}').replace('{d}', () => d).replace('{}', () => n) : (T.sub ?? 'Total {}').replace('{}', () => n) }
  R.forEach((e, i) => {
    const row = cells[def.head + i], tipo = e.t === 'grand' ? 'g' : e.t === 'default' ? 's' + e.lv : e.titulo ? 't' + e.lv : 'd'
    if (def.rows.length) { if (e.t === 'grand' || e.t === 'default') row[lugar[e.lv]] = { v: puesto(e, def.rows), k: 'f' + tipo + (e.multi ? e.i : '') } ; else for (let l = 0; l <= e.lv; l++) if (l >= (e.titulo ? e.lv : e.r) || F[def.rows[l]]?.repite) row[lugar[l]] = { v: name(def.rows[l], e.x[l]), k: 'f' + l + (l < e.lv || !e.titulo ? '' : 't'), q: [def.rows[l], e.x[l]] } } else if (def.side) row[0] = { v: null, k: 'f', libre: true }
    for (let c = 0; c < def.side; c++) row[c] ||= { v: null, k: 'f-' + tipo + c }
    C.forEach((o, j) => { const d = e.d ?? o.d ?? 0; let v = e.vacio ? null : valor(e.path, o.path, d); if (v === null && !e.vacio && def.falta !== undefined) v = def.falta; row[def.side + j] = { v, k: 'v' + tipo + '/' + (o.t === 'grand' ? 'g' : o.t === 'default' ? 's' + o.lv : '') + '/' + d } })
  })
  const nc = def.cols.length, top = def.head - nc
  for (let i = 0; i < def.head; i++) for (let j = 0; j < W; j++) cells[i][j] = { v: null, k: j < def.side ? 'c' + i + ',' + j : 'H' + i + (j === def.side ? '!' : ''), libre: j < def.side || i < top }
  C.forEach((e, j) => { const c = def.side + j, pon = (l, v, k, q) => { if (top + l >= 0) cells[top + l][c] = { v, k: 'h' + l + k, q } }; if (e.t === 'grand' || e.t === 'default') pon(e.lv, puesto(e, def.cols), e.t + (e.multi ? e.i : '')); else for (let l = e.r; l <= e.lv; l++) if (nc) pon(l, name(def.cols[l], e.x[l]), '', [def.cols[l], e.x[l]]); for (let l = 0; l < nc; l++) if (cells[top + l]?.[c].k[0] === 'H') cells[top + l][c] = { v: null, k: 'h' + l + e.t } })
  const listas = {}; for (const f of used) { const s = st.get(f); listas[f] = { items: s.items, it: s.it, mueve: s.mueve && F[f].items.map((_, i) => s.mueve(i)), grupo: s.grupo && s.mueve ? { start: s.grupo.start, end: s.grupo.end } : null } } for (const [k, q] of st) if (typeof k === 'string' && !listas[k.slice(1)]) listas[k.slice(1)] = { items: q.items }
  return { cells, R, C, listas }
}
/** qué filas y columnas son totales o títulos, para pintarlas (ui/hoja-fotos.js) */
export const forma = ({ R, C }, def) => { const w = def.side, n = def.rows.length, pick = (l, t) => l.flatMap((e, i) => t(e) ? [i] : []); return { grand: pick(R, e => e.t === 'grand'), sub: pick(R, e => e.t === 'default' || e.titulo && n > w), grandC: pick(C, e => e.t === 'grand'), subC: pick(C, e => e.t === 'default') } }
