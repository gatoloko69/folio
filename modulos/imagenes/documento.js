/* La foto abierta: capas, historial, y cómo se dibuja. No sabe nada de botones */
import { nada } from './pixeles.js'
import { lienzo, obrero } from './obra.js'
let N = 0, V = 0
export const nuevoId = () => 'c' + ++N, version = () => ++V
export const MEZCLAS = [['source-over', 'Normal'], ['multiply', 'Multiplicar'], ['screen', 'Trama'], ['overlay', 'Superponer'], ['soft-light', 'Luz suave'], ['hard-light', 'Luz fuerte'], ['darken', 'Oscurecer'], ['lighten', 'Aclarar'], ['color-dodge', 'Sobreexponer'], ['color-burn', 'Subexponer'], ['difference', 'Diferencia'], ['hue', 'Tono'], ['saturation', 'Saturación'], ['color', 'Color'], ['luminosity', 'Luminosidad']]
export const matriz = c => new DOMMatrix().translateSelf(c.cx, c.cy).rotateSelf(c.rot).scaleSelf(c.sx, c.sy).translateSelf(-c.w / 2, -c.h / 2)
export const punto = (m, x, y) => { const p = m.transformPoint({ x, y }); return [p.x, p.y] }
const COMUN = { visible: true, fija: false, op: 100, mezcla: 'source-over', sx: 1, sy: 1, rot: 0 }
export const capaImagen = (l, nombre, mas = {}) => ({ ...COMUN, id: nuevoId(), tipo: 'imagen', nombre, w: l.width, h: l.height, cx: l.width / 2, cy: l.height / 2, lienzo: l, v: version(), aj: {}, ...mas })
export const capaTexto = mas => medir({ ...COMUN, id: nuevoId(), tipo: 'texto', nombre: 'Texto', txt: 'Escribe aquí', fuente: 'Segoe UI', tam: 60, color: '#ffffff', negrita: true, cursiva: false, alinear: 'center', borde: 0, colorBorde: '#000000', sombra: true, fondo: '', ...mas })
export const capaForma = mas => ({ ...COMUN, id: nuevoId(), tipo: 'forma', nombre: 'Forma', forma: 'rect', w: 100, h: 100, relleno: '#2b8c6d', trazo: '', grosor: 8, radio: 0, ...mas })
const letra = c => `${c.cursiva ? 'italic ' : ''}${c.negrita ? 700 : 400} ${c.tam}px "${c.fuente}","Segoe UI",Arial,sans-serif`
const medidor = lienzo(1, 1).getContext('2d'), renglon = c => c.tam * 1.22, aire = c => (c.fondo ? c.tam * 0.32 : 0) + c.borde / 2 + 2
export function medir(c) { medidor.font = letra(c); const l = c.txt.split('\n'), m = aire(c); c.w = Math.max(c.tam * 0.4, ...l.map(t => medidor.measureText(t).width)) + 2 * m; c.h = l.length * renglon(c) + 2 * m; return c }
function dibujaTexto(x, c) {
  const l = c.txt.split('\n'), m = aire(c); if (c.fondo) { x.fillStyle = c.fondo; x.beginPath(); x.roundRect(0, 0, c.w, c.h, c.tam * 0.18); x.fill() }
  x.font = letra(c); x.textBaseline = 'middle'; x.textAlign = c.alinear; const px = c.alinear === 'left' ? m : c.alinear === 'right' ? c.w - m : c.w / 2
  l.forEach((t, i) => { const y = m + (i + 0.5) * renglon(c); x.save(); if (c.sombra) { const k = Math.hypot(x.getTransform().a, x.getTransform().b); x.shadowColor = '#00000088'; x.shadowBlur = c.tam * 0.14 * k; x.shadowOffsetY = c.tam * 0.04 * k } if (c.borde) { x.lineWidth = c.borde; x.lineJoin = 'round'; x.strokeStyle = c.colorBorde; x.strokeText(t, px, y); x.shadowColor = 'transparent' } x.fillStyle = c.color; x.fillText(t, px, y); x.restore() })
}
function dibujaForma(x, c) {
  const { w, h } = c, g = c.trazo ? c.grosor : 0; x.beginPath()
  if (c.forma === 'linea' || c.forma === 'flecha') {
    const y = h / 2, p = c.forma === 'flecha' ? Math.min(w * 0.6, Math.max(c.grosor * 3.4, 6)) : 0; x.strokeStyle = x.fillStyle = c.trazo || c.relleno; x.lineWidth = c.grosor; x.lineCap = 'round'; const e = Math.min(w / 2, c.grosor / 2); x.moveTo(e, y); x.lineTo(p ? w - p * 0.8 : w - e, y); x.stroke()
    if (p) { x.beginPath(); x.moveTo(w, y); x.lineTo(w - p, y - p * 0.55); x.lineTo(w - p, y + p * 0.55); x.closePath(); x.fill() } return
  }
  if (c.forma === 'elipse') x.ellipse(w / 2, h / 2, Math.max(0.5, (w - g) / 2), Math.max(0.5, (h - g) / 2), 0, 0, 7); else x.roundRect(g / 2, g / 2, Math.max(1, w - g), Math.max(1, h - g), Math.min(w, h) / 2 * c.radio / 100)
  if (c.relleno) { x.fillStyle = c.relleno; x.fill() } if (g) { x.strokeStyle = c.trazo; x.lineWidth = g; x.stroke() }
}
const PREVIA = 1400, HMAX = 80, PXMAX = 350e6
export class Documento {
  constructor({ w, h, capas, nombre = 'Sin título', ruta = null, exif = null }, avisa) {
    Object.assign(this, { w, h, capas, nombre, ruta, exif, avisa }); this.activa = capas.at(-1)?.id || null; this.pasos = []; this.pos = 0; this.rev = new Map(); this.ligero = obrero(); this.pesado = obrero(); this.enObrero = null; this.vivo = true; this.exigencia = 0; this.ultimo = this.foto()
  }
  get capa() { return this.capas.find(c => c.id === this.activa) || null }
  foto() { return { w: this.w, h: this.h, activa: this.activa, capas: this.capas.map(c => ({ ...c, aj: c.aj && structuredClone(c.aj) })) } }
  pon(f) { this.w = f.w; this.h = f.h; this.activa = f.activa; this.capas = f.capas.map(c => ({ ...c, aj: c.aj && structuredClone(c.aj) })); this.ultimo = this.foto() }
  /** Apunta en el historial lo que se acaba de cambiar */
  hecho(nombre, px = null) {
    this.pasos.length = this.pos; this.pasos.push({ nombre, antes: this.ultimo, despues: this.ultimo = this.foto(), px }); this.pos++
    let t = 0; for (let i = this.pasos.length - 1; i >= 0; i--) { const p = this.pasos[i].px; if (p) t += p.l.width * p.l.height * 4; if (t > PXMAX || this.pasos.length - i > HMAX) { this.pasos.splice(0, i + 1); this.pos -= i + 1; break } }
    this.avisa('cambio')
  }
  cruza(px) { const l = px.lienzo, x = l.getContext('2d'), q = lienzo(px.l.width, px.l.height); q.getContext('2d').drawImage(l, -px.x, -px.y); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.beginPath(); x.rect(px.x, px.y, q.width, q.height); x.clip(); x.drawImage(px.l, px.x, px.y); x.restore(); px.l = q }
  deshacer() { if (!this.pos) return false; const p = this.pasos[--this.pos]; if (p.px) this.cruza(p.px); this.pon(p.antes); this.avisa('cambio'); return p.nombre }
  rehacer() { if (this.pos >= this.pasos.length) return false; const p = this.pasos[this.pos++]; if (p.px) this.cruza(p.px); this.pon(p.despues); this.avisa('cambio'); return p.nombre }
  /** Cambia píxeles de una capa dentro de una zona, guardando lo que había */
  tocar(c, r, fn, nombre) {
    const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(c.w, Math.ceil(r.x + r.w)), y1 = Math.min(c.h, Math.ceil(r.y + r.h)); if (x1 <= x0 || y1 <= y0) return false
    const l = lienzo(x1 - x0, y1 - y0); l.getContext('2d').drawImage(c.lienzo, -x0, -y0); fn(c.lienzo.getContext('2d')); this.tocada(c, { x: x0, y: y0, l, lienzo: c.lienzo }, nombre); return true
  }
  tocada(c, px, nombre) { c.v = version(); this.hecho(nombre, px) }
  /* ---------- revelado: los ajustes se calculan aparte, primero en pequeño ---------- */
  llave(c) { return c.v + JSON.stringify(c.aj) }
  estado(c) { let r = this.rev.get(c.id); if (!r) this.rev.set(c.id, r = {}); return r }
  vista(c) {
    if (nada(c.aj)) { const r = this.rev.get(c.id); if (r) { r.res = r.lleno = null; r.quiere = null } return c.lienzo }
    const k = this.llave(c), r = this.estado(c); if (r.lleno?.k === k) return r.lleno.l; if (r.quiere !== k) { r.quiere = k; r.lleno = null; this.revela(c.id) } else if (r.res?.k === k) this.afina(c, r, k)
    return r.res?.l || c.lienzo
  }
  previa(c) { const r = this.estado(c); if (r.pv !== c.v) { const e = Math.min(1, PREVIA / Math.max(c.w, c.h)), l = lienzo(c.w * e, c.h * e, true); l.getContext('2d', { willReadFrequently: true }).drawImage(c.lienzo, 0, 0, l.width, l.height); r.p = l; r.pv = c.v } return r.p }
  datosPrevia(c) { const p = this.previa(c); return { w: p.width, h: p.height, datos: p.getContext('2d').getImageData(0, 0, p.width, p.height).data } }
  async revela(id) {
    const r = this.rev.get(id); if (r.ocupa) return; r.ocupa = true
    try { for (let c; this.vivo && r.quiere && r.res?.k !== r.quiere && (c = this.capas.find(x => x.id === id));) {
      const k = this.llave(c), clave = id + ':' + c.v, p = this.previa(c), aj = structuredClone(c.aj); let q = null; if (this.enObrero !== clave) { q = this.datosPrevia(c).datos; this.enObrero = clave }
      const o = await this.ligero.pide('ajustar', { clave, w: p.width, h: p.height, aj, datos: q }, q ? [q.buffer] : []); if (o.falta) { this.enObrero = null; continue }
      const l = lienzo(o.w, o.h, true); l.getContext('2d').putImageData(new ImageData(o.datos, o.w, o.h), 0, 0); r.res = { k, l }; r.quiere = this.llave(c); this.avisa('pinta', id)
    } } catch (e) { if (this.vivo) { console.error(e); r.quiere = null } } finally { r.ocupa = false }
  }
  /** Cuando la mano para y se mira de cerca, se calcula a tamaño real */
  afina(c, r, k) { const p = r.p; if (!p || p.width >= c.w || this.exigencia * Math.abs(c.sx) * c.w < p.width * 1.2) return; if (r.reloj && r.rk === k) return; clearTimeout(r.reloj); r.rk = k; r.reloj = setTimeout(async () => { try { if (this.vivo && this.llave(c) === k && this.capas.some(x => x.id === c.id)) { await this.completa(c); this.avisa('pinta', c.id) } } catch (e) { console.error(e) } finally { r.reloj = null } }, 450) }
  async completa(c) {
    if (nada(c.aj)) return c.lienzo; const k = this.llave(c), r = this.estado(c); if (r.lleno?.k === k) return r.lleno.l
    const t = lienzo(c.w, c.h, true), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c.lienzo, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data, o = await this.pesado.pide('ajustar', { w: t.width, h: t.height, datos: d, aj: structuredClone(c.aj) }, [d.buffer])
    x.putImageData(new ImageData(o.datos, o.w, o.h), 0, 0); if (r.quiere === k) r.lleno = { k, l: t }; return t
  }
  dibuja(x, M, { solo, fuente } = {}) {
    for (const c of this.capas) {
      if (!c.visible && !solo) continue; if (solo && !solo(c)) continue
      x.save(); x.setTransform(M.multiply(matriz(c))); x.globalAlpha = c.op / 100; x.globalCompositeOperation = c.mezcla; x.imageSmoothingQuality = 'high'
      if (c.tipo === 'imagen') x.drawImage(fuente ? fuente(c) : this.vista(c), 0, 0, c.w, c.h); else if (c.tipo === 'texto') dibujaTexto(x, c); else dibujaForma(x, c); x.restore()
    }
  }
  /** La foto acabada, a su tamaño o más pequeña */
  async compone(k = 1, { solo } = {}) {
    const m = new Map(); for (const c of this.capas) if (c.tipo === 'imagen' && (c.visible || solo) && (!solo || solo(c))) m.set(c.id, await this.completa(c))
    const l = lienzo(this.w * k, this.h * k); this.dibuja(l.getContext('2d'), new DOMMatrix().scaleSelf(l.width / this.w, l.height / this.h), { solo, fuente: c => m.get(c.id) }); return l
  }
  /* ---------- toda la foto ---------- */
  transforma(fn, w, h, nombre) { for (const c of this.capas) fn(c); this.w = Math.max(1, Math.round(w)); this.h = Math.max(1, Math.round(h)); if (nombre) this.hecho(nombre) }
  gira(g) { const { w, h } = this, s = g > 0; this.transforma(c => { [c.cx, c.cy] = s ? [h - c.cy, c.cx] : [c.cy, w - c.cx]; c.rot += s ? 90 : -90 }, h, w, 'Girar') }
  voltea(e) { const { w, h } = this; this.transforma(c => { if (e === 'x') { c.cx = w - c.cx; c.sx *= -1 } else { c.cy = h - c.cy; c.sy *= -1 } c.rot *= -1 }, w, h, 'Voltear') }
  recorta({ x, y, w, h, ang = 0 }) { const X = this.w / 2, Y = this.h / 2, a = ang * Math.PI / 180, s = Math.sin(a), k = Math.cos(a); this.transforma(c => { const u = c.cx - X, v = c.cy - Y; c.cx = X + u * k - v * s - x; c.cy = Y + u * s + v * k - y; c.rot += ang }, w, h, 'Recortar') }
  mide(w) { const k = w / this.w; this.transforma(c => { c.cx *= k; c.cy *= k; c.sx *= k; c.sy *= k }, w, this.h * k, 'Cambiar tamaño') }
  amplia(w, h, px, py) { const dx = (w - this.w) * px, dy = (h - this.h) * py; this.transforma(c => { c.cx += dx; c.cy += dy }, w, h, 'Tamaño del lienzo') }
  pone(c, nombre, junto = true) { const i = this.capas.findIndex(x => x.id === this.activa); this.capas.splice(junto && i >= 0 ? i + 1 : this.capas.length, 0, c); this.activa = c.id; if (nombre) this.hecho(nombre); return c }
  /* ---------- guardar con capas ---------- */
  async paquete() {
    const archivos = {}, capas = []; for (const c of [...this.capas]) { const { lienzo: l, fuente, vf, ...j } = c; if (l) { let g = Documento.hechos.get(l); if (vf === c.v && fuente) g = { b: fuente }; else if (g?.v !== c.v) { const v = c.v, b = await new Promise(ok => l.toBlob(ok, 'image/png')); if (!b) throw new Error('no hay memoria suficiente.'); g = { v, b: new Uint8Array(await b.arrayBuffer()) }; Documento.hechos.set(l, g) } j.archivo = c.id; archivos[c.id] = g.b } capas.push(j) }
    return { doc: { version: 1, w: this.w, h: this.h, nombre: this.nombre, ruta: this.ruta, activa: this.activa, capas }, archivos }
  }
  static async desde({ doc, archivos }, extra, avisa) {
    const nuevos = new Map(), capas = []; for (const j of doc.capas) { const { archivo, ...c } = j; const id = nuevoId(); nuevos.set(c.id, id); c.id = id; if (c.tipo === 'imagen') { const b = archivos[archivo]; if (!b) throw new Error('falta una capa en el proyecto.'); const bm = await createImageBitmap(new Blob([b])), l = lienzo(bm.width, bm.height); l.getContext('2d').drawImage(bm, 0, 0); bm.close(); c.lienzo = l; c.v = version(); c.vf = c.v; c.fuente = b } capas.push(c) }
    const d = new Documento({ w: doc.w, h: doc.h, nombre: doc.nombre, capas, ...extra }, avisa); d.activa = nuevos.get(doc.activa) || capas.at(-1)?.id; d.ultimo = d.foto(); return d
  }
  cierra() { this.vivo = false; for (const r of this.rev.values()) clearTimeout(r.reloj); this.ligero.cierra(); this.pesado.cierra(); this.rev.clear() }
}
Documento.hechos = new WeakMap()
