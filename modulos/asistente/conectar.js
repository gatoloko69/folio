/* La ventana «Conectar una IA». Cada uno elige la suya; de serie, ninguna */
import { size } from '../../ui/core.js'
const L = [
  ['', 'circle-off', 'Sin IA', 'Gratis', 'Buscar, apuntar y abrir herramientas. Es lo que viene puesto.'],
  ['openrouter', 'waypoints', 'OpenRouter', 'Con parte gratis', 'Muchas IA con una sola cuenta. Entras, pulsas «Permitir» y ya está, sin copiar claves.'],
  ['claude', 'sparkles', 'Claude', 'Pagas lo que uses', 'Con saldo que cargas antes. La cuenta va aparte de la suscripción de Claude.'],
  ['local', 'laptop', 'En este ordenador', 'Gratis', 'Nada sale de aquí. Va más lenta y ocupa bastante memoria.'],
  ['otra', 'plug', 'Tengo otra', '', 'Con su dirección y su clave. Tiene que hablar como la de OpenAI.']
]
export function conectar(f, estado, cambia) {
  const { el, ic, sistema, modal } = f; let elegida = estado.cual || '', viva = true, ocupado = null
  const caja = el('div', { className: 'asc' }), bien = fn => (...a) => Promise.resolve(fn(...a)).catch(f.error)
  const cierra = modal({ title: 'Conectar una IA', width: 540, body: caja, onclose: () => { viva = false; ocupado?.() } }), titulo = t => { caja.closest('.dlg').querySelector('h2').textContent = t }
  const boton = (t, fn, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, textContent: t, ...(fn ? { onclick: bien(fn) } : {}) }), pie = (...b) => el('div', { className: 'asp' }, ...b)
  const abre = (t, cual) => { const b = boton('', () => sistema('abrir', { cual })); b.innerHTML = ic('external-link') + '<span></span>'; b.lastChild.textContent = t; return b }
  const nota = t => el('div', { className: 'asn', html: ic('shield-check') + '<span></span>' }), notaDe = t => { const n = nota(); n.lastChild.textContent = t; return n }
  const CASA = () => notaDe(estado.dura ? 'Tu clave se queda en este ordenador, protegida por Windows. No va con Folio ni la ve nadie más. Puedes quitarla cuando quieras.' : 'Este ordenador no puede proteger la clave, así que no se guarda: habrá que conectar otra vez al volver a abrir Folio.')
  const campo = (t, i) => el('label', { className: 'asf' }, el('span', { textContent: t }), i), entrada = (o = {}) => el('input', { type: 'text', spellcheck: false, autocomplete: 'off', ...o })
  const paso = (n, t, ...k) => el('div', { className: 'ass' }, el('i', { textContent: n }), el('div', {}, el('b', { textContent: t }), ...k))
  const mal = el('p', { className: 'asm', role: 'alert' })
  /** Mientras fn trabaja, el botón espera. Lo que falle se dice aquí, no en un aviso que se va */
  const prueba = (b, dicho, fn) => async () => { const t = b.textContent; mal.textContent = ''; b.disabled = true; b.textContent = dicho; try { const e = await fn(); if (viva) { estado = e; cambia(e); listo() } } catch (e) { if (!viva) return; if (e.code !== 'parado') mal.textContent = e.user ? e.message : 'No se ha podido conectar: ' + e.message; b.disabled = false; b.textContent = t } }
  const topes = () => { const g = el('div', { className: 'ast', role: 'group', 'aria-label': 'Preguntas al día' }), pinta = () => g.replaceChildren(...[[20, '20 preguntas al día'], [50, '50'], [0, 'Sin tope']].map(([n, t]) => { const b = boton(t, async () => { estado = await sistema('tope', { n }); cambia(estado); pinta() }, estado.tope === n ? 'pri' : ''); b.setAttribute('aria-pressed', String(estado.tope === n)); return b })); pinta(); return g }
  function elige() {
    titulo('Conectar una IA'); const l = el('div', { className: 'asl', role: 'radiogroup', 'aria-label': 'Qué IA' }), pinta = () => { for (const b of l.children) { const si = b.dataset.k === elegida; b.setAttribute('aria-checked', String(si)); b.tabIndex = si ? 0 : -1 } }
    for (const [k, i, n, p, d] of L) { const b = el('button', { type: 'button', role: 'radio', html: ic(i) + '<div><b></b><em></em><p></p></div>', onclick: () => { elegida = k; pinta() }, ondblclick: bien(() => sigue()), onkeydown: e => { const m = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!m) return; e.preventDefault(); const j = L.findIndex(x => x[0] === elegida); elegida = L[(j + m + L.length) % L.length][0]; pinta(); l.querySelector('[aria-checked=true]').focus() } }); b.dataset.k = k; b.querySelector('b').textContent = n; b.querySelector('em').textContent = estado.cual === k ? 'Conectada' : p; b.querySelector('p').textContent = d; l.append(b) }
    pinta(); caja.replaceChildren(l, pie(boton('Seguir', sigue, 'pri'))); l.querySelector('[aria-checked=true]').focus()
  }
  async function sigue() {
    mal.textContent = ''; if (!elegida) { if (estado.cual) { estado = await sistema('quitar'); cambia(estado); f.toast('IA desconectada. Folio vuelve a funcionar sin ella.') } return cierra() }
    if (elegida === estado.cual && !estado.falta) return listo(); return { openrouter, claude, local, otra }[elegida]()
  }
  const atras = () => boton('Atrás', () => { ocupado?.(); ocupado = null; elige() }, 'izq')
  function openrouter() {
    titulo('Conectar OpenRouter'); const b = boton('Conectar', null, 'pri'), espera = el('p', { className: 'ase', hidden: true, textContent: 'Se ha abierto tu navegador. Entra en OpenRouter y pulsa «Permitir». Folio se entera solo.' })
    b.onclick = prueba(b, 'Esperando…', async () => { espera.hidden = false; ocupado = () => sistema('dejaPermiso'); try { return await sistema('permiso') } finally { ocupado = null; espera.hidden = true } })
    caja.replaceChildren(el('p', { textContent: 'Folio usa solo sus IA gratis, y de esas, las que no guardan lo que escribes ni aprenden de ello, según OpenRouter. Si un día no hay ninguna, te lo dice y no gasta nada.' }), el('p', { textContent: 'Hace falta una cuenta tuya y tener 18 años. No hace falta tarjeta. Gratis son unas 50 preguntas al día.' }), espera, mal, CASA(), pie(atras(), b)); b.focus()
  }
  function claude() {
    titulo('Conectar Claude'); const i = entrada({ type: 'password', placeholder: 'sk-ant-…', 'aria-label': 'Tu clave de Claude' }), b = boton('Conectar', null, 'pri'); b.onclick = prueba(b, 'Probando…', () => sistema('conectar', { cual: 'claude', clave: i.value })); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); b.click() } }
    caja.replaceChildren(paso(1, 'Crea tu cuenta y tu clave', abre('Abrir la página de Claude', 'claude'), el('small', { textContent: 'Hay que cargar saldo antes. Folio usa el Claude más barato: con un documento largo suele costar menos de un céntimo por pregunta.' })), paso(2, 'Pégala aquí', i, mal), CASA(), pie(atras(), b)); i.focus()
  }
  async function local() {
    titulo('IA en este ordenador'); caja.replaceChildren(el('p', { textContent: 'Buscando Ollama…' })); let l = null; try { l = await sistema('locales') } catch {} if (!viva) return
    if (!l) return caja.replaceChildren(paso(1, 'Instala Ollama', el('p', { textContent: 'Es un programa gratis que hace funcionar la IA dentro de tu ordenador.' }), abre('Abrir la página de Ollama', 'ollama')), paso(2, 'Ábrelo y vuelve aquí'), pie(atras(), boton('Ya está', local, 'pri')))
    const va = el('p', { className: 'ase', hidden: true }), b = boton(l.length ? 'Conectar' : 'Bajar y conectar', null, 'pri'), que = el('select', { 'aria-label': 'Modelo' }, ...l.map(m => el('option', { value: m.id, textContent: `${m.id}, ${size(m.peso)}` })))
    b.onclick = l.length ? prueba(b, 'Conectando…', () => sistema('conectar', { cual: 'local', modelo: que.value })) : prueba(b, 'Bajando…', async () => { va.hidden = false; va.textContent = 'Empezando…'; f.al('baja', p => { va.textContent = `Bajando, ${Math.round(p * 100)} %` }); ocupado = () => sistema('parar'); try { return await sistema('bajar') } finally { ocupado = null; va.hidden = true } })
    caja.replaceChildren(l.length ? campo('Qué modelo', que) : el('p', { textContent: 'Falta bajar una IA pequeña, qwen3.5. Ocupa unos 2,7 GB y solo se baja una vez.' }), el('p', { textContent: 'Sirve para cosas cortas. Con 8 GB de memoria puede ir lenta, y se equivoca más que las de internet.' }), va, mal, notaDe('Lo que preguntes y los documentos no salen de este ordenador.'), pie(atras(), b)); b.focus()
  }
  function otra() {
    titulo('Conectar otra IA'); const u = entrada({ placeholder: 'https://…/v1' }), m = entrada(), k = entrada({ type: 'password' }), b = boton('Conectar', null, 'pri'); b.onclick = prueba(b, 'Probando…', () => sistema('conectar', { cual: 'otra', url: u.value, modelo: m.value, clave: k.value }))
    caja.replaceChildren(campo('Dirección', u), campo('Modelo', m), campo('Clave, si la pide', k), el('p', { textContent: 'Folio le hará una pregunta corta para probar. Mira en su página qué cobra y qué hace con lo que escribes: Folio no lo sabe.' }), mal, CASA(), pie(atras(), b)); u.focus()
  }
  function listo() {
    titulo('Conectada'); const n = L.find(x => x[0] === estado.cual)[2]
    const quita = boton('Desconectar', async () => { estado = await sistema('quitar'); cambia(estado); elegida = ''; elige() }, 'izq')
    const si = el('div', { className: 'asv', html: ic('circle-check') + '<div><b></b><small></small></div>' }); si.querySelector('b').textContent = n === 'Tengo otra' ? estado.nombre : n; si.querySelector('small').textContent = [estado.modelo, `Hoy llevas ${estado.hoy === 1 ? 'una pregunta' : estado.hoy + ' preguntas'}`].filter(Boolean).join('. ') + '.'
    caja.replaceChildren(si, el('h3', { textContent: 'Tope' }), topes(), el('p', { textContent: estado.cual === 'local' ? 'Lo que sale de Folio se queda en este ordenador.' : 'Solo sale lo que escribas cuando haga falta la IA. Un documento, solo si dices que sí.' }), estado.cual === 'openrouter' ? el('p', {}, abre('Ver mis claves en OpenRouter', 'openrouter')) : estado.cual === 'claude' ? el('p', {}, abre('Ver mi saldo', 'saldo')) : '', estado.cual === 'local' ? '' : CASA(), pie(quita, boton('Elegir otra', elige), boton('Listo', () => cierra(), 'pri')))
  }
  estado.cual && !estado.falta ? listo() : elige(); return cierra
}
