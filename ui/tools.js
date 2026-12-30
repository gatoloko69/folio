import { $, el, ic, S, engine, call, modal, busy, fail, toast, withPassword, imageBytes, rgb, size, base, stem, esc } from './core.js'
import { matchFont } from './editor.js'
let app; export const bind = a => { app = a }
export const use = key => { S.uses[key] = (S.uses[key] || 0) + 1; call('store', 'usos', S.uses).catch(e => console.error(e)) }
/** Las más usadas; mientras no haya costumbre se rellena con las habituales */
export const favs = n => { const off = S.theme.home.hide, ok = TOOLS.filter(t => !off.includes(t.key) && t.key !== 'newdoc'), top = ok.filter(t => S.uses[t.key] > 1).sort((a, b) => S.uses[b.key] - S.uses[a.key]), base = ['edit', 'merge', 'sign', 'templ', 'compress', 'word', 'recipe', 'compare'].map(k => ok.find(t => t.key === k)).filter(Boolean); return [...new Set([...top, ...base, ...ok])].slice(0, n) }
const F = {
  row: (label, input, note) => el('div', { className: 'fd' }, el('label', { textContent: label }), input, note ? el('small', { textContent: note }) : null),
  sel: (opts, v) => { const s = el('select', {}, ...opts.map(([a, b]) => el('option', { value: a, textContent: b }))); if (v !== undefined) s.value = v; return s },
  text: (v = '', ph = '') => el('input', { type: 'text', value: v, placeholder: ph }),
  num: (v, min = 0, max = 9999) => el('input', { type: 'number', value: v, min, max }),
  check: (label, v) => { const i = el('input', { type: 'checkbox', checked: v }); const l = el('label', { className: 'ck' }, i, label); l.input = i; return l }
}
const saved = (list, dir) => toast(list.length === 1 ? `Guardado: ${base(list[0].path)}` : `Se han creado ${list.length} archivos.`, { action: 'Abrir carpeta', fn: () => call('reveal', list[0].path) })
const PAGES = () => F.text('', 'Todas')
const outName = (src, suffix, ext) => stem(src.name) + suffix + ext
async function saveTo(kind, src, suffix, ext, fn, msg) {
  const path = await call('saveAs', { kind, name: outName(src, suffix, ext) }); if (!path) return false
  const r = await busy(msg, () => fn(path)); toast(`Guardado: ${base(path)}`, { action: ext === '.pdf' ? 'Abrir carpeta' : 'Abrir', fn: () => call(ext === '.pdf' ? 'reveal' : 'openOutside', path) }); return r
}
const result = (info, name, extra) => app.addTab(info, name, null, true, extra)
/* in: 'one' un PDF, 'many' varios, 'doc' actúa sobre el documento abierto */
export const TOOLS = [
  { g: 'Escribir', key: 'newdoc', icon: 'file-plus-2', t: 'Documento nuevo', d: 'Una hoja en blanco con estilos, listas y tablas.', act: () => app.newDoc() },
  { g: 'Escribir', key: 'opendoc', icon: 'file-pen-line', t: 'Abrir un Word', d: 'Edita un .docx y guárdalo en Word o en PDF.', act: async () => app.openFiles(await call('pick', { kind: 'word', multi: true })) },
  { g: 'Escribir', key: 'pdfdoc', icon: 'file-type', t: 'Editar un PDF como Word', d: 'Lo convierte en documento para reescribirlo a fondo.', need: true, act: () => app.pdfToDoc() },
  { g: 'Ahorrar tiempo', key: 'templ', icon: 'layout-template', t: 'Plantillas', d: 'Rellena los huecos de un contrato o presupuesto y sale el PDF.', act: () => app.templates() },
  { g: 'Ahorrar tiempo', key: 'recipe', icon: 'zap', t: 'Recetas', d: 'Repite varios pasos seguidos en uno o muchos archivos.', act: () => app.recipes() },
  { g: 'Ahorrar tiempo', key: 'compare', icon: 'columns-2', t: 'Comparar versiones', d: 'Dos documentos lado a lado con los cambios marcados.', act: () => app.compare() },
  { g: 'Excel', key: 'newsheet', icon: 'table', t: 'Hoja de cálculo nueva', d: 'Como Excel, con las fórmulas en español.', act: () => app.newSheet() },
  { g: 'Excel', key: 'sheettpl', icon: 'layout-template', t: 'Plantillas de Excel', d: 'Proyectos, tu dinero, y clientes y cobros.', act: () => app.sheetTpl() },
  ...[['xpivot', 'table-properties', 'Resumen de una tabla', 'Agrupa y totaliza por cliente, mes o lo que quieras.', 'pivot'], ['xclean', 'brush', 'Limpiar datos', 'Quita duplicados y espacios, y arregla números y fechas.', 'clean'], ['xchart', 'chart-column', 'Hacer un gráfico', 'Dibuja una tabla y lo guarda dentro del Excel.', 'charts', 1], ['xfx', 'square-function', 'Fórmulas explicadas', 'Di qué quieres calcular y Folio escribe la fórmula.', 'formulas', 1], ['xreview', 'search-check', 'Revisar una hoja', 'Encuentra errores, sumas incompletas y números mal guardados.', 'review', 1], ['xgoal', 'arrow-left-right', 'Buscar objetivo', 'Qué precio necesito para ganar 500 €.', 'goal', 1], ['xcross', 'columns-2', 'Cruzar dos tablas', 'Trae datos de otra tabla cuando coincidan.', 'cross'], ['xpdf', 'file-down', 'Excel a PDF', 'Ajustado al ancho de la hoja y con sus gráficos.', 'pdf'], ['xcsv', 'file-text', 'Excel a CSV', 'Guarda la hoja como texto separado por punto y coma.', 'csv']].map(([key, icon, t, d, fn, p]) => ({ g: 'Excel', key, icon, t, d, sheet: true, act: () => p ? app.sheet.panel(fn, fn === 'charts') : app.sheet[fn]() })),
  { g: 'Excel', key: 'xcompare', icon: 'columns-2', t: 'Comparar dos Excel', d: 'Lista los cambios y marca las celdas distintas.', act: () => app.sheet.compare() },
  { g: 'Excel', key: 'xjoin', icon: 'combine', t: 'Unir varios Excel', d: 'En una sola tabla o en un libro con varias hojas.', act: () => app.sheet.join() },
  { g: 'Excel', key: 'xsplit', icon: 'scissors', t: 'Dividir un Excel', d: 'Un archivo por cliente, por hoja o por número de filas.', act: () => app.sheet.split() },
  { g: 'Organizar', key: 'merge', icon: 'combine', t: 'Unir PDF', d: 'Junta varios PDF e imágenes en el orden que quieras.', in: 'many', kind: 'mix', ranges: true, go: 'Unir',
    run: async ({ files }) => { if (files.length < 2) throw usr('Añade al menos dos archivos para unirlos.'); result(await busy('Uniendo archivos', () => engine('merge', { files })), 'Documento unido.pdf') } },
  { g: 'Organizar', key: 'split', icon: 'scissors', t: 'Dividir PDF', d: 'Separa páginas o rangos en archivos distintos.', in: 'one', go: 'Dividir',
    form: () => {
      const mode = F.sel([['ranges', 'Por rangos de páginas'], ['each', 'Una página por archivo'], ['every', 'Cada cierto número de páginas']]), ranges = F.text('', '1-3, 5, 8-10'), every = F.num(2, 1)
      const a = F.row('Rangos', ranges, 'Cada rango separado por comas será un archivo.'), b = F.row('Páginas por archivo', every); b.hidden = true
      mode.onchange = () => { a.hidden = mode.value !== 'ranges'; b.hidden = mode.value !== 'every' }
      return { els: [F.row('Cómo dividir', mode), a, b], get: () => ({ mode: mode.value, ranges: ranges.value, every: +every.value }) }
    },
    run: async ({ src, opt }) => { if (opt.mode === 'ranges' && !opt.ranges.trim()) throw usr('Escribe qué páginas quieres separar, por ejemplo 1-3, 5, 8-10.'); const dir = await call('pickDir'); if (!dir) return false; saved(await busy('Dividiendo', () => engine('split', { src, ...opt, dir, base: stem(src.name) }))) } },
  { g: 'Organizar', key: 'arrange', icon: 'layers', t: 'Ordenar páginas', d: 'Mueve, gira, borra, duplica o inserta páginas.', need: true, act: () => app.mode('paginas') },
  { g: 'Organizar', key: 'compress', icon: 'shrink', t: 'Comprimir PDF', d: 'Reduce el tamaño para enviarlo por correo o subirlo.', in: 'one', go: 'Comprimir',
    form: () => { const l = F.sel([['low', 'Ligera, casi sin pérdida'], ['mid', 'Recomendada'], ['high', 'Máxima, baja la calidad de las fotos']], 'mid'); return { els: [F.row('Compresión', l)], get: () => ({ level: l.value }) } },
    run: async ({ src, opt }) => {
      const r = await busy('Comprimiendo', () => engine('compress', { src, ...opt }))
      if (r.same) return void toast(`Este PDF ya está muy ajustado (${size(r.before)}); no se puede reducir más con este nivel.`, { ms: 7000 })
      result(r, outName(src, ' comprimido', '.pdf')); toast(`De ${size(r.before)} a ${size(r.after)}: un ${Math.round(100 - r.after / r.before * 100)} % menos. Guárdalo para conservarlo.`, { ms: 9000 })
    } },
  { g: 'Convertir', key: 'word', icon: 'file-type', t: 'PDF a Word', d: 'Crea un .docx con párrafos, tablas e imágenes editables.', in: 'one', go: 'Convertir a Word', run: async ({ src }) => { await scanWarn(src); return saveTo('docx', src, '', '.docx', path => engine('toDocx', { src, path }), 'Convirtiendo a Word') } },
  { g: 'Convertir', key: 'office', icon: 'file-text', t: 'Word a PDF', d: 'También Excel y PowerPoint, si tienes Office o LibreOffice.', act: async () => { for (const f of await call('pick', { kind: 'office', multi: true })) { const r = await busy('Convirtiendo a PDF', () => call('office', f)); result(await engine('open', { path: r.path }), stem(f) + '.pdf') } } },
  { g: 'Convertir', key: 'excel', icon: 'table', t: 'PDF a Excel', d: 'Pasa las tablas a una hoja por página.', in: 'one', go: 'Convertir a Excel', run: async ({ src }) => { await scanWarn(src); return saveTo('xlsx', src, '', '.xlsx', path => engine('toXlsx', { src, path }), 'Convirtiendo a Excel') } },
  { g: 'Convertir', key: 'toimg', icon: 'images', t: 'PDF a JPG', d: 'Guarda cada página como imagen.', in: 'one', go: 'Crear imágenes',
    form: () => { const f = F.sel([['jpg', 'JPG'], ['png', 'PNG']]), q = F.sel([['96', 'Pantalla (96 ppp)'], ['150', 'Normal (150 ppp)'], ['300', 'Impresión (300 ppp)']], '150'), p = PAGES(); return { els: [F.row('Formato', f), F.row('Calidad', q), F.row('Páginas', p)], get: () => ({ format: f.value, dpi: +q.value, pages: p.value }) } },
    run: async ({ src, opt }) => { const dir = await call('pickDir'); if (!dir) return false; saved(await busy('Creando imágenes', () => engine('toImages', { src, ...opt, dir, base: stem(src.name) }))) } },
  { g: 'Convertir', key: 'papel', icon: 'receipt-text', t: 'Foto de un papel a PDF', d: 'Encuentra los bordes, lo pone recto y quita las sombras.', act: () => app.modulo('papeles') },
  { g: 'Convertir', key: 'fromimg', icon: 'file-image', t: 'JPG a PDF', d: 'Reúne fotos o escaneos en un solo PDF, tal como están.', in: 'many', kind: 'image', go: 'Crear PDF',
    form: () => { const s = F.sel([['a4', 'A4'], ['auto', 'Del tamaño de la imagen']]), m = F.sel([['0', 'Sin margen'], ['20', 'Pequeño'], ['45', 'Grande']], '20'); return { els: [F.row('Página', s), F.row('Margen', m)], get: () => ({ size: s.value, margin: +m.value }) } },
    run: async ({ files, opt }) => {
      const list = []; for (const f of files) list.push(/\.webp$/i.test(f.path) ? { bytes: (await imageBytes(await call('readImage', f.path))).bytes } : { path: f.path })
      result(await busy('Creando el PDF', () => engine('imagesToPdf', { files: list, ...opt })), files.length === 1 ? stem(files[0].name) + '.pdf' : 'Imágenes.pdf')
    } },
  { g: 'Convertir', key: 'ximg', icon: 'image-down', t: 'Extraer imágenes', d: 'Saca las fotos que hay dentro del PDF.', in: 'one', go: 'Extraer', run: async ({ src }) => { const dir = await call('pickDir'); if (!dir) return false; saved(await busy('Extrayendo imágenes', () => engine('extractImages', { src, dir, base: stem(src.name) }))) } },
  { g: 'Convertir', key: 'totxt', icon: 'text-cursor-input', t: 'Extraer texto', d: 'Guarda todo el texto en un .txt.', in: 'one', go: 'Extraer', run: async ({ src }) => { await scanWarn(src); return saveTo('txt', src, '', '.txt', path => engine('toText', { src, path }), 'Extrayendo texto') } },
  { g: 'Editar', key: 'edit', icon: 'type', t: 'Editar texto e imágenes', d: 'Pincha en un párrafo y escribe, como en Word.', need: true, act: () => app.mode('editar') },
  { g: 'Editar', key: 'ocr', icon: 'scan-text', t: 'Reconocer texto (OCR)', d: 'Hace que un escaneo se pueda buscar, copiar y editar.', in: 'doc', go: 'Reconocer texto',
    form: () => { const w = F.sel([['scan', 'Solo las que no tienen texto'], ['all', 'Todas']]); return { els: [F.row('Páginas', w, 'Reconoce español e inglés. Tarda unos segundos por página.')], get: () => ({ which: w.value }) } },
    run: async ({ tab, opt }) => {
      const has = await engine('hasText', { id: tab.id }), pages = has.map((h, i) => [h, i]).filter(([h]) => opt.which === 'all' || !h).map(x => x[1])
      if (!pages.length) return void toast('Todas las páginas tienen ya texto. No hace falta reconocerlo.')
      const p = el('p', { textContent: 'Preparando…' }); app.ocrTell = s => { p.textContent = `Página ${s.done + 1} de ${s.total}` }
      const close = modal({ title: 'Reconociendo texto', width: 420, body: p, buttons: [{ label: 'Detener', fn: () => { p.textContent = 'Deteniendo al acabar esta página…'; call('ocrCancel') } }] })
      try { const r = await call('ocr', { id: tab.id, pages }); if (r.words) { tab.dirty = true; await app.reload(tab) } close(); toast(r.words ? `Se han reconocido ${r.words} palabras en ${r.done} ${r.done === 1 ? 'página' : 'páginas'}. Revisa el texto antes de fiarte.` : 'No se ha encontrado texto en las páginas.', { ms: 7000 }) } finally { close() }
    } },
  { g: 'Editar', key: 'water', icon: 'stamp', t: 'Marca de agua', d: 'Pone un texto o un logotipo sobre las páginas.', in: 'doc', go: 'Poner marca',
    form: () => {
      const kind = F.sel([['t', 'Texto'], ['i', 'Imagen o logotipo']]), t = F.text('BORRADOR'), sz = F.num(72, 6, 400), c = el('input', { type: 'color', value: '#b3261e' }), op = el('input', { type: 'range', min: 5, max: 100, value: 20 }), an = F.sel([['45', 'En diagonal'], ['0', 'En horizontal'], ['90', 'En vertical']]), p = PAGES()
      let img = null; const ib = el('button', { className: 'btn', textContent: 'Elegir imagen', onclick: async () => { const [f] = await call('pick', { kind: 'image' }); if (f) { img = await imageBytes(await call('readImage', f)); ib.textContent = base(f) } } }), sc = el('input', { type: 'range', min: 5, max: 100, value: 50 })
      const T = [F.row('Texto', t), F.row('Tamaño', sz), F.row('Color', c)], I = [F.row('Imagen', ib), F.row('Ancho', sc)]; I.forEach(e => e.hidden = true)
      kind.onchange = () => { T.forEach(e => e.hidden = kind.value === 'i'); I.forEach(e => e.hidden = kind.value === 't') }
      return { els: [F.row('Tipo', kind), ...T, ...I, F.row('Opacidad', op), F.row('Orientación', an), F.row('Páginas', p)], get: () => { if (kind.value === 'i' && !img) throw usr('Elige la imagen que quieres poner.'); if (kind.value === 't' && !t.value.trim()) throw usr('Escribe el texto de la marca de agua.'); return { text: t.value, size: +sz.value, color: rgb(c.value), opacity: op.value / 100, angle: +an.value, pages: p.value, bytes: kind.value === 'i' ? img.bytes : null, scale: sc.value / 100, font: matchFont('Arial').files.b || matchFont('Arial').files.r } } }
    }, run: ({ opt }) => busy('Aplicando', () => app.op('watermark', opt)) },
  { g: 'Editar', key: 'numbers', icon: 'hash', t: 'Numerar páginas', d: 'Añade números donde elijas.', in: 'doc', go: 'Numerar',
    form: () => {
      const f = F.sel([['{n}', '1'], ['Página {n}', 'Página 1'], ['{n} de {t}', '1 de 10'], ['Página {n} de {t}', 'Página 1 de 10']]), from = F.num(1, 0), sz = F.num(10, 4, 72), p = PAGES(); let pos = 'b-c'
      const g = el('div', { className: 'pos' }, ...['t-l', 't-c', 't-r', 'b-l', 'b-c', 'b-r'].map(v => el('button', { type: 'button', title: { t: 'Arriba', b: 'Abajo' }[v[0]] + { l: ' a la izquierda', c: ' en el centro', r: ' a la derecha' }[v[2]], className: v === pos ? 'on' : '', onclick: e => { pos = v; g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)) } })))
      return { els: [F.row('Formato', f), F.row('Posición', g), F.row('Empezar en', from), F.row('Tamaño', sz), F.row('Páginas', p)], get: () => ({ format: f.value, pos, from: +from.value, size: +sz.value, pages: p.value, color: [0, 0, 0], font: matchFont('Arial').files.r }) }
    }, run: ({ opt }) => busy('Numerando', () => app.op('numbers', opt)) },
  { g: 'Editar', key: 'crop', icon: 'crop', t: 'Recortar márgenes', d: 'Quita los bordes sobrantes de las páginas.', in: 'doc', go: 'Recortar',
    form: () => { const q = ['Arriba', 'Derecha', 'Abajo', 'Izquierda'].map(l => [l, F.num(10, 0, 500)]), p = PAGES(); return { els: [...q.map(([l, i]) => F.row(l + ' (mm)', i)), F.row('Páginas', p, 'Lo recortado se oculta, pero sigue dentro del archivo. Para eliminar datos usa Censurar.')], get: () => { const [t, r, b, l] = q.map(x => x[1].value * 72 / 25.4); return { margins: { t, r, b, l }, pages: p.value } } } },
    run: ({ opt }) => busy('Recortando', () => app.op('crop', opt)) },
  { g: 'Editar', key: 'sign', icon: 'signature', t: 'Firmar', d: 'Dibuja, escribe o sube tu firma y colócala.', need: true, act: () => app.sign() },
  { g: 'Seguridad', key: 'cert', icon: 'file-badge', t: 'Firmar con certificado', d: 'Firma válida para trámites, con tu certificado de Windows.', need: true, act: () => app.cert() },
  { g: 'Seguridad', key: 'protect', icon: 'lock', t: 'Proteger con contraseña', d: 'Cifra el PDF y limita qué se puede hacer con él.', in: 'one', go: 'Proteger',
    form: () => { const a = el('input', { type: 'password' }), b = el('input', { type: 'password' }), p = F.check('Permitir imprimir', true), c = F.check('Permitir copiar texto', true), e = F.check('Permitir modificarlo', true); return { els: [F.row('Contraseña', a), F.row('Repítela', b, 'Si la olvidas, no hay forma de recuperar el archivo.'), ...[p, c, e].map(x => el('div', { className: 'fd' }, x))], get: () => { if (!a.value) throw usr('Escribe una contraseña.'); if (a.value !== b.value) throw usr('Las dos contraseñas no coinciden.'); return { password: a.value, canPrint: p.input.checked, canCopy: c.input.checked, canEdit: e.input.checked } } } },
    run: ({ src, opt }) => saveTo('pdf', src, ' protegido', '.pdf', path => engine('protect', { src, ...opt, path }), 'Protegiendo') },
  { g: 'Seguridad', key: 'unlock', icon: 'lock-open', t: 'Quitar contraseña', d: 'Guarda una copia sin clave. Necesitas saber la actual.', in: 'one', go: 'Quitar contraseña', run: async ({ src }) => { result(await busy('Quitando la contraseña', () => engine('unlock', { src })), outName(src, ' sin contraseña', '.pdf')) } },
  { g: 'Seguridad', key: 'redact', icon: 'eye-off', t: 'Censurar', d: 'Tacha datos y los borra de verdad del archivo.', need: true, act: () => { app.mode('editar'); app.tool('redact') } },
  { g: 'Seguridad', key: 'flatten', icon: 'layers', t: 'Aplanar', d: 'Fija comentarios y formularios para que no se cambien.', in: 'doc', go: 'Aplanar', run: () => busy('Aplanando', () => app.op('flatten', {})) },
  { g: 'Seguridad', key: 'meta', icon: 'info', t: 'Propiedades', d: 'Cambia título, autor y palabras clave.', in: 'doc', go: 'Aplicar',
    form: tab => { const m = tab.info.meta, q = [['title', 'Título'], ['author', 'Autor'], ['subject', 'Asunto'], ['keywords', 'Palabras clave']].map(([a, l]) => [a, l, F.text(m[a])]); return { els: q.map(x => F.row(x[1], x[2])), get: () => ({ meta: Object.fromEntries(q.map(x => [x[0], x[2].value])) }) } }, run: ({ opt }) => app.op('meta', opt) }
]
const usr = m => Object.assign(new Error(m), { user: true })
async function scanWarn(src) { if (src.id) { const h = await engine('hasText', { id: src.id }); if (!h.some(Boolean)) throw usr('Este PDF es un escaneo sin texto. Pásale antes «Reconocer texto (OCR)».') } }
export function runTool(key, given = []) {
  const t = TOOLS.find(x => x.key === key); app.finish(); if (!app.again) use(key); app.again = false
  if (t.sheet && S.cur?.kind !== 'sheet') return app.openDialog(() => { if (S.cur?.kind === 'sheet') Promise.resolve(t.act()).catch(fail); else toast('Esa herramienta necesita una hoja de cálculo.') }, 'sheet')
  if (['doc', 'sheet'].includes(S.cur?.kind) && (t.need || ['one', 'doc'].includes(t.in))) { // un documento de Word pasa antes a PDF
    if (key === 'pdfdoc' && S.cur.kind === 'doc') return toast('Este documento ya se puede escribir como en Word.')
    return app.docTab().then(() => { app.again = true; return runTool(key, given) }).catch(fail)
  }
  const cur = S.cur?.info ? S.cur : null
  if (t.need || t.in === 'doc') { if (!cur) return app.openDialog(() => { app.again = true; runTool(key) }) }
  if (t.act) return Promise.resolve(t.act()).catch(fail)
  let files = given.map(p => ({ path: p, name: base(p) })), src = cur ? { id: cur.id, name: cur.name } : null
  if (t.in === 'many' && t.key === 'merge' && !files.length && src) files.push(src); const drop = files.map(f => f.path); if (drop[0]) files = []
  const box = el('div', { className: 'fl' }), err = el('p', { className: 'err', hidden: true }), form = t.form?.(S.cur)
  const add = async paths => { for (const p of paths) { const f = { path: p, name: base(p) }; if (t.kind !== 'image') { try { const r = await withPassword(p, pw => engine('peek', { path: p, password: pw }).then(q => (f.password = pw, q))); if (!r) continue; f.pages = r.pages } catch (e) { show(e); continue } } t.in === 'many' ? files.push(f) : src = f } draw() }
  const show = e => { err.textContent = e.message; err.hidden = false }
  const pick = async () => add(await call('pick', { kind: t.kind || 'pdf', multi: t.in === 'many' }))
  const draw = () => {
    box.innerHTML = ''
    const list = t.in === 'many' ? files : src ? [src] : []
    list.forEach((f, i) => box.append(el('div', { className: 'fr' }, el('span', { className: 'n', textContent: f.name, title: f.path || '' }), el('small', { textContent: f.id ? 'Documento abierto' : f.pages ? `${f.pages} pág.` : '' }),
      t.ranges ? el('input', { type: 'text', placeholder: 'Todas las pág.', title: 'Páginas de este archivo, por ejemplo 1-3, 5', value: f.ranges || '', oninput: e => { f.ranges = e.target.value } }) : null,
      ...(t.in === 'many' ? [el('button', { title: 'Subir', html: ic('chevron-up'), disabled: !i, onclick: () => { files.splice(i - 1, 0, files.splice(i, 1)[0]); draw() } }), el('button', { title: 'Bajar', html: ic('chevron-down'), disabled: i === list.length - 1, onclick: () => { files.splice(i + 1, 0, files.splice(i, 1)[0]); draw() } }), el('button', { title: 'Quitar de la lista', html: ic('x'), onclick: () => { files.splice(i, 1); draw() } })] : []))))
    box.append(el('div', { className: 'add' }, el('button', { className: 'btn', html: ic('plus') + (t.in === 'many' ? 'Añadir archivos' : src ? 'Elegir otro PDF' : 'Elegir PDF'), onclick: () => pick().catch(show) })))
  }
  if (t.in !== 'doc') draw()
  if (drop[0]) add(drop).catch(show)
  app.dropTo = t.in === 'doc' ? () => {} : p => add(t.in === 'many' ? p : p.slice(0, 1))
  modal({
    title: t.t, body: el('div', {}, el('p', { textContent: t.d }), t.in !== 'doc' ? box : null, ...(form?.els || []), err), onclose: () => { app.dropTo = null },
    buttons: [{ label: 'Cancelar' }, { label: t.go, cls: 'pri', fn: async close => {
      err.hidden = true
      try {
        if (t.in === 'one' && !src) throw usr('Elige primero un PDF.'); if (t.in === 'many' && !files.length) throw usr('Añade primero algún archivo.')
        const opt = form?.get() || {}
        if (t.key === 'ocr') close()
        const r = await t.run({ src, files, opt, tab: S.cur }); if (r !== false) close()
      } catch (e) { console.error(e); if ($('#modal').hidden) fail(e); else show(e) }
    } }]
  })
}
