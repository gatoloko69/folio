/* Guarda los datos de Mi día y enseña los avisos. Con Folio abierto los lleva un reloj; con Folio cerrado, una tarea de Windows si el usuario la activa */
import fs from 'node:fs'
import path from 'node:path'
import { limpia, VACIO, frase, diaDe, horaDe, avisos, hecha, momento, cae } from './logica.js'
import { guion, quitar, lanza, suelta } from './tarea.mjs'
import conMovil from './movil.mjs'
const DIA = 864e5
export default s => {
  const { app, screen, powerMonitor } = s.electron, puede = s.windows || !!process.env.FOLIO_TAREAS
  /* ---------- datos: si el archivo se estropea, se aparta y se vuelve a la última copia buena ---------- */
  let D = null; const f = n => path.join(s.carpeta(), n), copias = () => fs.readdirSync(s.carpeta()).filter(n => /^copia-\d{4}-\d\d-\d\d\.json$/.test(n)).sort()
  function datos() {
    if (D) return D; let texto; try { texto = fs.readFileSync(f('datos.json'), 'utf8') } catch (e) { if (e.code !== 'ENOENT') throw s.error('No se pueden leer los datos de Mi día. Cierra Folio y vuelve a abrirlo.'); if (!copias().length) return D = VACIO() }
    try { const x = JSON.parse(texto); if (!Array.isArray(x.cosas)) throw 0; return D = limpia(x) } catch {}
    if (texto !== undefined) fs.copyFileSync(f('datos.json'), f(`danado-${Date.now()}.json`))
    for (const n of copias().reverse()) try { const x = JSON.parse(fs.readFileSync(f(n), 'utf8')); if (Array.isArray(x.cosas)) { D = limpia(x); try { s.guardar('datos', D) } catch {} D.recuperado = n.slice(6, 16); movil.sinBase(); return D } } catch {}
    D = VACIO(); try { s.guardar('datos', D) } catch {} D.recuperado = 'nada'; movil.sinBase(); return D
  }
  function escribe(n) {
    const hoy = f(`copia-${diaDe()}.json`); if (!fs.existsSync(hoy) && fs.existsSync(f('datos.json')) && !D?.recuperado) { fs.copyFileSync(f('datos.json'), hoy); for (const x of copias().slice(0, -10)) fs.rmSync(f(x), { force: true }) }
    const x = limpia(n); x.rev = (datos().rev || 0) + 1; try { s.guardar('datos', x) } catch (e) { throw s.error(e.code === 'ENOSPC' ? 'No queda sitio en el disco. Lo último no se ha guardado.' : 'No se ha podido guardar. Lo último no se ha apuntado.') } D = x; programa(); movil.cambio(); return D
  }

  const movil = conMovil(s, { datos, escribe: n => { escribe(n); s.avisar('cambio', D) } })

  /* ---------- avisos ---------- */
  let vistos = s.leer('vistos', {}), luego = s.leer('luego', []), reloj = null, ventana = null, cola = []
  const ahora = () => Date.now(), cosa = id => datos().cosas.find(c => c.id === id)
  const futuros = (dias = 60) => [...avisos(datos(), ahora(), ahora() + dias * DIA).map(a => a.cuando), ...luego.map(a => a.cuando).filter(t => t > ahora())].sort((a, b) => a - b)
  /** Lo que toca enseñar. Un aviso perdido solo sale si todavía sirve: la cita no empezó hace más de una hora, o es una tarea de hoy */
  function tocan() {
    const n = ahora(), l = avisos(datos(), n - 3 * DIA, n + 1500).filter(a => !vistos[a.clave]), o = []
    for (const a of l) { vistos[a.clave] = n; if (a.h ? momento(a.d, a.h) > n - 36e5 : a.d >= diaDe()) o.push(a) }
    const p = luego.filter(a => a.cuando <= n + 1500), sirve = a => { const c = cosa(a.id); return c && cae(c, a.d) && !hecha(c, a.d) }
    if (p.length) { luego = luego.filter(a => !p.includes(a)); s.guardar('luego', luego); o.push(...p.filter(sirve)) }
    if (l.length) { for (const [k, t] of Object.entries(vistos)) if (t < n - 40 * DIA) delete vistos[k]; s.guardar('vistos', vistos) }
    return o
  }
  function mira() { try { const l = tocan(); if (l.length) ensena(l); return l.length } catch (e) { console.error('Mi día:', e.message); return 0 } finally { pon() } }
  const pon = () => { clearTimeout(reloj); const [t] = futuros(2); reloj = setTimeout(mira, Math.max(500, Math.min(t ? t - ahora() : 36e5, 36e5))); reloj.unref?.() }
  function ensena(l) {
    cola = [...cola.filter(a => !l.some(b => b.clave === a.clave)), ...l].slice(-6); if (ventana && !ventana.isDestroyed()) { ventana.webContents.send('modulo', { id: s.id, evento: 'avisos', datos: cola }); coloca(); return }
    ventana = s.ventana('avisar', [], { espera: true, ventana: { ...sitio(), frame: false, titleBarStyle: 'default', titleBarOverlay: false, resizable: false, minimizable: false, alwaysOnTop: true, skipTaskbar: true, minWidth: 0, minHeight: 0, title: 'Avisos de Folio' } }); const w = ventana
    w.on('page-title-updated', e => e.preventDefault()); w.once('ready-to-show', () => w.showInactive()); w.on('closed', () => { if (ventana === w) { ventana = null; cola = [] } })
  }
  /** Abajo a la derecha, donde Windows enseña los suyos */
  const sitio = (alto = 60 + 118 * Math.max(1, cola.length)) => { const a = screen.getPrimaryDisplay().workArea, w = Math.min(400, a.width), h = Math.min(alto, a.height - 24); return { x: a.x + a.width - w - 14, y: a.y + a.height - h - 14, width: w, height: h } }
  const coloca = alto => { if (ventana && !ventana.isDestroyed()) ventana.setBounds(sitio(alto)) }
  const quitaDe = clave => { cola = cola.filter(a => a.clave !== clave); if (!cola.length && ventana && !ventana.isDestroyed()) ventana.close(); return cola }

  /* ---------- con Folio cerrado ---------- */
  let fondo = s.leer('fondo', { si: false, puesto: '' }), espera = null
  const firma = l => l.map(t => Math.floor(t / 6e4)).join()
  const plan = () => { const l = futuros().slice(0, 40); return { l, firma: firma(l), guion: guion(l, process.execPath, s.programa) } }
  function programa() { pon(); if (!puede || !fondo.si) return; clearTimeout(espera); espera = setTimeout(() => { espera = null; pasa().catch(e => console.error('Mi día, tarea:', e.message)) }, 1500) }
  /** De una en una: si no, quitar la tarea podría cruzarse con ponerla al día, y volvería a aparecer */
  let fila = Promise.resolve(); const enFila = fn => fila = fila.catch(() => {}).then(fn)
  const pasa = () => enFila(async () => { const p = plan(); if (!fondo.si || p.firma === fondo.puesto) return; await lanza(p.guion); fondo = { ...fondo, puesto: p.firma }; s.guardar('fondo', fondo) })
  app.on('before-quit', () => { if (!espera) return; clearTimeout(espera); espera = null; const p = plan(); if (p.firma !== fondo.puesto) { suelta(p.guion); try { s.guardar('fondo', { ...fondo, puesto: '' }) } catch {} } }) // sin apuntar como puesto: al abrir otra vez se repasa

  return {
    arrancar: () => { powerMonitor?.on?.('resume', () => setTimeout(() => { mira(); movil.pronto() }, 2000)); mira(); programa(); movil.arranca() },
    /** Lo abre la tarea de Windows. Si no hay nada que enseñar, se va sin hacer ruido */
    orden: async () => { mira(); if (puede && fondo.si) await pasa().catch(() => {}); if (!ventana && !s.electron.BrowserWindow.getAllWindows().length) app.quit() },
    aviso: () => { const d = datos(); return d.cosas.length ? frase(d, diaDe(), horaDe())[0] : '' },
    datos: () => { const d = datos(), r = d.recuperado; delete d.recuperado; return { datos: d, recuperado: r || null, fondo: { puede, si: fondo.si } } },
    /** Si los datos han cambiado por otro lado (un aviso marcado como hecho), no se pisan: se devuelven los buenos */
    guardar: ({ rev, datos: n }) => rev === datos().rev ? { datos: escribe(n) } : { choque: true, datos: datos() },
    fondo: si => enFila(async () => {
      if (!puede) throw s.error('Esto solo funciona en Windows.'); clearTimeout(espera); espera = null
      if (si) { const p = plan(); try { await lanza(p.guion) } catch { throw s.error('Windows no ha dejado activar los avisos con Folio cerrado.') } fondo = { si: true, puesto: p.firma } } else { try { await lanza(quitar()) } catch { throw s.error('Windows no ha dejado quitar los avisos. Prueba otra vez.') } fondo = { si: false, puesto: '' } }
      s.guardar('fondo', fondo); return { puede, si: fondo.si }
    }),
    /* el móvil */
    movil: movil.estado, conecta: movil.conecta, codigo: movil.codigo, desconecta: movil.desconecta, alDia: movil.alDia, colores: movil.colores,
    /* la ventana de avisos */
    avisos: () => cola, alto: n => coloca(Math.max(80, Math.min(900, +n || 0))),
    visto: ({ clave }) => quitaDe(clave),
    hecho: ({ clave }) => { const a = cola.find(x => x.clave === clave), c = a && cosa(a.id); if (c && !hecha(c, a.d)) { escribe({ ...datos(), cosas: datos().cosas.map(x => x === c ? { ...c, hecho: [...(c.hecho || []), a.d] } : x) }); s.avisar('cambio', D) } return quitaDe(clave) },
    luego: ({ clave, minutos }) => { const a = cola.find(x => x.clave === clave); if (a) { luego = [...luego.filter(x => x.clave !== clave), { ...a, cuando: ahora() + Math.max(1, Math.min(1440, +minutos || 10)) * 6e4 }]; s.guardar('luego', luego); programa() } return quitaDe(clave) },
    abrir: () => { s.abrirEnFolio([]); cola = []; ventana?.close() }
  }
}
