/* El bloc de notas, el mismo en Folio y en el móvil. Quien lo usa le da cómo pintar, cómo guardar y cómo abrir una ventana */
import * as L from './logica.js'
const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), may = t => t ? t[0].toUpperCase() + t.slice(1) : ''
const CAMPOS = ['k', 't', 'ok', 'o'], copia = c => ({ id: c.id, k: c.k || '', t: c.t, ok: !!c.ok, o: c.o })
/** f: { el, ic, D(), hoy(), cambia(fn, dicho), error, hoja(titulo, cuerpo, botones), dice, ficha(cosa), aviso?(), abierta?(si) } */
export function notas(f) {
  const { el, ic } = f, bien = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(f.error), boton = (i, t, fn, cls = '') => el('button', { type: 'button', className: 'nb ' + cls, title: t, 'aria-label': t, html: ic(i), onclick: bien(fn) })
  let id = null, filas = [], foto = new Map(), titulo = '', fotoT = '', reloj = null, activa = null, nuevaNota = false, yendo = Promise.resolve(); const mandadas = new Set() // las líneas que ha escrito esta hoja: si vuelven y ya no están, es que se han borrado mientras se guardaban
  const nota = () => f.D().listas.find(l => l.id === id)

  /* ---------- el tablero ---------- */
  const busca = el('input', { type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar en las notas', oninput: () => tablero() }), sub = el('p', { className: 'sub' }), rej = el('div', { className: 'ngr' }), aviso = el('div'), h1 = el('h1', { textContent: 'Notas' })
  const mas = el('button', { type: 'button', className: 'nnu', 'aria-label': 'Nota nueva', html: ic('plus'), onclick: bien(() => crea()) }, el('span', { textContent: 'Nota nueva' }))
  const lado = el('div', { className: 'nla' }, el('div', { className: 'nca' }, el('div', {}, h1, sub), el('label', { className: 'nbu', html: ic('search') }, busca), mas), aviso, rej), hoja = el('section', { className: 'nho' }), raiz = el('div', { className: 'nts' }, lado, hoja)
  const dichoRec = c => `${c.d === f.hoy() ? 'Hoy' : may(L.cerca(c.d, f.hoy()))}${c.h ? ', ' + L.corta(c.h) : ''}${c.r ? '. ' + L.repite(c) : ''}`
  const chapa = c => el('span', { className: 'nre' + (!c.r && L.hecha(c, c.d) ? ' ya' : ''), html: ic('bell') }, dichoRec(c))
  function tarjeta(l) {
    const D = f.D(), x = L.lineas(D, l.id), r = L.recordatorio(D, l.id), ve = x.slice(l.n ? 0 : 1, 7)
    return el('button', { type: 'button', className: `nta ${l.co || ''}${l.id === id ? ' sel' : ''}`, 'data-nota': l.id, onclick: bien(() => abre(l.id)) }, l.pin ? el('span', { className: 'npi', html: ic('pin') }) : null, el('b', { textContent: L.nombreNota(D, l) }),
      ...ve.map(c => c.k ? el('span', { className: c.k === 'h' ? 'nli tit' : 'nli', textContent: c.t.slice(0, 180) }) : el('span', { className: 'nmi' + (c.ok ? ' ok' : '') }, el('i', { html: c.ok ? ic('check') : '' }), el('span', { textContent: c.t }))), x.length > 7 ? el('span', { className: 'nli', textContent: `Y ${x.length - 7} más` }) : null, r ? chapa(r) : null)
  }
  function tablero() {
    const D = f.D(), q = llano(busca.value.trim()), todas = L.notas(D), l = q ? todas.filter(n => llano(n.n + '\n' + L.lineas(D, n.id).map(c => c.t).join('\n')).includes(q)) : todas, r = todas.filter(n => L.recordatorio(D, n.id)).length
    sub.textContent = todas.length ? `${todas.length} ${todas.length === 1 ? 'nota' : 'notas'}${r ? `, ${r} con recordatorio` : ''}` : 'Listas, ideas o lo que quieras.'; aviso.replaceChildren(f.aviso?.() || '')
    const cs = [el('div'), el('div')], alto = [0, 0]; for (const n of l) { const x = L.lineas(D, n.id), i = alto[0] <= alto[1] ? 0 : 1; cs[i].append(tarjeta(n)); alto[i] += 2 + x.slice(0, 7).reduce((a, c) => a + 1 + Math.min(4, Math.floor(c.t.length / 34)), 0) + (L.recordatorio(D, n.id) ? 1.5 : 0) }
    const foco = rej.contains(document.activeElement) && document.activeElement.dataset.nota; rej.replaceChildren(...(l.length ? cs : [el('p', { className: 'nna', textContent: q ? 'Ninguna nota dice eso.' : 'Aún no hay notas. Pulsa «Nota nueva».' })])); if (foco) rej.querySelector(`[data-nota="${foco}"]`)?.focus()
  }

  /* ---------- la hoja ---------- */
  const tit = el('textarea', { className: 'nti', rows: 1, maxLength: 100, placeholder: 'Título', 'aria-label': 'Título de la nota' }), lis = el('div', { className: 'nfi' }), rec = el('div', { className: 'nrc' }), pie = el('div', { className: 'nhe', role: 'toolbar', 'aria-label': 'Herramientas de la nota' }), pin = boton('pin', 'Fijar arriba', () => toca(l => { l.pin = l.pin ? undefined : true })), cuerpo = el('div', { className: 'nin' }, tit, lis, rec), vacio = el('p', { className: 'nna', textContent: 'Elige una nota, o empieza una nueva.' }), nodos = new Map()
  const crece = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px' }
  tit.oninput = () => { titulo = tit.value = tit.value.replace(/\n/g, ' '); crece(tit); pronto() }; tit.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); enfoca(filas[0], 0) } }
  cuerpo.onclick = e => { if (e.target !== cuerpo && e.target !== lis) return; let u = filas.at(-1); if (!u || u.k !== 't') { u = pon(filas.length, 't'); pintaFilas(); pronto() } enfoca(u) }
  const herr = (i, t, fn) => { const b = boton(i, t, fn); b.append(el('span', { textContent: t })); b.onpointerdown = e => e.preventDefault(); return b } // sin esto se cierra el teclado del móvil
  const hCas = herr('square-check', 'Casillas', () => convierte('')), hTit = herr('heading', 'Título', () => convierte('h')); pie.append(hCas, hTit, herr('bell', 'Recordar', () => recordar()), herr('palette', 'Color', () => color()), herr('ellipsis', 'Más', () => masCosas()))
  hoja.append(vacio, el('div', { className: 'ncb' }, boton('chevron-left', 'Volver a las notas', () => cierra(), 'nvo'), el('span'), pin), cuerpo, pie)

  /** Da a cada fila un sitio, sin mover las que ya van bien: así dos cambios a la vez no chocan */
  function ordena() { let a = 0; filas.forEach((x, i) => { if (!(x.o > a)) { const s = filas.slice(i + 1).find(y => y.o > a)?.o; x.o = s === undefined || s - a < 1e-6 ? a + 1 : (a + s) / 2 } a = x.o }) }
  const pon = (i, k, t = '') => { const x = { id: L.nuevoId(), k, t, ok: false, o: undefined }; filas.splice(i, 0, x); ordena(); return x }
  const distinta = (x, b) => CAMPOS.some(k => x[k] !== b[k])
  /** Junta lo que hay en la hoja con lo guardado, que puede venir del otro aparato. Lo escrito y aún sin guardar no se toca */
  function trae() {
    const n = nota(), nuevo = new Map(L.lineas(f.D(), id).map(c => [c.id, copia(c)])); if (titulo === fotoT) titulo = n.n; fotoT = n.n
    filas = filas.filter(x => { const b = foto.get(x.id), d = nuevo.get(x.id); if (!d) return !b || distinta(x, b); for (const k of CAMPOS) if (b && x[k] === b[k]) x[k] = d[k]; return true })
    const hay = new Set(filas.map(x => x.id)); for (const d of nuevo.values()) if (!hay.has(d.id) && !foto.has(d.id) && !mandadas.has(d.id)) filas.push({ ...d }); foto = nuevo; filas = filas.map((x, i) => ({ x, i })).sort((a, b) => (a.x.o ?? 1e12) - (b.x.o ?? 1e12) || a.i - b.i).map(y => y.x); if (!filas.length) pon(0, 't')
  }
  function fila(x) {
    const t = el('textarea', { rows: 1, value: x.t, maxLength: x.k === 't' ? 20000 : 500, 'aria-label': x.k === 't' ? 'Texto' : x.k ? 'Título' : 'Cosa de la lista' }), c = x.k ? null : el('button', { type: 'button', className: 'cas', role: 'checkbox', onclick: bien(() => { x.ok = !x.ok; pintaFilas(); return guarda() }) }), dia = x.k ? null : boton('calendar-days', 'Ponerle día', async () => { await guarda(); const o = f.D().cosas.find(y => y.id === x.id); if (o) f.ficha(o) }, 'ndi'), e = el('div', { className: `nfl ${x.k === 't' ? 'tex' : x.k ? 'tit' : 'che'}` }, c, t, dia); if (dia) dia.onpointerdown = y => y.preventDefault()
    t.onfocus = () => { activa = x; hCas.classList.toggle('si', !x.k); hTit.classList.toggle('si', x.k === 'h') }
    t.oninput = () => { x.t = t.value; if (x.k !== 't' && /\n/.test(x.t)) { const [a, ...r] = x.t.split('\n').map(y => y.trim()); let i = filas.indexOf(x), u = x; x.t = a; for (const y of r.filter(Boolean)) u = pon(++i, x.k ? 't' : '', y); pintaFilas(); enfoca(u) } else crece(t); pronto() }
    const intro = e => { if (x.k === 't') return; e.preventDefault(); if (!x.k && !x.t.trim()) { x.k = 't'; pintaFilas(); return enfoca(x, 0) } const p = t.selectionStart, resto = x.t.slice(t.selectionEnd); x.t = x.t.slice(0, p); const n = pon(filas.indexOf(x) + 1, x.k ? 't' : '', resto); pintaFilas(); enfoca(n, 0); pronto() }
    const atras = e => { if (t.selectionStart || t.selectionEnd) return; const i = filas.indexOf(x), a = filas[i - 1]; if (x.k !== 't') { e.preventDefault(); x.k = 't'; x.ok = false; pintaFilas(); enfoca(x, 0); return pronto() } if (!a) return; e.preventDefault(); const p = a.t.length; if (a.k === 't') { a.t += (a.t && x.t ? '\n' : '') + x.t; filas.splice(i, 1) } else if (!x.t.trim()) filas.splice(i, 1); pintaFilas(); enfoca(a, a.k === 't' && x.t && p ? p + 1 : p); pronto() }
    t.addEventListener('beforeinput', e => { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') intro(e); else if (e.inputType === 'deleteContentBackward') atras(e) })
    t.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Backspace') return atras(e); const una = !t.value.includes('\n') && t.clientHeight < 60, i = filas.indexOf(x), s = t.selectionStart; if (e.key === 'ArrowUp' && i && (una || !s)) { e.preventDefault(); enfoca(filas[i - 1]) } else if (e.key === 'ArrowDown' && filas[i + 1] && (una || s === t.value.length)) { e.preventDefault(); enfoca(filas[i + 1], 0) } }
    return { e, t, c, k: x.k }
  }
  function pintaFilas() {
    const quedan = new Set(filas.map(x => x.id)); for (const [i, n] of nodos) if (!quedan.has(i)) { n.e.remove(); nodos.delete(i) }
    let antes = null; for (const x of filas) {
      let n = nodos.get(x.id); if (n && n.k !== x.k) { const m = fila(x); n.e.replaceWith(m.e); nodos.set(x.id, n = m) } else if (!n) nodos.set(x.id, n = fila(x))
      const debe = antes ? antes.nextSibling : lis.firstChild; if (debe !== n.e) lis.insertBefore(n.e, debe); antes = n.e
      if (n.t.value !== x.t) { const p = n.t.selectionStart, yo = document.activeElement === n.t; n.t.value = x.t; if (yo) n.t.setSelectionRange(p, p) } if (n.c) { n.c.setAttribute('aria-checked', String(x.ok)); n.c.setAttribute('aria-label', `Hecho: ${x.t}`); const d = x.ok ? ic('check') : ''; if (!!n.c.firstChild !== !!d) n.c.innerHTML = d; n.e.classList.toggle('ok', x.ok) }
      n.t.placeholder = filas.length === 1 && x.k === 't' ? 'Escribe aquí…' : ''; crece(n.t)
    }
  }
  const enfoca = (x, p) => { const t = x && nodos.get(x.id)?.t; if (!t) return; t.focus(); const s = p ?? t.value.length; t.setSelectionRange(s, s) }
  /** La línea en la que se está, o las elegidas, pasan a casilla o a título. Si ya lo eran, vuelven a texto */
  function convierte(k) {
    let x = filas.includes(activa) ? activa : filas.at(-1); const t = nodos.get(x.id).t; if (x.k !== 't') { x.k = x.k === k ? 't' : k; if (x.k) x.ok = false; pintaFilas(); enfoca(x); nodos.get(x.id).t.onfocus(); return pronto() }
    const l = x.t.split('\n'), en = p => x.t.slice(0, p).split('\n').length - 1, a = en(t.selectionStart), b = en(t.selectionEnd), i = filas.indexOf(x), antes = l.slice(0, a).join('\n').trimEnd(), van = l.slice(a, b + 1), luego = l.slice(b + 1).join('\n')
    const ps = [...(antes ? [['t', antes]] : []), ...(van.length > 1 ? van.filter(y => y.trim()) : van).map(y => [k, y.trim()]), ...(luego.trim() ? [['t', luego]] : [])]; if (ps[0]) { [x.k, x.t] = ps[0] } let u = x, n = i; const nuevos = [x]; for (const [q, y] of ps.slice(1)) nuevos.push(pon(++n, q, y)); u = nuevos.findLast(y => y.k === k) || x; pintaFilas(); enfoca(u); nodos.get(u.id).t.onfocus(); pronto()
  }

  /* ---------- guardar ---------- */
  const pronto = () => { clearTimeout(reloj); reloj = setTimeout(() => bien(guarda)(), 700) }
  const tCosa = (D, l) => L.nombreNota(D, l).slice(0, 200)
  function guarda() { clearTimeout(reloj); return yendo = yendo.catch(() => {}).then(async () => {
    if (!id || !nota()) return; ordena(); const cual = id, cam = filas.filter(x => { const b = foto.get(x.id); return b ? distinta(x, b) : x.t.trim() }).map(x => ({ ...x })), fue = [...foto.keys()].filter(k => !filas.some(x => x.id === k)), n = titulo.trim(), T = n !== fotoT; if (!cam.length && !fue.length && !T) return; for (const x of cam) mandadas.add(x.id)
    await f.cambia(D => { const l = D.listas.find(y => y.id === cual); if (!l) return; if (T) l.n = n; l.m = Date.now(); const quita = new Set(fue)
      for (const x of cam) { if (!x.t.trim()) { quita.add(x.id); continue } const v = { t: x.t, ok: x.ok, k: x.k || undefined, o: x.o }, o = D.cosas.find(y => y.id === x.id); if (o) { if (!o.d) Object.assign(o, v) } else D.cosas.push({ id: x.id, g: 'personal', d: null, l: cual, ...v }) }
      D.cosas = D.cosas.filter(c => c.d || !quita.has(c.id)); const r = L.recordatorio(D, cual); if (r) r.t = tCosa(D, l) })
  }) }
  const toca = async fn => { await guarda(); const cual = id; return f.cambia(D => { const l = D.listas.find(x => x.id === cual); if (l) fn(l, D) }) }
  async function abre(n, escribe) {
    if (n === id) return; await suelta(); if (!f.D().listas.some(l => l.id === n)) return tablero(); id = n; filas = []; foto = new Map(); mandadas.clear(); titulo = fotoT = nota().n; for (const x of nodos.values()) x.e.remove(); nodos.clear(); activa = null; hCas.classList.remove('si'); hTit.classList.remove('si'); f.abierta?.(true); refresca(); cuerpo.scrollTop = 0; if (escribe) tit.focus()
  }
  async function crea() { await suelta(); const n = L.nuevoId(); await f.cambia(D => D.listas.push({ id: n, n: '', m: Date.now() })); await abre(n, true); nuevaNota = true }
  /** Guarda lo que quede y deja la nota. Una nueva que sigue vacía se quita sola */
  async function suelta() { await guarda(); const n = nota(), vacia = nuevaNota && n && !n.n && !L.lineas(f.D(), id).length && !L.recordatorio(f.D(), id), cual = id; id = null; nuevaNota = false; if (vacia) await f.cambia(D => { D.listas = D.listas.filter(l => l.id !== cual) }) }
  async function cierra() { if (!id) return; await suelta(); f.abierta?.(false); refresca() }
  function refresca() {
    if (id && !nota()) { id = null; f.abierta?.(false) } raiz.classList.toggle('con', !!id); tablero(); if (!id) return; const n = nota(), r = L.recordatorio(f.D(), id); trae(); hoja.className = 'nho ' + (n.co || ''); if (tit.value !== titulo) tit.value = titulo; pin.classList.toggle('si', !!n.pin); pin.setAttribute('aria-pressed', String(!!n.pin)); pin.title = n.pin ? 'Quitar de arriba' : 'Fijar arriba'
    rec.replaceChildren(r ? el('button', { type: 'button', onclick: bien(recordar) }, chapa(r)) : ''); pintaFilas(); crece(tit)
  }

  /* ---------- recordatorio, color y lo demás ---------- */
  async function recordar() {
    await guarda(); const cual = id, r = L.recordatorio(f.D(), id), hoy = f.hoy(), ya = L.horaDe(), man = L.suma(hoy, 1), sab = L.suma(hoy, (5 - L.semanal(hoy) + 7) % 7 || 7), d = el('input', { type: 'date', value: r?.d >= hoy ? r.d : man }), h = el('input', { type: 'time', value: r?.h || '09:00' }), rep = el('select', {}, ...[['', 'No'], ['dia', 'Cada día'], ['semana', 'Cada semana'], ['mes', 'Cada mes'], ['ano', 'Cada año']].map(([v, t]) => el('option', { value: v, textContent: t }))), mal = el('p', { className: 'nma', role: 'alert' }); rep.value = r?.r?.c || ''
    const ops = [...(ya < '18:30' ? [['Esta tarde', hoy, '19:00']] : ya < '20:30' ? [['Esta noche', hoy, '21:00']] : []), ['Mañana', man, '09:00'], ...(sab !== man ? [['El sábado', sab, '10:00']] : []), ['En una semana', L.suma(hoy, 7), '09:00']], ch = el('div', { className: 'nch' }, ...ops.map(([t, a, b]) => el('button', { type: 'button', textContent: t, onclick: () => { d.value = a; h.value = b; mira() } }))), mira = () => { [...ch.children].forEach((b, i) => b.setAttribute('aria-pressed', String(ops[i][1] === d.value && ops[i][2] === h.value))) }; d.onchange = h.onchange = mira; mira(); const cam = (t, i) => el('label', { className: 'cam' }, el('span', { textContent: t }), i)
    f.hoja('¿Cuándo te lo recuerdo?', el('div', { className: 'nre2' }, ch, el('div', { className: 'fil' }, cam('Día', d), cam('Hora', h)), cam('¿Se repite?', rep), mal), [...(r ? [{ t: 'Quitar', fn: async c => { c(); await f.cambia(D => { D.cosas = D.cosas.filter(x => x.id !== r.id) }, 'Recordatorio quitado') } }] : []), { t: 'Recordar', pri: true, fn: async c => {
      if (!L.esDia(d.value) || !h.value) { mal.textContent = 'Elige un día y una hora.'; return } if (!rep.value && L.momento(d.value, h.value) <= Date.now()) { mal.textContent = 'Esa hora ya ha pasado.'; return } c()
      const v = { d: d.value, h: h.value, r: rep.value ? { c: rep.value, ...(rep.value === 'semana' ? { dias: [L.semanal(d.value)] } : {}) } : undefined, a: 0, hecho: [], salta: undefined, f: '', z: undefined, rec: true }; await f.cambia(D => { const l = D.listas.find(x => x.id === cual); if (!l) return; const o = L.recordatorio(D, cual); if (o) Object.assign(o, v); else D.cosas.push({ id: L.nuevoId(), t: tCosa(D, l), g: 'personal', l: cual, ...v }) }); f.dice(`Te lo recuerdo ${L.cerca(v.d, hoy)}, a las ${L.corta(v.h)}`)
    } }])
  }
  function color() { const n = nota(), g = el('div', { className: 'nco' }, ...[['', 'Sin color'], ...Object.entries(L.COLORES)].map(([k, t]) => el('button', { type: 'button', className: k, 'aria-pressed': String((n.co || '') === k), onclick: bien(async () => { cierraH(); await toca(l => { l.co = k || undefined }) }) }, el('i'), t))), cierraH = f.hoja('Color de la nota', g, []) }
  const enTexto = () => { const D = f.D(); return [nota().n, ...L.lineas(D, id).map(c => c.k ? c.t : `${c.ok ? '☑' : '☐'} ${c.t}`)].filter(Boolean).join('\n') }
  async function masCosas() {
    await guarda(); const D = f.D(), n = nota(), hechas = L.lineas(D, id).filter(c => c.ok).length, cual = id, op = (t, fn, cls = '') => el('button', { type: 'button', className: cls, textContent: t, onclick: bien(async () => { c(); await fn() }) })
    const c = f.hoja(L.nombreNota(D, n), el('div', { className: 'nop' }, hechas ? op('Quitar lo tachado', () => f.cambia(x => { x.cosas = x.cosas.filter(y => y.d || y.l !== cual || !y.ok) }, 'Quitado')) : null, hechas ? op('Quitar todas las marcas', () => f.cambia(x => { for (const y of x.cosas) if (!y.d && y.l === cual) y.ok = false }, 'Sin marcas')) : null, op('Copiar el texto', async () => { await navigator.clipboard.writeText(enTexto()); f.dice('Copiado') }),
      op('Borrar la nota', async () => { clearTimeout(reloj); id = null; nuevaNota = false; f.abierta?.(false); await f.cambia(x => { x.listas = x.listas.filter(l => l.id !== cual); x.cosas = x.cosas.filter(y => y.l !== cual || y.d && !y.rec) }, 'Nota borrada') }, 'mal')), [])
  }
  return { raiz, refresca, abre, crea, cierra, guarda, suelta, get id() { return id }, busca }
}
