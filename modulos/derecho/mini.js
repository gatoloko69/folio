/* La ventana pequeña que sale al elegir una orden en el botón derecho: la lista, una o dos opciones y un botón */
import { orden, NIVELES, destino } from './ordenes.js'
import { obrero } from '../imagenes/obra.js'
const num = n => n.toLocaleString('es-ES'), son = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`, LETRA = { pdf: ['pdf', 'P'], word: ['word', 'W'], excel: ['excel', 'X'], ppt: ['ppt', 'P'], foto: ['foto', 'F'] }
export async function abrir(f) {
  const { el, ic, esc, sistema, caja, base, stem, size } = f, o = orden(f.orden), fotos = f.otro('imagenes'), lee = async ruta => (await fotos('leer', ruta)).bytes, ext = p => (/\.([^.]+)$/.exec(p)?.[1] || '').toLowerCase()
  let lista = [], no = [], nivel = localStorage.getItem('derecho-nivel') || 'medio', tol = 18, parar = false, trabaja = false, elegida = null, taller = null, turno = 0; if (!NIVELES[nivel]) nivel = 'medio'
  const pide = (fn, a, t) => (taller ||= obrero()).pide(fn, a, t)
  const bot = (texto, pulsar, clase = '', icono) => el('button', { type: 'button', className: 'btn ' + clase, html: (icono ? ic(icono) : '') + `<span>${esc(texto)}</span>`, onclick: () => Promise.resolve().then(pulsar).catch(f.error) })
  const cab = el('header', { className: 'mcab' }), cuerpo = el('div', { className: 'mcu' }), pie = el('footer', { className: 'mpi' }); caja.append(cab, cuerpo, pie); document.title = o.titulo + ' - Folio'
  const titulo = t => cab.replaceChildren(el('span', { className: 'mic', html: ic(o.icono) }), el('h1', { textContent: t }))
  const tecla = fn => { document.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); trabaja ? parar = true : f.cerrar() } else if (e.key === 'Enter' && !e.target.closest?.('button') && !trabaja) { e.preventDefault(); fn?.() } } }
  titulo(o.titulo); tecla()

  /* ---------- la lista ---------- */
  const filas = el('ol', { className: 'mli panel', tabIndex: -1 }), opciones = el('div', { className: 'mop' }), aviso = el('p', { className: 'mav', hidden: true })
  const mira = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { mira.unobserve(x.target); cola.push(lista.find(p => p.fila === x.target)); saca() } }, { root: filas, rootMargin: '120px' })
  /** La miniatura se pide solo al verse, y de una en una: las de iPhone cuestan y no deben retrasar el trabajo. Si no se puede leer, se dirá al trabajar */
  const cola = []; let sacando = false; async function saca() { if (sacando) return; sacando = true; while (cola.length && !trabaja) await mini(cola.shift()); cola.length = 0; sacando = false }
  async function mini(p) { if (!p || p.tipo !== 'foto') return; try { if (p.mini) return p.fila.querySelector('.mmi').replaceChildren(p.mini); const b = await lee(p.ruta), m = await pide('mini', { bytes: b.buffer, lado: 88 }, [b.buffer]), c = el('canvas', { width: m.bm.width, height: m.bm.height }); c.getContext('2d').drawImage(m.bm, 0, 0); m.bm.close(); p.mini = c; p.fila.querySelector('.mmi').replaceChildren(c) } catch {} }
  const mueve = (p, d) => { const i = lista.indexOf(p), j = i + d; if (j < 0 || j >= lista.length) return; lista.splice(i, 1); lista.splice(j, 0, p); ordena(); p.fila.querySelector(d < 0 ? '.sube' : '.baja').focus(); p.fila.scrollIntoView({ block: 'nearest' }) }
  const ordena = () => { filas.append(...lista.map(p => p.fila)); lista.forEach((p, i) => { p.fila.querySelector('.sube') && (p.fila.querySelector('.sube').disabled = !i, p.fila.querySelector('.baja').disabled = i === lista.length - 1) }) }
  let lleva = null
  function fila(p) {
    const b = (icono, t, fn, clase = '') => el('button', { type: 'button', className: 'mbi ' + clase, title: t, 'aria-label': `${t}: ${base(p.ruta)}`, html: ic(icono), onclick: fn }), [k, l] = LETRA[p.tipo], mueven = o.clave === 'unir' && lista.length > 1
    p.fila = el('li', { className: 'mfi' + (p === elegida ? ' on' : ''), title: p.ruta }, el('span', { className: 'mmi' }, el('span', { className: 'tyb ' + k, textContent: l })), el('span', { className: 'mno' }, el('b', { textContent: base(p.ruta) }), el('small', { textContent: size(p.bytes) })), el('span', { className: 'mbo' }, ...(mueven ? [b('chevron-up', 'Subir', () => mueve(p, -1), 'sube'), b('chevron-down', 'Bajar', () => mueve(p, 1), 'baja')] : []), lista.length > 1 ? b('x', 'Quitar de la lista', () => { lista = lista.filter(q => q !== p); if (elegida === p) elegida = lista[0]; prepara() }) : null))
    if (mueven) { p.fila.draggable = true; p.fila.ondragstart = e => { lleva = p; e.dataTransfer.effectAllowed = 'move'; p.fila.classList.add('va') }; p.fila.ondragend = () => { lleva = null; p.fila.classList.remove('va') }; p.fila.ondragover = e => { if (!lleva) return; e.preventDefault(); if (lleva === p) return; const r = p.fila.getBoundingClientRect(), a = lista.indexOf(lleva); lista.splice(a, 1); lista.splice(lista.indexOf(p) + (e.clientY > r.top + r.height / 2 ? 1 : 0), 0, lleva); if (lista.indexOf(lleva) !== a) ordena() } }
    if (o.clave === 'fondo' && lista.length > 1) { p.fila.classList.add('pin'); p.fila.onclick = e => { if (e.target.closest('button')) return; elegida = p; for (const q of lista) q.fila.classList.toggle('on', q === p); prueba() } }
    if (p.cerrado) pinta(p); else if (p.paginas) nota(p); mira.observe(p.fila); return p.fila
  }
  const nota = (p, t) => { p.fila.querySelector('small').textContent = t || [size(p.bytes), p.paginas ? son(p.paginas, 'página', 'páginas') : ''].filter(Boolean).join(' · ') }
  /** Un PDF con contraseña la pide en su propia fila */
  function pinta(p) {
    const i = el('input', { type: 'password', placeholder: 'Contraseña', 'aria-label': 'Contraseña de ' + base(p.ruta) }), abre = async () => { if (!i.value) return; const r = await sistema('mirar', { ruta: p.ruta, clave: i.value }); if (r.cerrado) { i.value = ''; i.placeholder = 'No es esa. Prueba otra vez'; return i.focus() } Object.assign(p, { cerrado: false, clave: i.value, paginas: r.paginas }); prepara() }
    i.onkeydown = e => { if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); abre().catch(f.error) } }; p.fila.querySelector('small').replaceChildren(el('span', { className: 'mcl' }, i, bot('Abrir', abre)))
  }
  const seg = (l, v, pon) => el('div', { className: 'mse', role: 'radiogroup' }, ...l.map(([k, t, n]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), className: k === v ? 'on' : '', onclick: () => pon(k) }, el('b', { textContent: t }), el('small', { textContent: n }))))

  /* ---------- quitar el fondo: se ve antes de guardar ---------- */
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  async function sinFondo(ruta, lado = 0) {
    const b = await lee(ruta); let bm; try { bm = await createImageBitmap(new Blob([b])) } catch { throw new Error('No se puede leer esta foto. Puede estar dañada.') }
    const k = Math.min(1, lado ? lado / Math.max(bm.width, bm.height) : 1, Math.sqrt(64e6 / (bm.width * bm.height))), c = lienzo(Math.max(1, Math.round(bm.width * k)), Math.max(1, Math.round(bm.height * k))), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bm, 0, 0, c.width, c.height); bm.close()
    const d = x.getImageData(0, 0, c.width, c.height).data, m = await pide('fondo', { datos: d, w: c.width, h: c.height, tol }, [d.buffer]); let n = 0; const q = new ImageData(c.width, c.height); for (let i = 0; i < m.length; i++) if (m[i]) { q.data[i * 4 + 3] = 255; n++ }
    const l = lienzo(c.width, c.height); l.getContext('2d').putImageData(q, 0, 0); x.globalCompositeOperation = 'destination-out'; x.filter = 'blur(0.8px)'; x.drawImage(l, 0, 0); return { c, parte: n / m.length }
  }
  const previa = el('div', { className: 'mpr' }), dice = el('p', { className: 'mno2' }), MAL = p => p < 0.02 ? 'No encuentro un fondo liso en esta foto.' : p > 0.97 ? 'Se borraría casi todo. Baja la fuerza.' : ''
  async function prueba() { const n = ++turno, p = elegida; if (!p) return; previa.classList.add('cal'); try { const r = await sinFondo(p.ruta, 700); if (n !== turno) return; previa.replaceChildren(r.c); dice.textContent = MAL(r.parte); dice.hidden = !dice.textContent } catch (e) { if (n !== turno) return; previa.replaceChildren(); dice.textContent = e.message; dice.hidden = false } finally { if (n === turno) previa.classList.remove('cal') } }

  /* ---------- antes de empezar ---------- */
  function prepara() {
    const n = lista.length, bloqueados = lista.filter(p => p.cerrado).length, soloFotos = lista.every(p => p.tipo === 'foto'), cosa = soloFotos ? son(n, 'foto', 'fotos') : son(n, 'archivo', 'archivos')
    titulo(o.titulo); filas.classList.toggle('una', n === 1); filas.replaceChildren(...lista.map(fila)); ordena(); opciones.replaceChildren(); let nombre
    if (o.clave === 'unir') { nombre = el('input', { type: 'text', value: n === 1 ? stem(lista[0].ruta) + ' (PDF)' : stem(lista[0].ruta) + ' y más', maxLength: 120 }); opciones.append(el('label', { className: 'mfd' }, el('span', { textContent: 'Nombre del PDF' }), nombre)) }
    if (o.clave === 'reducir') opciones.append(seg(Object.entries(NIVELES).map(([k, v]) => [k, v.texto, v.nota]), nivel, k => { nivel = k; localStorage.setItem('derecho-nivel', k); prepara() }))
    if (o.clave === 'fondo') { const r = el('input', { type: 'range', min: 2, max: 60, value: tol, 'aria-label': 'Fuerza' }); let t; r.oninput = () => { tol = +r.value; clearTimeout(t); t = setTimeout(prueba, 160) }; opciones.append(el('label', { className: 'mfd' }, el('span', { textContent: 'Fuerza' }), r)); if (!elegida) { elegida = lista[0]; lista[0].fila.classList.add('on') } prueba() }
    const donde = o.clave === 'unir' ? 'Se guarda en la misma carpeta. Los originales no se tocan.' : n > 1 ? `Se guardan en una carpeta «${o.carpeta}», junto a los originales, que no se tocan.` : 'Se guarda junto al original, que no se toca.'
    const mas = [no.length ? `${son(no.length, 'archivo se queda fuera', 'archivos se quedan fuera')}: aquí no ${no.length === 1 ? 'sirve' : 'sirven'}.` : '', o.clave === 'reducir' && lista.some(p => p.tipo === 'foto') ? 'De las fotos se quita también el lugar donde se hicieron.' : '', lista.some(p => p.clave) ? 'El resultado irá sin contraseña.' : ''].filter(Boolean).join(' ')
    aviso.textContent = [donde, mas].filter(Boolean).join(' '); aviso.hidden = false
    cuerpo.replaceChildren(...(o.clave === 'fondo' ? [previa, dice, ...(n > 1 ? [filas] : [])] : [filas]), opciones, aviso)
    const va = () => { if (!lista.some(p => p.cerrado)) return empieza(nombre?.value) }, texto = { unir: n === 1 ? 'Crear PDF' : `Unir ${cosa}`, pdf: `Pasar ${cosa} a PDF`, reducir: `Reducir ${cosa}`, fondo: n === 1 ? 'Quitar fondo' : `Quitar fondo a ${cosa}` }[o.clave], b = bot(texto, va, 'pri'); b.disabled = !!bloqueados
    pie.replaceChildren(bot('Cancelar', f.cerrar), b); tecla(va); if (bloqueados) filas.querySelector('input')?.focus(); else b.focus({ focusVisible: false })
  }

  /* ---------- el trabajo ---------- */
  const enJpg = async p => { const b = await lee(p.ruta); return (await pide('procesar', { bytes: b.buffer, ext: ext(p.ruta), r: { salida: { formato: 'jpg', calidad: 92 }, datos: 'nada' } }, [b.buffer])).bytes }
  const escribe = async (p, d, extension, bytes) => { const r = await fotos('escribirFoto', { de: p.ruta, carpeta: await sistema('sitio', { ruta: p.ruta, sub: d.sub }), nombre: stem(p.ruta) + d.cola, ext: extension, bytes, fecha: true }); await sistema('apuntar', r.ruta); return { ruta: r.ruta, bytes: bytes.length } }
  const HACE = {
    pdf: async (p, d) => sistema('pasar', { ruta: p.ruta, sub: d.sub, ...(p.rara ? { jpg: await enJpg(p) } : {}) }),
    async reducir(p, d) {
      const v = NIVELES[nivel]; if (p.tipo === 'pdf') return sistema('reducirPdf', { ruta: p.ruta, clave: p.clave, nivel: v.pdf, ...d })
      const b = await lee(p.ruta), r = await pide('procesar', { bytes: b.buffer, ext: ext(p.ruta), r: { tam: { modo: 'largo', v: v.lado }, salida: { formato: ext(p.ruta) === 'avif' ? 'jpg' : 'igual', calidad: v.calidad }, datos: 'sinlugar' } }, [b.buffer]); return r.bytes.length > p.bytes * 0.97 ? { igual: true } : escribe(p, d, r.ext, r.bytes)
    },
    async fondo(p, d) { const r = await sinFondo(p.ruta), mal = MAL(r.parte); if (mal) throw new Error(mal); const b = await new Promise(ok => r.c.toBlob(ok, 'image/png')); if (!b) throw new Error('No hay memoria suficiente para esta foto.'); return escribe(p, d, 'png', new Uint8Array(await b.arrayBuffer())) }
  }
  async function empieza(nombre) {
    trabaja = true; parar = false; turno++; tecla(); const total = lista.length, barra = el('i'), texto = el('p', { 'aria-live': 'polite' }), hechas = [], iguales = [], fallos = [], avanza = (i, t) => { barra.style.width = Math.max(3, i / total * 100) + '%'; texto.textContent = t }
    cuerpo.replaceChildren(el('div', { className: 'mtr' }, el('div', { className: 'mba' }, barra), texto)); const b = bot('Parar', () => { parar = true; b.disabled = true; texto.textContent = 'Parando…' }); pie.replaceChildren(b)
    try {
      if (o.clave === 'unir') {
        const l = []; for (const [i, p] of lista.entries()) { if (parar) return; avanza(i * 0.6, 'Preparando ' + base(p.ruta)); l.push({ ruta: p.ruta, clave: p.clave, ...(p.rara ? { jpg: await enJpg(p) } : {}) }) }
        if (parar) return; b.disabled = true; avanza(total * 0.7, lista.some(p => !['pdf', 'foto'].includes(p.tipo)) ? 'Convirtiendo y uniendo. Con Word o Excel tarda un poco más.' : 'Uniendo'); hechas.push(await sistema('unir', { lista: l, nombre }))
      } else { const d = destino(o, total); for (const [i, p] of lista.entries()) { if (parar) break; avanza(i, total > 1 ? `${num(i + 1)} de ${num(total)}: ${base(p.ruta)}` : base(p.ruta)); try { const r = await HACE[o.clave](p, d); r.igual ? iguales.push(p) : hechas.push({ ...r, antes: p.bytes }) } catch (e) { fallos.push([p, e.message]); if (e.code === 'lleno' || /sitio en el disco/.test(e.message)) break } } }
    } catch (e) { fallos.push([null, e.message]) } finally { trabaja = false; if (o.clave === 'unir' && parar && !hechas.length && !fallos.length) prepara(); else fin(hechas, iguales, fallos, total) }
  }
  function fin(hechas, iguales, fallos, total) {
    const n = hechas.length, suma = k => hechas.reduce((a, h) => a + h[k], 0), uno = hechas[0], quedan = total - n - iguales.length - fallos.length
    titulo(n ? 'Listo' : fallos.length ? 'No se ha podido' : iguales.length ? 'No hacía falta' : 'Parado')
    const frase = !n ? '' : o.clave === 'unir' ? `${son(uno.paginas, 'página', 'páginas')}, ${size(uno.bytes)}` : o.clave === 'reducir' ? `De ${size(suma('antes'))} a ${size(suma('bytes'))}` : son(n, o.clave === 'fondo' ? 'foto hecha' : 'PDF creado', o.clave === 'fondo' ? 'fotos hechas' : 'PDF creados')
    const mas = [n > 1 && o.clave === 'reducir' ? son(n, 'archivo reducido', 'archivos reducidos') + '.' : '', iguales.length ? (total === 1 ? 'Ya ocupa poco: reducirlo no ahorraría nada.' : `${son(iguales.length, 'ya ocupaba', 'ya ocupaban')} poco y no se ${iguales.length === 1 ? 'ha' : 'han'} copiado.`) : '', quedan > 0 && o.clave !== 'unir' ? `Has parado: ${quedan === 1 ? 'queda 1 sin hacer' : `quedan ${num(quedan)} sin hacer`}.` : ''].filter(Boolean).join(' ')
    cuerpo.replaceChildren(el('div', { className: 'mfn' + (n ? '' : ' mal') }, el('span', { className: 'mok', html: ic(n ? 'check' : fallos.length ? 'triangle-alert' : 'circle-check') }), frase ? el('b', { textContent: frase }) : null, n === 1 ? el('span', { className: 'mru', textContent: base(uno.ruta), title: uno.ruta }) : n > 1 ? el('span', { className: 'mru', textContent: `En la carpeta «${o.carpeta}»` }) : null, mas ? el('p', { textContent: mas }) : null),
      ...(fallos.length ? [el('ul', { className: 'mfa panel' }, ...fallos.map(([p, m]) => el('li', {}, p ? el('b', { textContent: base(p.ruta) }) : null, el('span', { textContent: m }))))] : []))
    const ver = n && bot('Ver en la carpeta', async () => { await sistema('ensenar', uno.ruta); f.cerrar() }, '', 'folder-open'), abre = n === 1 && bot('Abrir en Folio', async () => { await sistema('abrir', uno.ruta); f.cerrar() }), cierra = bot('Cerrar', f.cerrar, 'pri')
    pie.replaceChildren(...[!n && fallos.length ? bot('Volver', prepara) : null, ver, abre, cierra].filter(Boolean)); tecla(f.cerrar); cierra.focus({ focusVisible: false })
  }

  cuerpo.append(el('div', { className: 'mtr' }, el('p', { textContent: 'Mirando los archivos' })))
  const r = await sistema('preparar', { clave: o.clave, archivos: f.archivos }); lista = r.lista; no = r.no
  if (!lista.length) { cuerpo.replaceChildren(el('div', { className: 'mfn mal' }, el('span', { className: 'mok', html: ic('triangle-alert') }), el('b', { textContent: `Aquí no hay ${o.pide}.` }))); const b = bot('Cerrar', f.cerrar, 'pri'); pie.replaceChildren(b); tecla(f.cerrar); return b.focus({ focusVisible: false }) }
  for (const p of lista) if (p.tipo === 'pdf') try { Object.assign(p, await sistema('mirar', { ruta: p.ruta })) } catch {}
  prepara()
}
