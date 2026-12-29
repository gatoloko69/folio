/* Lo que se pone encima de la captura. Medidas en píxeles de la captura; sin botones ni ventanas */
export const COLORES = [['#e5322d', 'Rojo'], ['#f2b705', 'Amarillo'], ['#1c8f5a', 'Verde'], ['#1f6fde', 'Azul'], ['#16191a', 'Negro']], GROSORES = [[3, 'Fino'], [5, 'Medio'], [9, 'Grueso']]
export const letra = m => m.g * 4 + 8 * m.e, renglon = m => letra(m) * 1.25
const fuente = m => `650 ${letra(m)}px "Segoe UI",Carlito,Arial,sans-serif`, medidor = document.createElement('canvas').getContext('2d')
/** Caja que ocupa, con el lado de arriba a la izquierda primero */
export function caja(m) {
  if (m.t === 'texto') { medidor.font = fuente(m); const l = m.txt.split('\n'); return { x: m.x0, y: m.y0, w: Math.max(letra(m) * 0.5, ...l.map(t => medidor.measureText(t).width)), h: l.length * renglon(m) } }
  return { x: Math.min(m.x0, m.x1), y: Math.min(m.y0, m.y1), w: Math.abs(m.x1 - m.x0), h: Math.abs(m.y1 - m.y0) }
}
export const puntos = m => m.t === 'texto' ? [] : m.t === 'flecha' ? [['x0', 'y0'], ['x1', 'y1']] : [['x0', 'y0'], ['x1', 'y0'], ['x1', 'y1'], ['x0', 'y1']]
const alSegmento = (m, x, y) => { const a = m.x1 - m.x0, b = m.y1 - m.y0, t = Math.max(0, Math.min(1, ((x - m.x0) * a + (y - m.y0) * b) / (a * a + b * b || 1))); return Math.hypot(x - m.x0 - a * t, y - m.y0 - b * t) }
export function toca(m, x, y, h) {
  if (m.t === 'flecha') return alSegmento(m, x, y) < h + m.g * 1.5
  const c = caja(m), dentro = q => x > c.x - q && x < c.x + c.w + q && y > c.y - q && y < c.y + c.h + q; return m.t === 'recuadro' ? dentro(h + m.g / 2) && !(c.w > 2 * h && c.h > 2 * h && dentro(-h - m.g / 2)) : dentro(m.t === 'texto' ? h : 0)
}
/** Un borde claro para que se vea también sobre un fondo del mismo color */
export function dibuja(x, m) {
  x.save(); x.lineJoin = x.lineCap = 'round'; const halo = 1.5 * m.e, c = caja(m)
  if (m.t === 'tapar') { x.fillStyle = '#16191a'; const a = Math.floor(c.x), b = Math.floor(c.y); x.fillRect(a, b, Math.ceil(c.x + c.w) - a, Math.ceil(c.y + c.h) - b) } // píxeles enteros y sin transparencia: debajo no queda nada
  else if (m.t === 'recuadro') { for (const [k, g] of [['#ffffffd9', m.g + 2 * halo], [m.c, m.g]]) { x.strokeStyle = k; x.lineWidth = g; x.beginPath(); x.roundRect(c.x, c.y, c.w, c.h, Math.min(m.g * 1.2, c.w / 2, c.h / 2)); x.stroke() } }
  else if (m.t === 'texto') { x.font = fuente(m); x.textBaseline = 'middle'; x.lineWidth = letra(m) * 0.2; x.strokeStyle = m.c === '#16191a' || m.c === '#1f6fde' || m.c === '#1c8f5a' || m.c === '#e5322d' ? '#fffffff0' : '#16191ae6'; x.fillStyle = m.c; m.txt.split('\n').forEach((t, i) => { const y = m.y0 + (i + 0.5) * renglon(m); x.strokeText(t, m.x0, y); x.fillText(t, m.x0, y) }) }
  else {
    const l = Math.hypot(m.x1 - m.x0, m.y1 - m.y0), p = Math.min(m.g * 4.2 + 4 * m.e, l * 0.75); x.translate(m.x1, m.y1); x.rotate(Math.atan2(m.y1 - m.y0, m.x1 - m.x0))
    const traza = () => { x.beginPath(); x.moveTo(-l, 0); x.lineTo(-p * 0.8, 0); x.stroke(); x.beginPath(); x.moveTo(0, 0); x.lineTo(-p, -p * 0.52); x.lineTo(-p, p * 0.52); x.closePath(); x.fill() }
    x.fillStyle = x.strokeStyle = '#ffffffd9'; x.lineWidth = m.g + 2 * halo; traza(); x.lineWidth = 2 * halo; x.stroke(); x.fillStyle = x.strokeStyle = m.c; x.lineWidth = m.g; traza()
  }
  x.restore()
}
