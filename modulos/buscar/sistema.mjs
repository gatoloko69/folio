/* Carpetas elegidas, lectura en segundo plano y búsqueda. No lee nada hasta que se elige una carpeta */
import fs from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { abrir, buscar, sitios } from './indice.mjs'
const RATO = 5 * 60000 // si se acaba de mirar, no se vuelve a mirar
export default s => {
  const { app } = s.electron, archivo = () => path.join(s.carpeta(), 'indice.db')
  let carpetas = s.leer('carpetas', []), obrero = null, marcha = null, otra = false, mirado = 0, faltan = [], db = null, fallo = ''
  // los papeles escaneados se leen después, hoja a hoja y con descansos: es lento
  let leePapeles = s.leer('papeles', true), papel = null, conBateria = false
  const energia = s.electron.powerMonitor, sinEnchufe = () => !conBateria && !!energia?.isOnBatteryPower?.()
  energia?.on?.('on-battery', () => { if (papel && sinEnchufe()) obrero?.postMessage('para') }); energia?.on?.('on-ac', () => papeles())
  const base = () => db ||= abrir(archivo())
  const dentro = (f, d) => f.startsWith(d.endsWith(path.sep) ? d : d + path.sep)
  const plana = p => s.windows ? p.toLowerCase() : p
  const sueltas = () => ['documents', 'downloads', 'desktop'].flatMap(n => { try { const p = app.getPath(n); return fs.existsSync(p) ? [p] : [] } catch { return [] } })
  const estado = () => {
    const docs = carpetas.length ? base().prepare('SELECT ruta, estado, hojas FROM docs').all() : [], sin = {}; for (const d of docs) if (!['ok', 'leyendo', 'papel'].includes(d.estado) && !(d.estado === 'escaneado' && leePapeles)) sin[d.estado] = (sin[d.estado] || 0) + 1
    const de = c => ({ ruta: c, nombre: path.basename(c) || c, elegida: carpetas.includes(c), falta: faltan.includes(c), documentos: docs.filter(d => dentro(d.ruta, c)).length })
    return { carpetas: [...new Set([...sueltas(), ...carpetas])].map(de), documentos: docs.length, sin, marcha, fallo, papeles: { leer: leePapeles, marcha: papel, quedan: docs.reduce((a, d) => a + (d.hojas ? JSON.parse(d.hojas).length : 0), 0), leidos: docs.filter(d => d.estado === 'papel').length, bateria: sinEnchufe() } }
  }
  const avisa = () => s.avisar('cambio', { marcha, fallo, hoja: papel })
  function lee() {
    if (obrero) { otra = true; if (papel) obrero.postMessage('para'); return } if (!carpetas.length) return
    base(); marcha = { hechos: 0, total: 0 }; fallo = ''; let bien = false
    const w = obrero = new Worker(new URL('./obrero.mjs', import.meta.url), { workerData: { archivo: archivo(), carpetas, windows: s.windows }, resourceLimits: { maxOldGenerationSizeMb: 768 } })
    w.on('message', m => { if (m.fin) { bien = !m.parado; faltan = m.faltan } else marcha = m; avisa() })
    w.on('error', e => { console.error('Buscar:', e.message); fallo = 'No he podido leer un documento. Sigo la próxima vez.' })
    w.on('exit', () => { obrero = null; marcha = null; if (bien) mirado = Date.now(); const mas = otra; otra = false; avisa(); if (mas) lee(); else if (bien) papeles() })
  }
  function papeles() {
    if (obrero || !leePapeles || !carpetas.length || sinEnchufe()) return
    const total = base().prepare('SELECT coalesce(sum(json_array_length(hojas)), 0) n FROM docs WHERE hojas IS NOT NULL').get().n; if (!total) return
    papel = { hechas: 0, total }
    const w = obrero = new Worker(new URL('./papeles.mjs', import.meta.url), { workerData: { archivo: archivo(), carpetas }, resourceLimits: { maxOldGenerationSizeMb: 512 } })
    w.on('message', async m => {
      if (m.hechas !== undefined) { papel = { hechas: m.hechas, total }; return avisa() }
      const t0 = Date.now(); let r = null; try { const x = await s.leerTexto(m.foto); r = { renglones: x.renglones, letras: x.letras, confianza: x.confianza } } catch (e) { console.error('Buscar, papel:', e.message) }
      // si nadie está usando el portátil, casi sin descanso; si no, descansa lo mismo que trabaja
      const quieto = (energia?.getSystemIdleTime?.() ?? 0) > 90; if (obrero === w) w.postMessage({ leido: r, descanso: quieto ? 100 : Math.min(8000, Date.now() - t0) })
    })
    w.on('error', e => console.error('Buscar, papeles:', e.message))
    w.on('exit', () => { obrero = null; papel = null; const mas = otra; otra = false; avisa(); if (mas) lee() })
    avisa()
  }
  const cambia = l => { carpetas = l; s.guardar('carpetas', l); mirado = 0; if (obrero) { otra = true; obrero.postMessage('para') } else lee() }
  /** Olvidar de verdad: se borra el archivo entero si no queda ninguna carpeta */
  async function borra() { if (obrero) { const w = obrero; otra = false; await new Promise(ok => { w.once('exit', ok); w.postMessage('para') }) } if (carpetas.length) return; db?.close(); db = null; for (const x of ['', '-wal', '-shm']) fs.rmSync(archivo() + x, { force: true }) }
  return {
    estado, elegirCarpeta: () => s.elegirCarpeta('Elegir dónde buscar'),
    poner(c) { c = path.resolve(String(c)); if (!fs.existsSync(c)) throw s.error('No encuentro esa carpeta.'); if (!carpetas.some(x => plana(x) === plana(c))) cambia([...carpetas, c]); return estado() },
    async quitar(c) { const l = carpetas.filter(x => x !== c); if (l.length) cambia(l); else { carpetas = l; s.guardar('carpetas', l); await borra() } return estado() },
    /** Al abrir el buscador: mira si hay algo nuevo, sin esperar */
    alDia: () => { if (Date.now() - mirado > RATO) lee(); else papeles() },
    /** Antes de abrir uno: si lo han movido o borrado, se dice claro y se vuelve a mirar */
    sigue: f => { if (!fs.existsSync(f)) { lee(); throw s.error('Ese documento ya no está donde lo leí. Miro otra vez tus carpetas.') } },
    /** Leer o no los papeles escaneados. Con ya: true, también sin enchufe, hasta que se cierre Folio */
    papeles({ leer, ya }) { if (ya) conBateria = true; if (leer !== undefined) { leePapeles = !!leer; s.guardar('papeles', leePapeles) } if (leePapeles) papeles(); else if (papel) obrero?.postMessage('para'); return estado() },
    sitios: ({ ruta, q }) => carpetas.some(c => dentro(ruta, c)) ? sitios(base(), ruta, q) : [],
    leerYa: () => { lee(); return estado() },
    buscar: ({ q, tipo, max }) => {
      if (!carpetas.length) return { sinCarpetas: true, total: 0, tipos: {}, docs: [] }
      // lo de una carpeta que se acaba de quitar puede tardar un momento en borrarse: no se enseña
      const r = buscar(base(), q, { tipo, max, vale: f => carpetas.some(c => dentro(f, c)) })
      // «Documentos › Piso», desde la carpeta elegida más de fuera
      for (const d of r.docs) { d.q = q; const c = carpetas.filter(c => dentro(d.ruta, c)).sort((a, b) => a.length - b.length)[0]; d.carpeta = [path.basename(c) || c, ...path.relative(c, path.dirname(d.ruta)).split(path.sep)].filter(Boolean).join(' › ') }
      return r
    }
  }
}
