/* Menús, buscador de acciones y qué hacer al soltar varios archivos */
import { $, el, ic, S, call, modal, base, fail } from './core.js'
import { TOOLS, runTool, use } from './tools.js'
import { cheatSheet } from './cheat.js'
import * as Th from './theme.js'
import { badge } from './home.js'
let app; export const bind = a => { app = a }
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/* ---------- menú desplegable ---------- */
let open
export function closeMenu() { if (!open) return; const o = open; open = null; o.box.remove(); o.btn.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', o.out, true); removeEventListener('keydown', o.key, true); removeEventListener('blur', closeMenu) }
export function menu(btn, items) {
  if (open?.btn === btn) return closeMenu(); closeMenu()
  const box = el('div', { className: 'menu', role: 'menu' }, ...items.map(i => el('button', { role: 'menuitem', html: ic(i.icon) + '<span></span>', title: i.d || '', onclick: () => { closeMenu(); Promise.resolve(i.run()).catch(fail) } }))); items.forEach((i, n) => { box.children[n].lastChild.textContent = i.t })
  document.body.append(box); const r = btn.getBoundingClientRect(), z = innerWidth / document.documentElement.clientWidth || 1
  Object.assign(box.style, { left: Math.max(8, Math.min(r.left / z, innerWidth - box.offsetWidth - 10)) + 'px', top: (r.bottom + 5 + box.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - 5 - box.offsetHeight) : r.bottom + 5) + 'px' }) // abajo del todo no cabe: se abre hacia arriba
  const out = e => { if (!box.contains(e.target) && !btn.contains(e.target)) closeMenu() }, key = e => {
    const l = [...box.children], n = l.indexOf(document.activeElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); btn.focus() } else if (e.key === 'Tab') closeMenu()
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); l[e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (n + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus() }
  }
  btn.setAttribute('aria-expanded', 'true'); open = { btn, box, out, key }; addEventListener('pointerdown', out, true); addEventListener('keydown', key, true); addEventListener('blur', closeMenu); box.firstChild?.focus({ focusVisible: false })
}
/* ---------- buscador de acciones ---------- */
const WORDS = {
  merge: 'juntar combinar pegar fusionar', split: 'separar partir cortar sacar paginas', compress: 'reducir achicar peso tamano pesa mucho correo megas', arrange: 'mover girar rotar borrar eliminar quitar hoja pagina', word: 'convertir pasar docx', office: 'convertir pasar excel powerpoint docx', excel: 'convertir tabla xlsx', toimg: 'convertir foto imagen png', fromimg: 'convertir foto imagen escaneo png', papel: 'papeles escanear escaner documento recibo factura ticket tique justificante sombra enderezar recto movil camara',
  ximg: 'sacar fotos', totxt: 'copiar sacar txt', edit: 'corregir cambiar modificar escribir', ocr: 'escaneo escaneado leer copiar', water: 'sello borrador logo', numbers: 'numero pagina', crop: 'cortar bordes', sign: 'firma rubrica', cert: 'firma digital electronica autofirma fnmt dni dnie certificado', protect: 'poner clave cifrar bloquear', unlock: 'quitar clave desbloquear desproteger', redact: 'tachar ocultar tapar borrar datos', flatten: 'fijar bloquear formulario', meta: 'titulo autor metadatos',
  newsheet: 'crear excel calculo tabla cuentas', sheettpl: 'modelo hechas', xpivot: 'tabla dinamica agrupar totales', xclean: 'duplicados repetidos espacios vacias arreglar', xchart: 'grafica barras tarta linea', xfx: 'funcion sumar buscarv calcular iva', xreview: 'errores fallos comprobar', xgoal: 'cuanto necesito precio ganar', xcross: 'buscarv traer datos', xcompare: 'diferencias cambios', xjoin: 'combinar', xsplit: 'separar partir', xpdf: 'convertir exportar', xcsv: 'convertir exportar',
  newdoc: 'crear escribir blanco hoja', opendoc: 'docx', pdfdoc: 'reescribir convertir', templ: 'contrato presupuesto recibo modelo formulario rellenar huecos', recipe: 'automatico repetir pasos lote varios cadena', compare: 'diferencias cambios versiones contrato'
}
function actions() {
  const t = S.cur, pdf = t?.info, doc = t?.kind === 'doc', L = [], A = (icon, title, run, k = '', sc = '', d = '') => L.push({ icon, t: title, run, k, sc, d })
  if (pdf || doc || t?.kind === 'sheet') { A('save', 'Guardar', () => app.save(), '', 'Ctrl+S'); A('save', 'Guardar como', () => app.save(true), 'copia otro nombre', 'Ctrl+Mayús+S'); A('printer', 'Imprimir', app.print, 'papel impresora', 'Ctrl+P'); A('search', 'Buscar en el documento', app.find, 'encontrar palabra', 'Ctrl+F'); A('undo-2', 'Deshacer', () => app.history('undo'), 'atras', 'Ctrl+Z'); A('redo-2', 'Rehacer', () => app.history('redo'), 'adelante', 'Ctrl+Y') }
  if (doc) { A('file-down', 'Guardar como PDF', app.docPdf, 'exportar convertir'); A('file-pen-line', 'Pasar a PDF y corregir', app.docTab, 'convertir'); A('settings-2', 'Página: tamaño y márgenes', app.page, 'horizontal vertical a4 a3 orientacion'); A('separator-horizontal', 'Salto de página', app.breakPage, 'nueva hoja', 'Ctrl+Intro'); A('layout-template', 'Guardar este documento como plantilla', app.docTemplate, 'modelo huecos') }
  if (pdf) for (const [m, l, i] of [['leer', 'Leer', 'file-text'], ['editar', 'Editar', 'type'], ['comentar', 'Comentar', 'highlighter'], ['paginas', 'Páginas', 'layers']]) if (S.mode !== m) A(i, 'Ir a ' + l, () => app.mode(m), m === 'comentar' ? 'subrayar resaltar nota' : '')
  for (const x of TOOLS) L.push({ icon: x.icon, t: x.t, d: x.d, k: (WORDS[x.key] || '') + (['Organizar', 'Convertir', 'Editar', 'Seguridad'].includes(x.g) ? ' pdf' : ''), run: () => runTool(x.key), n: S.uses[x.key] || 0 })
  for (const m of S.mods.filter(m => m.dentro !== 'pdf')) { L.push({ icon: m.icono, t: m.nombre, d: m.descripcion, k: 'modulo ' + (m.palabras || ''), run: () => app.modulo(m.id) }); for (const a of m.acciones || []) L.push({ icon: a.icono || m.icono, t: a.titulo, d: a.descripcion || m.nombre, k: a.palabras || '', far: t && t.id !== m.id ? 3 : 0, run: () => app.modulo(m.id, a.clave) }) }
  A('folder-open', 'Abrir archivo', () => app.openDialog(), 'pdf word foto', 'Ctrl+O')
  for (const r of S.recipes) L.push({ icon: 'zap', t: 'Receta: ' + r.name, k: 'automatico pasos', d: app.recipeText(r), run: () => app.recipe(r) })
  for (const n of S.templates || []) L.push({ icon: 'layout-template', t: 'Plantilla: ' + n, k: 'rellenar', d: 'Rellena los huecos y crea el documento.', run: () => app.template(n) })
  if (t) { A('x', 'Cerrar pestaña', () => app.close(t), '', 'Ctrl+W'); A('house', 'Ir al inicio', app.goHome) }
  for (const x of S.tabs) if (x !== t) A('file-text', 'Ir a la pestaña ' + x.name, () => app.show(x), 'abierto')
  for (const r of S.recents) if (!S.tabs.some(x => x.path === r.path)) L.push({ icon: 'history', t: base(r.path), d: r.path, k: 'reciente abrir', run: () => app.openFiles([r.path]), low: 1 })
  A('palette', 'Personalizar el aspecto', () => Th.toggle('temas'), 'tema color fondo transparencia letra', 'Ctrl+,'); A('keyboard', 'Chuleta de atajos', cheatSheet, 'teclas comandos ayuda', 'F1')
  A('moon', Th.nightOn(S.theme) ? 'Apagar el modo noche' : 'Encender el modo noche', () => Th.toggleNight(), 'vista ojos calida brillo descansar'); A('moon', 'Ajustar el modo noche y los descansos', () => Th.toggle('noche'), 'vista ojos horario brillo calida')
  for (const [v, l] of [['white', 'blanco'], ['cream', 'crema'], ['gray', 'gris'], ['dark', 'oscuro']]) if (S.theme.paper !== v) A('file-text', 'Folio ' + l, () => Th.setPaper(v), 'hoja papel pagina fondo color')
  A('moon', 'Modo oscuro', () => Th.setMode('dark'), 'noche negro tema'); A('sun', 'Modo claro', () => Th.setMode('light'), 'dia blanco tema')
  return L
}
const SKIP = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'de', 'del', 'a', 'al', 'en', 'con', 'mi', 'este', 'esta', 'y', 'lo', 'que', 'quiero', 'como'])
const near = (a, b) => { // una letra de más, de menos, cambiada o dos cruzadas
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++
  const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
}
export function rank(list, q) {
  const all = plain(q).split(/\s+/).filter(Boolean), ws = all.filter(w => !SKIP.has(w)), words = ws.length ? ws : all, use = words; if (!use.length) return list
  const score = (i, loose, use = words) => {
    const t = plain(i.t).split(/[^\p{L}\d]+/u), k = i.k.split(' '), d = plain(i.d || ''); let s = i.low || i.far || 0
    for (const w of use) { const p = l => l.some(x => x.startsWith(w) || (loose && w.length > 3 && (near(w, x) || near(w, x.slice(0, w.length))))); if (p(t)) s += t[0].startsWith(w) ? 0 : 1; else if (p(k)) s += 2; else if (d.includes(w)) s += 5; else return Infinity }
    return s - Math.min(0.9, (i.n || 0) / 10)
  }
  for (const loose of [false, true]) { const r = list.map(i => [score(i, loose), i]).filter(x => x[0] < Infinity).sort((a, b) => a[0] - b[0]); if (r.length) return r.map(x => x[1]) }
  // nada cumple todas las palabras: lo que cumpla más, avisando de que es aproximado
  const some = list.map(i => { const h = use.filter(w => w.length > 2 && score(i, false, [w]) < Infinity); return [h.length, h.length ? score(i, false, h) : 0, i] }).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  return Object.assign(some.slice(0, 6).map(x => x[2]), { near: true })
}
export const encuentra = q => rank(actions(), q)
let cmd, opening = false
export async function palette(first) {
  if (cmd || opening || !$('#modal').hidden) return; closeMenu(); opening = true
  // mientras se prepara, lo que se teclee se guarda para el buscador: si no, cada letra abriría otro
  let typed = typeof first === 'string' ? first : '', off = false, SHEETS
  const hear = e => { if (e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === 'Escape') off = true; else if (e.key === 'Backspace') typed = typed.slice(0, -1); else if (e.key.length === 1) typed += e.key; else return; e.preventDefault(); e.stopImmediatePropagation() }
  addEventListener('keydown', hear, true)
  try { await app.finish(); SHEETS = await call('sheetTpls').catch(() => []); S.templates = await call('tplList').catch(() => []) } finally { opening = false; removeEventListener('keydown', hear, true) }
  if (off) return
  const before = document.activeElement, all = [...actions(), ...SHEETS.map(n => ({ icon: 'table', t: 'Plantilla de Excel: ' + n, k: { 'Mi dinero': 'gastos ingresos presupuesto ahorro', 'Proyectos': 'negocio inversion beneficio', 'Clientes y cobros': 'facturas deben' }[n] || '', d: 'Abre una hoja nueva ya montada.', run: () => app.sheetFrom(n) }))]; let list = [], n = 0, found = null, turn = 0, late, moved = false
  const docs = S.mods.some(m => m.id === 'buscar'), ask = (fn, a) => call('modulo', 'buscar', fn, a); if (docs) ask('alDia').catch(e => console.error(e))
  const q = el('input', { type: 'text', placeholder: docs ? '¿Qué quieres hacer o encontrar?' : '¿Qué quieres hacer?', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'cl', 'aria-label': docs ? 'Buscar una acción o un documento' : 'Buscar una acción', spellcheck: false }), box = el('div', { id: 'cl', role: 'listbox' }), hint = el('p', { className: 'near', hidden: true, role: 'status', textContent: 'No hay nada exacto. Quizá buscas esto:' })
  const close = () => { clearTimeout(late); turn++; cmd.remove(); cmd = null; before?.focus?.(); if (['doc', 'sheet'].includes(S.cur?.kind)) app.docFocus() }
  const run = i => { close(); if (i) Promise.resolve().then(i.run).catch(fail) }
  const rows = () => [...box.querySelectorAll('button')], mark = () => { rows().forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-selected', i === n) }); rows()[n]?.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', list.length ? 'c' + n : '') }
  /* lo que pone dentro de los documentos llega un poco después, y se coloca sin mover lo que se esté señalando */
  const look = v => { clearTimeout(late); const t = ++turn; found = null; if (!docs || v.length < 3) return; late = setTimeout(async () => { const r = await ask('buscar', { q: v, max: 3 }).catch(e => { console.error(e); return null }); if (t !== turn || !r) return; const was = list[n]; found = { ...r, v }; draw(moved ? was : null) }, 130) }
  const docRows = () => {
    if (!found) return []; const { v, total, sinCarpetas } = found, more = t => ({ icon: 'search', t, d: 'Y elegir en qué carpetas busco.', run: () => app.modulo('buscar', { q: v }) })
    if (sinCarpetas) return [{ ...more(`Buscar «${v}» dentro de mis documentos`), d: 'Antes, elige en qué carpetas.' }]
    return [...found.docs.map(d => ({ kind: d.tipo, path: d.ruta, t: d.nombre, bits: d.trozo, d: d.carpeta, sc: d.celda ? 'Celda ' + d.celda : d.pagina ? 'Página ' + d.pagina : '', run: () => app.openAt(d) })), ...(total > 1 ? [more(`Ver los ${total.toLocaleString('es-ES')} documentos con «${v}»`)] : [])]
  }
  const draw = keep => {
    const v = q.value.trim(), m = /^(?:ir a )?(?:la )?(?:p[aá]g(?:ina)?\.? ?)?(\d{1,5})$/i.exec(v), pages = S.cur?.info?.pages.length
    const r = v ? rank(all, v) : null; list = r || [...all.filter(i => !i.low)].sort((a, b) => (b.n || 0) - (a.n || 0)); if (m && pages) list = [{ icon: 'arrow-right', t: `Ir a la página ${Math.min(pages, Math.max(1, +m[1]))}`, run: () => app.go(Math.min(pages, Math.max(1, +m[1])) - 1) }, ...list]; list = list.slice(0, 60)
    const D = docRows(), has = D.some(i => i.path), paths = new Set(D.map(i => i.path)), near = !!r?.near && list.length && list[0] === r[0]; if (has) list = list.filter(i => !(i.low && paths.has(i.d)))
    // si hay una acción que se llama así, va primero; si solo se parece, mandan los documentos
    const top = near && has ? [] : list.slice(0, 4), rest = list.slice(top.length), some = top.length + rest.length; if (D.length) list = [...top, ...D, ...rest]
    const at = keep ? list.findIndex(i => i === keep || (i.path && i.path === keep.path)) : -1; n = Math.max(0, at); const head = {}; if (has) { head[top.length] = 'En tus documentos'; if (top.length) head[0] = 'Acciones'; if (rest.length) head[top.length + D.length] = near ? 'Acciones parecidas' : 'Más acciones' }
    box.replaceChildren(...list.flatMap((i, k) => { const b = el('button', { id: 'c' + k, role: 'option', tabIndex: -1, title: i.path || '', html: i.kind ? badge(i.kind) : ic(i.icon), onclick: () => run(i), onpointermove: () => { if (n !== k) { n = k; moved = true; rows().forEach((x, j) => x.classList.toggle('on', j === k)) } } }, el('span', {}, el('b', { textContent: i.t }), i.bits?.length ? el('small', {}, ...i.bits.map(x => Array.isArray(x) ? el('mark', { textContent: x[0] }) : x)) : i.d ? el('small', { textContent: i.d }) : null), i.sc ? el('kbd', { textContent: i.sc }) : null); return head[k] ? [el('h4', { textContent: head[k], role: 'presentation' }), b] : [b] }))
    hint.hidden = !near || has; if (!some && !D.length) box.prepend(el('p', { textContent: found && !found.sinCarpetas ? 'No hay ninguna acción así, ni ningún documento donde lo ponga. Prueba con otra palabra.' : 'No hay ninguna acción así. Prueba con otra palabra, por ejemplo «unir», «firma» o «reducir».' })); mark()
  }
  cmd = el('div', { id: 'cmd', onpointerdown: e => { if (e.target === cmd) close() } }, el('div', { className: 'cb', role: 'dialog', 'aria-label': 'Buscar una acción' }, el('label', { html: ic('search') }, q), hint, box))
  q.oninput = () => { moved = false; look(q.value.trim()); draw() }
  q.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'k')) { e.preventDefault(); close() } else if (e.key === 'Enter') { e.preventDefault(); if (list[n]) run(list[n]) } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && list.length) { e.preventDefault(); n = (n + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; moved = true; mark() } else if (e.key === 'Tab') e.preventDefault() }
  document.body.append(cmd); q.value = typed; look(typed.trim()); draw(); q.focus()
}
export const paletteOpen = () => !!cmd
/* ---------- soltar varios archivos ---------- */
export function dropped(files) {
  if (!files.length) return; if (files.length < 2) return app.openFiles(files)
  const all = r => files.every(f => r.test(f)), img = /\.(jpe?g|png|gif|bmp|tiff?|webp)$/i, mix = /\.(pdf|jpe?g|png|gif|bmp|tiff?)$/i, xl = /\.(xlsx|xlsm|xls|ods|csv|tsv)$/i, any = /\.(pdf|docx?|odt|rtf|txt|xlsx?|pptx?|jpe?g|png|gif|bmp|tiff?)$/i, text = /\.(pdf|docx?|odt|rtf|txt)$/i, L = []
  const add = (icon, t, d, run) => L.push([icon, t, d, run])
  if (all(img)) add('images', 'Crear un PDF con las fotos', 'Una foto por página, en el orden que quieras.', () => runTool('fromimg', files))
  if (all(/\.(jpe?g|jfif|png|gif|bmp|webp|avif|hei[cf])$/i) && S.mods.some(m => m.id === 'imagenes')) add('image', 'Editarlas todas a la vez', 'Tamaño, peso, formato, marca de agua o nombre.', () => app.modulo('imagenes', { muchas: files }))
  if (all(mix) && !all(img)) add('combine', 'Unirlos en un solo PDF', 'Podrás cambiar el orden y elegir páginas.', () => runTool('merge', files))
  if (files.length === 2 && all(text)) add('columns-2', 'Comparar los dos', 'Lado a lado, con los cambios marcados.', () => app.compare(files))
  if (all(xl)) { add('combine', 'Unirlos en un solo Excel', 'En una tabla o en un libro con varias hojas.', () => app.sheet.join(files)); if (files.length === 2) add('columns-2', 'Comparar los dos', 'Lista los cambios y marca las celdas distintas.', () => app.sheet.compare(files)) }
  if (!all(/\.(jpe?g|jfif|png|gif|bmp|webp|avif|hei[cf])$/i) || !S.mods.some(m => m.id === 'imagenes')) add('files', 'Abrir cada uno', 'Una pestaña por archivo.', () => app.openFiles(files))
  if (all(any) && !all(xl)) { if (!all(img)) add('shrink', 'Comprimirlos', 'Guarda una copia más ligera de cada uno.', () => app.recipe({ name: 'Comprimir', suffix: ' comprimido', steps: { compress: { level: 'mid' } } }, files)); add('zap', 'Aplicar una receta', 'Repite tus pasos guardados en todos.', () => app.recipes(files)) }
  const names = files.slice(0, 3).map(base).join(', ') + (files.length > 3 ? ` y ${files.length - 3} más` : '')
  const close = modal({ title: `¿Qué hago con estos ${files.length} archivos?`, width: 520, body: el('div', {}, el('p', { textContent: names }), el('div', { className: 'pickl' }, ...L.map(([icon, t, d, run]) => el('button', { html: ic(icon), onclick: () => { close(); Promise.resolve().then(run).catch(fail) } }, el('span', {}, el('b', { textContent: t }), el('small', { textContent: d })))))) })
  setTimeout(() => $('.pickl button')?.focus(), 40)
}
