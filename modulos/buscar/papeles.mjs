/* Los papeles escaneados: pinta cada hoja, el lector de Folio la lee y aquí se guarda. De una en una, con descansos, y se puede parar en cualquier momento */
import { parentPort, workerData } from 'node:worker_threads'
import fs from 'node:fs'
import path from 'node:path'
import * as mu from 'mupdf'
import { abrir, numero, PAPEL } from './indice.mjs'
const db = abrir(workerData.archivo), S = q => db.prepare(q), dentro = (f, d) => f.startsWith(d.endsWith(path.sep) ? d : d + path.sep)
let para = false, despierta = null, llega = null
parentPort.on('message', m => { if (m === 'para') { para = true; despierta?.(); llega?.(null) } else llega?.(m) })
const espera = ms => para ? 0 : new Promise(ok => { const t = setTimeout(ok, ms); despierta = () => { clearTimeout(t); ok() } })
let descanso = 0
const lee = foto => new Promise(ok => { llega = m => { llega = null; if (m) descanso += m.descanso; ok(m?.leido) }; if (para) llega(null); else parentPort.postMessage({ foto }) })

/** La hoja en gris, a unos 200 puntos por pulgada, girada «giro» grados */
function pinta(p, giro) {
  const b = p.getBounds(), lado = Math.max(b[2] - b[0], b[3] - b[1]), e = Math.min(200 / 72, 2600 / lado)
  return p.toPixmap(mu.Matrix.concat(mu.Matrix.scale(e, e), mu.Matrix.rotate(giro)), mu.ColorSpace.DeviceGray, false)
}
/** ¿Está en blanco? ¿Van los renglones de lado? Se mira en una de cada tres rayas: es mucho más rápido que intentar leerla */
function mira(x) {
  const w = x.getWidth(), h = x.getHeight(), s = x.getStride(), d = x.getPixels(), F = new Float64Array(h), C = new Float64Array(w); let oscuro = 0
  for (let j = 0; j < h; j += 3) for (let i = 0; i < w; i++) { const v = 255 - d[j * s + i]; F[j] += v; if (v > 110) oscuro++ }
  for (let i = 0; i < w; i += 3) for (let j = 0; j < h; j++) C[i] += 255 - d[j * s + i]
  const salto = (a, n) => { let t = 0, k = 0; for (let i = 3; i < a.length; i += 3) { t += ((a[i] - a[i - 3]) / n) ** 2; k++ } return t / (k || 1) }
  return { blanca: oscuro < w * h / 3 * 0.0004, delado: salto(C, h) > salto(F, w) * 1.4 }
}
/** De la hoja girada a la hoja como está en el PDF */
const vuelve = { 0: (x, y) => [x, y], 90: (x, y) => [y, 1 - x], 180: (x, y) => [1 - x, 1 - y], 270: (x, y) => [1 - y, x] }
async function hoja(p) {
  let x = pinta(p, 0); const m = mira(x); if (m.blanca) { x.destroy(); return null }
  let mejor = null, giros = m.delado ? [90, 270] : [0, 180]
  for (const g of giros) {
    if (g) { x.destroy(); x = pinta(p, g) } const w = x.getWidth(), h = x.getHeight(), r = await lee(x.asPNG()); if (para) break
    if (r && (!mejor || r.confianza * r.letras > mejor.r.confianza * mejor.r.letras * 1.2)) mejor = { r, g, w, h }
    if (!r || r.letras < 15 || r.confianza > 70) break // leída, o no hay nada que leer
  }
  x.destroy(); if (para) return undefined; if (!mejor || mejor.r.letras < 3 || mejor.r.confianza < 45) return null // garabatos: mejor nada
  const texto = [], cajas = [], n = v => Math.round(Math.max(0, Math.min(1, v)) * 9999)
  for (const l of mejor.r.renglones) {
    const t = l.texto.split(/\s+/).filter(Boolean); if (!t.length) continue; texto.push(t.join(' '))
    t.forEach((_, i) => { const c = t.length === l.palabras.length ? l.palabras[i] : l.caja, [a, b] = [vuelve[mejor.g](c.x0 / mejor.w, c.y0 / mejor.h), vuelve[mejor.g](c.x1 / mejor.w, c.y1 / mejor.h)]; cajas.push([n(Math.min(a[0], b[0])), n(Math.min(a[1], b[1])), n(Math.max(a[0], b[0])), n(Math.max(a[1], b[1]))]) })
  }
  return texto.length ? { texto: texto.join('\n'), cajas } : null
}
const junto = fn => { db.exec('BEGIN IMMEDIATE'); try { fn(); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e } }
const apunta = S('UPDATE docs SET hojas=? WHERE id=?'), estado = S('UPDATE docs SET estado=? WHERE id=?'), pon = S('INSERT INTO t(rowid,texto,sitio) VALUES(?,?,?)'), quita = S('DELETE FROM t WHERE rowid=?'), hay = S('SELECT count(*) n FROM t WHERE rowid BETWEEN CAST(? AS INTEGER) AND CAST(? AS INTEGER)')
let hechas = 0
try {
  for (const d of S('SELECT id, ruta, fecha, peso, estado, hojas FROM docs WHERE hojas IS NOT NULL ORDER BY fecha DESC').all()) {
    if (para) break; if (!workerData.carpetas.some(c => dentro(d.ruta, c))) continue
    let l = JSON.parse(d.hojas), doc = null
    try { const e = fs.statSync(d.ruta); if (e.mtimeMs !== d.fecha || e.size !== d.peso) continue; doc = mu.Document.openDocument(fs.readFileSync(d.ruta), 'application/pdf') } catch (e) { if (e.code) continue; l = [] } // cambiado o cogido: ya se verá en la próxima vuelta
    try {
      while (l.length && !para) {
        const [n, veces] = l[0]; let r = null; descanso = 0
        // se apunta antes: si una hoja tumba al lector varias veces, se deja
        if (veces < 4) { l[0] = [n, veces + 1]; apunta.run(JSON.stringify(l), d.id); let p; try { p = doc.loadPage(n); r = await hoja(p) } catch (e) { console.error('Buscar, hoja:', e.message) } finally { p?.destroy(); mu.emptyStore?.() } }
        if (r === undefined) { l[0] = [n, veces]; apunta.run(JSON.stringify(l), d.id); break } // parado a medias: no cuenta
        l.shift(); junto(() => { const id = numero(d.id, PAPEL + n); quita.run(id); if (r) pon.run(id, r.texto, JSON.stringify({ pagina: n + 1, papel: 1, cajas: r.cajas })); apunta.run(l.length ? JSON.stringify(l) : null, d.id) })
        parentPort.postMessage({ hechas: ++hechas }); await espera(descanso)
      }
      if (!l.length) { apunta.run(null, d.id); if (d.estado === 'escaneado') estado.run(hay.get(numero(d.id, PAPEL), numero(d.id, 2 * PAPEL - 1)).n ? 'papel' : 'sintexto', d.id) }
    } finally { doc?.destroy() }
  }
} finally { try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)') } catch {} db.close(); parentPort.close() }
