/* Lo que se puede decidir sin tocar el disco ni internet */
const trozos = v => String(v).split('.').map(Number)
export const masNueva = (a, b) => { const x = trozos(a), y = trozos(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
const SITIOS = /^https:\/\/(github\.com\/(gatoloko69\/folio|electron\/electron)\/releases\/download\/|registry\.npmjs\.org\/)/
const HEX = n => new RegExp(`^[0-9a-f]{${n}}$`)
/** ¿Se puede fiar uno de este version.json? Solo sitios conocidos, con huella, y sin rutas que salgan de la carpeta */
export function revisa(m, otro) {
  const sitio = u => typeof u === 'string' && (SITIOS.test(u) || (!!otro && u.startsWith(otro)))
  try {
    return /^\d+\.\d+\.\d+$/.test(m.version) && Array.isArray(m.novedades) && m.novedades.every(n => typeof n.version === 'string' && Array.isArray(n.puntos) && n.puntos.every(p => typeof p === 'string'))
      && sitio(m.programa.url) && HEX(64).test(m.programa.sha256) && m.programa.archivos.length > 0 && m.programa.archivos.every(f => /^[a-zA-Z][\w.-]*$/.test(f) && f !== 'node_modules')
      && m.piezas.length > 0 && m.piezas.every(p => /^node_modules\/[\w@.\/-]+$/.test(p.ruta) && !p.ruta.includes('..') && typeof p.version === 'string' && sitio(p.url) && (p.sha256 ? HEX(64).test(p.sha256) : HEX(128).test(p.sha512)))
  } catch { return false }
}
const dentro = (r, l) => l.some(x => x !== r && r.startsWith(x + '/'))
/** Los componentes que cambian. Si cambia uno, lo que lleva dentro va con él */
export const cambios = (piezas, puesta) => { const l = piezas.filter(p => puesta(p) !== p.version).map(p => p.ruta); return piezas.filter(p => l.includes(p.ruta) || dentro(p.ruta, l)) }
export const sueltas = rutas => rutas.filter(r => !dentro(r, rutas))
