/* Cuentas sin pantalla ni reloj: qué es una foto, cuándo ha terminado de llegar y qué carpetas no pueden ir juntas */
import path from 'node:path'
/** Sin GIF, que puede moverse, ni TIFF, que Folio no sabe abrir. Tampoco lo que empieza por punto o por ~, que son archivos a medias */
export const esFoto = n => /\.(jpe?g|jfif|png|webp|bmp|avif|hei[cf])$/i.test(n) && !/^[.~]/.test(n)
export const LISTAS = 'Listas'
export const destinoDe = r => r.destino || path.join(r.carpeta, LISTAS)
export const firma = e => `${e.size}|${Math.round(e.mtimeMs)}`
/** Una foto que se está copiando puede tener ya su tamaño final y el final aún vacío */
export const finVacio = b => b.length > 0 && b.every(x => x === 0)
/**
 * Compara lo que hay en la carpeta con lo ya hecho.
 * hay: Map nombre -> firma. hecho: { nombre: [firma, motivo si falló] }. vistas: Map nombre -> { firma, desde }
 * Una foto está lista cuando se ve igual dos veces seguidas.
 */
export function repasar(hay, hecho, vistas) {
  const listas = []
  for (const n of vistas.keys()) if (!hay.has(n)) vistas.delete(n)
  for (const [n, f] of hay) {
    if (hecho[n]?.[0] === f) { vistas.delete(n); continue }
    if (vistas.get(n)?.firma === f) listas.push(n); else vistas.set(n, { firma: f, desde: Date.now() })
  }
  return listas.sort((a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }))
}
/** Por qué no se puede guardar esta carpeta, o nada. igual(a, b) dice si dos rutas son la misma */
export function choque(regla, otras, igual) {
  const d = destinoDe(regla)
  if (igual(d, regla.carpeta)) return 'Las fotos listas no pueden ir a la misma carpeta: se mezclarían con las tuyas. Elige otra.'
  for (const o of otras) {
    if (o.id === regla.id) continue
    if (igual(o.carpeta, regla.carpeta)) return 'Esa carpeta ya está trabajando. Cámbiala desde la lista.'
    if (igual(d, o.carpeta)) return 'Las fotos listas irían a otra carpeta que también trabaja sola, y se harían dos veces. Elige otra.'
    if (igual(destinoDe(o), regla.carpeta)) return 'En esa carpeta se guardan las fotos listas de otra. Elige una distinta.'
  }
}
