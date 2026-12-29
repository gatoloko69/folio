/* Poner y quitar las órdenes en «Enviar a», y cómo llegar a ellas en Windows */
import { ORDENES } from './ordenes.js'
export async function abrir(f) {
  const { el, ic, esc, sistema, caja, toast } = f, seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(f.error)
  let e = await sistema('estado')
  const usar = clave => sistema('usar', { clave })
  const pon = async (l, si) => { try { for (const o of l) if (e.puestas.includes(o.clave) !== si) e = await sistema('poner', { clave: o.clave, si }) } finally { e = await sistema('estado'); pinta() } }
  const todas = async () => { await pon(ORDENES, true); toast('Ya está en tu botón derecho') }
  const paso = (n, ...h) => el('li', {}, el('span', { className: 'dn', textContent: n }), el('p', {}, ...h)), fuerte = t => el('b', { textContent: t })
  /** Un dibujo del menú, con lo que está puesto */
  const menu = () => el('div', { className: 'dme', 'aria-hidden': 'true' }, el('div', { className: 'dm1' }, ...['Abrir', 'Abrir con', 'Enviar a', 'Propiedades'].map(t => el('span', { className: t === 'Enviar a' ? 'on' : '', textContent: t }))), el('div', { className: 'dm1 dm2' }, el('span', { className: 'ap', textContent: 'Documentos' }), ...(e.puestas.length ? ORDENES.filter(o => e.puestas.includes(o.clave)) : ORDENES).map(o => el('span', { html: `<i></i>Folio - ${esc(o.titulo)}` }))))
  function pinta() {
    const n = e.puestas.length
    caja.replaceChildren(el('div', { className: 'dto' },
      el('section', { className: 'panel diz' }, el('h1', { textContent: 'Folio en el botón derecho' }), el('p', { className: 'dsu', textContent: 'Señala unos archivos en tu carpeta, elige qué hacer y sigue con lo tuyo. No hace falta abrir Folio.' }),
        el('ul', { className: 'dli' }, ...ORDENES.map(o => el('li', {}, el('span', { className: 'mic', html: ic(o.icono) }), el('span', { className: 'dtx' }, el('b', { textContent: o.titulo }), el('small', { textContent: o.texto })), el('button', { type: 'button', className: 'btn', textContent: 'Usar ahora', title: `${o.titulo}: elegir archivos`, onclick: seguro(() => usar(o.clave)) }), el('input', { type: 'checkbox', className: 'sw', checked: e.puestas.includes(o.clave), disabled: !e.puede, 'aria-label': `${o.titulo} en el botón derecho`, onchange: x => seguro(() => pon([o], x.target.checked))() })))),
        !e.puede ? el('p', { className: 'dno', textContent: 'El botón derecho solo se puede cambiar en Windows. «Usar ahora» funciona igual.' }) : n < ORDENES.length ? el('button', { type: 'button', className: 'btn pri', textContent: n ? 'Poner las que faltan' : 'Ponerlas todas', onclick: seguro(todas) }) : el('p', { className: 'dsi', role: 'status', html: ic('circle-check') + '<span><b>Ya está puesto en Windows.</b> No tienes que hacer nada más aquí. Si alguna te sobra, apágala.</span>' })),
      el('section', { className: 'panel dde' }, el('h2', { textContent: n ? 'Cómo se usa' : 'Dónde aparecerán' }), menu(), el('ol', { className: 'dpa' },
        paso('1', 'En tu carpeta, selecciona uno o varios archivos.'),
        paso('2', 'Mantén pulsada la tecla ', fuerte('Mayús'), ' y pulsa el botón derecho.'),
        paso('3', 'Elige ', fuerte('Enviar a'), ' y la orden de Folio.')),
      el('p', { className: 'dno' }, 'Para no usar Mayús: botón derecho, ', fuerte('Personalizar menú'), ' y enciende ', fuerte('Enviar a'), '. Se hace una sola vez, y solo si tu Windows lo trae.'),
      el('p', { className: 'dno', textContent: 'Si son cientos de archivos, envía la carpeta entera en vez de seleccionarlos uno a uno.' }))))
  }
  pinta()
  return { accion: async k => { if (k === 'poner') { if (e.puede && e.puestas.length < ORDENES.length) caja.querySelector('.btn.pri')?.focus() } else await usar(k) } }
}
