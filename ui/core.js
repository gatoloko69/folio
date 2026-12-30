import { ICONS } from './icons.js'
export const $ = (s, r = document) => r.querySelector(s)
export const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') Object.assign(e.style, v); else if (k === 'html') e.innerHTML = v
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v)
  }
  e.append(...kids.filter(x => x !== null && x !== undefined)); return e
}
export async function call(ch, ...a) { const r = await window.folio.call(ch, ...a); if (r?.__error) throw Object.assign(new Error(r.__error.message), r.__error); return r }
export const engine = (m, a = {}) => call('engine', m, a)
export const S = { tabs: [], cur: null, mode: 'leer', tool: null, zoom: 1, fonts: [], color: '#d92d20', recents: [], sign: null, uses: {}, recipes: [], templates: [], mine: {}, mods: [] }
export const k = () => S.zoom * 96 / 72 // píxeles por punto
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
export const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')
export const size = b => b < 1e6 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' MB'
export const base = p => p.split(/[\\/]/).pop()
export const stem = p => base(p).replace(/\.[^.]+$/, '')
export function toast(msg, { bad, action, fn, ms } = {}) {
  const t = el('div', { className: 'toast' + (bad ? ' bad' : '') }, el('span', { textContent: msg }), action ? el('button', { textContent: action, onclick: () => { fn(); t.remove() } }) : null)
  $('#toasts').append(t); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => t.remove(), ms || (bad || action ? 9000 : 3500)); return t
}
export const fail = e => { console.error(e); toast(e.user ? e.message : 'No se ha podido completar: ' + e.message, { bad: true }) }
let busyN = 0
export async function busy(msg, fn) {
  busyN++; const t = setTimeout(() => { $('#busy').hidden = false }, 250); $('#busy').innerHTML = `<div>${esc(msg)}</div>`
  try { return await fn() } finally { clearTimeout(t); if (!--busyN) $('#busy').hidden = true }
}
export function modal({ title, body, buttons, onclose, width }) {
  const m = $('#modal'), before = document.activeElement
  const close = v => { if (m.hidden) return; m.hidden = true; m.innerHTML = ''; document.removeEventListener('keydown', key, true); before?.focus?.(); onclose?.(v) }
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } else if (e.key === 'Enter' && e.target.matches?.('input:not([type=checkbox])')) { e.preventDefault(); d.querySelector('footer .pri')?.click() } }
  const d = el('div', { className: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: width ? { width: width + 'px' } : {} },
    el('header', {}, el('h2', { textContent: title }), el('button', { title: 'Cerrar', html: ic('x'), onclick: () => close() })),
    el('div', { className: 'b' }, body),
    buttons?.length ? el('footer', {}, ...buttons.map(b => el('button', { className: 'btn ' + (b.cls || ''), textContent: b.label, onclick: () => b.fn ? b.fn(close) : close(b.value) }))) : null)
  m.innerHTML = ''; m.append(d); m.hidden = false; document.addEventListener('keydown', key, true)
  setTimeout(() => (d.querySelector('input:not([type=color]):not([type=range]),textarea') || d.querySelector('footer .pri'))?.focus(), 30)
  return close
}
export const ask = (title, text, buttons) => new Promise(ok => modal({ title, body: el('p', { textContent: text }), buttons, onclose: ok, width: 460 }))
/** Recuerda cómo está el archivo de una pestaña al abrirlo o guardarlo */
export const sella = async t => { t.sello = t.path ? await call('sello', t.path) : null }
/** Antes de guardar encima: si otro programa lo ha cambiado mientras tanto, se pregunta. Devuelve true (adelante), 'copia' o false */
export async function puedeReemplazar(t, path) {
  if (!t.sello || path !== t.path) return true; const ahora = await call('sello', path); if (!ahora || ahora === t.sello) return true
  const r = await ask('Ha cambiado fuera de Folio', `«${base(path)}» se ha guardado desde otro programa después de abrirlo aquí. Si lo reemplazas, se quedará como lo ves en Folio.`, [{ label: 'Cancelar' }, { label: 'Reemplazar', value: 'r', cls: 'red' }, { label: 'Guardar una copia', value: 'c', cls: 'pri' }])
  return r === 'c' ? 'copia' : r === 'r'
}
export function askPassword(name, msg) {
  return new Promise(ok => {
    const i = el('input', { type: 'password' })
    modal({ title: 'PDF con contraseña', width: 460, body: el('div', {}, el('p', { textContent: `${name}: ${msg || 'escribe la contraseña para abrirlo.'}` }), el('div', { className: 'fd' }, el('label', { textContent: 'Contraseña' }), i)), buttons: [{ label: 'Cancelar' }, { label: 'Abrir', cls: 'pri', fn: c => c(i.value) }], onclose: ok })
  })
}
/** Ejecuta fn(password) pidiendo contraseña las veces que haga falta. undefined = cancelado */
export async function withPassword(file, fn) {
  let pw, msg
  for (;;) { try { return await fn(pw) } catch (e) { if (e.code !== 'password') throw e; const v = await askPassword(base(file), msg); if (!v) return; pw = v; msg = 'esa contraseña no es correcta. Prueba otra vez.' } }
}
/* imágenes: normaliza orientación de cámara y formatos que el motor no conoce */
export async function imageBytes(src, cleanWhite) {
  const b = src instanceof Blob ? src : new Blob([src])
  const bm = await createImageBitmap(b), c = el('canvas', { width: bm.width, height: bm.height }), x = c.getContext('2d'); x.drawImage(bm, 0, 0)
  if (cleanWhite) { const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = (p[i] + p[i + 1] + p[i + 2]) / 3; if (l > 170) p[i + 3] = l > 215 ? 0 : p[i + 3] * (215 - l) / 45 } x.putImageData(d, 0, 0) }
  const url = c.toDataURL('image/png'); return { url, bytes: bytesOf(url), w: bm.width, h: bm.height }
}
export const bytesOf = url => Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0))
