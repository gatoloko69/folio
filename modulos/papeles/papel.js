/* Encontrar el papel en la foto, ponerlo recto y limpiarlo. Solo cuentas, sin pantalla: se prueban solas.
   Las esquinas van siempre en este orden: arriba izquierda, arriba derecha, abajo derecha, abajo izquierda */

/* ---------- encontrar los bordes ---------- */
/** Media de 3x3 dos veces: quita el grano sin mover los bordes */
function suaviza(d, w, h) {
  const o = [0, 1, 2].map(() => new Float32Array(w * h)), t = new Float32Array(w * h)
  for (let c = 0; c < 3; c++) {
    const p = o[c]; for (let i = 0; i < w * h; i++) p[i] = d[i * 4 + c]
    for (let n = 0; n < 2; n++) {
      for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) t[i] = (p[x ? i - 1 : i] + p[i] + p[x < w - 1 ? i + 1 : i]) / 3
      for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) p[i] = (t[y ? i - w : i] + t[i] + t[y < h - 1 ? i + w : i]) / 3
    }
  }
  return o
}
/** Borra lo escrito: crece lo claro y luego vuelve a su sitio. Quedan los bordes del papel y no los de las letras */
function sinLetras(p, w, h, r) {
  const pasa = (o, mejor, dx, dy) => { const t = new Float32Array(o.length); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { let m = o[i]; for (let k = -r; k <= r; k++) { const X = x + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < w && Y < h) m = mejor(m, o[Y * w + X]) } t[i] = m } return t }
  return pasa(pasa(pasa(pasa(p, Math.max, 1, 0), Math.max, 0, 1), Math.min, 1, 0), Math.min, 0, 1)
}
const corte = (a, b) => { const k = a.c * b.s - a.s * b.c; return Math.abs(k) < 1e-6 ? null : [(a.r * b.s - b.r * a.s) / k, (b.r * a.c - a.r * b.c) / k] }
const area = q => Math.abs(q.reduce((s, [x, y], i) => { const [u, v] = q[(i + 1) % 4]; return s + x * v - u * y }, 0)) / 2
/** Recibe la foto en pequeño (unos 480 de lado). Devuelve las esquinas de 0 a 1 y si se fía de ellas */
export function buscaPapel({ datos, w, h }) {
  const P0 = suaviza(datos, w, h), P = P0.map(p => sinLetras(p, w, h, Math.max(2, Math.round(Math.max(w, h) / 90)))), N = 180, D = Math.ceil(Math.hypot(w, h)), votos = new Float32Array(N * (2 * D + 1)), cos = [], sen = []
  for (let a = 0; a < N; a++) { cos.push(Math.cos(a * Math.PI / N)); sen.push(Math.sin(a * Math.PI / N)) }
  /* cada punto de borde vota solo por las rectas que van en su dirección */
  const mag = new Float32Array(w * h), dir = new Float32Array(w * h), hist = new Uint32Array(1024)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; let m = 0, A = 0
    for (const p of P) { const gx = p[i + 1] - p[i - 1] + (p[i + 1 - w] - p[i - 1 - w] + p[i + 1 + w] - p[i - 1 + w]) / 2, gy = p[i + w] - p[i - w] + (p[i + w - 1] - p[i - w - 1] + p[i + w + 1] - p[i - w + 1]) / 2, q = Math.hypot(gx, gy); if (q > m) { m = q; A = Math.atan2(gy, gx) } }
    mag[i] = m; dir[i] = A; hist[Math.min(1023, m | 0)]++
  }
  let queda = w * h * 0.14, umbral = 1023; while (umbral > 7 && queda > 0) queda -= hist[umbral--]
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i]; if (m <= umbral) continue
    const dx = Math.round(Math.cos(dir[i])), dy = Math.round(Math.sin(dir[i])); if (mag[i + dx + dy * w] > m || mag[i - dx - dy * w] > m) continue
    const a0 = Math.round((dir[i] < 0 ? dir[i] + Math.PI : dir[i]) * N / Math.PI), v = Math.min(3, Math.sqrt(m / umbral))
    for (let k = -3; k <= 3; k++) { const a = (a0 + k + N) % N; votos[a * (2 * D + 1) + Math.round(x * cos[a] + y * sen[a]) + D] += v }
  }
  /* las rectas con más votos, sin repetir las casi iguales. Los bordes de la foto también valen, por si el papel se sale */
  const saca = tumbada => {
    const l = [], c = []; for (let a = 0; a < N; a++) { if ((a > 45 && a < 135) !== tumbada) continue; for (let r = 1; r < 2 * D; r++) { const i = a * (2 * D + 1) + r, v = votos[i]; if (v > Math.min(w, h) * 0.09 && v >= votos[i - 1] && v >= votos[i + 1]) c.push([v, a, r - D]) } }
    c.sort((a, b) => b[0] - a[0]); const med = tumbada ? w / 2 : h / 2, cruce = (a, r) => tumbada ? (r - med * cos[a]) / sen[a] : (r - med * sen[a]) / cos[a]
    for (const [v, a, r] of c) { const p = cruce(a, r); if (l.some(o => { const q = Math.abs(o.a - a); return Math.abs(o.p - p) < 5 && Math.min(q, N - q) < 4 })) continue; l.push({ v, a, p, c: cos[a], s: sen[a], r }); if (l.length === 14) break }
    const a = tumbada ? N / 2 : 0, f = tumbada ? h - 1 : w - 1; for (const r of [0, f]) l.push({ v: 0, a, p: r, c: cos[a], s: sen[a], r, foto: true }); return l.sort((x, y) => x.p - y.p)
  }
  const H = saca(true), V = saca(false)
  /** Cuánto de ese lado es un borde de verdad: a un lado y a otro tiene que haber colores distintos, y no solo una raya */
  const memo = new Map(), apoyo = (p, q, foto, k) => {
    if (foto) return 0.3; if (memo.has(k)) return memo.get(k)
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(12, L / 4 | 0), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L; let si = 0, luz = 0
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; let mejor = 0, claro = 0 // hacia dentro es a la derecha de la marcha
      for (const o of [-1.5, 0, 1.5]) { const a = (Math.round(y + ux * (3.5 + o)) * w + Math.round(x - uy * (3.5 + o))), b = (Math.round(y - ux * (3.5 - o)) * w + Math.round(x + uy * (3.5 - o))), en = i => i >= 0 && i < w * h; if (!en(a) || !en(b)) continue; let m = 0, s = 0; for (const c of P) { const d = c[a] - c[b]; m = Math.max(m, Math.abs(d)); s += d } if (m > mejor) { mejor = m; claro = s } }
      if (mejor > Math.max(6, umbral * 0.5)) { si++; luz += Math.sign(claro) }
    }
    const r = si / n * (0.72 + 0.28 * Math.max(0, luz / Math.max(1, si))); memo.set(k, r); return r // el papel suele ser más claro que la mesa
  }
  let mejor = null
  for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) if (H[j].p - H[i].p > h * 0.2) for (let k = 0; k < V.length; k++) for (let l = k + 1; l < V.length; l++) {
    if (V[l].p - V[k].p <= w * 0.2) continue; const fuera = H[i].foto + H[j].foto + V[k].foto + V[l].foto; if (fuera > 2) continue
    const q = [corte(H[i], V[k]), corte(H[i], V[l]), corte(H[j], V[l]), corte(H[j], V[k])]; if (q.some(p => !p || p[0] < -w * 0.03 || p[1] < -h * 0.03 || p[0] > w * 1.03 || p[1] > h * 1.03)) continue
    let malo = false; for (let n = 0; n < 4; n++) { const [a, b, c] = [q[(n + 3) % 4], q[n], q[(n + 1) % 4]], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], g = Math.abs((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)); if (g > 0.64 || v[0] * u[1] - v[1] * u[0] <= 0) malo = true } if (malo) continue
    const A = area(q) / (w * h); if (A < 0.09) continue
    const s = [apoyo(q[0], q[1], H[i].foto, `${i},${k},${l},a`), apoyo(q[1], q[2], V[l].foto, `${l},${i},${j},b`), apoyo(q[2], q[3], H[j].foto, `${j},${k},${l},c`), apoyo(q[3], q[0], V[k].foto, `${k},${i},${j},d`)], media = (s[0] + s[1] + s[2] + s[3]) / 4, peor = Math.min(...s)
    const nota = media * 0.7 + peor * 0.3 + Math.sqrt(A) * 0.22; if (!mejor || nota > mejor.nota) mejor = { nota, media, peor, q, fuera, A }
  }
  if (!mejor || mejor.media < 0.5 || mejor.peor < 0.28) return { esquinas: [[0, 0], [1, 0], [1, 1], [0, 1]], seguro: false }
  const lim = v => Math.max(0, Math.min(1, v)); return { esquinas: afina(P0, w, h, mejor.q).map(([x, y]) => [lim((x + 0.5) / w), lim((y + 0.5) / h)]), seguro: mejor.media > 0.62 && mejor.peor > (mejor.fuera ? 0.29 : 0.4) }
}
/** Mueve cada lado al punto exacto donde cambia el color, y vuelve a cortar */
function afina(P, w, h, q) {
  const l = q.map((p, n) => {
    const z = q[(n + 1) % 4], L = Math.hypot(z[0] - p[0], z[1] - p[1]), ux = (z[0] - p[0]) / L, uy = (z[1] - p[1]) / L, pts = [], de = (c, x, y) => { const a = Math.max(0, Math.min(w - 1.001, x)), b = Math.max(0, Math.min(h - 1.001, y)), i = a | 0, j = b | 0, s = a - i, t = b - j, o = j * w + i; return (c[o] * (1 - s) + c[o + 1] * s) * (1 - t) + (c[o + w] * (1 - s) + c[o + w + 1] * s) * t }
    for (let t = 0.06; t < 0.95; t += Math.max(0.01, 4 / L)) { const x = p[0] + ux * L * t, y = p[1] + uy * L * t; let m = 0, d = 0; for (let o = -4; o <= 4; o += 0.5) { let g = 0; for (const c of P) g = Math.max(g, Math.abs(de(c, x - uy * (o + 1), y + ux * (o + 1)) - de(c, x - uy * (o - 1), y + ux * (o - 1)))); if (g > m) { m = g; d = o } } if (m > 8) pts.push([t * L, d]) }
    if (pts.length < 8) return [p, z]
    let b = pts, a = 0, c = 0; for (let k = 0; k < 3; k++) { let n = 0, sx = 0, sy = 0, xx = 0, xy = 0; for (const [x, y] of b) { n++; sx += x; sy += y; xx += x * x; xy += x * y } const D = n * xx - sx * sx; if (!D) break; a = (n * xy - sx * sy) / D; c = (sy - a * sx) / n; const r = pts.filter(([x, y]) => Math.abs(y - a * x - c) < [2, 1.2, 1][k]); if (r.length < 8) break; b = r }
    if (Math.abs(a) > 0.05 || b.length < pts.length * 0.4) return [p, z]; const en = s => { const o = a * s + c; return [p[0] + ux * s - uy * o, p[1] + uy * s + ux * o] }; return [en(0), en(L)]
  })
  return q.map((p, n) => { const [a, b] = l[(n + 3) % 4], [c, d] = l[n], k = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]); if (Math.abs(k) < 1e-6) return p; const u = a[0] * b[1] - a[1] * b[0], v = c[0] * d[1] - c[1] * d[0], r = [(u * (c[0] - d[0]) - (a[0] - b[0]) * v) / k, (u * (c[1] - d[1]) - (a[1] - b[1]) * v) / k]; return Math.hypot(r[0] - p[0], r[1] - p[1]) < 14 ? r : p })
}

/* ---------- ponerlo recto ---------- */
export const valen = q => q.every((b, n) => { const a = q[(n + 3) % 4], c = q[(n + 1) % 4]; return (c[0] - b[0]) * (a[1] - b[1]) - (c[1] - b[1]) * (a[0] - b[0]) > 0 }) && area(q) > 0.002
/** De la hoja recta (0 a 1) a la foto */
export function reglas(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, a = x1 - x2, b = x3 - x2, c = x0 - x1 + x2 - x3, d = y1 - y2, e = y3 - y2, f = y0 - y1 + y2 - y3, k = a * e - b * d, g = (c * e - b * f) / k, h = (a * f - c * d) / k
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h]
}
const A4 = 297 / 210
/** Proporción de verdad del papel, contando con que la foto está hecha de lado. Si se parece a un A4, es un A4 */
export function medidas(q, w, h, tope = 2339) {
  const p = q.map(([x, y]) => [x * w, y * h]), d = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]), W = Math.max(d(0, 1), d(3, 2)), H = Math.max(d(0, 3), d(1, 2)); let k = (d(0, 3) + d(1, 2)) / (d(0, 1) + d(3, 2))
  const R = reglas(p.map(([x, y]) => [x - w / 2, y - h / 2])), [a, b, , c, e, , g, i] = R
  if (Math.abs(g * i) > 1e-3) { const f2 = -(a * b + c * e) / (g * i), F = Math.hypot(w, h); if (f2 > (F * 0.4) ** 2 && f2 < (F * 3) ** 2) { const r = Math.sqrt((b * b / f2 + e * e / f2 + i * i) / (a * a / f2 + c * c / f2 + g * g)); if (r / k > 0.6 && r / k < 1.67) k = r } }
  const cerca = v => Math.abs(k / v - 1) < 0.09; const simple = (d(0, 3) + d(1, 2)) / (d(0, 1) + d(3, 2)); if (cerca(A4) || Math.abs(simple / A4 - 1) < 0.05) k = A4; else if (cerca(1 / A4) || Math.abs(simple * A4 - 1) < 0.05) k = 1 / A4
  let sw = Math.max(W, H / k), sh = sw * k; const z = Math.min(1, tope / Math.max(sw, sh)); return { w: Math.max(8, Math.round(sw * z)), h: Math.max(8, Math.round(sh * z)), a4: k === A4 || k === 1 / A4 }
}
/** giro: cuartos de vuelta a la derecha. margen: lo que se recorta por dentro, para que no asome un hilo de mesa */
export function endereza({ datos, w, h }, q, t, giro = 0, margen = 0) {
  const R = reglas(q.map(([x, y]) => [x * w - 0.5, y * h - 0.5])), g = (giro % 4 + 4) % 4, [W, H] = g % 2 ? [t.h, t.w] : [t.w, t.h], o = new Uint8ClampedArray(W * H * 4)
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const a = margen + (x + 0.5) / W * (1 - 2 * margen), b = margen + (y + 0.5) / H * (1 - 2 * margen), u = g === 0 ? a : g === 1 ? b : g === 2 ? 1 - a : 1 - b, v = g === 0 ? b : g === 1 ? 1 - a : g === 2 ? 1 - b : a, k = R[6] * u + R[7] * v + 1
    const X = Math.max(0, Math.min(w - 1.001, (R[0] * u + R[1] * v + R[2]) / k)), Y = Math.max(0, Math.min(h - 1.001, (R[3] * u + R[4] * v + R[5]) / k)), m = X | 0, n = Y | 0, s = X - m, r = Y - n, p = (n * w + m) * 4, z = p + w * 4, c0 = (1 - s) * (1 - r), c1 = s * (1 - r), c2 = (1 - s) * r, c3 = s * r
    o[i] = datos[p] * c0 + datos[p + 4] * c1 + datos[z] * c2 + datos[z + 4] * c3; o[i + 1] = datos[p + 1] * c0 + datos[p + 5] * c1 + datos[z + 1] * c2 + datos[z + 5] * c3; o[i + 2] = datos[p + 2] * c0 + datos[p + 6] * c1 + datos[z + 2] * c2 + datos[z + 6] * c3; o[i + 3] = 255
  }
  return { datos: o, w: W, h: H }
}

/* ---------- limpiarlo ---------- */
/** Color del papel en cada zona, con sus sombras. Las fotos y los recuadros oscuros no cuentan como sombra */
function fondo(d, w, h) {
  const L = Math.max(6, Math.round(Math.max(w, h) / 90)), a = Math.ceil(w / L), b = Math.ceil(h / L), F = [0, 1, 2].map(() => new Float32Array(a * b)), luz = new Float32Array(a * b), paso = Math.max(1, L / 10 | 0)
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
    const l = []; for (let y = j * L; y < Math.min(h, (j + 1) * L); y += paso) for (let x = i * L; x < Math.min(w, (i + 1) * L); x += paso) { const p = (y * w + x) * 4; l.push([d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11, p]) }
    l.sort((m, n) => n[0] - m[0]); const m = l.slice(l.length * 0.08 | 0, Math.max(1, Math.ceil(l.length * 0.3))), k = j * a + i; for (let c = 0; c < 3; c++) F[c][k] = m.reduce((s, x) => s + d[x[1] + c], 0) / m.length; luz[k] = m.reduce((s, x) => s + x[0], 0) / m.length
  }
  /* una casilla mucho más oscura que lo mejor de sus vecinas no es papel: se rellena con las de alrededor */
  const max = (p, r) => { let o = p; for (const [dx, dy] of [[1, 0], [0, 1]]) { const t = new Float32Array(o.length); for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { let m = 0; for (let k = -r; k <= r; k++) { const X = x + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < a && Y < b) m = Math.max(m, o[Y * a + X]) } t[y * a + x] = m } o = t } return o }
  const cerca = max(luz, 3), lejos = max(luz, 9); let bien = luz.map((v, i) => +(v > cerca[i] * 0.86 && v > lejos[i] * 0.55 && v > 28)); if (!bien.some(Boolean)) bien = bien.fill(1)
  /* el filo de una sombra oscurece poco a poco: se llega a él paso a paso desde el papel. Un recuadro impreso empieza de golpe */
  for (const cola = [...bien.keys()].filter(i => bien[i]); cola.length;) { const i = cola.pop(), x = i % a; for (const j of [x ? i - 1 : -1, x < a - 1 ? i + 1 : -1, i - a, i + a]) if (j >= 0 && j < a * b && !bien[j] && luz[j] > 28 && luz[j] > luz[i] * 0.88) { bien[j] = 1; cola.push(j) } }
  for (let n = 0; n < a + b && bien.some(v => !v); n++) { const s = bien.slice(); for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const i = y * a + x; if (bien[i]) continue; let k = 0; const t = [0, 0, 0]; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= a || Y >= b || !bien[Y * a + X]) continue; k++; for (let c = 0; c < 3; c++) t[c] += F[c][Y * a + X] } if (k) { for (let c = 0; c < 3; c++) F[c][i] = t[c] / k; s[i] = 1 } } bien = s }
  for (const p of F) { const t = p.slice(); for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { let s = 0, k = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= a || Y >= b) continue; const q = u && v ? 1 : u || v ? 2 : 4; s += t[Y * a + X] * q; k += q } p[y * a + x] = s / k } }
  return { F, a, b, L }
}
/** modo: 'color', 'bn' o 'foto' (sin tocar). Cambia la misma imagen */
export function limpia(im, modo) {
  if (modo === 'foto') return im; const { datos: d, w, h } = im, { F, a, b, L } = fondo(d, w, h), hist = new Uint32Array(256), f = [0, 0, 0]
  const cada = fn => { for (let y = 0, i = 0; y < h; y++) { const v = Math.max(0, Math.min(b - 1, (y + 0.5) / L - 0.5)), j = Math.min(b - 1, v | 0), t = v - j, j2 = Math.min(b - 1, j + 1) * a, j1 = j * a; for (let x = 0; x < w; x++, i += 4) { const u = Math.max(0, Math.min(a - 1, (x + 0.5) / L - 0.5)), m = u | 0, s = u - m, n = Math.min(a - 1, m + 1); for (let c = 0; c < 3; c++) { const p = F[c]; f[c] = Math.max(1, (p[j1 + m] * (1 - s) + p[j1 + n] * s) * (1 - t) + (p[j2 + m] * (1 - s) + p[j2 + n] * s) * t) } fn(i) } } }
  cada(i => { const v = (d[i] / f[0] * 0.3 + d[i + 1] / f[1] * 0.59 + d[i + 2] / f[2] * 0.11) * 255; hist[v > 255 ? 255 : v | 0]++; for (let c = 0; c < 3; c++) d[i + c] = d[i + c] / f[c] * 236 })
  let n = 0, negro = 0; while (negro < 130 && (n += hist[negro]) < w * h * 0.004) negro++ // lo más oscuro de la tinta pasa a ser casi negro
  const lo = negro * 236 / 255 * 0.85, hi = 221, tabla = new Uint8ClampedArray(256), bn = new Uint8ClampedArray(256), medio = lo + (hi - lo) * 0.74
  for (let v = 0; v < 256; v++) { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); tabla[v] = 255 * t ** 1.4 /* los tiques traen letra muy floja */; const s = Math.max(0, Math.min(1, (v - medio) / 44 + 0.5)); bn[v] = 255 * s * s * (3 - 2 * s) }
  if (modo === 'bn') for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = bn[Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11)]
  else for (let i = 0; i < d.length; i += 4) {
    /* se cambia la luz y se conserva el color: así el azul del bolígrafo y el rojo de un sello no se apagan */
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, z = tabla[Math.round(l)], cr = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]), k = cr < 14 ? 0 : cr > 34 ? 1.12 : (cr - 14) / 20 * 1.12
    for (let c = 0; c < 3; c++) d[i + c] = z + (d[i + c] - l) * k
  }
  orillas(d, w, h); return im
}
/** Si el papel está curvado, la mesa asoma por los lados. Se borra lo oscuro que toca la orilla, salvo que entre mucho en la hoja: entonces es parte de ella */
function orillas(d, w, h) {
  const hondo = Math.round(Math.min(w, h) * 0.08), osc = i => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11 < 205, visto = new Uint8Array(w * h), borde = []; for (let x = 0; x < w; x++) borde.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) borde.push(y * w, y * w + w - 1)
  for (const s of borde) {
    if (visto[s] || !osc(s)) continue; const l = [s]; let dentro = 0; visto[s] = 1
    for (let k = 0; k < l.length; k++) { const i = l[k], x = i % w, y = (i - x) / w; dentro = Math.max(dentro, Math.min(x, y, w - 1 - x, h - 1 - y)); if (x && !visto[i - 1] && osc(i - 1)) { visto[i - 1] = 1; l.push(i - 1) } if (x < w - 1 && !visto[i + 1] && osc(i + 1)) { visto[i + 1] = 1; l.push(i + 1) } if (y && !visto[i - w] && osc(i - w)) { visto[i - w] = 1; l.push(i - w) } if (y < h - 1 && !visto[i + w] && osc(i + w)) { visto[i + w] = 1; l.push(i + w) } }
    if (dentro > hondo) continue; const r = l.length > 60 ? 5 : 1; for (const i of l) { const x = i % w, y = (i - x) / w; for (let v = Math.max(0, y - r); v <= Math.min(h - 1, y + r); v++) { const p = (v * w + Math.max(0, x - r)) * 4; d.fill(255, p, (v * w + Math.min(w - 1, x + r)) * 4 + 4) } }
  }
}
/** ¿Los renglones van a lo ancho o a lo alto? Los renglones dejan franjas claras entre ellos */
export function tumbado({ datos: d, w, h }) {
  const f = new Float32Array(h), c = new Float32Array(w); let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = d[(y * w + x) * 4 + 1] < 150 ? 1 : 0; f[y] += v / w; c[x] += v / h; n += v }
  const s = l => { let t = 0; for (let i = 1; i < l.length; i++) t += (l[i] - l[i - 1]) ** 2; return t / l.length }, a = s(f), b = s(c); return { hay: n > w * h * 0.004, tumbado: b > a * 1.15 }
}
