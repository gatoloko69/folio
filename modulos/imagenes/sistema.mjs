/* Archivos: abrir, guardar sin perder nada, proyectos con capas y las fotos en grupo */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { leerHeic, esHeic } from './heic.mjs'
const FOTO = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|hei[cf])$/i, SALE = /\.(jpe?g|jfif|png|webp|gif|bmp|avif)$/i, PROY = /\.foliofoto$/i, LISTA = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'bmp', 'avif', 'heic', 'heif'], TOPE = 400e6
export default s => {
  const { dialog, clipboard, ClipboardItem, nativeImage, shell, BrowserWindow, app } = s.electron, zip = () => createRequire(import.meta.url)('jszip'), ventana = () => BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows().find(w => w.isVisible()) || null
  const REC = path.join(s.carpeta(), 'recuperar.foliofoto'), recientes = () => s.leer('recientes', []).filter(f => fs.existsSync(f)), usadas = new Set()
  const apunta = f => s.guardar('recientes', [f, ...recientes().filter(x => x !== f)].slice(0, 8))
  const fallo = (e, f) => { throw s.error(e.code === 'ENOSPC' ? 'No queda sitio en el disco.' : ['EPERM', 'EACCES', 'EBUSY', 'EROFS'].includes(e.code) ? `No se puede guardar en «${path.basename(f)}». Puede estar abierto en otro programa o ser una carpeta protegida.` : e.code === 'ENOENT' ? 'Esa carpeta ya no está.' : e.message) }
  /** Se escribe aparte y se cambia al final: si algo falla, lo que había sigue intacto */
  const escribe = async (f, b) => { const t = f + '.folio-tmp'; try { await fs.promises.writeFile(t, b); await fs.promises.rename(t, f) } catch (e) { fs.rmSync(t, { force: true }); fallo(e, f) } }
  const copia = f => { const d = path.join(s.carpeta(), 'copias'); fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(f, path.join(d, new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + ' ' + path.basename(f))); fs.readdirSync(d).sort().slice(0, -20).forEach(x => fs.rmSync(path.join(d, x), { force: true })) }
  const empaqueta = ({ doc, archivos }) => { const z = new (zip())(); z.file('foto.json', JSON.stringify(doc)); for (const [n, b] of Object.entries(archivos)) z.file('capas/' + path.basename(n), b); return z.generateAsync({ type: 'nodebuffer', compression: 'STORE' }) }
  const desempaqueta = async f => { try { const z = await zip().loadAsync(await fs.promises.readFile(f)), doc = JSON.parse(await z.file('foto.json').async('string')), archivos = {}; for (const n of Object.keys(z.files)) if (n.startsWith('capas/') && !z.files[n].dir) archivos[n.slice(6)] = await z.file(n).async('uint8array'); if (!Array.isArray(doc.capas)) throw 0; return { doc, archivos } } catch (e) { if (e?.code === 'ENOENT') throw s.error('Ese archivo ya no está.'); throw s.error('Este proyecto está dañado y no se puede abrir.') } }
  /** La última HEIC se guarda un minuto ya leída: en «Muchas fotos» se vuelve a pedir con cada ajuste */
  let ultima = null, olvido; const deIphone = async (b, marca) => {
    if (ultima?.marca !== marca) { ultima = null; let p; try { p = await leerHeic(b) } catch (e) { throw s.error(e.message === 'grande' ? 'Esa foto es demasiado grande.' : e.message === 'tarda' || e.message === 'memoria' ? 'El equipo no ha podido con esta foto de iPhone. Cierra otros programas y prueba otra vez.' : 'No se puede leer esta foto de iPhone. Puede estar dañada.') } ultima = { marca, p } }
    const { p } = ultima; clearTimeout(olvido); olvido = setTimeout(() => { ultima = null }, 60000); olvido.unref?.(); return p
  }
  return {
    inicio: () => ({ recientes: recientes(), pendiente: fs.existsSync(REC), recetas: s.leer('recetas', []), ultima: s.leer('ultima', null) }),
    elegir: ({ proyecto } = {}) => s.elegirArchivos(proyecto ? 'Abrir una foto' : 'Elegir fotos', [{ name: 'Fotos', extensions: proyecto ? [...LISTA, 'foliofoto'] : LISTA }]),
    elegirCarpeta: titulo => s.elegirCarpeta(titulo),
    async leer(f) {
      if (PROY.test(f)) { const r = await desempaqueta(f); apunta(f); return r }
      if (!FOTO.test(f)) throw s.error(/\.tiff?$/i.test(f) ? 'Las fotos TIFF aún no se pueden abrir. Guárdala antes como PNG.' : 'Ese archivo no es una foto que Folio conozca.')
      let b, marca; try { const e = await fs.promises.stat(f); marca = `${f}|${e.size}|${e.mtimeMs}`; if (e.size > TOPE) throw s.error('Esa foto es demasiado grande.'); b = await fs.promises.readFile(f) } catch (e) { throw e.user ? e : s.error(e.code === 'ENOENT' ? 'Esa foto ya no está.' : 'No se puede leer esa foto.') } return { bytes: esHeic(b) ? await deIphone(b, marca) : b }
    },
    reciente: f => apunta(f),
    /** Pregunta dónde y guarda. Si ya había algo ahí, deja una copia antes */
    async dondeGuardar({ nombre, ext }) { const r = await dialog.showSaveDialog(ventana(), { defaultPath: nombre, filters: [{ name: ext === 'foliofoto' ? 'Proyecto de Folio' : ext.toUpperCase(), extensions: [ext] }] }); if (r.canceled || !r.filePath) return null; let f = r.filePath; if (path.extname(f).toLowerCase() !== '.' + ext && !(ext === 'jpg' && /\.jpe?g$/i.test(f))) { f += '.' + ext; if (fs.existsSync(f)) throw s.error(`Ya hay un archivo «${path.basename(f)}». Elige otro nombre.`) } return f },
    async guardar({ ruta, bytes }) { if (!SALE.test(ruta)) throw s.error('Formato no permitido.'); if (fs.existsSync(ruta)) copia(ruta); await escribe(ruta, bytes); usadas.add(ruta); apunta(ruta); return bytes.length },
    async guardarProyecto({ ruta, ...p }) { if (!PROY.test(ruta)) throw s.error('Formato no permitido.'); const b = await empaqueta(p); if (fs.existsSync(ruta)) copia(ruta); await escribe(ruta, b); usadas.add(ruta); apunta(ruta); return b.length },
    recuperar: () => desempaqueta(REC), async apartar(p) { await escribe(REC, await empaqueta(p)) }, olvidar: () => fs.rmSync(REC, { force: true }),
    /** El portapapeles cambió en Electron 45. Quien no haya vuelto a hacer «npm install» sigue con el de antes */
    async copiar(b) { if (clipboard.writeImage) return clipboard.writeImage(nativeImage.createFromBuffer(Buffer.from(b))); await clipboard.write([new ClipboardItem({ 'image/png': new Blob([b], { type: 'image/png' }) })]) },
    async pegar() {
      if (clipboard.readImage) { const i = clipboard.readImage(); return i.isEmpty() ? null : i.toPNG() }
      for (const i of await clipboard.read()) { const t = i.types.includes('image/png') ? 'image/png' : i.types.find(t => t.startsWith('image/')); if (t) { const b = new Uint8Array(await (await i.getType(t)).arrayBuffer()); if (b.length) return b } } return null
    },
    ensenar: f => { if (usadas.has(f)) { fs.statSync(f).isDirectory() ? shell.openPath(f) : shell.showItemInFolder(f) } },
    /* ---------- muchas fotos ---------- */
    async listar(rutas) { const o = [], otras = []; for (const r of rutas) { try { if ((await fs.promises.stat(r)).isDirectory()) { for (const n of (await fs.promises.readdir(r)).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) if (FOTO.test(n)) o.push(path.join(r, n)) } else (FOTO.test(r) ? o : otras).push(r) } catch { otras.push(r) } } const l = []; for (const f of [...new Set(o)].slice(0, 5000)) { try { l.push({ ruta: f, bytes: (await fs.promises.stat(f)).size }) } catch { otras.push(f) } } return { fotos: l, otras } },
    /** Nunca pisa un archivo: si el nombre está cogido, añade (2), (3)... */
    async escribirFoto({ de, carpeta, nombre, ext, bytes, fecha }) {
      if (!SALE.test('x.' + ext)) throw s.error('Formato no permitido.'); const d = carpeta || path.join(path.dirname(de), 'Editadas'), b = path.basename(nombre)
      try { await fs.promises.mkdir(d, { recursive: true }); for (let i = 1; ; i++) { const f = path.join(d, `${b}${i > 1 ? ` (${i})` : ''}.${ext}`); let h; try { h = await fs.promises.open(f, 'wx') } catch (e) { if (e.code === 'EEXIST') continue; throw e } try { await h.writeFile(bytes); await h.close() } catch (e) { await h.close().catch(() => {}); fs.rmSync(f, { force: true }); throw e } if (fecha) { const t = (await fs.promises.stat(de)).mtime; await fs.promises.utimes(f, t, t).catch(() => {}) } usadas.add(d); return { ruta: f, carpeta: d } } } catch (e) { if (e.code === 'ENOSPC') throw Object.assign(s.error('No queda sitio en el disco.'), { code: 'lleno' }); fallo(e, d) }
    },
    recetas: l => s.guardar('recetas', l.slice(0, 40)), ultima: r => s.guardar('ultima', r), imagenes: () => { try { return app.getPath('pictures') } catch { return '' } }
  }
}
