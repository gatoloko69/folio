/* Mi día en el móvil. Las fechas, los avisos y las frases son las mismas piezas que usa Folio */
import * as L from './logica.js'
import * as C from './charla.js'
import { junta, esLlave } from './junta.js'
import { ICONOS } from './iconos.js'
import * as M from './caja.js'
import * as T from './temas.js'
const { TIPOS, DIAS, MESES, suma, lunes, semanal, hecha, delDia, corta } = L, $ = i => document.getElementById(i), caja = $('caja'), ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[n] || ICONOS.repeat}</svg>`, may = t => t[0].toUpperCase() + t.slice(1)
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) if (v === null || v === undefined) continue; else if (a === 'html') e.innerHTML = v; else if (a in e && a !== 'list') e[a] = v; else e.setAttribute(a, v); e.append(...k.flat().filter(x => x !== null && x !== undefined && x !== false)); return e }
const dentro = matchMedia('(display-mode: standalone)').matches, DICHO = { null: 'Sin aviso', 0: 'A la hora', 10: '10 minutos antes', 30: 'Media hora antes', 60: 'Una hora antes', 120: 'Dos horas antes', 1440: 'Un día antes' }, HAB = ['repeat', 'dumbbell', 'footprints', 'book-open', 'languages', 'glass-water', 'piggy-bank', 'bed', 'heart', 'music', 'brush']
let S = null, D = null, vista = 'hoy', hoy = L.diaDe(), sel = hoy, mes = hoy.slice(0, 8) + '01', lista = null, charla = [], red = '', instala = null, sw = null, avisa = false
const error = e => { console.error(e); if (e.tipo === 'fuera') return fuera(); dice(e.tipo ? e.message : 'Algo ha fallado. Prueba otra vez.') }, bien = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(error)

/* ---------- cambiar los datos y ponerse al día ---------- */
let turnoDicho; function dice(t, boton, fn) { clearTimeout(turnoDicho); const d = $('dicho'); d.replaceChildren(el('span', { textContent: t }), boton ? el('button', { textContent: boton, onclick: bien(async () => { d.hidden = true; await fn() }) }) : ''); d.hidden = false; turnoDicho = setTimeout(() => { d.hidden = true }, boton ? 7000 : 4500) }
async function recarga() { const x = await M.lee(); if (!x) { if (S) location.reload(); return } S = x.S; D = S.D; viste(); if (!document.querySelector('dialog[open]')) pinta() }
/** Cambia una copia, la guarda y la manda. Devuelve cómo deshacerlo, sin tocar lo que haya llegado después */
async function cambia(fn, dicho) {
  const antes = S; await M.cambia(s => fn(s.D, s)); const x = await M.lee(), luego = x.S; S = luego; D = S.D; pinta(); subir()
  const deshace = async () => { await M.cambia(s => Object.assign(s, junta(luego, antes, s))); await recarga(); subir() }; if (dicho) dice(dicho, 'Deshacer', deshace); return deshace
}
let espera, yendo = null; const subir = (ms = 300) => { clearTimeout(espera); espera = setTimeout(vuelta, ms) }
function vuelta() {
  return yendo ||= M.sincroniza().then(() => { red = '' }, e => { if (e.tipo === 'fuera') return fuera(); red = e.tipo === 'red' ? 'Sin conexión. Se pasa a Folio después.' : e.message || 'No se ha podido poner al día.'; sw?.sync?.register('subir').catch(() => {}); if (!document.hidden) subir(e.tipo === 'red' ? 4000 : 20000) }).then(async () => { yendo = null; if (S) await recarga() })
}
async function fuera() { S = D = null; await M.pon(null); await (await sw?.pushManager.getSubscription())?.unsubscribe().catch(() => {}); bienvenida('Folio ha desconectado este móvil. Aquí ya no queda nada guardado.') }

/* ---------- colores: los del tema de Folio, o los suyos si se han separado ---------- */
const plano = t => ({ ...t, bg: { ...t.bg, type: t.bg.type === 'solid' ? 'solid' : 'grad' } }) // la foto de fondo se queda en el ordenador
function deReceta(x) { const t = plano(T.clean(x)), v = T.vars(t), p = T.palette(t), base = v['--base']; return { act: v['--act'], on: v['--on'], ink: v['--ink'], soft: v['--soft'], base, sol: v['--solid'], w: t.bg.type === 'solid' ? Array(4).fill(base) : p.wall.map(w => w.c), osc: T.isDark(t) } }
function viste(s = S) { const v = s?.vista, t = v ? deReceta(v.m || v.f) : s?.tema; if (t) colores(t) }
function colores(t) {
  const r = document.documentElement; for (const k of ['act', 'on', 'ink', 'soft', 'base', 'sol']) r.style.setProperty('--' + k, t[k]); t.w.forEach((c, i) => r.style.setProperty('--w' + (i + 1), c)); r.classList.toggle('osc', t.osc); document.querySelector('meta[name=theme-color]').content = t.base
}
T.sysDark?.addEventListener('change', () => viste()); setInterval(() => { if (!document.hidden) viste() }, 30000) // el modo noche con horario

/* ---------- piezas ---------- */
const boton = (t, fn, cls = 'btn') => el('button', { type: 'button', className: cls, textContent: t, onclick: bien(fn) }), redondo = (i, t, fn) => el('button', { type: 'button', className: 'red', 'aria-label': t, html: ic(i), onclick: bien(fn) })
const casilla = (si, t, fn) => el('button', { type: 'button', className: 'cas', role: 'checkbox', 'aria-checked': String(si), 'aria-label': t, html: `<i>${si ? ic('check') : ''}</i>`, onclick: bien(fn) }), de = (d, c) => d.cosas.find(o => o.id === c.id)
const marca = (c, d) => cambia(x => { const o = de(x, c); if (!o) return; if (!o.d) o.ok = !o.ok; else o.hecho = o.hecho.includes(d) ? o.hecho.filter(y => y !== d) : [...o.hecho, d] })
const marcaHabito = (h, d) => cambia(x => { const o = x.habitos.find(y => y.id === h.id); if (!o) return; if (o.dias[d]) delete o.dias[d]; else o.dias[d] = 1 })
const fila = (c, d, extra) => { const si = hecha(c, d); return el('div', { className: `k g-${c.g}${si ? ' ok' : ''}` }, casilla(si, 'Hecho: ' + c.t, () => marca(c, d)), el('button', { type: 'button', className: 'kt', onclick: () => ficha(c, d) }, el('b', { textContent: c.t }), c.d ? el('small', {}, el('i', { className: 'pt' }), [c.h ? corta(c.h) + (c.f ? ' a ' + corta(c.f) : '') : '', TIPOS[c.g]].filter(Boolean).join(' · ')) : null), extra) }
const filaHabito = h => el('div', { className: 'k' + (h.dias[hoy] ? ' ok' : '') }, casilla(!!h.dias[hoy], 'Hecho hoy: ' + h.n, () => marcaHabito(h, hoy)), el('div', { className: 'kt' }, el('b', { textContent: h.n }), el('small', { textContent: `Hábito, llevas ${L.enSemana(h, lunes(hoy))} de ${h.meta} ${h.meta === 1 ? 'día' : 'días'}` })))
const pan = (t, der, ...k) => el('section', { className: 'pan' }, el('h2', {}, t, der), ...k), cabeza = (h, sub) => el('div', { className: 'cab' }, el('div', {}, h, el('p', { className: 'sub', textContent: sub })), redondo('settings-2', 'Ajustes', ajustes)), h1 = (a, b) => el('h1', {}, a, b ? ' ' : '', b ? el('em', { textContent: b }) : null)
const pasaHoy = c => cambia(x => { const o = de(x, c); Object.assign(o, { d: hoy, hecho: [] }); if (!c.d) Object.assign(o, { h: '', a: null }) }, 'Pasado a hoy'), sinRed = () => red ? el('p', { className: 'av', html: ic('wifi-off') }, red) : null
const cuenta = d => { const l = delDia(D, d); return l.length ? el('span', { textContent: `${l.filter(c => hecha(c, d)).length} de ${l.length}` }) : null }, porHacer = (l, d) => [...l.filter(c => !hecha(c, d)), ...l.filter(c => hecha(c, d))]

/* ---------- vistas ---------- */
function pasos() {
  if (dentro && avisa) return null; const o = []; if (!dentro) o.push(el('div', { className: 'lin' }, el('div', {}, 'Ponla en tu pantalla de inicio', el('small', { textContent: instala ? 'Se abre como una aplicación más.' : 'En el menú de Chrome, «Añadir a pantalla de inicio».' })), instala ? boton('Añadir', async () => { await instala.prompt(); if ((await instala.userChoice).outcome === 'accepted') dice('Puesta. Ábrela desde su icono.'); instala = null; pinta() }) : null))
  if (!avisa) o.push(el('div', { className: 'lin' }, el('div', {}, 'Recibe los avisos', el('small', { textContent: 'De tus citas y el resumen de la mañana.' })), boton('Permitir', permite, 'btn pri'))); return pan('Para terminar', null, ...o)
}
function verHoy() {
  const [a, b] = L.frase(D, hoy, L.horaDe()), l = porHacer(delDia(D, hoy), hoy), at = L.atrasadas(D, hoy), fe = D.ajustes.festivos && L.festivo(hoy), pr = L.proximas(D, suma(hoy, 1), 21, 4), cu = D.cuentas.filter(c => c.d >= hoy).sort((x, y) => x.d < y.d ? -1 : 1)[0], n = cu && L.entre(hoy, cu.d)
  return [cabeza(h1(a, b), may(L.largo(hoy)) + (fe ? `. Festivo: ${fe}` : '')), sinRed(), pasos(),
    D.habitos.length ? pan('Hábitos', el('span', { textContent: 'toca para marcar' }), el('div', { className: 'hb' }, ...D.habitos.map(h => el('button', { type: 'button', className: h.dias[hoy] ? 'si' : '', 'aria-pressed': String(!!h.dias[hoy]), onclick: bien(() => marcaHabito(h, hoy)) }, el('i', { html: ic(h.i) }), h.n, el('small', { textContent: `${L.enSemana(h, lunes(hoy))} de ${h.meta}` }))))) : null,
    pan('Hoy', cuenta(hoy), ...(l.length ? l.map(c => fila(c, hoy)) : [el('p', { className: 'nada', textContent: 'Nada apuntado. Escribe abajo, por ejemplo «dentista el martes a las 10».' })])),
    at.length ? pan('Se quedó sin hacer', null, ...at.slice(0, 8).map(c => fila(c, c.d, boton('A hoy', () => pasaHoy(c), 'peq')))) : null,
    pr.length || cu ? pan('Se acerca', null, ...(cu ? [el('div', { className: 'k' }, el('div', { className: 'kt' }, el('b', { textContent: n ? `${n} ${n === 1 ? 'día' : 'días'} para ${cu.n}` : `¡Hoy! ${cu.n}` })))] : []), ...pr.map(({ c, d }) => el('div', { className: `k g-${c.g}` }, el('button', { type: 'button', className: 'kt', onclick: () => ficha(c, d) }, el('b', { textContent: c.t }), el('small', {}, el('i', { className: 'pt' }), may(L.cerca(d, hoy)) + (c.h ? ', a las ' + corta(c.h) : '')))))) : null]
}
function verMes() {
  const a = lunes(mes), n = Math.ceil((L.entre(a, mes) + L.diasMes(+mes.slice(0, 4), +mes.slice(5, 7))) / 7) * 7, l = porHacer(delDia(D, sel), sel), fe = D.ajustes.festivos && L.festivo(sel), mueve = k => { mes = L.sumaMes(mes, k); pinta() }
  return [el('div', { className: 'cab' }, el('div', {}, h1(`${may(MESES[+mes.slice(5, 7) - 1])} de ${mes.slice(0, 4)}`)), redondo('chevron-left', 'Mes anterior', () => mueve(-1)), redondo('chevron-right', 'Mes siguiente', () => mueve(1))), sinRed(),
    el('section', { className: 'pan' }, el('div', { className: 'mes' }, ...'LMXJVSD'.split('').map(x => el('span', { textContent: x, 'aria-hidden': 'true' })), ...Array.from({ length: n }, (_, i) => { const d = suma(a, i), c = delDia(D, d); return el('button', { type: 'button', className: [d.slice(0, 7) !== mes.slice(0, 7) && 'fue', (i % 7 > 5 || D.ajustes.festivos && L.festivo(d)) && 'fin', d === hoy && 'hoy', d === sel && 'sel'].filter(Boolean).join(' '), 'aria-label': `${L.largo(d, hoy)}${c.length ? `, ${c.length} ${c.length === 1 ? 'cosa' : 'cosas'}` : ''}`, 'aria-pressed': String(d === sel), onclick: () => { sel = d; mes = d.slice(0, 8) + '01'; pinta() } }, String(+d.slice(8)), el('u', {}, ...[...new Set(c.map(x => x.g))].slice(0, 4).map(g => el('i', { className: 'g-' + g })))) }))),
    pan(sel === hoy ? 'Hoy' : may(L.largo(sel, hoy)), cuenta(sel), fe ? el('p', { className: 'sub', textContent: `Festivo: ${fe}` }) : null, ...(l.length ? l.map(c => fila(c, sel)) : [el('p', { className: 'nada', textContent: 'Nada apuntado este día.' })]), el('div', { className: 'bt' }, boton('Apuntar aquí', () => ficha({ d: sel, a: null }))))]
}
const laLista = () => D.listas.find(l => l.id === lista) || D.listas.find(l => /compra/i.test(l.n)) || D.listas[0]
function verCompra() {
  const l = laLista(); if (!l) return [cabeza(h1('Listas'), 'No tienes ninguna.'), boton('Crear la lista de la compra', () => cambia(x => x.listas.push({ id: L.nuevoId(), n: 'Lista de la compra' })), 'btn pri')]
  const x = D.cosas.filter(c => !c.d && c.l === l.id), q = x.filter(c => !c.ok), h = x.filter(c => c.ok), compra = /compra/i.test(l.n)
  return [cabeza(h1(l.n), q.length ? `Te ${q.length === 1 ? 'queda una cosa' : `quedan ${q.length} cosas`}` : x.length ? 'Ya está todo' : 'Está vacía'), sinRed(), D.listas.length > 1 ? el('div', { className: 'chs' }, ...D.listas.map(o => el('button', { type: 'button', className: 'ch', textContent: o.n, 'aria-pressed': String(o === l), onclick: () => { lista = o.id; pinta() } }))) : null,
    q.length ? el('section', { className: 'pan' }, ...q.map(c => fila(c, null, compra ? null : boton('A hoy', () => pasaHoy(c), 'peq')))) : el('section', { className: 'pan' }, el('p', { className: 'nada', textContent: compra ? 'Escribe abajo lo que haga falta. Puedes poner varias cosas: «leche, huevos y pan».' : 'Escribe abajo lo que quieras guardar.' })),
    h.length ? pan(compra ? 'Ya en el carro' : 'Hecho', boton('Vaciar', () => cambia(y => { y.cosas = y.cosas.filter(c => c.d || c.l !== l.id || !c.ok) }, 'Quitado'), ''), ...h.map(c => fila(c, null))) : null]
}
function verHabitos() {
  const lun = lunes(hoy)
  return [cabeza(h1('Hábitos'), 'Esta semana'), sinRed(), ...D.habitos.map(h => { const r = L.racha(h, hoy); return el('section', { className: 'pan' }, el('button', { type: 'button', className: 'ht', onclick: () => fichaHabito(h) }, el('span', { html: ic(h.i) }), el('div', {}, el('b', { textContent: h.n }), el('small', { textContent: (h.meta === 7 ? 'Todos los días' : `${h.meta} ${h.meta === 1 ? 'día' : 'días'} a la semana`) + (r > 1 ? `. ${r} semanas seguidas` : '') })), el('em', { textContent: `${L.enSemana(h, lun)}/${h.meta}` })), el('div', { className: 'sie' }, ...DIAS.map((n, i) => { const d = suma(lun, i); return el('button', { type: 'button', className: `${h.dias[d] ? 'si' : ''}${d === hoy ? ' hoy' : ''}`, disabled: d > hoy, 'aria-pressed': String(!!h.dias[d]), 'aria-label': `${h.n}, ${n}`, onclick: bien(() => marcaHabito(h, d)) }, el('i', { html: h.dias[d] ? ic('check') : '' }), 'LMXJVSD'[i]) }))) }),
    D.habitos.length ? null : el('section', { className: 'pan' }, el('p', { className: 'nada', textContent: 'Algo que quieras hacer varios días a la semana, como leer un rato.' })), boton('Hábito nuevo', () => fichaHabito())]
}

/* ---------- escribir o hablar ---------- */
const di = (...k) => { charla.push(k); vista = 'charla'; pinta(true) }, yo = t => () => el('div', { className: 'yo', textContent: t }), el_ = (t, sub, ...k) => el('div', { className: 'pan el' }, el('b', { textContent: t }), sub ? el('p', { textContent: sub }) : null, ...k), bts = (...k) => el('div', { className: 'bt' }, ...k)
const deshacer = (fn, t = 'Deshecho') => boton('Deshacer', async e => { await fn(); charla.at(-1).splice(1, 9, () => el_(t)); pinta(true) }), buscar = c => D.cosas.find(x => x.id === c.id)
const recuerda = (d, h) => cambia((_, s) => { s.luego = [...s.luego.filter(x => x.clave !== 'falta|luego'), { clave: 'falta|luego', id: '', d, h, cuando: L.momento(d, h) }] })
async function recordar(t, d, h) { const fn = await recuerda(d, h); di(yo(t), () => el_(`Te lo recuerdo ${L.cerca(d, hoy)} a las ${corta(h)}.`, avisa ? '' : 'Para que te llegue, permite los avisos en Ajustes.', bts(deshacer(fn, 'Vale, no te lo recuerdo.')))) }
function verFalta() {
  const f = C.falta(D, hoy), en1 = new Date(Date.now() + 36e5), h = ['19:00', '21:00'].find(x => x > L.horaDe(en1)); return el_(f.dicho + (f.cosas.length + f.habitos.length ? ':' : '.'), '', ...f.cosas.map(c => fila(c, hoy)), ...f.habitos.map(filaHabito), f.cosas.length + f.habitos.length ? bts(h ? boton(`Recuérdamelo a las ${corta(h)}`, () => recordar(`Recuérdamelo a las ${corta(h)}`, hoy, h), 'btn pri') : null, boton('En 1 hora', () => recordar('Recuérdamelo en 1 hora', L.diaDe(en1), L.horaDe(en1)))) : null)
}
const detalle = r => [may(L.largo(r.d, hoy)) + (r.z ? ' al ' + L.largo(r.z, hoy) : '') + (r.h ? `, ${r.f ? 'de' : 'a las'} ${corta(r.h)}${r.f ? ' a ' + corta(r.f) : ''}` : ''), L.repite(r), L.dichoAviso(r.a, r.h)].filter(Boolean).join('. ') + '.'
const mete = (l, cosas) => x => { for (const t of cosas) { const ya = x.cosas.find(c => !c.d && c.l === l && c.t.toLowerCase() === t.toLowerCase()); if (ya) ya.ok = false; else x.cosas.push({ id: L.nuevoId(), t, g: 'personal', d: null, l }) } }
async function apunta(r, t) { const c = { ...L.alcanza(r), id: L.nuevoId(), hecho: [] }, fn = await cambia(x => x.cosas.push(c)); di(yo(t), () => { const o = buscar(c); return o ? el_(`Apuntado: ${o.t}`, detalle(o), bts(deshacer(fn), boton('Cambiar', () => ficha(o, o.d)))) : el_('Borrado') }) }
async function responde(t) {
  const enLista = vista === 'compra' && laLista(), r = C.entiende(t, D, hoy, L.horaDe()); if (r.tipo === 'nada') return
  if (enLista && ['apunta', 'hecho', 'noencuentro'].includes(r.tipo) && !/^(?:ya )?(?:he |hecho |marca |tacha )/i.test(t)) { const l = C.entiende(`compra: ${t}`, { ...D, listas: [{ id: enLista.id, n: 'compra' }] }, hoy, L.horaDe()); await cambia(mete(enLista.id, l.cosas || [may(t)])); return }
  if (r.tipo === 'falta') return di(yo(t), verFalta); if (r.tipo === 'recuerda') return recordar(t, r.d, r.h)
  if (r.tipo === 'dia') return di(yo(t), () => { const l = delDia(D, r.d); return el_(l.length ? `${may(L.cerca(r.d, hoy))} tienes ${l.length === 1 ? 'una cosa' : l.length + ' cosas'}:` : `${may(L.cerca(r.d, hoy))} no tienes nada apuntado.`, '', ...l.map(c => fila(c, r.d))) })
  if (r.tipo === 'verlista') { lista = r.l; vista = 'compra'; return pinta() }
  if (r.tipo === 'lista') { const fn = await cambia(mete(r.l, r.cosas)), n = D.listas.find(l => l.id === r.l)?.n || 'la lista'; return di(yo(t), () => el_(`Apuntado en «${n}».`, r.cosas.join(', '), bts(deshacer(fn), boton('Ver la lista', () => { lista = r.l; vista = 'compra'; pinta() })))) }
  if (r.tipo === 'hecho') { const fn = await cambia(x => { if (r.q === 'habito') x.habitos.find(h => h.id === r.id).dias[hoy] = 1; else { const c = x.cosas.find(y => y.id === r.id); if (r.q === 'cosa') c.hecho = [...c.hecho, hoy]; else c.ok = true } }); return di(yo(t), () => el_(`Hecho: ${r.n}.`, '', bts(deshacer(fn)))) }
  if (r.tipo === 'noencuentro') return di(yo(t), () => el_(`No encuentro «${r.que}» entre lo que tienes pendiente.`, '', bts(boton('Apuntarlo', () => apunta({ ...L.entender(t, hoy, D.ajustes.aviso), ...(L.entender(t, hoy).d ? {} : { d: hoy }) }, t)))))
  if (vista === 'mes' && sel > hoy && !L.entender(t, hoy).d) r.cosa.d = sel; await apunta(r.cosa, t)
}
const Voz = window.SpeechRecognition || window.webkitSpeechRecognition; let oye = null
async function habla() {
  if (oye) return oye.stop(); let aqui = false; try { aqui = await Voz.available?.({ langs: ['es-ES'], processLocally: true }) === 'available' } catch {}
  if (!aqui && !localStorage.voz) { if (!await pregunta('Hablar en vez de escribir', 'Tu voz la entiende el servicio de voz de Google, igual que cuando dictas en el teclado. A Folio solo llega el texto.', 'Vale, hablar')) return; localStorage.voz = 1 }
  oye = new Voz(); oye.lang = 'es-ES'; oye.interimResults = true; if (aqui) oye.processLocally = true; let t = ''; oye.onresult = e => { t = [...e.results].map(r => r[0].transcript).join(' '); $('txt').value = t }; oye.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') dice(e.error === 'not-allowed' ? 'El micrófono está bloqueado. Actívalo en los ajustes del móvil.' : 'No se ha entendido. Prueba otra vez o escríbelo.') }
  oye.onend = bien(async () => { oye = null; pieBoton(); if (t.trim()) { $('txt').value = ''; pieBoton(); await responde(t) } }); oye.start(); pieBoton()
}
const pieBoton = () => { const b = $('ir'), v = $('txt').value.trim(), m = !v && Voz || oye; b.innerHTML = ic(m ? 'mic' : 'arrow-up'); b.type = m ? 'button' : 'submit'; b.className = oye ? 'oye' : ''; b.setAttribute('aria-label', oye ? 'Parar' : m ? 'Hablar' : 'Enviar'); b.onclick = m ? bien(habla) : null }

/* ---------- fichas ---------- */
const campo = (t, ...k) => el('label', { className: 'cam' }, el('span', { textContent: t }), ...k), elige = (ops, v) => { const s = el('select', {}, ...ops.map(([k, t]) => el('option', { value: String(k), textContent: t }))); s.value = String(v); return s }
function hoja(titulo, ...k) { const d = el('dialog', { 'aria-label': titulo }, el('div', {}, el('h2', { textContent: titulo }), ...k)); d.onclick = e => { if (e.target === d) d.close() }; d.onclose = () => { d.remove(); if (S) pinta() }; document.body.append(d); d.showModal(); return d }
const pregunta = (t, p, si, no = 'Cancelar', otro) => new Promise(ok => { let r = null; const c = v => () => { r = v; d.close() }, d = hoja(t, el('p', { textContent: p }), bts(boton(no, c(null)), otro ? boton(otro, c('otro')) : null, boton(si, c('si'), 'btn pri'))); d.addEventListener('close', () => ok(r)) })
const botones = (ops, v, cls, fn) => { const f = el('div', { className: 'chs env' }, ...ops.map(([k, t, h]) => el('button', { type: 'button', className: 'ch ' + (cls ? cls(k) : ''), 'aria-pressed': String(k === v), 'aria-label': h ? k : null, html: h ? ic(h) : null, onclick: e => { fn(k); for (const b of f.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)) } }, t || ''))); return f }
function ficha(c, d) {
  const nueva = !buscar(c), t = el('input', { type: 'text', value: c.t || '', maxLength: 200 }), dia = el('input', { type: 'date', value: c.d || '' }), h = el('input', { type: 'time', value: c.h || '' }), av = elige((L.AVISOS.includes(c.a ?? null) ? L.AVISOS : [...L.AVISOS, c.a]).map(a => [a, DICHO[a] || L.dichoAviso(a, '10:00').replace('Aviso ', '')]), c.a ?? null), rep = elige([['', 'No'], ['dia', 'Cada día'], ['semana', 'Cada semana'], ['mes', 'Cada mes'], ['ano', 'Cada año']], c.r?.c || ''), nota = el('textarea', { rows: 2, value: c.n || '', maxLength: 2000 }), m = el('p', { className: 'err', role: 'alert' }), dias = new Set(c.r?.dias || []); let g = c.g || 'personal', tocado = !nueva
  const chips = el('div', { className: 'chs env' }, ...DIAS.map((n, i) => el('button', { type: 'button', className: 'ch', textContent: 'LMXJVSD'[i], 'aria-label': n, 'aria-pressed': String(dias.has(i)), onclick: e => { dias.has(i) ? dias.delete(i) : dias.add(i); e.currentTarget.setAttribute('aria-pressed', String(dias.has(i))) } }))), cChips = campo('Qué días', chips), dentroDe = el('div', { className: 'fil' }, campo('Se repite', rep), campo('Aviso', av))
  const ve = () => { cChips.hidden = rep.value !== 'semana' || !dia.value; dentroDe.hidden = !dia.value; for (const o of av.options) if (o.value === '0') o.textContent = h.value ? 'A la hora' : 'Ese día, a las 9:00'; else if (o.value === '1440') o.textContent = h.value ? 'Un día antes' : 'El día antes, a las 9:00'; else if (o.value !== 'null') o.hidden = !h.value; if (!h.value && !['null', '0', '1440'].includes(av.value)) av.value = 'null'; if (rep.value === 'semana' && !dias.size && dia.value) { const i = semanal(dia.value); dias.add(i); chips.children[i].setAttribute('aria-pressed', 'true') } }
  av.onchange = () => { tocado = true }; h.oninput = () => { if (!tocado && h.value) av.value = String(D.ajustes.aviso); ve() }; rep.onchange = dia.onchange = ve; ve()
  const guarda = async () => {
    if (!t.value.trim()) { m.textContent = 'Escribe qué es.'; return } if (!dia.value && h.value) { m.textContent = 'Para poner hora hace falta un día.'; return } if (dia.value && !L.esDia(dia.value)) { m.textContent = 'Ese día no vale.'; return } if (dia.value && rep.value === 'semana' && !dias.size) { m.textContent = 'Elige al menos un día de la semana.'; return }
    let d0 = dia.value || null; const r = d0 && rep.value ? { c: rep.value, ...(rep.value === 'semana' ? { dias: [...dias].sort() } : {}), ...(c.r?.hasta && c.r.hasta >= d0 ? { hasta: c.r.hasta } : {}) } : null; if (r?.dias) for (let i = 0; i < 7 && !r.dias.includes(semanal(d0)); i++) d0 = suma(d0, 1)
    const n = { t: t.value.trim(), g, n: nota.value.trim(), d: d0, h: h.value, f: h.value && c.f > h.value ? c.f : '', z: !r && c.z && c.d === d0 ? c.z : null, r, a: av.value === 'null' ? null : +av.value }, b = L.alcanza(n, nueva ? null : c), cerca = b.a !== n.a; Object.assign(n, b); hojaF.close(); await cambia(x => { const o = de(x, c); if (!o) return x.cosas.push({ id: c.id || L.nuevoId(), hecho: [], ...(d0 ? {} : { l: laLista()?.id }), ...n }); if (!n.r && o.d !== n.d) o.hecho = []; if (!n.d && !o.l) o.l = laLista()?.id; Object.assign(o, n) }); if (cerca) dice(`Queda poco. ${L.dichoAviso(n.a, n.h)}.`)
  }
  const borra = async () => { hojaF.close(); let q = 'si'; if (c.r) { q = await pregunta('Esto se repite', `«${c.t}» sale más días. ¿Qué quieres borrar?`, 'Solo este día', 'Cancelar', 'Este y los siguientes'); if (!q) return } await cambia(x => { const o = de(x, c); if (!o) return; if (c.r && q === 'si') o.salta = [...o.salta || [], d]; else if (c.r && d > o.d) o.r.hasta = suma(d, -1); else x.cosas = x.cosas.filter(y => y !== o) }, 'Borrado') }
  const hojaF = hoja(nueva ? 'Apuntar' : c.r ? 'Cambiar todos los días' : 'Cambiar', campo('Qué', t), el('div', { className: 'fil' }, campo('Día', dia), campo('Hora', h)), dentroDe, cChips, campo('Tipo', botones(Object.entries(TIPOS), g, k => 'g-' + k, k => { g = k })), campo('Nota', nota), m, bts(nueva ? boton('Cancelar', () => hojaF.close()) : boton('Borrar', borra, 'btn mal'), boton(nueva ? 'Apuntar' : 'Guardar', guarda, 'btn pri')))
}
function fichaHabito(h) {
  const n = el('input', { type: 'text', value: h?.n || '', maxLength: 60, placeholder: 'Leer un rato' }), m = elige([1, 2, 3, 4, 5, 6, 7].map(x => [x, x === 7 ? 'Todos los días' : `${x} ${x === 1 ? 'día' : 'días'}`]), h?.meta || 3), e = el('p', { className: 'err', role: 'alert' }); let i = h?.i || 'repeat'
  const f = hoja(h ? 'Cambiar el hábito' : 'Un hábito nuevo', campo('Qué', n), campo('Cuántos días a la semana', m), campo('Dibujo', botones(HAB.map(k => [k, '', k]), i, null, k => { i = k })), e, bts(h ? boton('Borrar', async () => { f.close(); await cambia(x => { x.habitos = x.habitos.filter(y => y.id !== h.id) }, 'Hábito borrado') }, 'btn mal') : boton('Cancelar', () => f.close()), boton(h ? 'Guardar' : 'Añadir', async () => { if (!n.value.trim()) { e.textContent = 'Escribe qué es.'; return } f.close(); await cambia(x => { const o = x.habitos.find(y => y.id === h?.id), v = { n: n.value.trim(), meta: +m.value, i }; if (o) Object.assign(o, v); else x.habitos.push({ id: L.nuevoId(), dias: {}, ...v }) }) }, 'btn pri')))
}

/* ---------- avisos y ajustes ---------- */
const deTexto = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
async function permite() {
  if (!('PushManager' in window && 'Notification' in window)) return dice('Este navegador no admite avisos. Ábrelo con Chrome.'); if (await Notification.requestPermission() !== 'granted') return dice('Los avisos están bloqueados. Actívalos en los ajustes del móvil, en Aplicaciones, Mi día.'); await apuntaMovil(); dice('Listo. Te llegarán los avisos.'); pinta()
}
async function apuntaMovil() {
  const r = await M.pide('/api/clave').catch(() => { throw Object.assign(new Error('No hay conexión. Prueba otra vez.'), { tipo: 'red' }) }), clave = deTexto((await r.json()).clave), w = await navigator.serviceWorker.ready; let s = await w.pushManager.getSubscription(); if (s && new Uint8Array(s.options.applicationServerKey).join() !== clave.join()) { await s.unsubscribe(); s = null }
  try { s ||= await w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave }) } catch { throw Object.assign(new Error('El móvil no ha dejado activar los avisos. Prueba otra vez.'), { tipo: 'aviso' }) } await M.manda('/movil', { aviso: s.endpoint }); avisa = true
}
function ajustes() {
  const A = D.ajustes, linea = (t, sub, k, h) => { const c = el('input', { type: 'checkbox', checked: !!A[k], 'aria-label': t }), i = el('input', { type: 'time', value: A[k] || h, hidden: !A[k], 'aria-label': 'Hora: ' + t }), pon = bien(async () => { i.hidden = !c.checked; if (c.checked && !L.esHora(i.value)) return; await cambia(x => { x.ajustes[k] = c.checked ? i.value : '' }) }); c.onchange = i.onchange = pon; return el('div', { className: 'lin' }, el('div', {}, t, el('small', { textContent: sub })), i, c) }
  const f = hoja('Ajustes', el('h3', { textContent: 'Avisos en este móvil' }), avisa ? el('div', { className: 'lin' }, el('div', {}, 'Están activados', el('small', { textContent: 'El de prueba tarda unos segundos.' })), boton('Probar', async () => { await M.con(x => { x.prueba = Date.now() }); await M.manda('/prueba'); dice('Enviado. Debería llegarte ahora.') })) : el('div', { className: 'lin' }, el('div', {}, 'Están desactivados'), boton('Permitir', async () => { f.close(); await permite() }, 'btn pri')),
    linea('Resumen de la mañana', 'Lo que tienes ese día.', 'resumen', '08:30'), linea('Repaso de la tarde', 'Lo que te falta por hacer.', 'falta', '20:00'), el('h3', { textContent: 'Aspecto' }), el('div', { className: 'lin' }, el('div', {}, S.vista ? (S.vista.m || S.vista.f).name : 'Tema de Folio', el('small', { textContent: !S.vista ? 'Para cambiarlo desde aquí, actualiza Folio en el ordenador.' : S.vista.m ? 'Solo en este móvil' : 'El mismo que en Folio' })), S.vista ? boton('Cambiar', () => { f.close(); aspecto() }) : null), el('h3', { textContent: 'Conexión con Folio' }), el('p', { className: 'sub', textContent: red || 'Al día. Lo que cambies aquí aparece en Folio, y al revés. Va cerrado con una llave que solo tienen los dos.' }),
    bts(boton('Desconectar este móvil', async () => { f.close(); if (!await pregunta('¿Desconectar este móvil?', 'Se borra Mi día de aquí. En Folio se queda todo.', 'Desconectar')) return; if (red) await vuelta(); if (red && !await pregunta('Hay cambios sin pasar a Folio', 'Sin conexión no se pueden mandar. Si sigues, se pierden.', 'Desconectar igualmente')) return; await M.manda('/suelta').catch(() => {}); await (await sw?.pushManager.getSubscription())?.unsubscribe(); await M.pon(null); location.reload() }, 'btn mal'), boton('Cerrar', () => f.close(), 'btn pri')))
}

/* ---------- el tema ---------- */
const COLS = ['#1b6a53', '#0f8f8c', '#1463b8', '#4c5fd7', '#6b46c1', '#b0368f', '#c2415b', '#d1481f', '#b7791f', '#5c6b00', '#3f4b55', '#111111']
/** Los mismos temas y colores que «Personalizar» en Folio. Si van juntos, lo que se cambia aquí cambia también allí */
function aspecto() {
  const atras = [], dentroA = el('div', { className: 'asp' }), aviso = el('p', { className: 'err' }), quien = () => S.vista.m ? 'm' : 'f', suyo = () => T.clean(S.vista[quien()]); let abierto = false
  const pone = async v => { await cambia((D, x) => { x.vista = { ...x.vista, ...v } }); viste(); dibuja() }
  const muda = fn => { const { f, m } = S.vista, t = suyo(); atras.push({ f, m }); if (atras.length > 30) atras.shift(); fn(t); return pone({ [quien()]: T.receta(t) }) }
  const tarjeta = t => { const c = deReceta(t), a = suyo(), si = a.name === t.name && a.accent === t.accent, b = el('button', { type: 'button', className: 'tj', 'aria-pressed': String(si), onclick: bien(() => muda(x => Object.assign(x, structuredClone(t), { night: x.night }))) }, el('i', {}, el('u'), el('u')), t.name); const s = b.firstChild.style; s.background = `radial-gradient(90% 80% at 0 0,${c.w[0]},transparent),radial-gradient(90% 80% at 100% 10%,${c.w[1]},transparent),radial-gradient(90% 80% at 80% 100%,${c.w[2]},transparent),${c.base}`; s.setProperty('--ts', c.sol); s.setProperty('--ta', c.act); return b }
  const color = (t, v, pon, quita) => { const i = el('input', { type: 'color', value: v, 'aria-label': t }); i.onchange = bien(() => muda(x => pon(x, i.value))); return el('div', { className: 'lin' }, el('div', {}, t), quita ? boton('Automático', () => muda(quita), 'peq') : null, i) }
  const pal = t => { if (!T.isDark(t)) return t.light; t.dark ||= T.derive(t); return t.dark }
  function dibuja() {
    const t = suyo(), p = pal(structuredClone(t)), v = T.vars(plano(t)), y = hojaA?.scrollTop || 0
    aviso.textContent = T.contrast(v['--ink'], v['--solid']) < 4.5 ? 'El texto se lee mal con estos colores. En «Texto», pulsa Automático.' : ''
    dentroA.replaceChildren(
      botones([['f', 'Igual que en Folio'], ['m', 'Solo en este móvil']], quien(), null, bien(async k => { if (k === quien()) return; atras.push({ f: S.vista.f, m: S.vista.m }); await pone({ m: k === 'm' ? S.vista.f : null }) })),
      el('p', { className: 'sub', textContent: S.vista.m ? 'Folio se queda como está.' : 'Lo que cambies aquí cambia también en el ordenador.' }),
      el('div', { className: 'tjs' }, ...T.PRESETS.map(x => tarjeta(T.fromPreset(x, t))), ...S.vista.mias.map(x => tarjeta(T.conReceta(t, x)))),
      botones([['light', 'Claro'], ['dark', 'Oscuro'], ['auto', 'Automático']], t.mode, null, bien(k => muda(x => { T.ponModo(x, k); if (k === 'dark' || k === 'auto') x.night.dark = true }))),
      el('h3', { textContent: 'Color principal' }), el('div', { className: 'cls' }, ...COLS.map(c => el('button', { type: 'button', 'aria-label': 'Color ' + c, 'aria-pressed': String(c === t.accent), style: `background:${c}`, onclick: bien(() => muda(x => { x.accent = c })) }))),
      aviso, ...(abierto ? [color('Otro color principal', t.accent, (x, c) => { x.accent = c }), color('Tarjetas y barras', p.surface, (x, c) => { pal(x).surface = c }), color('Texto', p.ink || v['--ink'], (x, c) => { pal(x).ink = c }, p.ink ? x => { delete pal(x).ink } : null), color('Fondo', p.base, (x, c) => { pal(x).base = c }), ...(t.bg.type === 'solid' ? [] : p.wall.slice(0, 3).map((w, i) => color(`Mancha de color ${i + 1}`, w.c, (x, c) => { pal(x).wall[i].c = c })))] : []),
      bts(boton('Sorpréndeme', () => muda(T.sorpresa)), abierto ? null : boton('Más colores', () => { abierto = true; dibuja() })),
      bts(Object.assign(boton('Deshacer', () => pone(atras.pop())), { disabled: !atras.length }), boton('Listo', () => hojaA.close(), 'btn pri')))
    if (hojaA) hojaA.scrollTop = y
  }
  let hojaA; dibuja(); hojaA = hoja('Aspecto', dentroA)
}

/* ---------- pantalla ---------- */
const V = { hoy: ['sun', 'Hoy', verHoy], mes: ['calendar-days', 'Mes', verMes], compra: ['shopping-cart', 'Compra', verCompra], habitos: ['repeat', 'Hábitos', verHabitos] }; let antes = ''
function pinta(abajo) {
  const n = L.diaDe(); if (n !== hoy) { if (sel === hoy) sel = n; hoy = n } $('pie').hidden = false; const y = antes === vista ? caja.scrollTop : 0, foco = document.activeElement?.closest?.('#caja') && document.activeElement.getAttribute('aria-label')
  caja.replaceChildren(...(vista === 'charla' ? charla.slice(-12).flat().map(f => f()) : V[vista][2]()).filter(Boolean)); caja.scrollTop = abajo === true ? 1e6 : y; antes = vista; if (foco) [...caja.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === foco)?.focus({ preventScroll: true })
  $('tb').replaceChildren(...Object.entries(V).map(([k, [i, t]]) => el('button', { type: 'button', 'aria-current': k === vista ? 'page' : null, html: ic(i), onclick: () => { vista = k; if (k === 'mes') { sel = hoy; mes = hoy.slice(0, 8) + '01' } pinta() } }, t))); $('txt').placeholder = vista === 'compra' && laLista() ? `Añadir a ${/compra/i.test(laLista().n) ? 'la compra' : 'la lista'}` : 'Apunta o pregunta algo'
}
function bienvenida(dicho) {
  $('pie').hidden = true; $('dicho').hidden = true; const i = el('input', { type: 'text', autocomplete: 'off', placeholder: 'https://…', 'aria-label': 'Enlace de Folio' }), m = el('p', { className: 'err', role: 'alert' })
  caja.replaceChildren(el('div', { className: 'bien' }, el('img', { src: '/icono-192.png', alt: '', width: 72, height: 72 }), el('h1', { textContent: 'Mi día, en tu móvil' }), dicho ? el('p', { textContent: dicho }) : null, el('ol', { className: 'pasos' }, ...['En el ordenador, abre Folio y entra en Mi día.', 'Pulsa Ajustes y «Conectar mi móvil».', 'Apunta con la cámara del móvil al código que sale.'].map(t => el('li', { textContent: t }))), campo('¿No te deja la cámara? Pega aquí el enlace', i), m, boton('Conectar', async () => { m.textContent = ''; try { await entra(i.value.trim().split('#').pop()) } catch (e) { m.textContent = e.tipo === 'fuera' ? 'Ese código ya no vale. Saca otro en Folio.' : e.message } }, 'btn pri')))
}
async function entra(llave) {
  if (!esLlave(llave)) throw Object.assign(new Error('Ese enlace no vale. Cópialo entero.'), { tipo: 'llave' }); const a = await M.lee(); await M.conecta(llave).catch(e => { if (e.name === 'OperationError') throw Object.assign(new Error('Este código no abre ese buzón.'), { tipo: 'llave' }); throw e }); if (a) avisa = false; await arranca()
}
async function arranca() {
  const x = await M.lee(); if (!x) return bienvenida(); S = x.S; D = S.D; viste(); if (new URLSearchParams(location.search).get('ver') === 'falta') { vista = 'charla'; charla = [[yo('¿Qué me falta?'), verFalta]] } history.replaceState(null, '', '/'); pinta(); vuelta(); navigator.storage?.persist?.()
  if (sw && 'Notification' in window && Notification.permission === 'granted') { avisa = !!await sw.pushManager.getSubscription(); await apuntaMovil().catch(() => {}); if (S) pinta() }
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instala = e; if (D && vista === 'hoy') pinta() })
$('ap').onsubmit = e => { e.preventDefault(); const t = $('txt').value.trim(); $('txt').value = ''; pieBoton(); if (t) bien(responde)(t) }; $('txt').oninput = pieBoton; pieBoton()
M.alCambiar(() => { if (S) recarga() }); document.addEventListener('visibilitychange', () => { if (S && !document.hidden) { pinta(); vuelta() } }); window.addEventListener('online', () => { if (S) vuelta() }); setInterval(() => { if (S && !document.hidden) vuelta() }, 30000)
window.addEventListener('hashchange', () => { const l = location.hash.slice(1); history.replaceState(null, '', '/'); if (l) bien(entra)(l) })
try { if ('serviceWorker' in navigator) { const habia = !!navigator.serviceWorker.controller; sw = await navigator.serviceWorker.register('/sw.js', { type: 'module' }); navigator.serviceWorker.addEventListener('message', e => { if (!S) return; if (e.data?.ver === 'falta') di(yo('¿Qué me falta?'), verFalta); else if (e.data?.ver) { vista = 'hoy'; pinta() } }); navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !$('txt').value && !document.querySelector('dialog')) location.reload() }) } } catch (e) { console.error(e) }
const llave = location.hash.slice(1); if (llave) history.replaceState(null, '', '/'); if (llave) await entra(llave).catch(e => { bienvenida(e.tipo === 'fuera' ? 'Ese código ya no vale. Saca otro en Folio.' : e.message) }); else await arranca()
