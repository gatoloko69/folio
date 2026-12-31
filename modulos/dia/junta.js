/* Mi día en dos sitios a la vez: junta lo del portátil y lo del móvil, y lo cierra con llave para el buzón. Lo usan Folio y la página del móvil. Nada de aquí toca la pantalla ni el disco */
import * as L from './logica.js'
import { receta } from '../../ui/temas.js'

/* ---------- juntar los cambios ---------- */
const fijo = x => Array.isArray(x) ? '[' + x.map(fijo).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + fijo(x[k])).join() + '}' : JSON.stringify(x ?? null)
const es = (a, b) => fijo(a) === fijo(b), POR = ['cosas', 'listas', 'habitos', 'cuentas'], id = l => new Map((l || []).map(o => [o.id, o]))
/** Lo mismo, aunque esté en otro orden */
export const igual = (a, b) => { const o = s => ({ ...s, D: { ...s.D, rev: 0, ...Object.fromEntries(POR.map(k => [k, [...s.D[k]].sort((x, y) => x.id < y.id ? -1 : 1)])) }, luego: [...s.luego || []].sort((x, y) => x.clave < y.clave ? -1 : 1) }); return es(o(a), o(b)) }
/** De un conjunto de días cuentan los que cada lado ha puesto o quitado */
const dias = (b = [], m = [], s = []) => [...new Set([...b, ...m, ...s])].filter(d => { const B = b.includes(d), M = m.includes(d), S = s.includes(d); return M === B ? S : M }).sort()
/** Lo sumado en cada lado se suma: un vaso aquí y otro allí son dos. Sin base no se sabe si es el mismo, y se queda el mayor */
const cantidades = (b, m = {}, s = {}) => { const o = {}; for (const d of Object.keys({ ...m, ...s })) { const M = m[d] || 0, S = s[d] || 0, n = b ? M + S - (b[d] || 0) : Math.max(M, S); if (n > 0) o[d] = Math.round(n * 100) / 100 } return o }
/** Un Folio o un móvil de antes de la 2.50 no conoce las notas: quita su color, corta los textos y deja solo 40 */
function completaNotas(s, b) {
  if (!(s.viejo < 3) || !b) return s; const B = id(b.D.listas), C = id(b.D.cosas), hay = new Set(s.D.listas.map(l => l.id)), fuera = b.D.listas.slice(40).filter(l => !hay.has(l.id)), F = new Set(fuera.map(l => l.id)), extra = (o, x, ks) => Object.fromEntries(ks.filter(k => x[k] !== undefined && o[k] === undefined).map(k => [k, x[k]]))
  return { ...s, D: { ...s.D, listas: [...s.D.listas.map(l => { const x = B.get(l.id); return x ? { ...l, ...extra(l, x, ['co', 'pin', 'm']), ...((x.n.slice(0, 60).trim() || 'Lista') === l.n.trim() ? { n: x.n } : {}) } : l }), ...fuera],
    cosas: s.D.cosas.map(c => { const x = C.get(c.id); if (!x) return c; const n = { ...c, ...extra(c, x, c.d ? ['rec'] : ['k', 'o']) }; if (x.t.slice(0, 200).trim() === c.t) n.t = x.t; if (F.has(x.l)) n.l = x.l; return n }) } }
}
/** Uno de antes de la 2.47 quita sin querer lo que no conoce: se le vuelve a poner lo que había */
function completa(s, b) {
  if (!(s.viejo < 2) || !b) return s; const H = id(b.D.habitos), C = id(b.D.cosas), A = b.D.ajustes.ocultas.filter(k => ['avance', 'ano'].includes(k))
  return { ...s, D: { ...s.D, ajustes: { ...s.D.ajustes, ocultas: [...s.D.ajustes.ocultas, ...A] }, cosas: s.D.cosas.map(c => C.get(c.id)?.im ? { ...c, im: C.get(c.id).im } : c), habitos: s.D.habitos.map(h => { const x = H.get(h.id); return x?.pide ? { ...h, pide: x.pide, cant: Object.fromEntries(Object.entries(x.cant).filter(([d]) => h.dias[d] || !x.dias[d])) } : h }) } }
}
/** Un objeto campo a campo: gana quien lo ha cambiado. Si han sido los dos, «mio», que es el último en llegar */
function campos(b, m, s) {
  const o = {}, dos = m.k === 't' && s.k === 't' && m.t !== s.t && b && m.t !== b.t && s.t !== b.t; for (const k of new Set([...Object.keys(b || {}), ...Object.keys(m), ...Object.keys(s)])) {
    if (k === 'hecho' || k === 'salta') o[k] = dias(b?.[k], m[k], s[k]); else if (k === 'dias' && m.meta) o[k] = Object.fromEntries(dias(...[b, m, s].map(x => Object.keys(x?.dias || {}))).map(d => [d, 1]))
    else if (k === 'cant') o[k] = cantidades(b?.cant, m.cant, s.cant)
    else if (k === 'pasos') { const P = x => new Map((x?.pasos || []).map(p => [p.t, p.ok])), B = P(b), M = P(m), S = P(s); o[k] = es(m.pasos, b?.pasos) ? s.pasos : [...M].filter(([t]) => S.has(t) || !B.has(t)).map(([t, ok]) => ({ t, ok: ok === B.get(t) && S.has(t) ? S.get(t) : ok })).concat([...S].filter(([t]) => !M.has(t) && !B.has(t)).map(([t, ok]) => ({ t, ok }))) }
    else if (k === 't' && dos) o[k] = m.t.startsWith(s.t) ? m.t : s.t.startsWith(m.t) ? s.t : `${s.t}\n${m.t}` // el mismo texto cambiado en los dos sitios: se quedan los dos
    else o[k] = es(m[k], b?.[k]) ? s[k] : m[k]
    if (o[k] === undefined) delete o[k]
  }
  if (o.pide && b) for (const d of Object.keys({ ...m.cant, ...s.cant })) { const B = b.cant?.[d], n = o.cant[d] || 0; if (m.cant?.[d] !== B && s.cant?.[d] !== B) if (n >= o.pide.n) o.dias[d] = 1; else delete o.dias[d] }
  if (o.pide) o.cant ||= {}; else delete o.cant; return o
}
/** Tres montones: «base» es lo último que los dos tenían igual. Lo borrado en un lado se borra, salvo que el otro lo haya cambiado mientras. Sin base, se queda todo */
function monton(b, m, s) {
  const B = id(b), M = id(m), S = id(s), o = []
  for (const k of new Set([...M.keys(), ...S.keys()])) { const x = B.get(k), y = M.get(k), z = S.get(k); if (y && z) o.push(campos(x, y, z)); else if (y ? !x || !es(x, y) : !x || !es(x, z)) o.push(y || z) } return o
}
/** El aspecto. Quien no trae ninguno es un Folio de antes de la 2.46, que lo quita sin querer: se queda el que hay */
const vistas = (b, m, s) => !s ? m : !m ? s : Object.fromEntries(['f', 'm', 'mias'].map(k => [k, es(m[k], b?.[k]) ? s[k] : m[k]]))
/** Un estado es { D: los datos, vista: { f: el tema de Folio, m: el del móvil si va aparte, mias: los guardados por el usuario }, tema: los colores que mandaba Folio antes de la 2.46, luego: avisos pospuestos } */
export function junta(base, mio, suyo, ahora = Date.now()) {
  suyo = completaNotas(completa(suyo, base || mio), base || mio); const b = base || { D: { ajustes: mio.D.ajustes } }, D = { v: 3, rev: mio.D.rev || 0, ajustes: campos(b.D.ajustes, mio.D.ajustes, suyo.D.ajustes) }; for (const k of POR) D[k] = monton(b.D[k], mio.D[k], suyo.D[k])
  const l = x => (x || []).map(a => ({ ...a, id: a.clave, de: a.id })), luego = monton(l(b.luego), l(mio.luego), l(suyo.luego)).map(({ de, ...a }) => ({ ...a, id: de }))
  return estado({ D, tema: es(mio.tema, b.tema) ? suyo.tema : mio.tema, vista: vistas(b.vista, mio.vista, suyo.vista), luego }, ahora)
}
const COL = /^#[0-9a-f]{6}$/i
/** Deja pasar solo lo que tiene sentido, venga de donde venga */
export function estado(x, ahora = Date.now()) {
  const t = x?.tema, luego = (Array.isArray(x?.luego) ? x.luego : []).filter(a => a && typeof a.clave === 'string' && a.clave.length < 120 && Number.isFinite(a.cuando) && a.cuando > ahora - 864e5).slice(-60).map(a => ({ clave: a.clave, id: String(a.id || '').slice(0, 30), d: L.esDia(a.d) ? a.d : '', h: L.esHora(a.h) ? a.h : '', cuando: a.cuando }))
  return { D: L.limpia(x?.D), tema: t && ['act', 'on', 'ink', 'soft', 'base', 'sol'].every(k => COL.test(t[k])) && Array.isArray(t.w) && t.w.length === 4 && t.w.every(c => COL.test(c)) ? { act: t.act, on: t.on, ink: t.ink, soft: t.soft, base: t.base, sol: t.sol, w: t.w, osc: !!t.osc } : null, vista: x?.vista?.f ? { f: receta(x.vista.f), m: x.vista.m ? receta(x.vista.m) : null, mias: (Array.isArray(x.vista.mias) ? x.vista.mias : []).slice(0, 12).map(receta) } : null, luego }
}

/* ---------- cuándo tiene que avisar el móvil ---------- */
const DIA = 864e5
/** Los avisos del móvil entre dos momentos: las citas, lo pospuesto, el resumen de la mañana y el repaso de la tarde */
export function toca({ D, luego }, desde, hasta) {
  const o = L.avisos(D, desde, hasta).map(a => ({ ...a, tipo: 'cosa' })), A = D.ajustes
  for (const [tipo, h] of [['resumen', A.resumen], ['falta', A.falta]]) if (h) for (let d = L.diaDe(new Date(desde)), fin = L.diaDe(new Date(hasta)); d <= fin; d = L.suma(d, 1)) { const t = L.momento(d, h); if (t > desde && t <= hasta) o.push({ tipo, clave: `${tipo}|${d}`, d, h, cuando: t }) }
  for (const a of luego || []) { if (a.cuando <= desde || a.cuando > hasta) continue; if (a.clave.startsWith('falta')) { o.push({ ...a, tipo: 'falta', d: L.diaDe(new Date(a.cuando)) }); continue } const c = D.cosas.find(x => x.id === a.id); if (c && L.cae(c, a.d) && !L.hecha(c, a.d)) o.push({ ...a, tipo: 'cosa', t: c.t, g: c.g, nota: c.n || '' }) }
  return o.sort((a, b) => a.cuando - b.cuando)
}
/** Lo único que el buzón sabe: a qué minutos tiene que despertar al móvil */
export const horas = (S, ahora = Date.now()) => [...new Set(toca(S, ahora, ahora + 60 * DIA).map(a => Math.ceil(a.cuando / 6e4)))].slice(0, 200)

/* ---------- la llave ---------- */
const txt = t => new TextEncoder().encode(t), sub = globalThis.crypto.subtle
export const a64 = b => { let s = ''; b = new Uint8Array(b); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
export const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
export const nuevaLlave = () => a64(crypto.getRandomValues(new Uint8Array(32))), esLlave = t => /^[\w-]{43}$/.test(t || '')
/** De la llave del código salen tres cosas que no se pueden relacionar sin ella: el número del buzón, la contraseña para entrar y la que cierra los datos. Al buzón solo le llegan las dos primeras */
export async function llaves(llave) {
  const k = await sub.importKey('raw', de64(llave), 'HKDF', false, ['deriveBits', 'deriveKey']), de = info => ({ name: 'HKDF', hash: 'SHA-256', salt: txt('folio-mi-dia'), info: txt(info) })
  return { id: [...new Uint8Array(await sub.deriveBits(de('buzon'), k, 128))].map(b => b.toString(16).padStart(2, '0')).join(''), paso: a64(await sub.deriveBits(de('paso'), k, 256)), cierra: await sub.deriveKey(de('datos'), k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) }
}
const pasa = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer()), AAD = txt('folio-mi-dia-1')
export async function cierra(k, S) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, k, await pasa(txt(JSON.stringify(S)), new CompressionStream('gzip')))), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return a64(o) }
export async function abre(k, t) { const b = de64(t), x = JSON.parse(new TextDecoder().decode(await pasa(await sub.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: AAD }, k, b.subarray(12)), new DecompressionStream('gzip')))); return { ...estado(x), ...(x.D?.v >= 3 ? {} : { viejo: x.D?.v || 1 }) } }

/* ---------- hablar con el buzón ---------- */
export const fallo = (m, tipo) => Object.assign(new Error(m), { tipo })
/** pide(camino, opciones) hace la petición. «fuera» es que el buzón ya no existe o esta llave no vale */
export async function habla(pide, k, camino = '', { method = 'GET', cuerpo } = {}) {
  let r; try { r = await pide(`/api/b/${k.id}${camino}`, { method, cache: 'no-store', headers: { authorization: 'Bearer ' + k.paso, ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo && JSON.stringify(cuerpo) }) } catch { throw fallo('No hay conexión.', 'red') }
  if (r.status === 204) return null; const x = await r.json().catch(() => null); if (r.status === 404 && x?.fuera) throw fallo('El móvil y Folio ya no están conectados.', 'fuera'); if (r.status === 409 && x) return { choque: true, ...x }
  if (!r.ok || !x) throw fallo(x?.error || 'El buzón no contesta bien. Se probará más tarde.', 'buzon'); return x
}
/* En el móvil, la página y el aviso pueden dar una vuelta a la vez. Si la otra ha avanzado mientras se esperaba, lo que llega es viejo: juntarlo borraría lo que ella ya ha subido */
/** Una vuelta entera: baja lo nuevo, lo junta con lo de aquí y sube el resultado. «sitio» guarda { S, base, v }: lee() lo da, y con(fn) deja que fn lo cambie sin que nadie se cuele en medio */
export async function vuelta(pide, k, sitio, crear = false) {
  for (let i = 0; i < 5; i++) {
    const tenia = (await sitio.lee()).v; let r = null, nuevo = false; try { r = await habla(pide, k, `?v=${tenia}`) } catch (e) { if (e.tipo !== 'fuera' || !crear) throw e; nuevo = true }
    const suyo = r?.datos ? await abre(k.cierra, r.datos) : null
    const q = await sitio.con(a => { if (a.v !== tenia) return null; const S = suyo ? junta(a.base, a.S, suyo) : estado(a.S), base = nuevo ? null : suyo || a.base, v = nuevo ? 0 : r ? r.v : a.v; if (suyo) Object.assign(a, { S, base, v }); return { S, v, sube: !base || !igual(S, base), era: a.v } }); if (!q) continue; if (!q.sube) return q.S
    const x = await habla(pide, k, '', { method: 'PUT', cuerpo: { v: q.v, datos: await cierra(k.cierra, q.S), avisos: horas(q.S), crear } }); if (x.choque) continue
    await sitio.con(a => { if (a.v === q.era) { a.base = q.S; a.v = x.v } }); return q.S
  } throw fallo('Hay muchos cambios a la vez. Se probará más tarde.', 'buzon')
}
