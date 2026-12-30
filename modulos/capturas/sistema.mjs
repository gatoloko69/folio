/* Hacer la foto de la pantalla, llevarla de una ventana a otra, guardarla, y el atajo de Windows */
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { atajo, teclasDe, nombre } from './atajos.js'
export default s => {
  const { app, shell, screen, clipboard, nativeImage, desktopCapturer, BrowserWindow, ClipboardItem } = s.electron, PRUEBA = process.env.FOLIO_MENU, puede = s.windows || !!PRUEBA, hechas = new Set(), espera = ms => new Promise(ok => setTimeout(ok, ms))

  /* ---------- hacer la captura ---------- */
  let toma = null, N = 0; const recortes = new Map()
  /** Tamaño real en píxeles: Windows puede tener la pantalla al 125 % o al 150 % */
  const real = d => { const r = screen.dipToScreenRect?.(null, d.bounds); return r ? { width: r.width, height: r.height } : { width: Math.round(d.bounds.width * d.scaleFactor), height: Math.round(d.bounds.height * d.scaleFactor) } }
  async function fotografia() {
    const l = [], todas = screen.getAllDisplays(), fuentes = new Map()
    for (const [i, d] of todas.entries()) {
      const t = real(d), k = t.width + 'x' + t.height; if (!fuentes.has(k)) fuentes.set(k, await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: t }))
      const f = fuentes.get(k), img = (f.find(x => x.display_id === String(d.id)) || (f.length === todas.length ? f[i] : null))?.thumbnail; if (img && !img.isEmpty()) l.push({ d, img })
    }
    if (!l.length) throw s.error('Windows no ha dejado hacer la captura.'); return l
  }
  const VELO = { frame: false, titleBarStyle: 'default', titleBarOverlay: false, resizable: false, movable: false, minimizable: false, skipTaskbar: true, alwaysOnTop: true, enableLargerThanScreen: true, hasShadow: false, thickFrame: false, roundedCorners: false, minWidth: 0, minHeight: 0, backgroundColor: '#000000', title: 'Captura' }
  /** Congela la pantalla y pone encima una ventana por monitor para elegir el trozo */
  async function tomar({ segundos = 0, apartar = false, texto = false } = {}) {
    if (toma) return false
    const t = toma = { texto, velos: new Map(), folio: apartar ? BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows().find(w => w.isVisible()) : null }
    try {
      if (t.folio) { t.folio.hide(); await espera(350) } if (segundos) await espera(Math.min(10, segundos) * 1000)
      for (const { d, img } of await fotografia()) {
        const k = 'p' + ++N, w = s.ventana('zona', [k], { ventana: { ...VELO, ...d.bounds }, espera: true }); t.velos.set(k, { w, d, img }); w.setBounds(d.bounds); w.setAlwaysOnTop(true, 'screen-saver'); w.on('closed', () => { if (toma === t) acaba() })
      }
      return true
    } catch (e) { acaba(); throw e }
  }
  function acaba() { const t = toma; toma = null; if (!t) return; for (const { w } of t.velos.values()) if (!w.isDestroyed()) w.destroy(); if (t.folio && !t.folio.isDestroyed()) t.folio.showInactive() }
  const velo = k => { const v = toma?.velos.get(k); if (!v) throw s.error('Esa captura ya no está.'); return v }
  const crudo = img => ({ ...img.getSize(), datos: img.toBitmap() })
  function recorta(v, r) {
    const { width: W, height: H } = v.img.getSize(), x = Math.min(W - 1, Math.max(0, Math.round(r.x * W))), y = Math.min(H - 1, Math.max(0, Math.round(r.y * H))), width = Math.max(1, Math.min(W - x, Math.round(r.w * W))), height = Math.max(1, Math.min(H - y, Math.round(r.h * H)))
    const k = 'r' + ++N, escala = W / v.d.bounds.width, a = v.d.workArea, w = Math.min(a.width, Math.max(720, Math.min(Math.round(a.width * 0.86), Math.round(width / escala) + 64))), h = Math.min(a.height, Math.max(460, Math.min(Math.round(a.height * 0.88), Math.round(height / escala) + 190)))
    recortes.set(k, { img: v.img.crop({ x, y, width, height }), escala })
    const e = s.ventana(toma.texto ? 'texto' : 'editar', [k], { ventana: { width: w, height: h, x: a.x + Math.round((a.width - w) / 2), y: a.y + Math.round((a.height - h) / 2), minWidth: 640, minHeight: 420, maximizable: true, title: 'Captura - Folio' } }); e.on('closed', () => recortes.delete(k)); acaba(); if (!e.isDestroyed()) e.moveTop()
  }

  /* ---------- guardar ---------- */
  const carpeta = () => s.leer('ajustes', {}).carpeta || path.join(app.getPath('pictures'), 'Capturas de Folio')
  const falla = e => s.error(e.code === 'ENOSPC' ? 'No queda sitio en el disco.' : ['ENOENT', 'ENOTDIR'].includes(e.code) ? 'La carpeta de las capturas ya no está. Elige otra en el módulo Capturas.' : ['EPERM', 'EACCES', 'EROFS', 'EBUSY'].includes(e.code) ? 'Windows no deja guardar en la carpeta de las capturas. Elige otra en el módulo Capturas.' : e.message)

  /* ---------- el atajo: un acceso directo con teclas en el menú Inicio. Lo atiende Windows, así que no queda nada en marcha ---------- */
  const lnk = path.join(PRUEBA || path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), 'Folio - Capturar pantalla.lnk')
  const quiere = () => ({ target: process.execPath, args: `"${s.programa}" --folio=capturas:recortar`, cwd: s.programa, icon: path.join(s.programa, 'assets', 'folio2.ico'), iconIndex: 0, description: 'Recortar la pantalla con Folio', appUserModelId: 'es.folio.pdf' })
  const lee = () => { try { return PRUEBA ? JSON.parse(fs.readFileSync(lnk, 'utf8')) : { ...shell.readShortcutLink(lnk), clave: teclasDe(fs.readFileSync(lnk)) } } catch { return null } }
  const nuestro = l => !!l?.args?.includes('--folio=capturas:recortar')
  const PS = "$ErrorActionPreference='Stop';$l=(New-Object -ComObject WScript.Shell).CreateShortcut($env:FOLIO_LNK);$l.Hotkey=$env:FOLIO_TECLAS;$l.Save()"
  async function escribe(clave) {
    const a = atajo(clave); if (!a) throw s.error('No existe ese atajo.'); const antes = lee(); if (!nuestro(antes) && fs.existsSync(lnk)) throw s.error('Ya hay otro acceso con ese nombre en el menú Inicio.')
    if (PRUEBA) return fs.writeFileSync(lnk, JSON.stringify({ ...quiere(), clave }))
    try {
      if (!shell.writeShortcutLink(lnk, antes ? 'replace' : 'create', quiere())) throw 0
      await new Promise((ok, no) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PS], { env: { ...process.env, FOLIO_LNK: lnk, FOLIO_TECLAS: a.win }, timeout: 30000, windowsHide: true }, e => e ? no(e) : ok()))
      if (lee()?.clave !== clave) throw 0
    } catch { if (!antes) fs.rmSync(lnk, { force: true }); throw s.error('Windows no ha dejado poner el atajo.') } // sin teclas no sirve de nada
  }
  const estado = () => { const l = puede ? lee() : null; return { puede, atajo: nuestro(l) ? l.clave || null : null, carpeta: carpeta() } }
  return {
    orden: ({ orden }) => { if (orden === 'recortar') return tomar() },
    leer: b => s.leerTexto(b),
    tomar: a => tomar({ segundos: +a?.segundos || 0, texto: !!a?.texto, apartar: true }),
    /* las ventanas de elegir */
    pantalla: k => crudo(velo(k).img),
    asoma: k => { const { w } = velo(k); w.setOpacity(0); w.show() },
    /** Ya está pintada: se ve de golpe, sin parpadeo. Manda el teclado la del monitor donde está el ratón */
    lista: k => { const { w, d } = velo(k); w.setOpacity(1); if (screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id === d.id) w.focus() },
    elegir: ({ k, ...r }) => recorta(velo(k), r),
    entera: () => { const id = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id, l = [...toma?.velos.values() || []]; if (l.length) recorta(l.find(v => v.d.id === id) || l[0], { x: 0, y: 0, w: 1, h: 1 }) },
    dejar: () => acaba(),
    /* la ventana de señalar */
    recorte: k => { const r = recortes.get(k); if (!r) throw s.error('Esa captura ya no está.'); return { ...crudo(r.img), escala: r.escala } },
    /** El portapapeles cambió en Electron 45. Quien no haya vuelto a hacer «npm install» sigue con el de antes */
    async copiar(b) { if (clipboard.writeImage) return clipboard.writeImage(nativeImage.createFromBuffer(Buffer.from(b))); await clipboard.write([new ClipboardItem({ 'image/png': new Blob([b], { type: 'image/png' }) })]) },
    copiarTexto: t => clipboard.writeText(String(t)),
    /** Nunca pisa otra: si el nombre está cogido, añade (2), (3)... */
    async guardar(b) {
      const d = carpeta(), n = nombre()
      try { await fs.promises.mkdir(d, { recursive: true }); for (let i = 1; ; i++) { const f = path.join(d, `${n}${i > 1 ? ` (${i})` : ''}.png`); try { await fs.promises.writeFile(f, b, { flag: 'wx' }) } catch (e) { if (e.code === 'EEXIST') continue; if (e.code !== 'ENOENT') fs.rmSync(f, { force: true }); throw e } hechas.add(f); return { ruta: f, carpeta: path.basename(d) } } } catch (e) { throw falla(e) }
    },
    ensenar: f => { if (hechas.has(f)) shell.showItemInFolder(f) },
    /* el módulo */
    async estado() { try { const l = puede ? lee() : null, q = quiere(); if (nuestro(l) && l.clave && (l.args !== q.args || l.target.toLowerCase() !== q.target.toLowerCase() || l.icon !== q.icon)) await escribe(l.clave) } catch {} return estado() }, // si has movido la carpeta de Folio, el atajo apuntaría al sitio de antes
    async ponerAtajo(clave) { if (!puede) throw s.error('El atajo solo funciona en Windows.'); if (clave) await escribe(clave); else if (nuestro(lee())) fs.rmSync(lnk, { force: true }); return estado() },
    async cambiarCarpeta() { const c = await s.elegirCarpeta('Dónde guardar las capturas'); if (c) s.guardar('ajustes', { ...s.leer('ajustes', {}), carpeta: c }); return estado() },
    async abrirCarpeta() { try { fs.mkdirSync(carpeta(), { recursive: true }) } catch (e) { throw falla(e) } await shell.openPath(carpeta()) }
  }
}
