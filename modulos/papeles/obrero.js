/* Las cuentas pesadas, aparte para no congelar la ventana. Recibe { id, fn, a } y contesta { id, r } o { id, error } */
import { buscaPapel, medidas, endereza, limpia, tumbado, valen } from './papel.js'
const LADO = 4200; let abierta = null // solo una foto a la vez: a tamaño real ocupa unos 50 MB
const lienzo = (w, h) => { const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x] }
const enPeque = (b, lado) => { const k = Math.min(1, lado / Math.max(b.width, b.height)), [c, x] = lienzo(b.width * k, b.height * k); x.drawImage(b, 0, 0, c.width, c.height); return [c, x] }
const datosDe = (c, x) => ({ datos: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height })
const enLienzo = im => { const [c, x] = lienzo(im.w, im.h); x.putImageData(new ImageData(im.datos, im.w, im.h), 0, 0); return c }
const bytes = async (c, type, quality) => new Uint8Array(await (await c.convertToBlob({ type, quality })).arrayBuffer())
function hoja({ esquinas, modo, giro }) { const { im } = abierta; if (!valen(esquinas)) throw new Error('las esquinas están cruzadas.'); const m = medidas(esquinas, im.w, im.h); return Object.assign(limpia(endereza(im, esquinas, m, giro, esquinas.every(p => p.every(v => v === 0 || v === 1)) ? 0 : 0.004), modo), { a4: m.a4 }) }
const HACE = {
  /** Abre la foto, busca el papel y devuelve una vista para mover las esquinas */
  async abrir({ clave, archivo, vista }) {
    if (abierta?.clave !== clave) {
      abierta = null; let b; try { b = await createImageBitmap(new Blob([archivo])) } catch { throw new Error('la foto está dañada o es de un tipo que Folio no conoce.') }
      const [c, x] = enPeque(b, LADO); b.close(); abierta = { clave, im: datosDe(c, x) }
    }
    if (!vista) return {}; const c = enLienzo(abierta.im), [p, y] = enPeque(c, 480), r = buscaPapel(datosDe(p, y)), [v] = enPeque(c, 1400)
    return { ...r, vista: await bytes(v, 'image/jpeg', 0.85), w: abierta.im.w, h: abierta.im.h }
  },
  async hacer({ clave, ...a }) { if (abierta?.clave !== clave) return { falta: true }; const o = hoja(a); return { bytes: await bytes(enLienzo(o), 'image/jpeg', a.modo === 'bn' ? 0.7 : 0.84), w: o.w, h: o.h, lee: o.a4 ? 1 : Math.min(1, 860 / Math.min(o.w, o.h)) } }, // un tique ocupa toda la foto y su letra sale enorme: se lee mejor en pequeño
  async encoge({ archivo, k }) { const b = await createImageBitmap(new Blob([archivo])), [c] = enPeque(b, Math.max(b.width, b.height) * k); b.close(); return { bytes: await bytes(c, 'image/png') } },
  /** Cómo hay que girarla para leerla: devuelve las dos posibles, para que el lector de texto elija */
  async posturas({ clave, esquinas }) {
    if (abierta?.clave !== clave) return { falta: true }; const c = enLienzo(hoja({ esquinas, modo: 'bn', giro: 0 })), [p, x] = enPeque(c, 900), t = tumbado(datosDe(p, x)); if (!t.hay) return { giros: null }
    const giros = t.tumbado ? [1, 3] : [0, 2], [m] = enPeque(c, 1700), caras = []
    for (const g of giros) { const de = g % 2, [o, y] = lienzo(de ? m.height : m.width, de ? m.width : m.height); y.translate(o.width / 2, o.height / 2); y.rotate(g * Math.PI / 2); y.drawImage(m, -m.width / 2, -m.height / 2); caras.push(await bytes(o, 'image/png')) }
    return { giros, caras }
  }
}
self.onmessage = async ({ data: { id, fn, a } }) => { try { self.postMessage({ id, r: await HACE[fn](a) }) } catch (e) { self.postMessage({ id, error: e.message }) } }
