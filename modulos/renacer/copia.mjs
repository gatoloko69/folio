/* La copia: elegir, copiar, comprobar. No sabe nada de Folio ni de ventanas, así se puede probar sola */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
const fp = fs.promises, TROZO = 1 << 20, GB4 = 2 ** 32 - 1
export const BASURA = /^(desktop\.ini|thumbs\.db|\.ds_store|~\$.*)$/i, FICHA = 'renacer.json', TEMPORAL = 'renacer.tmp'
const parado = () => Object.assign(new Error('Parado'), { parado: true })
const dentro = (p, dir, P = path) => { const r = P.relative(dir, p); return !r || (!r.startsWith('..' + P.sep) && r !== '..' && !P.isAbsolute(r)) }
export { dentro }

/* ---------- qué se copia ---------- */
/** marcas: { ruta: true | false }. Cada cosa hereda lo que diga su carpeta marcada más cercana */
export function hereda(marcas, p, P = path) { for (let d = p; ; d = P.dirname(d)) { if (d in marcas) return marcas[d]; if (P.dirname(d) === d) return false } }
/** Recorre lo marcado. Lo que no se puede leer también sale, con su error: nada se omite en silencio */
export async function * recorrer(marcas, { leer = leerCarpeta, signal, fuera = [] } = {}) {
  const claves = Object.keys(marcas).filter(k => path.isAbsolute(k)), conSi = claves.filter(k => marcas[k])
  const cimas = claves.filter(k => !claves.some(o => o !== k && dentro(k, o)))
  async function * baja(dir, si) {
    if (signal?.aborted) throw parado()
    if (fuera.some(x => dentro(dir, x))) return
    let c; try { c = await leer(dir) } catch (e) { yield { ruta: dir, error: e }; return }
    for (const a of c.archivos) if (marcas[a.ruta] ?? si) yield a
    for (const d of c.carpetas) { const m = marcas[d] ?? si; if (m || conSi.some(k => dentro(k, d))) yield * baja(d, m) }
  }
  for (const k of cimas) {
    if (!marcas[k] && !conSi.some(x => dentro(x, k))) continue
    let s; try { s = await fp.stat(k) } catch (e) { yield { ruta: k, error: e }; continue }
    if (s.isDirectory()) yield * baja(k, marcas[k]); else if (marcas[k]) yield ficha(k, s)
  }
}
// un archivo de OneDrive que solo está en internet no ocupa sitio en el disco. Los muy pequeños tampoco, y sí están
const ficha = (ruta, s) => ({ ruta, bytes: s.size, fecha: Math.round(s.mtimeMs), nube: process.platform === 'win32' && s.size > 4096 && s.blocks === 0 })
export async function leerCarpeta(dir) {
  const archivos = [], carpetas = []
  for (const e of await fp.readdir(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name)
    if (e.isSymbolicLink() || BASURA.test(e.name)) continue // los accesos internos de Windows llevarían a copiar dos veces lo mismo
    if (e.isDirectory()) carpetas.push(ruta)
    else if (e.isFile()) { try { archivos.push(ficha(ruta, await fp.stat(ruta))) } catch (error) { archivos.push({ ruta, error }) } }
  }
  return { archivos, carpetas }
}
/** Dónde va cada archivo dentro de la copia. raices: [{ ruta, nombre }] */
export function sitio(p, raices, P = path) {
  const r = raices.filter(r => dentro(p, r.ruta, P)).sort((a, b) => b.ruta.length - a.ruta.length)[0]
  const partes = r ? [r.nombre, P.relative(r.ruta, p)] : [/^[a-z]:/i.test(p) ? 'Disco ' + p[0].toUpperCase() : 'Otras', P.relative(P.parse(p).root, p)]
  return ['Archivos', ...partes].join('/').split(P.sep).join('/')
}

/* ---------- copiar ---------- */
export const leerFicha = dir => { try { const f = JSON.parse(fs.readFileSync(path.join(dir, FICHA), 'utf8')); return f && typeof f.archivos === 'object' && f.fecha ? f : null } catch { return null } }
const guardarFicha = async (dir, f) => { const t = path.join(dir, FICHA + '.nuevo'); await fp.writeFile(t, JSON.stringify(f)); await fp.rename(t, path.join(dir, FICHA)) }
export async function huella(f, signal, paso) {
  const h = createHash('sha256'), b = Buffer.allocUnsafe(TROZO), a = await fp.open(f)
  try { for (;;) { if (signal?.aborted) throw parado(); const { bytesRead: n } = await a.read(b, 0, TROZO); if (!n) return h.digest('hex'); h.update(b.subarray(0, n)); paso?.(n) } } finally { await a.close() }
}
const lado = (quien, p) => p.catch(e => { e.lado ||= quien; throw e })
async function pasar(src, tmp, signal, paso) {
  const h = createHash('sha256'), b = Buffer.allocUnsafe(TROZO), a = await lado('origen', fp.open(src))
  try {
    const z = await lado('destino', fp.open(tmp, 'w'))
    try {
      for (;;) {
        if (signal?.aborted) throw parado()
        const { bytesRead: n } = await lado('origen', a.read(b, 0, TROZO)); if (!n) break
        h.update(b.subarray(0, n)); for (let o = 0; o < n;) o += (await lado('destino', z.write(b, o, n - o))).bytesWritten
        paso(n)
      }
      await lado('destino', z.sync())
    } finally { await z.close().catch(() => {}) }
  } finally { await a.close() }
  return h.digest('hex')
}
export const motivo = e => e.texto || ({ EBUSY: 'Está abierto en otro programa', EPERM: 'Windows no deja leerlo', EACCES: 'Windows no deja leerlo', ENOENT: 'Ya no está', ENAMETOOLONG: 'El nombre es demasiado largo', EINVAL: 'El USB no admite ese nombre', EIO: 'No se puede leer bien' }[e.code]) || 'No se ha podido copiar'
export const libre = async dir => { const s = await fp.statfs(dir); return s.bavail * s.bsize }
const existe = p => fp.access(p).then(() => true, () => false)

/**
 * Copia lo marcado en «dir». Si ya hay una copia ahí, la pone al día: lo igual no se toca, lo cambiado
 * pasa a «Cambiados» antes de sustituirlo, y lo que borraste del portátil sigue en la copia.
 */
export async function copiar({ base, dir, marcas, raices, extra = [], libre: medirLibre = libre }, { avisar = () => {}, signal } = {}) {
  const lista = [], fallos = [], ahora = new Date().toISOString(), vieja = leerFicha(dir)
  avisar({ fase: 'mirando', hechos: 0 })
  for await (const a of recorrer(marcas, { signal, fuera: [path.join(base, 'Renacer')] })) {
    if (a.error) fallos.push({ ruta: a.ruta, motivo: motivo(a.error) }); else lista.push({ ...a, rel: sitio(a.ruta, raices) })
    if (lista.length % 500 === 0) avisar({ fase: 'mirando', hechos: lista.length })
  }
  for (const x of extra) { const s = await fp.stat(x.ruta); lista.push({ ruta: x.ruta, rel: x.rel, bytes: s.size, fecha: Math.round(s.mtimeMs) }) }
  if (!lista.length && !fallos.length) throw Object.assign(new Error('No hay nada que copiar: las carpetas elegidas están vacías.'), { user: true })
  const f = vieja || { version: 1, fecha: ahora, archivos: {} }, tengo = { ...f.archivos }
  const igual = [], falta = []
  for (const a of lista) { const v = tengo[a.rel], s = v && v[0] === a.bytes && v[1] === a.fecha && await fp.stat(path.join(dir, a.rel)).catch(() => null); (s && s.size === a.bytes ? igual : falta).push(a) }
  const total = falta.reduce((t, a) => t + a.bytes, 0), hay = await medirLibre(base), hace = total + falta.length * 4096 + 2e7
  if (hace > hay) throw Object.assign(new Error('No cabe'), { user: true, code: 'nocabe', falta: hace - hay })
  Object.assign(f, { estado: 'incompleta', actualizada: ahora, raices, fallos: [], comprobada: null }); await fp.mkdir(dir, { recursive: true }); await guardarFicha(dir, f)
  const tmp = path.join(dir, TEMPORAL), hechasCarpetas = new Set(), sello = ahora.slice(0, 19).replace('T', ' ').replace(/:/g, '.'); let hechos = 0, bytes = 0, guardada = Date.now(), aviso = 0, seguidos = 0, fin = null
  // cada archivo se escribe y se vuelve a leer: por eso el trabajo es el doble
  const di = (a, si) => { if (si || Date.now() - aviso > 200) { aviso = Date.now(); avisar({ fase: 'copiando', hechos, total: falta.length, bytes, de: total * 2, archivo: a?.rel }) } }
  for (const a of falta) {
    const antes = bytes, dst = path.join(dir, a.rel); di(a)
    try {
      if (signal?.aborted) throw parado()
      let h, s; for (let n = 0; ; n++) {
        bytes = antes; h = await pasar(a.ruta, tmp, signal, x => { bytes += x; di(a) })
        s = await lado('origen', fp.stat(a.ruta)); if (s.size === a.bytes && Math.round(s.mtimeMs) === a.fecha) break // no ha cambiado mientras se copiaba
        if (n) throw Object.assign(new Error('cambia'), { texto: 'Estaba cambiando mientras se copiaba', lado: 'origen' }); a.bytes = s.size; a.fecha = Math.round(s.mtimeMs)
      }
      if (await lado('destino', huella(tmp, signal, x => { bytes += x; di(a) })) !== h) throw Object.assign(new Error('distinto'), { texto: 'La copia no ha salido igual que el original', lado: 'destino', malo: true })
      await lado('destino', fp.utimes(tmp, new Date(), new Date(a.fecha))).catch(() => {}) // la fecha es un detalle: si el USB no la admite, no pasa nada
      const d = path.dirname(dst); if (!hechasCarpetas.has(d)) { await lado('destino', fp.mkdir(d, { recursive: true })); hechasCarpetas.add(d) }
      if (await existe(dst)) {
        if (await huella(dst, signal).catch(() => null) !== h) { const v = path.join(dir, 'Cambiados', sello, a.rel); await lado('destino', fp.mkdir(path.dirname(v), { recursive: true })); await lado('destino', fp.rename(dst, v)) }
      }
      await lado('destino', fp.rename(tmp, dst)); f.archivos[a.rel] = [a.bytes, a.fecha, h]; hechos++; seguidos = 0; bytes = antes + a.bytes * 2
    } catch (e) {
      bytes = antes + a.bytes * 2
      if (e.parado) { fin = 'parada'; break }
      if (e.lado === 'destino') {
        if (!await existe(dir)) { fin = 'desconectado'; break }
        if (a.bytes > GB4 && ['EFBIG', 'ENOSPC', 'EINVAL', 'EIO', 'UNKNOWN'].includes(e.code)) e.texto = 'Pesa más de 4 GB y el formato del USB no lo admite'
        else if (['ENOSPC', 'EDQUOT'].includes(e.code)) { fin = 'lleno'; break }
        else if (['EROFS', 'EACCES', 'EPERM'].includes(e.code)) e.texto = 'El USB no deja escribir'
        if (++seguidos >= 5) { fallos.push({ ruta: a.ruta, motivo: motivo(e) }); fin = 'usb'; break }
      }
      fallos.push({ ruta: a.ruta, motivo: motivo(e) })
    }
    if (Date.now() - guardada > 10000) { guardada = Date.now(); await guardarFicha(dir, f).catch(() => {}) }
  }
  di(null, true)
  f.estado = fin ? 'incompleta' : fallos.length ? 'confallos' : 'completa'; f.fallos = fallos.slice(0, 2000)
  await fp.rm(tmp, { force: true }).catch(() => {}); await guardarFicha(dir, f).catch(() => { fin ||= 'desconectado' })
  return { ...resumen(dir, f), estado: fin ? 'incompleta' : f.estado, fin, copiados: hechos, iguales: igual.length, pendientes: fin ? falta.length - hechos : 0 }
}
export function resumen(dir, f = leerFicha(dir)) {
  if (!f) return null; const l = Object.values(f.archivos)
  return { dir, fecha: f.actualizada || f.fecha, creada: f.fecha, estado: f.estado, comprobada: f.comprobada || null, archivos: l.length, bytes: l.reduce((t, x) => t + x[0], 0), fallos: f.fallos || [], ajustes: Object.keys(f.archivos).some(r => r.startsWith('Folio/')) }
}
/** Vuelve a leer la copia entera y la compara con lo que se guardó */
export async function comprobar(dir, { avisar = () => {}, signal } = {}) {
  const f = leerFicha(dir); if (!f) throw Object.assign(new Error('Ahí no hay ninguna copia de Renacer.'), { user: true })
  const l = Object.entries(f.archivos), de = l.reduce((t, x) => t + x[1][0], 0), mal = []; let bytes = 0, hechos = 0, aviso = 0
  for (const [rel, [n, , h]] of l) {
    const antes = bytes, di = () => { if (Date.now() - aviso > 200) { aviso = Date.now(); avisar({ fase: 'comprobando', hechos, total: l.length, bytes, de, archivo: rel }) } }; di()
    try { if (await huella(path.join(dir, rel), signal, x => { bytes += x; di() }) !== h) mal.push({ ruta: rel, motivo: 'No es igual que el original' }) } catch (e) {
      if (e.parado) return { parado: true, mal, hechos, total: l.length }
      if (!await existe(dir)) throw Object.assign(new Error('El USB se ha desconectado antes de terminar de comprobar.'), { user: true })
      mal.push({ ruta: rel, motivo: e.code === 'ENOENT' ? 'Falta en el USB' : 'No se puede leer' })
    }
    bytes = antes + n; hechos++
  }
  f.comprobada = mal.length ? null : new Date().toISOString(); if (mal.length && f.estado === 'completa') f.estado = 'confallos'
  // lo dañado se quita de la ficha: así, al actualizar la copia, se vuelve a copiar
  for (const x of mal) delete f.archivos[x.ruta]; if (mal.length) f.fallos = [...(f.fallos || []), ...mal]
  let anotado = true; await guardarFicha(dir, f).catch(() => { anotado = false }); return { mal, hechos, total: l.length, anotado }
}
export const copias = base => { let l = []; try { l = fs.readdirSync(path.join(base, 'Renacer')) } catch {} return l.map(n => resumen(path.join(base, 'Renacer', n))).filter(Boolean).sort((a, b) => b.fecha.localeCompare(a.fecha)) }
