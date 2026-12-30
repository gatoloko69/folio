/* Las cuentas del panel de «Mi dinero». Solo lee lo que se escribe a mano (movimientos, límites, metas, plan y recibos) y suma igual que las fórmulas de la plantilla */
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const txt = c => String(c?.v ?? '').trim(), low = c => txt(c).toLowerCase(), num = c => typeof c?.v === 'number' && Number.isFinite(c.v) ? c.v : null, cent = v => Math.round(v * 100) / 100
/** número de Excel → mes contado desde el año 0 */
const mesDe = n => { const d = new Date((Math.floor(n) - 25569) * 864e5); return d.getUTCFullYear() * 12 + d.getUTCMonth() }
const dias = m => new Date(Date.UTC(Math.floor(m / 12), m % 12 + 1, 0)).getUTCDate()
/** el día d de ese mes, en número de Excel; un recibo del 31 cae el último día en los meses cortos */
export const fecha = (m, d) => Date.UTC(Math.floor(m / 12), m % 12, Math.min(d, dias(m))) / 864e5 + 25569
export const nombreMes = (m, y) => MESES[m % 12] + (y === false ? '' : ' de ' + Math.floor(m / 12)), corto = m => MESES[m % 12].slice(0, 3)
/** busca la fila de títulos y dónde está cada columna, por si se ha movido algo */
const cabeza = (g, ...t) => { const r = (g || []).findIndex(f => t.every(n => f.some(c => low(c) === n))); return r < 0 ? null : { r, ...Object.fromEntries(t.map(n => [n, g[r].findIndex(c => low(c) === n)])) } }
const partes = L => { const mov = cabeza(L.Movimientos, 'fecha', 'concepto', 'categoría', 'tipo', 'importe'), cat = cabeza(L['Este mes'], 'categoría', 'límite al mes', 'gastado'), met = cabeza(L.Metas, 'meta', 'necesito', 'ya tengo', 'para cuándo'); return mov && cat && met && { mov, cat, met } }
const OCIO = /ocio|ropa|regalo|cena|cine|viaje|capricho|restaurante|bar\b|bares|salir/
export const PLAN = { sueldo: null, guardado: 0, meses: 3, fijos: 0.7, ocio: 0.2, ahorro: 0.1 }
/** dónde está cada dato en «Plan». Sin esa hoja, o si falta alguno, valen los de siempre */
export function plan(g) {
  const at = {}, tipos = new Map(); const busca = (k, t) => { const r = (g || []).findIndex(f => low(f[0]) === t); if (r >= 0) at[k] = [r, 1] }; for (const [k, t] of [['sueldo', 'sueldo al mes'], ['guardado', 'ya tenía guardado'], ['meses', 'meses de colchón'], ['fijos', 'fijos'], ['ocio', 'ocio'], ['ahorro', 'ahorro']]) busca(k, t)
  const o = { ...PLAN }; for (const [k, [r, c]] of Object.entries(at)) { const v = num(g[r][c]); if (v !== null && (v >= 0 || k === 'guardado')) o[k] = v }
  if (!o.sueldo) o.sueldo = null; if (!(o.meses > 0)) o.meses = PLAN.meses; const h = cabeza(g, 'categoría', 'es'); if (h) for (const f of g.slice(h.r + 1)) { const n = low(f[h['categoría']]), e = low(f[h.es]); if (n && /^(fijo|ocio)s?$/.test(e)) tipos.set(n, e.startsWith('fijo') ? 'fijo' : 'ocio') }
  return { ...o, at, tipos, tabla: h && { r: h.r + 1, c: h['categoría'], es: h.es } }
}
/** «Recibos»: los que están completos, y su fila */
export function recibos(g) { const h = cabeza(g, 'recibo', 'categoría', 'importe', 'día del mes'); if (!h) return { lista: [], at: null }; const lista = []; g.slice(h.r + 1).forEach(f => { const nombre = txt(f[h.recibo]), importe = num(f[h.importe]), dia = num(f[h['día del mes']]); if (nombre && importe > 0) lista.push({ nombre, cat: txt(f[h['categoría']]), importe, dia: Math.max(1, Math.min(31, Math.floor(dia || 1))) }) }); return { lista, at: { r: h.r + 1, c: [h.recibo, h['categoría'], h.importe, h['día del mes']], hasta: g.length } } }
/** L: { 'nombre de hoja': filas de celdas } */
export const esDinero = L => !!partes(L)
/** mes: el que se mira (año × 12 + mes). Sin él, el que ponga la hoja. hoy: número de Excel */
export function cuentas(L, { mes, hoy }) {
  const p = partes(L); if (!p) return null; const T = L['Este mes'], ahora = mesDe(hoy), P = plan(L.Plan), R = recibos(L.Recibos)
  const junto = n => { for (const f of T.slice(0, p.cat.r)) { const c = f.findIndex(q => n.test(low(q))); if (c >= 0) return num(f[c + 1]) } return null }, m0 = junto(/^mes\b/), y0 = junto(/^año$/), hoja = m0 >= 1 && y0 >= 1900 ? Math.floor(y0) * 12 + Math.floor(m0) - 1 : ahora, M = mes ?? hoja
  const porMes = new Map(), porCat = new Map(), hechos = new Set(), suma = (k, q) => porMes.set(k, (porMes.get(k) || 0) + q); let entra = 0, sale = 0, apartado = 0, ahorrado = 0, fuera = 0, malo = 0, libre = p.mov.r + 1
  L.Movimientos.forEach((f, r) => {
    if (r <= p.mov.r) return; if (['fecha', 'concepto', 'categoría', 'tipo', 'importe'].some(k => txt(f[p.mov[k]]))) libre = r + 1
    const q = num(f[p.mov.importe]), d = num(f[p.mov.fecha]), t = low(f[p.mov.tipo]); if (!txt(f[p.mov.importe])) return; if (q === null || d === null || !['gasto', 'ingreso', 'ahorro'].includes(t)) { fuera++; malo ||= r; return }
    const k = mesDe(d); if (t === 'gasto') suma(k, q); if (t === 'ahorro') ahorrado += q; if (k !== M) return; if (t === 'ingreso') entra += q; else if (t === 'ahorro') apartado += q; else { sale += q; hechos.add(low(f[p.mov.concepto])); const c = low(f[p.mov['categoría']]); porCat.set(c, (porCat.get(c) || 0) + q) }
  })
  const nombres = [], cats = [], vistas = new Set(), tipo = n => P.tipos.get(n.toLowerCase()) || (OCIO.test(n.toLowerCase()) ? 'ocio' : 'fijo')
  for (const f of T.slice(p.cat.r + 1)) { const n = txt(f[p.cat['categoría']]), k = n.toLowerCase(); if (!n || vistas.has(k)) continue; vistas.add(k); nombres.push({ nombre: n, tipo: tipo(n) }); const limite = num(f[p.cat['límite al mes']]), gastado = cent(porCat.get(k) || 0); if (limite === null && !gastado) continue; cats.push({ nombre: n, tipo: tipo(n), gastado, limite, demas: limite !== null && gastado > limite ? cent(gastado - limite) : 0 }) }
  const resto = cent([...porCat].reduce((a, [k, v]) => vistas.has(k) ? a : a + v, 0)); if (resto) cats.push({ nombre: 'Sin categoría', tipo: 'ocio', gastado: resto, limite: null, demas: 0 })
  const metas = []; for (const f of L.Metas.slice(p.met.r + 1)) { const n = txt(f[p.met.meta]), pide = num(f[p.met.necesito]); if (!n || !(pide > 0)) continue; const tengo = num(f[p.met['ya tengo']]) || 0, falta = cent(Math.max(0, pide - tengo)), f2 = num(f[p.met['para cuándo']]), tarde = f2 !== null && f2 <= hoy; metas.push({ nombre: n, pide, tengo, falta, lleva: Math.max(0, Math.min(1, tengo / pide)), hasta: f2 === null ? null : mesDe(f2), tarde, aparta: !falta || f2 === null || tarde ? null : cent(falta / Math.max(1, Math.ceil((f2 - Math.floor(hoy)) / 30.4))) }) }
  entra = cent(entra); sale = cent(sale); apartado = cent(apartado); const queda = cent(entra - sale), dia = Math.floor(hoy) - fecha(ahora, 1) + 1
  // recibos: solo cuentan como pendientes en el mes en que estamos
  const recs = R.lista.map(r => ({ ...r, hecho: hechos.has(r.nombre.toLowerCase()), toca: M === ahora && Math.min(r.dia, dias(M)) <= dia })).sort((a, b) => a.dia - b.dia), pend = M === ahora ? recs.filter(r => !r.hecho) : [], porLlegar = cent(pend.reduce((a, r) => a + r.importe, 0))
  // reparto: sobre el sueldo que se haya puesto, o sobre lo que ha entrado si es más
  const base = Math.max(P.sueldo || 0, entra), lleva = t => cent(cats.reduce((a, c) => a + (c.tipo === t ? c.gastado : 0), 0)), parte = (k, l) => { const tope = cent(base * P[k]); return { pct: P[k], tope, lleva: l, queda: cent(tope - l) } }
  const reparto = base > 0 ? { base, fijos: parte('fijos', lleva('fijo')), ocio: parte('ocio', lleva('ocio')), ahorro: parte('ahorro', apartado) } : null, aparte = reparto && Math.max(reparto.ahorro.tope, apartado), hastaFin = dias(ahora) - dia + 1, libres = reparto && M === ahora ? cent(base - aparte - sale - porLlegar) : null
  // colchón: guardado, en meses de lo que se suele gastar
  const gastos = Array.from({ length: 6 }, (_, i) => porMes.get(ahora - 1 - i) || 0).filter(v => v > 0), media = gastos.length ? cent(gastos.reduce((a, b) => a + b, 0) / gastos.length) : reparto ? cent(base * (P.fijos + P.ocio)) : 0, tengo = cent(P.guardado + ahorrado), quiero = cent(media * P.meses), falta = cent(Math.max(0, quiero - tengo)), alMes = P.ahorro * (P.sueldo || base)
  const colchon = media > 0 ? { tengo, media, quiero, falta, meses: Math.max(0, tengo / media), objetivo: P.meses, alMes: cent(alMes), cuando: falta && alMes > 0 && falta / alMes < 600 ? ahora + Math.ceil(falta / alMes - 1e-9) : null } : null
  return { mes: M, hoja, ahora, entra, sale, queda, ahorro: entra > 0 ? queda / entra : null, cats, nombres, metas, plan: P, reparto, libres, alDia: libres > 0 ? libres / hastaFin : 0, hastaFin, colchon, recibos: recs, recibosEn: R.at, porLlegar, fuera, ir: { libre: [libre, p.mov.fecha], malo: [malo, p.mov.fecha], limite: [p.cat.r + 1, p.cat['límite al mes']], meta: [p.met.r + 1, p.met.meta] }, col: p.mov, limites: cats.some(c => c.limite !== null), meses: Array.from({ length: 6 }, (_, i) => ({ mes: M - 5 + i, gasto: cent(porMes.get(M - 5 + i) || 0) })) }
}
export const euros = v => { const e = Math.abs(v - Math.round(v)) < 0.005; return v.toLocaleString('es-ES', { useGrouping: 'always', minimumFractionDigits: e ? 0 : 2, maximumFractionDigits: e ? 0 : 2 }).replace('-', '−') + '\u00a0€' }
export const y = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (/^h?i(?!e)/i.test(l.at(-1)) ? ' e ' : ' y ') + l.at(-1)
/** la frase de arriba: [lo principal, el matiz] */
export function frase(d) {
  const este = d.mes === d.ahora, m = nombreMes(d.mes, false), En = este ? 'Este mes' : 'En ' + m, pas = !este && d.mes < d.ahora
  if (d.libres !== null) return d.libres > 0 ? [`Te quedan ${euros(Math.floor(d.libres))} para este mes.`, d.hastaFin > 1 ? d.alDia >= 1 ? `Son unos ${euros(Math.floor(d.alDia))} al día.` : 'Es menos de 1\u00a0€ al día.' : 'Hoy es el último día.'] : d.libres < 0 ? [`Este mes te pasas en ${euros(-d.libres)}.`, d.reparto.ahorro.queda > 0 && -d.libres <= d.reparto.ahorro.queda ? 'Aún sale de lo que ibas a ahorrar.' : ''] : ['Este mes ya no te queda nada.', '']
  if (!d.entra && !d.sale) return [este ? 'Este mes aún no has apuntado nada.' : `En ${m} no hay nada apuntado.`, '']
  const a = d.queda < 0 && d.entra ? `${En} ${pas ? 'gastaste' : 'has gastado'} ${euros(-d.queda)} más de lo que ${pas ? 'entró' : 'ha entrado'}.` : !d.entra ? `${En} ${pas ? 'gastaste' : 'has gastado'} ${euros(d.sale)}.` : `${En} te ${pas ? 'quedaron' : 'quedan'} ${euros(d.queda)}.`
  const mal = d.cats.filter(c => c.demas).map(c => c.nombre.toLowerCase()), v = pas ? 'pasaste' : 'has pasado'; return [a, !d.limites ? '' : !mal.length ? (pas ? 'No te pasaste en nada.' : 'No te has pasado en nada.') : mal.length === 1 ? `Solo te ${v} en ${mal[0]}.` : mal.length < 4 ? `Te ${v} en ${y(mal)}.` : `Te ${v} en ${mal.length} categorías.`]
}
