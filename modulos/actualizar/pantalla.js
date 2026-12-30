/* Qué versión hay puesta, qué trae la nueva y el botón para ponerla */
export async function abrir(f) {
  const { el, ic, esc, sistema, caja, toast } = f, corta = v => v.replace(/\.0$/, ''), seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(async e => { f.error(e); e_ = await sistema('estado'); pinta() })
  let e_ = await sistema('estado'), ocupado = '', parte = 0, barra
  const cuando = at => { if (!at) return ''; const d = new Date(at), hoy = new Date().toDateString() === d.toDateString(); return `Mirado ${hoy ? 'hoy' : 'el ' + d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}.` }
  const boton = (t, fn, pri = true) => el('button', { type: 'button', className: 'btn' + (pri ? ' pri' : ''), textContent: t, onclick: seguro(fn) })
  const mirar = async () => { ocupado = 'mira'; pinta(); try { e_ = await sistema('mirar') } finally { ocupado = '' } pinta() }
  const bajar = async () => { ocupado = 'baja'; parte = 0; pinta(); try { e_ = await sistema('bajar') } finally { ocupado = '' } pinta(); if (e_.parada) toast('Descarga parada. No se ha cambiado nada.') }
  function pinta() {
    const n = e_.nueva, baja = ocupado === 'baja' || e_.bajando
    barra = el('progress', { max: 1, value: parte, 'aria-label': 'Descarga' })
    const arriba = !n ? [el('h1', { textContent: ocupado ? 'Mirando si hay una nueva…' : e_.mirado ? 'Tienes la última versión' : 'Actualizar Folio' }), el('p', { className: 'asu', textContent: `Folio ${corta(e_.version)}. ${cuando(e_.mirado)}` }), el('div', { className: 'abo' }, Object.assign(boton('Mirar ahora', mirar), { disabled: !!ocupado }))]
      : [el('h1', { textContent: e_.lista ? `La ${corta(n.version)} está lista` : `Hay una versión nueva: la ${corta(n.version)}` }), el('p', { className: 'asu', textContent: e_.lista ? 'Falta cerrar Folio y volver a abrirlo. Lo hace él solo en unos segundos, y antes te pregunta si tienes algo sin guardar.' : `Tú tienes la ${corta(e_.version)}. Mientras se descarga puedes seguir trabajando.` }),
        e_.fallo === n.version ? el('p', { className: 'ama', role: 'status', html: ic('triangle-alert') + '<span>Esta versión no llegó a abrirse en tu ordenador, así que Folio volvió a la de antes. Puedes intentarlo otra vez o esperar a la siguiente.</span>' }) : null,
        baja ? el('div', { className: 'aba' }, barra, boton('Parar', () => sistema('parar'), false))
          : el('div', { className: 'abo' }, !e_.puede ? el('p', { className: 'asu', textContent: 'Esta copia de Folio no se actualiza sola.' }) : e_.lista ? boton('Cerrar y actualizar', () => sistema('aplicar')) : boton('Descargar', bajar)),
        ...n.novedades.map(v => el('div', { className: 'ano' }, el('h2', { textContent: 'Qué trae la ' + corta(v.version) }), el('ul', {}, ...v.puntos.map(t => el('li', { textContent: t })))))]
    caja.replaceChildren(el('section', { className: 'panel apa' }, ...arriba.filter(Boolean),
      el('label', { className: 'aav' }, el('span', {}, el('b', { textContent: 'Avisarme cuando haya una nueva' }), el('small', { textContent: 'Folio lo mira en GitHub una vez al día. No envía nada tuyo ni de tus documentos, y no instala nada sin que lo pidas.' })), el('input', { type: 'checkbox', className: 'sw', checked: e_.avisar, onchange: x => seguro(async () => { e_ = await sistema('avisos', x.target.checked) })() }))))
  }
  f.al('va', d => { parte = d.parte; if (barra) barra.value = parte })
  f.al('cartel', async () => { if (!ocupado) { e_ = await sistema('estado'); pinta() } })
  pinta()
  return { accion: async k => { if (k === 'mirar' && !ocupado && !e_.nueva) await seguro(mirar)() } }
}
