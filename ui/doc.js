/* Editor de documentos de Word: cada pestaña vive en su propio marco */
import { ICONS } from './icons.js'
const SD = window.SuperDoc?.SuperDoc || window.SuperDoc
const TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const PRINT = location.search === '?print'
let sd, hooks = {}
new ResizeObserver(() => document.documentElement.style.setProperty('--bar', document.querySelector('#bar').offsetHeight + 'px')).observe(document.querySelector('#bar'))
const items = {
  left: ['linked-style', 'font-family', 'font-size', 'bold', 'italic', 'underline', 'strikethrough', 'text-color', 'highlight-color'],
  center: ['text-align', 'bullet-list', 'numbered-list', 'indent-decrease', 'indent-increase', 'line-height'],
  right: ['link', 'image', 'table', 'table-actions', 'page-number', 'table-of-contents', 'copy-format', 'clear-formatting', 'formatting-marks', 'ruler']
}
const svg = n => `<svg class="fi" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${ICONS[n]}</svg>`
const icons = Object.fromEntries(Object.entries({ bold: 'bold', italic: 'italic', underline: 'underline', strikethrough: 'strikethrough', 'text-color': 'baseline', 'highlight-color': 'highlighter', link: 'link', image: 'image-plus', 'table-of-contents': 'table-of-contents', 'page-number': 'file-digit', 'align-left': 'align-left', 'align-center': 'align-center', 'align-right': 'align-right', 'align-justify': 'align-justify', 'bullet-list': 'list', 'numbered-list': 'list-ordered', 'indent-decrease': 'indent-decrease', 'indent-increase': 'indent-increase', 'line-height': 'unfold-vertical', 'linked-style': 'heading', table: 'table', 'table-actions': 'table-properties', ruler: 'ruler', 'formatting-marks': 'pilcrow', 'copy-format': 'paint-roller', 'clear-formatting': 'remove-formatting', search: 'search' }).map(([k, v]) => [k, svg(v)]))
const proofing = spell => ({
  enabled: true, defaultLanguage: 'es', debounceMs: 700, visibleFirst: true,
  provider: {
    id: 'sistema',
    async check({ segments }) {
      const found = segments.map(s => [...s.text.matchAll(/\p{L}[\p{L}\p{M}'’]*/gu)].map(m => [s.id, m.index, m[0]])).flat().filter(x => x[2].length > 1 && !/^\p{Lu}{2,}$/u.test(x[2]))
      const bad = new Map(spell([...new Set(found.map(x => x[2]))]))
      return { issues: found.filter(x => bad.has(x[2])).map(([segmentId, start, w]) => ({ segmentId, start, end: start + w.length, kind: 'spelling', replacements: bad.get(w) })) }
    }
  }
})
window.FolioDoc = {
  open: (bytes, name, h = {}) => new Promise((ok, no) => {
    hooks = h; let ready = false, live = false
    sd = new SD({
      selector: '#ed', document: new File([bytes], name, { type: TYPE }), documentMode: PRINT ? 'viewing' : 'editing',
      locale: 'es', translations: { es: { 'toolbar.formatText': 'Estilos' } }, measurementUnit: 'cm', telemetry: { enabled: false }, user: { name: 'Yo', email: '' },
      ui: PRINT ? { toolbar: false, comments: false } : { search: true, icons, toolbar: { container: '#bar', items, overflow: 'visible', ...(h.fonts?.length ? { fontOptions: h.fonts.map(f => ({ label: f, key: f, props: { style: { fontFamily: `"${f}"` } } })) } : {}) } },
      ...(PRINT ? { layoutEngineOptions: { virtualization: { enabled: false } } } : {}),
      ...(h.spell ? { proofing: proofing(h.spell) } : {}),
      onReady: () => { ready = true; ok(); setTimeout(() => { live = true }, 400); if (!PRINT) for (const c of ['undo', 'redo']) sd.ui.commands.get(c).observe(() => hooks.state?.()) },
      onEditorUpdate: () => { if (live) hooks.dirty?.() },
      onException: e => { console.error('doc', e.error || e.message || e.code || e); if (!ready) no(new Error('No se ha podido leer el documento. Puede que esté dañado o protegido con contraseña.')) }
    })
    setTimeout(() => { if (!ready) no(new Error('El documento ha tardado demasiado en abrirse.')) }, 60000)
  }),
  async bytes() { return new Uint8Array(await (await sd.export({ triggerDownload: false })).arrayBuffer()) },
  run: c => c === 'find' ? document.querySelector('#ed').dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', keyCode: 70, ctrlKey: true, bubbles: true, cancelable: true })) : sd.ui.commands.execute(c),
  /** Abre el buscador del documento con la palabra puesta y va a la primera */
  async seek(q) { this.run('find'); await new Promise(ok => setTimeout(ok, 250)); const i = document.activeElement; if (i?.tagName === 'INPUT') { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, q); i.dispatchEvent(new Event('input', { bubbles: true })) } else { sd.ui.search.find(q); await sd.ui.search.whenSettled() } },
  can: c => { try { return sd.ui.commands.get(c).getState().enabled } catch { return false } },
  zoom: p => sd.setZoom(p),
  fit: () => { const m = sd.getViewportMetrics(); return (m.availableWidth - 50) / m.documentWidth * 100 },
  async count() { const i = await sd.activeEditor.doc.info({}), p = sd.activeEditor.pageMetrics?.getSnapshot?.(); return { words: i.counts.words, pages: p?.pageCount || p?.pages?.length || document.querySelectorAll('.ts-page').length } },
  doc: () => sd.activeEditor.doc, sd: () => sd, focus: () => sd.focus(),
  async sections() { return (await sd.activeEditor.doc.sections.list()).items }
}
/** Deja solo las hojas, una por página de papel */
window.PrintLayout = () => {
  const list = [...document.querySelectorAll('.ts-page')], out = list.map(p => ({ w: parseFloat(p.style.width) || p.offsetWidth, h: parseFloat(p.style.height) || p.offsetHeight }))
  const css = document.createElement('style'), kinds = new Map()
  out.forEach(o => { const k = `${o.w}x${o.h}`; if (!kinds.has(k)) kinds.set(k, 'h' + kinds.size) })
  css.textContent = [...kinds].map(([k, n]) => { const [w, h] = k.split('x'); return `@page ${n}{size:${w / 96}in ${h / 96}in;margin:0}.${n}{page:${n}}` }).join('') + '.hoja{position:relative;overflow:hidden;break-after:page;break-inside:avoid}.hoja:last-child{break-after:auto}.hoja>.ts-page{position:absolute!important;left:0!important;top:0!important;margin:0!important;transform:none!important;content-visibility:visible!important;box-shadow:none!important;border:0!important}'
  document.head.append(css)
  // las reglas del motor dependen de sus contenedores: se conservan y solo se envuelve cada hoja
  const holder = list[0].parentElement
  for (let e = holder; e && e !== document.body; e = e.parentElement) Object.assign(e.style, { display: 'block', position: 'static', margin: '0', padding: '0', transform: 'none', width: 'auto', height: 'auto', minHeight: '0', gap: '0', overflow: 'visible' })
  holder.replaceChildren(...list.map((p, i) => { const d = document.createElement('div'); d.className = 'hoja ' + kinds.get(`${out[i].w}x${out[i].h}`); d.style.width = out[i].w + 'px'; d.style.height = out[i].h - 0.5 + 'px'; d.append(p); return d }))
  return out
}
/* Con Inicio, Fin y similares la vista acompaña al cursor, contando lo que tapan las barras */
function follow() {
  const c = document.querySelector('.ts-caret')?.getBoundingClientRect(), box = document.querySelector('#ed'); if (!c?.height) return
  const top = document.querySelector('#bar').getBoundingClientRect().bottom + 14, low = innerHeight - 24
  if (c.top < top) box.scrollTop += c.top - top - 30; else if (c.bottom > low) box.scrollTop += c.bottom - low + 30
}
addEventListener('keyup', e => { if (['Home', 'End', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) setTimeout(follow, 60) })
addEventListener('keydown', e => {
  const k = e.key.toLowerCase()
  if (k === 'f1' || (e.ctrlKey && k === 'tab')) { e.preventDefault(); e.stopPropagation(); return hooks.key?.(k, e.shiftKey) }
  // Alt+1 a Alt+6 ponen Título 1 a 6 y Alt+0 vuelve a texto normal (Ctrl+Alt+número choca con AltGr en teclado español)
  const n = /^Digit([0-6])$/.exec(e.code)?.[1]
  if (n && e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); sd.ui.commands.execute('linked-style', n === '0' ? 'Normal' : 'Heading' + n); return }
  // con texto elegido pone un enlace, como Word; sin nada elegido abre el buscador de acciones
  if (k === 'k' && e.ctrlKey && !e.altKey && !e.shiftKey) { let empty = true; try { empty = sd.ui.selection.getSnapshot().empty } catch {} if (empty) { e.preventDefault(); e.stopPropagation(); hooks.key?.('k') } return }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && ['+', '=', '-', '0'].includes(k)) { e.preventDefault(); e.stopPropagation(); return hooks.zoom?.(k) }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (['s', 'p', 'o', 'w', 'n', ','].includes(k) || k === 'j' && !e.shiftKey)) { e.preventDefault(); e.stopPropagation(); hooks.key?.(k, e.shiftKey) }
}, true)
addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); e.stopPropagation(); hooks.wheel?.(e.deltaY) } }, { capture: true, passive: false })
for (const t of ['dragenter', 'dragover', 'drop']) addEventListener(t, e => { const f = [...(e.dataTransfer?.files || [])]; if (t !== 'drop' ? e.dataTransfer?.types.includes('Files') : f.length && !f.every(x => x.type.startsWith('image/'))) { e.preventDefault(); if (t === 'drop') { e.stopPropagation(); hooks.drop?.(f) } } }, true)
// tras elegir algo en la barra o en un menú, el cursor vuelve al texto
document.addEventListener('click', () => { for (const ms of [30, 150, 300, 450, 650, 900]) setTimeout(back, ms) }, true)
function back() { if (sd && !PRINT && document.activeElement === document.body) sd.focus() }
hooks.loaded?.(); window.dispatchEvent(new Event('folio-ready')); window.FolioReady = true
