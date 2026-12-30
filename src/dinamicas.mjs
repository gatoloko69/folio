/* Las tablas dinámicas de un Excel: leer cómo están hechas, comprobar que Folio las calcula igual y dejar al día sus piezas al guardar.
   La cuenta está en ui/dinamicas.mjs. Si con los datos guardados no sale exactamente lo que enseña el archivo, esa tabla no se toca */
import { attr, setAttr, kids, join, plain } from './conserva.mjs'
import { calcula, clave, operaciones, dato, fuente, zona } from '../ui/dinamicas.mjs'
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\r\n]/g, m => m === '\n' ? '&#10;' : '&#13;')
const si = (t, k, d) => { const v = attr(t, k); return v === null ? d : /^(1|true)$/.test(v) }, num = (t, k) => { const v = attr(t, k); return v === null ? null : +v }
const abre = x => /^<[^>]*>/.exec(x)[0], hijo = (k, n) => k.kids.find(q => q.n === n)?.x, de = x => x && !/^<[^>]*\/>$/.test(abre(x)) ? kids(x).kids : []
const xesc = s => s === null ? null : s.replace(/_x([\dA-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
const serial = s => { const m = /^(-?\d+)-(\d+)-(\d+)(?:T(\d+):(\d+):(\d+(?:\.\d+)?))?/.exec(s || ''); if (!m) return null; const d = Date.UTC(m[1], m[2] - 1, m[3]) / 864e5 + 25569; return (d < 61 ? d - 1 : d) + ((+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) / 86400 }
const iso = n => new Date(Math.round((n - 25569) * 86400) * 1000).toISOString().slice(0, 19)
const valor = q => { const v = attr(abre(q.x), 'v'); return q.n === 'n' ? +v : q.n === 'd' ? serial(v) : q.n === 'b' ? /^(1|true)$/.test(v) : q.n === 'e' ? { e: v } : q.n === 'm' ? null : xesc(v ?? '') }
const nope = m => { throw Object.assign(new Error(m), { dinamica: true }) }
/** la fórmula de un campo calculado, partida en trozos. Solo cuentas sencillas entre campos */
function formula(f, names) {
  const out = [], re = /\s*(?:([-+*/^()])|(\d+(?:\.\d+)?(?:E[+-]?\d+)?)|'((?:[^']|'')*)'|([\p{L}_][\p{L}\d_. ]*[\p{L}\d_.]|[\p{L}_]))/yu; let m, open = 0
  while (re.lastIndex < f.trimEnd().length) { const i = re.lastIndex; m = re.exec(f); if (!m) nope('fórmula ' + f.slice(i)); if (m[1]) { open += m[1] === '(' ? 1 : m[1] === ')' ? -1 : 0; out.push(m[1]) } else if (m[2]) out.push(+m[2]); else { const n = (m[3]?.replace(/''/g, "'") ?? m[4]).toLowerCase(), k = names.indexOf(n); if (k < 0) nope('campo ' + n); out.push({ f: k }) } }
  if (open || !out.length) nope('fórmula ' + f); out.forEach((t, i) => { const a = i ? out[i - 1] : '(', v = typeof t !== 'string' || t === '('; if (v && !(typeof a === 'string' && a !== ')')) nope('fórmula ' + f); if (typeof t === 'string' && /[*/^)]/.test(t) && typeof a === 'string' && a !== ')') nope('fórmula ' + f) }); if (typeof out.at(-1) === 'string' && out.at(-1) !== ')') nope('fórmula ' + f); return out
}
/** cómo está hecha una tabla dinámica, o un error si tiene algo que Folio no sabe calcular */
export async function lee(zip, file, cacheFile) {
  const T = kids(plain(await zip.file(file).async('string'))), D = kids(plain(await zip.file(cacheFile).async('string'))), o = T.open, loc = hijo(T, 'location')
  const src = hijo(D, 'cacheSource'), ws = de(src).find(q => q.n === 'worksheetSource')?.x; if (attr(abre(src || '<x>'), 'type') !== 'worksheet' || !ws || attr(ws, 'r:id')) nope('los datos no están en una hoja de este libro')
  for (const k of ['calculatedItems', 'calculatedMembers', 'cacheHierarchies']) if (de(hijo(D, k)).length) nope(k); for (const k of ['pivotHierarchies', 'rowHierarchiesUsage', 'filters']) if (de(hijo(T, k)).length) nope(k)
  if (si(o, 'mergeItem', false) || si(o, 'showError', false) || /pivotShowAs=/.test(T.kids.find(q => q.n === 'dataFields')?.x || '')) nope('opciones de la tabla')
  const cf = de(hijo(D, 'cacheFields')), pf = de(hijo(T, 'pivotFields')), names = cf.map(q => attr(q.x, 'name').toLowerCase()); if (cf.length !== pf.length) nope('campos'); let col = 0
  const idx = n => de(hijo(T, n)).map(q => +attr(q.x, 'x')), rows = idx('rowFields'), cols = idx('colFields'), pages = de(hijo(T, 'pageFields')).map(q => ({ f: +attr(q.x, 'fld'), item: num(q.x, 'item') })), axis = new Set([...rows, ...cols, ...pages.map(p => p.f)])
  const campos = cf.map((q, f) => {
    const t = abre(q.x), k = de(q.x), p = pf[f].x, pt = abre(p), sh = k.find(z => z.n === 'sharedItems')?.x, fg = k.find(z => z.n === 'fieldGroup')?.x, real = si(t, 'databaseField', true), c = { name: attr(t, 'name') }; if (real) c.col = col++
    const fx = attr(t, 'formula'); if (fx !== null) c.calc = fx; if (!axis.has(f) && !fg) return c
    const G = de(fg), gi = G.find(z => z.n === 'groupItems')?.x; c.items = de(gi || sh).map(valor)
    if (gi) { const rp = G.find(z => z.n === 'rangePr')?.x, dp = G.find(z => z.n === 'discretePr')?.x, base = num(abre(fg), 'base') ?? f, by = rp && (attr(rp, 'groupBy') || 'range'), at = (a, b) => serial(attr(rp, a)) ?? num(rp, b); c.g = dp ? { base, map: de(dp).map(z => +attr(z.x, 'v')) } : rp ? { base, by, start: at('startDate', 'startNum'), end: at('endDate', 'endNum'), step: num(rp, 'groupInterval') ?? 1, auto0: si(rp, 'autoStart', true) ? 1 : 0, auto1: si(rp, 'autoEnd', true) ? 1 : 0 } : nope('grupo') }
    if (!axis.has(f)) return c; if (sh && fg && !gi || c.g && c.g.base !== f || !c.g) c.fecha = /containsDate="1"/.test(sh || '') ? 1 : 0
    c.it = []; for (const z of de(de(p).find(z => z.n === 'items')?.x)) { const a = attr(z.x, 't') || 'data'; if (a === 'data') c.it.push({ x: +attr(z.x, 'x'), ...(si(z.x, 'h', false) ? { h: 1 } : {}), ...(si(z.x, 'sd', true) ? {} : { sd: 0 }), ...(attr(z.x, 'n') !== null ? { n: attr(z.x, 'n') } : {}) }); else if (a !== 'default' && !(a === 'blank')) nope('subtotales a medida') }
    if (!c.it.length && c.items.length) nope('campo sin lista'); for (const [k, a, d] of [['compact', 'compact', true], ['outline', 'outline', true], ['top', 'subtotalTop', true], ['sub', 'defaultSubtotal', true], ['todo', 'showAll', true], ['nuevos', 'includeNewItemsInFilter', false]]) if (si(pt, a, d)) c[k] = 1
    if (si(pt, 'insertBlankRow', false) || si(pt, 'insertPageBreak', false)) nope('filas vacías entre grupos'); if (/fillDownLabels="(1|true)"/.test(p)) c.repite = 1; const s = attr(pt, 'sortType'); if (s === 'ascending') c.sort = 'asc'; else if (s === 'descending') c.sort = 'desc'
    const as = de(p).find(z => z.n === 'autoSortScope')?.x; if (as && c.sort) { const r = [...as.matchAll(/<reference\b[^>]*>([\s\S]*?)<\/reference>/g)]; if (r.length !== 1 || attr(r[0][0], 'field') !== '4294967294' || !/^\s*<x v="\d+"\/>\s*$/.test(r[0][1])) nope('orden por una columna suelta'); c.por = +/v="(\d+)"/.exec(r[0][1])[1] } return c
  })
  campos.forEach((c, f) => { if (c.calc !== undefined) c.calc = formula(c.calc, names.map((n, i) => i === f ? '\0' : n)) })
  const data = de(hijo(T, 'dataFields')).map(q => { const t = abre(q.x), como = attr(t, 'showDataAs') || 'normal', c = { normal: null, percentOfTotal: 'total', percentOfRow: 'fila', percentOfCol: 'columna' }[como]; if (c === undefined) nope('mostrar como ' + como); const f = +attr(t, 'fld'), op = attr(t, 'subtotal') || 'sum'; if (!operaciones.includes(op)) nope(op); return { f, op, name: attr(t, 'name') || campos[f].name, ...(c ? { como: c } : {}) } }); if (!data.length) nope('sin valores')
  const need = new Set(), pide = (f, n = 0) => { if (n > 20) nope('fórmula en círculo'); const c = campos[f]; if (c.calc) c.calc.forEach(t => t.f !== undefined && pide(t.f, n + 1)); else if (c.col !== undefined) need.add(f); else nope('campo sin datos') }; data.forEach(d => pide(d.f))
  const def = { campos, rows, cols, pages, data, nums: [...need], head: num(loc, 'firstDataRow') ?? 1, side: num(loc, 'firstDataCol') ?? 1, rowGrand: si(o, 'rowGrandTotals', true), colGrand: si(o, 'colGrandTotals', true), dataOutline: si(o, 'outlineData', false), dataCompact: si(o, 'compactData', true), txt: { lab: {} } }
  if (attr(o, 'grandTotalCaption')) def.txt.grand = attr(o, 'grandTotalCaption'); if (si(o, 'showMissing', true) && attr(o, 'missingCaption') !== null) def.falta = isNaN(+attr(o, 'missingCaption')) || !attr(o, 'missingCaption') ? attr(o, 'missingCaption') : +attr(o, 'missingCaption')
  for (const p of pages) if (p.item !== null) p.item = campos[p.f].it[p.item]?.x ?? nope('filtro')
  /* los datos que el archivo lleva guardados junto a la tabla */
  const rr = (await zip.file(cacheFile.replace(/([^/]+)$/, '_rels/$1.rels'))?.async('string') || '').match(/<(?:\w+:)?Relationship\b[^>]*pivotCacheRecords"[^>]*>/)?.[0], rf = rr && attr(rr, 'Target'), recF = rf && (rf[0] === '/' ? rf.slice(1) : cacheFile.replace(/[^/]+$/, '') + rf), rx = recF && await zip.file(recF)?.async('string'); let recs = null
  if (rx) { const shared = cf.filter(q => si(abre(q.x), 'databaseField', true)).map(q => de(de(q.x).find(z => z.n === 'sharedItems')?.x).map(valor)); recs = [...plain(rx).matchAll(/<r>([\s\S]*?)<\/r>/g)].map(m => { const l = []; for (const z of m[1].matchAll(/<(\w)(?:\s[^>]*?)?(?:\/>|>[\s\S]*?<\/\1>)/g)) l.push(z[1] === 'x' ? shared[l.length][+attr(z[0], 'v')] : valor({ n: z[1], x: z[0] })); return l }); if (!recs.length) recs = null }
  return { def, recs, ancho: col, pide: si(D.open, 'refreshOnLoad', false) }
}
const igual = (a, b) => { if (a && typeof a === 'object') a = a.e; if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); return (a ?? '') === (b ?? '') }
/** ¿sale con esos datos lo que enseña el archivo? Devuelve la tabla calculada o, si no, un texto con el motivo. De paso aprende cómo llama a los totales, a lo vacío… cell(fila, columna) desde la esquina de la tabla */
export function comprueba(def, rows, alto, ancho, cell) {
  const texto = (r, c) => { const v = dato(cell(r, c)); return v && typeof v === 'object' ? v.e : v }
  for (let paso = 0; paso < 2; paso++) {
    const t = calcula(def, rows); if (t.cells.length !== alto || t.cells[0].length !== ancho) return `mide ${t.cells.length}×${t.cells[0].length} y no ${alto}×${ancho}`; let bien = 0
    for (let r = 0; r < alto; r++) for (let c = 0; c < ancho; c++) {
      const q = t.cells[r][c], v = texto(r, c); if (q.libre || igual(q.v, v)) { if (/^v/.test(q.k) && q.v !== null) bien++; continue } if (paso || typeof v !== 'string') return `${r},${c} ${q.k}: ${JSON.stringify(q.v)} y no ${JSON.stringify(v)}`
      const T = def.txt, e = r >= def.head && c < def.side ? t.R[r - def.head] : r < def.head && c >= def.side ? t.C[c - def.side] : null; if (!e) return `${r},${c} ${q.k}: ${JSON.stringify(q.v)} y no ${JSON.stringify(v)}`
      const eje = r >= def.head ? def.rows : def.cols, corta = (txt, n) => txt.includes(n) ? txt.replace(n, () => '{}') : null, item = () => { const f = eje[e.lv], s = f >= 0 && t.listas[f], z = s && s.it[e.x[e.lv]]; return z ? z.n ?? def.txt.lab[f]?.[clave(s.items[z.x])] ?? s.items[z.x] : null }
      if (q.q) { const [f, i] = q.q; if (f === -2) def.data[i].name = v; else { const s = t.listas[f], z = s.items[s.it[i].x]; if (z === null) T.blank = v; else if (typeof z !== 'string' || def.campos[f].g) (T.lab[f] ||= {})[clave(z)] = v; else return `rótulo ${JSON.stringify(z)} y no ${JSON.stringify(v)}` } }
      else if (e.t === 'grand' && !e.multi) T.grand = v; else if (e.t === 'grand') { const x = corta(v, def.data[e.i].name); if (x) T.grandN = x } else if (e.t === 'default') { const n = item(); if (n !== null && String(n)) { let x = corta(v, String(n)); if (x && e.multi) { x = x.replace(def.data[e.i].name, () => '{d}'); if (x.includes('{d}')) T.subN = x } else if (x) T.sub = x } } else return `${r},${c} ${q.k}: ${JSON.stringify(q.v)} y no ${JSON.stringify(v)}`
    }
    if (paso) return bien ? t : 'no tiene ningún valor que comparar'
  }
}
/** al abrir: deja lista cada tabla que Folio sepa calcular. Las que no, se quedan solo para mirar. d: el modelo de la hoja */
export async function prepara(zip, d, ver) {
  const porNombre = new Map(Object.values(d.sheets).map(s => [s.name, s]))
  for (const [k, l] of Object.entries(ver.dinamicas)) for (const p of l) try {
    const s = porNombre.get(p.from), z = zona(p.ref), aqui = d.sheets[k].cellData; if (!s || !z || !p.cache) nope('los datos no están en este libro'); const { def, recs, ancho, pide } = await lee(zip, p.part, p.cache); if (ancho !== z.c1 - z.c0 + 1) nope('faltan columnas')
    const cell = (r, c) => s.cellData[r]?.[c], ultima = Object.keys(s.cellData).reduce((a, r) => +r > a && Object.values(s.cellData[r]).some(c => dato(c) !== null) ? +r : a, 0), rows = recs || fuente(cell, { ...z, cols: Array.from({ length: ancho }, (_, i) => z.c0 + i) }, ultima)
    const t = comprueba(def, rows, p.r1 - p.r0 + 1, p.c1 - p.c0 + 1, (r, c) => aqui[p.r0 + r]?.[p.c0 + c]); if (typeof t === 'string') nope(t)
    // de qué clase es cada celda y qué aspecto lleva: al crecer la tabla, las nuevas se visten como sus iguales
    const clases = [], at = new Map(), estilos = []; p.ks = t.cells.map((l, r) => l.map((q, c) => { let i = at.get(q.k); if (i === undefined) { at.set(q.k, i = clases.length); clases.push(q.k); estilos.push(aqui[p.r0 + r]?.[p.c0 + c]?.s ?? null) } return i })); Object.assign(p, { def, clases, estilos, alto: t.cells.length, ancho: t.cells[0].length })
    if (z.r1 < 1048575 && !p.lleno && !Array.from({ length: ancho }, (_, i) => dato(cell(z.r1 + 1, z.c0 + i))).some(v => v !== null)) p.hueco = 1; if (pide) p.pide = 1
  } catch (e) { if (!e.dinamica) console.error('Tabla dinámica:', e); p.no = e.message }
}
/* ---------- al guardar ---------- */
const lineas = (l, axis) => l.map(e => {
  const x = v => v ? `<x v="${v}"/>` : '<x/>', at = (n, v) => v ? ` ${n}="${v}"` : ''; if (e.t === 'grand') return `<i t="grand"${at('i', e.i)}><x/></i>`; if (e.t === 'default') return `<i t="default"${at('r', e.r)}${at('i', e.i)}>${x(e.x[e.lv])}</i>`; if (e.lv < 0) return '<i/>'
  const D = axis.indexOf(-2); return `<i${at('r', e.r)}${D >= 0 && D <= e.lv ? at('i', e.x[D]) : ''}>${e.x.slice(e.r, e.lv + 1).map(x).join('')}</i>`
}).join('')
const meto = (T, n, x, tras) => { const i = T.kids.findIndex(k => k.n === n); if (i >= 0) T.kids[i].x = x; else T.kids.splice(T.kids.findIndex(k => k.n === tras.find(q => T.kids.some(z => z.n === q))) + 1, 0, { n, x }) }
const elementos = x => { const l = de(x), dats = l.filter(z => (attr(z.x, 't') || 'data') === 'data').map(z => z.x); return { dats, resto: l.filter(z => (attr(z.x, 't') || 'data') !== 'data').map(z => z.x) } }
const ponItems = (campo, list) => { const F = kids(campo), i = F.kids.findIndex(z => z.n === 'items'), { resto } = elementos(F.kids[i].x); F.kids[i].x = `<items count="${list.length + resto.length}">${list.join('')}${resto.join('')}</items>`; return F.open + F.kids.map(z => z.x).join('') + `</${F.name}>` }
/** la tabla con sus filas y columnas de ahora */
function tabla(xml, def, t, ref) {
  const T = kids(plain(xml)), pf = T.kids.find(k => k.n === 'pivotFields'), P = kids(pf.x), pos = new Map()
  for (const [f, l] of Object.entries(t.listas)) if (l.it) { const { dats } = elementos(de(P.kids[f].x).find(z => z.n === 'items').x), by = new Map(dats.map((x, i) => [l.mueve ? l.mueve[+attr(x, 'x')] : +attr(x, 'x'), [x, i]])), old = []; const list = l.it.map((q, i) => { const o = by.get(q.x); if (o) old[o[1]] = i; return setAttr(o ? o[0] : q.h ? '<item h="1"/>' : '<item/>', 'x', q.x) }); pos.set(+f, old); P.kids[f].x = ponItems(P.kids[f].x, list) }
  pf.x = P.open + P.kids.map(k => k.x).join('') + '</pivotFields>'; const loc = T.kids.find(k => k.n === 'location'); loc.x = setAttr(loc.x, 'ref', ref)
  meto(T, 'rowItems', `<rowItems count="${t.R.length}">${lineas(t.R, def.rows)}</rowItems>`, ['rowFields', 'pivotFields']); meto(T, 'colItems', `<colItems count="${t.C.length}">${lineas(t.C, def.cols)}</colItems>`, ['colFields', 'rowItems'])
  // lo que apunta a un elemento por su sitio en la lista: el filtro de arriba y los colores puestos a mano
  for (const k of T.kids) { if (k.n === 'pageFields') k.x = k.x.replace(/<pageField\b[^>]*>/g, m => { const i = num(m, 'item'), l = pos.get(+attr(m, 'fld')); return i === null || !l ? m : setAttr(m, 'item', l[i] ?? i) }); else if (k.n !== 'pivotFields') k.x = k.x.replace(/(<reference\b[^>]*>)([\s\S]*?)(<\/reference>)/g, (m, a, b, z) => { const l = pos.get(+attr(a, 'field')); return l ? a + b.replace(/<x\b[^>]*>/g, q => setAttr(q, 'v', l[+attr(q, 'v')] ?? attr(q, 'v'))) + z : m }) } return join(T)
}
const trozo = (v, f) => v === null ? '<m/>' : typeof v === 'number' ? f ? `<d v="${iso(v)}"/>` : `<n v="${v}"/>` : typeof v === 'boolean' ? `<b v="${+v}"/>` : typeof v === 'object' ? `<e v="${esc(v.e)}"/>` : `<s v="${esc(v)}"/>`
/** qué clase de datos lleva una columna, dicho como lo quiere Excel */
function rasgos(vals, f, dentro) {
  const n = vals.filter(v => typeof v === 'number'), otro = vals.some(v => v !== null && typeof v !== 'number'), hueco = vals.some(v => v === null); let lo = Infinity, hi = -Infinity; for (const v of n) { if (v < lo) lo = v; if (v > hi) hi = v } let a = ''; if (n.length) {
    if (!otro && !hueco) a += ' containsSemiMixedTypes="0"'; if (f && !otro) a += ' containsNonDate="0"'; if (f) a += ' containsDate="1"'; if (!otro) a += ' containsString="0"'; if (hueco) a += ' containsBlank="1"'; if (otro) a += ' containsMixedTypes="1"'
    a += f ? ` minDate="${iso(lo)}" maxDate="${iso(Math.floor(hi) + 1)}"` : ` containsNumber="1"${n.every(Number.isInteger) ? ' containsInteger="1"' : ''} minValue="${lo}" maxValue="${hi}"`
  } else if (hueco) a += otro ? ' containsBlank="1"' : ' containsNonDate="0" containsString="0" containsBlank="1"'
  if (dentro) a += ` count="${vals.length}"`; if (vals.some(v => typeof v === 'string' && v.length > 255)) a += ' longText="1"'; return a
}
/** los datos que Excel guarda junto a la tabla. Se quitan las copias de cada fila: las lee de la hoja al abrir. Devuelve cuántos elementos había en cada campo */
function memoria(xml, rows, heads, listas) {
  const D = kids(plain(xml)), cf = D.kids.find(k => k.n === 'cacheFields'), C = kids(cf.x), usados = new Set(heads.map(h => h.toLowerCase())), info = []; let col = 0
  C.kids.forEach((k, f) => {
    let open = abre(k.x); const real = si(open, 'databaseField', true), l = listas[f]; if (real) {
      const c = col++, F = /\/>$/.test(open) ? { open: open.replace(/\/>$/, '>'), kids: [], name: 'cacheField' } : kids(k.x), i = F.kids.findIndex(z => z.n === 'sharedItems'), sh = i >= 0 ? F.kids[i].x : '<sharedItems/>', vals = de(sh).map(valor), fecha = /containsDate="1"/.test(sh) ? 1 : 0, vistos = new Set(vals.map(clave)), antes = vals.length; const todos = rows.map(r => r[c] ?? null)
      if (antes || l?.items && !l.mueve && !l.grupo && l.items.length && !/<fieldGroup/.test(k.x)) for (const v of todos) { const q = clave(v); if (!vistos.has(q)) { vistos.add(q); vals.push(v) } }
      const x = vals.length ? `<sharedItems${rasgos(vals, fecha, true)}>${vals.map(v => trozo(v, fecha)).join('')}</sharedItems>` : `<sharedItems${rasgos(todos, fecha, false)}/>`; i >= 0 ? F.kids[i].x = x : F.kids.unshift({ n: 'sharedItems', x }); info[f] = { antes, ahora: vals.length }
      const h = heads[c]; if (h && h !== attr(open, 'name') && heads.filter(q => q.toLowerCase() === h.toLowerCase()).length === 1) F.open = setAttr(F.open, 'name', h); k.x = F.open + F.kids.map(z => z.x).join('') + '</cacheField>'
    }
    if (l?.mueve) { const n = l.items; k.x = k.x.replace(/<groupItems\b[\s\S]*?<\/groupItems>/, () => `<groupItems count="${n.length}">${n.map(v => trozo(v, 0)).join('')}</groupItems>`).replace(/<rangePr\b[^>]*>/, m => setAttr(setAttr(m, 'startDate', iso(l.grupo.start)), 'endDate', iso(l.grupo.end))); info[f] = { mueve: l.mueve } }
  }); cf.x = C.open + C.kids.map(k => k.x).join('') + '</cacheFields>'; let o = D.open; for (const k of ['r:id', 'recordCount']) o = setAttr(o, k, null); D.open = setAttr(setAttr(o, 'saveData', '0'), 'refreshOnLoad', '1'); return { xml: join(D), info }
}
/** otra tabla que comparte esos datos: solo se le apuntan los elementos nuevos */
function hermana(xml, info) {
  const T = kids(plain(xml)), pf = T.kids.find(k => k.n === 'pivotFields'), P = kids(pf.x); P.kids.forEach((k, f) => { const q = info[f], x = q && de(k.x).find(z => z.n === 'items')?.x; if (!x) return; const { dats } = elementos(x); if (q.mueve) k.x = ponItems(k.x, dats.map(z => setAttr(z, 'x', q.mueve[+attr(z, 'x')]))); else { const hay = new Set(dats.map(z => +attr(z, 'x'))), mas = []; for (let i = q.antes; i < q.ahora; i++) if (!hay.has(i)) mas.push(`<item x="${i}"/>`); if (mas.length) k.x = ponItems(k.x, [...dats, ...mas]) } })
  pf.x = P.open + P.kids.map(k => k.x).join('') + '</pivotFields>'; return join(T)
}
/** O: el archivo por piezas; S: adónde ha ido cada hoja, fila y columna. Se llama con el resto ya colocado */
export async function alDia(O, d, base, S, refOf) {
  const caches = new Map()
  for (const [k, l] of Object.entries(base.ver?.dinamicas || {})) for (const p of l) if (p.nueva && p.def && S[k] && !S[k].gone) try {
    const sk = Object.keys(base.sheets).find(q => base.sheets[q].name === p.from), s = S[sk], z = zona(p.ref); if (!s || s.gone) continue; const data = d.sheets[sk].cellData || {}, r0 = s.rows.at(z.r0), cols = Array.from({ length: z.c1 - z.c0 + 1 }, (_, i) => s.cols.has(z.c0 + i) ? s.cols.at(z.c0 + i) : null), cell = (r, c) => data[r]?.[c]
    const ultima = Object.keys(data).reduce((a, r) => +r > a && Object.values(data[r] || {}).some(c => dato(c) !== null) ? +r : a, 0), rows = fuente(cell, { r0, r1: z.r1 > 1048574 ? z.r1 : s.rows.at(z.r1, -1) + (p.mas || 0), cols }, ultima), t = calcula(p.def, rows); if (t.cells.length !== p.alto || t.cells[0].length !== p.ancho) continue
    const a = { r0: S[k].rows.at(p.r0) ?? p.r0, c0: S[k].cols.at(p.c0) ?? p.c0 }; O.put(p.part, tabla(await O.text(p.part), p.def, t, refOf({ ...a, r1: a.r0 + p.alto - 1, c1: a.c0 + p.ancho - 1 })))
    const q = caches.get(p.cache) || { rows, heads: cols.map(c => c === null ? '' : String(dato(cell(r0, c)) ?? '')), listas: {}, hechas: new Set() }; caches.set(p.cache, q); Object.assign(q.listas, t.listas); q.hechas.add(p.part)
  } catch (e) { if (!e.dinamica) throw e }
  for (const [f, q] of caches) {
    const { xml, info } = memoria(await O.text(f), q.rows, q.heads, q.listas); O.put(f, xml); O.setRels(f, (await O.rels(f)).filter(r => !/pivotCacheRecords$/.test(r.type)))
    for (const p of Object.values(base.ver.dinamicas).flat()) if (p.cache === f) { const x = await O.text(p.part); if (x) O.put(p.part, hermana(x, q.hechas.has(p.part) ? info.map(i => i.mueve ? null : i) : info)) }
  }
}
