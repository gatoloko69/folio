/* Comparación de textos palabra a palabra */
export const norm = s => s.normalize('NFKC').replace(/[“”«»]/g, '"').replace(/[‘’´`]/g, "'").replace(/[‐‑–—]/g, '-').replace(/\u00ad/g, '')
/** Devuelve las parejas [i, j] de elementos iguales, en orden */
export function match(A, B) {
  const ids = new Map(), num = l => Int32Array.from(l, x => { if (!ids.has(x)) ids.set(x, ids.size); return ids.get(x) }), a = num(A), b = num(B), out = []
  const stack = [[0, a.length, 0, b.length]]
  while (stack.length) {
    let [a0, a1, b0, b1] = stack.pop()
    while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) out.push([a0++, b0++])
    while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) out.push([--a1, --b1])
    const n = a1 - a0, m = b1 - b0; if (!n || !m) continue
    const cuts = anchors(a, a0, a1, b, b0, b1)
    if (cuts.length) { // se parte por los tramos que solo aparecen una vez en cada lado
      let pa = a0, pb = b0
      for (const [i, j] of cuts) { stack.push([pa, i, pb, j]); out.push([i, j]); pa = i + 1; pb = j + 1 }
      stack.push([pa, a1, pb, b1]); continue
    }
    if (n * m > 2.5e7) { out.push(...myers(a, a0, a1, b, b0, b1)); continue }
    const w = m + 1, T = new Uint32Array((n + 1) * w)
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * w + j] = a[a0 + i] === b[b0 + j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1])
    for (let i = 0, j = 0; i < n && j < m;) if (a[a0 + i] === b[b0 + j]) out.push([a0 + i++, b0 + j++]); else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) i++; else j++
  }
  return out.sort((x, y) => x[0] - y[0])
}
/** Para tramos enormes: rápido si hay pocos cambios; si son demasiados se da por cambiado entero */
function myers(a, a0, a1, b, b0, b1, cap = 2500) {
  const n = a1 - a0, m = b1 - b0, V = new Int32Array(2 * cap + 3), c = cap + 1, log = []
  for (let d = 0; d <= cap; d++) {
    log.push(V.slice(c - d - 1, c + d + 2))
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && V[c + k - 1] < V[c + k + 1]) ? V[c + k + 1] : V[c + k - 1] + 1, y = x - k
      while (x < n && y < m && a[a0 + x] === b[b0 + y]) { x++; y++ }
      V[c + k] = x
      if (x >= n && y >= m) {
        const out = []; let i = n, j = m
        for (let e = d; e >= 0; e--) {
          const W = log[e], g = q => W[q + e + 1], q = i - j, pk = q === -e || (q !== e && g(q - 1) < g(q + 1)) ? q + 1 : q - 1, px = e ? g(pk) : 0, py = e ? px - pk : 0
          while (i > px && j > py && a[a0 + i - 1] === b[b0 + j - 1]) out.push([a0 + --i, b0 + --j])
          i = px; j = py
        }
        return out
      }
    }
  }
  return []
}
function anchors(a, a0, a1, b, b0, b1) {
  if ((a1 - a0) * (b1 - b0) < 4e4) return []
  const once = (l, s, e) => { const M = new Map(); for (let i = s; i < e - 2; i++) { const k = `${l[i]},${l[i + 1]},${l[i + 2]}`; M.set(k, M.has(k) ? -1 : i) } return M }
  const X = once(a, a0, a1), Y = once(b, b0, b1), P = []
  for (const [k, i] of X) if (i >= 0 && Y.get(k) >= 0) P.push([i, Y.get(k)])
  P.sort((p, q) => p[0] - q[0]) // subsecuencia creciente más larga
  const tail = [], prev = new Int32Array(P.length).fill(-1)
  P.forEach(([, j], k) => { let lo = 0, hi = tail.length; while (lo < hi) { const m = (lo + hi) >> 1; P[tail[m]][1] < j ? lo = m + 1 : hi = m } if (lo) prev[k] = tail[lo - 1]; tail[lo] = k })
  const r = []; for (let k = tail.length ? tail.at(-1) : -1; k >= 0; k = prev[k]) r.push(P[k]); return r.reverse()
}
/** Si un trozo añadido o quitado se puede correr sin cambiar el resultado, empieza donde empieza una frase */
function slide(A, B, c, prev, next) {
  const del = c[2] === c[3], add = c[0] === c[1]; if (del === add) return c
  const L = del ? A : B, s0 = del ? c[0] : c[2], n = del ? c[1] - c[0] : c[3] - c[2], lo = prev ? prev[del ? 1 : 3] : 0, hi = next ? next[del ? 0 : 2] : L.length
  const good = s => (s === 0 || /[.:;!?]$/.test(L[s - 1]) ? 2 : 0) + (/^\p{Lu}/u.test(L[s] || '') ? 1 : 0); let best = 0, top = good(s0)
  for (let k = 1; s0 - k >= lo && L[s0 - k] === L[s0 - k + n]; k++) if (good(s0 - k) > top) { top = good(s0 - k); best = -k }
  for (let k = 1; s0 + k + n <= hi && L[s0 + k - 1] === L[s0 + k + n - 1]; k++) if (good(s0 + k) > top) { top = good(s0 + k); best = k }
  return best ? c.map(v => v + best) : c
}
/** Cambios como tramos: [a0, a1, b0, b1]. Junta los que solo separa una palabra corta */
export function changes(A, B, pairs = match(A, B)) {
  const out = []; let i = 0, j = 0
  for (const [x, y] of [...pairs, [A.length, B.length]]) {
    if (x > i || y > j) { const p = out.at(-1); p && i - p[1] === 1 && A[p[1]].length <= 2 ? (p[1] = x, p[3] = y) : out.push([i, x, j, y]) }
    i = x + 1; j = y + 1
  }
  return out.map((c, n) => slide(A, B, c, out[n - 1], out[n + 1]))
}
