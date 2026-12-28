/* Lo que toca el ordenador. Lo pesado se carga al usarlo: el inicio solo pide aviso() */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const AJUSTES = ['theme.json', 'fondo.jpg', 'sign.json', 'recetas.json', 'misdatos.json', 'usos.json'], NOMBRES = { 'theme.json': 'temas y aspecto', 'fondo.jpg': 'imagen de fondo', 'sign.json': 'firma', 'recetas.json': 'recetas', 'misdatos.json': 'tus datos para plantillas', 'usos.json': 'herramientas más usadas' }
const COPIA = /[\\/]Renacer[\\/][^\\/]+[\\/]?$/, FOLIO = '@folio'
export default s => {
  const { app, shell, powerSaveBlocker } = s.electron, motor = () => import('./copia.mjs'), txt = () => import('./lista.mjs'), casa = os.homedir()
  const PENDIENTE = path.join(s.carpeta(), 'pendiente')
  let trabajo = null, cuenta = null, cache = new Map(), gancho = false
  const CONOCIDAS = [['desktop', 'Escritorio'], ['documents', 'Documentos'], ['pictures', 'Imágenes'], ['downloads', 'Descargas'], ['music', 'Música'], ['videos', 'Vídeos']].flatMap(([k, nombre]) => { try { return [{ ruta: app.getPath(k), nombre }] } catch { return [] } }).filter((x, i, l) => x.ruta !== casa && fs.existsSync(x.ruta) && l.findIndex(y => y.ruta === x.ruta) === i)
  const raices = [...CONOCIDAS, { ruta: casa, nombre: 'Carpeta personal' }]
  const est = () => s.leer('estado', {}), pon = x => s.guardar('estado', { ...est(), ...x }), lis = () => ({ hechas: {}, propias: [], ocultas: [], ...s.leer('lista', {}) })
  const leer = async d => { const { leerCarpeta } = await motor(); if (!cache.has(d)) cache.set(d, await leerCarpeta(d)); return cache.get(d) }
  const ajustes = () => {
    const l = AJUSTES.filter(n => fs.existsSync(path.join(s.datos, n))).map(n => ({ ruta: path.join(s.datos, n), rel: 'Folio/' + n }))
    let t = []; try { t = fs.readdirSync(path.join(s.datos, 'plantillas')).filter(n => /\.docx$/i.test(n)) } catch {}
    return [...l, ...t.map(n => ({ ruta: path.join(s.datos, 'plantillas', n), rel: 'Folio/plantillas/' + n }))]
  }
  const mismoDisco = d => s.windows && path.parse(path.resolve(d)).root.toLowerCase() === path.parse(casa).root.toLowerCase()
  const una = async fn => { // una sola tarea larga a la vez, sin que el portátil se duerma a medias
    if (trabajo) throw s.error('Ya hay una copia en marcha.'); const ac = trabajo = new AbortController(), id = powerSaveBlocker.start('prevent-app-suspension')
    try { return await fn({ signal: ac.signal, avisar: x => s.avisar('avance', x) }) } finally { trabajo = null; powerSaveBlocker.stop(id) }
  }
  /** Deja en el USB la lista y la hoja que se lee sin Folio */
  const alUsb = async () => {
    const u = est().ultima, { leerFicha, resumen } = await motor(); if (!u || !leerFicha(u.dir)) return false
    try { const l = lis(); fs.writeFileSync(path.join(u.dir, 'lista.json'), JSON.stringify(l)); fs.writeFileSync(path.join(u.dir, 'LÉEME.html'), (await txt()).hoja(l, resumen(u.dir))); return true } catch { return false }
  }
  const marca = (id, si) => { const l = lis(); if (si) l.hechas[id] = true; else delete l.hechas[id]; s.guardar('lista', l) }
  /* Los ajustes se ponen al cerrar Folio: si se pusieran antes, el programa los pisaría con los que tiene abiertos */
  const alCerrar = () => {
    if (!fs.existsSync(path.join(PENDIENTE, 'listo'))) return
    const antes = path.join(s.carpeta(), 'antes ' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-'))
    const mete = (de, a, guarda) => { for (const n of fs.readdirSync(de)) { if (n === 'listo') continue; const x = path.join(de, n), y = path.join(a, n), z = path.join(guarda, n); if (fs.statSync(x).isDirectory()) { mete(x, y, z); continue } fs.mkdirSync(a, { recursive: true }); if (fs.existsSync(y)) { fs.mkdirSync(guarda, { recursive: true }); fs.copyFileSync(y, z) } fs.copyFileSync(x, y) } }
    mete(PENDIENTE, s.datos, antes); fs.rmSync(PENDIENTE, { recursive: true, force: true })
  }
  const engancha = () => { if (!gancho && fs.existsSync(path.join(PENDIENTE, 'listo'))) { gancho = true; app.once('will-quit', alCerrar) } }
  engancha()

  return {
    aviso: () => {
      const u = est().ultima; if (!u) return 'Aún no has hecho ninguna copia'
      if (u.estado === 'incompleta') return 'La última copia se quedó a medias'
      const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(u.fecha).setHours(0, 0, 0, 0)) / 864e5)
      return `Última copia: ${d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`}${u.estado === 'confallos' ? ', con fallos' : ''}`
    },
    inicio: async () => {
      cache = new Map(); const e = est(); let otras = []
      try { otras = fs.readdirSync(casa, { withFileTypes: true }).filter(x => x.isDirectory() && !x.isSymbolicLink() && !/^(\.|appdata$|ntuser)/i.test(x.name)).map(x => ({ ruta: path.join(casa, x.name), nombre: x.name })).filter(x => !CONOCIDAS.some(c => c.ruta === x.ruta)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) } catch {}
      return { marcas: e.marcas || { [FOLIO]: true }, destino: e.destino || null, modo: e.modo || 'nueva', ultima: e.ultima || null, principales: CONOCIDAS, otras, anadidas: (e.anadidas || []).map(ruta => ({ ruta, nombre: path.basename(ruta) || ruta, falta: !fs.existsSync(ruta) })), windows: s.windows, enMarcha: !!trabajo }
    },
    recordar: ({ marcas, destino, modo, anadidas }) => pon({ marcas, destino, modo, anadidas }),
    hijos: async dir => {
      const { archivos, carpetas } = await leer(dir), orden = (a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })
      return { carpetas: carpetas.map(ruta => ({ ruta, nombre: path.basename(ruta) })).sort(orden), archivos: archivos.filter(a => !a.error).map(a => ({ ruta: a.ruta, nombre: path.basename(a.ruta), bytes: a.bytes })).sort(orden) }
    },
    /** Cuánto pesa lo marcado. Si cambia la selección, la cuenta anterior se abandona */
    calcular: async marcas => {
      cuenta?.abort(); const ac = cuenta = new AbortController(), { recorrer } = await motor(), r = { bytes: 0, archivos: 0, grandes: 0, nube: 0, error: 0 }
      try { for await (const a of recorrer(marcas, { leer, signal: ac.signal })) { if (a.error) { r.error++; continue } r.bytes += a.bytes; r.archivos++; if (a.bytes >= 2 ** 32) r.grandes++; if (a.nube) r.nube++ } } catch (e) { if (e.parado) return null; throw e }
      if (marcas[FOLIO]) for (const a of ajustes()) { r.bytes += fs.statSync(a.ruta).size; r.archivos++ }
      return r
    },
    discos: async () => s.windows ? (await import('./windows.mjs')).discos() : [],
    elegirDestino: () => s.elegirCarpeta('Elige el USB o la carpeta donde guardar la copia'),
    elegirOtra: () => s.elegirCarpeta('Elige una carpeta que quieras conservar'),
    mirarDestino: async d => {
      const { libre, copias } = await motor(); let base = d.replace(COPIA, ''); if (path.basename(base) === 'Renacer') base = path.dirname(base)
      if (/^[a-z]:$/i.test(base)) base += path.sep
      if (!fs.existsSync(base)) return { base, falta: true, copias: [] }
      return { base, libre: await libre(base), copias: copias(base), mismoDisco: mismoDisco(base) }
    },
    copiar: ({ marcas, destino, modo }) => una(async o => {
      const { copiar, copias } = await motor(), hoy = new Date(), dos = n => String(n).padStart(2, '0'); if (!fs.existsSync(destino)) throw s.error('No encuentro el USB. Enchúfalo y vuelve a intentarlo.')
      let dir = modo === 'actualizar' && copias(destino)[0]?.dir
      if (!dir) { const n = path.join(destino, 'Renacer', `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())} ${dos(hoy.getHours())}.${dos(hoy.getMinutes())}`); dir = n; for (let i = 2; fs.existsSync(dir); i++) dir = `${n} (${i})` }
      cache = new Map(); let r
      try { r = await copiar({ base: destino, dir, marcas, raices, extra: marcas[FOLIO] ? ajustes() : [] }, o) } catch (e) {
        if (e.parado) return { parado: true }
        if (e.code === 'nocabe') throw s.error(`No cabe en el USB: faltan ${(e.falta / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} GB. Quita alguna carpeta o usa otro USB.`)
        throw e
      }
      const { fallos, ...u } = r; pon({ ultima: { ...u, fallos: fallos.length } }); marca('copia', r.estado === 'completa'); marca('comprobar', false); await alUsb(); return r
    }),
    parar: () => trabajo?.abort(),
    comprobar: dir => una(async o => {
      const m = await motor(), r = await m.comprobar(dir, o), u = est().ultima
      if (!r.parado && u?.dir === dir) { const { fallos, ...x } = m.resumen(dir); pon({ ultima: { ...x, fallos: fallos.length } }); marca('comprobar', !r.mal.length && x.estado === 'completa'); if (r.mal.length) marca('copia', false); await alUsb() }
      return r
    }),
    abrirCarpeta: async dir => { const { leerFicha } = await motor(); if (!leerFicha(dir)) throw s.error('No encuentro la copia. ¿Está enchufado el USB?'); const a = path.join(dir, 'Archivos'), e = await shell.openPath(fs.existsSync(a) ? a : dir); if (e) throw s.error('Windows no ha podido abrir la carpeta.') },
    /** La lista con lo que se ha visto en el portátil. Lo visto no se guarda, solo qué recordatorios tocan */
    lista: async mira => {
      const { visibles } = await txt(), l = lis(); let visto = {}
      if (mira) { visto = await (await import('./windows.mjs')).mirar({ casa, documentos: CONOCIDAS.find(c => c.nombre === 'Documentos')?.ruta || casa }); const v = [...new Set([...(l.vistas || []), ...Object.keys(visto)])]; if (v.length !== (l.vistas || []).length) { l.vistas = v; s.guardar('lista', l); await alUsb() } }
      return { cosas: visibles(l, visto), hechas: l.hechas, visto, quitadas: l.ocultas.length }
    },
    marcar: async ({ id, si }) => { marca(id, si); return alUsb() },
    anadir: async ({ titulo, fase }) => { const l = lis(), t = String(titulo).trim().slice(0, 200); if (!t) return; l.propias.push({ id: 'p' + Date.now().toString(36), fase: fase === 'despues' ? 'despues' : 'antes', titulo: t, propia: true }); s.guardar('lista', l); return alUsb() },
    quitar: async id => { const l = lis(), p = l.propias.find(x => x.id === id); if (p) l.propias = l.propias.filter(x => x !== p); else l.ocultas.push(id); s.guardar('lista', l); await alUsb(); return p || id },
    devolver: async x => { const l = lis(); if (x === 'todo') l.ocultas = []; else if (typeof x === 'string') l.ocultas = l.ocultas.filter(i => i !== x); else l.propias.push(x); s.guardar('lista', l); return alUsb() },

    /** Qué ajustes de Folio trae una copia */
    traer: async dir => { const { leerFicha } = await motor(), f = leerFicha(dir); if (!f) throw s.error('Ahí no hay ninguna copia de Renacer.'); const r = Object.keys(f.archivos), t = r.filter(x => /^Folio\/plantillas\/[^/\\]+\.docx$/i.test(x)).length; return [...AJUSTES.filter(n => r.includes('Folio/' + n)).map(n => NOMBRES[n]), ...(t ? [t === 1 ? '1 plantilla' : t + ' plantillas'] : [])] },
    recuperar: dir => una(async o => {
      const { leerFicha, huella, resumen } = await motor(), f = leerFicha(dir); if (!f) throw s.error('Ahí no hay ninguna copia de Renacer.')
      const l = Object.keys(f.archivos).filter(r => AJUSTES.includes(r.slice(6)) && r.startsWith('Folio/') || /^Folio\/plantillas\/[^/\\]+\.docx$/i.test(r)); if (!l.length) throw s.error('Esa copia no tiene ajustes de Folio.')
      fs.rmSync(PENDIENTE, { recursive: true, force: true })
      for (const r of l) { const x = path.join(PENDIENTE, r.slice(6)); fs.mkdirSync(path.dirname(x), { recursive: true }); try { fs.copyFileSync(path.join(dir, r), x) } catch { throw s.error('No se puede leer la copia. No he cambiado nada.') } if (await huella(x, o.signal) !== f.archivos[r][2]) throw s.error('Los ajustes de esa copia están dañados. No he cambiado nada.') }
      fs.writeFileSync(path.join(PENDIENTE, 'listo'), ''); engancha()
      try { const v = JSON.parse(fs.readFileSync(path.join(dir, 'lista.json'), 'utf8')), a = lis(); s.guardar('lista', { ...v, hechas: { ...v.hechas, ...a.hechas }, propias: [...(v.propias || []), ...a.propias.filter(p => !v.propias?.some(q => q.id === p.id))], ocultas: [...new Set([...(v.ocultas || []), ...a.ocultas])] }) } catch {}
      if (!est().ultima) { const { fallos, ...u } = resumen(dir); pon({ ultima: { ...u, fallos: fallos.length } }) }
      marca('recuperar', true); await alUsb(); return l.length
    }),
    reiniciar: () => { app.relaunch(); app.quit() },
    soltar: () => { trabajo?.abort(); cuenta?.abort(); cache = new Map() }
  }
}
