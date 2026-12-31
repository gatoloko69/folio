import { $, el, ic, esc, call, engine, S, k, rgb, hex, base, stem, toast, fail, busy, modal, ask, withPassword, sella, puedeReemplazar, imageBytes, bytesOf } from './core.js'
import * as Ed from './editor.js'
import * as T from './tools.js'
import { cheatSheet } from './cheat.js'
import * as Th from './theme.js'
import * as X from './extra.js'
import * as Tp from './templates.js'
import * as Rc from './recipes.js'
import * as Cm from './compare.js'
import * as Sh from './sheets.js'
import * as H from './home.js'
import * as Md from './modulos.js'
import * as Ct from './certificado.js'
const view = $('#view'), pagesEl = $('#pages')
const topH = () => $('#chrome').offsetHeight
const safe = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(fail)

/* ================= documentos ================= */
export async function addTab(info, name, path, dirty, { key, sello } = {}) {
  await Ed.finish()
  const t = { id: info.id, name, path, dirty: !!dirty, info, sel: new Set(), scroll: 0, page: 0, rev: dirty ? 1 : 0, key: key || crypto.randomUUID() }
  if (sello) t.sello = sello; else await sella(t)
  S.tabs.push(t); show(t)
  if (info.repaired) toast('El archivo estaba dañado y se ha reparado al abrirlo. Guárdalo para conservar la reparación.', { ms: 7000 })
  return t
}
/** Las fotos van al módulo Imágenes. Con pdf, se abren como PDF: lo piden herramientas como firmar o reconocer texto */
const FOTO = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|hei[cf]|foliofoto)$/i
async function openFiles(files, { pdf } = {}) {
  const fotos = pdf || !S.mods?.some(m => m.id === 'imagenes') ? [] : files.filter(f => FOTO.test(f))
  for (const f of files) {
    if (fotos.includes(f)) continue
    const had = S.tabs.find(t => t.path === f || t.origen === f); if (had) { show(had); continue }
    try {
      if (/\.(docx?|odt|rtf|txt)$/i.test(f)) {
        const b = await busy('Abriendo el documento', () => call('docOpen', f)), own = /\.docx$/i.test(f)
        await addDoc(b, own ? base(f) : stem(f) + '.docx', own ? f : null, false); if (own) S.recents = await call('recent', f)
      } else if (/\.(xls[xm]?|ods|csv|tsv)$/i.test(f)) { const t = await Sh.openFile(f); if (t.path || t.origen) S.recents = await call('recent', f)
      } else if (/\.pptx?$/i.test(f)) {
        const r = await busy('Convirtiendo a PDF', () => call('office', f)), i = await engine('open', { path: r.path })
        await addTab(i, stem(f) + '.pdf', null, true)
      } else if (/\.pdf$/i.test(f)) {
        const i = await withPassword(f, password => busy('Abriendo', () => engine('open', { path: f, password }))); if (!i) continue
        await addTab(i, base(f), f, false); S.recents = await call('recent', f)
      } else await addTab(await engine('open', { path: f }), stem(f) + '.pdf', null, true)
    } catch (e) { fail(e); if (e.message.includes('ENOENT')) S.recents = await call('forget', f) }
  }
  if (fotos.length) try { await Md.open('imagenes', fotos.length > 1 ? { muchas: fotos } : { abrir: fotos[0] }) } catch (e) { fail(e); if (fotos.length === 1 && /ya no está/.test(e.message)) S.recents = await call('forget', fotos[0]) }
  if (!S.cur) home()
}
const unkeep = async t => { await t.keeping; return call('unkeep', t.key) }
/** Abre d.ruta por donde se encontró algo: d.pagina, d.celda y d.hoja, o d.palabra */
async function openAt(d) {
  await call('modulo', 'buscar', 'sigue', d.ruta); const abiertas = new Set(S.tabs); await openFiles([d.ruta]); const t = S.cur; if (!t || (t.path !== d.ruta && abiertas.has(t))) return
  if (t.kind === 'sheet') { await Sh.aHoja(t); const m = /^([A-Z]+)(\d+)$/.exec(d.celda || ''); if (m || d.fila) docApi(t).goto({ sheet: d.hoja, startRow: (m ? +m[2] : d.fila) - 1, startColumn: m ? [...m[1]].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1 : 0 }) } else if (d.palabra && t.kind === 'doc') await docApi(t).seek(d.palabra)
  else if (d.palabra && t.info) { if (S.mode === 'paginas') await setMode('leer'); if (d.pagina) S.cur.page = d.pagina - 1; $('#find').hidden = false; $('#fq').value = d.palabra
    if (!d.papel) return find()
    // un papel escaneado no tiene texto que buscar: se señala con lo que se leyó de él
    const l = await call('modulo', 'buscar', 'sitios', { ruta: d.ruta, q: d.q }); if (t !== S.cur) return
    found = { list: l.map(({ page, caja: [a, b, c, e] }) => { const { w, h } = t.info.pages[page]; return { page, quads: [[a * w, b * h, c * w, b * h, a * w, e * h, c * w, e * h]] } }), i: Math.max(0, l.findIndex(x => x.page === d.pagina - 1)) }; step(0) }
}
async function openDialog(then, kind) { const f = await call('pick', { kind: typeof kind === 'string' ? kind : 'any', multi: true }); if (!f.length) return; await openFiles(f, { pdf: !!then }); if (then && S.cur) then() }
async function save(as) {
  const t = S.cur; if (!t) return false
  if (t.kind === 'cmp') return false; if (t.kind === 'mod') return Md.save(t); if (t.kind === 'sheet') return Sh.save(t, as)
  if (t.kind === 'doc') return saveDoc(t, as)
  await Ed.finish(); document.activeElement?.blur?.(); await fieldWait
  let path = t.path
  if (as || !path) { path = await call('saveAs', { kind: 'pdf', name: t.path || t.name }); if (!path) return false }
  const puedo = await puedeReemplazar(t, path); if (puedo === 'copia') return save(true); if (!puedo) return false
  const rev = t.rev, hecho = await busy('Guardando', () => engine('save', { id: t.id, path, de: t.path, limpio: !t.dirty }))
  t.path = path; await sella(t); t.name = base(path); if (t.rev === rev) t.dirty = false; await unkeep(t); S.recents = await call('recent', path); drawTabs(); hecho.sinClave ? toast('Guardado, pero sin contraseña: la que tenía lleva una coma o un «=», y Folio no puede volver a ponerla.', { bad: true }) : toast('Guardado')
  return true
}
/* ================= documentos de Word ================= */
const newDoc = async () => addDoc(new Uint8Array(await (await fetch('../assets/blank.docx')).arrayBuffer()), 'Documento nuevo.docx', null, false)
async function addDoc(bytes, name, path, dirty, { key, tpl, sello } = {}) {
  await Ed.finish()
  const frame = el('iframe', { src: 'doc.html', title: name }), t = { kind: 'doc', name, path, dirty: !!dirty, rev: dirty ? 1 : 0, tpl, frame, key: key || crypto.randomUUID(), zoom: 100 }
  if (sello) t.sello = sello; else await sella(t); $('#docs').append(frame)
  await new Promise(ok => { frame.onload = ok }); const w = frame.contentWindow
  if (!w.FolioReady) await new Promise(ok => w.addEventListener('folio-ready', ok, { once: true }))
  sizeFrame(t); const prev = S.cur; S.tabs.push(t); show(t)
  try {
    await busy('Abriendo el documento', () => w.FolioDoc.open(bytes, name, {
      fonts: S.fonts.filter(f => !/[\\/]assets[\\/]fonts[\\/]/.test(f.files.r) || S.fonts.length < 8).map(f => f.name), spell: window.folio.spell || null,
      dirty: () => { t.rev++; countSoon(t); if (!t.dirty) { t.dirty = true; drawTabs() } },
      state: () => { if (t === S.cur) docState(t) }, zoom: k => zoomTo(z => k === '0' ? 1 : k === '-' ? z / 1.2 : z * 1.2), wheel: d => docZoom(t, t.zoom * (d < 0 ? 1.1 : 1 / 1.1)),
      key: (k, shift) => frameKey(t, k, shift),
      drop: f => safe(X.dropped)(f.map(x => window.folio.pathOf(x)).filter(Boolean))
    }))
    w.FolioDoc.focus(); countSoon(t); docState(t)
  } catch (e) { S.tabs.splice(S.tabs.indexOf(t), 1); frame.remove(); S.cur = null; prev && S.tabs.includes(prev) ? show(prev) : home(); throw Object.assign(e, { user: true }) }
  return t
}
function sizeFrame(t) { const h = t.frame.contentDocument?.documentElement; if (!h) return; h.style.setProperty('--top', topH() - 1 + 'px'); for (const [k, v] of Object.entries(Th.frameVars())) h.style.setProperty(k, v) }
const docApi = t => t.kind === 'sheet' ? t.frame.contentWindow.FolioHoja : t.frame.contentWindow.FolioDoc, office = t => t?.kind === 'doc' || t?.kind === 'sheet'
const frameKey = (t, k, shift) => safe(async () => k === 'f' ? openFind() : k === 'k' ? X.palette() : k === 'j' ? Md.panel() : k === 'f1' ? cheatSheet() : k === ',' ? Th.toggle() : k === 'tab' ? nextTab(shift ? -1 : 1) : k === 's' ? save(shift) : k === 'p' ? print() : k === 'o' ? openDialog() : k === 'n' ? t.kind === 'sheet' ? Sh.newSheet() : newDoc() : closeTab(t))()
function showSheet(t) {
  Ed.cancel(); closePop(); dropPlacer(); S.cur = t; for (const s of ['#home', '#work', '#ribbon', '#cmp', '#status']) $(s).hidden = true
  $('#modes').hidden = false; for (const x of S.tabs) if (x.frame) x.frame.classList.toggle('off', x !== t)
  const q = (icon, title, fn, id = '') => el('button', { id, className: 'q', title, 'aria-label': title, html: ic(icon), onclick: safe(fn) }); $('#modes').replaceChildren(...Sh.modes(t), el('span', { className: 'sep' }), ...quick(q))
  if (t.ready) docState(t); drawTabs(); Sh.drawPanel(t)
}
function showDoc(t) {
  Ed.cancel(); closePop(); dropPlacer(); S.cur = t
  for (const s of ['#home', '#work', '#ribbon', '#cmp']) $(s).hidden = true
  $('#modes').hidden = $('#status').hidden = false; $('#status').classList.add('doc'); countShow(t); for (const x of S.tabs) if (x.frame) x.frame.classList.toggle('off', x !== t)
  const b = (icon, label, title, fn, pri) => el('button', { className: 'rb' + (pri ? ' pri' : ''), title: `${label}. ${title}`, html: ic(icon) + `<span class="t">${esc(label)}</span>`, onclick: safe(fn) }), q = (icon, title, fn, id = '') => el('button', { id, className: 'q', title, 'aria-label': title, html: ic(icon), onclick: safe(fn) })
  $('#modes').replaceChildren(
    ...(t.tpl ? [b('layout-template', 'Rellenar', 'Guarda la plantilla y rellena los huecos', async () => { if (t.dirty && !await save()) return; await Tp.template(t.tpl) })] : [b('file-down', 'Guardar como PDF', 'Crea un PDF idéntico a lo que ves', () => docPdfFile(t)), b('file-pen-line', 'Pasar a PDF y corregir', 'Abre el PDF en otra pestaña para firmarlo, retocarlo o unirlo a otros', () => docPdfTab(t))]), el('span', { className: 'bar' }),
    b('settings-2', 'Página', 'Tamaño, orientación y márgenes', () => pageDialog(t)), b('separator-horizontal', 'Salto de página', 'Ctrl+Intro', () => breakPage(t)),
    el('span', { className: 'sep' }), ...quick(q))
  docState(t); drawTabs()
}
async function saveDoc(t, as) {
  let path = t.path; if (as || !path) { path = await call('saveAs', { kind: 'docx', name: t.path || t.name }); if (!path) return false; if (!/\.docx$/i.test(path)) path += '.docx' }
  const puedo = await puedeReemplazar(t, path); if (puedo === 'copia') return saveDoc(t, true); if (!puedo) return false
  const rev = t.rev
  await busy('Guardando', async () => call('write', { path, bytes: await docApi(t).bytes() }))
  t.path = path; await sella(t); t.name = base(path); if (t.rev === rev) t.dirty = false; await unkeep(t); if (!t.tpl) S.recents = await call('recent', path); drawTabs(); toast(t.tpl ? 'Plantilla guardada' : 'Guardado'); return true
}
/* las mismas órdenes, en el mismo sitio, para Word, Excel y PDF. Guardar es siempre el último y el único con color */
const quick = q => [q('undo-2', 'Deshacer (Ctrl+Z)', () => history('undo'), 'mUndo'), q('redo-2', 'Rehacer (Ctrl+Y)', () => history('redo'), 'mRedo'), q('search', 'Buscar en el documento (Ctrl+F)', openFind), q('printer', 'Imprimir (Ctrl+P)', print), q('folder-open', 'Abrir (Ctrl+O)', () => openDialog()), el('button', { className: 'rb pri', title: 'Guardar (Ctrl+S)', html: ic('save') + '<span class="t">Guardar</span>', onclick: safe(() => save()) })]
function docState(t) { const u = $('#mUndo'), a = docApi(t); if (u && a?.can) { u.disabled = !a.can('undo'); $('#mRedo').disabled = !a.can('redo') } }
function countSoon(t) { clearTimeout(t.ct); t.ct = setTimeout(async () => { try { t.count = await docApi(t).count(); if (t === S.cur) countShow(t) } catch {} }, 700) }
function countShow(t) { const c = t.count; $('#dw').textContent = c ? `${c.pages ? `${c.pages} ${c.pages === 1 ? 'página' : 'páginas'}, ` : ''}${c.words.toLocaleString('es-ES')} ${c.words === 1 ? 'palabra' : 'palabras'}` : ''; zoomUi() }
function docZoom(t, z) { t.zoom = Math.round(Math.max(20, Math.min(400, z))); docApi(t).zoom(t.zoom); zoomUi() }
const docToPdf = async t => t.kind === 'sheet' ? Sh.toPdf(t) : call('docPdf', await docApi(t).bytes(), stem(t.name))
async function docPdfFile(t) {
  const path = await call('saveAs', { kind: 'pdf', name: (t.path ? t.path.replace(/\.[^.]+$/, '') : stem(t.name)) + '.pdf' }); if (!path) return
  await busy('Creando el PDF', async () => call('write', { path, bytes: await docToPdf(t) })); toast(`Guardado: ${base(path)}`, { action: 'Abrir PDF', fn: () => safe(openFiles)([path]) })
}
async function docPdfTab(t) { const i = await busy('Creando el PDF', async () => engine('openBytes', { bytes: await docToPdf(t), name: 'x.pdf' })); await addTab(i, stem(t.name) + '.pdf', null, true); setMode('editar') }
async function pdfToDoc() {
  const t = S.cur, has = await engine('hasText', { id: t.id })
  if (!has.some(Boolean)) return toast('Este PDF es un escaneo sin texto. Pásale antes «Reconocer texto (OCR)», en Herramientas.', { ms: 8000 })
  const b = await busy('Convirtiendo en documento', () => call('docFromPdf', { id: t.id })); await addDoc(b, stem(t.name) + '.docx', null, true)
  toast('El PDF original no cambia. Revisa el diseño: en páginas complejas puede variar.', { ms: 7000 })
}
function breakPage(t) { const d = t.frame.contentDocument; docApi(t).focus(); (d.activeElement || d).dispatchEvent(new t.frame.contentWindow.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, ctrlKey: true, bubbles: true, cancelable: true })) }
async function pageDialog(t) {
  const A = docApi(t), all = await A.sections(), s0 = all[0], cm = v => Math.round(v * 254) / 100, SIZES = { A4: [21, 29.7], A3: [29.7, 42], A5: [14.8, 21], Carta: [21.59, 27.94], Oficio: [21.59, 35.56] }
  const W = cm(s0.pageSetup.width), H = cm(s0.pageSetup.height), land = W > H, [a, b] = land ? [H, W] : [W, H], cur = Object.keys(SIZES).find(k => Math.abs(SIZES[k][0] - a) < 0.15 && Math.abs(SIZES[k][1] - b) < 0.15)
  const opt = (o, v) => { const x = el('select', {}, ...o.map(([k, l]) => el('option', { value: k, textContent: l }))); x.value = v; return x }, row = (l, i) => el('div', { className: 'fd' }, el('label', { textContent: l }), i)
  const size = opt([...(cur ? [] : [['', `Actual (${a} × ${b} cm)`]]), ...Object.keys(SIZES).map(k => [k, `${k} (${String(SIZES[k][0]).replace('.', ',')} × ${String(SIZES[k][1]).replace('.', ',')} cm)`])], cur || ''), or = opt([['p', 'Vertical'], ['l', 'Horizontal']], land ? 'l' : 'p')
  const M = [['top', 'Margen superior (cm)'], ['bottom', 'Margen inferior (cm)'], ['left', 'Margen izquierdo (cm)'], ['right', 'Margen derecho (cm)']].map(([k, l]) => [k, l, el('input', { type: 'number', step: 0.1, min: 0, max: 15, value: cm(s0.margins[k]) })]), err = el('p', { className: 'err', hidden: true })
  modal({ title: 'Página', body: el('div', {}, row('Tamaño', size), row('Orientación', or), ...M.map(m => row(m[1], m[2])), err), buttons: [{ label: 'Cancelar' }, { label: 'Aplicar', cls: 'pri', fn: async close => {
    try {
      let [w, h] = size.value ? SIZES[size.value] : [a, b]; if (or.value === 'l') [w, h] = [h, w]
      const m = Object.fromEntries(M.map(([k, , i]) => [k, Math.max(0, +i.value || 0)])); if (m.left + m.right > w - 2 || m.top + m.bottom > h - 2) throw new Error('Los márgenes no dejan sitio para escribir. Usa valores más pequeños.')
      for (const x of all) {
        for (const r of [await A.doc().sections.setPageSetup({ target: x.address, width: w / 2.54, height: h / 2.54, orientation: or.value === 'l' ? 'landscape' : 'portrait' }), await A.doc().sections.setPageMargins({ target: x.address, ...Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / 2.54])) })]) if (r?.success === false && r.failure?.code !== 'NO_OP') throw new Error(r.failure?.message || 'No se ha podido cambiar la página.')
      }
      close(); A.focus()
    } catch (e) { err.textContent = e.message; err.hidden = false }
  } }] })
}
/* copia de recuperación cada 20 segundos, de documentos y de PDF */
let keepN = 0
async function keepAll() {
  if (keepN) return; keepN = 1
  try { for (const t of [...S.tabs]) if (t.kind !== 'cmp' && t.kind !== 'mod' && t.dirty && t.kept !== t.rev) { const rev = t.rev; t.keeping = (async () => { try { if (t.kind === 'sheet') { if (t.ready) await call('keepSheet', { key: t.key, name: t.name, path: t.path, sello: t.sello, data: docApi(t).save() }) } else if (t.kind === 'doc') await call('keep', { key: t.key, name: t.name, path: t.path, sello: t.sello, bytes: await docApi(t).bytes() }); else await call('keepPdf', { key: t.key, id: t.id, name: t.name, path: t.path, sello: t.sello }); t.kept = rev } catch (e) { console.error(e) } })(); await t.keeping } } finally { keepN = 0 }
}
setInterval(keepAll, 20000)
/* un Word o un Excel ocupan más de 100 MB. Si se deja a Chromium, puede tardar mucho en devolverlos. Hacen falta varias pasadas: cada una suelta lo que sujetaba la siguiente */
let tidyT; const tidy = () => { clearTimeout(tidyT); const go = n => { window.gc?.({ type: 'major', execution: 'async', flavor: 'last-resort' }); if (n) tidyT = setTimeout(go, 500, n - 1) }; tidyT = setTimeout(go, 2500, 3) }
async function closeTab(t) {
  await Ed.finish()
  if (t.dirty) {
    show(t)
    const r = await ask('¿Guardar los cambios?', `«${t.name}» tiene cambios sin guardar.`, [{ label: 'Cancelar', value: 'x' }, { label: 'No guardar', value: 'n' }, { label: 'Guardar', value: 's', cls: 'pri' }])
    if (r === 's') { if (!await save()) return false } else if (r !== 'n') return false
  }
  const i = S.tabs.indexOf(t); if (i < 0) return true; S.tabs.splice(i, 1); t.aviso?.remove(); if (t.kind === 'mod') await Md.close(t); else if (t.kind === 'cmp') { t.el.remove(); for (const d of t.docs) engine('close', { id: d.id }) } else { if (office(t)) { t.frame.remove(); Sh.forget(t); tidy() } else engine('close', { id: t.id }); await unkeep(t) }
  if (S.cur === t) { S.cur = null; const n = S.tabs[i] || S.tabs[i - 1]; n ? show(n) : home() } else drawTabs()
  return true
}
function drawTabs() {
  $('#tabs').replaceChildren(...S.tabs.map(t => el('div', { className: 'tab' + (t === S.cur ? ' on' : ''), title: t.path || t.name, role: 'tab', onclick: () => show(t), onauxclick: e => { if (e.button === 1) safe(closeTab)(t) } },
    el('span', { textContent: t.name }), t.dirty ? el('i', { title: 'Con cambios sin guardar' }) : null, el('button', { title: 'Cerrar', html: ic('x'), onclick: e => { e.stopPropagation(); safe(closeTab)(t) } }))))
  $('#tabs .on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); $('#homeBtn').classList.toggle('on', !S.cur); document.title = S.cur ? `${S.cur.name} - Folio` : 'Folio'
  const u = $('#mUndo'); if (u && S.cur?.info) { u.disabled = !S.cur.info.canUndo; $('#mRedo').disabled = !S.cur.info.canRedo }
}
/** Aplica un cambio en el motor. pages: páginas afectadas; sin ellas se recarga todo */
async function op(method, args, pages) {
  const t = S.cur
  const r = await engine(method, { id: t.id, ...args })
  t.dirty = true; t.rev++; t.info.canUndo = true; t.info.canRedo = false
  if (r?.pages) t.info = r
  if (pages) { await Promise.all(pages.map(p => refresh(t, p))); drawTabs() } else await reload(t, r?.pages ? r : null)
  return r
}
async function reload(t, info) { t.info = info || await engine('info', { id: t.id }); t.cache = null; if (t === S.cur) show(t, true) }
async function history(m) {
  const t = S.cur; if (office(t)) { docApi(t).run(m); docApi(t).focus(); return } if (!t?.info) return
  if (Ed.editing()) { document.execCommand(m); return }
  if (!t.info[m === 'undo' ? 'canUndo' : 'canRedo']) return
  const i = await engine(m, { id: t.id }); t.dirty = true; t.rev++; await reload(t, i)
}

/* ================= vista ================= */
let obs, gen = 0
const sizeOf = i => S.cur.info.pages[i], pageEl = i => pagesEl.children[i]
const cache = t => t.cache ||= new Map()
const text = (t, i) => { const c = cache(t); if (!c.has(i)) c.set(i, engine('text', { id: t.id, page: i })); return c.get(i) }
const leave = () => { const c = S.cur; if (!c) return; if (c.kind === 'cmp') c.keep = c.panes?.map(v => v.scrollTop); else c.scroll = view.scrollTop }
async function show(t, keep) {
  X.closeMenu(); if (S.cur && S.cur !== t) { await Ed.finish(); leave() }
  $('#mod').hidden = t.kind !== 'mod'; $('#docs').hidden = !office(t); if (t.kind !== 'sheet') Sh.drawPanel(null)
  if (t.kind === 'doc') return showDoc(t)
  if (t.kind === 'cmp') return showCmp(t)
  if (t.kind === 'mod') return showMod(t)
  if (t.kind === 'sheet') return showSheet(t)
  $('#status').classList.remove('doc')
  Ed.cancel(); closePop(); dropPlacer()
  const same = S.cur === t, top = same ? view.scrollTop : t.scroll
  S.cur = t
  $('#home').hidden = $('#cmp').hidden = true; for (const s of ['#work', '#modes', '#ribbon', '#status']) $(s).hidden = false
  if (!same && S.fit !== false) fit()
  gen++; build(); view.scrollTop = top
  $('#banner').hidden = !t.info.signed || t.okSigned
  $('#banner').replaceChildren(el('span', { textContent: 'Este PDF lleva una firma digital. Si lo modificas y lo guardas, esa firma dejará de ser válida.' }), el('button', { className: 'btn', textContent: 'Entendido', onclick: () => { t.okSigned = true; $('#banner').hidden = true } }))
  drawModes(); drawTabs(); drawSide(); if (S.mode === 'paginas') drawGrid(); found = null; if (!$('#find').hidden) safe(find)()
}
function showMod(t) {
  Ed.cancel(); closePop(); dropPlacer(); S.cur = t; for (const s of ['#home', '#work', '#ribbon', '#status', '#docs', '#cmp']) $(s).hidden = true
  $('#modes').hidden = false; Md.show(t); drawTabs()
}
function showCmp(t) {
  Ed.cancel(); closePop(); dropPlacer(); S.cur = t; for (const s of ['#home', '#work', '#ribbon', '#status', '#docs']) $(s).hidden = true
  $('#modes').hidden = $('#cmp').hidden = false; for (const x of S.tabs) if (x.kind === 'cmp' && x.el) x.el.hidden = x !== t
  if (!t.el) { $('#cmp').append(Cm.build(t)); if (t.res.list.length) setTimeout(() => Cm.jump(t, 0), 60) } else t.panes.forEach((v, i) => { v.scrollTop = t.keep?.[i] || 0 })
  cmpModes(); drawTabs()
}
function cmpModes() {
  const t = S.cur, n = t.res.list.length, b = (icon, label, title, d) => el('button', { className: 'rb', title, disabled: !n, html: ic(icon) + `<span class="t">${label}</span>`, onclick: () => Cm.jump(t, t.n + d) }), q = (icon, title, fn) => el('button', { className: 'q', title, 'aria-label': title, html: ic(icon), onclick: safe(fn) })
  $('#modes').replaceChildren(b('chevron-up', 'Anterior', 'Diferencia anterior (flecha arriba)', -1), b('chevron-down', 'Siguiente', 'Diferencia siguiente (flecha abajo)', 1), el('span', { className: 'hint', textContent: n ? `${Math.max(0, t.n) + 1} de ${n}` : 'Sin diferencias en el texto' }), el('span', { className: 'sep' }), el('span', { className: 'key old', textContent: 'Quitado' }), el('span', { className: 'key new', textContent: 'Añadido' }), q('folder-open', 'Abrir (Ctrl+O)', () => openDialog()))
}
async function addCompare(t) { await Ed.finish(); S.tabs.push(t); show(t) }
function home() {
  Ed.cancel(); X.closeMenu(); leave(); S.cur = null; Sh.drawPanel(null)
  for (const s of ['#mod', '#docs', '#cmp', '#work', '#modes', '#ribbon', '#status']) $(s).hidden = true
  for (const s of ['#modes', '#ribbon']) $(s).replaceChildren() // sus botones sujetan en memoria el último documento cerrado
  $('#home').hidden = false; drawTabs()
  H.draw()
}
function fit() { const w = Math.max(...S.cur.info.pages.map(p => p.w)); S.zoom = Math.max(0.2, Math.min(2, ((view.clientWidth || innerWidth - 172) - 66) / (w * 96 / 72))); S.zoom = Math.min(S.zoom, 1.5); zoomUi() }
function build() {
  const t = S.cur, z = k(); obs?.disconnect()
  pagesEl.replaceChildren(...t.info.pages.map((p, i) => { const e = el('div', { className: 'page', style: { width: p.w * z + 'px', height: p.h * z + 'px' } }, el('canvas')); e.i = i; return e }))
  obs = new IntersectionObserver(es => es.forEach(e => { e.target.vis = e.isIntersecting; if (e.isIntersecting) paint(e.target); else if (e.target.done) { const c = $('canvas', e.target); if (!Ed.editing()) { c.width = c.height = 0; e.target.done = false; clearLayers(e.target) } } }), { root: view, rootMargin: '900px 0px' })
  for (const e of pagesEl.children) obs.observe(e)
  $('#total').textContent = 'de ' + t.info.pages.length; track()
}
const clearLayers = e => [...e.children].forEach(c => { if (c.tagName !== 'CANVAS' && !placer?.els.includes(c)) c.remove() })
async function paint(e, force) {
  const t = S.cur, g = gen; if (!t || (e.done === S.zoom && !force)) return; e.done = S.zoom
  const p = t.info.pages[e.i]; let s = k() * devicePixelRatio; s = Math.min(s, Math.sqrt(16e6 / (p.w * p.h)))
  try {
    const r = await engine('render', { id: t.id, page: e.i, scale: s }); if (g !== gen || !e.isConnected || !e.vis) { e.done = false; return }
    const c = $('canvas', e); c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.data.buffer, r.data.byteOffset, r.data.byteLength), r.w, r.h), 0, 0)
    await layers(e)
  } catch (x) { if (g === gen) console.error(x) }
}
async function refresh(t, i) {
  cache(t).delete(i); if (t !== S.cur) return
  const e = pageEl(i); if (e?.vis) await paint(e, true); else if (e) e.done = false
  const th = $('#thumbs').children[i]; if (th) { th.done = false; if (th.vis) thumb(th, 112) }
}
const box = (r, cls, tag = 'div') => { const z = k(); return el(tag, { className: cls, style: { left: r[0] * z + 'px', top: r[1] * z + 'px', width: (r[2] - r[0]) * z + 'px', height: (r[3] - r[1]) * z + 'px' } }) }
const at = (e, ev) => { const r = e.getBoundingClientRect(); return [(ev.clientX - r.left) / k(), (ev.clientY - r.top) / k()] }
async function layers(e) {
  const t = S.cur, i = e.i, g = gen; if (!t?.info) return
  const d = await text(t, i); if (g !== gen || !e.isConnected || t !== S.cur) return
  t.texts ||= {}; e.data = d; if (Ed.editing()?.i === i && Ed.editing().page === e) return
  clearLayers(e); const z = k(), m = S.mode, tool = S.tool
  if (m === 'editar' && !['redact', 'text'].includes(tool)) {
    const L = el('div', { className: 'showall' })
    d.images.forEach(im => { if (im.bbox[2] - im.bbox[0] < sizeOf(i).w * 0.95 || im.bbox[3] - im.bbox[1] < sizeOf(i).h * 0.95) { const b = box(im.bbox, 'blk img' + (im.alone ? '' : ' fixed') + (im.top ? ' top' : '')); b.title = im.alone ? 'Imagen: pincha para moverla, cambiar su tamaño o borrarla' : 'Esta imagen se cruza con otra y no se puede mover sin estropearla'; if (im.alone) b.onclick = () => pickImage(e, im); L.append(b) } })
    d.groups.forEach(q => { const b = box([q.x0 - 1, q.y0, q.x1 + 1, q.y1], 'blk' + (q.fixed ? ' fixed' : '')); if (q.fixed) b.title = 'El texto girado no se puede editar'; else b.onclick = ev => safe(Ed.start)(i, q, [ev.clientX, ev.clientY]); L.append(b) })
    e.append(L)
  }
  if (m === 'leer' || m === 'comentar') {
    const L = el('div', { className: 'tl' }), c = document.createElement('canvas').getContext('2d')
    for (const q of d.groups) for (const l of q.lines) { if (q.fixed) continue; for (const r of l.runs) { const px = r.size * z, s = el('span', { textContent: r.t }); c.font = `${px}px sans-serif`; const w = c.measureText(r.t).width || 1; Object.assign(s.style, { font: `${px}px/1 sans-serif`, left: r.x * z + 'px', top: (l.base - r.size * 0.88) * z + 'px', transform: `scaleX(${(r.x1 - r.x) * z / w})` }); s.q = [l.base - l.size * 0.86, l.base + l.size * 0.22]; L.append(s) } L.append(el('br')) }
    e.append(L)
    const K = el('div', { className: 'lk' })
    if (m === 'leer') for (const l of d.links) { const a = box(l.rect, '', 'a'); a.title = l.uri || `Ir a la página ${l.page + 1}`; a.onclick = () => l.uri ? call('openLink', l.uri) : l.page >= 0 && go(l.page); K.append(a) }
    if (m === 'leer') for (const w of d.widgets) K.append(field(i, w))
    if (m === 'comentar' && (!tool || tool === 'note')) for (const a of d.annots) { const b = box(a.rect, 'an'); b.style.pointerEvents = 'auto'; b.title = a.contents || 'Pincha para ver o borrar'; b.onclick = ev => { ev.stopPropagation(); annotPop(e, a) }; K.append(b) }
    e.append(K)
  }
  if (found) hits(e)
  if (tool && !['hl', 'ul', 'st'].includes(tool)) e.append(drawLayer(e))
}
const redraw = () => { for (const e of pagesEl.children) if (e.vis && e.done) layers(e) }
/* formularios */
let fieldWait = Promise.resolve()
function field(i, w) {
  const set = v => { fieldWait = op('setField', { page: i, k: w.k, value: v }, [i]).catch(fail) }
  let f
  if (['checkbox', 'radiobutton'].includes(w.type)) { f = box(w.rect, 'w', 'button'); f.onclick = () => set() }
  else if (w.options) { f = box(w.rect, 'w', 'select'); f.append(el('option', { value: '', textContent: '' }), ...w.options.map(o => el('option', { value: o, textContent: o }))); f.value = w.value; f.onchange = () => set(f.value); f.style.color = 'transparent'; f.onfocus = () => { f.style.color = '' } }
  else if (w.type === 'text') {
    f = box(w.rect, 'w', w.multiline ? 'textarea' : 'input'); f.value = w.value; f.style.fontSize = Math.min(12, (w.rect[3] - w.rect[1]) * 0.7) * k() + 'px'; f.style.color = 'transparent'; f.onfocus = () => { f.style.color = '' }; f.onblur = () => { f.style.color = 'transparent'; if (f.value !== w.value) { w.value = f.value; set(f.value) } }
  } else { const firma = w.type === 'signature' && !w.firmado; f = box(w.rect, 'w' + (firma ? ' hueco' : ''), firma ? 'button' : 'div'); if (firma) { f.title = 'Pincha para firmar aquí con tu certificado'; f.onclick = safe(() => Ct.firmar({ page: i, k: w.k, rect: w.rect })) } else if (w.firmado) { f.classList.add('firmado'); f.title = 'Aquí ya hay una firma digital' } }
  f.disabled = w.readOnly; if (w.label && !f.title) f.title = w.label; return f
}
/* ================= dibujar ================= */
function drawLayer(e) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', S.tool === 'text' || S.tool === 'note' ? 'click' : 'draw')
  const z = k(), i = e.i, tool = S.tool
  svg.addEventListener('pointerdown', ev => {
    if (ev.button) return; ev.preventDefault(); const p0 = at(e, ev)
    if (tool === 'text') { S.tool = null; safe(async () => { const pr = Ed.start(i, null, p0); svg.remove(); await pr })(); return }
    if (tool === 'note') { notePop(e, p0); return }
    svg.setPointerCapture(ev.pointerId); const pts = [p0], n = document.createElementNS(svg.namespaceURI, tool === 'ink' ? 'polyline' : tool === 'line' || tool === 'arrow' ? 'line' : tool === 'circle' ? 'ellipse' : 'rect')
    n.setAttribute('fill', tool === 'redact' ? '#000' : 'none'); n.setAttribute('stroke', tool === 'redact' ? '#000' : S.color); n.setAttribute('stroke-width', 2 * z); n.setAttribute('stroke-linecap', 'round'); svg.append(n)
    const A = o => { for (const [a, b] of Object.entries(o)) n.setAttribute(a, b) }
    const mv = q => {
      const p = at(e, q); if (tool === 'ink') { pts.push(p); A({ points: pts.map(v => v.map(c => c * z).join()).join(' ') }) } else {
        pts[1] = p; const [a, b] = [p0, p].map(v => v.map(c => c * z)), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1])
        A(n.tagName === 'line' ? { x1: a[0], y1: a[1], x2: b[0], y2: b[1] } : n.tagName === 'ellipse' ? { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2 } : { x, y, width: w, height: h })
      }
    }
    svg.addEventListener('pointermove', mv)
    svg.addEventListener('pointerup', safe(async () => {
      svg.removeEventListener('pointermove', mv); const q = pts.at(-1); if (pts.length < 2 || (tool !== 'ink' && Math.hypot(q[0] - p0[0], q[1] - p0[1]) < 4)) { n.remove(); return }
      const r = [Math.min(p0[0], q[0]), Math.min(p0[1], q[1]), Math.max(p0[0], q[0]), Math.max(p0[1], q[1])], c = rgb(S.color)
      if (tool === 'redact') await op('redact', { page: i, rects: [r] }, [i])
      else await op('annotate', { page: i, color: c, width: 2, ...(tool === 'ink' ? { type: 'Ink', points: [pts] } : tool === 'line' ? { type: 'Line', points: [p0, q] } : tool === 'arrow' ? { type: 'Arrow', points: [p0, q] } : { type: tool === 'circle' ? 'Circle' : 'Square', rect: r }) }, [i])
    }), { once: true })
  })
  return svg
}
async function markup(type) {
  const s = getSelection(); if (s.isCollapsed) return false
  const r = s.getRangeAt(0), z = k(), by = new Map()
  for (const e of pagesEl.children) {
    const L = $('.tl', e); if (!L || !r.intersectsNode(L)) continue
    const pr = e.getBoundingClientRect()
    for (const sp of L.children) if (sp.tagName === 'SPAN' && r.intersectsNode(sp)) {
      const q = document.createRange(); q.selectNodeContents(sp)
      if (sp.contains(r.startContainer)) q.setStart(r.startContainer, r.startOffset); if (sp.contains(r.endContainer)) q.setEnd(r.endContainer, r.endOffset)
      const b = q.getBoundingClientRect(); if (b.width < 1) continue
      const x0 = (b.left - pr.left) / z, x1 = (b.right - pr.left) / z, l = by.get(e.i) || [], p = l.at(-1)
      if (p && p.y === sp.q[0] && x0 - p.x1 < 12 && x0 >= p.x0) p.x1 = x1; else l.push({ x0, x1, y: sp.q[0], y1: sp.q[1] }); by.set(e.i, l)
    }
  }
  s.removeAllRanges()
  for (const [page, l] of by) await op('annotate', { page, type, color: type === 'Highlight' ? rgb(S.hl || '#ffe14d') : rgb(S.color), quads: l.map(q => [q.x0, q.y, q.x1, q.y, q.x0, q.y1, q.x1, q.y1]) }, [page])
  return by.size > 0
}
const MARK = { hl: 'Highlight', ul: 'Underline', st: 'StrikeOut' }
view.addEventListener('pointerup', ev => { if (MARK[S.tool] && ev.button === 0) setTimeout(safe(() => markup(MARK[S.tool]))) })
view.addEventListener('pointerdown', ev => {
  if (Ed.editing() && !ev.target.closest('.te,.grab,.rz')) { ev.preventDefault(); ev.stopPropagation(); safe(Ed.finish)() }
  if (placer && !ev.target.closest('.placer,.grab')) { ev.preventDefault(); ev.stopPropagation(); if (!placer.suelto) safe(placer.done)(); else { const e = ev.target.closest('.page'); if (e) { const [x, y] = at(e, ev), r = placer.rect(), w = r[2] - r[0], h = r[3] - r[1], p = sizeOf(e.i), X = Math.max(0, Math.min(p.w - w, x - w / 2)), Y = Math.max(0, Math.min(p.h - h, y - h / 2)); placer.suelto(e.i, [X, Y, X + w, Y + h]) } } }
  if (!ev.target.closest('.pop')) closePop()
}, true)
let pop; const closePop = () => { pop?.remove(); pop = null }
function openPop(e, x, y, ...kids) { closePop(); pop = el('div', { className: 'pop', style: { left: Math.max(4, Math.min(x * k(), e.clientWidth - 254)) + 'px', top: y * k() + 'px' } }, ...kids); e.append(pop); $('textarea', pop)?.focus() }
function notePop(e, p) { const a = el('textarea', { placeholder: 'Escribe la nota' }); openPop(e, p[0] + 12, p[1], a, el('div', { className: 'row' }, el('button', { className: 'btn', textContent: 'Cancelar', onclick: closePop }), el('button', { className: 'btn pri', textContent: 'Añadir nota', onclick: safe(async () => { const text = a.value.trim(); closePop(); if (text) await op('annotate', { page: e.i, type: 'Text', rect: p, color: [0.95, 0.76, 0.18], text }, [e.i]) }) }))) }
function annotPop(e, a) {
  const x = el('textarea', { value: a.contents, placeholder: 'Sin texto' })
  openPop(e, a.rect[0], a.rect[3] + 6, x, el('div', { className: 'row' }, el('button', { className: 'btn', html: ic('trash-2') + 'Borrar', onclick: safe(() => { closePop(); return op('editAnnot', { page: e.i, k: a.k, remove: true }, [e.i]) }) }), el('button', { className: 'btn pri', textContent: 'Aplicar', onclick: safe(async () => { const v = x.value; closePop(); if (v !== a.contents) await op('editAnnot', { page: e.i, k: a.k, contents: v }, [e.i]) }) })))
}
/* ================= colocar imágenes y firmas ================= */
let placer; function dropPlacer() { placer?.els.forEach(x => x.remove()); placer = null }
function place(e, rect, url, done, remove, { listo = 'Listo', suelto } = {}) { // suelto(página, rect): vuelve a ponerlo en otro sitio. Con él, solo cuenta pulsar el botón: irse a otra cosa no hace nada
  dropPlacer(); const z = k(), b = box(rect, 'placer'), h = el('div', { className: 'h' }); if (url) b.append(el('img', { src: url })); b.append(h)
  const bar = el('div', { className: 'grab' }, remove ? el('button', { html: ic('trash-2') + 'Borrar', onclick: safe(() => { dropPlacer(); return remove() }) }) : el('button', { html: ic('x') + 'Cancelar', onclick: dropPlacer }), el('button', { html: ic('check') + esc(listo), onclick: () => safe(placer.done)() }))
  const pos = () => { bar.style.left = b.offsetLeft + 'px'; bar.style.top = (b.offsetTop > 34 ? b.offsetTop - 32 : b.offsetTop + b.offsetHeight + 6) + 'px' }, ratio = (rect[2] - rect[0]) / (rect[3] - rect[1]), first = rect + ''
  e.append(b, bar); pos()
  Ed.drag(h, (dx, dy, o) => { const w = Math.max(12, o.w + dx); b.style.width = w + 'px'; b.style.height = w / ratio + 'px'; pos() }, () => ({ w: b.offsetWidth }))
  Ed.drag(b, (dx, dy, o) => { b.style.left = o.l + dx + 'px'; b.style.top = o.t + dy + 'px'; pos() }, () => ({ l: parseFloat(b.style.left), t: parseFloat(b.style.top) }))
  const g = p => parseFloat(b.style[p]) / z, donde = () => [g('left'), g('top'), g('left') + g('width'), g('top') + g('height')]
  placer = { els: [b, bar], i: e.i, suelto, rect: donde, done: async () => { const r = donde(); dropPlacer(); if (url || r.some((v, j) => Math.abs(v - rect[j]) > 0.3)) await done(r) } }
}
function pickImage(e, im) { place(e, im.bbox, null, r => op('editImage', { page: e.i, k: im.k, rect: r }, [e.i]), () => op('editImage', { page: e.i, k: im.k, rect: null }, [e.i])) }
const colocado = () => placer?.suelto ? dropPlacer() : placer?.done()
function placeNew(img, width, fn, listo) {
  const e = pageEl(S.cur.page), p = sizeOf(e.i), w = Math.min(width, p.w * 0.8), h = w * img.h / img.w, z = k()
  const y = Math.max(20, Math.min(p.h - h - 20, (view.scrollTop + view.clientHeight / 2 - e.offsetTop) / z - h / 2)); const x = (p.w - w) / 2
  if (fn) { const pon = (i, r) => place(pageEl(i), r, img.url, q => fn(i, q), null, { listo, suelto: pon }); return pon(e.i, [x, y, x + w, y + h]) }
  place(e, [x, y, x + w, y + h], img.url, r => op('addImage', { page: e.i, bytes: img.bytes, rect: r }, [e.i]))
}
async function insertImage() { const [f] = await call('pick', { kind: 'image' }); if (f) { const im = await imageBytes(await call('readImage', f)); if (im.w * im.h > 12e6) toast('La imagen es muy grande; si el PDF pesa demasiado, pásale «Comprimir».'); placeNew(im, 240) } }
function sign() {
  const use = im => { S.sign = { url: im.url, w: im.w, h: im.h }; call('sign', S.sign); placeNew({ ...im, bytes: im.bytes || bytesOf(im.url) }, 150) }
  if (!S.cur) return
  let mode = 'draw', strokes = [], ink = '#12307a'
  const cv = el('canvas', { className: 'sg', width: 1024, height: 380 }), x = cv.getContext('2d'), tx = el('input', { type: 'text', placeholder: 'Tu nombre' })
  const draw = () => { x.clearRect(0, 0, 1024, 380); x.strokeStyle = x.fillStyle = ink; x.lineCap = x.lineJoin = 'round'; if (mode === 'text') { let s = 130; const f = () => { x.font = `italic ${s}px "Segoe Script","Ink Free","Brush Script MT",cursive` }; f(); while (x.measureText(tx.value).width > 940 && s > 20) { s -= 5; f() } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(tx.value, 512, 190) } else for (const s of strokes) { x.lineWidth = 6; x.beginPath(); s.forEach((p, i) => { if (!i) x.moveTo(...p); else { const q = s[i - 1]; x.quadraticCurveTo(...q, (q[0] + p[0]) / 2, (q[1] + p[1]) / 2) } }); x.stroke() } }
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 1024 / r.width, (e.clientY - r.top) * 380 / r.height] }
  cv.onpointerdown = e => { if (mode !== 'draw') return; cv.setPointerCapture(e.pointerId); strokes.push([pt(e)]) }; cv.onpointermove = e => { if (mode === 'draw' && e.buttons && strokes.length) { strokes.at(-1).push(pt(e)); draw() } }
  const seg = el('div', { className: 'seg' }), row = el('div', { className: 'fd', hidden: true }, el('label', { textContent: 'Nombre' }), tx); tx.oninput = draw
  const set = m => { mode = m; row.hidden = m !== 'text'; [...seg.children].forEach(b => b.classList.toggle('on', b.m === m)); draw(); if (m === 'text') tx.focus() }
  for (const [m, l] of [['draw', 'Dibujar'], ['text', 'Escribir']]) { const b = el('button', { textContent: l, onclick: () => set(m) }); b.m = m; seg.append(b) }
  seg.append(el('button', { textContent: 'Subir una foto', onclick: safe(async () => { const [f] = await call('pick', { kind: 'image' }); if (f) { close(); use(await imageBytes(await call('readImage', f), true)) } }) }))
  const color = el('select', {}, el('option', { value: '#12307a', textContent: 'Azul' }), el('option', { value: '#111111', textContent: 'Negro' })); color.onchange = () => { ink = color.value; draw() }
  const old = S.sign ? el('div', { style: { marginBottom: '14px', display: 'flex', gap: '12px', alignItems: 'center' } }, el('img', { src: S.sign.url, style: { height: '54px', maxWidth: '240px', objectFit: 'contain', background: '#fff', border: '1px solid var(--edge)' } }), el('button', { className: 'btn', textContent: 'Usar esta firma', onclick: () => { close(); use(S.sign) } })) : null
  const err = el('p', { className: 'err', hidden: true })
  const close = modal({ title: 'Firmar', width: 580, body: el('div', {}, old, seg, row, cv, el('div', { className: 'fd', style: { marginTop: '12px' } }, el('label', { textContent: 'Tinta' }), color), el('p', { style: { color: 'var(--soft)', margin: 0 } }, 'Es una firma dibujada. Para trámites oficiales, ', el('button', { className: 'enl', textContent: 'firma con tu certificado', onclick: () => { close(); T.runTool('cert') } }), '.'), err),
    buttons: [{ label: 'Borrar trazo', fn: () => { strokes = []; tx.value = ''; draw() } }, { label: 'Colocar en la página', cls: 'pri', fn: c => {
      const d = x.getImageData(0, 0, 1024, 380).data; let a = 1024, b = 0, t = 380, u = 0; for (let j = 0; j < 380; j++) for (let i = 0; i < 1024; i++) if (d[(j * 1024 + i) * 4 + 3]) { a = Math.min(a, i); b = Math.max(b, i); t = Math.min(t, j); u = Math.max(u, j) }
      if (b <= a) { err.textContent = 'Dibuja o escribe tu firma primero.'; err.hidden = false; return }
      const o = el('canvas', { width: b - a + 9, height: u - t + 9 }); o.getContext('2d').drawImage(cv, -a + 4, -t + 4); c(); use({ url: o.toDataURL('image/png'), w: o.width, h: o.height })
    } }] }); set('draw')
}

/* ================= cinta ================= */
const MODES = [['leer', 'Leer'], ['editar', 'Editar'], ['comentar', 'Comentar'], ['paginas', 'Páginas'], ['herramientas', 'Herramientas']]
function drawModes() {
  const q = (icon, title, fn, id = '') => el('button', { id, className: 'q', title, 'aria-label': title, html: ic(icon), onclick: safe(fn) })
  $('#modes').replaceChildren(el('div', { className: 'seg2' }, ...MODES.map(([m, l], i) => el('button', { textContent: l, title: `Alt+${i + 1}`, className: S.mode === m ? 'on' : '', onclick: () => setMode(m) }))), el('span', { className: 'sep' }),
    ...quick(q))
  ribbon()
}
async function setMode(m) { await Ed.finish(); await colocado(); S.mode = m; S.tool = null; closePop(); const g = m === 'paginas'; $('#grid').hidden = !g; view.hidden = g; $('#side').classList.toggle('off', !!(g || S.noSide)); drawModes(); drawTabs(); if (g) { $('#grid').replaceChildren(); drawGrid() } else redraw() }
async function setTool(t) { await Ed.finish(); await colocado(); S.tool = S.tool === t ? null : t; ribbon(); redraw() }
function ribbon() {
  const R = $('#ribbon'), b = (icon, label, fn, o = {}) => el('button', { className: 'rb' + (label ? '' : ' icon') + (o.on ? ' on' : '') + (o.pri ? ' pri' : ''), title: o.title || label, html: ic(icon) + (label ? `<span class="t">${esc(label)}</span>` : ''), disabled: !!o.off, onmousedown: e => e.preventDefault(), onclick: safe(fn), ...(o.data || {}) }), hr = () => el('hr')
  const tool = (icon, label, t, title) => b(icon, label, () => setTool(t), { on: S.tool === t, title }), hint = t => el('span', { className: 'hint', textContent: t })
  const col = (cls, v, fn, title) => { const i = el('input', { type: 'color', className: cls, value: v, title }); i.oninput = () => fn(i.value); return i }
  let L = []
  if (S.mode === 'leer') L = [b('panel-left', 'Panel lateral', () => { S.noSide = !S.noSide; $('#side').classList.toggle('off', S.noSide) }), hr(), b('type', 'Editar texto', () => setMode('editar')), b('signature', 'Firmar', sign), b('file-pen-line', 'Editar como Word', pdfToDoc, { title: 'Convierte el PDF en un documento con párrafos y tablas para escribir en él' }), b('save', 'Guardar como', () => save(true))]
  if (S.mode === 'editar') {
    const f = el('select', { className: 'font', title: 'Tipo de letra' }, ...S.fonts.map(x => el('option', { textContent: x.name }))); f.value = S.newFont || Ed.matchFont('Calibri')?.name; f.onchange = () => safe(Ed.format)('font', f.value)
    const s = el('input', { type: 'number', className: 'fsize', min: 2, max: 300, step: 0.5, value: S.newSize || 11, title: 'Tamaño' }); s.onchange = () => Ed.format('size', s.value); s.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); Ed.format('size', s.value) } }
    const fmt = (icon, c, t) => b(icon, '', () => Ed.format(c), { title: t, off: !Ed.editing(), data: { 'data-c': c } }), al = (icon, v, t) => b(icon, '', () => Ed.format('align', v), { title: t, off: !Ed.editing(), data: { 'data-al': v } })
    L = [tool('text-cursor-input', 'Añadir texto', 'text', 'Pincha después donde quieras escribir'), b('image-plus', 'Imagen', insertImage), b('signature', 'Firma', sign), tool('eye-off', 'Censurar', 'redact', 'Arrastra sobre lo que quieras tachar y borrar del archivo'), hr(), f, s, fmt('bold', 'bold', 'Negrita'), fmt('italic', 'italic', 'Cursiva'), fmt('underline', 'underline', 'Subrayado'), col('fcolor', S.newColor || '#000000', v => Ed.format('color', v), 'Color del texto'), hr(), al('align-left', 'left', 'Alinear a la izquierda'), al('align-center', 'center', 'Centrar'), al('align-right', 'right', 'Alinear a la derecha'), al('align-justify', 'justify', 'Justificar')]
    if (!Ed.editing()) L.push(hint(S.tool === 'text' ? 'Pincha donde quieras escribir.' : S.tool === 'redact' ? 'Arrastra sobre lo que quieras eliminar.' : 'Pincha en un párrafo para cambiarlo.'))
  }
  if (S.mode === 'comentar') {
    const mk = (icon, label, t) => b(icon, label, async () => { if (!getSelection().isCollapsed && S.tool !== t) { await markup(MARK[t]); return } setTool(t) }, { on: S.tool === t })
    L = [mk('highlighter', 'Resaltar', 'hl'), col('', S.hl || '#ffe14d', v => { S.hl = v }, 'Color del marcador'), mk('underline', '', 'ul'), mk('strikethrough', '', 'st'), hr(), tool('sticky-note', 'Nota', 'note'), hr(), tool('pencil', 'Dibujar', 'ink'), tool('move-up-right', '', 'arrow', 'Flecha'), tool('minus', '', 'line', 'Línea'), tool('square', '', 'square', 'Rectángulo'), tool('circle', '', 'circle', 'Elipse'), col('', S.color, v => { S.color = v }, 'Color del trazo'), hint(MARK[S.tool] ? 'Selecciona texto para marcarlo.' : S.tool ? '' : 'Pincha en un comentario para verlo o borrarlo.')]
    L[2].title = 'Raya por debajo'; L[3].title = 'Tachar'
  }
  if (S.mode === 'paginas') {
    const t = S.cur, sel = [...t.sel].sort((a, c) => a - c), off = !sel.length, all = sel.length === t.info.pages.length
    const go = (m, a) => op(m, a)
    L = [b('rotate-ccw', '', () => go('rotate', { pages: sel, by: -90 }), { off, title: 'Girar a la izquierda' }), b('rotate-cw', 'Girar', () => go('rotate', { pages: sel, by: 90 }), { off }), b('trash-2', 'Borrar', async () => { if (all) return toast('Un PDF necesita al menos una página.'); const s = new Set(sel); t.sel.clear(); await go('arrange', { order: t.info.pages.map((_, i) => i).filter(i => !s.has(i)) }) }, { off }), b('copy', 'Duplicar', () => go('duplicate', { pages: sel }), { off }), b('file-output', 'Extraer a otro PDF', async () => addTab(await engine('extract', { id: t.id, pages: sel }), stem(t.name) + ' - extracto.pdf', null, true), { off }), hr(),
      b('file-plus-2', 'Página en blanco', () => go('insertBlank', { at: sel.length ? sel.at(-1) + 1 : t.info.pages.length })), b('file-input', 'Insertar archivo', async () => { const f = await call('pick', { kind: 'mix', multi: true }); if (!f.length) return; const files = []; for (const path of f) { let password; const ok = await withPassword(path, p => (password = p, engine('peek', { path, password: p }))); if (ok) files.push({ path, password }) } if (files.length) await busy('Insertando', () => go('insertFiles', { at: sel.length ? sel.at(-1) + 1 : t.info.pages.length, files })) }), hr(),
      b('check', all ? 'Quitar selección' : 'Seleccionar todo', () => { all ? t.sel.clear() : t.info.pages.forEach((_, i) => t.sel.add(i)); marks() }), hint(sel.length ? `${sel.length} ${sel.length === 1 ? 'página seleccionada' : 'páginas seleccionadas'}` : 'Arrastra las páginas para ordenarlas.')]
  }
  if (S.mode === 'herramientas') {
    const off = ['edit', 'arrange', 'newdoc', 'opendoc'], ok = T.TOOLS.filter(t => !off.includes(t.key) && t.g !== 'Excel'), G = [...new Set(ok.map(t => t.g))], item = t => ({ icon: t.icon, t: t.t, d: t.d, run: () => T.runTool(t.key) })
    const gb = (label, icon, list) => { const x = el('button', { className: 'rb drop', 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: ic(icon) + `<span class="t">${esc(label)}</span>` + ic('chevron-down'), title: label, onclick: () => X.menu(x, list.map(item)) }); return x }
    const IC = { Organizar: 'layers', Convertir: 'arrow-left-right', Editar: 'pencil', Seguridad: 'lock', 'Ahorrar tiempo': 'zap' }
    L = [...G.filter(g => !['Escribir', 'Excel'].includes(g)).map(g => gb(g, IC[g] || 'layers', ok.filter(t => t.g === g || (g === 'Editar' && t.g === 'Escribir')))), hr(), ...T.favs(14).filter(t => t.g !== 'Excel' && !off.includes(t.key)).slice(0, 4).map(t => Object.assign(b(t.icon, t.t, () => T.runTool(t.key), { title: t.d }), { fav: 1 }))]
  }
  R.replaceChildren(...L); R.classList.toggle('one', S.mode === 'herramientas'); for (const x of [...R.children].reverse()) if (x.fav && R.scrollWidth > R.clientWidth) x.remove(); if (S.mode === 'editar') Ed.sync()
}
/* ================= miniaturas y páginas ================= */
const thumbObs = root => new IntersectionObserver(es => es.forEach(e => { e.target.vis = e.isIntersecting; if (e.isIntersecting) thumb(e.target, e.target.w) }), { root, rootMargin: '200px' })
let sObs, gObs
async function thumb(e, w) { if (e.done) return; e.done = true; const t = S.cur, g = gen, p = t.info.pages[e.i]; try { const r = await engine('render', { id: t.id, page: e.i, scale: Math.min(w / p.w, 1.4 * w / p.h) * devicePixelRatio }); if (g !== gen) return; const c = $('canvas', e); c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.data.buffer, r.data.byteOffset, r.data.byteLength), r.w, r.h), 0, 0) } catch {} }
function mini(i, cls, w) { const p = S.cur.info.pages[i], s = Math.min(w / p.w, 1.4 * w / p.h), e = el('button', { className: cls }, el('canvas', { style: { width: p.w * s + 'px', height: p.h * s + 'px' } }), String(i + 1)); e.i = i; e.w = w; return e }
function drawSide() {
  const t = S.cur; $('#side').classList.toggle('off', !!S.noSide || S.mode === 'paginas')
  const tab = v => { $('#thumbs').hidden = v; $('#outline').hidden = !v; [...$('#sideTabs').children].forEach((b, i) => b.classList.toggle('on', !!i === v)) }
  $('#sideTabs').replaceChildren(el('button', { textContent: 'Páginas', onclick: () => tab(false) }), ...(t.info.outline.length ? [el('button', { textContent: 'Índice', onclick: () => tab(true) })] : [])); tab(false)
  $('#outline').replaceChildren(...t.info.outline.map(o => el('button', { textContent: o.title, style: { paddingLeft: 6 + o.depth * 12 + 'px' }, onclick: () => go(o.page) })))
  sObs?.disconnect(); sObs = thumbObs($('#thumbs')); const keep = $('#thumbs').scrollTop
  $('#thumbs').replaceChildren(...t.info.pages.map((_, i) => { const e = mini(i, 'th', 112); e.onclick = () => go(i); sObs.observe(e); return e })); $('#thumbs').scrollTop = keep; track()
}
const marks = () => { for (const e of $('#grid').children) e.classList.toggle('on', S.cur.sel.has(e.i)); ribbon() }
function drawGrid() {
  const t = S.cur, G = $('#grid'), keep = G.scrollTop; for (const i of t.sel) if (i >= t.info.pages.length) t.sel.delete(i)
  gObs?.disconnect(); gObs = thumbObs(G); let from = null
  G.replaceChildren(...t.info.pages.map((_, i) => {
    const e = mini(i, 'gp', 126); e.draggable = true
    e.onclick = v => { if (v.shiftKey && t.last !== undefined) for (let j = Math.min(i, t.last); j <= Math.max(i, t.last); j++) t.sel.add(j); else if (v.ctrlKey || v.metaKey) t.sel.has(i) ? t.sel.delete(i) : t.sel.add(i); else { const only = t.sel.has(i) && t.sel.size === 1; t.sel.clear(); if (!only) t.sel.add(i) } t.last = i; marks() }
    e.ondblclick = async () => { await setMode('leer'); go(i) }
    e.ondragstart = v => { if (!t.sel.has(i)) { t.sel.clear(); t.sel.add(i); marks() } from = [...t.sel].sort((a, b) => a - b); v.dataTransfer.setData('folio', '1'); v.dataTransfer.effectAllowed = 'move' }
    const side = v => { const r = e.getBoundingClientRect(); return v.clientX > r.left + r.width / 2 }
    e.ondragover = v => { if (!from) return; v.preventDefault(); e.classList.toggle('after', side(v)); e.classList.toggle('before', !side(v)) }
    e.ondragleave = () => e.classList.remove('before', 'after')
    e.ondrop = safe(async v => { if (!from) return; v.preventDefault(); const to = i + (side(v) ? 1 : 0), s = new Set(from), all = t.info.pages.map((_, j) => j), order = [...all.filter(j => j < to && !s.has(j)), ...from, ...all.filter(j => j >= to && !s.has(j))], n = from.length, st = order.indexOf(from[0]); from = null; e.classList.remove('before', 'after'); if (order.every((x, j) => x === j)) return; t.sel = new Set(Array.from({ length: n }, (_, j) => st + j)); await op('arrange', { order }) })
    e.ondragend = () => { from = null }; gObs.observe(e); return e
  })); G.scrollTop = keep; marks()
}
/* ================= navegar, zoom, buscar ================= */
function go(i) { const e = pageEl(i); if (!e) return; if (S.mode === 'paginas') setMode('leer').then(() => go(i)); else view.scrollTop = e.offsetTop - topH() - 12 }
function track() {
  const t = S.cur; if (!t) return; const y = view.scrollTop + topH() + (view.clientHeight - topH()) * 0.3; let i = 0
  for (const e of pagesEl.children) if (e.offsetTop <= y) i = e.i; else break
  t.page = i; if (document.activeElement !== $('#pn')) $('#pn').value = i + 1
  const th = $('#thumbs'); if (!th.children[i]?.classList.contains('on')) { $('.th.on')?.classList.remove('on'); th.children[i]?.classList.add('on'); th.children[i]?.scrollIntoView({ block: 'nearest' }) }
}
view.addEventListener('scroll', () => requestAnimationFrame(track))
async function zoom(z, ev) {
  if (!S.cur?.info) return; const libre = placer?.suelto && [placer.suelto, placer.i, placer.rect()]; await Ed.finish(); await colocado(); z = Math.max(0.2, Math.min(4, z)); if (Math.abs(z - S.zoom) < 0.001) return libre?.[0](libre[1], libre[2])
  const r = z / S.zoom, cy = ev ? ev.clientY - view.getBoundingClientRect().top : view.clientHeight / 2, y = (view.scrollTop + cy) * r - cy, x = (view.scrollLeft + view.clientWidth / 2) * r - view.clientWidth / 2
  S.zoom = z; S.fit = false; gen++; const kk = k()
  for (const e of pagesEl.children) { const p = sizeOf(e.i); e.style.width = p.w * kk + 'px'; e.style.height = p.h * kk + 'px'; clearLayers(e); e.done = false }
  view.scrollTop = y; view.scrollLeft = x; zoomUi(); clearTimeout(zoom.t); zoom.t = setTimeout(() => { for (const e of pagesEl.children) if (e.vis) paint(e) }, 90); libre?.[0](libre[1], libre[2])
}
const zoomUi = () => { const z = S.cur?.kind === 'doc' ? S.cur.zoom / 100 : S.zoom; $('#zv').textContent = Math.round(z * 100) + ' %'; $('#zr').value = Math.log2(z) }
const zoomTo = f => { const t = S.cur; if (t?.kind === 'doc') docZoom(t, f(t.zoom / 100) * 100); else safe(zoom)(f(S.zoom)) }
view.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); safe(zoom)(S.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e) } }, { passive: false })
$('#status').append(el('span', { textContent: 'Página' }), el('input', { id: 'pn', type: 'number', min: 1, onchange: e => go(Math.max(0, Math.min(S.cur.info.pages.length, +e.target.value) - 1)) }), el('span', { id: 'total' }), el('span', { id: 'dw' }), el('span', { className: 'sep' }), el('button', { textContent: 'Ajustar al ancho', onclick: () => { if (S.cur.kind === 'doc') return docZoom(S.cur, docApi(S.cur).fit()); const w = Math.max(...S.cur.info.pages.map(p => p.w)); safe(zoom)((view.clientWidth - 66) / (w * 96 / 72)) } }), el('button', { title: 'Alejar', html: ic('zoom-out'), onclick: () => zoomTo(z => z / 1.2) }), el('input', { id: 'zr', type: 'range', min: -2.3, max: 2, step: 0.05, title: 'Zoom', oninput: e => zoomTo(() => 2 ** e.target.value) }), el('button', { title: 'Acercar', html: ic('zoom-in'), onclick: () => zoomTo(z => z * 1.2) }), el('span', { id: 'zv' }))
let found = null, findT
$('#find').append(el('input', { id: 'fq', type: 'text', placeholder: 'Buscar en el documento', oninput: () => { clearTimeout(findT); findT = setTimeout(safe(find), 250) }, onkeydown: e => { if (e.key === 'Enter') step(e.shiftKey ? -1 : 1); if (e.key === 'Escape') { e.stopPropagation(); closeFind() } } }), el('span', { id: 'fc' }), el('button', { title: 'Anterior', html: ic('chevron-up'), onclick: () => step(-1) }), el('button', { title: 'Siguiente', html: ic('chevron-down'), onclick: () => step(1) }), el('button', { title: 'Cerrar', html: ic('x'), onclick: () => closeFind() }))
async function openFind() { if (office(S.cur)) { await Sh.aHoja(S.cur); return docApi(S.cur).run('find') } if (!S.cur?.info) return; if (S.mode === 'paginas') setMode('leer'); $('#find').hidden = false; $('#fq').focus(); $('#fq').select(); if ($('#fq').value) safe(find)() }
function closeFind() { $('#find').hidden = true; found = null; document.querySelectorAll('.sl').forEach(e => e.remove()) }
async function find() { const q = $('#fq').value.trim(); if (q.length < 2) { found = null; $('#fc').textContent = ''; document.querySelectorAll('.sl').forEach(e => e.remove()); return } const list = await engine('search', { id: S.cur.id, q }); if (q !== $('#fq').value.trim()) return; found = { list, i: Math.max(0, list.findIndex(h => h.page >= S.cur.page)) }; if (!list.length) $('#fc').textContent = 'Sin resultados'; step(0) }
function step(d) { if (!found) return; const n = found.list.length; if (n) { found.i = (found.i + d + n) % n; $('#fc').textContent = `${found.i + 1} de ${n}`; const h = found.list[found.i], e = pageEl(h.page), y = e.offsetTop + h.quads[0][1] * k(); if (y < view.scrollTop + topH() + 40 || y > view.scrollTop + view.clientHeight - 60) view.scrollTop = y - topH() - 90 } for (const e of pagesEl.children) if (e.vis) hits(e) }
function hits(e) { $('.sl', e)?.remove(); if (!found) return; const L = el('div', { className: 'sl' }); found.list.forEach((h, j) => { if (h.page === e.i) for (const q of h.quads) L.append(box([q[0], q[1], q[2], q[5]], j === found.i ? 'now' : '', 'i')) }); e.append(L) }
async function print() { await Ed.finish(); let t = S.cur; if (!t || t.kind === 'cmp') return; if (t.kind === 'mod') return Md.print(t); if (office(t)) { const i = await busy('Preparando la impresión', async () => engine('openBytes', { bytes: await docToPdf(t), name: 'x.pdf' })); t = { id: i.id, info: i, name: t.name } } const p = busy('Preparando la impresión', () => call('print', { id: t.id, count: t.info.pages.length, name: t.name })); const r = await p; if (!r.success && !/cancel/i.test(r.why || '')) toast('No se ha podido imprimir. Comprueba la impresora.', { bad: true }) }

/* ================= teclado, soltar archivos, arranque ================= */
addEventListener('keydown', e => {
  if (!$('#modal').hidden || X.paletteOpen()) return
  if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); return safe(X.palette)() }
  if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'j') { e.preventDefault(); return safe(Md.panel)() }
  if (e.key === 'F1') { e.preventDefault(); return cheatSheet() }
  if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); return nextTab(e.shiftKey ? -1 : 1) }
  if (e.altKey && !e.ctrlKey && S.cur?.info && MODES[e.key - 1]) { e.preventDefault(); return safe(setMode)(MODES[e.key - 1][0]) }
  if (e.ctrlKey && e.key === ',') { e.preventDefault(); return Th.toggle() }
  const c = (e.ctrlKey || e.metaKey) && !e.altKey, key = e.key.toLowerCase(), typing = e.target.matches('input,textarea,select') , run = f => { e.preventDefault(); safe(f)() }
  if (c && key === 'o') return run(() => openDialog()); if (c && key === 'n') return run(S.cur?.kind === 'sheet' ? Sh.newSheet : newDoc); if (!S.cur) { if (!typing && !c && !e.altKey && !e.isComposing && !$('#tune') && /^[\p{L}\d]$/u.test(e.key)) run(() => X.palette(e.key)); return }
  if (c && key === 's') return run(() => save(e.shiftKey)); if (c && key === 'p') return run(print); if (c && key === 'f') return run(openFind); if (c && key === 'w') return run(() => closeTab(S.cur))
  if (S.cur.kind === 'mod') return
  if (S.cur.kind === 'cmp') { if (['arrowdown', 'arrowup'].includes(key)) run(() => Cm.jump(S.cur, S.cur.n + (key === 'arrowdown' ? 1 : -1))); return } if (S.cur.kind === 'sheet') { if (!typing && c && (key === 'z' || key === 'y')) run(() => history(key === 'y' || e.shiftKey ? 'redo' : 'undo')); return } if (S.cur.kind === 'doc') { if (c && ['+', '=', '-', '0'].includes(key)) run(() => zoomTo(z => key === '0' ? 1 : key === '-' ? z / 1.2 : z * 1.2)); return }
  if (c && ['+', '='].includes(key)) return run(() => zoom(S.zoom * 1.2)); if (c && key === '-') return run(() => zoom(S.zoom / 1.2)); if (c && key === '0') return run(() => zoom(1))
  if (typing || Ed.editing()) return
  if (c && key === 'z') return run(() => history(e.shiftKey ? 'redo' : 'undo')); if (c && key === 'y') return run(() => history('redo'))
  if (key === 'escape') { if (placer) dropPlacer(); else if (S.tool) setTool(S.tool); closePop() }
  if (S.mode === 'paginas') { if (c && key === 'a') return run(() => { S.cur.info.pages.forEach((_, i) => S.cur.sel.add(i)); marks() }); if (key === 'delete') return run(() => [...$('#ribbon').children].find(b => b.title === 'Borrar')?.click()) }
  else if (key === 'pagedown') run(() => go(Math.min(S.cur.page + 1, S.cur.info.pages.length - 1))); else if (key === 'pageup') run(() => go(Math.max(0, S.cur.page - 1))); else if (key === 'home' && c) run(() => go(0)); else if (key === 'end' && c) run(() => go(S.cur.info.pages.length - 1))
})
const nextTab = d => { if (S.tabs.length) show(S.tabs[(S.tabs.indexOf(S.cur) + d + S.tabs.length) % S.tabs.length] || S.tabs[0]) }
/* aspecto: el contenido pasa por debajo de las barras, así que todos necesitan saber cuánto ocupan */
new ResizeObserver(() => { document.documentElement.style.setProperty('--top', topH() + 'px'); for (const t of S.tabs) if (t.frame) sizeFrame(t) }).observe($('#chrome'))
/* con algo abierto, el vídeo de eso */
const ayuda = () => { const c = S.cur, k = !c ? '' : c.kind === 'mod' ? c.id : { doc: 'word', sheet: 'excel' }[c.kind] || 'pdf'; return Md.open('guia', k ? 'sobre:' + k : 'videos') }
$('#extra').append(el('button', { title: 'Buscar una acción (Ctrl+K)', 'aria-label': 'Buscar una acción', html: '<kbd>Ctrl K</kbd>', onclick: safe(X.palette) }), el('button', { id: 'ayuda', title: 'Ayuda: vídeos y novedades', 'aria-label': 'Ayuda: vídeos y novedades', html: ic('circle-question-mark'), onclick: safe(ayuda) }), el('button', { title: 'Chuleta de atajos (F1)', html: ic('keyboard'), onclick: cheatSheet }), el('button', { id: 'nightBtn', title: 'Modo noche', 'aria-label': 'Modo noche', html: ic('moon'), onclick: () => Th.toggleNight() }), el('button', { title: 'Personalizar (Ctrl+coma)', html: ic('palette'), onclick: () => Th.toggle() }))
let depth = 0; const ext = e => e.dataTransfer?.types.includes('Files')
addEventListener('dragenter', e => { if (ext(e)) { depth++; $('#dropmsg').hidden = false } }); addEventListener('dragleave', e => { if (ext(e) && --depth <= 0) { depth = 0; $('#dropmsg').hidden = true } })
addEventListener('dragover', e => { if (ext(e)) e.preventDefault() })
addEventListener('drop', e => { if (!ext(e)) return; e.preventDefault(); depth = 0; $('#dropmsg').hidden = true; const f = [...e.dataTransfer.files].map(x => window.folio.pathOf(x)).filter(Boolean); if (app.dropTo) app.dropTo(f); else if (S.cur?.kind === 'mod' && S.cur.m?.soltar && $('#modal').hidden) safe(S.cur.m.soltar)(f); else safe(X.dropped)(f) })
$('#homeBtn').onclick = safe(async () => { await Ed.finish(); home() })
const cdoc = fn => () => fn(S.cur)
const app = { modulo: Md.open, encuentra: X.encuentra, palette: X.palette, sheetFrom: H.sheetFrom, openData: Sh.openData, sizeFrame, tabs: drawTabs, state: t => { if (t.kind !== 'sheet' || t.ready) docState(t) }, unkeep, key: frameKey, newSheet: Sh.newSheet, sheetTpl: Sh.templates, sheet: { pivot: Sh.pivot, clean: Sh.clean, cross: Sh.cross, compare: Sh.compare, join: Sh.join, split: Sh.split, pdf: Sh.pdf, csv: Sh.csv, panel: Sh.panel }, save, print, find: openFind, history, close: closeTab, show, go, goHome: async () => { await Ed.finish(); home() }, docPdf: cdoc(docPdfFile), docTab: cdoc(docPdfTab), page: cdoc(pageDialog), breakPage: cdoc(breakPage), docToPdf, addDoc, docBytes: () => docApi(S.cur).bytes(), docFocus: () => docApi(S.cur).focus(), addCompare, modes: cmpModes,
  templates: Tp.templates, template: Tp.template, docTemplate: Tp.docTemplate, recipes: Rc.recipes, recipe: Rc.recipe, recipeText: Rc.recipeText, compare: Cm.compare, newDoc, pdfToDoc, addTab, openFiles, openAt, openDialog, mode: setMode, tool: setTool, op, reload, sign, cert: Ct.firmar, colocar: placeNew, finish: () => Ed.finish(), dropTo: null }
Th.bind({ modulo: Md.open, home: () => { if (!S.cur) home() }, frames: () => { for (const t of S.tabs) if (t.frame) { sizeFrame(t); if (t.ready) { docApi(t).dark(Th.isDark(S.theme)); docApi(t).color?.(S.theme.accent); if (t === S.cur && t.panel === 'charts') Sh.drawPanel(t) } } }, resize: () => dispatchEvent(new Event('resize')), groups: () => [...new Set(T.TOOLS.map(t => t.g))].map(g => ({ g, tools: T.TOOLS.filter(t => t.g === g).map(t => [t.key, t.t]) })) })
T.bind(app); for (const m of [X, Tp, Rc, Cm, Sh, H, Md, Ct]) m.bind(app); Ed.bind({ pageEl, size: sizeOf, groups: i => pageEl(i).data.groups, op, ribbon })
window.folio.on('modulo', x => { if (x.id === 'folio' && x.evento === 'tema') Th.deFuera(x.datos) }); window.folio.on('open-files', safe(openFiles)); window.folio.on('ocr', p => app.ocrTell?.(p))
window.folio.on('closing', safe(async () => { for (const t of [...S.tabs]) if (!await closeTab(t)) return; call('close') }))
addEventListener('resize', () => { $('#tabs .on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); if (S.cur?.info && S.fit !== false && S.mode !== 'paginas' && !Ed.editing() && !placer) { clearTimeout(fit.t); fit.t = setTimeout(() => { if (!S.cur?.info) return; fit(); show(S.cur) }, 200) } })
const boot = await call('ready'); S.recents = boot.recents; S.sign = boot.sign; S.icon = boot.icon; S.canWin = boot.canWin; S.uses = boot.uses; S.mine = boot.mine; Rc.init(boot.recipes); Th.init(boot.theme); Md.init(await call('modulos')); home(); S.fonts = await call('fonts'); if (boot.files.length) await openFiles(boot.files)
for (const k of await call('kept')) { try { if (k.kind === 'sheet') await Sh.openData(JSON.parse(new TextDecoder().decode(k.bytes)), k.name, k.path, true, { key: k.key, sello: k.sello }); else if (k.kind === 'pdf') { const i = await withPassword(k.name, password => engine('openBytes', { bytes: k.bytes, name: 'x.pdf', password })); if (!i) continue; await addTab(i, k.name, k.path, true, { key: k.key, sello: k.sello }) } else await addDoc(k.bytes, k.name, k.path, true, { key: k.key, sello: k.sello }); toast(`Se ha recuperado «${k.name}», que no se llegó a guardar.`, { ms: 9000 }) } catch (e) { fail(e) } }
window.__S = S
