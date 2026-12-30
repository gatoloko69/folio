/* Mira en GitHub si hay una versión nueva, la baja al lado de la que está puesta y la cambia al cerrar Folio.
   Solo lee un archivo público: no manda nada del usuario ni de sus documentos. */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { execFile, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { masNueva, revisa, cambios, sueltas } from './reglas.mjs'

const PRUEBA = process.env.FOLIO_ACTUALIZAR // otra dirección de version.json: lo usan las pruebas
const ORIGEN = PRUEBA || 'https://github.com/gatoloko69/folio/releases/latest/download/version.json', DIA = 864e5
export default s => {
  const { app, net, shell, BrowserWindow } = s.electron, P = s.programa, N = path.join(P, '.nueva'), aqui = path.dirname(fileURLToPath(import.meta.url))
  const version = JSON.parse(fs.readFileSync(path.join(P, 'package.json'), 'utf8')).version, lee = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }
  // la carpeta donde se programa Folio no se toca
  const puede = (s.windows || !!PRUEBA) && !fs.existsSync(path.join(P, '.git')) && fs.existsSync(path.join(P, 'node_modules', 'electron', 'dist'))
  let datos = s.leer('estado', {}), bajando = null, armado = false
  const apunta = x => { datos = { ...datos, ...x }; s.guardar('estado', datos) }
  const nueva = () => datos.nueva && masNueva(datos.nueva.version, version) ? datos.nueva : null
  const lista = () => { const l = lee(path.join(N, 'lista.json')); return !!l && l.version === nueva()?.version }
  const estado = () => ({ version, puede, avisar: datos.avisar !== false, mirado: datos.mirado || 0, nueva: nueva() && { version: nueva().version, novedades: nueva().novedades.filter(n => masNueva(n.version, version)) }, lista: lista(), bajando: !!bajando, fallo: datos.fallo || null })

  const pide = async (url, signal) => { const r = await net.fetch(url, { signal, credentials: 'omit', cache: 'no-store', headers: { 'User-Agent': 'Folio' } }); if (!r.ok) throw Object.assign(new Error('respuesta ' + r.status), { status: r.status }); return r }
  const claro = e => e.user ? e : e.code === 'ENOSPC' ? s.error('No queda sitio en el disco. No se ha cambiado nada.') : ['EACCES', 'EPERM', 'EBUSY'].includes(e.code) ? s.error('Windows no deja escribir en la carpeta de Folio. No se ha cambiado nada.') : s.error('No se ha podido conectar con GitHub. Mira si tienes internet y vuelve a intentarlo.')
  async function mirar() {
    let m; try { const r = await pide(ORIGEN, AbortSignal.timeout(20000)); m = await r.json() } catch (e) { if (e.status === 404) { apunta({ mirado: Date.now() }); return estado() } throw claro(e.name === 'TimeoutError' ? new Error() : e) }
    if (!revisa(m, PRUEBA && new URL('.', PRUEBA).href)) throw s.error('La información de la versión nueva no es válida. No se ha cambiado nada.')
    apunta({ mirado: Date.now(), nueva: masNueva(m.version, version) ? m : null, ...(datos.fallo && datos.fallo !== m.version ? { fallo: null } : {}) }); s.avisar('cartel'); return estado()
  }

  /** Baja un archivo y comprueba su huella. Tres intentos */
  async function baja(url, f, tipo, huella, signal, va) {
    for (let i = 1; ; i++) {
      let h; try {
        const r = await pide(url, signal), total = +r.headers.get('content-length') || 0, suma = createHash(tipo); let n = 0; h = await fs.promises.open(f, 'w')
        for await (const b of r.body) { suma.update(b); await h.write(b); n += b.length; if (total) va(Math.min(1, n / total)) }
        await h.close(); h = null
        if (suma.digest('hex') !== huella) throw s.error('La descarga ha llegado mal. No se ha cambiado nada.')
        return
      } catch (e) { await h?.close().catch(() => {}); if (signal.aborted) throw Object.assign(new Error(), { name: 'AbortError' }); if (i >= 3 || e.code === 'ENOSPC') throw e; await new Promise(ok => setTimeout(ok, 800)) }
    }
  }
  /* rutas relativas: así da igual que el nombre de usuario lleve tildes */
  const abre = (f, en, quita) => new Promise((ok, no) => { const zip = f.endsWith('.zip'), [c, a] = s.windows ? [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', f, '-C', en, '--strip-components=' + quita]] : zip ? ['unzip', ['-q', '-o', f, '-d', en]] : ['tar', ['-xf', f, '-C', en, '--strip-components=' + quita]]; execFile(c, a, { cwd: N, windowsHide: true, timeout: 300000 }, e => e ? no(s.error('No se ha podido abrir lo descargado. No se ha cambiado nada.')) : ok()) })
  const puesta = p => p.ruta === 'node_modules/electron/dist' ? (() => { try { return fs.readFileSync(path.join(P, p.ruta, 'version'), 'utf8').trim().replace(/^v/, '') } catch { return null } })() : lee(path.join(P, p.ruta, 'package.json'))?.version
  async function bajar() {
    if (!puede) throw s.error('Esta copia de Folio no se puede actualizar sola.'); if (bajando) return estado(); const m = nueva(); if (!m) return estado(); if (lista()) return estado()
    if (!revisa(m, PRUEBA && new URL('.', PRUEBA).href)) throw s.error('La información de la versión nueva no es válida. No se ha cambiado nada.')
    bajando = new AbortController(); const { signal } = bajando, faltan = cambios(m.piezas, puesta), pesos = [3, ...faltan.map(p => p.sha256 ? 30 : 4)], todo = pesos.reduce((a, b) => a + b, 0)
    let hecho = 0, ultimo = 0; const va = (i, x) => { const t = Date.now(); if (t - ultimo > 150) { ultimo = t; s.avisar('va', { parte: (hecho + pesos[i] * x) / todo }) } }
    try {
      fs.rmSync(N, { recursive: true, force: true }); fs.mkdirSync(path.join(N, '_bajado'), { recursive: true })
      const coge = async (i, url, n, tipo, huella, en, quita) => { await baja(url, path.join(N, '_bajado', n), tipo, huella, signal, x => va(i, x)); fs.mkdirSync(path.join(N, en), { recursive: true }); await abre('_bajado/' + n, en, quita); fs.rmSync(path.join(N, '_bajado', n), { force: true }); if (signal.aborted) throw Object.assign(new Error(), { name: 'AbortError' }); hecho += pesos[i] }
      await coge(0, m.programa.url, 'folio.zip', 'sha256', m.programa.sha256, '.', 0)
      for (const [i, p] of faltan.entries()) await coge(i + 1, p.url, p.sha256 ? 'p.zip' : 'p.tgz', p.sha256 ? 'sha256' : 'sha512', p.sha256 || p.sha512, p.ruta, p.sha256 ? 0 : 1)
      const l = [...m.programa.archivos, ...sueltas(faltan.map(p => p.ruta))]; for (const f of l) if (!fs.existsSync(path.join(N, f))) throw s.error('A la descarga le falta algo. No se ha cambiado nada.')
      if (lee(path.join(N, 'package.json'))?.version !== m.version) throw s.error('La descarga no es de la versión que toca. No se ha cambiado nada.')
      fs.rmSync(path.join(N, '_bajado'), { recursive: true, force: true }); fs.writeFileSync(path.join(N, 'lista.json'), JSON.stringify({ version: m.version, cambios: l })) // lo último: si falta, no está entera
    } catch (e) { fs.rmSync(N, { recursive: true, force: true }); if (e.name === 'AbortError') { bajando = null; return { ...estado(), parada: true } } throw claro(e) } finally { bajando = null }
    s.avisar('cartel'); return estado()
  }

  /** Cierra Folio como siempre, preguntando por lo que no esté guardado. El cambio lo hace aplicar.ps1 cuando ya no queda nada abierto */
  function aplicar() {
    if (!lista()) throw s.error('Primero hay que descargar la versión nueva.')
    if (!armado) {
      armado = true
      app.once('quit', () => {
        const d = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-cambio-')), f = path.join(d, 'aplicar.ps1'); fs.copyFileSync(path.join(aqui, 'aplicar.ps1'), f) // fuera de Folio, porque su carpeta va a cambiar
        const env = { ...process.env, FOLIO_CAMBIO: f, FOLIO_CARPETA: P, FOLIO_PROCESO: String(process.pid) }
        if (process.env.FOLIO_ACTUALIZAR_ORDEN) return fs.writeFileSync(process.env.FOLIO_ACTUALIZAR_ORDEN, JSON.stringify([f, P, env.FOLIO_PROCESO]))
        // con «start», porque PowerShell no arranca suelto si no tiene consola. Las rutas van aparte, sin juntarlas en la orden
        spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"start "Folio" /min powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "%FOLIO_CAMBIO%""'], { cwd: d, env, detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref()
      })
    }
    const w = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/ui/index.html')); w.once('closed', () => app.quit()); w.close()
  }

  /** Lo que puso el instalador: el número que enseña Windows y los accesos, que con esta marca se pueden anclar a la barra */
  function repasa() {
    const f = path.join(P, 'instalado.json'), i = lee(f); if (!i || !s.windows || i.version === version) return
    const menu = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Folio.lnk')
    for (const l of [menu, path.join(app.getPath('desktop'), 'Folio.lnk')]) try { if (fs.existsSync(l) && shell.readShortcutLink(l).target.toLowerCase() === process.execPath.toLowerCase()) shell.writeShortcutLink(l, 'update', { target: process.execPath, appUserModelId: 'es.folio.pdf' }) } catch {}
    execFile('reg.exe', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Folio', '/v', 'DisplayVersion', '/d', version, '/f'], { windowsHide: true }, () => {})
    fs.writeFileSync(f, JSON.stringify({ ...i, version }))
  }
  return {
    estado, mirar, bajar, aplicar, parar: () => { bajando?.abort() },
    avisos: si => { apunta({ avisar: !!si }); return estado() },
    luego: () => { apunta({ luego: { version: nueva()?.version, hasta: Date.now() + 3 * DIA } }) },
    /** La tira del inicio */
    cartel: () => {
      const n = nueva(); if (!puede || !n || datos.avisar === false || datos.fallo === n.version || (datos.luego?.version === n.version && datos.luego.hasta > Date.now())) return null
      return { titulo: `Hay una versión nueva de Folio: la ${n.version.replace(/\.0$/, '')}`, texto: lista() ? 'Ya está descargada. Falta cerrar y abrir.' : n.novedades[0]?.puntos[0] || '', boton: lista() ? 'Terminar' : 'Ver qué trae' }
    },
    arrancar: () => {
      if (!puede) return
      fs.rmSync(path.join(P, '.probando'), { force: true }) // le dice a aplicar.ps1 que esta versión abre bien
      const mal = lee(path.join(P, '.fallo')); if (mal) { fs.rmSync(path.join(P, '.fallo'), { force: true }); apunta({ fallo: mal.version }); setTimeout(() => s.avisar('fallo'), 1500) }
      try { repasa() } catch (e) { console.error(e) }
      if (datos.avisar !== false && Date.now() - (datos.mirado || 0) > DIA * 0.8) setTimeout(() => { if (datos.avisar !== false) mirar().catch(() => {}) }, PRUEBA ? 200 : 8000).unref?.() // sin internet no molesta: ya lo mirará otro día
    }
  }
}
