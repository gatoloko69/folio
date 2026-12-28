/* Cuentas con píxeles. No toca la pantalla ni el disco: lo usan el obrero y las pruebas. Los datos son RGBA de 8 bits */
export const NEUTRO = { expo: 0, contraste: 0, luces: 0, sombras: 0, blancos: 0, negros: 0, temp: 0, tinte: 0, sat: 0, inten: 0, claridad: 0, nitidez: 0, suave: 0, vineta: 0, grano: 0, mate: 0 }
/** Filtros: ajustes ya preparados. tonoS y tonoL tiñen las sombras y las luces */
export const FILTROS = {
  vivo: { nombre: 'Vivo', inten: 45, sat: 8, contraste: 14, claridad: 12 },
  calido: { nombre: 'Tarde', temp: 34, tinte: 4, luces: -12, sombras: 14, inten: 14 },
  frio: { nombre: 'Costa', temp: -30, expo: 6, contraste: 6, inten: 12 },
  cine: { nombre: 'Cine', contraste: 18, sat: -14, tonoS: [-10, 6, 18], tonoL: [16, 5, -14], vineta: 18 },
  mate: { nombre: 'Mate', mate: 44, contraste: -8, sat: -16, sombras: 12 },
  analogico: { nombre: 'Carrete', mate: 26, temp: 14, sat: -6, tonoS: [2, 8, 4], tonoL: [10, 4, -8], grano: 26, vineta: 14 },
  retrato: { nombre: 'Retrato', sombras: 22, luces: -14, temp: 8, claridad: -16, inten: 8, expo: 5 },
  comida: { nombre: 'Mesa', temp: 12, inten: 34, sombras: 18, claridad: 20, expo: 6 },
  paisaje: { nombre: 'Monte', luces: -26, sombras: 20, claridad: 30, inten: 34, nitidez: 14 },
  bn: { nombre: 'Gris', sat: -100, contraste: 12 },
  bnfuerte: { nombre: 'Contraluz', sat: -100, contraste: 46, claridad: 26, grano: 16, vineta: 20 },
  sepia: { nombre: 'Sepia', sat: -100, tonoS: [16, 4, -14], tonoL: [16, 6, -20], mate: 14 }
}
const lim = (v, a, b) => v < a ? a : v > b ? b : v
/** Suma el filtro a los ajustes que haya puesto la persona */
export function efectivo(aj = {}) {
  const r = { ...NEUTRO, tonoS: [0, 0, 0], tonoL: [0, 0, 0], curva: aj.curva || null }, p = FILTROS[aj.filtro], k = (aj.fuerza ?? 100) / 100
  for (const c of Object.keys(NEUTRO)) r[c] = lim((aj[c] || 0) + (p?.[c] || 0) * k, -100, 100)
  if (p) for (const c of ['tonoS', 'tonoL']) if (p[c]) r[c] = p[c].map(v => v * k)
  return r
}
const recta = c => !c || c.every(([x, y]) => x === y)
export const nada = aj => { if (!aj) return true; const e = efectivo(aj); return Object.keys(NEUTRO).every(c => !e[c]) && recta(e.curva) && ![...e.tonoS, ...e.tonoL].some(Boolean) }
/** Curva suave que pasa por los puntos y nunca hace ondas raras entre ellos (cúbica monótona) */
export function tablaCurva(pts) {
  const t = new Float32Array(256), p = [...pts].sort((a, b) => a[0] - b[0]), n = p.length, d = [], m = []
  for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / Math.max(1, p[i + 1][0] - p[i][0])
  for (let i = 0; i < n; i++) m[i] = i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const q = 3 / Math.sqrt(s); m[i] = q * a * d[i]; m[i + 1] = q * b * d[i] } }
  for (let x = 0, i = 0; x < 256; x++) {
    if (x <= p[0][0]) { t[x] = p[0][1]; continue } if (x >= p[n - 1][0]) { t[x] = p[n - 1][1]; continue }
    while (x > p[i + 1][0]) i++
    const h = p[i + 1][0] - p[i][0], u = (x - p[i][0]) / h, u2 = u * u, u3 = u2 * u
    t[x] = lim((2 * u3 - 3 * u2 + 1) * p[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * p[i + 1][1] + (u3 - u2) * h * m[i + 1], 0, 255)
  }
  return t
}
function tablas(e) {
  const ev = 2 ** (e.expo / 50 / 1.6), c = e.contraste / 100, bajo = e.negros < 0 ? -e.negros * 0.4 : 0, sube = e.negros > 0 ? e.negros * 0.35 : 0, techo = e.blancos > 0 ? 255 - e.blancos * 0.6 : 255, baja = e.blancos < 0 ? -e.blancos * 0.45 : 0
  const cur = recta(e.curva) ? null : tablaCurva(e.curva), te = e.temp / 100, ti = e.tinte / 100, gan = [1 + te * 0.2 + ti * 0.07, 1 - ti * 0.13, 1 - te * 0.24 + ti * 0.07], mate = e.mate / 100
  return gan.map(g => {
    const t = new Uint8ClampedArray(256)
    for (let i = 0; i < 256; i++) {
      let x = lim((i - bajo) / (techo - bajo), 0, 1); x = x * (255 - sube - baja) / 255 + sube / 255; x = lim(x * g, 0, 1)
      x = ev >= 1 ? 1 - (1 - x) ** ev : x * ev // al aclarar, las luces no se queman de golpe
      if (c > 0) { const s = x * x * (3 - 2 * x); x += (s - x) * c * 1.35; } else if (c < 0) x += (0.5 - x) * -c * 0.6
      let v = lim(x, 0, 1) * 255; if (cur) v = cur[Math.round(v)]; if (mate) v = 42 * mate + v * (1 - 0.2 * mate) ; t[i] = v
    }
    return t
  })
}
/** Desenfoque de caja en una sola lámina de números. Tarda lo mismo sea cual sea el radio */
function caja(a, w, h, r) {
  r = Math.max(1, Math.round(r)); const b = new Float32Array(a.length), n = 2 * r + 1
  for (let y = 0; y < h; y++) { const f = y * w; let s = a[f] * (r + 1); for (let i = 1; i <= r; i++) s += a[f + Math.min(w - 1, i)]; for (let x = 0; x < w; x++) { b[f + x] = s / n; s += a[f + Math.min(w - 1, x + r + 1)] - a[f + Math.max(0, x - r)] } }
  const s = new Float32Array(w); for (let x = 0; x < w; x++) s[x] = b[x] * (r + 1); for (let i = 1; i <= r; i++) { const f = Math.min(h - 1, i) * w; for (let x = 0; x < w; x++) s[x] += b[f + x] }
  for (let y = 0; y < h; y++) { const f = y * w, e = Math.min(h - 1, y + r + 1) * w, q = Math.max(0, y - r) * w; for (let x = 0; x < w; x++) { a[f + x] = s[x] / n; s[x] += b[e + x] - b[q + x] } }
  return a
}
function realza(d, w, h, r, k) {
  const n = w * h, l = new Float32Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) l[i] = 0.3 * d[j] + 0.59 * d[j + 1] + 0.11 * d[j + 2]
  const b = caja(l.slice(), w, h, r); if (r > 3) caja(b, w, h, r)
  for (let i = 0, j = 0; i < n; i++, j += 4) { const q = lim((l[i] - b[i]) * k, -60, 60); d[j] += q; d[j + 1] += q; d[j + 2] += q }
}
export function desenfoca(d, w, h, r) {
  if (r < 0.5) return d; const n = w * h, al = new Float32Array(n), ch = new Float32Array(n), v = Math.max(1, r / 1.7)
  for (let i = 0; i < n; i++) al[i] = d[i * 4 + 3]; let hueco = false; for (let i = 0; i < n; i++) if (al[i] < 255) { hueco = true; break }
  const a2 = hueco ? caja(caja(al.slice(), w, h, v), w, h, v) : al
  for (let c = 0; c < 3; c++) { for (let i = 0; i < n; i++) ch[i] = d[i * 4 + c] * al[i]; caja(ch, w, h, v); caja(ch, w, h, v); for (let i = 0; i < n; i++) d[i * 4 + c] = a2[i] > 0.01 ? ch[i] / a2[i] : 0 }
  if (hueco) for (let i = 0; i < n; i++) d[i * 4 + 3] = a2[i]; return d
}
/** Aplica los ajustes sobre los propios datos. Los tamaños van en proporción a la foto: la vista pequeña y la final se parecen */
export function ajustar(d, w, h, aj) {
  const e = efectivo(aj), [R, G, B] = tablas(e), lado = Math.max(w, h), n = d.length, S = new Float32Array(256), hayLuz = e.sombras || e.luces, tono = [...e.tonoS, ...e.tonoL].some(Boolean)
  for (let i = 0; i < 256; i++) { const x = i / 255; S[i] = e.sombras * 0.9 * x * (1 - x) ** 3 * 5.2 + e.luces * 0.9 * x ** 3 * (1 - x) * 5.2 }
  const sat = 1 + e.sat / 100 * (e.sat > 0 ? 0.9 : 1), inten = e.inten / 100, color = e.sat || e.inten, [s0, s1, s2] = e.tonoS, [l0, l1, l2] = e.tonoL
  for (let i = 0; i < n; i += 4) {
    if (!d[i + 3]) continue
    let r = R[d[i]], g = G[d[i + 1]], b = B[d[i + 2]]
    if (hayLuz) { const l = (77 * r + 150 * g + 29 * b) >> 8, q = S[l], m = 1 + q / (l + 12) / 2; r = r * m + q / 2; g = g * m + q / 2; b = b * m + q / 2 }
    if (color) { const l = 0.299 * r + 0.587 * g + 0.114 * b; let k = sat; if (inten) { const mx = r > g ? (r > b ? r : b) : g > b ? g : b, mn = r < g ? (r < b ? r : b) : g < b ? g : b, viva = mx > 0 ? (mx - mn) / mx : 0; k *= 1 + inten * (1 - viva) * (inten > 0 ? 1.1 : 0.9) } r = l + (r - l) * k; g = l + (g - l) * k; b = l + (b - l) * k }
    if (tono) { const x = lim((0.299 * r + 0.587 * g + 0.114 * b) / 255, 0, 1), y = 1 - x; r += s0 * y + l0 * x; g += s1 * y + l1 * x; b += s2 * y + l2 * x }
    d[i] = r; d[i + 1] = g; d[i + 2] = b
  }
  if (e.claridad) realza(d, w, h, Math.max(2, lado * 0.018), e.claridad / 100 * 0.75)
  if (e.nitidez > 0) realza(d, w, h, Math.max(1, lado / 2400), e.nitidez / 100 * 1.8)
  if (e.suave > 0) desenfoca(d, w, h, (e.suave / 100) ** 1.6 * lado * 0.03)
  if (e.vineta || e.grano > 0) {
    const v = e.vineta / 100, gr = Math.max(0, e.grano) * 0.42, cel = Math.max(1, Math.round(lado / 2000)), cx = w / 2, cy = h / 2
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const dx = (x - cx) / cx, dy = (y - cy) / cy, z = lim(((dx * dx + dy * dy) / 2 - 0.16) / 0.84, 0, 1), k = v > 0 ? 1 - v * 0.85 * z : 1; let m = v < 0 ? -v * 190 * z : 0
      if (gr) { let q = Math.imul((x / cel | 0) + 1, 374761393) ^ Math.imul((y / cel | 0) + 1, 668265263); q = Math.imul(q ^ q >>> 13, 1274126177); m += (((q ^ q >>> 16) & 255) / 255 - 0.5) * gr }
      d[i] = d[i] * k + m; d[i + 1] = d[i + 1] * k + m; d[i + 2] = d[i + 2] * k + m
    }
  }
  return d
}
export function histograma(d) { const r = new Uint32Array(256), g = new Uint32Array(256), b = new Uint32Array(256), l = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; r[d[i]]++; g[d[i + 1]]++; b[d[i + 2]]++; l[(77 * d[i] + 150 * d[i + 1] + 29 * d[i + 2]) >> 8]++ } return { r, g, b, l } }
/** Mejora automática: devuelve valores de los mandos, para que se vean y se puedan cambiar */
export function automatico(d) {
  const { r, g, b, l } = histograma(d), n = l.reduce((a, x) => a + x, 0); if (!n) return {}
  const corte = q => { let s = 0; for (let i = 0; i < 256; i++) { s += l[i]; if (s >= n * q) return i } return 255 }, media = h => h.reduce((a, x, i) => a + x * i, 0) / n, lo = corte(0.004), hi = corte(0.996), m = media(l), [mr, mg, mb] = [media(r), media(g), media(b)]
  const negros = Math.round(lim(lo / 0.4, 0, 55) * 0.8), blancos = Math.round(lim((255 - hi) / 0.6, 0, 60) * 0.7), m2 = lim((m - negros * 0.4) / (255 - blancos * 0.6 - negros * 0.4), 0.02, 0.98), falta = lim(0.47 - m2, -0.25, 0.25), des = (mr - mb) / Math.max(30, mg)
  return { negros: -negros, blancos, expo: Math.round(falta * (falta > 0 ? 110 : 60)), sombras: Math.round(lim((corte(0.25) < 60 ? 60 - corte(0.25) : 0) * 0.5, 0, 28)), temp: Math.round(lim(-des * 14, -8, 8)), inten: 10, claridad: 8 }
}
/** Varita: qué píxeles se parecen al tocado. Contigua: solo los que se tocan entre sí */
export function varita(d, w, h, x, y, tol, junta = true) {
  const m = new Uint8Array(w * h), o = (y * w + x) * 4, [r, g, b, a] = d.subarray(o, o + 4), t = (tol / 100 * 260) ** 2 + 1
  const si = p => { const i = p * 4, q = d[i + 3]; if (a < 8 || q < 8) return a < 8 && q < 8; const u = d[i] - r, v = d[i + 1] - g, z = d[i + 2] - b; return 0.9 * u * u + 1.4 * v * v + 0.7 * z * z <= t }
  if (!junta) { for (let p = 0; p < m.length; p++) if (si(p)) m[p] = 255; return m }
  const pila = [y * w + x]
  while (pila.length) {
    let p = pila.pop(); if (m[p] || !si(p)) continue; const f = p - p % w; let i = p, e = p; while (i > f && !m[i - 1] && si(i - 1)) i--; while (e < f + w - 1 && !m[e + 1] && si(e + 1)) e++
    for (const s of [-w, w]) { let dentro = false; for (let q = i; q <= e; q++) { if (s < 0) m[q] = 255; const z = q + s; if (z < 0 || z >= m.length) continue; const v = !m[z] && si(z); if (v && !dentro) pila.push(z); dentro = v } }
  }
  return m
}
/** Fondo liso: lo que se parece a las cuatro esquinas y toca el borde */
export function fondoLiso(d, w, h, tol) {
  const m = new Uint8Array(w * h); for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) { if (m[y * w + x]) continue; const q = varita(d, w, h, x, y, tol); for (let i = 0; i < m.length; i++) if (q[i]) m[i] = 255 }
  return m
}
/** Bordes de una selección: cada contorno cerrado es una lista de esquinas [x,y] */
export function contorno(m, w, h) {
  const en = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] > 127, W = w + 1, sale = new Map(), pon = (a, b) => { const l = sale.get(a); l ? l.push(b) : sale.set(a, [b]) }
  // cada lado va con lo elegido a su derecha: así los tramos encajan uno detrás de otro
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { const c = en(x, y), p = y * W + x; if (c !== en(x, y - 1)) c ? pon(p, p + 1) : pon(p + 1, p); if (c !== en(x - 1, y)) c ? pon(p + W, p) : pon(p, p + W) }
  const r = []
  for (const [ini, l] of sale) while (l.length) {
    const v = []; let p = ini, dir = 0; do { const q = sale.get(p)?.pop(); if (q === undefined) break; if (q - p !== dir) v.push([p % W, p / W | 0]); dir = q - p; p = q } while (p !== ini); r.push(v)
  }
  return r
}
/** Quita una mancha: busca cerca un trozo parecido por los bordes, lo copia y funde el color. m = lo pintado (0 a 255) */
export function sanar(d, w, h, m) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) return d
  const g = Math.max(2, Math.round(Math.max(x1 - x0, y1 - y0) * 0.06)), en = (x, y) => m[y * w + x] > 8, borde = []
  for (let y = Math.max(0, y0 - g); y <= Math.min(h - 1, y1 + g); y++) for (let x = Math.max(0, x0 - g); x <= Math.min(w - 1, x1 + g); x++) { if (en(x, y) || d[(y * w + x) * 4 + 3] < 200) continue; let c = false; for (let k = 1; k <= g && !c; k++) c = (x + k < w && en(x + k, y)) || (x - k >= 0 && en(x - k, y)) || (y + k < h && en(x, y + k)) || (y - k >= 0 && en(x, y - k)); if (c) borde.push(x, y) }
  if (borde.length < 8) return d
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, salto = Math.max(2, Math.floor(borde.length / 2 / 220) * 2); let mejor = Infinity, DX = 0, DY = 0
  const prueba = (dx, dy) => {
    if (x0 + dx - g < 0 || y0 + dy - g < 0 || x1 + dx + g >= w || y1 + dy + g >= h || (Math.abs(dx) < bw + g && Math.abs(dy) < bh + g)) return
    let s = 0, n = 0; for (let i = 0; i < borde.length; i += salto) { const p = (borde[i + 1] * w + borde[i]) * 4, q = p + (dy * w + dx) * 4; if (d[q + 3] < 200) return; const a = d[p] - d[q], b = d[p + 1] - d[q + 1], c = d[p + 2] - d[q + 2]; s += a * a + b * b + c * c; n++; if (s / 40 > mejor) return }
    s = s / n + (dx * dx + dy * dy) / (bw * bw + bh * bh) * 6; if (s < mejor) { mejor = s; DX = dx; DY = dy }
  }
  const px = Math.max(1, Math.round(bw / 7)), py = Math.max(1, Math.round(bh / 7)); for (let j = -28; j <= 28; j++) for (let i = -28; i <= 28; i++) prueba(i * px, j * py)
  if (mejor < Infinity) { const a = DX, b = DY; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) prueba(a + Math.round(i * px / 4), b + Math.round(j * py / 4)) }
  // diferencia de color en el borde, repartida hacia dentro sobre una rejilla pequeña
  const hay = mejor < Infinity, esc = Math.max(1, Math.max(bw, bh) / 72), W = Math.ceil((bw + 2 * g) / esc) + 1, H = Math.ceil((bh + 2 * g) / esc) + 1, ox = x0 - g, oy = y0 - g, sum = new Float32Array(W * H * 3), num = new Float32Array(W * H)
  for (let i = 0; i < borde.length; i += 2) { const p = (borde[i + 1] * w + borde[i]) * 4, q = p + (DY * w + DX) * 4, c = Math.min(W - 1, (borde[i] - ox) / esc | 0) + Math.min(H - 1, (borde[i + 1] - oy) / esc | 0) * W; for (let k = 0; k < 3; k++) sum[c * 3 + k] += d[p + k] - (hay ? d[q + k] : 0); num[c]++ }
  const tot = [0, 0, 0]; let tn = 0; for (let c = 0; c < num.length; c++) if (num[c]) { for (let k = 0; k < 3; k++) { sum[c * 3 + k] /= num[c]; tot[k] += sum[c * 3 + k] } tn++ }
  for (let c = 0; c < num.length; c++) if (!num[c]) for (let k = 0; k < 3; k++) sum[c * 3 + k] = tot[k] / tn
  for (let v = 0; v < 260; v++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; if (num[c]) continue; for (let k = 0; k < 3; k++) { const f = i => sum[i * 3 + k], me = f(c); sum[c * 3 + k] = ((x ? f(c - 1) : me) + (x < W - 1 ? f(c + 1) : me) + (y ? f(c - W) : me) + (y < H - 1 ? f(c + W) : me)) / 4 } }
  const o = new Uint8ClampedArray(d), cel = (X, Y, k) => sum[(lim(Y, 0, H - 1) * W + lim(X, 0, W - 1)) * 3 + k]
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const p = y * w + x, a = m[p] / 255; if (a <= 0) continue; const q = (p + DY * w + DX) * 4, fx = (x - ox) / esc - 0.5, fy = (y - oy) / esc - 0.5, X = Math.floor(fx), Y = Math.floor(fy), u = fx - X, v = fy - Y
    for (let k = 0; k < 3; k++) { const c = (cel(X, Y, k) * (1 - u) + cel(X + 1, Y, k) * u) * (1 - v) + (cel(X, Y + 1, k) * (1 - u) + cel(X + 1, Y + 1, k) * u) * v; d[p * 4 + k] = o[p * 4 + k] * (1 - a) + ((hay ? o[q + k] : 0) + c) * a }
  }
  return d
}
