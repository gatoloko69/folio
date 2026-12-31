/* Une Folio con lo que hay en modulos/. Un módulo no se carga hasta que se abre */
import { $, el, ic, esc, S, call, toast, fail, modal, ask, busy, base, stem, size } from './core.js'
import { ICONS } from './icons.js'
let app; export const bind = a => { app = a }
const again = fn => (...a) => Promise.resolve(fn(...a)).catch(fail)
export function init(l) { S.mods = l; for (const m of l) for (const [n, p] of Object.entries(m.iconos)) ICONS[n] ||= p; botones(); window.folio.on('modulo', x => { for (const t of S.tabs) if (t.kind === 'mod') (t.id === x.id ? t.on : t.partes?.[x.id]?.on)?.[x.evento]?.(x.datos); if (lado?.id === x.id) lado.on?.[x.evento]?.(x.datos) }) }
/** Con "dentro": "otro" en modulo.json, un módulo no tiene tarjeta: se abre dentro de ese otro. Si el otro no está, va suelto */
export const madre = m => m.dentro && S.mods.find(x => x.id === m.dentro && x !== m) || null
export const hijos = m => S.mods.filter(x => madre(x) === m)
/** Con "oculto": true tampoco tiene tarjeta: se llega por el buscador y por Personalizar. Con "dentro": "pdf" es una herramienta más de PDF, puesta en TOOLS (ui/tools.js) */
export const enPdf = m => m.dentro === 'pdf'
export const conTarjeta = () => S.mods.filter(m => !m.oculto && !madre(m) && !enPdf(m))
const estilo = async m => { if (m.css && !$(`link[data-mod="${m.id}"]`)) await new Promise(ok => { const l = el('link', { rel: 'stylesheet', href: `folio://app/modulos/${m.id}/estilo.css`, onload: ok, onerror: ok }); l.dataset.mod = m.id; document.head.append(l) }) }
const system = id => (fn, args) => call('modulo', id, fn, args)
/** Todo lo que un módulo puede usar de Folio */
const kit = t => ({
  el, ic, esc, base, stem, size, toast, modal, ask, busy, error: fail, caja: t.el, sistema: system(t.id),
  al: (evento, fn) => { (t.on ||= {})[evento] = fn }, // recibe lo que la parte de sistema manda con avisar()
  cambios: (si = true) => { t.dirty = si; t.rev++; app.tabs() },
  barra: l => { t.bar = l; if (t === S.cur) bar(t) },
  reciente: async f => { S.recents = await call('recent', f) }, // sale en «Sigue por donde ibas»
  /** Los módulos que van dentro de este. parte(id, barra) prepara uno y verParte(id) lo enseña en lugar de lo propio; sin id, vuelve. A «barra» le llegan los botones de esa parte */
  partes: hijos(S.mods.find(m => m.id === t.id)),
  parte: async (id, barra) => { const m = S.mods.find(x => x.id === id), p = { on: {}, el: el('div', { className: 'mdc mod-' + id, hidden: true }) }; await estilo(m); const code = await import(`folio://app/modulos/${id}/pantalla.js`); $('#mod').append(p.el); (t.partes ||= {})[id] = p; try { p.m = await code.abrir({ ...kit(t), caja: p.el, sistema: system(id), al: (e, fn) => { p.on[e] = fn }, barra }) || {} } catch (e) { p.el.remove(); delete t.partes[id]; throw e } return p.m },
  verParte: (id = null) => { t.parte = id; if (t === S.cur) reparte(t) },
  abrirArchivos: f => app.openFiles(f), abrirEn: d => app.openAt(d), // openAt: por la página, la celda o la palabra que se diga
  acciones: q => app.encuentra(q), // lo mismo que encuentra Ctrl+K, cada una con su run()
  inicio: () => app.goHome(), cerrar: () => app.close(t)
})
const bar = t => $('#modes').replaceChildren(...(t.bar || []).flatMap((b, i, l) => [b.derecha && !l[i - 1]?.derecha ? el('span', { className: 'sep' }) : null, el('button', { className: 'rb' + (b.principal ? ' pri' : '') + (b.activo ? ' on' : ''), title: b.ayuda || b.texto, disabled: !!b.apagado, html: ic(b.icono) + `<span class="t">${esc(b.texto)}</span>`, onclick: again(b.pulsar) })]).filter(Boolean))
/** Enseña la pestaña t, o la parte que tenga abierta, y esconde las demás */
const reparte = t => { for (const x of S.tabs) if (x.kind === 'mod') { x.el.hidden = x !== t || !!x.parte; for (const [id, p] of Object.entries(x.partes || {})) p.el.hidden = x !== t || x.parte !== id } }
/** Con "ventana" en modulo.json (lo ancha que es), el módulo se abre en una ventana encima de lo que haya, sin pestaña */
let encima = null
async function ventana(m, action) {
  if (encima?.id === m.id && encima.el.isConnected) return encima.m?.accion?.(action)
  const t = encima = { id: m.id, el: el('div', { className: 'mod-' + m.id }) }; await estilo(m)
  const code = await import(`folio://app/modulos/${m.id}/pantalla.js`); if (t !== encima) return // dos clics seguidos
  t.cierra = modal({ title: m.nombre, body: t.el, width: m.ventana, onclose: () => { if (encima === t) encima = null; t.m?.cerrar?.() } })
  try { t.m = await code.abrir({ ...kit(t), cerrar: () => t.cierra() }) || {} } catch (e) { t.cierra(); throw e }
  if (!t.el.isConnected) return t.m.cerrar?.()
  await t.m.accion?.(action)
}
/** Con "panel" en modulo.json, el módulo tiene botón arriba y se abre a la derecha, encima de lo que haya. Cerrarlo solo lo esconde */
let lado = null
const botones = () => { for (const m of S.mods.filter(m => m.panel)) $('#extra').prepend(el('button', { id: 'pan-' + m.id, className: 'pan', title: m.nombre + ' (Ctrl+J)', 'aria-label': m.nombre, 'aria-expanded': 'false', html: ic(m.icono) + `<span>${esc(m.nombre)}</span>`, onclick: again(() => panel(m.id)) })) }
const asoma = si => { lado.el.hidden = !si; const b = $('#pan-' + lado.id); b.classList.toggle('on', si); b.setAttribute('aria-expanded', String(si)); if (si) lado.m?.volver?.(); else if (lado.el.contains(document.activeElement) || document.activeElement === document.body) b.focus({ focusVisible: false }) }
/** Abre o esconde el panel. Con «action» siempre lo abre */
export async function panel(id = S.mods.find(m => m.panel)?.id, action) {
  const m = S.mods.find(x => x.id === id && x.panel); if (!m) return
  if (lado) { if (lado.m) { asoma(lado.el.hidden || !!action); if (action) await lado.m.accion?.(action) } return }
  const t = lado = { id, el: el('aside', { className: 'lado mod-' + id, 'aria-label': m.nombre, onkeydown: e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); asoma(false) } } }) }
  try { await estilo(m); document.body.append(t.el); const code = await import(`folio://app/modulos/${id}/pantalla.js`); t.m = await code.abrir({ ...kit(t), cerrar: () => asoma(false) }) || {}; asoma(true) } catch (e) { t.el.remove(); lado = null; throw e }
  if (action) await t.m.accion?.(action)
}
export async function open(id, action) {
  const m = S.mods.find(x => x.id === id); if (!m) throw new Error('No existe ese módulo.')
  if (m.panel) return panel(id, action || 'ver')
  if (m.ventana) return ventana(m, action)
  if (madre(m)) return open(m.dentro, { parte: id, accion: action })
  let t = S.tabs.find(x => x.kind === 'mod' && x.id === id)
  if (!t) {
    t = { kind: 'mod', id, name: m.nombre, rev: 0, dirty: false, el: el('div', { className: 'mdc mod-' + id }) }
    await estilo(m)
    const code = await import(`folio://app/modulos/${id}/pantalla.js`)
    if (S.tabs.some(x => x.kind === 'mod' && x.id === id)) return open(id, action) // dos clics seguidos
    $('#mod').append(t.el); S.tabs.push(t); await app.show(t)
    try { t.m = await code.abrir(kit(t)) || {} } catch (e) { t.dirty = false; await app.close(t); throw e }
  } else await app.show(t)
  if (action) await t.m?.accion?.(action)
}
export function show(t) { reparte(t); bar(t); (t.parte ? t.partes[t.parte].m : t.m)?.volver?.() }
export async function save(t) { if (!t.m?.guardar) return false; if (await t.m.guardar() === false) return false; t.dirty = false; app.tabs(); return true }
export const print = t => t.m?.imprimir?.()
export async function close(t) { try { await t.m?.cerrar?.() } catch (e) { console.error(e) } for (const p of Object.values(t.partes || {})) { try { await p.m?.cerrar?.() } catch (e) { console.error(e) } p.el.remove() } t.el.remove() }
/** Con "avisa" en modulo.json, el módulo puede enseñar una frase en su tarjeta del inicio: «Hace 40 días que no haces copia» */
export const notice = id => system(id)('aviso')
