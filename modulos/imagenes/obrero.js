/* Trabaja aparte para que la ventana no se congele. Recibe { id, fn, a } y contesta { id, r } o { id, error } */
import { ajustar, nada, varita, fondoLiso, sanar, automatico, histograma, FILTROS } from './pixeles.js'
import { leerExif, ponerExif } from './exif.js'
const guardado = new Map(), MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
let marca = null
const lienzo = (w, h) => { const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x] }
const abre = async b => { try { return await createImageBitmap(new Blob([b])) } catch { throw new Error('No se puede leer. Puede estar dañada o ser de un tipo que Folio no conoce.') } }
/** Tamaño de salida según lo pedido. Nunca agranda, salvo con porcentaje */
export const medida = (w, h, t) => { const v = +t?.v || 0; if (!v || !t.modo || t.modo === 'no') return [w, h]; const k = t.modo === 'por' ? v / 100 : Math.min(1, v / (t.modo === 'ancho' ? w : t.modo === 'alto' ? h : Math.max(w, h))); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))] }
function ponMarca(x, w, h, m) {
  const lado = Math.min(w, h), mar = lado * 0.035, col = m.pos % 3, fil = m.pos / 3 | 0; x.save(); x.globalAlpha = (m.op ?? 70) / 100
  const sitio = (a, b) => [col === 0 ? mar : col === 1 ? (w - a) / 2 : w - a - mar, fil === 0 ? mar : fil === 1 ? (h - b) / 2 : h - b - mar]
  if (m.tipo === 'imagen' && marca) { const a = w * (m.tam || 20) / 100, b = a * marca.height / marca.width, [px, py] = sitio(a, b); x.drawImage(marca, px, py, a, b) }
  else if (m.tipo === 'texto' && m.texto?.trim()) {
    let t = w * (m.tam || 20) / 100 / 4; const f = () => { x.font = `600 ${t}px "Segoe UI",Arial,sans-serif` }; f(); const a0 = x.measureText(m.texto).width; if (a0 > w - 2 * mar) { t *= (w - 2 * mar) / a0; f() }
    const a = x.measureText(m.texto).width, [px, py] = sitio(a, t * 1.1); x.textBaseline = 'top'; x.fillStyle = m.color || '#ffffff'; x.shadowColor = /^#[0-7]/.test(m.color || '#fff') ? '#ffffff90' : '#00000090'; x.shadowBlur = t * 0.18; x.fillText(m.texto, px, py)
  }
  x.restore()
}
async function codifica(c, f, q, max) {
  const hace = async (l, k) => l.convertToBlob({ type: MIME[f], quality: k / 100 }); let b = await hace(c, q); if (!max || b.size <= max) return b
  if (f !== 'png') { let lo = 35, hi = q, ok = null; while (hi - lo > 3) { const m = (lo + hi) >> 1, z = await hace(c, m); if (z.size <= max) { ok = z; lo = m } else hi = m } if (ok) return ok }
  for (let i = 0, k = 1; i < 14; i++) { k *= 0.82; const [d, x] = lienzo(c.width * k, c.height * k); x.drawImage(c, 0, 0, d.width, d.height); b = await hace(d, Math.min(q, 72)); if (b.size <= max || d.width < 60) return b }
  return b
}
async function procesar({ bytes, ext, r, giro = 0 }) {
  const u = new Uint8Array(bytes), ex = leerExif(u), bm = await abre(bytes); let c, x, w = bm.width, h = bm.height; const deW = w, deH = h
  const g = (giro % 4 + 4) % 4; if (g % 2) [w, h] = [h, w]
  let rx = 0, ry = 0, rw = w, rh = h, W = w, H = h; const R = r.recorte || {}
  if (R.modo === 'recortar' || R.modo === 'borde') { let [a, b] = R.prop.split(':').map(Number); if (R.girar !== false && a !== b && (w > h) !== (a > b)) [a, b] = [b, a]; const p = a / b; if (R.modo === 'recortar') { if (w / h > p) { rw = h * p; rx = (w - rw) / 2 } else { rh = w / p; ry = (h - rh) / 2 } W = rw; H = rh } else if (w / h > p) H = w / p; else W = h * p }
  const [fw, fh] = medida(W, H, r.tam), k = fw / W, f = r.salida.formato === 'igual' ? (/^(jpe?g|jfif|hei[cf])$/.test(ext) ? 'jpg' : ext === 'webp' ? 'webp' : 'png') : r.salida.formato
  ;[c, x] = lienzo(rw * k, rh * k); x.save(); x.scale(k, k); x.translate(-rx, -ry); x.translate(w / 2, h / 2); x.rotate(g * Math.PI / 2); x.drawImage(bm, -bm.width / 2, -bm.height / 2); x.restore(); bm.close()
  let aj = r.aj || {}
  if (r.auto || !nada(aj)) { const d = x.getImageData(0, 0, c.width, c.height); if (r.auto) { const z = automatico(d.data); aj = { ...aj }; for (const [n, v] of Object.entries(z)) aj[n] = (aj[n] || 0) + v } ajustar(d.data, c.width, c.height, aj); x.putImageData(d, 0, 0) }
  if (r.marca && r.marca.tipo !== 'no') ponMarca(x, c.width, c.height, r.marca)
  const m = r.borde?.v ? Math.round(Math.min(fw, fh) * r.borde.v / 100) : 0
  if (R.modo === 'borde' || m || f === 'jpg') { const [d, y] = lienzo(fw + 2 * m, fh + 2 * m); if (f === 'jpg') { y.fillStyle = '#fff'; y.fillRect(0, 0, d.width, d.height) } if (m) { y.fillStyle = r.borde.color; y.fillRect(0, 0, d.width, d.height) } if (R.modo === 'borde') { y.fillStyle = R.color; y.fillRect(m, m, fw, fh) } else if (m && f === 'jpg') { y.fillStyle = '#fff'; y.fillRect(m, m, fw, fh) } else if (m) y.clearRect(m, m, fw, fh); y.drawImage(c, m + Math.round((fw - c.width) / 2), m + Math.round((fh - c.height) / 2)); c = d }
  const b = await codifica(c, f, r.salida.calidad || 85, (+r.salida.max || 0) * 1024); let o = new Uint8Array(await b.arrayBuffer()); if (f === 'jpg' && r.datos !== 'nada') o = ponerExif(o, ex, r.datos === 'todo')
  const fin = await createImageBitmap(new Blob([o])), t = [fin.width, fin.height]; fin.close(); return { bytes: o, ext: f, w: t[0], h: t[1], deW, deH, fecha: ex?.fecha || null, pasa: !!r.salida.max && o.length > r.salida.max * 1024 }
}
const HACE = {
  ajustar({ clave, w, h, datos, aj, soltar }) { if (datos) { if (clave) { guardado.clear(); guardado.set(clave, datos) } } const b = clave ? guardado.get(clave) : datos; if (!b) return { falta: true }; const d = clave ? b.slice() : b; ajustar(d, w, h, aj); if (soltar) guardado.delete(clave); return { datos: d, w, h } },
  filtros({ w, h, datos, aj }) { return Object.keys(FILTROS).map(k => [k, ajustar(datos.slice(), w, h, { ...aj, filtro: k, fuerza: 100 })]) },
  automatico: ({ datos }) => automatico(datos), histograma: ({ datos }) => histograma(datos),
  varita: a => varita(a.datos, a.w, a.h, a.x, a.y, a.tol, a.junta), fondo: a => fondoLiso(a.datos, a.w, a.h, a.tol),
  sanar: a => sanar(a.datos, a.w, a.h, a.m),
  async mini({ bytes, lado = 320 }) { const b = await abre(bytes), k = Math.min(1, lado / Math.max(b.width, b.height)), [c, x] = lienzo(b.width * k, b.height * k); x.drawImage(b, 0, 0, c.width, c.height); const e = leerExif(new Uint8Array(bytes)), r = { bm: c.transferToImageBitmap(), w: b.width, h: b.height, ubicacion: !!e?.ubicacion, fecha: e?.fecha || null }; b.close(); return r },
  async marca({ bytes }) { marca?.close(); marca = bytes ? await abre(bytes) : null },
  async codificar({ bm, type, quality }) { const c = new OffscreenCanvas(bm.width, bm.height); c.getContext('2d').drawImage(bm, 0, 0); bm.close(); return { blob: await c.convertToBlob({ type, quality }) } },
  procesar, vaciar: () => guardado.clear()
}
self.onmessage = async ({ data: { id, fn, a } }) => {
  try { const r = await HACE[fn](a), t = r instanceof Object ? [r.datos?.buffer, r.bytes?.buffer, r.bm, r.buffer instanceof ArrayBuffer ? r.buffer : null].filter(Boolean) : []; self.postMessage({ id, r }, t) } catch (e) { self.postMessage({ id, error: e.message }) }
}
