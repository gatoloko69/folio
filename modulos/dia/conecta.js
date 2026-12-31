/* «Conectar mi móvil»: la línea de Ajustes, el código y el tema del móvil */
import { qr, trazo } from './qr.js'
import { PRESETS, fromPreset, clean, receta } from '../../ui/temas.js'
const hace = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} ${m === 1 ? 'minuto' : 'minutos'}` : m < 1440 ? `hace ${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? 'hora' : 'horas'}` : `hace ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? 'día' : 'días'}` }
export function panelMovil(f, bien) {
  const { el, sistema, modal, ask, toast } = f; let E = { si: false }, pintaE = () => {}; const pon = x => { E = x; pintaE() }
  sistema('movil').then(pon).catch(() => {}); f.al('movil', pon)
  const dicho = () => !E.si ? 'Lleva tus citas, notas y hábitos en el móvil, y avisa también con el portátil apagado.' : E.error ? E.error : E.vez ? `Conectado. Al día ${hace(E.vez)}.` : 'Conectado.'
  const dibujo = u => { const m = qr(u), n = m.length + 8; return el('div', { className: 'qr', role: 'img', 'aria-label': 'Código para el móvil', html: `<svg viewBox="-4 -4 ${n} ${n}" shape-rendering="crispEdges"><path d="${trazo(m)}"/></svg>` }) }
  async function codigo() {
    const u = await sistema('codigo'), copia = el('button', { className: 'lnk', textContent: '¿La cámara no lo lee? Copiar el enlace', onclick: bien(async () => { await navigator.clipboard.writeText(u); toast('Copiado. Pégalo en el móvil, en Chrome o en Safari. No se lo mandes a nadie.') }) }), s = el('p', { className: 'sub' })
    pintaE = () => { s.textContent = dicho(); s.classList.toggle('mal', !!E.error) }; pintaE()
    modal({ title: 'Conectar mi móvil', width: 640, onclose: () => { pintaE = () => {} }, body: el('div', { className: 'dia-ficha' }, el('div', { className: 'mov' }, dibujo(u), el('ol', {}, ...['Abre la cámara del móvil y apunta al código. Si pregunta, ábrelo con Chrome.', 'Pulsa «Añadir» para ponerla en tu pantalla de inicio.', 'Pulsa «Permitir» para recibir los avisos.', 'En un iPhone, ábrelo con Safari y sigue los pasos que salen.'].map(x => el('li', { textContent: x })))), s, el('p', { className: 'sub', textContent: 'El código lleva la llave de tus datos: no se lo enseñes a nadie. Si pierdes el móvil, pulsa «Desconectar».' }), copia),
      buttons: [{ label: 'Desconectar', cls: 'izq', fn: bien(async c => { if (await ask('¿Desconectar el móvil?', 'El buzón se vacía y Mi día se borra del móvil en cuanto tenga conexión. Aquí se queda todo. Lo que hayas cambiado en el móvil sin cobertura, y no haya llegado, se pierde.', [{ label: 'Cancelar' }, { label: 'Desconectar', cls: 'pri', value: 'si' }]) !== 'si') return; pon(await f.busy('Desconectando…', () => sistema('desconecta'))); c(); toast('Móvil desconectado') }) }, { label: 'Listo', cls: 'pri' }] })
  }
  function empieza() {
    const u = el('input', { type: 'text', placeholder: 'folio-movil.tu-nombre.workers.dev', spellcheck: false, maxLength: 300 }), m = el('p', { className: 'sub', role: 'alert' })
    modal({ title: 'Conectar mi móvil', width: 540, body: el('div', { className: 'dia-ficha' }, el('p', { textContent: 'Folio y el móvil se pasan los cambios por un buzón tuyo en internet. Todo va cerrado con una llave que solo tienen ellos dos: el buzón no puede leerlo. Solo sabe a qué horas tiene que avisarte.' }), el('p', { className: 'sub', textContent: 'De Word, Excel y PDF no sale nada.' }), el('label', { className: 'cam' }, el('span', { textContent: 'Dirección de tu buzón en Cloudflare' }), u), m),
      buttons: [{ label: 'Cancelar' }, { label: 'Conectar', cls: 'pri', fn: async c => { if (!u.value.trim()) return u.focus(); m.classList.remove('mal'); m.textContent = 'Conectando…'; try { pon(await sistema('conecta', { url: u.value })); c(); await codigo() } catch (e) { m.classList.add('mal'); m.textContent = e.message.replace(/^.*?Error: /, '') } } }] })
  }
  return {
    linea: () => { const p = el('span', { className: 'sub' }), b = el('button', { className: 'btn', type: 'button', onclick: bien(() => E.si ? codigo() : empieza()) }); pintaE = () => { p.textContent = dicho(); p.classList.toggle('mal', !!E.error); b.textContent = E.si ? 'Ver el código' : 'Conectar mi móvil' }; pintaE(); if (E.si) sistema('alDia').then(pon).catch(() => {}); return el('div', { className: 'mvl' }, p, b) },
    /** El tema del móvil: el de Folio o uno suyo. Los detalles se retocan en el propio móvil */
    aspecto() {
      if (!E.si) return null; const mios = E.mias || [], l = [...PRESETS.map(p => receta(fromPreset(p, clean({})))), ...mios], a = E.aspecto, ya = a ? l.findIndex(t => JSON.stringify(t) === JSON.stringify(a)) : -1; if (a && ya < 0) l.push(a)
      const s = el('select', {}, el('option', { value: '', textContent: 'El mismo que Folio' }), ...l.map((t, i) => el('option', { value: i, textContent: a && ya < 0 && i === l.length - 1 ? `${t.name}, retocado en el móvil` : t.name }))); s.value = a ? String(ya < 0 ? l.length - 1 : ya) : ''
      s.onchange = bien(async () => { pon(await sistema('aspecto', s.value === '' ? null : l[+s.value])); toast('Tema del móvil cambiado') }); return el('label', { className: 'cam' }, el('span', { textContent: 'Tema del móvil' }), s)
    }
  }
}
