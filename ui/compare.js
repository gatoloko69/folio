/* Comparar dos versiones lado a lado */
import { $, el, ic, S, call, engine, modal, busy, toast, fail, base, stem } from './core.js'
import { load } from './recipes.js'
let app; export const bind = a => { app = a }
const LABEL = { mod: 'Cambia', add: 'Añadido', del: 'Quitado' }
export function compare(files = []) {
  const tabs = S.tabs.filter(t => !['cmp', 'sheet', 'mod'].includes(t.kind)), pickd = files.map(p => ({ path: p, name: base(p) })); if (!pickd.length && S.cur && tabs.includes(S.cur)) pickd.push(S.cur)
  const v = [pickd[0] || null, pickd[1] || null], err = el('p', { className: 'err', hidden: true }), box = el('div', { className: 'c2' })
  const draw = () => box.replaceChildren(...['Versión anterior', 'Versión nueva'].map((l, i) => {
    const s = el('select', { 'aria-label': l }, el('option', { value: '', textContent: 'Elige un archivo' }), ...(v[i]?.path && !tabs.includes(v[i]) ? [el('option', { value: 'f', textContent: v[i].name })] : []), ...tabs.map((t, k) => el('option', { value: 't' + k, textContent: t.name + ' (abierto)' })), el('option', { value: 'x', textContent: 'Buscar en el ordenador…' }))
    s.value = !v[i] ? '' : tabs.includes(v[i]) ? 't' + tabs.indexOf(v[i]) : 'f'
    s.onchange = async () => { try { if (s.value === 'x') { const [f] = await call('pick', { kind: 'any' }); if (f) v[i] = { path: f, name: base(f) } } else if (s.value[0] === 't') v[i] = tabs[+s.value.slice(1)]; else if (!s.value) v[i] = null; draw() } catch (e) { fail(e) } }
    return el('div', { className: 'fd' }, el('label', { textContent: l }), s)
  }), el('button', { className: 'btn', html: ic('arrow-left-right') + 'Intercambiar', onclick: () => { v.reverse(); draw() } }))
  draw()
  modal({ title: 'Comparar versiones', body: el('div', {}, el('p', { textContent: 'Marca las palabras que cambian entre dos PDF o documentos de Word. No compara imágenes ni formato.' }), box, err), buttons: [{ label: 'Cancelar' }, { label: 'Comparar', cls: 'pri', fn: async close => {
    err.hidden = true; const say = m => { err.textContent = m; err.hidden = false }
    if (!v[0] || !v[1]) return say('Elige los dos archivos.'); if (v[0] === v[1]) return say('Has elegido el mismo archivo dos veces.')
    const ids = []
    try {
      const r = await busy('Comparando', async () => {
        for (const x of v) { const i = !tabs.includes(x) ? await load(x.path) : x.kind === 'doc' ? await engine('openBytes', { bytes: await app.docToPdf(x), name: 'x.pdf' }) : await engine('unlock', { src: { id: x.id } }); if (!i) throw Object.assign(new Error('Sin la contraseña no se puede comparar.'), { user: true }); ids.push(i) }
        return engine('compare', { a: ids[0].id, b: ids[1].id })
      })
      const no = r.words.findIndex(n => !n); if (no >= 0) throw Object.assign(new Error(`«${v[no].name}» no tiene texto que comparar. Si es un escaneo, pásale antes «Reconocer texto (OCR)».`), { user: true })
      close(); app.addCompare({ kind: 'cmp', name: `${stem(v[0].name)} y ${stem(v[1].name)}`, names: v.map(x => x.name), docs: ids, res: r, n: -1 })
    } catch (e) { for (const i of ids) engine('close', { id: i.id }).catch(() => {}); console.error(e); say(e.message) }
  } }] })
}
export function build(t) {
  const panes = t.docs.map((d, s) => {
    const pages = d.pages.map((p, i) => { const e = el('div', { className: 'page', style: { aspectRatio: `${p.w} / ${p.h}` } }, el('canvas')); e.i = i; e.p = p; return e }), v = el('div', { className: 'cv', tabIndex: 0, 'aria-label': t.names[s] }, el('div', { className: 'cn', textContent: (s ? 'Nueva: ' : 'Anterior: ') + t.names[s], title: t.names[s] }), ...pages); v.pages = pages
    t.res.list.forEach((c, n) => (s ? c.b : c.a).forEach(b => { const p = pages[b.page].p, m = el('button', { className: 'df ' + (s ? 'new' : 'old'), tabIndex: -1, title: LABEL[c.type], style: { left: (b.r[0] - 1) / p.w * 100 + '%', top: (b.r[1] - 1) / p.h * 100 + '%', width: (b.r[2] - b.r[0] + 2) / p.w * 100 + '%', height: (b.r[3] - b.r[1] + 2) / p.h * 100 + '%' }, onclick: () => jump(t, n, s) }); m.n = n; pages[b.page].append(m) }))
    const io = new IntersectionObserver(es => es.forEach(e => { e.target.vis = e.isIntersecting; e.isIntersecting ? paint(d.id, e.target) : wipe(e.target) }), { root: v, rootMargin: '600px 0px' }); pages.forEach(p => io.observe(p))
    v.addEventListener('pointerenter', () => { t.lead = s }); v.addEventListener('focus', () => { t.lead = s }); v.addEventListener('scroll', () => { if (t.lead === s) follow(t, s) }); return v
  })
  const L = t.res.list, count = k => L.filter(c => c.type === k).length
  const side = el('aside', { className: 'cl' }, el('h2', { textContent: L.length ? `${L.length} ${L.length === 1 ? 'diferencia' : 'diferencias'}` : 'Mismo texto' }),
    el('p', { textContent: L.length ? [['mod', 'cambiadas'], ['add', 'añadidas'], ['del', 'quitadas']].filter(([k]) => count(k)).map(([k, l]) => `${count(k)} ${count(k) === 1 ? l.slice(0, -1) : l}`).join(', ') : 'No hay ninguna palabra distinta. Las imágenes y el formato no se comparan.' }),
    el('div', { className: 'cls' }, ...L.map((c, n) => el('button', { onclick: () => jump(t, n) }, el('b', { className: c.type, textContent: LABEL[c.type] }), c.ta ? el('del', { textContent: c.ta }) : null, c.tb ? el('ins', { textContent: c.tb }) : null))))
  t.el = el('div', { className: 'cw' }, ...panes, side); t.panes = panes; t.side = side
  new ResizeObserver(() => { clearTimeout(t.rs); t.rs = setTimeout(() => panes.forEach((v, s) => v.pages.forEach(p => { if (p.vis) { p.done = 0; paint(t.docs[s].id, p) } })), 150) }).observe(t.el); return t.el
}
const wipe = e => { if (e.done) { const c = $('canvas', e); c.width = c.height = 0; e.done = 0 } }
async function paint(id, e) {
  const w = e.clientWidth; if (!w || e.done === w) return; e.done = w
  try { const r = await engine('render', { id, page: e.i, scale: Math.min(4, w / e.p.w * devicePixelRatio) }); if (e.done !== w || !e.vis) return; const c = $('canvas', e); c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.data.buffer, r.data.byteOffset, r.data.byteLength), r.w, r.h), 0, 0) } catch (x) { e.done = 0; console.error(x) }
}
const yOf = (v, page, y) => { const e = v.pages[page]; return e.offsetTop + y * e.clientHeight / e.p.h }
function follow(t, s) { // el otro lado busca el mismo punto del texto
  const [me, you] = [t.panes[s], t.panes[1 - s]], line = me.clientHeight * 0.35, y = me.scrollTop + line; let a = [0, 0], b = [me.scrollHeight, you.scrollHeight]
  for (const q of t.res.sync) { const p = [yOf(me, q[s * 2], q[s * 2 + 1]), yOf(you, q[2 - s * 2], q[3 - s * 2])]; if (p[0] <= y) { if (p[0] >= a[0]) a = p } else { b = p; break } }
  you.scrollTop = a[1] + (b[0] > a[0] ? (y - a[0]) / (b[0] - a[0]) : 0) * (b[1] - a[1]) - line
}
export function jump(t, n, from) {
  const L = t.res.list; if (!L.length) return; t.n = (n + L.length) % L.length; t.lead = null
  t.panes.forEach((v, s) => { if (s !== from) v.scrollTop = yOf(v, ...L[t.n].at[s]) - v.clientHeight * 0.35 }); mark(t); app.modes()
}
function mark(t) { t.el.querySelectorAll('.df').forEach(d => d.classList.toggle('on', d.n === t.n)); [...$('.cls', t.side).children].forEach((b, i) => { b.classList.toggle('on', i === t.n); if (i === t.n) b.scrollIntoView({ block: 'nearest' }) }) }
