/* Hace las fotos pendientes, de una en una, con el mismo obrero que «Muchas fotos». Lo pone en marcha sistema.mjs y se cierra al acabar */
import { call } from '../../ui/core.js'
import { obrero } from '../imagenes/obra.js'
import { nombrar } from '../imagenes/nombres.js'
const yo = (fn, a) => call('modulo', 'carpetas', fn, a), imagenes = (fn, a) => call('modulo', 'imagenes', fn, a)
export const fotos = ruta => imagenes('leer', ruta)
const ext = p => (/\.([^.]+)$/.exec(p)?.[1] || '').toLowerCase()
export async function hacer(o, { ruta, bytes, r }) { return o.pide('procesar', { bytes: bytes.buffer, ext: ext(ruta), r }, [bytes.buffer]) }
export async function trabajar() {
  let o = null, puesta = null
  try {
    for (let t; (t = await yo('siguiente'));) {
      let q, antes; const nombre = t.nombre.replace(/\.[^.]+$/, '')
      try {
        o ||= obrero(); if (puesta !== t.marca) { let b = null; if (t.marca) try { b = (await imagenes('leer', t.marca)).bytes } catch { throw Object.assign(new Error('Falta tu logo. Entra en Cambiar y elígelo otra vez.'), { sitio: true }) } await o.pide('marca', { bytes: b }); puesta = t.marca }
        const { bytes } = await imagenes('leer', t.ruta); antes = +t.firma.split('|')[0]; q = await hacer(o, { ruta: t.ruta, bytes, r: t.r })
      } catch (e) { o?.cierra(); o = puesta = null; await yo(e.sitio ? 'atascada' : await yo('vigente', t) ? 'fallida' : 'soltar', { ...t, motivo: e.message }); continue }
      if (!await yo('vigente', t)) { await yo('soltar', t); continue }
      try {
        const x = q.ext === 'jpg' && ext(t.ruta) === 'jpeg' && t.r.salida.formato === 'igual' ? 'jpeg' : q.ext
        const w = await imagenes('escribirFoto', { de: t.ruta, carpeta: t.carpeta, nombre: nombrar(t.r.nombre, { nombre, n: t.n, total: 100, fecha: q.fecha }), ext: x, bytes: q.bytes, fecha: true })
        await yo('hecha', { ...t, salida: w.ruta, antes, luego: q.bytes.length })
      } catch (e) { await yo('atascada', { ...t, motivo: /^E[A-Z]+:/.test(e.message) ? 'No se puede guardar en la carpeta de las fotos listas.' : e.message }) }
    }
  } finally { o?.cierra() }
}
