/* Dónde ha acabado cada fila y columna del Excel original, por la marca que lleva (conserva.mjs las pone).
   Lo usan el que guarda y el que pinta las fotos, para que las dos cosas digan siempre lo mismo */
export function axis(data, n) {
  const to = new Map(); for (const [k, v] of Object.entries(data || {})) { const f = v?.custom?.f; if (Number.isInteger(f) && (!to.has(f) || +k < to.get(f))) to.set(f, +k) }
  let same = to.size >= n, last = [0, 0]; for (const q of to) { if (q[0] !== q[1]) same = false; if (q[0] > last[0]) last = q }
  /** v → sitio nuevo. dir dice hacia dónde buscar si esa fila ya no está */
  const at = (v, dir = 1) => { if (same) return v; if (to.has(v)) return to.get(v); if (v > last[0]) return to.size ? last[1] + v - last[0] : v; for (let i = v; dir > 0 ? i <= last[0] : i >= 0; i += dir) if (to.has(i)) return to.get(i); return null }
  return { same, at, has: v => same || to.has(v) || v > last[0], back: () => new Map([...to].map(([a, b]) => [b, a])) }
}
