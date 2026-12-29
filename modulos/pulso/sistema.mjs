/* Lo que toca el ordenador. Todo es de solo lectura: Pulso mira y avisa, nunca borra, cierra ni instala.
   Nada queda en marcha con el módulo cerrado, y el inicio solo pide aviso() */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
const DIA = 864e5, fijo = d => { const x = new Date(d), p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}:${p(x.getSeconds())}` }
const PANTALLAS = { almacenamiento: 'ms-settings:storagesense', programas: 'ms-settings:appsfeatures', arranque: 'ms-settings:startupapps', actualizaciones: 'ms-settings:windowsupdate-optionalupdates', energia: 'ms-settings:powersleep', papelera: 'shell:RecycleBinFolder' }
export default s => {
  const win = () => import('./windows.mjs'), medidor = () => import('./barrido.mjs'), txt = () => import('./frases.mjs'), mej = () => import('./mejoras.mjs')
  const esWin = s.windows || !!process.env.FOLIO_PULSO_WINDOWS, casa = os.homedir(), sistemaRaiz = s.windows ? (process.env.SystemDrive || 'C:') + '\\' : process.env.FOLIO_PULSO_RAIZ || casa
  const descargas = () => s.windows ? s.electron.app.getPath('downloads') : path.join(casa, 'Descargas')
  let ac = new AbortController(), obrero = null, chico = null, arbol = null, ultimo = { uso: null, equipo: null, bateria: null, arranque: null }
  const pregunta = async (cual, o) => esWin ? (await win()).preguntar(cual, { signal: ac.signal, ...o }) : ''
  const ejemplo = JSON.parse(process.env.FOLIO_PULSO_EJEMPLO || '{}') // solo en las pruebas
  const espacio = r => { if (ejemplo.disco) return ejemplo.disco; try { const x = fs.statfsSync(r); return { libre: x.bavail * x.bsize, total: x.blocks * x.bsize } } catch { return null } }
  const disco = () => arbol || (arbol = s.leer('disco'))
  const solo = {}, unaVez = (k, fn) => solo[k] ||= Promise.resolve().then(fn).finally(() => { delete solo[k] }) // dos clics seguidos no preguntan dos veces
  /* un apunte por día: es lo que permite decir «hace un mes tenías…» */
  const apunta = x => { const h = s.leer('historia', []), hoy = fijo(Date.now()).slice(0, 10), i = h.findIndex(d => d.fecha === hoy); if (i >= 0) h[i] = { ...h[i], ...x }; else h.push({ fecha: hoy, ...x }); s.guardar('historia', h.slice(-400)) }

  const verDisco = async () => {
    const d = disco(); if (!d) return null
    const m = await medidor(), medidas = s.leer('medidas', []).filter(x => x.raiz === d.raiz), ahora = medidas.at(-1), antes = medidas.slice(0, -1).findLast(x => new Date(ahora.fecha) - new Date(x.fecha) > DIA / 2)
    const con = l => l.map(c => { const e = m.explicar(c.ruta); return { ...c, nombre: e?.nombre || c.nombre, texto: e?.texto || '', abre: e?.abre || '' } })
    return { fecha: d.fecha, raiz: d.raiz, archivos: d.archivos, bytes: d.arbol.b, cerradas: d.cerradas, nube: d.nube, espacio: espacio(d.raiz), entero: path.parse(d.raiz).root === d.raiz, culpables: con(m.culpables(d.arbol, { casa, cuantas: 7, minimo: d.minimo })), grandes: m.archivosGrandes(d.arbol), crece: antes ? con(m.crecido(antes.t, ahora.t)) : [], creceDesde: antes?.fecha || null }
  }
  const verArranque = async () => {
    const w = await win(), l = w.entenderArranque(await pregunta('arranque')); if (!l) return null
    let v = w.entenderLentos(await pregunta('lentos')); if (v.estado === 'denegado') { const g = s.leer('lentos'); v = g ? { ...g, estado: 'guardado' } : v }
    const usados = new Set(), de = p => v.programas.find(x => { const e = x.exe.toLowerCase(); return e && [p.exe.split(/[\\/]/).pop().toLowerCase(), p.lanza.toLowerCase()].includes(e) })
    const programas = l.map(p => { const x = de(p); if (x) usados.add(x); return { ...p, mem: ultimo.uso ? w.gasto(p, ultimo.uso.programas) : null, seg: x?.seg || 0, veces: x?.veces || 0 } }).sort((a, b) => b.activo - a.activo || b.seg - a.seg || (b.mem || 0) - (a.mem || 0) || a.nombre.localeCompare(b.nombre, 'es'))
    ultimo.arranque = { programas, permiso: v.estado, medido: v.medido || null, ultimo: v.arranques[0] || null, media: v.arranques.length ? v.arranques.slice(0, 10).reduce((a, x) => a + x.seg, 0) / Math.min(10, v.arranques.length) : null, windows: v.programas.filter(x => !usados.has(x) && x.windows).slice(0, 5) }
    apunta({ solos: programas.filter(p => p.activo).length, ...(ultimo.arranque.media ? { encender: Math.round(ultimo.arranque.media) } : {}) }); return ultimo.arranque
  }
  /** Mira los drivers y apunta en el diario lo que haya cambiado desde la última vez */
  const verDrivers = async () => {
    const w = await win(), r = w.entenderDrivers(await pregunta('drivers', { espera: 120000 })); if (!r) return null
    const g = s.leer('drivers'), diario = s.leer('diario', []), ahora = Date.now()
    if (g) for (const c of w.compararDrivers(g.lista, r.drivers)) diario.push({ fecha: fijo(ahora), desde: g.fecha, tipo: 'driver', texto: c.nombre, detalle: `De la versión ${c.de} a la ${c.a}`, visto: true })
    s.guardar('diario', diario.slice(-500)); s.guardar('drivers', { fecha: fijo(ahora), lista: r.drivers })
    const cambios = w.entenderCambios(await pregunta('cambios'), r.drivers)
    // si Windows ya tiene apuntado el cambio con su hora, sobra el que vio Pulso
    const propios = diario.filter(p => !cambios.some(c => c.tipo === 'driver' && c.texto === p.texto && c.fecha >= p.desde && c.fecha <= p.fecha))
    const todo = (await txt()).relacionar([...cambios, ...propios].sort((a, b) => b.fecha.localeCompare(a.fecha)))
    const res = { drivers: r.drivers, averias: r.mal, diario: todo.slice(0, 150), desde: g?.fecha || null }
    s.guardar('resumenDrivers', { fecha: fijo(ahora), averias: r.mal, apagones: todo.filter(x => x.tipo === 'apagon' && ahora - new Date(x.fecha) < 30 * DIA) }); return res
  }
  /** Papelera, temporales y demás: pocas carpetas, en un hilo aparte. null si se cierra a medias */
  const mirarSitios = () => new Promise((ok, no) => {
    const o = chico = new Worker(new URL('./barrido.mjs', import.meta.url), { workerData: { sitios: { papelera: path.join(sistemaRaiz, '$Recycle.Bin'), temp: s.windows ? os.tmpdir() : path.join(sistemaRaiz, 'Temp'), anterior: path.join(sistemaRaiz, 'Windows.old') }, descargas: descargas() } }); let r = null
    o.on('message', m => { r = m }); o.on('error', no); o.on('exit', () => { if (chico === o) chico = null; ok(r) })
  })
  const verMejoras = async () => {
    const m = await mej(), [sitios, p] = await Promise.all([mirarSitios(), pregunta('piezas')]); if (!sitios) return null
    if (esWin && !ultimo.arranque) await verArranque()
    const solos = ultimo.arranque?.programas.map(({ nombre, activo, mem }) => ({ nombre, activo, mem })) || null, ahora = { sitios: { ...sitios, instaladores: sitios.instaladores.bytes }, solos }, antes = s.leer('mirada')
    const nuevos = m.conseguido(antes, ahora).map(x => ({ ...x, fecha: fijo(Date.now()) })), logros = [...nuevos, ...s.leer('logros', [])].slice(0, 100); if (nuevos.length) s.guardar('logros', logros)
    s.guardar('mirada', { ...ahora, solos: solos || antes?.solos || null })
    const l = m.mejoras({ sitios, disco: espacio(sistemaRaiz), arranque: ultimo.arranque, uso: ultimo.uso, equipo: ultimo.equipo, piezas: m.entenderPiezas(p), historia: s.leer('historia', []), dias: ejemplo.dias ?? os.uptime() / 86400 }), t = m.total(l)
    s.guardar('mejorable', t); return { lista: l.map(x => ({ ...x, dice: m.ganancia(x.gana) })), total: t, logros: logros.slice(0, 8), nuevos: nuevos.length }
  }
  const contar = async () => { // junta lo que se sabe y lo dice con frases
    const { frases, veredicto, antesYahora } = await txt(), d = await verDisco().catch(() => null), dr = s.leer('resumenDrivers'), e = espacio(sistemaRaiz), delSistema = d?.raiz === sistemaRaiz ? d : null
    const datos = { memoria: { total: os.totalmem(), libre: os.freemem() }, uso: ultimo.uso, equipo: ultimo.equipo, bateria: ultimo.bateria, disco: e, dias: os.uptime() / 86400, arranque: ultimo.arranque, averias: dr?.averias, apagones: dr?.apagones,
      culpable: delSistema?.culpables.find(c => !/[\\/]windows$|\.sys$/i.test(c.ruta)) || null, crece: delSistema && Date.now() - new Date(d.fecha) < 14 * DIA ? d.crece : [], creceDesde: d?.creceDesde }
    Object.assign(datos, ejemplo)
    const l = frases(datos), v = veredicto(l); s.guardar('resumen', { fecha: fijo(Date.now()), cosas: l.filter(x => x.nivel).length, primera: l[0]?.nivel ? l[0].titulo : '' })
    return { frases: l, veredicto: v, memoria: datos.memoria, disco: e, uso: ultimo.uso && { cpu: ultimo.uso.cpu, programas: ultimo.uso.programas.slice(0, 8).map(({ rutas, ...p }) => p) }, equipo: ultimo.equipo, bateria: ultimo.bateria, dias: datos.dias, comparado: antesYahora(s.leer('historia', [])), windows: esWin }
  }

  return {
    aviso: () => {
      const e = espacio(sistemaRaiz), r = s.leer('resumen'); if (e && (e.libre < 8 * 2 ** 30 || e.libre / e.total < 0.05)) return `Quedan ${Math.round(e.libre / 2 ** 30)} GB libres en el disco`
      const t = s.leer('mejorable'); if (t?.bytes >= 2 ** 30) return `Puedes recuperar ${Math.round(t.bytes / 2 ** 30)} GB de disco`
      return !r ? 'Aún no he mirado tu portátil' : r.cosas ? r.cosas === 1 ? 'Hay una cosa que mirar' : `Hay ${r.cosas} cosas que mirar` : 'Todo bien la última vez'
    },
    /** Qué pasa ahora: programas, calor, batería. Tarda unos segundos porque compara dos momentos */
    hoy: () => unaVez('hoy', async () => {
      const w = await win(), [p, e, b] = await Promise.all([pregunta('procesos'), pregunta('equipo'), esWin && !ultimo.bateria ? w.bateria(s.carpeta(), ac.signal) : ultimo.bateria])
      ultimo.uso = w.entenderProcesos(p, { nucleos: os.cpus().length, propio: process.execPath }); ultimo.equipo = w.entenderEquipo(e); ultimo.bateria = b
      apunta({ libre: espacio(sistemaRaiz)?.libre, memoria: Math.round((1 - os.freemem() / os.totalmem()) * 100), ...(ultimo.equipo.grados ? { grados: ultimo.equipo.grados } : {}), ...(b ? { bateria: b.salud } : {}) }); return contar()
    }),
    contar,
    mejoras: () => unaVez('mejoras', verMejoras),
    arranque: () => unaVez('arranque', async () => { if (!ultimo.uso && esWin) ultimo.uso = (await win()).entenderProcesos(await pregunta('procesos'), { nucleos: os.cpus().length, propio: process.execPath }); return verArranque() }),
    /** Windows pide permiso al usuario para leer su registro de arranques. Se copia, se lee y la copia se borra */
    permiso: () => unaVez('permiso', async () => {
      const w = await win(), f = path.join(s.carpeta(), `arranques-${Date.now()}.evtx`)
      try { if (!/si/.test(await pregunta('permiso', { ruta: f, espera: 180000 })) || !fs.existsSync(f)) return false; const v = w.entenderLentos(await pregunta('lentos', { ruta: f })); if (v.estado === 'denegado') return false; s.guardar('lentos', { ...v, medido: fijo(Date.now()) }) } finally { fs.rmSync(f, { force: true }) }
      return true
    }),
    drivers: () => unaVez('drivers', verDrivers),
    /** Una vez al día se miran los drivers aunque no se abra su pantalla: así el diario no pierde cambios */
    driversHoy: () => { const g = s.leer('drivers'); return !esWin || (g && Date.now() - new Date(g.fecha) < DIA / 2) ? false : unaVez('drivers', verDrivers).then(Boolean) },
    disco: async () => ({ raiz: sistemaRaiz, espacio: espacio(sistemaRaiz), midiendo: !!obrero, ...(await verDisco()) }),
    elegir: () => s.elegirCarpeta('Elige un disco o una carpeta para medir'),
    medir: async ({ raiz = sistemaRaiz } = {}) => {
      if (obrero) throw s.error('Ya estoy midiendo el disco.'); if (!fs.existsSync(raiz)) throw s.error('No encuentro esa carpeta.')
      const o = obrero = new Worker(new URL('./barrido.mjs', import.meta.url), { workerData: { pulso: true, raiz, saltar: raiz === '/' ? ['proc', 'sys', 'dev'] : [] } })
      try {
        const r = await new Promise((ok, no) => { o.on('message', m => m.fin ? ok(m.fin) : s.avisar('avance', m.avance)); o.on('error', no); o.on('exit', () => ok(null)) }); if (!r) return null
        if (esWin && path.parse(raiz).root === raiz) for (const a of (await win()).entenderRaiz(await pregunta('raiz', { ruta: raiz }))) if (!r.arbol.h.some(h => h.n === a.n) && a.b > 5e7) { r.arbol.h.push(a); r.arbol.b += a.b } // memoria de reserva e hibernación
        r.arbol.h.sort((a, b) => b.b - a.b); const fecha = fijo(Date.now()), m = await medidor(), t = r.arbol.b
        arbol = { fecha, raiz, minimo: Math.min(2 ** 30, Math.max(2 ** 20, t * 0.02)), ...r }; s.guardar('disco', arbol); s.guardar('medidas', [...s.leer('medidas', []), { fecha, raiz, t: m.resumir(r.arbol) }].slice(-12)); return verDisco()
      } finally { if (obrero === o) obrero = null; o.terminate() }
    },
    parar: () => obrero?.terminate(),
    dentro: async ruta => {
      const d = disco(), m = await medidor(), c = d && m.buscar(d.arbol, ruta); if (!c) throw s.error('Esa carpeta ya no está en la medida. Mide otra vez.')
      const l = (c.h || []).slice(0, 200).map(h => { const r = path.join(ruta, h.n), e = m.explicar(r); return { ruta: r, nombre: h.n, bytes: h.b, archivos: h.f, carpeta: !!h.h, sabe: e?.nombre && e.nombre !== h.n ? e.nombre : '' } })
      return { ruta, bytes: c.b, lista: l, resto: Math.max(0, c.b - l.reduce((a, x) => a + x.bytes, 0)) }
    },
    /** Las carpetas se abren; los archivos solo se señalan, nunca se ejecutan */
    abrir: async ruta => { let e; try { e = fs.statSync(ruta) } catch { throw s.error('Ya no está ahí. Mide otra vez para verlo al día.') } if (!e.isDirectory()) return s.electron.shell.showItemInFolder(ruta); if (await s.electron.shell.openPath(ruta)) throw s.error('Windows no ha podido abrir la carpeta.') },
    pantalla: async cual => { if (cual === 'descargas') { if (await s.electron.shell.openPath(descargas())) throw s.error('Windows no ha podido abrir la carpeta.'); return } const u = Object.hasOwn(PANTALLAS, cual) && PANTALLAS[cual]; if (!u || !s.windows) throw s.error('Eso solo se puede abrir en Windows.'); if (cual === 'papelera') { const { execFile } = await import('node:child_process'); execFile('explorer.exe', [u], () => {}); return } await s.electron.shell.openExternal(u) },
    soltar: () => { ac.abort(); ac = new AbortController(); obrero?.terminate(); chico?.terminate(); arbol = null; ultimo = { uso: null, equipo: null, bateria: null, arranque: null } }
  }
}
