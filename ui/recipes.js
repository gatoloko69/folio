/* Recetas: varios pasos seguidos sobre uno o muchos archivos. El orden es siempre el que da buen resultado */
import { el, ic, S, call, engine, modal, ask, busy, toast, fail, base, stem, size, withPassword } from './core.js'
import { matchFont } from './editor.js'
let app; export const bind = a => { app = a }
const again = fn => (...a) => Promise.resolve(fn(...a)).catch(fail)
const sel = (o, v) => { const s = el('select', {}, ...o.map(([a, b]) => el('option', { value: a, textContent: b }))); if (v !== undefined) s.value = v; return s }
const FMT = [['{n}', '1'], ['Página {n}', 'Página 1'], ['{n} de {t}', '1 de 10'], ['Página {n} de {t}', 'Página 1 de 10']], PLACE = [['b-c', 'Abajo en el centro'], ['b-r', 'Abajo a la derecha'], ['b-l', 'Abajo a la izquierda'], ['t-r', 'Arriba a la derecha'], ['t-c', 'Arriba en el centro']]
const STEPS = [
  { k: 'merge', icon: 'combine', t: 'Unir todos los archivos en uno', s: 'unir' },
  { k: 'ocr', icon: 'scan-text', t: 'Reconocer el texto de los escaneos', s: 'reconocer texto' },
  { k: 'water', icon: 'stamp', t: 'Poner marca de agua', s: 'marca de agua', opt: o => { const i = el('input', { type: 'text', value: o.text ?? 'BORRADOR', 'aria-label': 'Texto de la marca de agua' }); return [[i], () => ({ text: i.value.trim() || 'BORRADOR' })] } },
  { k: 'numbers', icon: 'hash', t: 'Numerar las páginas', s: 'numerar', opt: o => { const f = sel(FMT, o.format ?? 'Página {n} de {t}'), p = sel(PLACE, o.pos ?? 'b-c'); f.ariaLabel = 'Formato del número'; p.ariaLabel = 'Posición del número'; return [[f, p], () => ({ format: f.value, pos: p.value })] } },
  { k: 'flatten', icon: 'layers', t: 'Aplanar comentarios y formularios', s: 'aplanar' },
  { k: 'compress', icon: 'shrink', t: 'Comprimir', s: 'comprimir', opt: o => { const l = sel([['low', 'Ligera'], ['mid', 'Recomendada'], ['high', 'Máxima']], o.level ?? 'mid'); l.ariaLabel = 'Compresión'; return [[l], () => ({ level: l.value })] } },
  { k: 'protect', icon: 'lock', t: 'Proteger con contraseña', s: 'proteger', note: 'Te la pide cada vez. Nunca se guarda.' }
]
const START = [{ id: 'enviar', name: 'Listo para enviar', steps: { merge: {}, numbers: { format: 'Página {n} de {t}', pos: 'b-c' }, compress: { level: 'mid' } } }, { id: 'borrador', name: 'Borrador', steps: { water: { text: 'BORRADOR' } } }]
export const init = l => { S.recipes = Array.isArray(l) ? l.filter(r => r?.name && r.steps) : START }
const store = () => call('store', 'recetas', S.recipes)
export const recipeText = r => { const s = STEPS.filter(x => r.steps[x.k]).map(x => x.s).join(', '); return s[0].toUpperCase() + s.slice(1) }
export function recipes(files) {
  const row = r => el('div', { className: 'tl2' }, el('button', { className: 'go', html: ic('zap'), onclick: again(() => { close(); return recipe(r, files) }) }, el('span', {}, el('b', { textContent: r.name }), el('small', { textContent: recipeText(r) }))),
    el('button', { className: 'mini', title: 'Cambiar esta receta', html: ic('pencil'), onclick: () => { close(); edit(r, files) } }), el('button', { className: 'mini', title: 'Borrar esta receta', html: ic('trash-2'), onclick: again(async () => { close(); if (await ask('¿Borrar esta receta?', `«${r.name}» dejará de estar en la lista. Tus archivos no cambian.`, [{ label: 'Cancelar' }, { label: 'Borrar', value: 1, cls: 'red' }])) { S.recipes = S.recipes.filter(x => x !== r); await store() } recipes(files) }) }))
  const close = modal({ title: 'Recetas', width: 540, body: el('div', {}, el('p', { textContent: S.recipes.length ? 'Pasos guardados que se repiten con un clic. Tus archivos originales no cambian.' : 'Todavía no tienes ninguna. Crea una con los pasos que siempre repites.' }), el('div', { className: 'tls' }, ...S.recipes.map(row))), buttons: [{ label: 'Nueva receta', cls: 'pri', fn: c => { c(); edit(null, files) } }] })
}
function edit(r, files) {
  const name = el('input', { type: 'text', value: r?.name || '', placeholder: 'Por ejemplo, Facturas del mes', maxLength: 60 }), err = el('p', { className: 'err', hidden: true }), get = []
  const rows = STEPS.map(s => {
    const c = el('input', { type: 'checkbox', className: 'sw', checked: !!r?.steps[s.k] }), [els, read] = s.opt ? s.opt(r?.steps[s.k] || {}) : [[], () => ({})], o = els.length || s.note ? el('div', { className: 'so', hidden: !c.checked }, ...els, s.note ? el('small', { textContent: s.note }) : null) : null
    c.onchange = () => { if (o) o.hidden = !c.checked }; get.push([s.k, c, read]); return el('div', { className: 'st' }, el('label', { html: ic(s.icon) }, el('span', { textContent: s.t }), c), o)
  })
  modal({ title: r ? 'Cambiar receta' : 'Nueva receta', width: 520, onclose: () => {}, body: el('div', {}, el('div', { className: 'fd' }, el('label', { textContent: 'Nombre' }), name), el('div', { className: 'steps' }, ...rows), err), buttons: [{ label: 'Cancelar', fn: c => { c(); recipes(files) } }, { label: 'Guardar receta', cls: 'pri', fn: async c => {
    const steps = Object.fromEntries(get.filter(x => x[1].checked).map(([k, , read]) => [k, read()])), n = name.value.trim(), say = m => { err.textContent = m; err.hidden = false }
    if (!n) return say('Ponle un nombre a la receta.'); if (!Object.keys(steps).length) return say('Activa al menos un paso.')
    const x = { id: r?.id || crypto.randomUUID(), name: n, steps }; S.recipes = r ? S.recipes.map(y => y === r ? x : y) : [...S.recipes, x]
    try { await store(); c(); recipes(files) } catch (e) { say(e.message) }
  } }] })
}
const newPass = () => new Promise(ok => {
  const a = el('input', { type: 'password' }), b = el('input', { type: 'password' }), err = el('p', { className: 'err', hidden: true })
  modal({ title: 'Contraseña para el resultado', width: 460, onclose: ok, body: el('div', {}, el('div', { className: 'fd' }, el('label', { textContent: 'Contraseña' }), a), el('div', { className: 'fd' }, el('label', { textContent: 'Repítela' }), b, el('small', { textContent: 'Si la olvidas, no hay forma de recuperar el archivo.' })), err), buttons: [{ label: 'Cancelar' }, { label: 'Continuar', cls: 'pri', fn: c => { const m = !a.value ? 'Escribe la contraseña.' : a.value !== b.value ? 'Las dos contraseñas no coinciden.' : /[,=]/.test(a.value) ? 'La contraseña no puede llevar comas ni el signo igual.' : ''; if (m) { err.textContent = m; err.hidden = false } else c(a.value) } }] })
})
/** Abre cualquier archivo como PDF independiente */
export async function load(f) {
  const pdf = /\.(docx?|odt|rtf|txt|xlsx?|pptx?)$/i.test(f) ? (await call('office', f)).path : f
  return withPassword(f, password => engine('open', { path: pdf, password }))
}
export async function recipe(r, files) {
  if (!files) {
    const t = S.cur && !['cmp', 'mod'].includes(S.cur.kind) ? S.cur : null
    if (t && !r.steps.merge) { const v = await ask(r.name, '¿A qué archivos se la aplico?', [{ label: 'Elegir archivos', value: 'f' }, { label: 'Al que tengo abierto', value: 't', cls: 'pri' }]); if (!v) return; if (v === 't') files = [t] }
    if (!files) files = await call('pick', { kind: 'any', multi: true })
  }
  if (!files.length) return; const s = r.steps, one = s.merge || files.length === 1, name = f => f.path && f.name ? stem(f.name) : f.name ? stem(f.name) : stem(f)
  const pass = s.protect ? await newPass() : null; if (s.protect && !pass) return
  const suffix = r.suffix || ' - ' + r.name.replace(/[<>:"/\\|?*]/g, ' ').trim(); let out, dir
  if (one) { out = await call('saveAs', { kind: 'pdf', name: (s.merge && files.length > 1 ? r.name.replace(/[<>:"/\\|?*]/g, ' ') : name(files[0]) + suffix) + '.pdf' }); if (!out) return } else { dir = await call('pickDir'); if (!dir) return }
  const ids = new Set(), take = i => { ids.add(i.id); return i.id }, drop = id => { ids.delete(id); return engine('close', { id }) }, bad = [], done = []; let before = 0, after = 0
  const openAny = async f => take(typeof f === 'string' ? await load(f) || (() => { throw Object.assign(new Error('Sin la contraseña no se puede abrir.'), { user: true }) })() : f.kind === 'doc' || f.kind === 'sheet' ? await engine('openBytes', { bytes: await app.docToPdf(f), name: 'x.pdf' }) : await engine('unlock', { src: { id: f.id } }))
  const work = async (id, path, src) => {
    if (s.ocr) { const h = await engine('hasText', { id }), pages = h.map((x, i) => x ? -1 : i).filter(i => i >= 0); if (pages.length) await call('ocr', { id, pages }) }
    const font = matchFont('Arial').files
    if (s.water) await engine('watermark', { id, text: s.water.text, size: Math.max(28, Math.min(96, 620 / Math.max(5, s.water.text.length))), color: [0.7, 0.15, 0.12], opacity: 0.2, angle: 45, pages: '', font: font.b || font.r })
    if (s.numbers) await engine('numbers', { id, ...s.numbers, from: 1, size: 10, pages: '', color: [0, 0, 0], font: font.r })
    if (s.flatten) await engine('flatten', { id })
    if (s.compress) { const c = await engine('compress', { src: { id }, level: s.compress.level }); if (!c.same) { await drop(id); id = take(c) } }
    if (!path) path = await engine('freeName', { dir, base: name(src) + suffix, ext: '.pdf' })
    const w = pass ? await engine('protect', { src: { id }, password: pass, canPrint: true, canCopy: true, canEdit: true, path }) : await engine('save', { id, path }); await drop(id); done.push(w); after += w.size
  }
  try {
    if (s.merge && files.length > 1) await busy('Aplicando «' + r.name + '»', async () => { const l = []; for (const f of files) l.push({ id: await openAny(f), name: name(f) }); const id = take(await engine('merge', { files: l })); for (const x of l) await drop(x.id); await work(id, out) })
    else for (const [i, f] of files.entries()) try { await busy(files.length > 1 ? `Archivo ${i + 1} de ${files.length}: ${name(f)}` : 'Aplicando «' + r.name + '»', async () => work(await openAny(f), one ? out : null, f)) } catch (e) { if (files.length === 1) throw e; console.error(e); bad.push(`${name(f)}: ${e.message}`) }
  } finally { for (const id of ids) await engine('close', { id }).catch(() => {}) }
  if (bad.length) modal({ title: done.length ? `${done.length} hechos y ${bad.length} sin hacer` : 'No se ha podido hacer ninguno', width: 560, body: el('ul', { className: 'bad' }, ...bad.map(b => el('li', { textContent: b }))), buttons: [{ label: 'Entendido', cls: 'pri' }] })
  if (done.length) toast(done.length === 1 ? `Guardado: ${base(done[0].path)} (${size(after)})` : `Se han creado ${done.length} archivos.`, done.length === 1 && !pass ? { action: 'Abrir', fn: () => app.openFiles([done[0].path]).catch(fail) } : { action: 'Abrir carpeta', fn: () => call('reveal', done[0].path) })
}
