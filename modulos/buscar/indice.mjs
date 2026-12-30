/* Lo que se recuerda de los documentos: una base de datos SQLite (viene dentro de Electron) en la carpeta de datos de Folio. No sale del ordenador */
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { CORTE } from './textos.mjs'
const VERSION = 2 // súbelo si cambia lo que se guarda: se vuelve a leer todo
/* Cada trozo lleva dentro de su número el del documento: así se sabe de quién es sin otra consulta. El trozo 0 es el nombre del archivo */
export const POR_DOC = 2 ** 20
export const PAPEL = 2 ** 19 // desde aquí, los trozos son hojas escaneadas
export const numero = (doc, n) => BigInt(doc) * BigInt(POR_DOC) + BigInt(n)
export function abrir(archivo) {
  const db = new DatabaseSync(archivo); db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=4000; PRAGMA cache_size=-4000; PRAGMA secure_delete=ON')
  if (db.prepare('PRAGMA user_version').get().user_version !== VERSION) db.exec(`BEGIN IMMEDIATE; DROP TABLE IF EXISTS docs; DROP TABLE IF EXISTS t;
    CREATE TABLE docs(id INTEGER PRIMARY KEY AUTOINCREMENT, ruta TEXT UNIQUE, tipo TEXT, fecha REAL, peso INTEGER, estado TEXT, intentos INTEGER DEFAULT 0, hojas TEXT);
    CREATE VIRTUAL TABLE t USING fts5(texto, sitio UNINDEXED, tokenize="unicode61 remove_diacritics 2", prefix='2 3');
    PRAGMA user_version=${VERSION}; COMMIT`)
  return db
}
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** «fianza piso» pide las dos, en cualquier orden. Entre comillas, seguidas. La última palabra puede estar a medias */
export function palabras(q) {
  const l = []; for (const m of String(q).slice(0, 200).matchAll(/["«“]([^"»”]+)["»”]|([^\s"«»“”]+)/g)) { const w = (m[1] || m[2]).trim(); if (/[\p{L}\p{N}]/u.test(w)) l.push({ w, frase: !!m[1] }) }
  return l.slice(0, 8)
}
const pide = p => `"${p.w.replace(/"/g, ' ')}"${p.frase ? '' : '*'}`
export function buscar(db, q, { tipo, max = 100, vale = () => true } = {}) {
  const l = palabras(q); if (!l.length) return { total: 0, tipos: {}, docs: [] }
  const M = l.map(pide), porDoc = db.prepare(`SELECT rowid / ${POR_DOC} doc, sum(rowid % ${POR_DOC} > 0) n, min(CASE WHEN rowid % ${POR_DOC} > 0 THEN rowid END) id FROM t WHERE t MATCH ? GROUP BY 1`), mapa = m => new Map(porDoc.all(m).map(x => [x.doc, x]))
  // un documento vale si tiene todas las palabras, aunque estén en sitios distintos
  const una = M.map(mapa), corto = una.reduce((a, b) => b.size < a.size ? b : a), ids = new Set([...corto.keys()].filter(d => una.every(m => m.has(d))))
  const juntas = M.length > 1 ? mapa(M.join(' AND ')) : una[0], tipos = {}, hay = db.prepare('SELECT id, ruta, tipo, fecha FROM docs ORDER BY fecha DESC').all().filter(d => ids.has(d.id) && vale(d.ruta)); for (const d of hay) tipos[d.tipo] = (tipos[d.tipo] || 0) + 1
  const ver = db.prepare('SELECT texto, sitio FROM t WHERE rowid=?')
  return { total: hay.length, tipos, docs: hay.filter(d => !tipo || d.tipo === tipo).slice(0, max).map(d => {
    // se enseña el primer trozo con todas las palabras; si no lo hay, el primero con la más rara
    const a = juntas.get(d.id), b = a?.id ? a : una.map(m => m.get(d.id)).filter(x => x.id).sort((x, y) => x.n - y.n)[0], o = { ruta: d.ruta, nombre: path.basename(d.ruta), tipo: d.tipo, fecha: d.fecha, veces: b?.n || 0, trozo: [] }; if (!b) return o
    const v = ver.get(BigInt(b.id)), m = marcas(v.texto, l), s = JSON.parse(v.sitio || '{}'); o.trozo = recorta(v.texto, m); if (m.length) o.palabra = v.texto.slice(...m[0]).replaceAll('\n', ' ')
    if (s.celdas) { let i = 0; for (let k = 0; k < (m[0]?.[0] ?? 0); k++) if (v.texto[k] === CORTE) i++; o.hoja = s.hoja; o.celda = s.celdas[i] } else Object.assign(o, { ...s, cajas: undefined })
    return o
  }) }
}
/** De un papel escaneado, dónde está cada palabra en su hoja: [{ page, caja: [x0, y0, x1, y1] }], de 0 a 1 */
export function sitios(db, ruta, q) {
  const d = db.prepare('SELECT id FROM docs WHERE ruta=?').get(ruta), l = palabras(q), o = []; if (!d || !l.length) return o
  for (const v of db.prepare('SELECT texto, sitio FROM t WHERE t MATCH ? AND rowid BETWEEN CAST(? AS INTEGER) AND CAST(? AS INTEGER) ORDER BY rowid').all(l.map(pide).join(' OR '), numero(d.id, PAPEL), numero(d.id, POR_DOC - 1))) {
    const s = JSON.parse(v.sitio), n = t => (t.match(/[ \n]/g) || []).length
    for (const [a, b] of marcas(v.texto, l)) { const i = n(v.texto.slice(0, a)), c = s.cajas.slice(i, i + n(v.texto.slice(a, b)) + 1); if (c.length) o.push({ page: s.pagina - 1, caja: [Math.min(...c.map(x => x[0])), Math.min(...c.map(x => x[1])), Math.max(...c.map(x => x[2])), Math.max(...c.map(x => x[3]))].map(x => x / 9999) }) }
  }
  return o
}
/** Dónde están las palabras dentro del texto, sin mirar tildes ni mayúsculas: [[desde, hasta], …] */
function marcas(texto, l) {
  const t = Array.from({ length: texto.length }, (_, i) => plano(texto[i])[0] || texto[i]).join(''), m = [], letra = c => !!c && /[\p{L}\p{N}]/u.test(c)
  for (const p of l) { const w = plano(p.w).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join('[^\\p{L}\\p{N}]+'); for (const x of t.matchAll(new RegExp(w, 'gu'))) { let b = x.index + x[0].length; if (letra(t[x.index - 1]) || (p.frase && letra(t[b]))) continue; while (!p.frase && letra(t[b])) b++; m.push([x.index, b]); if (m.length > 400) break } }
  m.sort((a, b) => a[0] - b[0]); return m.filter((x, i) => !i || x[0] >= m[i - 1][1])
}
/** Un trozo corto alrededor de lo encontrado, en partes: ['texto', ['marcado'], 'texto'] */
function recorta(texto, m) {
  let a = Math.max(0, (m[0]?.[0] || 0) - 60), b = Math.min(texto.length, a + 220); if (a) a = texto.indexOf(' ', a) + 1 || a; if (b < texto.length) b = Math.max(texto.lastIndexOf(' ', b), m[0]?.[1] || 0, a + 1)
  const o = [], bien = s => s.replaceAll(CORTE, ' · ').replaceAll('\n', ' '); let i = a; for (const [x, y] of m) if (x >= a && y <= b) { if (x > i) o.push(bien(texto.slice(i, x))); o.push([bien(texto.slice(x, y))]); i = y } if (i < b) o.push(bien(texto.slice(i, b)))
  if (a) o.unshift('…'); if (b < texto.length) o.push('…'); return o
}
