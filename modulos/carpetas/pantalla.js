/* Dos vistas: la lista de carpetas y los cambios de una. El trabajo no depende de que esto esté abierto */
import { obrero } from '../imagenes/obra.js'
import { nombrar } from '../imagenes/nombres.js'
import { hacer, fotos } from './taller.js'
const num = n => n.toLocaleString('es-ES'), son = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`
const NUEVA = () => ({ carpeta: null, destino: null, r: { tam: { modo: 'largo', v: 1920 }, marca: { tipo: 'no', texto: '', pos: 8, op: 75, tam: 25, color: '#ffffff', ruta: '' }, salida: { formato: 'igual', calidad: 85 }, datos: 'sinlugar', nombre: '{nombre}' } })
const TAMANOS = [[0, 'Sin reducir', 'Como está'], [2560, 'Grande', 'Para imprimir'], [1920, 'Mediano', 'Para correo'], [1280, 'Pequeño', 'Para WhatsApp']]
const SITIOS = ['Arriba izquierda', 'Arriba', 'Arriba derecha', 'Izquierda', 'Centro', 'Derecha', 'Abajo izquierda', 'Abajo', 'Abajo derecha']
const medida = r => r.tam.modo === 'no' ? 0 : r.tam.v
export const resumen = r => {
  const t = TAMANOS.find(x => x[0] === medida(r)), l = [medida(r) ? `tamaño ${(t?.[1] || medida(r) + ' px').toLowerCase()}` : 'sin reducir']
  if (r.marca.tipo !== 'no') l.push(r.marca.tipo === 'texto' ? `con «${r.marca.texto}»` : 'con tu logo'); if (r.salida.formato !== 'igual') l.push('en ' + { jpg: 'JPG', webp: 'WebP' }[r.salida.formato]); if (r.nombre.trim() && r.nombre !== '{nombre}') l.push('con nombre nuevo')
  const f = l.join(', '); return f[0].toUpperCase() + f.slice(1)
}

export async function abrir(f) {
  const { el, ic, esc, caja, sistema, toast, base } = f
  let e = await sistema('estado'), q = null, vivo = true, taller = null, turno = 0, reloj, urls = [], logoPuesto = null
  const seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(x => vivo && f.error(x))
  const boton = (texto, icono, pulsar, clase = '', mas = {}) => el('button', { type: 'button', className: 'btn ' + clase, html: (icono ? ic(icono) : '') + `<span>${esc(texto)}</span>`, onclick: seguro(pulsar), ...mas })
  const redondo = (icono, t, pulsar) => el('button', { type: 'button', className: 'min', title: t, 'aria-label': t, html: ic(icono), onclick: seguro(pulsar) })
  const p = (t, c = 'sub') => el('p', { className: c, textContent: t })
  const SIEMPRE = 'Trabajan mientras Folio esté abierto, aunque estés en otra cosa. Si lo cierras, se ponen al día al volver.'

  /* ---------- la lista ---------- */
  function situacion(r) {
    if (!r.activa) return ['pausa', 'pause', 'En pausa']; if (r.falta) return ['mal', 'triangle-alert', 'No encuentro la carpeta. Si está en un disco externo, conéctalo.']; if (r.problema) return ['mal', 'triangle-alert', r.problema + ' Pruebo otra vez en un minuto.']
    if (r.quedan) return ['va', 'loader-circle', e.haciendo?.id === r.id ? `Haciendo «${e.haciendo.nombre}»${r.quedan > 1 ? `, ${r.quedan === 2 ? 'queda' : 'quedan'} ${num(r.quedan - 1)} más` : ''}` : son(r.quedan, 'foto esperando', 'fotos esperando')]
    return ['ok', 'check', r.listas ? `Al día. ${son(r.listas, 'foto hecha', 'fotos hechas')} en total` : 'Esperando fotos']
  }
  function fila(r) {
    const [c, icono, texto] = situacion(r), n = r.fallos.length, nombre = base(r.carpeta) || r.carpeta
    return el('li', { className: 'cfi ' + c }, el('span', { className: 'cic', html: ic('folder-sync') }),
      el('div', { className: 'cda' }, el('h2', { textContent: nombre, title: r.carpeta }), p(resumen(r.r)), el('p', { className: 'cst', role: 'status', html: ic(icono) + `<span>${esc(texto)}</span>` }),
        n ? el('details', { className: 'cfa', open: abiertos.has(r.id), ontoggle: x => x.target.open ? abiertos.add(r.id) : abiertos.delete(r.id) }, el('summary', { textContent: son(n, 'foto no se ha podido hacer', 'fotos no se han podido hacer') }), el('ul', {}, ...r.fallos.slice(0, 50).map(x => el('li', {}, el('b', { textContent: x.nombre }), el('small', { textContent: x.motivo })))), boton('Probar otra vez', 'refresh-cw', async () => { e = await sistema('reintentar', r.id); lista() })) : null,
        el('div', { className: 'cbt' }, boton('Meter fotos', 'folder-open', () => sistema('abrir', { id: r.id }), '', { title: r.carpeta }), boton('Ver las listas', 'images', () => sistema('abrir', { id: r.id, listas: true }), '', { title: r.listasEn }), boton('Cambiar', 'settings-2', () => editar(r)), redondo('trash-2', `Quitar «${nombre}» de aquí`, () => quitar(r)))),
      el('input', { type: 'checkbox', className: 'sw', checked: r.activa, title: r.activa ? 'Ponerla en pausa' : 'Ponerla en marcha', 'aria-label': `«${nombre}» en marcha`, onchange: seguro(async x => { e = await sistema('activar', { id: r.id, si: x.target.checked }); lista() }) }))
  }
  const abiertos = new Set()
  const quitar = async r => { e = await sistema('quitar', r.id); lista(); toast(`«${base(r.carpeta)}» ya no trabaja sola. Tus fotos siguen donde estaban.`, { action: 'Deshacer', fn: seguro(async () => { e = await sistema('deshacer'); if (!q) lista() }) }) }
  let pintado = ''
  function lista() {
    if (!vivo) return; q = null; f.barra(e.reglas.length ? [{ icono: 'folder-plus', texto: 'Nueva carpeta', pulsar: nueva, derecha: true, principal: true }] : [])
    pintado = JSON.stringify(e); const y = caja.scrollTop, foco = document.activeElement?.closest('.mod-carpetas') ? [...caja.querySelectorAll('button,input,summary')].indexOf(document.activeElement) : -1
    if (!e.reglas.length) return caja.replaceChildren(el('section', { className: 'panel cva' }, el('span', { className: 'cgr', html: ic('folder-sync') }), el('h1', { textContent: 'Mete fotos y salen listas' }), p('Elige una carpeta y di cómo las quieres. Cada foto que metas saldrá en una copia reducida, con el nombre y la marca que digas. Las tuyas no se tocan.'), boton('Elegir una carpeta', 'folder-plus', nueva, 'pri'), p(SIEMPRE, 'pie')))
    caja.replaceChildren(el('div', { className: 'cdo' }, el('section', { className: 'panel' }, el('h1', { textContent: 'Carpetas que trabajan solas' }), p(SIEMPRE), el('ul', { className: 'cli' }, ...e.reglas.map(fila))),
      el('section', { className: 'panel cul' }, el('h2', { textContent: 'Lo último' }), e.diario.length ? el('ul', {}, ...e.diario.map((x, i) => el('li', {}, el('button', { type: 'button', title: 'Ver en su carpeta: ' + x.ruta, onclick: seguro(() => sistema('ensenar', i)) }, el('b', { textContent: base(x.ruta) }), el('small', { textContent: `${f.size(x.antes)} → ${f.size(x.luego)}` }))))) : p('Aquí verás las fotos según se vayan haciendo.'))))
    caja.scrollTop = y; if (foco >= 0) caja.querySelectorAll('button,input,summary')[foco]?.focus({ preventScroll: true })
  }
  /** Redibujar en medio de un clic lo perdería */
  let pulsado = false; const baja = () => { pulsado = true }, sube = () => { pulsado = false; setTimeout(refresca) }
  const refresca = () => { if (vivo && !q && !pulsado && JSON.stringify(e) !== pintado) lista() }
  addEventListener('pointerdown', baja, true); addEventListener('pointerup', sube, true); addEventListener('pointercancel', sube, true)
  f.al('cambio', x => { e = x; refresca() })

  /* ---------- una carpeta ---------- */
  const elegir = async () => { const c = await sistema('elegirCarpeta', 'Elegir la carpeta donde meterás las fotos'); return c && { c, d: await sistema('contar', c) } }
  async function nueva() { const x = await elegir(); if (!x) return; q = NUEVA(); q.carpeta = x.c; q.dentro = x.d; q.todas = x.d.fotos > 0 && x.d.fotos <= 200; formulario() }
  async function editar(r) { const d = await sistema('contar', r.carpeta).catch(() => ({ fotos: 0, una: null })); q = structuredClone({ id: r.id, carpeta: r.carpeta, destino: r.destino, r: r.r }); q.dentro = d; q.todas = false; formulario() }
  const vuelve = async () => { e = await sistema('estado'); cierraTaller(); lista() }
  const cierraTaller = () => { turno++; clearTimeout(reloj); taller?.cierra(); taller = null; logoPuesto = null; for (const u of urls) URL.revokeObjectURL(u); urls = [] }

  /** Si la carpeta está vacía, un paisaje dibujado sirve de prueba */
  const paisaje = async () => {
    const c = el('canvas', { width: 3000, height: 2000 }), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 1300); g.addColorStop(0, '#5b8fc4'); g.addColorStop(1, '#f1cfa2'); x.fillStyle = g; x.fillRect(0, 0, 3000, 2000); x.fillStyle = '#fff3d6'; x.beginPath(); x.arc(2150, 760, 170, 0, 7); x.fill()
    for (const [col, y, a, k] of [['#7d93ad', 1050, 190, 310], ['#56748a', 1280, 150, 230], ['#2f4f58', 1560, 110, 410]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, 2000); for (let i = 0; i <= 3000; i += 20) x.lineTo(i, y - Math.abs(Math.sin(i / k)) * a - Math.sin(i / 97) * 14); x.lineTo(3000, 2000); x.fill() }
    return new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92))).arrayBuffer())
  }
  const muestra = el('figure', { className: 'cmu' })
  async function prueba() {
    const n = ++turno, mia = q; muestra.classList.add('cal')
    try {
      const ruta = mia.dentro.una || 'foto de prueba.jpg', bytes = mia.dentro.una ? (await fotos(ruta)).bytes : await paisaje(); if (n !== turno) return
      taller ||= obrero(); const m = mia.r.marca, logo = m.tipo === 'imagen' ? m.ruta : ''; if (logoPuesto !== logo) { await taller.pide('marca', { bytes: logo ? (await fotos(logo)).bytes : null }); logoPuesto = logo }
      const antes = bytes.length, r = await hacer(taller, { ruta, bytes, r: mia.r }); if (n !== turno || !vivo) return; const u = URL.createObjectURL(new Blob([r.bytes], { type: { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[r.ext] }))
      const nombre = base(ruta).replace(/\.[^.]+$/, ''), sale = nombrar(mia.r.nombre, { nombre, n: 1, total: 100, fecha: r.fecha }) + '.' + r.ext
      muestra.replaceChildren(el('img', { src: u, alt: 'Cómo quedará' }), el('figcaption', {}, el('b', { textContent: sale }), el('span', { textContent: mia.dentro.una ? `${num(r.w)} × ${num(r.h)}. De ${f.size(antes)} a ${f.size(r.bytes.length)}` : 'Es un dibujo de prueba: la carpeta aún no tiene fotos' }))); for (const v of urls) URL.revokeObjectURL(v); urls = [u]
    } catch (x) { if (n === turno && vivo) muestra.replaceChildren(p(x.message)) } finally { if (n === turno) muestra.classList.remove('cal') }
  }
  const luego = () => { clearTimeout(reloj); reloj = setTimeout(prueba, 250) }

  function formulario() {
    if (!vivo) return; const R = q.r, m = R.marca, cambia = fn => (...a) => { fn(...a); formulario() }, arriba = caja.querySelector('.cfo')?.scrollTop || 0, foco = document.activeElement?.dataset?.k
    f.barra([{ icono: 'arrow-left', texto: 'Volver', pulsar: vuelve }])
    const uno = (l, v, pon, clave) => el('div', { className: 'cse', role: 'radiogroup' }, ...l.map(([k, t, n]) => { const b = el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), className: k === v ? 'on' : '', onclick: cambia(() => pon(k)) }, el('b', { textContent: t }), n ? el('small', { textContent: n }) : null); b.dataset.k = clave + k; return b }))
    const grupo = (t, ...x) => el('fieldset', {}, el('legend', { textContent: t }), ...x.filter(Boolean)), lin = (t, ...x) => el('label', { className: 'clin' }, el('span', { textContent: t }), ...x)
    const mando = (t, v, min, max, pon) => { const o = el('output', { textContent: v + ' %' }); return lin(t, el('input', { type: 'range', min, max, value: v, 'aria-label': t, oninput: x => { o.textContent = x.target.value + ' %'; pon(+x.target.value); luego() } }), o) }
    const nom = el('input', { type: 'text', value: R.nombre, maxLength: 100, 'aria-label': 'Nombre de las fotos', oninput: () => { R.nombre = nom.value; luego() } })
    const mete = x => { const i = nom.selectionStart ?? nom.value.length, j = nom.selectionEnd ?? i, a = nom.value.slice(0, i), sep = a && !/[\s-]$/.test(a) ? ' ' : ''; nom.value = a + sep + x + nom.value.slice(j); R.nombre = nom.value; nom.focus(); nom.selectionStart = nom.selectionEnd = (a + sep + x).length; luego() }
    const ruta = (r, t, fn) => el('div', { className: 'cru' }, el('span', { html: ic('folder') }), el('span', { className: 'crt', title: r, textContent: t }), boton('Cambiar', '', fn))
    const texto = el('input', { type: 'text', value: m.texto, maxLength: 80, placeholder: 'Tu nombre o tu web', 'aria-label': 'Texto de la marca', oninput: () => { m.texto = texto.value; luego() } })
    const n = q.dentro.fotos, caj = n ? el('label', { className: 'cck' }, el('input', { type: 'checkbox', checked: q.todas, onchange: x => { q.todas = x.target.checked } }), el('span', { textContent: q.id ? `Hacer otra vez ${n === 1 ? 'la que ya hay' : `las ${num(n)} que ya hay`} dentro` : `Hacer también ${n === 1 ? 'la foto que ya hay' : `las ${num(n)} fotos que ya hay`} dentro` })) : null
    const izq = el('div', { className: 'cfo' },
      el('h1', { textContent: q.id ? 'Cambiar esta carpeta' : 'Cómo las quieres' }),
      grupo('Carpeta donde metes las fotos', ruta(q.carpeta, q.carpeta, async () => { const x = await elegir(); if (x) { q.carpeta = x.c; q.dentro = x.d; formulario() } })),
      grupo('Tamaño', uno(TAMANOS, medida(R), v => { R.tam = v ? { modo: 'largo', v } : { modo: 'no', v: 0 }; R.salida.calidad = v ? 85 : 92 }, 't')),
      grupo('Tu marca', uno([['no', 'Sin marca'], ['texto', 'Un texto'], ['imagen', 'Tu logo']], m.tipo, async v => { if (v !== 'imagen' || m.ruta) { m.tipo = v; return } const l = await sistema('elegirLogo'); if (l) { m.ruta = l; m.tipo = 'imagen'; formulario() } }, 'm'),
        m.tipo === 'texto' ? texto : m.tipo === 'imagen' ? boton('Elegir otro logo', 'image', async () => { const l = await sistema('elegirLogo'); if (l) { m.ruta = l; formulario() } }) : null,
        m.tipo !== 'no' ? el('div', { className: 'cma' }, el('div', { className: 'cpo', role: 'radiogroup', 'aria-label': 'Dónde va' }, ...SITIOS.map((t, i) => { const b = el('button', { type: 'button', role: 'radio', title: t, 'aria-label': t, 'aria-checked': String(m.pos === i), className: m.pos === i ? 'on' : '', onclick: cambia(() => { m.pos = i }) }); b.dataset.k = 'p' + i; return b })), el('div', {}, mando('Tamaño', m.tam, 5, 90, v => { m.tam = v }), mando('Fuerza', m.op, 10, 100, v => { m.op = v }), m.tipo === 'texto' ? lin('Color', el('input', { type: 'color', value: m.color, 'aria-label': 'Color de la marca', oninput: x => { m.color = x.target.value; luego() } })) : null)) : null),
      grupo('Nombre', nom, el('div', { className: 'chi' }, el('small', { textContent: 'Añadir:' }), ...[['{nombre}', 'Nombre que trae'], ['{n}', 'Número'], ['{fecha}', 'Fecha de la foto']].map(([k, t]) => el('button', { type: 'button', textContent: t, onclick: () => mete(k) })))),
      grupo('Formato', uno([['igual', 'El que trae', 'iPhone, en JPG'], ['jpg', 'JPG', 'Vale para todo'], ['webp', 'WebP', 'Para webs']], R.salida.formato, v => { R.salida.formato = v }, 'f')),
      grupo('Dónde salen', ruta(q.destino || '', q.destino || '«Listas», dentro de la misma carpeta', async () => { const c = await sistema('elegirCarpeta', 'Dónde guardar las fotos listas'); if (c) { q.destino = c; formulario() } }), q.destino ? el('button', { type: 'button', className: 'lnk', textContent: 'Volver a «Listas»', onclick: cambia(() => { q.destino = null }) }) : null))
    const guarda = async () => {
      if (m.tipo === 'texto' && !m.texto.trim()) { texto.focus(); return toast('Escribe el texto de tu marca o elige «Sin marca».') }
      if (!R.nombre.trim()) R.nombre = '{nombre}'; const { dentro, todas, ...regla } = q; e = await sistema('guardar', { regla, todas }); cierraTaller(); lista(); toast(regla.id ? 'Cambios guardados' : `Listo. Mete fotos en «${base(regla.carpeta)}» y saldrán solas.`)
    }
    caja.replaceChildren(el('div', { className: 'ced' }, el('section', { className: 'panel ciz' }, izq, el('footer', {}, caj, el('div', {}, boton('Cancelar', '', vuelve), boton(q.id ? 'Guardar' : 'Ponerla en marcha', q.id ? 'check' : 'play', guarda, 'pri')))), el('section', { className: 'panel cde' }, el('h2', { textContent: 'Así saldrán' }), muestra, p('Tus fotos no se tocan. En las copias se quita el sitio donde se hicieron.', 'pie'))))
    izq.scrollTop = arriba; if (foco) caja.querySelector(`[data-k="${foco}"]`)?.focus({ preventScroll: true }); luego()
  }

  lista()
  return {
    accion: seguro(async a => { if (a === 'nueva' && !q) await nueva() }),
    volver: seguro(async () => { if (!q) { e = await sistema('estado'); refresca() } }),
    cerrar: () => { vivo = false; cierraTaller(); removeEventListener('pointerdown', baja, true); removeEventListener('pointerup', sube, true); removeEventListener('pointercancel', sube, true) }
  }
}
