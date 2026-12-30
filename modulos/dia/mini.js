/* La ventana de avisos, abajo a la derecha de la pantalla */
import { TIPOS, corta, diaDe, cerca } from './logica.js'
export async function abrir({ el, ic, caja, sistema, error }) {
  document.body.classList.add('dia-aviso'); const con = fn => async () => { try { pinta(await fn()) } catch (e) { error(e) } }
  function pinta(l) {
    if (!l?.length) return; const hoy = diaDe()
    caja.replaceChildren(el('header', {}, el('b', { textContent: 'Mi día' }), el('button', { className: 'lnk', textContent: 'Abrir Folio', onclick: () => sistema('abrir').catch(error) })), ...l.map(a => el('article', { className: 'g-' + a.g }, el('div', { className: 'at' }, el('i', { className: 'pt', title: TIPOS[a.g] }), el('div', {}, el('b', { textContent: a.t }), el('small', { textContent: `${cerca(a.d, hoy)[0].toUpperCase() + cerca(a.d, hoy).slice(1)}${a.h ? ', a las ' + corta(a.h) : ''}` })), el('button', { className: 'x', title: 'Cerrar', 'aria-label': 'Cerrar el aviso', html: ic('x'), onclick: con(() => sistema('visto', { clave: a.clave })) })),
      el('div', { className: 'ab' }, el('button', { className: 'btn pri', textContent: 'Hecho', onclick: con(() => sistema('hecho', { clave: a.clave })) }), el('button', { className: 'btn', textContent: 'En 10 minutos', onclick: con(() => sistema('luego', { clave: a.clave, minutos: 10 })) }), el('button', { className: 'btn', textContent: 'En 1 hora', onclick: con(() => sistema('luego', { clave: a.clave, minutos: 60 })) })))))
    requestAnimationFrame(() => sistema('alto', Math.ceil(caja.scrollHeight) + 2).catch(() => {}))
  }
  window.folio.on('modulo', x => { if (x.id === 'dia' && x.evento === 'avisos') pinta(x.datos) }); pinta(await sistema('avisos'))
}
