/* Une Folio con lo que hay en modulos/. Un módulo no se carga hasta que se abre */
import { $, el, ic, esc, S, call, toast, fail, modal, ask, busy, base, stem, size } from './core.js'
import { ICONS } from './icons.js'
let app; export const bind = a => { app = a }
const again = fn => (...a) => Promise.resolve(fn(...a)).catch(fail)
export function init(l) { S.mods = l; for (const m of l) for (const [n, p] of Object.entries(m.iconos)) ICONS[n] ||= p; window.folio.on('modulo', x => S.tabs.find(t => t.kind === 'mod' && t.id === x.id)?.on?.[x.evento]?.(x.datos)) }
const system = id => (fn, args) => call('modulo', id, fn, args)
/** Todo lo que un módulo puede usar de Folio */
const kit = t => ({
  el, ic, esc, base, stem, size, toast, modal, ask, busy, error: fail, caja: t.el, sistema: system(t.id),
  al: (evento, fn) => { (t.on ||= {})[evento] = fn }, // recibe lo que la parte de sistema manda con avisar()
  cambios: (si = true) => { t.dirty = si; t.rev++; app.tabs() },
  barra: l => { t.bar = l; if (t === S.cur) bar(t) },
  reciente: async f => { S.recents = await call('recent', f) }, // sale en «Sigue por donde ibas»
  abrirArchivos: f => app.openFiles(f), inicio: () => app.goHome(), cerrar: () => app.close(t)
})
const bar = t => $('#modes').replaceChildren(...(t.bar || []).flatMap((b, i, l) => [b.derecha && !l[i - 1]?.derecha ? el('span', { className: 'sep' }) : null, el('button', { className: 'rb' + (b.principal ? ' pri' : '') + (b.activo ? ' on' : ''), title: b.ayuda || b.texto, disabled: !!b.apagado, html: ic(b.icono) + `<span class="t">${esc(b.texto)}</span>`, onclick: again(b.pulsar) })]).filter(Boolean))
export async function open(id, action) {
  const m = S.mods.find(x => x.id === id); if (!m) throw new Error('No existe ese módulo.')
  let t = S.tabs.find(x => x.kind === 'mod' && x.id === id)
  if (!t) {
    t = { kind: 'mod', id, name: m.nombre, rev: 0, dirty: false, el: el('div', { className: 'mdc mod-' + id }) }
    if (m.css && !$(`link[data-mod="${id}"]`)) await new Promise(ok => { const l = el('link', { rel: 'stylesheet', href: `folio://app/modulos/${id}/estilo.css`, onload: ok, onerror: ok }); l.dataset.mod = id; document.head.append(l) })
    const code = await import(`folio://app/modulos/${id}/pantalla.js`)
    if (S.tabs.some(x => x.kind === 'mod' && x.id === id)) return open(id, action) // dos clics seguidos
    $('#mod').append(t.el); S.tabs.push(t); await app.show(t)
    try { t.m = await code.abrir(kit(t)) || {} } catch (e) { t.dirty = false; await app.close(t); throw e }
  } else await app.show(t)
  if (action) await t.m?.accion?.(action)
}
export function show(t) { for (const x of S.tabs) if (x.kind === 'mod') x.el.hidden = x !== t; bar(t); t.m?.volver?.() }
export async function save(t) { if (!t.m?.guardar) return false; if (await t.m.guardar() === false) return false; t.dirty = false; app.tabs(); return true }
export const print = t => t.m?.imprimir?.()
export async function close(t) { try { await t.m?.cerrar?.() } catch (e) { console.error(e) } t.el.remove() }
/** Tarjetas del inicio. Con "avisa" en modulo.json, el módulo puede enseñar una frase: «Hace 40 días que no haces copia» */
export function cards() {
  if (!S.mods.length) return ''
  return el('div', { className: 'mdl' }, ...S.mods.map(m => {
    const note = m.avisa ? el('em', { hidden: true }) : null, b = el('button', { className: 'mdk', html: ic(m.icono), onclick: again(() => open(m.id)) }, el('span', {}, el('b', { textContent: m.nombre }), el('small', { textContent: m.descripcion || '' }), note))
    if (m.avisa) system(m.id)('aviso').then(x => { if (x) { note.textContent = x; note.hidden = false } }).catch(e => console.error(e)); return b
  }))
}
