/* Fotos de papeles a la izquierda, la hoja en el centro y los ajustes a la derecha */
import { valen } from './papel.js'
import { esquinas } from './esquinas.js'
const EXT = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|hei[cf])$/i, MODOS = [['color', 'Limpio', 'Papel blanco, con sus colores'], ['bn', 'Blanco y negro', 'Para imprimir o si pesa mucho'], ['foto', 'Como la foto', 'Recta, pero sin limpiar']], ENTERA = [[0, 0], [1, 0], [1, 1], [0, 1]]
function obrero() {
  const w = new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), espera = new Map(); let n = 0, muerto = false
  const cae = m => { for (const [, no] of espera.values()) no(new Error(m)); espera.clear() }
  w.onmessage = ({ data }) => { const p = espera.get(data.id); espera.delete(data.id); data.error ? p?.[1](new Error(data.error)) : p?.[0](data.r) }
  w.onerror = e => { e.preventDefault?.(); cae('no hay memoria suficiente para esta foto.') }
  return { pide: (fn, a) => new Promise((ok, no) => { if (muerto) return no(new Error('cerrado')); espera.set(++n, [ok, no]); w.postMessage({ id: n, fn, a }) }), cierra: () => { muerto = true; w.terminate(); espera.clear() } }
}
export async function abrir(f) {
  const { el, ic, esc, caja, sistema, toast } = f, seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(e => { if (!cerrado) f.error(e) })
  let O = null, hojas = [], cual = null, bordes = false, modo = localStorage.getItem('papeles-modo'), buscable = localStorage.getItem('papeles-buscable') !== 'no', N = 0, cola = Promise.resolve(), faltan = 0, cerrado = false; if (!MODOS.some(m => m[0] === modo)) modo = 'color'
  const enCola = fn => { const r = cola.then(fn); cola = r.catch(() => {}); return r } // de una en una: solo cabe una foto grande en memoria
  const url = (b, antes) => { if (antes) URL.revokeObjectURL(antes); return URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })) }
  const viva = h => !cerrado && hojas.includes(h)
  const bot = (icono, texto, pulsar, mas = {}) => el('button', { type: 'button', html: (icono ? ic(icono) : '') + `<span>${esc(texto)}</span>`, onclick: seguro(pulsar), ...mas, className: 'btn ' + (mas.className || '') })

  /* ---------- trabajo con cada foto ---------- */
  const abreFoto = async (h, vista) => { const archivo = await sistema('leer', h.ruta); O ||= obrero(); return O.pide('abrir', { clave: h.n, vista, archivo }) }
  const pide = async (h, fn, a) => { let r = await O.pide(fn, { clave: h.n, ...a }); if (r.falta) { await abreFoto(h); r = await O.pide(fn, { clave: h.n, ...a }) } return r }
  const rehace = async h => { if (!viva(h)) return; const r = await pide(h, 'hacer', { esquinas: h.esquinas, modo: h.modo, giro: h.giro }); if (viva(h)) Object.assign(h, { bytes: r.bytes, lee: r.lee, largo: Math.max(r.w, r.h), url: url(r.bytes, h.url) }) }
  async function prepara(h) {
    if (!viva(h)) return; const r = await abreFoto(h, true); if (!viva(h)) return; Object.assign(h, { esquinas: r.esquinas, suyas: r.esquinas, seguro: r.seguro, vista: url(r.vista) })
    const p = await pide(h, 'posturas', { esquinas: h.esquinas }); if (p.giros) h.giro = p.giros[await sistema('derecha', p.caras).catch(() => 0)]; await rehace(h)
  }
  const mete = async rutas => {
    const si = rutas.filter(r => EXT.test(r)); if (si.length < rutas.length) toast(si.length ? 'Lo que no eran fotos se ha quedado fuera.' : 'Aquí van fotos de papeles: JPG, PNG o las del iPhone.', { bad: !si.length }); if (!si.length) return
    const nuevas = si.map(ruta => ({ n: ++N, ruta, giro: 0, modo })); hojas.push(...nuevas); faltan += nuevas.length; cual ||= nuevas[0]; f.cambios(); pinta()
    await Promise.all(nuevas.map(h => enCola(() => prepara(h)).catch(e => { if (viva(h)) { quita(h); f.error(e) } }).finally(() => { faltan--; if (cerrado) return; if (h === cual || !faltan) pinta(); else tiras() })))
  }
  const pideFotos = async () => mete(await sistema('elegir'))
  function quita(h) { const i = hojas.indexOf(h); if (i < 0) return; hojas.splice(i, 1); for (const u of [h.url, h.vista]) if (u) URL.revokeObjectURL(u); if (cual === h) { cual = hojas[i] || hojas[i - 1] || null; bordes = false } f.cambios(!!hojas.length); pinta() }
  const mueve = (h, d) => { const i = hojas.indexOf(h), j = i + d; if (j < 0 || j >= hojas.length) return; hojas.splice(i, 1); hojas.splice(j, 0, h); f.cambios(); pinta() }
  const retoca = async (h, c) => { Object.assign(h, c); f.cambios(); await enCola(() => rehace(h)); if (!cerrado) pinta() }
  const lista = () => { if (!hojas.length) { toast('Añade antes la foto de un papel.'); return false } if (faltan) { toast('Espera un momento: aún estoy preparando las fotos.'); return false } return true }

  /* ---------- sacar ---------- */
  async function guardar() {
    if (!lista()) return false; await cola; const h = new Date(), dos = n => String(n).padStart(2, '0'), ruta = await sistema('dondeGuardar', `Papeles ${h.getFullYear()}-${dos(h.getMonth() + 1)}-${dos(h.getDate())}.pdf`); if (!ruta) return false
    let fin = false, r; const p = el('p', { textContent: 'Montando el PDF…' }), para = () => { p.textContent = 'Parando…'; sistema('parar') }, cierra = f.modal({ title: 'Guardando el PDF', width: 420, body: p, buttons: [{ label: 'Parar', fn: para }], onclose: () => { if (!fin) para() } })
    f.al('leyendo', d => { p.textContent = d.total > 1 ? `Leyendo la hoja ${d.done + 1} de ${d.total}…` : 'Leyendo el texto…' })
    try { r = await sistema('crear', { hojas: hojas.map(h => h.bytes), escalas: hojas.map(h => h.lee < 1 ? h.lee * h.largo / Math.min(842, h.largo) : 0), ruta, texto: buscable }) } finally { fin = true; cierra() }
    if (!r) { toast('Parado. No se ha guardado nada.'); return false } f.cambios(false); await f.reciente(ruta); toast(`Guardado «${f.base(ruta)}», ${f.size(r.bytes)}`, { action: 'Abrir', fn: seguro(() => f.abrirArchivos([ruta])) }); return true
  }
  async function copiaTexto() {
    if (!lista()) return; await cola; const { texto: t } = await f.busy('Leyendo el texto', async () => sistema('leerTexto', cual.lee < 1 ? (await O.pide('encoge', { archivo: cual.bytes, k: cual.lee })).bytes : cual.bytes)); if (!t) return toast('No he encontrado texto en esta hoja. La letra a mano no la sé leer.', { bad: true })
    await sistema('copiarTexto', t); const i = el('textarea', { className: 'stx', value: t, spellcheck: false, 'aria-label': 'Texto de la hoja' })
    f.modal({ title: 'Texto copiado', width: 600, body: el('div', { className: 'mod-papeles' }, el('p', { textContent: 'Pégalo donde quieras con Ctrl+V. Repasa los números y los nombres: puede fallar alguna letra.' }), i), buttons: [{ label: 'Cerrar' }, { label: 'Copiar corregido', cls: 'pri', fn: seguro(async cierra => { await sistema('copiarTexto', i.value); cierra(); toast('Texto copiado') }) }] })
  }

  /* ---------- pintar ---------- */
  const tira = el('div', { className: 'ptir', role: 'list', 'aria-label': 'Hojas' }), centro = el('div', { className: 'pcen' }), lado = el('aside', { className: 'panel plad' }), mesa = el('div', { className: 'pmes' }, tira, centro, lado), casa = el('div', { className: 'panel pcas' }); caja.append(casa, mesa)
  casa.append(el('span', { className: 'pdib', 'aria-hidden': 'true' }, el('i'), el('span', { html: ic('arrow-right') }), el('i')), el('h1', { textContent: 'De la foto de un papel a un PDF' }), el('p', { textContent: 'Haz la foto con el móvil y tráela aquí. Folio encuentra el papel, lo pone recto y le quita las sombras.' }), bot('image-plus', 'Elegir las fotos', pideFotos, { className: 'pri' }), el('small', { textContent: 'También puedes soltarlas aquí. Varias fotos hacen un solo PDF. Nada sale de tu ordenador.' }))
  let arrastra = null
  const tiras = () => tira.replaceChildren(...hojas.map((h, i) => el('div', { className: 'phoj' + (h === cual ? ' on' : ''), role: 'listitem', draggable: hojas.length > 1, ondragstart: e => { arrastra = h; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', '') }, ondragend: () => { arrastra = null }, ondragover: e => { if (arrastra) e.preventDefault() }, ondrop: e => { if (!arrastra) return; e.preventDefault(); e.stopPropagation(); const de = arrastra; arrastra = null; mueve(de, i - hojas.indexOf(de)) } },
    el('button', { type: 'button', className: 'pver', 'aria-label': `Hoja ${i + 1}${h.url && !h.seguro ? ', revisa los bordes' : ''}`, 'aria-pressed': String(h === cual), onclick: () => { cual = h; bordes = false; pinta() } }, h.url ? el('img', { src: h.url, alt: '', draggable: false }) : el('span', { className: 'pesp' })), el('span', { className: 'pnum', textContent: i + 1 }), h.url && !h.seguro ? el('span', { className: 'pojo', title: 'Revisa los bordes', html: ic('triangle-alert') }) : null)), el('button', { type: 'button', className: 'pmas', html: ic('plus') + '<span>Añadir</span>', onclick: seguro(pideFotos) }))
  const deBordes = h => [el('h2', { textContent: 'Bordes del papel' }), el('p', { textContent: 'Lleva cada punto a una esquina del papel.' }),
    bot('check', 'Listo', async () => { h.seguro = true; await f.busy('Enderezando', () => cola); bordes = false; pinta() }, { className: 'pri' }), bot('undo-2', 'Como estaban', () => retoca(h, { esquinas: h.suyas })), bot('maximize', 'La foto entera', () => retoca(h, { esquinas: ENTERA, seguro: true }))]
  const deHoja = (h, i, listo) => [el('h2', { textContent: 'Aspecto' }), el('div', { className: 'pmod', role: 'group', 'aria-label': 'Aspecto' }, ...MODOS.map(([k, t, d]) => el('button', { type: 'button', 'aria-pressed': String(h.modo === k), disabled: !listo, onclick: seguro(() => { localStorage.setItem('papeles-modo', modo = k); return f.busy('Cambiando la hoja', () => retoca(h, { modo: k })) }) }, el('b', { textContent: t }), el('small', { textContent: d })))),
    listo && !faltan && hojas.some(x => x.modo !== h.modo) ? bot('', 'Ponerlo en todas', () => f.busy('Cambiando las hojas', async () => { const l = hojas.filter(x => x.modo !== h.modo); await Promise.all(l.map(x => retoca(x, { modo: h.modo }))) })) : null,
    el('h2', { textContent: 'Esta hoja' }), bot('scan', 'Ajustar los bordes', () => { bordes = true; pinta() }, { disabled: !listo }),
    el('div', { className: 'pfil' }, ...[['rotate-ccw', 'Girar a la izquierda', () => retoca(h, { giro: (h.giro + 3) % 4 }), !listo], ['rotate-cw', 'Girar a la derecha', () => retoca(h, { giro: (h.giro + 1) % 4 }), !listo], ['arrow-up', 'Subir la hoja', () => mueve(h, -1), !i], ['arrow-down', 'Bajar la hoja', () => mueve(h, 1), i === hojas.length - 1], ['trash-2', 'Quitar la hoja', () => quita(h), false]].map(([icono, t, fn, no]) => el('button', { type: 'button', className: 'btn', title: t, 'aria-label': t, disabled: no, html: ic(icono), onclick: seguro(fn) }))),
    el('label', { className: 'pbusc' }, el('span', {}, el('b', { textContent: 'Poder buscar y copiar' }), el('small', { textContent: 'Folio lee el texto y lo deja dentro del PDF. Tarda unos segundos por hoja.' })), el('input', { type: 'checkbox', className: 'sw', checked: buscable, onchange: e => { buscable = e.target.checked; localStorage.setItem('papeles-buscable', buscable ? 'si' : 'no') } }))]
  function pinta() {
    const hay = !!hojas.length; casa.hidden = hay; mesa.hidden = !hay
    f.barra(hay ? [{ icono: 'image-plus', texto: 'Añadir fotos', ayuda: 'Más hojas para el mismo PDF (Ctrl+O)', pulsar: pideFotos }, { icono: 'scan-text', texto: 'Copiar el texto', ayuda: 'Lo que pone en esta hoja, para pegarlo donde quieras', apagado: !!faltan, pulsar: copiaTexto }, { icono: 'save', texto: 'Guardar PDF', ayuda: 'Todas las hojas en un PDF (Ctrl+S)', principal: true, derecha: true, apagado: !!faltan, pulsar: guardar }] : []); if (!hay) return
    tiras(); const h = cual, listo = !!h.url, i = hojas.indexOf(h)
    centro.replaceChildren(!listo ? el('p', { className: 'pbus', textContent: 'Buscando el papel…' }) : bordes ? esquinas({ el, h, valen, cambia: q => { h.seguro = true; h.esquinas = q; f.cambios(); enCola(() => rehace(h)).then(() => { if (!cerrado) tiras() }).catch(f.error) } }) : el('img', { className: 'pres', src: h.url, alt: `Hoja ${i + 1}, ya recta`, draggable: false }))
    if (listo && !h.seguro && !bordes) centro.append(el('div', { className: 'pavi' }, el('span', { html: ic('triangle-alert') }), el('span', { textContent: 'No veo claros los bordes del papel.' }), bot('', 'Ponerlos yo', () => { bordes = true; pinta() })))
    lado.replaceChildren(...(bordes ? deBordes(h) : deHoja(h, i, listo)).filter(Boolean))
  }
  const tecla = e => { if (!caja.offsetParent || !e.ctrlKey || e.key.toLowerCase() !== 'o' || document.querySelector('#modal:not([hidden])')) return; e.preventDefault(); e.stopImmediatePropagation(); seguro(pideFotos)() }
  addEventListener('keydown', tecla, true); pinta()
  return { guardar, soltar: mete, accion: async k => { if (k?.archivos) return mete(k.archivos); if (k === 'fotos' && !hojas.length) return pideFotos() }, cerrar: () => { cerrado = true; removeEventListener('keydown', tecla, true); O?.cierra(); for (const h of hojas) for (const u of [h.url, h.vista]) if (u) URL.revokeObjectURL(u) } }
}
