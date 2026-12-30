/* El módulo dentro de Folio: capturar, el atajo y la carpeta */
import { ATAJOS, atajo } from './atajos.js'
export async function abrir(f) {
  const { el, ic, esc, sistema, caja, toast, busy } = f, seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(e => { f.error(e); pinta() })
  let e = await sistema('estado'), quiere = e.atajo || 'r'
  const captura = (segundos, texto) => sistema('tomar', { segundos, texto })
  const pon = async k => { e = await busy('Hablando con Windows', () => sistema('ponerAtajo', k)); pinta(); if (k) toast(`Listo. Prueba ${atajo(k).texto}`) }
  const fuerte = t => el('b', { textContent: t }), paso = (n, ...h) => el('li', {}, el('span', { className: 'cn', textContent: n }), el('p', {}, ...h))
  const bot = (icono, texto, pulsar, clase = '') => el('button', { type: 'button', className: 'btn ' + clase, html: (icono ? ic(icono) : '') + `<span>${esc(texto)}</span>`, onclick: seguro(pulsar) })
  function pinta() {
    const sel = el('select', { 'aria-label': 'Teclas del atajo', disabled: !e.puede, onchange: () => { quiere = sel.value; if (e.atajo) seguro(() => pon(quiere))() } }, ...ATAJOS.map(a => el('option', { value: a.clave, textContent: a.texto }))); sel.value = e.atajo || quiere
    caja.replaceChildren(el('div', { className: 'cto' },
      el('section', { className: 'panel ciz' }, el('h1', { textContent: 'Capturas de pantalla' }), el('p', { className: 'csu', textContent: 'Recorta un trozo de pantalla, señala lo importante, tapa lo que no quieras enseñar y pégalo donde te haga falta.' }),
        el('div', { className: 'cbo' }, bot('camera', 'Capturar ahora', () => captura(0), 'pri'), bot('timer', 'En 3 segundos', () => captura(3)), bot('scan-text', 'Copiar un texto', () => captura(0, true))),
        el('div', { className: 'cfi' }, el('span', { className: 'ctx' }, el('b', { textContent: 'Atajo de teclado' }), el('small', { textContent: !e.puede ? 'Solo se puede poner en Windows.' : e.atajo ? 'Funciona en cualquier programa, aunque Folio esté cerrado.' : 'Para capturar desde cualquier programa, aunque Folio esté cerrado.' })), sel, el('input', { type: 'checkbox', className: 'sw', checked: !!e.atajo, disabled: !e.puede, 'aria-label': 'Atajo de teclado', onchange: x => seguro(() => pon(x.target.checked ? quiere : null))() })),
        el('div', { className: 'cfi' }, el('span', { className: 'ctx' }, el('b', { textContent: 'Dónde se guardan' }), el('small', { textContent: e.carpeta, title: e.carpeta })), bot('', 'Cambiar', async () => { e = await sistema('cambiarCarpeta'); pinta() }), bot('folder-open', 'Abrir', () => sistema('abrirCarpeta')))),
      el('section', { className: 'panel cde' }, el('h2', { textContent: 'Cómo va' }), el('ol', { className: 'cpa' },
        paso('1', 'La pantalla se queda quieta. ', fuerte('Arrastra'), ' para elegir un trozo, o pulsa ', fuerte('Intro'), ' para cogerla entera.'),
        paso('2', 'Pon flechas, recuadros o texto. ', fuerte('Tapar'), ' deja un bloque negro, y lo de debajo no se puede recuperar.'),
        paso('3', fuerte('Copiar'), ' para pegarla en WhatsApp, Word o un correo, o ', fuerte('Guardar'), '. Si pulsas ', fuerte('Intro'), ', se copia y se cierra.'),
        paso('4', '¿Solo quieres lo que pone? ', fuerte('Copiar texto'), ' lo pasa a letras que puedes pegar y corregir.')),
      el('p', { className: 'cno', textContent: '¿Quieres capturar un menú abierto? Usa «En 3 segundos» y ábrelo mientras tanto.' }), e.atajo ? el('p', { className: 'cno', textContent: 'Con Folio cerrado, el atajo tarda un poco más. Si no responde, puede que otro programa use esas teclas: elige otras.' }) : null)))
  }
  pinta()
  return { accion: seguro(async k => { if (k === 'ahora') await captura(0); else if (k === 'espera') await captura(3); else if (k === 'texto') await captura(0, true); else caja.querySelector('.sw')?.focus() }) }
}
