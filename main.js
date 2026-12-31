const { app, BrowserWindow, ipcMain, dialog, shell, Menu, protocol, net, nativeTheme, session } = require('electron')
const { pathToFileURL } = require('node:url')
const { Worker } = require('node:worker_threads')
const { execFile } = require('node:child_process')
const { createHash } = require('node:crypto')
const path = require('node:path'), fs = require('node:fs'), os = require('node:os')
const { scanFonts } = require('./src/fonts.js'), { escribe, guarda, copia } = require('./src/copias.js')

/* La interfaz se sirve por un esquema propio, limitado a los archivos que necesita */
protocol.registerSchemesAsPrivileged([{ scheme: 'folio', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
const SERVED = ['ui', 'assets', 'node_modules/superdoc/dist-cdn', 'node_modules/@superdoc/docx-engine/dist-cdn'].map(d => path.join(__dirname, d) + path.sep)
/* Cada carpeta de modulos/ es un módulo. FOLIO_MODULOS añade otra carpeta: la usan las pruebas */
const MODS = [path.join(__dirname, 'modulos'), process.env.FOLIO_MODULOS].filter(Boolean), MOD_ID = /^[a-z][a-z0-9-]{1,30}$/
const modDir = id => { const d = MOD_ID.test(id) && MODS.map(m => path.join(m, id)).find(d => fs.existsSync(path.join(d, 'modulo.json'))); if (!d) throw new Error('No existe ese módulo.'); return d }
const serve = r => {
  const m = /^\/modulos\/([^/]+)\/(.+\.(?:js|css|json|svg|png|jpg|woff2|webm))$/.exec(decodeURIComponent(new URL(r.url).pathname))
  if (m) { try { const d = modDir(m[1]), f = path.normalize(path.join(d, m[2])); if (f.startsWith(d + path.sep) && fs.existsSync(f)) return net.fetch(pathToFileURL(f).href) } catch {} return new Response('', { status: 404 }) }
  if (new URL(r.url).pathname === '/user/fondo') return fs.existsSync(U('fondo.jpg')) ? net.fetch(pathToFileURL(U('fondo.jpg')).href) : new Response('', { status: 404 })
  const f = path.normalize(path.join(__dirname, decodeURIComponent(new URL(r.url).pathname)))
  return SERVED.some(d => f.startsWith(d)) ? net.fetch(pathToFileURL(f).href) : new Response('', { status: 404 })
}
if (process.env.FOLIO_DATA) app.setPath('userData', process.env.FOLIO_DATA)
if (!app.requestSingleInstanceLock()) app.quit()
app.commandLine.appendSwitch('lang', 'es-ES')
app.commandLine.appendSwitch('js-flags', '--expose-gc') // para devolver la memoria al cerrar un Word o un Excel (tidy, en ui/app.js)
app.setAppUserModelId('es.folio.pdf')
const A = (...p) => path.join(__dirname, 'assets', ...p)
const ICONO = A(process.platform === 'win32' ? 'folio2.ico' : 'icon.png')
const U = (...p) => path.join(app.getPath('userData'), ...p)
const TMP = path.join(os.tmpdir(), 'folio-' + process.pid)
// un fallo suelto no debe cerrar el programa con documentos sin guardar
process.on('uncaughtException', e => { try { fs.appendFileSync(U('errores.log'), new Date().toISOString() + ' ' + (e?.stack || e) + '\n') } catch {} })
// el material translúcido de la ventana existe desde Windows 11 22H2
const CAN_WIN = process.platform === 'win32' && +os.release().split('.')[2] >= 22621
const theme = () => readJson('theme.json', {}), oyenTema = new Set()
const wantsWin = t => CAN_WIN && t.theme?.bg?.type === 'win'
const dress = t => {
  const m = t.theme?.mode; nativeTheme.themeSource = m === 'dark' ? 'dark' : m === 'auto' ? 'system' : 'light'
  if (!win) return
  const z = Math.max(0.7, Math.min(1.6, (t.theme?.zoom || 100) / 100)); if (Math.abs(win.webContents.getZoomFactor() - z) > 0.001) win.webContents.setZoomFactor(z)
  if (process.platform === 'win32' && /^#[0-9a-f]{6}$/i.test(t.symbol || '')) win.setTitleBarOverlay({ color: '#00000000', symbolColor: t.symbol, height: Math.round(43 * z) })
  if (CAN_WIN) { const g = wantsWin(t); if (g !== dress.g) { dress.g = g; win.setBackgroundMaterial(g ? 'acrylic' : 'none'); win.setBackgroundColor(g ? '#00000000' : '#e6ecea') } }
}
let win, okClose = false, queue = [], ready = false

/* motor en segundo plano */
let worker, nacido = false, rid = 0
const waiting = new Map()
function startEngine() {
  nacido = true
  worker = new Worker(path.join(__dirname, 'src', 'engine.mjs'), { stdout: true, stderr: true, resourceLimits: { maxOldGenerationSizeMb: 4096 } })
  worker.on('message', m => { const w = waiting.get(m.rid); waiting.delete(m.rid); m.error ? w?.no(Object.assign(new Error(m.error.message), m.error)) : w?.ok(m.result) })
  const mine = worker, dead = e => { if (worker !== mine) return; for (const w of waiting.values()) w.no(e); waiting.clear(); worker = null }
  worker.on('error', e => { try { fs.appendFileSync(U('errores.log'), new Date().toISOString() + ' motor ' + e.stack + '\n') } catch {} dead(new Error('el motor de PDF se ha detenido. Guarda lo que tengas en Word y vuelve a abrir Folio.')) })
  worker.on('exit', () => dead(new Error('el motor de PDF se ha cerrado.')))
}
const engine = (method, args) => new Promise((ok, no) => { if (!worker) return no(new Error('el motor de PDF no está en marcha. Vuelve a abrir Folio.')); const id = ++rid; waiting.set(id, { ok, no }); worker.postMessage({ rid: id, method, args }) })

/** Para los módulos: arranca el motor si aún no hacía falta */
const motor = (method, args) => { if (!nacido) startEngine(); return engine(method, args) }

const isDoc = f => /\.(pdf|docx?|odt|rtf|txt|xls[xm]?|csv|ods|pptx?|jpe?g|jfif|png|webp|avif|hei[cf]|gif|bmp|tiff?|foliofoto)$/i.test(f)
const argvFiles = a => a.slice(1).filter(f => !f.startsWith('-') && isDoc(f) && fs.existsSync(f)).map(f => path.resolve(f))
const sendOpen = files => { if (!files.length) return; ready ? win.webContents.send('open-files', files) : queue.push(...files) }

/* Ventana pequeña de un módulo: --folio=modulo:orden y los archivos. Así llega el botón derecho de Windows, sin abrir Folio entero */
const minis = new Map(), MINI = ['mini', 'modulo'] // lo único que puede pedir
const argvOrden = a => { const m = a.map(x => /^--folio=([a-z][a-z0-9-]{1,30}):([a-z]{2,20})$/.exec(x)).find(Boolean); return m && { id: m[1], orden: m[2], archivos: a.slice(1).filter(f => !f.startsWith('-') && path.isAbsolute(f) && path.resolve(f) !== __dirname && fs.existsSync(f)) } }
/* Con "mini": "sistema", la orden la recibe primero la función orden() de su sistema.mjs, que abre las ventanas que quiera con s.ventana(). «mas»: { ventana: opciones de BrowserWindow, espera: true si la enseña el módulo } */
function abreMini(o, mas) {
  const m = modList().find(m => m.id === o.id && m.mini); if (!m) return false
  if (m.mini === 'sistema' && !mas) { modCall(o.id, 'orden', o).catch(e => { dialog.showErrorBox('Folio', e.message); if (!BrowserWindow.getAllWindows().length) app.quit() }); return true }
  const t = theme(), z = Math.max(0.7, Math.min(1.6, (t.theme?.zoom || 100) / 100)), w = new BrowserWindow({
    width: Math.round(500 * z), height: Math.round(600 * z), minWidth: 400, minHeight: 420, show: false, maximizable: false, fullscreenable: false, title: 'Folio', icon: ICONO, backgroundColor: '#e6ecea',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: /^#[0-9a-f]{6}$/i.test(t.symbol || '') ? t.symbol : '#17211d', height: Math.round(43 * z) },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }, ...mas?.ventana
  }), id = w.webContents.id
  minis.set(id, o); w.on('closed', () => minis.delete(id)); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault())
  w.once('ready-to-show', () => { w.webContents.setZoomFactor(z); if (!mas?.espera) { w.show(); w.focus() } }); w.loadURL('folio://app/ui/mini.html'); return w
}
/** Trae la ventana de siempre, o la crea si solo había una pequeña */
function abreFolio(files = []) { if (!win) { queue.push(...files); if (!nacido) startEngine(); return createWindow() } if (win.isMinimized()) win.restore(); win.focus(); sendOpen(files) }

function createWindow() {
  const st = readJson('window.json', { width: 1320, height: 860 })
  win = new BrowserWindow({
    width: st.width, height: st.height, minWidth: 940, minHeight: 600, show: false, ...(wantsWin(theme()) ? { backgroundColor: '#00000000', backgroundMaterial: 'acrylic' } : { backgroundColor: '#e6ecea' }), title: 'Folio',
    icon: ICONO, titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#17211d', height: 43 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }
  })
  if (st.max) win.maximize()
  win.webContents.session.setSpellCheckerLanguages?.(['es-ES'])
  win.loadURL('folio://app/ui/index.html')
  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.on('close', e => {
    if (okClose) { writeJson('window.json', { ...win.getNormalBounds(), max: win.isMaximized() }); return }
    e.preventDefault(); win.webContents.send('closing')
  })
  win.on('closed', () => { win = null; ready = okClose = false }) // puede quedar abierta una ventana pequeña
}
function readJson(f, d) { try { return JSON.parse(fs.readFileSync(U(f), 'utf8')) } catch { return d } }
function writeJson(f, v) { fs.mkdirSync(U(), { recursive: true }); escribe(U(f), JSON.stringify(v)) }

app.on('second-instance', (_, argv) => { if (!app.isReady()) return; const o = argvOrden(argv); if (!o || !abreMini(o)) abreFolio(argvFiles(argv)) })
app.whenReady().then(() => { protocol.handle('folio', serve);
  // sesión aparte: el zoom de la ventana se comparte por origen y cambiaría el tamaño del PDF
  session.fromPartition('pdf').protocol.handle('folio', serve); dress(theme()); fs.mkdirSync(TMP, { recursive: true }); Menu.setApplicationMenu(null)
  const o = argvOrden(process.argv); if (!o || !abreMini(o)) abreFolio(argvFiles(process.argv).filter(f => f !== __dirname)) })
app.on('window-all-closed', () => app.quit())
app.on('quit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }) } catch {} })

/* Word, Excel y PowerPoint a PDF */
const run = (cmd, args, env) => new Promise((ok, no) => execFile(cmd, args, { env: { ...process.env, ...env }, timeout: 180000, windowsHide: true }, e => e ? no(e) : ok()))
const findLO = () => process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(p => path.join(p, 'LibreOffice', 'program', 'soffice.exe')).find(f => fs.existsSync(f))
    : process.env.FOLIO_NO_LO ? null : 'soffice'
async function officeToPdf(file) {
  const ext = path.extname(file).toLowerCase(), base = path.basename(file, path.extname(file))
  const dir = fs.mkdtempSync(path.join(TMP, 'o-')), out = path.join(dir, base + '.pdf')
  const done = () => fs.existsSync(out) && fs.statSync(out).size > 0
  if (process.platform === 'win32') {
    const kind = /\.xlsx?$/.test(ext) ? 'Excel' : /\.pptx?$/.test(ext) ? 'PowerPoint' : 'Word'
    const ps = {
      Word: "$a=New-Object -ComObject Word.Application;try{$a.Visible=$false;$a.DisplayAlerts=0;$a.AutomationSecurity=3;$d=$a.Documents.Open($env:FOLIO_IN,$false,$true);$d.ExportAsFixedFormat($env:FOLIO_OUT,17);$d.Close(0)}finally{$a.Quit()}",
      Excel: "$a=New-Object -ComObject Excel.Application;try{$a.Visible=$false;$a.DisplayAlerts=$false;$a.AutomationSecurity=3;$d=$a.Workbooks.Open($env:FOLIO_IN,0,$true);$d.ExportAsFixedFormat(0,$env:FOLIO_OUT);$d.Close($false)}finally{$a.Quit()}",
      PowerPoint: "$a=New-Object -ComObject PowerPoint.Application;try{$a.AutomationSecurity=3;$d=$a.Presentations.Open($env:FOLIO_IN,-1,0,0);$d.SaveAs($env:FOLIO_OUT,32);$d.Close()}finally{$a.Quit()}"
    }[kind]
    try { await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';" + ps], { FOLIO_IN: file, FOLIO_OUT: out }); if (done()) return { path: out, how: kind } } catch {}
  }
  const lo = findLO()
  if (lo) try { await run(lo, ['--headless', '--convert-to', 'pdf', '--outdir', dir, file]); if (done()) return { path: out, how: 'LibreOffice' } } catch {}
  if (ext === '.docx' || ext === '.txt') { fs.writeFileSync(out, await docPdf(await toEditable(file))); return { path: out, how: 'Folio' } }
  throw Object.assign(new Error(`Para convertir archivos ${ext} hace falta tener instalado Microsoft Office o LibreOffice en este ordenador. Los .docx y .txt sí funcionan sin ellos.`), { user: true })
}
/** Pinta el documento con el mismo motor del editor y lo imprime a PDF: sale igual que en pantalla */
async function docPdf(bytes, name = '') {
  const w = new BrowserWindow({ show: false, width: 1200, height: 900, webPreferences: { partition: 'pdf', sandbox: true, backgroundThrottling: false, offscreen: true } })
  let stop
  const late = new Promise((_, no) => { stop = setTimeout(() => no(new Error('el documento ha tardado demasiado en convertirse.')), 180000) })
  try {
    await w.loadURL('folio://app/ui/doc.html?print')
    const js = c => w.webContents.executeJavaScript(c)
    const pages = await Promise.race([late, js(`(async () => {
      while (!window.FolioReady) await new Promise(r => setTimeout(r, 30))
      const b = Uint8Array.from(atob('${Buffer.from(bytes).toString('base64')}'), c => c.charCodeAt(0))
      await FolioDoc.open(b, 'documento.docx')
      document.title = ${JSON.stringify(name)}
      await document.fonts.ready
      let last = '', same = 0
      while (same < 4) { await new Promise(r => setTimeout(r, 150)); const now = document.querySelectorAll('.ts-page').length + ':' + document.querySelector('#ed').scrollHeight; same = now === last && !now.startsWith('0:') ? same + 1 : 0; last = now }
      await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r })))
      return PrintLayout()
    })()`)])
    const p = pages[0]
    return await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 }, pageSize: { width: p.w / 96, height: p.h / 96 } })
  } finally { clearTimeout(stop); w.destroy() }
}
/** .doc, .odt, .rtf y .txt a .docx para poder editarlos */
async function toEditable(file) {
  const ext = path.extname(file).toLowerCase()
  if (ext === '.docx') return fs.readFileSync(file)
  if (ext === '.txt') {
    const X = require('docx'), b = fs.readFileSync(file); let t = b.toString('utf8'); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(b)
    return X.Packer.toBuffer(new X.Document({ styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } }, sections: [{ properties: { page: { size: { width: 11906, height: 16838 } } }, children: t.replace(/^\ufeff/, '').split(/\r?\n/).map(l => new X.Paragraph(l.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''))) }] }))
  }
  const dir = fs.mkdtempSync(path.join(TMP, 'e-')), out = path.join(dir, path.basename(file, path.extname(file)) + '.docx'), done = () => fs.existsSync(out) && fs.statSync(out).size > 0
  if (process.platform === 'win32') try {
    await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';$a=New-Object -ComObject Word.Application;try{$a.Visible=$false;$a.DisplayAlerts=0;$a.AutomationSecurity=3;$d=$a.Documents.Open($env:FOLIO_IN,$false,$true);$d.SaveAs2($env:FOLIO_OUT,16);$d.Close(0)}finally{$a.Quit()}"], { FOLIO_IN: file, FOLIO_OUT: out }); if (done()) return fs.readFileSync(out)
  } catch {}
  const lo = findLO(); if (lo) try { await run(lo, ['--headless', '--convert-to', 'docx', '--outdir', dir, file]); if (done()) return fs.readFileSync(out) } catch {}
  throw Object.assign(new Error(`Para abrir archivos ${ext} hace falta tener instalado Word o LibreOffice. Guárdalo como .docx y Folio lo abrirá sin ellos.`), { user: true })
}

/** .xls y .ods a .xlsx con el Excel o el LibreOffice del ordenador */
async function toXlsx(file) {
  const ext = path.extname(file).toLowerCase(), dir = fs.mkdtempSync(path.join(TMP, 'x-')), out = path.join(dir, path.basename(file, path.extname(file)) + '.xlsx'), done = () => fs.existsSync(out) && fs.statSync(out).size > 0
  if (process.platform === 'win32') try { await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';$a=New-Object -ComObject Excel.Application;try{$a.Visible=$false;$a.DisplayAlerts=$false;$a.AutomationSecurity=3;$d=$a.Workbooks.Open($env:FOLIO_IN,0,$true);$d.SaveAs($env:FOLIO_OUT,51);$d.Close($false)}finally{$a.Quit()}"], { FOLIO_IN: file, FOLIO_OUT: out }); if (done()) return fs.readFileSync(out) } catch {}
  const lo = findLO(); if (lo) try { await run(lo, ['--headless', '--convert-to', 'xlsx', '--outdir', dir, file]); if (done()) return fs.readFileSync(out) } catch {}
  throw Object.assign(new Error(`Para abrir archivos ${ext} hace falta tener instalado Excel o LibreOffice. Guárdalo como .xlsx y Folio lo abrirá sin ellos.`), { user: true })
}
/** Página propia, sin programas ni recursos de fuera, a PDF */
async function htmlPdf(html, { landscape } = {}) {
  const w = new BrowserWindow({ show: false, webPreferences: { partition: 'pdf', sandbox: true, javascript: false, offscreen: true } }), f = path.join(fs.mkdtempSync(path.join(TMP, 'h-')), 'p.html')
  try { fs.writeFileSync(f, `<!doctype html><html lang="es"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">${html}</html>`); await w.loadFile(f); return await w.webContents.printToPDF({ printBackground: true, landscape: !!landscape, pageSize: 'A4', preferCSSPageSize: false, margins: { top: 0.45, bottom: 0.45, left: 0.45, right: 0.45 }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#666"><span class="pageNumber"></span> de <span class="totalPages"></span></div>' }) } finally { w.destroy() }
}

/* OCR sin conexión */
let lector = null, lecturas = 0, descanso, cancelOcr = false
/** Un minuto sin leer nada y se cierra, para devolver su memoria */
async function conLector(fn) {
  clearTimeout(descanso); lecturas++
  try { lector ||= require('tesseract.js').createWorker(['spa', 'eng'], 1, { langPath: A('tess'), gzip: true, cacheMethod: 'none', errorHandler: e => console.error(e) }); lector.catch(() => { lector = null }); return await fn(await lector) }
  finally { if (!--lecturas) { descanso = setTimeout(() => { const l = lector; lector = null; l?.then(w => w.terminate()).catch(() => {}) }, 60000); descanso.unref() } }
}
/** Lo que pone en una imagen, renglón a renglón. Lo que no se lee con un mínimo de seguridad se deja fuera si es muy corto: suelen ser iconos. Una palabra dudosa se deja, porque su falta no se vería. Al final se corrigen tres tropiezos del lector que se repiten */
const arregla = t => t.replace(/\bn[*"](?=\s?\d)/g, 'nº').replace(/\balas (?=\d)/g, 'a las ').replace(/([\w.-]+) ?Q([a-z0-9-]+\.(?:es|com|org|net|eu|cat|gal|info)\b)/g, '$1@$2')
const leerTexto = imagen => conLector(async w => {
  const { data } = await w.recognize(Buffer.from(imagen), {}, { blocks: true }), partes = [], renglones = []; let suma = 0, n = 0
  for (const b of data.blocks || []) for (const q of b.paragraphs) {
    const l = q.lines.map(l => { const p = l.words.filter(x => x.text.trim() && (x.confidence > 35 || /[\p{L}\p{N}]{3}/u.test(x.text))); for (const x of p) { suma += x.confidence * x.text.length; n += x.text.length } const t = p.map(x => x.text).join(' ').replace(/^[|¦\s]+|[|¦\s]+$/g, ''); renglones.push({ texto: arregla(t), palabras: p.map(x => x.bbox), caja: l.bbox }); return t }).filter(t => /[\p{L}\p{N}]/u.test(t)); if (l.length) partes.push(l.join('\n'))
  }
  return { texto: arregla(partes.join('\n')), renglones, letras: n, confianza: n ? suma / n : 0 }
})
const ocr = (a, tell) => conLector(w => reconoce(w, a, tell))
async function reconoce(ocrWorker, { id, pages, escalas }, tell) {
  cancelOcr = false
  let words = 0, done = 0
  for (const p of pages) {
    if (cancelOcr) break
    tell({ done, total: pages.length })
    const scale = escalas?.[p] || 300 / 72, png = await engine('png', { id, page: p, scale })
    const { data } = await ocrWorker.recognize(Buffer.from(png), {}, { blocks: true })
    const list = []
    for (const b of data.blocks || []) for (const q of b.paragraphs) for (const l of q.lines) {
      const size = Math.max(8, (l.rowAttributes?.rowHeight || l.bbox.y1 - l.bbox.y0) * 1.08)
      for (const w of l.words) if (w.text.trim() && w.confidence > 30) {
        const t = (w.bbox.x0 - l.baseline.x0) / Math.max(1, l.baseline.x1 - l.baseline.x0)
        list.push({ t: w.text, x0: w.bbox.x0, x1: w.bbox.x1, size, base: l.baseline.y0 + t * (l.baseline.y1 - l.baseline.y0) })
      }
    }
    if (list.length) await engine('ocrPage', { id, page: p, words: list, scale })
    words += list.length; done++
  }
  return { words, done, cancelled: cancelOcr }
}

async function print({ id, count, name }) {
  const dir = fs.mkdtempSync(path.join(TMP, 'p-')); let body = ''
  const info = await engine('info', { id })
  for (let i = 0; i < count; i++) {
    fs.writeFileSync(path.join(dir, i + '.png'), await engine('png', { id, page: i, scale: 200 / 72 }))
    body += `<div><img src="${i}.png"${info.pages[i].w > info.pages[i].h ? ' class="l"' : ''}></div>`
  }
  fs.writeFileSync(path.join(dir, 'p.html'), `<!doctype html><meta charset="utf-8"><title>${name.replace(/[<&]/g, '')}</title><style>@page{margin:0}html,body{margin:0}div{height:100vh;display:flex;align-items:center;justify-content:center;break-after:page;overflow:hidden}div:last-child{break-after:auto}img{max-width:100vw;max-height:100vh;width:100vw;object-fit:contain}img.l{width:100vh;max-width:none;max-height:none;transform:rotate(90deg)}</style>${body}`)
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
  await w.loadFile(path.join(dir, 'p.html'))
  return new Promise(ok => w.webContents.print({ silent: false, printBackground: true }, (success, why) => { w.destroy(); fs.rmSync(dir, { recursive: true, force: true }); ok({ success, why }) }))
}

const FILTERS = {
  pdf: [{ name: 'PDF', extensions: ['pdf'] }],
  any: [{ name: 'Documentos', extensions: ['pdf', 'docx', 'doc', 'odt', 'rtf', 'txt', 'xlsx', 'xlsm', 'xls', 'ods', 'csv', 'pptx', 'ppt', 'jpg', 'jpeg', 'jfif', 'png', 'webp', 'avif', 'heic', 'heif', 'gif', 'bmp', 'tif', 'tiff', 'foliofoto'] }],
  mix: [{ name: 'PDF e imágenes', extensions: ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'bmp', 'tif', 'tiff'] }],
  sheet: [{ name: 'Hojas de cálculo', extensions: ['xlsx', 'xlsm', 'xls', 'ods', 'csv', 'tsv'] }], csv: [{ name: 'CSV', extensions: ['csv'] }],
  image: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tif', 'tiff', 'webp'] }],
  word: [{ name: 'Documentos de texto', extensions: ['docx', 'doc', 'odt', 'rtf', 'txt'] }],
  office: [{ name: 'Word, Excel y PowerPoint', extensions: ['docx', 'doc', 'odt', 'rtf', 'txt', 'xlsx', 'xls', 'pptx', 'ppt'] }],
  docx: [{ name: 'Documento de Word', extensions: ['docx'] }], xlsx: [{ name: 'Libro de Excel', extensions: ['xlsx'] }], xlsm: [{ name: 'Excel con macros', extensions: ['xlsm'] }, { name: 'Excel sin macros', extensions: ['xlsx'] }], txt: [{ name: 'Texto', extensions: ['txt'] }]
}
let fonts
const backup = f => copia(f, U('copias'))
const lnk = () => path.join(app.getPath('desktop'), 'Folio.lnk')
const canIcon = () => (process.platform === 'win32' || !!process.env.FOLIO_ICON_TEST) && !app.isPackaged && !fs.existsSync(lnk())
/* los accesos directos de esta carpeta que ya existían (escritorio, barra y «Enviar a») pasan al icono nuevo. Va con otro nombre de archivo porque Windows recuerda el dibujo del anterior */
const deEnviar = () => { const d = path.join(app.getPath('appData'), 'Microsoft/Windows/SendTo'); try { return fs.readdirSync(d).filter(n => /^Folio - .+\.lnk$/.test(n)).map(n => path.join(d, n)) } catch { return [] } }
const ponIcono = () => {
  for (const f of [lnk(), path.join(app.getPath('appData'), 'Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar/Folio.lnk'), ...deEnviar()]) try {
    if (!fs.existsSync(f)) continue
    const l = shell.readShortcutLink(f), args = (l.args || '').replace(/"/g, '').toLowerCase(), yo = __dirname.toLowerCase(), mio = args === yo || args.startsWith(yo + ' --folio=')
    if (mio && l.icon !== A('folio2.ico')) shell.writeShortcutLink(f, 'update', { target: l.target, icon: A('folio2.ico'), iconIndex: 0 })
  } catch {}
}
if (process.platform === 'win32') app.whenReady().then(ponIcono)
const KEY = /^[\w-]+$/
/* el aviso se escribe después de la copia: si falta, la copia no llegó a terminar */
function note(key, d, copy) { if (!KEY.test(key)) return; fs.mkdirSync(U('recuperar'), { recursive: true }); copy?.(); escribe(U('recuperar', key + '.json'), JSON.stringify({ ...d, at: Date.now() })) }
const tpl = () => import(pathToFileURL(path.join(__dirname, 'src', 'template.mjs')).href)
let misCerts = []; const certificados = () => import(pathToFileURL(path.join(__dirname, 'src', 'certificados.mjs')).href)
const tplPath = name => { const n = String(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80); if (!n) throw Object.assign(new Error('Ponle un nombre a la plantilla.'), { user: true }); return U('plantillas', n + '.docx') }
/** Las de ejemplo se copian una sola vez: si las borras, no vuelven */
function seedTemplates() { if (fs.existsSync(U('plantillas'))) return; fs.mkdirSync(U('plantillas'), { recursive: true }); for (const f of fs.readdirSync(A('plantillas'))) fs.copyFileSync(A('plantillas', f), U('plantillas', f)) }
const known = new Set() // solo se abren fuera rutas que han pasado por el programa
/* de cada Excel con fotos, macros y demás se guarda el original mientras está abierto. Al arrancar solo hacen falta los de lo que se vaya a recuperar */
function tidyOriginals() {
  try {
    const need = new Set(), dir = U('originales'); if (!fs.existsSync(dir)) return
    try { for (const f of fs.readdirSync(U('recuperar'))) if (f.endsWith('.json')) need.add(JSON.parse(fs.readFileSync(U('recuperar', f), 'utf8')).original + '.xlsx') } catch (e) { if (e.code !== 'ENOENT') return }
    for (const f of fs.readdirSync(dir)) if (!need.has(f)) fs.rmSync(path.join(dir, f), { force: true })
  } catch (e) { console.error(e) }
}
/* ---------- módulos ---------- */
const loaded = new Map()
function modList() {
  const out = [], seen = new Set()
  for (const dir of MODS) { let l = []; try { l = fs.readdirSync(dir) } catch {} for (const id of l.sort()) {
    if (!MOD_ID.test(id) || seen.has(id) || !fs.existsSync(path.join(dir, id, 'modulo.json'))) continue; seen.add(id)
    try { const j = f => JSON.parse(fs.readFileSync(path.join(dir, id, f), 'utf8')), m = j('modulo.json'); if (!m.nombre) throw new Error('falta el nombre'); out.push({ ...m, id, css: fs.existsSync(path.join(dir, id, 'estilo.css')), iconos: fs.existsSync(path.join(dir, id, 'iconos.json')) ? j('iconos.json') : {} }) } catch (x) { console.error('Módulo ' + id + ':', x.message) } // uno roto no impide abrir Folio
  } }
  return out.sort((a, b) => (a.orden ?? 50) - (b.orden ?? 50))
}
/** Lo que recibe la parte de sistema de cada módulo. Guarda sus datos en una carpeta suya */
function modTools(id) {
  const dir = path.join(U('modulos'), id)
  return { id, carpeta: () => { fs.mkdirSync(dir, { recursive: true }); return dir }, datos: app.getPath('userData'), windows: process.platform === 'win32',
    leer: (n, d = null) => { try { return JSON.parse(fs.readFileSync(path.join(dir, path.basename(n) + '.json'), 'utf8')) } catch { return d } },
    guardar: (n, v) => { fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, path.basename(n) + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f) },
    avisar: (evento, datos) => win?.webContents.send('modulo', { id, evento, datos }),
    elegirCarpeta: async titulo => { const r = await dialog.showOpenDialog(win, { title: titulo, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0] },
    elegirArchivos: async (titulo, filtros) => { const r = await dialog.showOpenDialog(win, { title: titulo, filters: filtros, properties: ['openFile', 'multiSelections'] }); return r.canceled ? [] : r.filePaths },
    motor, leerTexto, reconocer: ocr, pararReconocer: () => { cancelOcr = true }, aPdf: officeToPdf, programa: __dirname, copias: () => U('copias'), abrirEnFolio: f => abreFolio(f), ventana: (orden, archivos, mas) => abreMini({ id, orden, archivos }, mas),
    /* el aspecto de Folio: verlo, enterarse si cambia y cambiarlo. Se escribe siempre, por si la ventana aún no ha leído el suyo */
    tema: theme, alTema: fn => { oyenTema.add(fn) }, ponTema: (t, receta) => { writeJson('theme.json', { ...theme(), theme: t }); win?.webContents.send('modulo', { id: 'folio', evento: 'tema', datos: receta }) },
    error: m => Object.assign(new Error(m), { user: true }), electron: require('electron') }
}
async function modCall(id, fn, args) {
  if (!loaded.has(id)) { const f = path.join(modDir(id), 'sistema.mjs'); if (!fs.existsSync(f)) throw new Error('Este módulo no tiene parte de sistema.'); loaded.set(id, (await import(pathToFileURL(f).href)).default(modTools(id))) }
  const api = await loaded.get(id); if (!Object.hasOwn(api, fn) || typeof api[fn] !== 'function') throw new Error(`El módulo ${id} no sabe hacer «${fn}».`); return api[fn](args)
}
const handlers = {
  modulos: () => modList(),
  mini: e => { const o = minis.get(e.sender.id); return o && { ...o, tema: theme().theme || null, modulo: modList().find(m => m.id === o.id) } },
  modulo: (e, id, fn, args) => modCall(id, String(fn), args),
  ready: () => { if (!ready) tidyOriginals(); ready = true; for (const m of modList()) if (m.arranca) modCall(m.id, 'arrancar').catch(x => console.error('Módulo ' + m.id + ':', x.message)); const q = queue; queue = []; return { files: q, recents: readJson('recents.json', []).filter(r => fs.existsSync(r.path)), sign: readJson('sign.json', null), icon: canIcon(), canWin: CAN_WIN, theme: theme(), uses: readJson('usos.json', {}), recipes: readJson('recetas.json', null), mine: readJson('misdatos.json', {}) } },
  theme: (e, t) => { if (!t?.theme || JSON.stringify(t).length > 4e5) return; writeJson('theme.json', t); dress(t); for (const fn of oyenTema) try { fn() } catch (x) { console.error(x) } },
  wall: (e, b) => { if (b[0] !== 0xff || b[1] !== 0xd8 || b.length > 3e7) throw new Error('imagen no válida'); fs.mkdirSync(U(), { recursive: true }); fs.writeFileSync(U('fondo.jpg'), b) },
  themeExport: async (e, t) => {
    const r = await dialog.showSaveDialog(win, { filters: [{ name: 'Tema de Folio', extensions: ['json'] }], defaultPath: String(t.name || 'Tema').replace(/[^\p{L}\d _-]/gu, '') + ' - tema Folio.json' })
    if (r.canceled) return false; fs.writeFileSync(r.filePath, JSON.stringify(t, null, 2)); return true
  },
  themeImport: async () => {
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Tema de Folio', extensions: ['json'] }], properties: ['openFile'] }); if (r.canceled) return null
    try { if (fs.statSync(r.filePaths[0]).size > 4e5) throw 0; const t = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); if (!t || typeof t !== 'object' || !t.accent) throw 0; return t } catch { throw Object.assign(new Error('Ese archivo no es un tema de Folio.'), { user: true }) }
  },
  shortcut: () => {
    const ok = shell.writeShortcutLink(lnk(), { target: process.execPath, args: `"${__dirname}"`, cwd: __dirname, icon: A('folio2.ico'), iconIndex: 0, description: 'Folio, editor de PDF', appUserModelId: 'es.folio.pdf' })
    if (!ok) throw Object.assign(new Error('Windows no ha dejado crear el icono en el escritorio.'), { user: true })
    return true
  },
  engine: async (e, method, args) => {
    if (method === 'save' || method === 'sheetSave') args.backupDir = U('copias'); if (/^sheet(Open|Save|Foto)$/.test(method)) args.keepDir = args.keep || method !== 'sheetOpen' ? U('originales') : null
    const r = await engine(method, args)
    if (args?.path) known.add(args.path); for (const x of Array.isArray(r) ? r : []) if (x?.path) known.add(x.path)
    return r
  },
  pick: async (e, { kind, multi }) => { const r = await dialog.showOpenDialog(win, { filters: FILTERS[kind], properties: multi ? ['openFile', 'multiSelections'] : ['openFile'] }); return r.canceled ? [] : r.filePaths },
  saveAs: async (e, { kind, name }) => { const r = await dialog.showSaveDialog(win, { filters: FILTERS[kind], defaultPath: name }); return r.canceled ? null : r.filePath },
  pickDir: async (e, def) => { const r = await dialog.showOpenDialog(win, { title: 'Elige dónde guardar los archivos', defaultPath: def, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0] },
  recent: (e, file) => { const all = readJson('recents.json', []), pin = all.find(r => r.path === file)?.pin, l = [{ path: file, at: Date.now(), ...(pin ? { pin } : {}) }, ...all.filter(r => r.path !== file)]; let n = 0; const keep = l.filter(r => r.pin || n++ < 18); writeJson('recents.json', keep); return keep.filter(r => fs.existsSync(r.path)) },
  recentPin: (e, file) => { const l = readJson('recents.json', []).map(r => { if (r.path !== file) return r; const { pin, ...o } = r; return pin ? o : { ...o, pin: 1 } }); writeJson('recents.json', l); return l.filter(r => fs.existsSync(r.path)) },
  /** solo de archivos que ya están en Recientes. Se guarda para no volver a dibujarla mientras el archivo no cambie */
  thumb: async (e, file) => {
    if (!readJson('recents.json', []).some(r => r.path === file)) return null
    const s = fs.statSync(file), dir = U('miniaturas'), f = path.join(dir, createHash('sha1').update(`1|${file}|${s.mtimeMs}|${s.size}`).digest('hex') + '.json')
    try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch {}
    const t = await engine('thumb', { path: file }).catch(x => x.code === 'password' ? { kind: 'lock' } : null); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(t))
    fs.readdirSync(dir).map(n => path.join(dir, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(60).forEach(x => fs.rmSync(x, { force: true })); return t
  },
  forget: (e, file) => { const l = readJson('recents.json', []).filter(r => r.path !== file); writeJson('recents.json', l); return l },
  sign: (e, v) => writeJson('sign.json', v),
  /* firmar con el certificado de Windows. Los certificados no salen de aquí: a la ventana solo va lo que se enseña */
  certs: async () => { misCerts = await (await certificados()).lista(); return misCerts.map(({ der, ...c }) => c) },
  certSign: async (e, { huella, path: f, ...o }) => {
    const c = misCerts.find(c => c.huella === huella); if (!c?.vale || !/\.pdf$/i.test(f)) throw new Error('Ese certificado no sirve para firmar.')
    const { firma, cadena } = await (await certificados()).firmar(huella, await engine('signPrepare', { ...o, cert: c.der, nombre: c.nombre }))
    if (fs.existsSync(f)) backup(f); await engine('signFinish', { path: f, firma, cadena }); known.add(f)
  },
  fonts: () => fonts ||= scanFonts([A('fonts'), ...(process.platform === 'win32' ? [path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'), path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Windows', 'Fonts')] : [])]),
  fontBytes: (e, f) => { if (!(fonts || []).some(x => Object.values(x.files).includes(f))) throw new Error('Fuente desconocida'); return fs.readFileSync(f) },
  /** marca de cómo está un archivo ahora: si cambia, alguien lo ha tocado fuera de Folio */
  sello: (e, f) => { try { const s = fs.statSync(f); return `${s.mtimeMs}|${s.size}` } catch { return null } },
  readImage: (e, f) => { if (!/\.(jpe?g|png|gif|bmp|tiff?|webp)$/i.test(f)) throw new Error('No es una imagen'); return fs.readFileSync(f) },
  office: (e, f) => officeToPdf(f),
  docOpen: (e, f) => toEditable(f),
  sheetConvert: (e, f) => toXlsx(f),
  htmlPdf: (e, html, o) => htmlPdf(html, o),
  sheetTpl: (e, n) => { const f = A('hojas', path.basename(n) + '.xlsx'); return fs.readFileSync(f) },
  sheetTpls: () => fs.readdirSync(A('hojas')).filter(f => f.endsWith('.xlsx')).map(f => f.slice(0, -5)),
  docPdf: (e, b, name) => docPdf(b, name),
  docFromPdf: async (e, src) => { const f = path.join(TMP, 'd' + Date.now() + '.docx'); await engine('toDocx', { src, path: f }); const b = fs.readFileSync(f); fs.rmSync(f); return b },
  write: (e, { path: f, bytes }) => {
    if (!/\.(docx|pdf|xlsx)$/i.test(f)) throw new Error('Formato no permitido')
    if (!bytes?.length) throw Object.assign(new Error('El documento ha salido vacío y no se ha guardado. El archivo de antes sigue igual.'), { user: true })
    backup(f); guarda(f, bytes)
    known.add(f); return bytes.length
  },
  /* recuperación si el programa o el ordenador se apagan sin guardar */
  keep: (e, { key, name, path: p, sello, bytes }) => { note(key, { name, path: p, sello, kind: 'doc' }, () => escribe(U('recuperar', key + '.docx'), bytes)) },
  keepSheet: async (e, { key, name, path: p, sello, data }) => { if (!KEY.test(key)) return; fs.mkdirSync(U('recuperar'), { recursive: true }); escribe(U('recuperar', key + '.hoja'), JSON.stringify(data)); note(key, { name, path: p, sello, kind: 'sheet', original: data.custom?.base?.hash }) },
  keepPdf: async (e, { key, id, name, path: p, sello }) => { if (!KEY.test(key)) return; fs.mkdirSync(U('recuperar'), { recursive: true }); if (await engine('keep', { id, path: U('recuperar', key + '.pdf') })) note(key, { name, path: p, sello, kind: 'pdf' }) },
  unkeep: (e, key) => { if (KEY.test(key)) for (const x of ['.docx', '.pdf', '.hoja', '.json']) fs.rmSync(U('recuperar', key + x), { force: true }) },
  kept: () => { let l = []; try { l = fs.readdirSync(U('recuperar')).filter(f => f.endsWith('.json')) } catch {} return l.map(f => { try { const key = f.slice(0, -5), d = JSON.parse(fs.readFileSync(U('recuperar', f), 'utf8')); return { key, ...d, bytes: fs.readFileSync(U('recuperar', key + (d.kind === 'pdf' ? '.pdf' : d.kind === 'sheet' ? '.hoja' : '.docx'))) } } catch {} }).filter(Boolean) },
  /* lo que más se usa, recetas y datos que se repiten en las plantillas */
  store: (e, k, v) => { if (!['usos', 'recetas', 'misdatos'].includes(k) || JSON.stringify(v).length > 2e5) throw new Error('Dato no válido'); writeJson(k + '.json', v) },
  /* plantillas */
  tplList: () => { seedTemplates(); return fs.readdirSync(U('plantillas')).filter(f => /\.docx$/i.test(f) && !f.startsWith('~')).map(f => f.slice(0, -5)).sort((a, b) => a.localeCompare(b, 'es')) },
  tplFields: async (e, name) => (await tpl()).fields(fs.readFileSync(tplPath(name))),
  tplFill: async (e, name, values) => (await tpl()).fill(fs.readFileSync(tplPath(name)), values),
  tplOpen: (e, name) => ({ path: tplPath(name), bytes: fs.readFileSync(tplPath(name)) }),
  tplSave: async (e, name, bytes) => { const f = tplPath(name); if (fs.existsSync(f)) backup(f); const q = await (await tpl()).fields(bytes); fs.mkdirSync(U('plantillas'), { recursive: true }); guarda(f, bytes); return q.length },
  tplDrop: (e, name) => { const f = tplPath(name); if (fs.existsSync(f)) { backup(f); fs.rmSync(f) } },
  ocr: (e, a) => ocr(a, p => win.webContents.send('ocr', p)),
  ocrCancel: () => { cancelOcr = true },
  print: (e, a) => print(a),
  reveal: (e, f) => { if (known.has(f) || readJson('recents.json', []).some(r => r.path === f)) shell.showItemInFolder(f) },
  openOutside: (e, f) => { if (known.has(f) && /\.(docx|xlsx|xlsm|csv|txt|pdf)$/i.test(f)) return shell.openPath(f) },
  openLink: async (e, u) => {
    if (!/^(https?|mailto):/i.test(u)) return
    const r = await dialog.showMessageBox(win, { type: 'question', message: '¿Abrir este enlace en el navegador?', detail: u, buttons: ['Abrir', 'Cancelar'], cancelId: 1 })
    if (r.response === 0) shell.openExternal(u)
  },
  backups: () => { fs.mkdirSync(U('copias'), { recursive: true }); shell.openPath(U('copias')) },
  close: () => { okClose = true; win.close() }
}
for (const [k, fn] of Object.entries(handlers)) ipcMain.handle(k, async (e, ...a) => {
  if (e.sender !== win?.webContents && !(MINI.includes(k) && minis.has(e.sender.id))) return
  try { return { ok: await fn(e, ...a) } }
  catch (x) { return { error: { message: x.message, code: x.code, user: !!x.user } } }
})
