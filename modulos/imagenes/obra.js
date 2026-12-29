/* Habla con los obreros */
export function obrero() {
  const w = new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), espera = new Map(); let n = 0, muerto = false
  const cae = m => { for (const [, no] of espera.values()) no(new Error(m)); espera.clear() }
  w.onmessage = ({ data }) => { const p = espera.get(data.id); espera.delete(data.id); data.error ? p?.[1](new Error(data.error)) : p?.[0](data.r) }
  w.onerror = e => { e.preventDefault?.(); cae('no hay memoria suficiente para esta foto.') }
  return { pide: (fn, a = {}, t = []) => new Promise((ok, no) => { if (muerto) return no(new Error('cerrado')); espera.set(++n, [ok, no]); w.postMessage({ id: n, fn, a }, t) }), cierra: () => { muerto = true; w.terminate(); espera.clear() } }
}
export const lienzo = (w, h, leer) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const x = c.getContext('2d', leer ? { willReadFrequently: true } : undefined); x.imageSmoothingQuality = 'high'; return c }
/** Desde la ventana, el navegador deja esto para cuando no tenga nada que hacer, y podía tardar 5 segundos. En un obrero empieza al momento */
export const aArchivo = async (c, type = 'image/png', quality) => { const o = obrero(); try { const bm = await createImageBitmap(c); return (await o.pide('codificar', { bm, type, quality }, [bm])).blob } catch { throw new Error('no hay memoria suficiente.') } finally { o.cierra() } }
/** Si se está pulsando algo, espera a soltarlo: redibujar en medio de un clic lo perdería */
let pulsado = false; const luego = new Set(), fin = () => { pulsado = false; setTimeout(() => { const l = [...luego]; luego.clear(); for (const fn of l) fn() }) }
addEventListener('pointerdown', () => { pulsado = true }, true); for (const e of ['pointerup', 'pointercancel', 'blur', 'dragend']) window.addEventListener(e, x => (e !== 'blur' || x.target === window) && fin(), true)
export const trasClic = fn => { if (pulsado) luego.add(fn); else fn() }
export const yaHecho = fn => luego.delete(fn)
export const EXT = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|hei[cf])$/i, HEIC = /\.hei[cf]$/i, PROY = /\.foliofoto$/i
