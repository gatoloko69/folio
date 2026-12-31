/* Lo que el móvil guarda, y cómo se pone al día. Lo usan la página y lo que se despierta con cada aviso, a la vez si hace falta */
import { vuelta, llaves, esLlave, habla, abre, estado, fallo } from './junta.js'
let bd; const base = () => bd ||= new Promise((ok, no) => { const r = indexedDB.open('mi-dia', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => { bd = null; no(r.error) } })
const hace = async (modo, fn) => { const t = (await base()).transaction('c', modo), r = fn(t.objectStore('c')); return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error) }) }
export const lee = () => hace('readonly', c => c.get('todo')), pon = x => hace('readwrite', c => x ? c.put(x, 'todo') : c.delete('todo'))
const canal = new BroadcastChannel('mi-dia'); export const alCambiar = fn => { canal.onmessage = fn }
/** Cambia lo guardado sin que la página y el aviso se pisen */
export const con = fn => navigator.locks.request('mi-dia', async () => { const x = await lee(); if (!x) throw fallo('Este móvil no está conectado.', 'fuera'); const r = fn(x); await pon(x); canal.postMessage(1); return r })
export const pide = (camino, o) => fetch(camino, { ...o, signal: AbortSignal.timeout(20000) })
/** La primera vez: del código sale la llave, y se baja todo */
export async function conecta(llave) {
  if (!esLlave(llave)) throw fallo('Ese código no vale. Vuelve a leerlo en Folio.', 'llave'); const k = await llaves(llave), r = await habla(pide, k, '?v=-1'); const S = await abre(k.cierra, r.datos), antes = await lee()
  if (antes?.k.id === k.id) return; await pon({ k, S, base: S, v: r.v, visto: Date.now(), aparato: crypto.randomUUID() })
}
export const sincroniza = async () => { const { k } = await lee(); return vuelta(pide, k, { lee, con }) }
export const cambia = fn => con(x => { const S = structuredClone(x.S); fn(S); x.S = estado(S) })
export const manda = async (camino, cuerpo = {}, method = 'POST') => { const x = await lee(); return habla(pide, x.k, camino, { method, cuerpo: { aparato: x.aparato, ...cuerpo } }) }
