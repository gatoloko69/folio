/* Lo que un Excel trae y Folio enseña sin poder cambiarlo: dónde va cada foto y qué forma tiene cada tabla dinámica.
   Solo sitios y medidas: las fotos se quedan en el original y se piden una a una cuando hacen falta (foto) */
import fs from 'node:fs'
import zlib from 'node:zlib'
import { posix } from 'node:path'
const unx = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const attr = (x, k) => { const m = new RegExp(`\\s${k}="([^"]*)"`).exec(x || ''); return m ? unx(m[1]) : null }, int = (x, k) => +(new RegExp(`<(?:\\w+:)?${k}>\\s*(-?\\d+)`).exec(x || '') || [])[1] || 0
const rels = async (zip, f) => { const x = await zip.file(f.replace(/([^/]+)$/, '_rels/$1.rels'))?.async('string'), o = new Map(); for (const m of (x || '').matchAll(/<(?:\w+:)?Relationship\b[^>]*>/g)) { const to = attr(m[0], 'Target') || ''; o.set(attr(m[0], 'Id'), { type: attr(m[0], 'Type') || '', to: attr(m[0], 'TargetMode') === 'External' ? null : to[0] === '/' ? to.slice(1) : posix.join(posix.dirname(f), to) }) } return o }
const ci = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1, rect = r => { const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec((r || '').replace(/\$/g, '')); return m ? { r0: m[2] - 1, c0: ci(m[1]), r1: (m[4] || m[2]) - 1, c1: ci(m[3] || m[1]) } : null }
/* ---------- fotos sueltas ---------- */
const box = x => { const o = /<(?:\w+:)?off\b[^>]*>/.exec(x)?.[0], e = /<(?:\w+:)?ext\s+c[xy]=[^>]*>/.exec(x)?.[0]; return { x: +attr(o, 'x') || 0, y: +attr(o, 'y') || 0, w: +attr(e, 'cx') || 0, h: +attr(e, 'cy') || 0 } }
/** las fotos de un dibujo, también las que van dentro de un grupo. at: [x, y, ancho, alto] como parte del sitio que ocupa el dibujo */
function pics(x, R) {
  const out = [], stack = [[0, 0, 1, 1, null]], re = /<(\/?)(?:\w+:)?(grpSp|pic|sp)(?=[\s>])[^>]*?>/g; let m
  while ((m = re.exec(x))) {
    if (m[2] === 'grpSp') {
      if (m[1]) { if (stack.length > 1) stack.pop(); continue }
      const g = /<(?:\w+:)?grpSpPr\b[\s\S]*?<\/(?:\w+:)?grpSpPr>/.exec(x.slice(m.index))?.[0] || '', b = box(g), o = /<(?:\w+:)?chOff\b[^>]*>/.exec(g)?.[0], e = /<(?:\w+:)?chExt\b[^>]*>/.exec(g)?.[0], [px, py, pw, ph] = place(b, stack.at(-1))
      stack.push([px, py, pw, ph, { x: +attr(o, 'x') || 0, y: +attr(o, 'y') || 0, w: +attr(e, 'cx') || b.w || 1, h: +attr(e, 'cy') || b.h || 1 }]); continue
    }
    if (m[1]) continue; const end = new RegExp(`</(?:\\w+:)?${m[2]}>`, 'g'); end.lastIndex = re.lastIndex; const z = end.exec(x), s = x.slice(m.index, z ? z.index : undefined); if (z) re.lastIndex = end.lastIndex
    const f = /<(?:\w+:)?blipFill\b[\s\S]*?<\/(?:\w+:)?blipFill>/.exec(s)?.[0]; if (!f) continue; const n = /<(?:\w+:)?cNvPr\b[^>]*>/.exec(s)?.[0]; if (/^(1|true)$/.test(attr(n, 'hidden') || '')) continue
    const xf = /<(?:\w+:)?xfrm\b[^>]*>[\s\S]*?<\/(?:\w+:)?xfrm>/.exec(s)?.[0] || '', c = /<(?:\w+:)?srcRect\b[^>]*>/.exec(f)?.[0], crop = ['l', 't', 'r', 'b'].map(k => (+attr(c, k) || 0) / 1e5), top = stack.at(-1), id = attr(/<(?:\w+:)?blip\b[^>]*>/.exec(f)?.[0], '\\w+:embed'), at = top[4] ? place(box(xf), top) : null
    out.push({ p: R.get(id)?.to || null, ...(at ? { at: at.map(v => +v.toFixed(5)) } : {}), ...(crop.some(Boolean) ? { crop } : {}), ...(+attr(xf, 'rot') ? { rot: +attr(xf, 'rot') / 6e4 } : {}), ...(attr(xf, 'flipH') === '1' ? { fh: 1 } : {}), ...(attr(xf, 'flipV') === '1' ? { fv: 1 } : {}) })
  }
  return out
}
const place = (b, [x, y, w, h, k]) => k ? [x + (b.x - k.x) / k.w * w, y + (b.y - k.y) / k.h * h, b.w / k.w * w, b.h / k.h * h] : [x, y, w, h]
const ANCLA = /<(?:\w+:)?(twoCell|oneCell|absolute)Anchor\b[^>]*>([\s\S]*?)<\/(?:\w+:)?\1Anchor>/g
/** al guardar: una foto que no debe estirarse conserva su tamaño aunque hayan cambiado las filas o columnas que tiene debajo (hoja-fotos.js dice dónde acaba ahora) */
export function sinEstirar(x, l) {
  const by = new Map((l || []).filter(q => q.fin).map(q => [q.n, q.fin])); if (!by.size) return x; let n = -1; const real = x.replace(/<mc:Fallback\b[\s\S]*?<\/mc:Fallback>/g, m => ' '.repeat(m.length)), cut = []
  for (const m of real.matchAll(ANCLA)) { const f = by.get(++n), t = f && /(<(?:\w+:)?to>)([\s\S]*?)(<\/(?:\w+:)?to>)/.exec(m[0]); if (t) cut.push([m.index + t.index + t[1].length, t[2], f]) }
  for (const [i, old, [r, dy, c, dx]] of cut.reverse()) { let z = old; for (const [k, v] of [['row', r], ['rowOff', Math.round(dy * 9525)], ['col', c], ['colOff', Math.round(dx * 9525)]]) z = z.replace(new RegExp(`(<(?:\\w+:)?${k}>)[^<]*`), `$1${v}`); x = x.slice(0, i) + z + x.slice(i + old.length) }
  return x
}
async function sueltas(zip, f) {
  const x = (await zip.file(f)?.async('string') || '').replace(/<mc:Fallback\b[\s\S]*?<\/mc:Fallback>/g, ''); if (!/blip\b/.test(x)) return []; const R = await rels(zip, f), out = [], px = v => Math.round(v / 9525 * 100) / 100
  let n = -1; for (const m of x.matchAll(ANCLA)) {
    n++; const l = pics(m[2], R); if (!l.length) continue; const pt = t => { const q = new RegExp(`<(?:\\w+:)?${t}>([\\s\\S]*?)</(?:\\w+:)?${t}>`).exec(m[2])?.[1]; return q ? [int(q, 'row'), px(int(q, 'rowOff')), int(q, 'col'), px(int(q, 'colOff'))] : null }
    const head = m[2].slice(0, m[2].search(/<(?:\w+:)?(pic|sp|grpSp)[\s>]/)), e = /<(?:\w+:)?ext\b[^>]*>/.exec(head)?.[0], p = /<(?:\w+:)?pos\b[^>]*>/.exec(head)?.[0], size = e ? [px(+attr(e, 'cx')), px(+attr(e, 'cy'))] : null, a = pt('from'), b = pt('to')
    const where = m[1] === 'absolute' ? { pos: [px(+attr(p, 'x')), px(+attr(p, 'y'))], size } : m[1] === 'oneCell' ? { a, size } : { a, b, ...(/\seditAs="(oneCell|absolute)"/.test(m[0].slice(0, m[0].indexOf('>'))) ? { n } : {}) }; for (const q of l) out.push({ ...q, ...where })
  }
  return out
}
/* ---------- fotos metidas en una celda ---------- */
async function enCelda(zip) { // vm de la celda -> foto
  const T = async f => (await zip.file(f)?.async('string')) || '', m = await T('xl/metadata.xml'), v = await T('xl/richData/rdrichvalue.xml'); if (!m || !v) return () => null
  const inside = (x, t) => new RegExp(`<(?:\\w+:)?${t}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${t}>`).exec(x)?.[1] || '', bks = x => [...x.matchAll(/<(?:\w+:)?bk>([\s\S]*?)<\/(?:\w+:)?bk>/g)].map(q => q[1])
  const fut = bks(new RegExp('<(?:\\w+:)?futureMetadata\\b[^>]*name="XLRICHVALUE"[^>]*>([\\s\\S]*?)</(?:\\w+:)?futureMetadata>').exec(m)?.[1] || '').map(b => +attr(/<(?:\w+:)?rvb\b[^>]*>/.exec(b)?.[0], 'i')), vals = bks(inside(m, 'valueMetadata')).map(b => +attr(/<(?:\w+:)?rc\b[^>]*>/.exec(b)?.[0], 'v'))
  const keys = [...(await T('xl/richData/rdrichvaluestructure.xml')).matchAll(/<s\b[^>]*>([\s\S]*?)<\/s>/g)].map(s => [...s[1].matchAll(/<k\b[^>]*>/g)].findIndex(k => /LocalImageIdentifier/.test(k[0]))), rv = [...v.matchAll(/<rv\b([^>]*)>([\s\S]*?)<\/rv>/g)].map(q => { const i = keys[+attr(q[1], 's')]; return i >= 0 ? +[...q[2].matchAll(/<v>([^<]*)<\/v>/g)][i]?.[1] : NaN })
  const F = 'xl/richData/richValueRel.xml', R = await rels(zip, F), ids = [...(await T(F)).matchAll(/<rel\b[^>]*>/g)].map(q => attr(q[0], '\\w+:id')); return vm => R.get(ids[rv[fut[vals[vm - 1]]]])?.to || null
}
/* ---------- tablas dinámicas ---------- */
/** Excel solo guarda el nombre del estilo, no cómo se pinta cada celda */
function look(name, th, tint) {
  const m = /^PivotStyle(Light|Medium|Dark)(\d+)$/.exec(name || ''), k = m ? (m[2] - 1) % 7 : 1, a = th[k ? 3 + k : 1], c = t => '#' + tint(a, t).toLowerCase()
  if (m && m[1] !== 'Light') return { head: { bg: c(m[1] === 'Dark' ? -.25 : 0), cl: '#ffffff' }, total: { bg: c(k ? .8 : .85), bd: c(0) }, sub: { bg: c(k ? .8 : .85) }, band: c(k ? .9 : .95) }
  return { head: { bg: c(k ? .8 : .85), bd: c(k ? .4 : .5) }, total: { bg: c(k ? .8 : .85), bd: c(k ? .4 : .5) }, sub: {}, band: c(k ? .9 : .95) }
}
async function dinamica(zip, f, th, tint) {
  const x = await zip.file(f)?.async('string'), loc = /<(?:\w+:)?location\b[^>]*>/.exec(x || '')?.[0], at = rect(attr(loc, 'ref')); if (!at) return null; const n = k => +attr(loc, k) || 0, st = /<(?:\w+:)?pivotTableStyleInfo\b[^>]*>/.exec(x)?.[0], on = k => /^(1|true)$/.test(attr(st, k) || '')
  const items = t => [...(new RegExp(`<(?:\\w+:)?${t}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${t}>`).exec(x)?.[1] || '').matchAll(/<(?:\w+:)?i\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?i>)/g)], sums = (l, w) => l.flatMap((q, i) => { const t = attr(q[1], 't'); return w === 'g' ? t === 'grand' ? [i] : [] : t && t !== 'grand' && t !== 'blank' ? [i] : [] })
  const R = items('rowItems'), C = items('colItems'), fields = (/<(?:\w+:)?rowFields\b[^>]*>([\s\S]*?)<\/(?:\w+:)?rowFields>/.exec(x)?.[1].match(/<(?:\w+:)?field\b/g) || []).length, wide = n('firstDataCol') || 1
  // en la forma compacta, con varios campos en una columna, el primero hace de título de su grupo
  const group = fields > wide ? R.flatMap((q, i) => !attr(q[1], 't') && !+attr(q[1], 'r') && (q[2]?.match(/<(?:\w+:)?x\b/g) || []).length < fields ? [i] : []) : []
  const cache = [...(await rels(zip, f)).values()].find(r => /\/pivotCacheDefinition$/.test(r.type))?.to, src = /<(?:\w+:)?worksheetSource\b[^>]*>/.exec(await zip.file(cache || '-')?.async('string') || '')?.[0]
  return { part: f, cache, name: attr(/<(?:\w+:)?pivotTableDefinition\b[^>]*>/.exec(x)?.[0], 'name') || '', ...at, head: n('firstDataRow') || 1, side: wide, look: st && attr(st, 'name') ? look(attr(st, 'name'), th, tint) : null, rh: on('showRowHeaders'), ch: on('showColHeaders'), rs: on('showRowStripes'), cs: on('showColStripes'), grand: sums(R, 'g'), sub: [...sums(R), ...group], grandC: sums(C, 'g'), subC: sums(C), from: src ? attr(src, 'sheet') || attr(src, 'name') : null, ref: attr(src, 'ref') }
}
/** ids: nombre de hoja -> su clave. Devuelve lo que hay que enseñar y qué no se va a poder ver */
export async function vista(zip, ids, th, tint) {
  const out = { fotos: {}, celdas: {}, dinamicas: {}, sin: 0 }, W = 'xl/workbook.xml', R = await rels(zip, W), inCell = zip.file('xl/metadata.xml') ? await enCelda(zip) : null
  for (const m of (await zip.file(W).async('string')).matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
    const key = ids.get(attr(m[0], 'name')), f = R.get(attr(m[0], '\\w+:id'))?.to; if (!key || !f || !zip.file(f)) continue; const rl = [...(await rels(zip, f)).values()]
    for (const r of rl) {
      if (/\/drawing$/.test(r.type) && r.to) { const l = await sueltas(zip, r.to); if (l.length) out.fotos[key] = [...(out.fotos[key] || []), ...l] }
      if (/\/pivotTable$/.test(r.type) && r.to) { const p = await dinamica(zip, r.to, th, tint); if (p) (out.dinamicas[key] ||= []).push(p) }
    }
    if (inCell) for (const q of (await zip.file(f).async('string')).matchAll(/<(?:\w+:)?c\b[^>]*\bvm="(\d+)"[^>]*>/g)) { const p = inCell(+q[1]), a = rect(attr(q[0], 'r')); if (p && a) (out.celdas[key] ||= {})[a.r0 + ',' + a.c0] = p }
  }
  for (const p of [...Object.values(out.fotos).flat().map(q => q.p), ...Object.values(out.celdas).flatMap(o => Object.values(o))]) if (!p || !VER.test(p)) out.sin++
  return out
}
const VER = /\.(png|jpe?g|jfif|gif|bmp|webp|ico)$/i
/* ---------- sacar una foto sin leer el Excel entero ---------- */
const index = new Map() // de los últimos Excel: dónde empieza cada foto dentro del archivo
function list(file) {
  if (index.has(file)) return index.get(file); const fd = fs.openSync(file, 'r'), out = new Map()
  try {
    const size = fs.fstatSync(fd).size, tail = Buffer.alloc(Math.min(size, 65557)); fs.readSync(fd, tail, 0, tail.length, size - tail.length); const e = tail.lastIndexOf(Buffer.from('504b0506', 'hex')); if (e < 0) return out
    const dir = Buffer.alloc(tail.readUInt32LE(e + 12)); fs.readSync(fd, dir, 0, dir.length, tail.readUInt32LE(e + 16))
    for (let i = 0; i + 46 <= dir.length && dir.readUInt32LE(i) === 0x02014b50;) { const n = dir.readUInt16LE(i + 28), name = dir.toString('utf8', i + 46, i + 46 + n).replace(/\\/g, '/').replace(/^\//, ''); if (/\/media\//.test(name)) out.set(name, { how: dir.readUInt16LE(i + 10), size: dir.readUInt32LE(i + 20), at: dir.readUInt32LE(i + 42) }); i += 46 + n + dir.readUInt16LE(i + 30) + dir.readUInt16LE(i + 32) }
  } finally { fs.closeSync(fd) }
  if (index.size > 5) index.delete(index.keys().next().value); index.set(file, out); return out
}
export function foto(file, part) {
  const e = VER.test(part) && list(file).get(part); if (!e || e.size > 6e7) return null; const fd = fs.openSync(file, 'r')
  try { const h = Buffer.alloc(30); fs.readSync(fd, h, 0, 30, e.at); const b = Buffer.alloc(e.size); fs.readSync(fd, b, 0, e.size, e.at + 30 + h.readUInt16LE(26) + h.readUInt16LE(28)); return new Uint8Array(e.how ? zlib.inflateRawSync(b, { maxOutputLength: 2e8 }) : b) } finally { fs.closeSync(fd) }
}
