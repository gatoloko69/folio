/* Lee los documentos nuevos o cambiados, de uno en uno, y se cierra al terminar: así devuelve toda la memoria */
import { parentPort, workerData } from 'node:worker_threads'
import fs from 'node:fs'
import path from 'node:path'
import { abrir, numero, POR_DOC } from './indice.mjs'
import { leer, esDocumento, tipoDe } from './textos.mjs'
const { archivo, carpetas, windows } = workerData, NO = new Set(['node_modules', 'appdata', '$recycle.bin', 'system volume information'])
const MAX_HOJAS = 100 // de un documento escaneado larguísimo, solo las primeras
let para = false; parentPort.on('message', m => { if (m === 'para') para = true })
const espera = ms => new Promise(ok => setTimeout(ok, ms)), dentro = (f, d) => f === d || f.startsWith(d.endsWith(path.sep) ? d : d + path.sep)
const db = abrir(archivo), S = q => db.prepare(q)
const docDe = S('SELECT id, fecha, peso, estado, intentos FROM docs WHERE ruta=?'), nuevo = S('INSERT INTO docs(ruta,tipo,fecha,peso,estado,intentos) VALUES(?,?,?,?,?,1)'), cambia = S('UPDATE docs SET fecha=?, peso=?, estado=?, intentos=? WHERE id=?'), estado = S('UPDATE docs SET estado=?, intentos=0, hojas=? WHERE id=?')
const pon = S('INSERT INTO t(rowid,texto,sitio) VALUES(?,?,?)'), quita = S('DELETE FROM t WHERE rowid BETWEEN ? AND ?'), quitaDoc = S('DELETE FROM docs WHERE id=?')
const junto = fn => { db.exec('BEGIN IMMEDIATE'); try { fn(); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e } }
const vacia = id => quita.run(numero(id, 0), numero(id, POR_DOC - 1))

const cola = [], vistos = new Set(), sinMirar = []
async function anda(d, hondo = 0) {
  let l; try { l = await fs.promises.readdir(d, { withFileTypes: true }) } catch (e) { if (e.code !== 'ENOENT' || hondo === 0) sinMirar.push(d); return } // lo que no se puede mirar ahora no se olvida: puede ser un disco sin enchufar
  for (const x of l) {
    if (para) return; const f = path.join(d, x.name)
    if (x.isDirectory()) { if (hondo < 14 && !x.name.startsWith('.') && !NO.has(x.name.toLowerCase())) await anda(f, hondo + 1) } else if (x.isFile() && esDocumento(x.name) && !vistos.has(f)) {
      vistos.add(f); let e; try { e = await fs.promises.stat(f) } catch { continue }
      // OneDrive: el archivo está solo en la nube y leerlo lo descargaría
      const nube = windows && e.blocks === 0 && e.size > 4096, y = docDe.get(f)
      if (!y || y.fecha !== e.mtimeMs || y.peso !== e.size || y.estado === 'ocupado' || y.estado === 'leyendo' || (y.estado === 'nube' && !nube)) cola.push({ f, fecha: e.mtimeMs, peso: e.size, nube })
    }
  }
}
try {
  for (const c of carpetas) await anda(c)
  const fuera = para ? [] : S('SELECT id, ruta FROM docs').all().filter(d => !vistos.has(d.ruta) && !sinMirar.some(c => dentro(d.ruta, c) && carpetas.some(k => dentro(d.ruta, k))))
  if (fuera.length) { junto(() => { for (const d of fuera) { vacia(d.id); quitaDoc.run(d.id) } }); db.exec("INSERT INTO t(t) VALUES('optimize')") } // «optimize» quita también las palabras sueltas de lo borrado
  cola.sort((a, b) => b.fecha - a.fecha) // lo reciente primero: es lo que más se busca
  let n = 0, dicho = 0; parentPort.postMessage({ hechos: 0, total: cola.length })
  for (const x of cola) {
    if (para) break; const t0 = performance.now(), y = docDe.get(x.f), mismo = y && y.fecha === x.fecha && y.peso === x.peso, intentos = mismo && y.estado === 'leyendo' ? y.intentos + 1 : 1
    // se apunta antes de leer: si un archivo roto tumba al obrero dos veces, no se vuelve a intentar
    let id = y?.id; junto(() => { if (id) cambia.run(x.fecha, x.peso, 'leyendo', intentos, id); else id = Number(nuevo.run(x.f, tipoDe(x.f), x.fecha, x.peso, 'leyendo').lastInsertRowid) })
    const r = x.nube ? { estado: 'nube', trozos: [] } : intentos > 2 ? { estado: 'fallo', trozos: [] } : await leer(x.f, x.peso)
    junto(() => { vacia(id); pon.run(numero(id, 0), path.basename(x.f), ''); r.trozos.forEach(([t, s], i) => pon.run(numero(id, i + 1), t, s ? JSON.stringify(s) : '')); estado.run(r.estado, r.hojas?.length ? JSON.stringify(r.hojas.slice(0, MAX_HOJAS).map(h => [h, 0])) : null, id) })
    n++; if (performance.now() - dicho > 400) { dicho = performance.now(); parentPort.postMessage({ hechos: n, total: cola.length }) }
    await espera(Math.min(250, (performance.now() - t0) * 0.35)) // deja respirar al portátil
  }
  parentPort.postMessage({ fin: true, parado: para, hechos: n, total: cola.length, faltan: sinMirar.filter(c => carpetas.includes(c)) })
} finally { try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)') } catch {} db.close(); parentPort.close() }
