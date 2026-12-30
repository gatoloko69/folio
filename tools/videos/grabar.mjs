// Graba los vídeos de la ayuda usando el Folio de verdad: node tools/videos/grabar.mjs [vídeo...]
// Cada guion está en tools/videos/guiones/. Si cambia una pantalla, se vuelve a ejecutar y sale el vídeo nuevo.
// Si un guion busca un botón que ya no está, para y dice en qué paso: hay que ponerlo al día.
// Necesita Linux con xvfb y ffmpeg. Todo lo que sale es inventado.
import { _electron } from 'playwright-core'
import ejecutable from 'electron'
import { spawn, spawnSync, execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SALE = path.join(R, 'modulos/guia/videos'), T = '/tmp/videos', G = path.join(R, 'tools/videos/guiones')
const ANCHO = 1120, ALTO = 700, ESCALA = 1.5, PX = [ANCHO * ESCALA, ALTO * ESCALA], FPS = 25
process.chdir(R)
if (!process.env.FOLIO_GRABANDO) { const r = spawnSync('xvfb-run', ['-a', '-s', `-screen 0 ${PX[0]}x${PX[1]}x24`, process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, FOLIO_GRABANDO: '1' } }); process.exit(r.status ?? 1) }

const ORDEN = JSON.parse(fs.readFileSync(path.join(G, 'orden.json'))), pide = process.argv.slice(2), lista = path.join(SALE, 'lista.json')
fs.mkdirSync(SALE, { recursive: true }); fs.mkdirSync(T, { recursive: true })
const espera = ms => new Promise(ok => setTimeout(ok, ms))

async function graba(id) {
  const g = (await import(path.join(G, id + '.mjs'))).default, D = `${T}/${id}-datos`, DOCS = `${T}/${id}/Documentos`, crudo = `${T}/${id}.mkv`
  for (const d of [D, `${T}/${id}`]) fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(DOCS, { recursive: true }); fs.mkdirSync(D + '/modulos/guia', { recursive: true })
  const cp = (de, a = path.basename(de)) => { const f = path.join(DOCS, a); fs.copyFileSync(path.join(R, de), f); return f }
  fs.writeFileSync(D + '/modulos/guia/estado.json', JSON.stringify({ bienvenida: false, vista: '999.0.0', vistos: [] })) // sin la tira de la propia ayuda
  const recientes = (g.recientes?.(cp) || []).map((p, i) => ({ path: p, at: Date.now() - i * 5e7 })); fs.writeFileSync(D + '/recents.json', JSON.stringify(recientes))
  const mas = await g.prepara?.({ datos: D, cp, docs: DOCS }) || {}
  const app = await _electron.launch({ executablePath: ejecutable, args: ['--no-sandbox', '--disable-gpu', `--force-device-scale-factor=${ESCALA}`, '.'], env: { ...process.env, FOLIO_DATA: D, ...mas } }), w = await app.firstWindow(); w.setDefaultTimeout(9000)
  await app.evaluate(({ BrowserWindow }, [a, b]) => { const v = BrowserWindow.getAllWindows()[0]; v.setMinimumSize(400, 300); v.setBounds({ x: 0, y: 0, width: a, height: b }) }, [ANCHO, ALTO]); await espera(2500)
  /* el ratón del vídeo: el de verdad no sale en la grabación. Los letreros al pasar por encima se quitan, porque aquí salen descolocados, y las carpetas de Linux se enseñan como las de Windows */
  const instala = v => v.evaluate(() => { if (document.querySelector('#raton')) return; const c = document.createElement('div'); c.id = 'raton'; c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 2.5v17l4.4-4.1 2.9 6.4 2.9-1.3-2.9-6.3 6-.4z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg><i></i>'; const s = document.createElement('style'); s.textContent = '#raton{position:fixed;left:0;top:0;z-index:99999;pointer-events:none;transform:translate(560px,420px)}#raton svg{display:block;margin:-3px 0 0 -5px;filter:drop-shadow(0 1px 2px #0005)}#raton i{position:absolute;left:-19px;top:-19px;width:38px;height:38px;border-radius:50%;background:#1b6a53;opacity:0}#raton.clic i{animation:clic .45s ease-out}@keyframes clic{0%{opacity:.45;transform:scale(.3)}100%{opacity:0;transform:scale(1.15)}}'; document.head.append(s); document.body.append(c); const ruta = n => { const t = n.data; if (!/\/tmp\/Ana|\/root|^Ana\d$/.test(t)) return; n.data = t.replace(/(\/tmp\/Ana|\/root)[^«»\n]*/g, r => r.replace(/^\/tmp\/Ana USB/, 'E:').replace(/^(\/tmp\/Ana\d?|\/root)/, 'C:\\Users\\Ana').replaceAll('/', '\\')).replace(/^Ana\d$/, 'Ana') }, rutas = x => { if (x.nodeType === 3) return ruta(x); const n = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); while (n.nextNode()) ruta(n.currentNode) }; rutas(document.body); new MutationObserver(l => { for (const m of l) m.type === 'characterData' ? ruta(m.target) : m.addedNodes.forEach(rutas) }).observe(document.body, { childList: true, subtree: true, characterData: true }); addEventListener('mouseover', e => { for (let x = e.target; x?.removeAttribute; x = x.parentElement) x.removeAttribute('title') }, true) }); await instala(w); let ven = w // la ventana en la que se está trabajando
  let en = [560, 420], t0 = 0; const pasos = [], ahora = () => (Date.now() - t0) / 1000
  const mueve = async (x, y) => {
    const d = Math.hypot(x - en[0], y - en[1]), ms = Math.min(900, 260 + d * 0.9); if (d < 2) return
    await ven.evaluate(([a, b, ms]) => document.querySelector('#raton').animate([{ transform: `translate(${a[0]}px,${a[1]}px)` }, { transform: `translate(${b[0]}px,${b[1]}px)` }], { duration: ms, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'forwards' }), [en, [x, y], ms])
    await espera(ms); en = [x, y]; await ven.mouse.move(x, y)
  }
  const sitio = async (q, dx, dy) => { const l = typeof q === 'string' ? ven.locator(q).first() : q.first(); await l.waitFor(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + (dx ?? b.width / 2), b.y + (dy ?? b.height / 2)] }
  const k = {
    w, app, espera, cp, docs: DOCS, hoja: () => ven.locator('iframe:visible').first().contentFrame(),
    /** Pasa a trabajar en otra ventana, como la de elegir un trozo de pantalla */
    con: async v => { ven = v; v.setDefaultTimeout(9000); await v.waitForLoadState(); await instala(v); await v.evaluate(([x, y]) => { document.querySelector('#raton').style.transform = `translate(${x}px,${y}px)` }, en) },
    /** Lo que contestarán las ventanas de Windows de abrir y de guardar: en el vídeo no salen */
    elige: (...l) => app.evaluate(({ dialog }, l) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: l }) }, l),
    guarda: f => app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }) }, f),
    /** Lo que se cuenta debajo del vídeo desde este momento. Se espera lo que se tarda en leer lo anterior */
    dice: async texto => { const u = pasos.at(-1); if (u) { const falta = 1.3 + u.texto.length * 0.052 - (ahora() - u.t); if (falta > 0) await espera(falta * 1000) } pasos.push({ t: +ahora().toFixed(2), texto }); await espera(350) },
    va: async (q, dx, dy) => mueve(...await sitio(q, dx, dy)),
    pulsa: async (q, dx, dy) => { const p = await sitio(q, dx, dy); await mueve(...p); await espera(120); await ven.evaluate(() => { const c = document.querySelector('#raton'); c.classList.remove('clic'); void c.offsetWidth; c.classList.add('clic') }); await ven.mouse.click(...p); await espera(450) },
    /** Dibuja o arrastra pasando por esos puntos */
    arrastra: async (puntos, ms = 22) => { await mueve(...puntos[0]); await ven.mouse.down(); for (const [x, y] of puntos.slice(1)) { await ven.evaluate(([x, y]) => { const c = document.querySelector('#raton'); c.getAnimations().forEach(a => a.effect.target === c && a.cancel()); c.style.transform = `translate(${x}px,${y}px)` }, [x, y]); await ven.mouse.move(x, y); await espera(ms); en = [x, y] } await ven.mouse.up(); await espera(300) },
    caja: async q => (typeof q === 'string' ? ven.locator(q) : q).first().boundingBox(),
    /** Dónde está una palabra dentro de lo que se vea */
    palabra: (q, t) => ven.evaluate(([q, t]) => { const n = document.createTreeWalker(document.querySelector(q), NodeFilter.SHOW_TEXT); while (n.nextNode()) { const i = n.currentNode.data.indexOf(t); if (i >= 0) { const r = document.createRange(); r.setStart(n.currentNode, i); r.setEnd(n.currentNode, i + t.length); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] } } throw new Error('no está «' + t + '»') }, [q, t]),
    doble: async p => { await mueve(...p); await ven.mouse.dblclick(...p); await espera(400) },
    escribe: async (t, ms = 65) => { await ven.keyboard.type(t, { delay: ms }); await espera(300) },
    tecla: async t => { await ven.keyboard.press(t); await espera(300) }
  }
  try {
    await g.antes?.(k)
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(FPS), '-video_size', PX.join('x'), '-i', process.env.DISPLAY, '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '12', crudo], { stdio: ['pipe', 'inherit', 'inherit'] })
    await espera(900); t0 = Date.now(); const tapa = 0.9
    await g.graba(k); const u = pasos.at(-1); await espera(Math.max(800, (1.6 + u.texto.length * 0.052 - (ahora() - u.t)) * 1000)); const dura = ahora()
    ff.stdin.write('q'); await new Promise(ok => ff.on('close', ok))
    const real = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', crudo]).toString(), corte = Math.max(0, Math.min(tapa, real - dura)) // el arranque de ffmpeg varía
    const sale = path.join(SALE, id + '.webm')
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', corte.toFixed(2), '-i', crudo, '-an', '-c:v', 'libvpx-vp9', '-crf', '40', '-b:v', '0', '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1', '-g', '125', '-pix_fmt', 'yuv420p', '-map_metadata', '-1', sale])
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(corte + (g.portada ?? 1)), '-i', crudo, '-frames:v', '1', '-vf', 'scale=720:-1', '-q:v', '5', '-map_metadata', '-1', path.join(SALE, id + '.jpg')])
    const v = { id, titulo: g.titulo, parte: g.parte, desde: g.desde, dura: +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', sale]).toString()).toFixed(1), pasos }
    const hechos = fs.existsSync(lista) ? JSON.parse(fs.readFileSync(lista)) : [], i = hechos.findIndex(x => x.id === id); if (i < 0) hechos.push(v); else hechos[i] = v
    hechos.sort((a, b) => ORDEN.indexOf(a.id) - ORDEN.indexOf(b.id)); fs.writeFileSync(lista, JSON.stringify(hechos, null, 1) + '\n')
    console.log(`BIEN  ${id}: ${v.dura} s, ${Math.round(fs.statSync(sale).size / 1024)} KB`)
  } catch (e) { await w.screenshot({ path: `${T}/${id}-fallo.png` }).catch(() => {}); console.log(`FALLA ${id}, después de «${pasos.at(-1)?.texto || 'empezar'}»: ${e.message.split('\n')[0]}`); process.exitCode = 1; spawnSync('pkill', ['-P', String(process.pid), 'ffmpeg']) }
  await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
}
for (const id of pide.length ? pide : ORDEN.filter(x => fs.existsSync(path.join(G, x + '.mjs')))) await graba(id)
process.exit()
