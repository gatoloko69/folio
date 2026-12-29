/* Mide las carpetas del disco en un hilo aparte, para que la ventana no se pare. Solo lee nombres y tamaños: nunca abre ni cambia un archivo.
   Cada carpeta es { n: nombre, b: bytes, f: archivos, h: [lo de dentro que pesa] } y cada archivo grande { n, b } */
import fs from 'node:fs'
import path from 'node:path'
import { parentPort, workerData, isMainThread } from 'node:worker_threads'
const MB = 1048576, GB = 1073741824

/** Windows da a veces un número de bloques imposible en archivos diminutos: nunca puede pasar del tamaño redondeado */
export const ocupa = s => s.blocks ? Math.min(s.blocks, Math.ceil(s.size / 4096) * 8) * 512 : s.size
export function medir(raiz, { avisar, saltar = [], cada = 250, minimo = 5 * MB, grande = 50 * MB } = {}) {
  const vistos = new Set(), cierre = new Set(saltar.map(s => path.join(raiz, s))), res = { archivos: 0, bytes: 0, cerradas: 0, nube: 0 }; let t = Date.now()
  /** lo que ocupa de verdad. Lo que solo está en OneDrive no ocupa, y un archivo con varios nombres se cuenta una vez */
  const pesa = (r, s) => {
    if (s.nlink > 1) { let k; try { const x = fs.lstatSync(r, { bigint: true }); k = x.dev + ':' + x.ino } catch {} if (k) { if (vistos.has(k)) return 0; vistos.add(k) } }
    if (s.blocks === 0 && s.size > 4096) { res.nube += s.size; return 0 }
    return ocupa(s)
  }
  const baja = (dir, n) => {
    const c = { n, b: 0, f: 0, h: [] }; let l
    try { l = fs.readdirSync(dir, { withFileTypes: true }) } catch { res.cerradas++; return c }
    if (Date.now() - t > cada) { t = Date.now(); avisar?.({ archivos: res.archivos, bytes: res.bytes, carpeta: dir }) }
    for (const e of l) {
      const r = path.join(dir, e.name); if (cierre.has(r)) continue
      let s = null, carpeta = e.isDirectory()
      if (!carpeta) { try { s = fs.lstatSync(r) } catch { continue } if (s.isSymbolicLink()) continue; carpeta = s.isDirectory() } // los atajos internos de Windows no se siguen: contarían doble
      if (carpeta) { const h = baja(r, e.name); c.b += h.b; c.f += h.f; if (h.b >= minimo) c.h.push(h); continue }
      if (!s.isFile()) continue
      const b = pesa(r, s); c.b += b; c.f++; res.archivos++; res.bytes += b; if (b >= grande) c.h.push({ n: e.name, b })
    }
    c.h.sort((a, b) => b.b - a.b); return c
  }
  const arbol = baja(raiz, raiz); return { ...res, arbol }
}
/** Unos pocos sitios sueltos: { papelera: ruta } da { papelera: bytes }. Lo que no existe ocupa 0 */
export const medirSitios = l => Object.fromEntries(Object.entries(l).map(([k, r]) => [k, fs.existsSync(r) ? medir(r).arbol.b : 0]))
/** Instaladores de la carpeta de descargas con más de un mes. No mira dentro de otras carpetas */
export function instaladores(dir, ahora = Date.now()) {
  let l; try { l = fs.readdirSync(dir, { withFileTypes: true }) } catch { return { n: 0, bytes: 0, nombres: [] } }
  const v = l.filter(e => e.isFile() && /\.(exe|msi|msix|iso)$/i.test(e.name)).flatMap(e => { try { const s = fs.lstatSync(path.join(dir, e.name)); return ahora - s.mtimeMs > 30 * 864e5 && s.blocks !== 0 ? [{ n: e.name, b: s.size }] : [] } catch { return [] } }).sort((a, b) => b.b - a.b)
  return { n: v.length, bytes: v.reduce((a, x) => a + x.b, 0), nombres: v.slice(0, 3).map(x => x.n) }
}
if (!isMainThread && workerData?.sitios) parentPort.postMessage({ ...medirSitios(workerData.sitios), instaladores: instaladores(workerData.descargas) })
if (!isMainThread && workerData?.pulso) parentPort.postMessage({ fin: medir(workerData.raiz, { saltar: workerData.saltar, avisar: a => parentPort.postMessage({ avance: a }) }) })

/* ---------- entender el resultado ---------- */
const partes = r => r.split(/[\\/]+/).filter(Boolean)
const une = (a, n) => a + (/[\\/]$/.test(a) ? '' : a.includes('\\') ? '\\' : '/') + n
export function buscar(arbol, ruta) { if (ruta === arbol.n) return arbol; const p = partes(ruta).slice(partes(arbol.n).length); let c = arbol; for (const n of p) { c = c?.h?.find(x => x.n === n); if (!c) return null } return c }
const DE_PASO = /^(users|usuarios|home|appdata|local|locallow|roaming|program files( \(x86\))?|programdata|archivos de programa.*|steamapps|common|packages)$/i
/** Las carpetas que de verdad llenan el disco, sin repetir una dentro de otra. En las de paso (Usuarios, AppData…) se mira dentro */
export function culpables(arbol, { casa = '', cuantas = 6, minimo = GB } = {}) {
  const r = []; const mira = (c, ruta, cima) => {
    if (c.b < minimo) return
    const gordo = c.h?.find(h => h.h && h.b >= c.b * 0.8), paso = cima || DE_PASO.test(c.n) || ruta === casa
    if (paso) return c.h.forEach(h => mira(h, une(ruta, h.n)))
    if (gordo && !/^windows$/i.test(c.n) && !explicar(ruta)) return mira(gordo, une(ruta, gordo.n))
    r.push({ ruta, nombre: c.n, bytes: c.b, archivo: !c.h })
  }
  mira(arbol, arbol.n, true); return r.sort((a, b) => b.bytes - a.bytes).slice(0, cuantas)
}
export function archivosGrandes(arbol, { cuantos = 30, minimo = 200 * MB } = {}) { const r = [], v = (c, ruta) => c.h?.forEach(h => { const x = une(ruta, h.n); if (h.h) v(h, x); else if (h.b >= minimo) r.push({ ruta: x, nombre: h.n, bytes: h.b }) }); v(arbol, arbol.n); return r.sort((a, b) => b.bytes - a.bytes).slice(0, cuantos) }
/** Medida resumida, para comparar con la próxima vez */
export function resumir(arbol, minimo = 200 * MB) { const t = {}, v = (c, ruta) => { t[ruta] = c.b; c.h?.forEach(h => { if (h.h && h.b >= minimo) v(h, une(ruta, h.n)) }) }; v(arbol, arbol.n); return t }
/** Qué ha crecido. Si el aumento está casi todo dentro de una subcarpeta, se señala esa */
export function crecido(antes, ahora, { minimo = GB, cuantas = 4, base = 200 * MB } = {}) {
  const sube = r => ahora[r] - (antes[r] ?? base), hijos = r => Object.keys(ahora).filter(x => x !== r && x.startsWith(une(r, '')) && partes(x).length === partes(r).length + 1), r = []
  const mira = (x, cima) => { const h = hijos(x), gordo = h.filter(y => sube(y) >= minimo), dentro = gordo.reduce((s, y) => s + sube(y), 0); if (gordo.length && (cima || dentro >= sube(x) * 0.7)) return gordo.forEach(y => mira(y)); if (!cima && sube(x) >= minimo) r.push({ ruta: x, nombre: partes(x).at(-1), bytes: sube(x) }) }
  const cima = Object.keys(ahora).sort((a, b) => a.length - b.length)[0]; if (cima && antes[cima] !== undefined) mira(cima, true)
  return r.sort((a, b) => b.bytes - a.bytes).slice(0, cuantas)
}
/** Qué es cada carpeta conocida y qué se puede hacer. abre: una pantalla de Windows de PANTALLAS, en sistema.mjs */
const SABIDAS = [
  [/[\\/]\$recycle\.bin$/i, 'La papelera', 'Lo que has borrado sigue ocupando hasta que la vacíes.', 'papelera'],
  [/[\\/]windows\.old$/i, 'Tu Windows anterior', 'Windows lo guarda por si quieres volver atrás. Se quita desde Windows, no a mano.', 'almacenamiento'],
  [/[\\/]windows$/i, 'Windows', 'Es el propio sistema. No borres nada a mano aquí dentro.', 'almacenamiento'],
  [/hiberfil\.sys$/i, 'La hibernación de Windows', 'Guarda la memoria al apagar para encender más rápido. No se borra a mano.'],
  [/(pagefile|swapfile)\.sys$/i, 'La memoria de reserva', 'Windows la usa cuando falta memoria. Con 8 GB hace falta: déjala.'],
  [/[\\/]temp$/i, 'Archivos temporales', 'Los dejan los programas y casi nunca hacen falta. Windows sabe limpiarlos.', 'almacenamiento'],
  [/[\\/](downloads|descargas)$/i, 'Descargas', 'Suele tener instaladores y archivos que ya no necesitas.'],
  [/[\\/]winget|[\\/]installer$/i, 'Instaladores guardados', 'Hacen falta para reparar o quitar programas. No la borres a mano.'],
  [/[\\/](steam|steamlibrary|epic games|curseforge|riot games|xboxgames|\.minecraft|zomboid)$/i, null, 'Son juegos. Los que ya no uses se quitan desde su programa.', 'programas'],
  [/[\\/](npm-cache|\.gradle|\.m2|\.nuget|\.cache|pip|\.jdks)$/i, null, 'Son piezas que guardan los programas de desarrollo. Las vuelven a descargar si faltan.'],
  [/[\\/](google[\\/]chrome|microsoft[\\/]edge|mozilla|bravesoftware)([\\/]|$)/i, null, 'Son datos del navegador. Borra la memoria temporal desde el propio navegador.'],
  [/[\\/]onedrive[^\\/]*$/i, null, 'Con el botón derecho, «Liberar espacio» los deja solo en internet.'],
  [/[\\/]program files( \(x86\))?[\\/][^\\/]+$/i, null, 'Es un programa instalado. Si no lo usas, quítalo desde Windows.', 'programas']
]
export function explicar(ruta) { const s = SABIDAS.find(x => x[0].test(ruta)); return s ? { nombre: s[1], texto: s[2], abre: s[3] } : null }
