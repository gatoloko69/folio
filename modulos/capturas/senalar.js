/* La captura recién hecha: flechas, recuadros, texto y tapar. Luego se copia o se guarda */
import { lienzoDe } from './mini.js'
import { paraLeer } from './leer.js'
import { COLORES, GROSORES, dibuja, caja as cajaDe, puntos, toca, letra, renglon } from './marcas.js'
const UTILES = [['flecha', 'move-up-right', 'Flecha', 'f'], ['recuadro', 'square', 'Recuadro', 'r'], ['tapar', 'eye-off', 'Tapar', 't'], ['texto', 'type', 'Texto', 'e']]
export async function abrir(f) {
  const { el, ic, esc, caja, sistema } = f, callan = () => document.querySelector('#toasts').replaceChildren(), toast = (...a) => { callan(); f.toast(...a) }, seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(f.error); document.title = 'Captura - Folio'
  const r = await sistema('recorte', f.archivos[0]), foto = lienzoDe(r), E = r.escala, W = foto.width, H = foto.height; r.datos = null
  const guarda = k => { try { return JSON.parse(localStorage.getItem('capturas-' + k)) } catch { return null } }, apunta = (k, v) => localStorage.setItem('capturas-' + k, JSON.stringify(v))
  let util = 'flecha', color = COLORES.some(c => c[0] === guarda('color')) ? guarda('color') : COLORES[0][0], grosor = GROSORES.some(g => g[0] === guarda('grosor')) ? guarda('grosor') : 5
  let marcas = [], sel = null, pasos = [], vueltas = [], gesto = null, caja_ = null, sacada = '[]', saliendo = false
  const vista = el('canvas', { width: W, height: H, 'aria-label': 'Captura' }), guia = el('canvas', { className: 'sgu', tabIndex: 0, 'aria-label': 'Zona para señalar' }), hoja = el('div', { className: 'sho' }, vista, guia), medio = el('div', { className: 'sme' }, hoja), x = vista.getContext('2d'), gx = guia.getContext('2d')
  const bi = (icono, titulo, pulsar, mas = {}) => el('button', { type: 'button', title: titulo, 'aria-label': titulo.replace(/ \(.*\)$/, ''), html: ic(icono), onclick: seguro(pulsar), ...mas, className: 'sbi ' + (mas.className || '') })
  const bot = (icono, texto, titulo, pulsar, clase = '') => el('button', { type: 'button', className: 'btn ' + clase, title: titulo, html: ic(icono) + `<span>${esc(texto)}</span>`, onclick: seguro(pulsar) })
  const utiles = el('div', { className: 'sut', role: 'toolbar', 'aria-label': 'Herramientas' }, ...UTILES.map(([k, i, t, l]) => el('button', { type: 'button', title: `${t} (${l.toUpperCase()})`, html: ic(i) + `<span>${t}</span>`, onclick: () => pon(k) }))), atras = bi('undo-2', 'Deshacer (Ctrl+Z)', () => deshaz()), alante = bi('redo-2', 'Rehacer (Ctrl+Y)', () => rehaz()), borra = bi('trash-2', 'Quitar lo elegido (Supr)', () => quita())
  const colores = el('div', { className: 'sco', role: 'group', 'aria-label': 'Color' }, ...COLORES.map(([c, t]) => el('button', { type: 'button', title: t, 'aria-label': t, style: { background: c }, onclick: () => estilo({ c }) }))), grosores = el('div', { className: 'sgr', role: 'group', 'aria-label': 'Grosor' }, ...GROSORES.map(([g, t]) => el('button', { type: 'button', title: t, 'aria-label': t, html: `<i style="width:${g + 4}px;height:${g + 4}px"></i>`, onclick: () => estilo({ g }) })))
  const nota = el('span', { className: 'sno', textContent: 'Lo tapado no va en la imagen que copias o guardas.' })
  caja.classList.add('senalar'); caja.append(el('header', { className: 'sca' }, utiles, el('span', { className: 'sra' }), atras, alante, borra), medio, el('footer', { className: 'spi' }, colores, grosores, nota, el('span', { className: 'saq' }), bot('scan-text', 'Copiar texto', 'Copiar lo que pone en la captura (Ctrl+Mayús+C)', () => leeTexto(), 'slt'), bot('copy', 'Copiar', 'Copiar (Ctrl+C). Con Intro, copia y cierra', () => copia()), bot('save', 'Guardar', 'Guardar (Ctrl+S)', () => aDisco(), 'pri')))

  /* ---------- pintar ---------- */
  let z = 1; const k = () => devicePixelRatio || 1
  function ajusta() { const w = medio.clientWidth - 40, h = medio.clientHeight - 28; if (w < 10 || h < 10) return; z = Math.min(w / W, h / H, 1 / k() * Math.max(1, k() / E)); hoja.style.width = W * z + 'px'; hoja.style.height = H * z + 'px'; guia.width = Math.round(W * z * k()); guia.height = Math.round(H * z * k()); pinta() }
  const pintaEn = c => { c.drawImage(foto, 0, 0); for (const m of marcas) if (m !== caja_?.m) dibuja(c, m) }
  function pinta() {
    pintaEn(x); gx.setTransform(1, 0, 0, 1, 0, 0); gx.clearRect(0, 0, guia.width, guia.height); const s = z * k(); gx.scale(s, s)
    if (sel && !caja_) { const u = 1 / s * k(), c = cajaDe(sel); gx.lineWidth = 1.3 * u; gx.strokeStyle = '#fff'; if (sel.t !== 'flecha') { const o = sel.t === 'recuadro' ? sel.g / 2 + 3 * u : 3 * u; gx.strokeRect(c.x - o, c.y - o, c.w + 2 * o, c.h + 2 * o); gx.setLineDash([4 * u, 4 * u]); gx.strokeStyle = '#16191a'; gx.strokeRect(c.x - o, c.y - o, c.w + 2 * o, c.h + 2 * o); gx.setLineDash([]) } for (const [a, b] of puntos(sel)) { gx.beginPath(); gx.arc(sel[a], sel[b], 5 * u, 0, 7); gx.fillStyle = '#fff'; gx.fill(); gx.strokeStyle = '#16191a'; gx.stroke() } }
    ;[...utiles.children].forEach((b, i) => { const on = UTILES[i][0] === util; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)) }); [...colores.children].forEach((b, i) => b.setAttribute('aria-pressed', String(COLORES[i][0] === color))); [...grosores.children].forEach((b, i) => b.setAttribute('aria-pressed', String(GROSORES[i][0] === grosor)))
    const tapa = (sel?.t || util) === 'tapar'; colores.hidden = grosores.hidden = tapa; nota.hidden = !tapa; atras.disabled = !pasos.length; alante.disabled = !vueltas.length; borra.disabled = !sel
  }
  new ResizeObserver(ajusta).observe(medio)

  /* ---------- cambios ---------- */
  const texto = () => JSON.stringify(marcas); let ultimo = texto()
  const hecho = () => { const t = texto(); if (t !== ultimo) { pasos.push(ultimo); vueltas = []; ultimo = t } pinta() }
  const vuelve = t => { ultimo = t; marcas = JSON.parse(t); sel = null; pinta() }
  const deshaz = () => { cierraTexto(); if (pasos.length) { vueltas.push(ultimo); vuelve(pasos.pop()) } }, rehaz = () => { cierraTexto(); if (vueltas.length) { pasos.push(ultimo); vuelve(vueltas.pop()) } }
  const quita = () => { if (!sel) return; marcas = marcas.filter(m => m !== sel); sel = null; hecho() }
  const pon = k => { cierraTexto(); util = k; sel = null; pinta(); guia.focus({ focusVisible: false }) }
  function estilo({ c, g }) { if (c) apunta('color', color = c); if (g) apunta('grosor', grosor = g); const m = caja_?.m || sel; if (m && m.t !== 'tapar') { if (c) m.c = c; if (g) m.g = g * E; if (caja_) { vistela(); caja_.i.focus() } else return hecho() } pinta() }

  /* ---------- ratón ---------- */
  const en = e => { const b = guia.getBoundingClientRect(); return [(e.clientX - b.left) / z, (e.clientY - b.top) / z] }, cerca = () => 7 / z, lim = (v, m) => Math.max(0, Math.min(m, v))
  const tirador = (a, b) => sel && puntos(sel).find(([p, q]) => Math.hypot(sel[p] - a, sel[q] - b) < cerca() * 1.5), debajo = (a, b) => marcas.findLast(m => toca(m, a, b, cerca()))
  guia.onpointerdown = e => {
    if (e.button) return; if (caja_) { e.preventDefault(); cierraTexto(); return } const [a, b] = en(e), t = tirador(a, b); guia.setPointerCapture(e.pointerId)
    if (t) gesto = { t }; else if (sel && toca(sel, a, b, cerca())) gesto = { mueve: true, a, b, de: { ...sel } }; else gesto = { nueva: true, a, b }
    gesto.a = a; gesto.b = b; gesto.x = e.clientX; gesto.y = e.clientY
  }
  guia.onpointermove = e => {
    const [a, b] = en(e); if (!gesto) { guia.style.cursor = tirador(a, b) ? 'pointer' : sel && toca(sel, a, b, cerca()) ? 'move' : util === 'texto' ? 'text' : 'crosshair'; return }
    if (!gesto.va && Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) < 4) return; gesto.va = true
    if (gesto.nueva) { if (util === 'texto') return; sel = { t: util, x0: gesto.a, y0: gesto.b, x1: a, y1: b, c: color, g: grosor * E, e: E }; marcas.push(sel); gesto = { ...gesto, nueva: false, t: ['x1', 'y1'] } }
    if (gesto.t) { sel[gesto.t[0]] = lim(a, W); sel[gesto.t[1]] = lim(b, H); if (e.shiftKey && sel.t === 'flecha') { const [p, q] = gesto.t, o = p === 'x1' ? [sel.x0, sel.y0] : [sel.x1, sel.y1], l = Math.hypot(a - o[0], b - o[1]), n = Math.round(Math.atan2(b - o[1], a - o[0]) / (Math.PI / 4)) * Math.PI / 4; sel[p] = o[0] + l * Math.cos(n); sel[q] = o[1] + l * Math.sin(n) } }
    else if (gesto.mueve) { const p = a - gesto.a, q = b - gesto.b, d = gesto.de; sel.x0 = d.x0 + p; sel.y0 = d.y0 + q; if (sel.t !== 'texto') { sel.x1 = d.x1 + p; sel.y1 = d.y1 + q } } pinta()
  }
  guia.onpointerup = () => {
    const g = gesto; gesto = null; if (!g) return; if (g.va) return hecho()
    const m = util === 'texto' ? marcas.findLast(q => q.t === 'texto' && toca(q, g.a, g.b, cerca())) : debajo(g.a, g.b); if (m?.t === 'texto' && (util === 'texto' || m === sel)) return escribe(m); if (m) { sel = m; return pinta() } sel = null; if (util === 'texto') escribe(null, g.a, g.b); else pinta() // un clic elige lo que haya debajo. Con Texto, solo otro texto: así se puede escribir junto a una flecha
  }
  guia.onpointercancel = () => { if (gesto?.va) vuelve(ultimo); gesto = null }

  /* ---------- texto ---------- */
  function vistela() { const { m, i } = caja_, c = cajaDe({ ...m, txt: i.value || 'Escribe' }); Object.assign(i.style, { left: m.x0 * z + 'px', top: m.y0 * z + 'px', font: `650 ${letra(m) * z}px/${renglon(m) * z}px "Segoe UI",Carlito,Arial,sans-serif`, color: m.c, width: c.w * z + letra(m) * z + 'px', height: c.h * z + 'px' }) }
  function escribe(m, a, b) {
    const nueva = !m; if (nueva) { m = { t: 'texto', x0: a, y0: 0, c: color, g: grosor * E, e: E, txt: '' }; m.y0 = Math.max(0, b - renglon(m) / 2) } sel = m
    const i = el('textarea', { className: 'ste', value: m.txt, placeholder: 'Escribe', rows: 1, spellcheck: false, 'aria-label': 'Texto' }); caja_ = { m, i, nueva }; hoja.append(i); i.oninput = vistela; vistela(); pinta(); i.focus(); i.select()
    i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); cierraTexto(); guia.focus({ focusVisible: false }) } else if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); seguro(aDisco)() } }
  }
  function cierraTexto() { if (!caja_) return; const { m, i, nueva } = caja_; caja_ = null; const t = i.value.replace(/\s+$/, ''); i.remove(); if (t) { m.txt = t; if (nueva) marcas.push(m); sel = m } else { marcas = marcas.filter(q => q !== m); sel = null } hecho() }

  /* ---------- sacar ---------- */
  async function png() { cierraTexto(); const c = document.createElement('canvas'); c.width = W; c.height = H; const t = texto(); pintaEn(c.getContext('2d')); const b = await new Promise(ok => c.toBlob(ok, 'image/png')); if (!b) throw new Error('no hay memoria suficiente.'); return { t, b: new Uint8Array(await b.arrayBuffer()) } }
  const copia = async callada => { const { t, b } = await png(); await sistema('copiar', b); sacada = t; if (!callada) toast('Copiada. Pégala donde quieras con Ctrl+V') }
  const aDisco = async () => { const { t, b } = await png(), g = await sistema('guardar', b); sacada = t; toast(`Guardada en «${g.carpeta}»`, { action: 'Ver en la carpeta', fn: seguro(() => sistema('ensenar', g.ruta)) }) }
  /** Se lee la captura con lo tapado ya puesto, y sin flechas ni recuadros, que estorban */
  let leyendo = false; async function leeTexto() {
    if (leyendo) return; leyendo = true; cierraTexto(); caja.classList.add('leyendo'); toast('Leyendo el texto…', { ms: 60000 })
    try {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); q.drawImage(foto, 0, 0); for (const m of marcas) if (m.t === 'tapar') dibuja(q, m)
      const { texto: t } = await sistema('leer', await paraLeer(c, E)); if (!t) return toast('No he encontrado texto en esta captura.', { bad: true })
      await sistema('copiarTexto', t); callan(); const i = el('textarea', { className: 'stx', value: t, spellcheck: false, 'aria-label': 'Texto de la captura' })
      preguntando = true; f.modal({ title: 'Texto copiado', width: 560, onclose: () => { preguntando = false; guia.focus({ focusVisible: false }) }, body: el('div', {}, el('p', { textContent: 'Pégalo donde quieras con Ctrl+V. Repasa los números y los nombres: puede fallar alguna letra.' }), i), buttons: [{ label: 'Cerrar' }, { label: 'Copiar corregido', cls: 'pri', fn: seguro(async cierra => { await sistema('copiarTexto', i.value); cierra(); toast('Texto copiado') }) }] })
    } finally { leyendo = false; caja.classList.remove('leyendo') }
  }
  const sal = () => { saliendo = true; f.cerrar() }
  let preguntando = false; async function pregunta() { if (preguntando) return; preguntando = true; callan(); try { const v = await f.ask('¿Cerrar la captura?', 'Lo que has señalado no está copiado ni guardado.', [{ label: 'Cerrar sin más', value: 'no' }, { label: 'Seguir aquí' }, { label: 'Copiar y cerrar', cls: 'pri', value: 'si' }]); if (v === 'si') await copia(true); if (v) sal() } finally { preguntando = false } }
  addEventListener('beforeunload', e => { cierraTexto(); if (saliendo || !marcas.length || texto() === sacada) return; e.preventDefault(); e.returnValue = false; setTimeout(seguro(pregunta)) })
  document.onkeydown = e => {
    if (preguntando) return; const c = e.ctrlKey, l = e.key.toLowerCase(), va = fn => { e.preventDefault(); seguro(fn)() }
    if (c && l === 'z') return va(e.shiftKey ? rehaz : deshaz); if (c && l === 'y') return va(rehaz); if (c && l === 'c') return va(() => e.shiftKey ? leeTexto() : copia()); if (c && l === 's') return va(aDisco); if (c || e.altKey) return
    if (l === 'delete' || l === 'backspace') return va(quita); if (l === 'escape') return va(() => { if (sel) { sel = null; pinta() } else f.cerrar() }); if (l === 'enter' && !e.target.closest?.('button')) return va(async () => { await copia(true); sal() })
    const u = UTILES.find(q => q[3] === l); if (u) va(() => pon(u[0]))
  }
  ajusta(); guia.focus({ focusVisible: false }); if (f.orden === 'texto') seguro(leeTexto)()
}
