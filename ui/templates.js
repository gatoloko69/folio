/* Plantillas con huecos: {cliente}, {fecha}, {forma de pago: Bizum / Transferencia} */
import { el, ic, S, call, engine, modal, ask, busy, toast, fail, stem } from './core.js'
let app; export const bind = a => { app = a }
const again = fn => (...a) => Promise.resolve(fn(...a)).catch(fail)
const longDate = d => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
const HELP = 'Escribe cada hueco entre llaves, por ejemplo {cliente} o {forma de pago: Bizum / Transferencia}.'
export async function templates() {
  const names = await call('tplList')
  const row = n => el('div', { className: 'tl2' }, el('button', { className: 'go', html: ic('layout-template'), title: 'Rellenar', onclick: again(() => { close(); return template(n) }) }, el('b', { textContent: n })),
    el('button', { className: 'mini', title: 'Cambiar esta plantilla', html: ic('pencil'), onclick: again(async () => { close(); const t = await call('tplOpen', n); await app.addDoc(t.bytes, n + ' (plantilla).docx', t.path, false, { tpl: n }); toast(HELP, { ms: 9000 }) }) }),
    el('button', { className: 'mini', title: 'Borrar esta plantilla', html: ic('trash-2'), onclick: again(async () => { close(); if (await ask('¿Borrar esta plantilla?', `«${n}» dejará de estar en la lista. Los documentos que ya creaste con ella no cambian.`, [{ label: 'Cancelar' }, { label: 'Borrar', value: 1, cls: 'red' }])) await call('tplDrop', n); return templates() }) }))
  const close = modal({ title: 'Plantillas de documentos', width: 540, body: el('div', {}, el('p', { textContent: names.length ? 'Elige una y rellena los huecos.' : 'Todavía no tienes ninguna. ' + HELP }), el('div', { className: 'tls' }, ...names.map(row))),
    buttons: [...(S.cur?.kind === 'doc' && !S.cur.tpl ? [{ label: 'Usar el documento abierto', fn: c => { c(); docTemplate() } }] : []), { label: 'Añadir desde un Word', cls: 'pri', fn: async c => { try { const [f] = await call('pick', { kind: 'word' }); if (!f) return; c(); await saveAs(await call('docOpen', f), stem(f)) } catch (e) { fail(e) } } }] })
}
async function saveAs(bytes, name) {
  const i = el('input', { type: 'text', value: name, maxLength: 80 }), err = el('p', { className: 'err', hidden: true })
  modal({ title: 'Guardar como plantilla', width: 460, body: el('div', {}, el('p', { textContent: HELP }), el('div', { className: 'fd' }, el('label', { textContent: 'Nombre' }), i), err), buttons: [{ label: 'Cancelar' }, { label: 'Guardar', cls: 'pri', fn: async c => {
    const n = i.value.trim(), say = m => { err.textContent = m; err.hidden = false }; if (!n) return say('Ponle un nombre a la plantilla.')
    try {
      if ((await call('tplList')).some(x => x.toLowerCase() === n.toLowerCase()) && i.sure !== n) { i.sure = n; return say('Ya hay una con ese nombre. Pulsa Guardar otra vez para reemplazarla.') }
      const holes = await call('tplSave', n, bytes); c(); toast(holes ? `Plantilla guardada con ${holes} ${holes === 1 ? 'hueco' : 'huecos'}.` : 'Plantilla guardada, pero no tiene huecos. ' + HELP, { ms: 8000, action: holes ? 'Rellenar' : 'Ver plantillas', fn: again(() => holes ? template(n) : templates()) })
    } catch (e) { say(e.message) }
  } }] })
}
export const docTemplate = again(async () => saveAs(await app.docBytes(), stem(S.cur.name)))
export async function template(name) {
  const list = await call('tplFields', name); if (!list.length) return toast(`«${name}» no tiene huecos. ${HELP}`, { ms: 9000 })
  const get = [], body = el('div', { className: 'tform' })
  for (const f of list) {
    const label = f.name[0].toUpperCase() + f.name.slice(1), mine = /^mis? /.test(f.key); let i, read = () => i.value.trim()
    if (f.options) i = el('select', {}, ...f.options.map(o => el('option', { value: o, textContent: o })))
    else if (/^fecha\b/.test(f.key)) { i = el('input', { type: 'date', value: f.key === 'fecha' ? iso(new Date()) : '' }); read = () => i.value ? longDate(new Date(i.value + 'T12:00')) : '' }
    else if (/^(descripci[oó]n|detalle|notas?|observaciones|conceptos?|plazos de pago)/.test(f.key)) i = el('textarea', { rows: 3 })
    else i = el('input', { type: 'text' })
    if (mine && S.mine[f.key]) i.value = S.mine[f.key]
    if (/^(precio|importe|total|coste)/.test(f.key)) i.addEventListener('blur', () => { const t = i.value.trim().replace(/\s?€$/, ''), v = /^\d+([.,]\d{1,2})?$/.test(t) ? +t.replace(',', '.') : /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t) ? +t.replace(/\./g, '').replace(',', '.') : null; if (v !== null) i.value = v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €' })
    i.setAttribute('aria-label', label); body.append(el('div', { className: 'fd' }, el('label', { textContent: label }), i)); get.push([f, read, mine])
  }
  const warn = el('p', { className: 'err', hidden: true }); let sure = ''
  const go = pdf => async close => {
    const v = {}, empty = []; for (const [f, read, mine] of get) { const x = read(); v[f.key] = x || '__________'; if (!x) empty.push(f.name); if (mine && x) S.mine[f.key] = x }
    const k = empty.join(); if (empty.length && sure !== k) { sure = k; warn.textContent = `Sin rellenar: ${empty.join(', ')}. Pulsa otra vez para dejar una línea en su sitio.`; warn.hidden = false; return }
    try {
      call('store', 'misdatos', S.mine); const who = v.cliente && v.cliente !== '__________' ? ' - ' + v.cliente.split('\n')[0].slice(0, 50) : '', file = (name + who).replace(/[<>:"/\\|?*]/g, ' ').trim(), b = await call('tplFill', name, v); close()
      if (pdf) await app.addTab(await busy('Creando el PDF', async () => engine('openBytes', { bytes: await call('docPdf', b, file), name: 'x.pdf' })), file + '.pdf', null, true); else await app.addDoc(b, file + '.docx', null, true)
    } catch (e) { warn.textContent = e.message; warn.hidden = false; if (!body.isConnected) fail(e) }
  }
  modal({ title: name, width: 600, body: el('div', {}, get.some(x => x[2]) ? el('p', { textContent: 'Lo que empieza por «Mi» se recuerda en este ordenador para la próxima vez.' }) : null, body, warn), buttons: [{ label: 'Crear documento de Word', fn: go(false) }, { label: 'Crear PDF', cls: 'pri', fn: go(true) }] })
}
