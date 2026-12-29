/* Une las tres partes: una foto, muchas fotos y las carpetas que trabajan solas, que es el módulo carpetas */
import { EXT, PROY } from './obra.js'
export async function abrir(f) {
  const { el, ic, esc, caja, sistema, toast } = f, d = await sistema('inicio'), seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(f.error)
  let vista = 'foto', E = null, L = null, C = null, suBarra = [], pendiente = d.pendiente, sucio = false
  const casa = el('div', { className: 'ini' }); caja.append(casa)
  const cambia = si => { if (si !== sucio || si) { sucio = si; f.cambios(si) } }
  const editor = async () => { if (!E) { const m = await import('./editor.js'); E ||= m.editor(f, { cambia, aMuchas: seguro(async aj => { await ver('lote'); L.conAspecto(aj); toast('Aspecto copiado. Añade las fotos y pulsa Aplicar.') }) }); if (!E.el.isConnected) caja.append(E.el) } return E }
  const lote = async () => { if (!L) { const m = await import('./lote.js'); L ||= m.lote(f, { inicio: d, editar: seguro(async p => { if (!await puedo()) return; await abreFoto(p) }) }); if (!L.el.isConnected) caja.append(L.el) } return L }
  const solas = f.partes.some(m => m.id === 'carpetas'), carpetas = async () => C ||= await f.parte('carpetas', l => { suBarra = l; if (vista === 'carpetas') barra() })
  /** Antes de cambiar de foto, pregunta si hay algo sin guardar */
  const puedo = async () => { if (!sucio || !E?.hay()) return true; const v = await f.ask('¿Guardar los cambios?', 'La foto que tienes abierta tiene cambios sin guardar.', [{ label: 'Cancelar', value: 'x' }, { label: 'No guardar', value: 'n' }, { label: 'Guardar', value: 's', cls: 'pri' }]); if (v === 's') return await E.guardar() !== false; if (v === 'n') { E.limpio(); return true } return false }
  const abreFoto = async p => { const e = await editor(); await f.busy('Abriendo la foto', () => e.abrir(p)); await ver('foto') }
  const pideFoto = async () => { const [p, ...mas] = await sistema('elegir', { proyecto: true }); if (!p) return; if (mas.length) { await ver('lote'); return L.mete([p, ...mas].filter(x => !PROY.test(x))) } if (await puedo()) await abreFoto(p) }
  /** Llega desde el inicio o el buscador. Si quedó una foto a medias, se pregunta antes: al abrir otra se perdería */
  const abreDirecta = async p => {
    if (E?.hay() && [E.doc.origen, E.doc.ruta].includes(p)) return ver('foto') // ya está abierta
    if (!await puedo()) return
    if (pendiente) { const v = await f.ask('Quedó una foto a medias', 'La última vez Folio se cerró sin guardarla. Si abres otra, se pierde.', [{ label: 'Cancelar', value: 'x' }, { label: 'Descartarla y abrir la nueva', value: 'n' }, { label: 'Recuperarla', value: 's', cls: 'pri' }]); if (v === 's') return recupera(); if (v !== 'n') return; await sistema('olvidar'); pendiente = false }
    await abreFoto(p)
  }
  const recupera = async () => { const e = await editor(); await f.busy('Recuperando', () => e.recuperar()); pendiente = false; await ver('foto') }
  const haz = async k => { if (!E?.hay()) await pideFoto(); if (!E?.hay()) return; await ver('foto'); await E.ir(k) }
  const enBlanco = async () => { if (!await puedo()) return; const e = await editor(); await e.nueva(); await ver('foto') }
  const pega = async () => { const e = await editor(); await e.pegar(); await ver('foto') }
  const barra = () => { const hay = vista === 'foto' && E?.hay(); f.barra([{ icono: 'image', texto: 'Una foto', activo: vista === 'foto', pulsar: () => ver('foto') }, { icono: 'images', texto: 'Muchas fotos', activo: vista === 'lote', pulsar: () => ver('lote') }, ...(solas ? [{ icono: 'folder-sync', texto: 'Carpetas solas', ayuda: 'Las fotos que metas en ellas salen listas', activo: vista === 'carpetas', pulsar: () => ver('carpetas') }] : []), ...(vista === 'carpetas' ? suBarra : []), ...(hay ? [{ icono: 'folder-open', texto: 'Abrir', ayuda: 'Abrir otra foto (Ctrl+O)', pulsar: pideFoto }, { icono: 'copy', texto: 'Copiar', ayuda: 'Copiar la foto acabada (Ctrl+C)', pulsar: () => E.copiar() }, { icono: 'image', texto: 'Guardar como…', ayuda: 'Otro formato, otro tamaño o un proyecto con capas', derecha: true, pulsar: () => E.exporta() }, { icono: 'save', texto: 'Guardar', ayuda: 'Guardar (Ctrl+S)', principal: true, derecha: true, pulsar: seguro(async () => { if (await E.guardar() !== false) cambia(false) }) }] : [])]) }
  function portada() {
    const g = (icono, t, s, fn, c = '') => el('button', { type: 'button', className: c, onclick: seguro(fn) }, el('span', { html: ic(icono) }), el('b', { textContent: t }), el('small', { textContent: s }))
    casa.replaceChildren(el('div', { className: 'panel por' }, el('h1', { textContent: '¿Una foto o muchas?' }), el('p', { className: 'sub', textContent: 'También puedes soltarlas aquí. Todo se hace en tu ordenador, sin internet.' }),
      pendiente ? el('div', { className: 'avi' }, el('span', { html: ic('history') }), el('span', { textContent: 'Quedó una foto a medias la última vez.' }), el('button', { className: 'btn', textContent: 'Descartar', onclick: seguro(async () => { await sistema('olvidar'); pendiente = false; portada() }) }), el('button', { className: 'btn pri', textContent: 'Recuperar', onclick: seguro(recupera) })) : null,
      el('div', { className: 'pta' }, g('image', 'Abrir una foto', 'Retocar, recortar, texto y capas', pideFoto, 'gr'), g('images', 'Muchas fotos', 'Los mismos cambios para todas', () => ver('lote'), 'gr'), solas ? g('folder-sync', 'Carpetas solas', 'Metes fotos y salen listas', () => ver('carpetas'), 'gr') : null), el('div', { className: 'ptb' }, g('file-plus-2', 'Lienzo en blanco', '', enBlanco), g('clipboard-paste', 'Pegar una foto copiada', '', pega)),
      d.recientes.length ? el('div', { className: 'ult' }, el('h2', { textContent: 'Recientes' }), ...d.recientes.map(p => el('button', { type: 'button', title: p, onclick: seguro(() => abreFoto(p)) }, el('span', { html: ic(PROY.test(p) ? 'layers' : 'image') }), el('b', { textContent: f.base(p) })))) : null))
  }
  async function ver(v) { if (v === 'carpetas') await carpetas(); vista = v; if (v === 'lote') await lote(); const hay = !!E?.hay(); casa.hidden = v !== 'foto' || hay; if (!casa.hidden) portada(); if (E) E.el.hidden = v !== 'foto' || !hay; if (L) L.el.hidden = v !== 'lote'; f.verParte(v === 'carpetas' ? v : null); barra(); v === 'carpetas' ? C.volver() : E?.pinta() }
  const tecla = e => { if (caja.hidden || !caja.offsetParent || !(e.ctrlKey || e.metaKey) || document.querySelector('#modal:not([hidden])')) return; const k = e.key.toLowerCase(); if (k === 'o') { e.preventDefault(); e.stopImmediatePropagation(); vista === 'lote' ? seguro(async () => L.mete(await sistema('elegir')))() : seguro(pideFoto)() } else if (k === 'v' && vista === 'foto' && !E?.hay() && !e.target.matches('input,textarea')) { e.preventDefault(); seguro(pega)() } }
  addEventListener('keydown', tecla, true); await ver('foto')
  const suelta = async l => {
    const una = l.filter(p => EXT.test(p) || PROY.test(p)); if (vista === 'lote') return L.mete(l); if (l.length > 1 || (l.length && !una.length && !/\.[a-z0-9]{2,5}$/i.test(l[0]))) { if (E?.hay() && una.length === l.length) { for (const p of una) await E.anade(p); return } await ver('lote'); return L.mete(l) }
    if (!l.length) return; if (E?.hay() && EXT.test(l[0])) { const v = await f.ask('¿Qué hago con la foto?', `«${f.base(l[0])}»`, [{ label: 'Abrirla aparte', value: 'abre' }, { label: 'Ponerla encima', value: 'pon', cls: 'pri' }]); if (v === 'pon') return E.anade(l[0]); if (v !== 'abre') return } if (await puedo()) await abreFoto(l[0])
  }
  return {
    guardar: async () => E?.hay() ? E.guardar() : false,
    accion: async k => { if (k?.archivos) return suelta(k.archivos); if (k?.abrir) return abreDirecta(k.abrir); if (k?.muchas) { await ver('lote'); return L.mete(k.muchas) } if (k === 'lote') return ver('lote'); if (k?.parte === 'carpetas' && solas) { await ver('carpetas'); return C.accion(k.accion) } if (['fondo', 'recortar', 'girar', 'tamano', 'manchas'].includes(k)) return haz(k); if (k === 'nueva') return enBlanco(); await ver('foto') },
    soltar: suelta, volver: () => E?.pinta(), cerrar: async () => { removeEventListener('keydown', tecla, true); L?.cierra(); await E?.cierra() }
  }
}
