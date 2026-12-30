/* Archivos y motor: leer las fotos, saber cuál está derecha y montar el PDF */
import fs from 'node:fs'
import path from 'node:path'
import { leerHeic, esHeic } from '../imagenes/heic.mjs'
const FOTO = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|hei[cf])$/i, TOPE = 200e6
export default s => {
  const { dialog, clipboard, BrowserWindow, app } = s.electron, ventana = () => BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows().find(w => w.isVisible()) || null
  let parado = false
  return {
    elegir: () => s.elegirArchivos('Elegir las fotos', [{ name: 'Fotos', extensions: ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'bmp', 'avif', 'heic', 'heif'] }]),
    async leer(f) {
      if (!FOTO.test(f)) throw s.error(`«${path.basename(f)}» no es una foto que Folio conozca.`)
      let b; try { if ((await fs.promises.stat(f)).size > TOPE) throw s.error('Esa foto es demasiado grande.'); b = await fs.promises.readFile(f) } catch (e) { throw e.user ? e : s.error(e.code === 'ENOENT' ? `«${path.basename(f)}» ya no está en su sitio.` : `No se puede leer «${path.basename(f)}».`) }
      if (!esHeic(b)) return b; try { return await leerHeic(b) } catch { throw s.error('No se puede leer esta foto de iPhone. Puede estar dañada.') }
    },
    /** Recibe la hoja al derecho y del revés, y dice cuál se lee (0 o 1). Si no lo tiene claro, 0 */
    async derecha([a, b]) {
      const p = r => r.letras * Math.max(0, r.confianza - 40), x = await s.leerTexto(a); if (x.letras > 60 && x.confianza > 82) return 0
      const y = await s.leerTexto(b); return y.letras > 20 && p(y) > p(x) * 1.6 ? 1 : 0
    },
    leerTexto: b => s.leerTexto(b),
    copiarTexto: t => clipboard.writeText(String(t)),
    async dondeGuardar(nombre) { let d = ''; try { d = app.getPath('documents') } catch {} const r = await dialog.showSaveDialog(ventana(), { defaultPath: path.join(d, nombre), filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (r.canceled || !r.filePath) return null; if (/\.pdf$/i.test(r.filePath)) return r.filePath; const f = r.filePath + '.pdf'; if (fs.existsSync(f)) throw s.error(`Ya hay un archivo «${path.basename(f)}». Elige otro nombre.`); return f },
    /** Si se para a medias no se guarda nada. Si ya había un PDF con ese nombre, el motor deja una copia */
    async crear({ hojas, escalas, ruta, texto }) {
      parado = false; const { id } = await s.motor('imagesToPdf', { files: hojas.map(bytes => ({ bytes })), size: 'auto' })
      try {
        if (texto && !parado) { const r = await s.reconocer({ id, pages: hojas.map((_, i) => i), escalas }, p => s.avisar('leyendo', p)); if (r.cancelled) parado = true }
        if (parado) return null; const r = await s.motor('save', { id, path: ruta, backupDir: s.copias() }); return { ruta, bytes: r.size }
      } finally { s.motor('close', { id }).catch(() => {}) }
    },
    parar: () => { parado = true; s.pararReconocer() }
  }
}
