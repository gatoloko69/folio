/* Las cuentas del panel de «Mi dinero». Solo lee lo que se escribe a mano (movimientos, límites y metas) y suma igual que las fórmulas de la plantilla */
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const txt = c => String(c?.v ?? '').trim(), low = c => txt(c).toLowerCase(), num = c => typeof c?.v === 'number' && Number.isFinite(c.v) ? c.v : null, cent = v => Math.round(v * 100) / 100
/** número de Excel → mes contado desde el año 0 */
const mesDe = n => { const d = new Date((Math.floor(n) - 25569) * 864e5); return d.getUTCFullYear() * 12 + d.getUTCMonth() }
export const nombreMes = (m, y) => MESES[m % 12] + (y === false ? '' : ' de ' + Math.floor(m / 12)), corto = m => MESES[m % 12].slice(0, 3)
/** busca la fila de títulos y dónde está cada columna, por si se ha movido algo */
const cabeza = (g, ...t) => { const r = (g || []).findIndex(f => t.every(n => f.some(c => low(c) === n))); return r < 0 ? null : { r, ...Object.fromEntries(t.map(n => [n, g[r].findIndex(c => low(c) === n)])) } }
const partes = L => { const mov = cabeza(L.Movimientos, 'fecha', 'concepto', 'categoría', 'tipo', 'importe'), cat = cabeza(L['Este mes'], 'categoría', 'límite al mes', 'gastado'), met = cabeza(L.Metas, 'meta', 'necesito', 'ya tengo', 'para cuándo'); return mov && cat && met && { mov, cat, met } }
/** L: { 'nombre de hoja': filas de celdas } */
export const esDinero = L => !!partes(L)
/** mes: el que se mira (año × 12 + mes). Sin él, el que ponga la hoja. hoy: número de Excel */
export function cuentas(L, { mes, hoy }) {
  const p = partes(L); if (!p) return null; const T = L['Este mes'], ahora = mesDe(hoy)
  const junto = n => { for (const f of T.slice(0, p.cat.r)) { const c = f.findIndex(q => n.test(low(q))); if (c >= 0) return num(f[c + 1]) } return null }, m0 = junto(/^mes\b/), y0 = junto(/^año$/), hoja = m0 >= 1 && y0 >= 1900 ? Math.floor(y0) * 12 + Math.floor(m0) - 1 : ahora, M = mes ?? hoja
  const porMes = new Map(), porCat = new Map(), suma = (k, q) => porMes.set(k, (porMes.get(k) || 0) + q); let entra = 0, sale = 0, fuera = 0, malo = 0, libre = p.mov.r + 1
  L.Movimientos.forEach((f, r) => {
    if (r <= p.mov.r) return; if (['fecha', 'concepto', 'categoría', 'tipo', 'importe'].some(k => txt(f[p.mov[k]]))) libre = r + 1
    const q = num(f[p.mov.importe]), d = num(f[p.mov.fecha]), t = low(f[p.mov.tipo]); if (!txt(f[p.mov.importe])) return; if (q === null || d === null || !['gasto', 'ingreso'].includes(t)) { fuera++; malo ||= r; return }
    const k = mesDe(d); if (t === 'gasto') suma(k, q); if (k !== M) return; if (t === 'ingreso') entra += q; else { sale += q; const c = low(f[p.mov['categoría']]); porCat.set(c, (porCat.get(c) || 0) + q) }
  })
  const cats = [], vistas = new Set(); for (const f of T.slice(p.cat.r + 1)) { const n = txt(f[p.cat['categoría']]), k = n.toLowerCase(); if (!n || vistas.has(k)) continue; vistas.add(k); const limite = num(f[p.cat['límite al mes']]), gastado = cent(porCat.get(k) || 0); if (limite === null && !gastado) continue; cats.push({ nombre: n, gastado, limite, demas: limite !== null && gastado > limite ? cent(gastado - limite) : 0 }) }
  const resto = cent([...porCat].reduce((a, [k, v]) => vistas.has(k) ? a : a + v, 0)); if (resto) cats.push({ nombre: 'Sin categoría', gastado: resto, limite: null, demas: 0 })
  const metas = []; for (const f of L.Metas.slice(p.met.r + 1)) { const n = txt(f[p.met.meta]), pide = num(f[p.met.necesito]); if (!n || !(pide > 0)) continue; const tengo = num(f[p.met['ya tengo']]) || 0, falta = cent(Math.max(0, pide - tengo)), f2 = num(f[p.met['para cuándo']]), tarde = f2 !== null && f2 <= hoy; metas.push({ nombre: n, pide, tengo, falta, lleva: Math.max(0, Math.min(1, tengo / pide)), hasta: f2 === null ? null : mesDe(f2), tarde, aparta: !falta || f2 === null || tarde ? null : cent(falta / Math.max(1, Math.ceil((f2 - Math.floor(hoy)) / 30.4))) }) }
  entra = cent(entra); sale = cent(sale); const queda = cent(entra - sale)
  return { mes: M, hoja, ahora, entra, sale, queda, ahorro: entra > 0 ? queda / entra : null, cats, metas, fuera, ir: { libre: [libre, p.mov.fecha], malo: [malo, p.mov.fecha], limite: [p.cat.r + 1, p.cat['límite al mes']], meta: [p.met.r + 1, p.met.meta] }, limites: cats.some(c => c.limite !== null), meses: Array.from({ length: 6 }, (_, i) => ({ mes: M - 5 + i, gasto: cent(porMes.get(M - 5 + i) || 0) })) }
}
export const euros = v => { const e = Math.abs(v - Math.round(v)) < 0.005; return v.toLocaleString('es-ES', { useGrouping: 'always', minimumFractionDigits: e ? 0 : 2, maximumFractionDigits: e ? 0 : 2 }).replace('-', '−') + '\u00a0€' }
const y = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (/^h?i(?!e)/i.test(l.at(-1)) ? ' e ' : ' y ') + l.at(-1)
/** la frase de arriba: [lo principal, el matiz] */
export function frase(d) {
  const este = d.mes === d.ahora, m = nombreMes(d.mes, false), En = este ? 'Este mes' : 'En ' + m, pas = !este && d.mes < d.ahora; if (!d.entra && !d.sale) return [este ? 'Este mes aún no has apuntado nada.' : `En ${m} no hay nada apuntado.`, '']
  const a = d.queda < 0 && d.entra ? `${En} ${pas ? 'gastaste' : 'has gastado'} ${euros(-d.queda)} más de lo que ${pas ? 'entró' : 'ha entrado'}.` : !d.entra ? `${En} ${pas ? 'gastaste' : 'has gastado'} ${euros(d.sale)}.` : `${En} te ${pas ? 'quedaron' : 'quedan'} ${euros(d.queda)}.`
  const mal = d.cats.filter(c => c.demas).map(c => c.nombre.toLowerCase()), v = pas ? 'pasaste' : 'has pasado'; return [a, !d.limites ? '' : !mal.length ? (pas ? 'No te pasaste en nada.' : 'No te has pasado en nada.') : mal.length === 1 ? `Solo te ${v} en ${mal[0]}.` : mal.length < 4 ? `Te ${v} en ${y(mal)}.` : `Te ${v} en ${mal.length} categorías.`]
}
