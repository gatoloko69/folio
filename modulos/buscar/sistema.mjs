/* Carpetas elegidas, lectura en segundo plano y búsqueda. No lee nada hasta que se elige una carpeta */
import fs from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { abrir, buscar } from './indice.mjs'
const RATO = 5 * 60000 // si se acaba de mirar, no se vuelve a mirar
export default s => {
  const { app } = s.electron, archivo = () => path.join(s.carpeta(), 'indice.db')
  let carpetas = s.leer('carpetas', []), obrero = null, marcha = null, otra = false, mirado = 0, faltan = [], db = null, fallo = ''
  const base = () => db ||= abrir(archivo())
  const dentro = (f, d) => f.startsWith(d.endsWith(path.sep) ? d : d + path.sep)
  const plana = p => s.windows ? p.toLowerCase() : p
  const sueltas = () => ['documents', 'downloads', 'desktop'].flatMap(n => { try { const p = app.getPath(n); return fs.existsSync(p) ? [p] : [] } catch { return [] } })
  const estado = () => {
    const docs = carpetas.length ? base().prepare('SELECT ruta, estado FROM docs').all() : [], sin = {}; for (const d of docs) if (!['ok', 'leyendo'].includes(d.estado)) sin[d.estado] = (sin[d.estado] || 0) + 1
    const de = c => ({ ruta: c, nombre: path.basename(c) || c, elegida: carpetas.includes(c), falta: faltan.includes(c), documentos: docs.filter(d => dentro(d.ruta, c)).length })
    return { carpetas: [...new Set([...sueltas(), ...carpetas])].map(de), documentos: docs.length, sin, marcha, fallo }
  }
  const avisa = () => s.avisar('cambio', { marcha, fallo })
  function lee() {
    if (obrero) { otra = true; return } if (!carpetas.length) return
    base(); marcha = { hechos: 0, total: 0 }; fallo = ''; let bien = false
    const w = obrero = new Worker(new URL('./obrero.mjs', import.meta.url), { workerData: { archivo: archivo(), carpetas, windows: s.windows }, resourceLimits: { maxOldGenerationSizeMb: 768 } })
    w.on('message', m => { if (m.fin) { bien = !m.parado; faltan = m.faltan } else marcha = m; avisa() })
    w.on('error', e => { console.error('Buscar:', e.message); fallo = 'No he podido leer un documento. Sigo la próxima vez.' })
    w.on('exit', () => { obrero = null; marcha = null; if (bien) mirado = Date.now(); const mas = otra; otra = false; avisa(); if (mas) lee() })
  }
  const cambia = l => { carpetas = l; s.guardar('carpetas', l); mirado = 0; if (obrero) { otra = true; obrero.postMessage('para') } else lee() }
  /** Olvidar de verdad: se borra el archivo entero si no queda ninguna carpeta */
  async function borra() { if (obrero) { const w = obrero; otra = false; await new Promise(ok => { w.once('exit', ok); w.postMessage('para') }) } if (carpetas.length) return; db?.close(); db = null; for (const x of ['', '-wal', '-shm']) fs.rmSync(archivo() + x, { force: true }) }
  return {
    estado, elegirCarpeta: () => s.elegirCarpeta('Elegir dónde buscar'),
    poner(c) { c = path.resolve(String(c)); if (!fs.existsSync(c)) throw s.error('No encuentro esa carpeta.'); if (!carpetas.some(x => plana(x) === plana(c))) cambia([...carpetas, c]); return estado() },
    async quitar(c) { const l = carpetas.filter(x => x !== c); if (l.length) cambia(l); else { carpetas = l; s.guardar('carpetas', l); await borra() } return estado() },
    /** Al abrir el buscador: mira si hay algo nuevo, sin esperar */
    alDia: () => { if (Date.now() - mirado > RATO) lee() },
    /** Antes de abrir uno: si lo han movido o borrado, se dice claro y se vuelve a mirar */
    sigue: f => { if (!fs.existsSync(f)) { lee(); throw s.error('Ese documento ya no está donde lo leí. Miro otra vez tus carpetas.') } },
    leerYa: () => { lee(); return estado() },
    buscar: ({ q, tipo, max }) => {
      if (!carpetas.length) return { sinCarpetas: true, total: 0, tipos: {}, docs: [] }
      // lo de una carpeta que se acaba de quitar puede tardar un momento en borrarse: no se enseña
      const r = buscar(base(), q, { tipo, max, vale: f => carpetas.some(c => dentro(f, c)) })
      // «Documentos › Piso», desde la carpeta elegida más de fuera
      for (const d of r.docs) { const c = carpetas.filter(c => dentro(d.ruta, c)).sort((a, b) => a.length - b.length)[0]; d.carpeta = [path.basename(c) || c, ...path.relative(c, path.dirname(d.ruta)).split(path.sep)].filter(Boolean).join(' › ') }
      return r
    }
  }
}
