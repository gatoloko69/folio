/* Edición directa del texto de la página: el navegador compone las líneas y el motor las escribe en las mismas posiciones */
import { $, el, ic, S, k, engine, call, rgb, hex, fail, toast } from './core.js'
let ed = null, savedRange = null, view
export const bind = v => { view = v }
export const editing = () => ed
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const STYLE = /(regular|roman|normal|book|semibold|bold|black|heavy|medium|italic|oblique|psmt|mt|ps)$/
export function matchFont(name, serif, mono) {
  let q = norm(name.replace(/[-,].*$/, '')), full = norm(name), p
  do { p = full; full = full.replace(STYLE, '') } while (p !== full)
  const by = n => S.fonts.find(f => norm(f.name) === n)
  const alias = { helvetica: 'arial', helveticaneue: 'arial', times: 'timesnewroman', timesroman: 'timesnewroman', courier: 'couriernew', cmr: 'timesnewroman' }
  const lib = { arial: 'liberationsans', timesnewroman: 'liberationserif', couriernew: 'liberationmono', calibri: 'carlito', cambria: 'caladea' }
  for (const c of [full, q, alias[full], alias[q], lib[full], lib[q], lib[alias[full]], lib[alias[q]]]) if (c && by(c)) return by(c)
  const g = mono ? ['couriernew', 'liberationmono'] : serif ? ['timesnewroman', 'liberationserif'] : ['arial', 'liberationsans']
  return by(g[0]) || by(g[1]) || S.fonts[0]
}
const faces = new Map()
export function loadFace(f) {
  if (!faces.has(f)) faces.set(f, (async () => {
    f.css = 'ff' + S.fonts.indexOf(f)
    await Promise.all(Object.entries(f.files).map(async ([v, file]) => {
      const face = new FontFace(f.css, await call('fontBytes', file), { weight: v.includes('b') ? '700' : '400', style: v.includes('i') ? 'italic' : 'normal' })
      await face.load(); document.fonts.add(face)
    }))
  })())
  return faces.get(f)
}
const ctx = document.createElement('canvas').getContext('2d')
const cssFont = cs => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
function ascent(cs) { ctx.font = cssFont(cs); return Math.round(ctx.measureText('x').fontBoundingBoxAscent) }
function background(page, b) { // color de fondo alrededor del texto
  const c = page.querySelector('canvas'), q = c.width / page.clientWidth, x = c.getContext('2d')
  const at = (px, py) => { const d = x.getImageData(Math.max(0, Math.min(c.width - 1, px * q | 0)), Math.max(0, Math.min(c.height - 1, py * q | 0)), 1, 1).data; return [d[0], d[1], d[2]] }
  const pts = [at(b.x - 3, b.y + 2), at(b.x + b.w + 3, b.y + 2), at(b.x - 3, b.y + b.h - 2), at(b.x + b.w + 3, b.y + b.h - 2)]
  return pts.sort((m, n) => pts.filter(o => o + '' === n + '').length - pts.filter(o => o + '' === m + '').length)[0]
}
export async function start(i, g, at) {
  await finish()
  const page = view.pageEl(i), z = k()
  const runs = g ? g.lines.flatMap(l => l.runs) : []
  const used = new Map()
  for (const r of runs) used.set(r.font, matchFont(r.font, r.serif, r.mono))
  const def = g ? used.get(runs[0].font) : S.fonts.find(f => f.name === S.newFont) || matchFont('Calibri')
  await Promise.all([...new Set([...used.values(), def])].map(loadFace))
  if (!page.isConnected) return
  const size0 = g ? g.lines[0].size : S.newSize || 11, w0 = view.size(i).w
  const div = el('div', { className: 'te', contentEditable: 'true', spellcheck: true, lang: 'es' })
  const pitch = g && g.lines.length > 1 ? (g.lines.at(-1).base - g.lines[0].base) / (g.lines.length - 1) : size0 * 1.22
  Object.assign(div.style, { fontFamily: def.css, fontSize: size0 * z + 'px', lineHeight: pitch * z + 'px', color: g ? hex(runs[0].color) : S.newColor || '#000000' })
  let x, w, align = g?.align || 'left', ls = 0
  if (g) {
    const mid = (g.x0 + g.x1) / 2
    if (g.lines.length === 1 && Math.abs(mid - w0 / 2) < 4 && g.x0 > 60) align = 'center'
    // hueco libre alrededor para que al escribir no salte de línea antes de tiempo
    const rest = view.groups(i).filter(o => o !== g && o.y0 < g.y1 - 1 && o.y1 > g.y0 + 1)
    const right = Math.min(w0 - 24, ...rest.filter(o => o.x0 >= g.x1 - 1).map(o => o.x0 - 4)), left = Math.max(24, ...rest.filter(o => o.x1 <= g.x0 + 1).map(o => o.x1 + 4))
    if (g.lines.length > 1) { x = g.x0; w = g.x1 - g.x0 + (align === 'justify' ? 0.4 : 2.5) }
    else if (align === 'center') { const half = Math.max(g.x1 - mid, Math.min(right - mid, mid - left)); x = mid - half; w = half * 2 }
    else { x = g.x0; w = Math.max(g.x1 - g.x0 + 3, right - g.x0) }
    const cand = align === 'justify' ? g.lines.filter((l, j) => l.hard || j === g.lines.length - 1) : g.lines
    const L = cand.reduce((a, l) => l.text.length > a.text.length ? l : a, cand[0])
    if (L.text.length > 4 && !g.scan) {
      let nat = 0
      for (const r of L.runs) { ctx.font = `${r.i ? 'italic' : 'normal'} ${r.b ? 700 : 400} ${r.size * 10}px ${used.get(r.font).css}`; ctx.fontKerning = 'none'; nat += ctx.measureText(r.t).width / 10 }
      const d = (L.x1 - L.x0 - nat) / L.text.length
      if (Math.abs(d) > size0 * 0.003) ls = Math.max(-0.05 * size0, Math.min(0.03 * size0, d))
    }
    if (ls) div.style.letterSpacing = ls * z + 'px'
    g.lines.forEach((l, j) => {
      const soft = !l.hard && j < g.lines.length - 1
      l.runs.forEach((r, q) => {
        let t = r.t; const last = q === l.runs.length - 1
        if (last && soft) t = /[a-záéíóúñü]-$/i.test(t) ? t.slice(0, -1) : t + ' '
        const s = el('span', { textContent: t }), f = used.get(r.font)
        if (f !== def) s.style.fontFamily = f.css
        if (Math.abs(r.size - size0) > 0.15) s.style.fontSize = r.size * z + 'px'
        if (r.b) s.style.fontWeight = '700'; if (r.i) s.style.fontStyle = 'italic'
        if (r.color + '' !== runs[0].color + '') s.style.color = hex(r.color)
        const p = div.lastChild
        if (p?.nodeName === 'SPAN' && p.style.cssText === s.style.cssText) p.textContent += t; else div.append(s)
      })
      if (l.hard) div.append(el('br'))
    })
  } else { x = at[0]; w = Math.max(120, w0 - at[0] - 36); div.append(el('br')) }
  Object.assign(div.style, { left: x * z + 'px', top: (g ? g.y0 : at[1] - size0 * 0.75) * z + 'px', width: w * z + 'px', textAlign: align })
  let cover = null, bg = null
  if (g) {
    const b = { x: g.x0 * z, y: g.y0 * z, w: (g.x1 - g.x0) * z, h: (g.y1 - g.y0) * z }
    bg = background(page, b)
    cover = el('div', { className: 'cover', style: { left: b.x - 2 + 'px', top: b.y - 1 + 'px', width: b.w + 4 + 'px', height: b.h + 2 + 'px', background: `rgb(${bg})` } })
    page.append(cover)
  }
  page.append(div)
  if (g) { // casar la primera línea base con la original
    const f = frags(div, page, ls)[0]; if (f) div.style.top = parseFloat(div.style.top) + (g.lines[0].base - f.y) * z + 'px'
  }
  const bar = el('div', { className: 'grab' },
    el('button', { className: 'mv', title: 'Arrastra para mover el texto', html: ic('move') }),
    g ? el('button', { title: 'Borrar este texto', html: ic('trash-2'), onclick: () => { div.innerHTML = ''; finish() } }) : null,
    el('button', { title: 'Aplicar cambios', html: ic('check') + 'Listo', onclick: () => finish() }))
  const rz = el('div', { className: 'rz', title: 'Arrastra para cambiar el ancho' })
  page.append(bar, rz)
  ed = { i, g, div, cover, bar, rz, bg, ls, page, x0: div.style.left, y0: div.style.top }
  const place = () => {
    if (!ed) return
    const L = parseFloat(div.style.left), T = parseFloat(div.style.top)
    Object.assign(bar.style, { left: L - 4 + 'px', top: (T > 38 ? T - 36 : T + div.offsetHeight + 9) + 'px' })
    Object.assign(rz.style, { left: L + div.offsetWidth + 1 + 'px', top: T + div.offsetHeight / 2 - 11 + 'px' })
  }
  ed.place = place; place()
  new ResizeObserver(place).observe(div)
  drag(bar.querySelector('.mv'), (dx, dy, o) => { div.style.left = o.l + dx + 'px'; div.style.top = o.t + dy + 'px'; place() }, () => ({ l: parseFloat(div.style.left), t: parseFloat(div.style.top) }))
  drag(rz, (dx, dy, o) => { div.style.width = Math.max(30, o.w + dx) + 'px'; place() }, () => ({ w: div.offsetWidth }))
  div.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel() }
    else if (e.key === 'Enter') { e.preventDefault(); if (e.ctrlKey) finish(); else document.execCommand('insertLineBreak') }
    else if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    ') }
  })
  div.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) })
  div.addEventListener('drop', e => e.preventDefault())
  div.focus(); document.execCommand('styleWithCSS', false, true)
  ed.html = div.innerHTML; ed.style = div.style.cssText
  if (at && g) { const r = document.caretRangeFromPoint(at[0], at[1]); if (r && div.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r) } }
  view.ribbon()
}
export function drag(h, move, init) {
  h.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId); const o = init(), x = e.clientX, y = e.clientY
    const mv = v => move(v.clientX - x, v.clientY - y, o)
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', () => h.removeEventListener('pointermove', mv), { once: true })
  })
}
function frags(div, page, ls0) {
  const z = k(), pr = page.getBoundingClientRect(), out = [], w = document.createTreeWalker(div, NodeFilter.SHOW_TEXT)
  for (let node; (node = w.nextNode());) {
    const cs = getComputedStyle(node.parentElement), asc = ascent(cs)
    const fam = S.fonts.find(f => f.css === cs.fontFamily.replace(/["']/g, '').split(',')[0]) || matchFont('Arial')
    const b = +cs.fontWeight >= 600, it = cs.fontStyle !== 'normal', want = (b ? 'b' : '') + (it ? 'i' : '') || 'r'
    const file = fam.files[want] || (b && it && (fam.files.b || fam.files.i)) || fam.files.r
    const has = Object.entries(fam.files).find(([v, f]) => f === file && v !== 'r')?.[0] || 'r'
    let u = false; for (let p = node.parentElement; p && p !== div.parentElement; p = p.parentElement) if (getComputedStyle(p).textDecorationLine.includes('underline')) u = true
    const c = cs.color.match(/[\d.]+/g).slice(0, 3).map(v => v / 255), size = parseFloat(cs.fontSize) / z
    for (const m of node.data.matchAll(/\S+/g)) {
      const put = (a, z1) => {
        const r = document.createRange(); r.setStart(node, a); r.setEnd(node, z1)
        const q = [...r.getClientRects()].filter(v => v.width > 0)
        if (!q.length) return
        if (q.length > 1 && z1 - a > 1) { // palabra más larga que el renglón
          let s = a; for (let j = a + 1; j <= z1; j++) { const t = document.createRange(); t.setStart(node, s); t.setEnd(node, j); if (j === z1 || [...t.getClientRects()].filter(v => v.width > 0).length > 1) { const e = j === z1 && [...t.getClientRects()].filter(v => v.width > 0).length === 1 ? j : j - 1; if (e > s) put(s, e); s = e; if (e === j - 1 && j === z1) put(s, z1) } } return
        }
        const text = node.data.slice(a, z1)
        out.push({ t: text + (/[ \u00a0]/.test(node.data[z1] || '') ? ' ' : ''), x: (q[0].left - pr.left) / z, y: (q[0].top - pr.top + asc) / z, w: q[0].width / z, size, color: c, font: file, ls: ls0, sb: b && !has.includes('b'), si: it && !has.includes('i'), u })
      }
      put(m.index, m.index + m[0].length)
    }
  }
  // subrayado continuo entre palabras
  out.forEach((f, j) => { const n = out[j + 1]; if (f.u && n?.u && Math.abs(n.y - f.y) < 0.5 && n.x > f.x) f.w = n.x - f.x })
  return out
}
function clean() { const e = ed; ed = null; savedRange = null; e.div.remove(); e.cover?.remove(); e.bar.remove(); e.rz.remove(); view.ribbon(); return e }
export function cancel() { if (ed) clean() }
export async function finish() {
  if (!ed) return
  const e = ed, { div, g, i } = e
  if (div.innerHTML === e.html && div.style.cssText === e.style) { clean(); return }
  const f = frags(div, e.page, e.ls)
  if (!g && !f.length) { clean(); return }
  if (!g && f[0]) { S.newSize = Math.round(f[0].size * 2) / 2 }
  const remove = g?.lines.map(l => [l.x0 - 0.5, l.base - l.size * 0.45, l.x1 + 0.5, l.base - l.size * 0.05])
  const cover = g?.scan ? { color: e.bg.map(v => v / 255), rects: [[g.x0 - 2, g.lines[0].base - g.lines[0].size * 1.02, g.x1 + 2, g.lines.at(-1).base + g.lines.at(-1).size * 0.34]] } : null
  const low = f.length ? Math.max(...f.map(v => v.y)) : 0, tight = view.groups(i).some(o => o !== g && f.some(v => v.y - v.size * 0.7 < o.lines.at(-1).base && v.y > o.lines[0].base - o.lines[0].size * 0.6 && v.x < o.x1 && v.x + v.w > o.x0))
  ed = null
  if (tight || low > view.size(i).h) toast(low > view.size(i).h ? 'El texto se sale de la página. Hazlo más pequeño o ensancha el párrafo.' : 'El texto nuevo pisa otro párrafo. Pincha en ese párrafo y arrástralo para hacer sitio, o ensancha este.', { ms: 8000 })
  try { await view.op('editText', { page: i, remove, frags: f, cover }, [i]) } catch (x) { fail(x) }
  ed = e; clean()
}
/* ---- formato desde la cinta ---- */
document.addEventListener('selectionchange', () => {
  const s = getSelection(); if (ed && s.rangeCount && ed.div.contains(s.anchorNode)) { savedRange = s.getRangeAt(0).cloneRange(); sync() }
})
function restore() {
  if (!ed) return false
  ed.div.focus({ preventScroll: true })
  const s = getSelection(); if (savedRange) { s.removeAllRanges(); s.addRange(savedRange) }
  if (s.isCollapsed) { const r = document.createRange(); r.selectNodeContents(ed.div); s.removeAllRanges(); s.addRange(r) } // sin selección: todo el párrafo
  return true
}
export async function format(cmd, val) {
  if (cmd === 'font') { const f = S.fonts.find(x => x.name === val); await loadFace(f); S.newFont = val; if (!ed) return; if (!ed.g && !ed.div.textContent) { ed.div.style.fontFamily = f.css; ed.div.focus(); return } if (restore()) document.execCommand('fontName', false, f.css) }
  else if (cmd === 'size') {
    val = Math.max(2, Math.min(300, +val || 11)); if (!ed || !ed.g) S.newSize = val
    if (!ed) return
    if (!ed.div.textContent) { ed.div.style.fontSize = val * k() + 'px'; ed.div.style.lineHeight = val * 1.22 * k() + 'px'; ed.div.focus(); return }
    if (!restore()) return
    document.execCommand('fontSize', false, 7)
    ed.div.querySelectorAll('[style*="xxx-large"],font[size="7"]').forEach(n => { n.removeAttribute('size'); n.style.fontSize = val * k() + 'px' })
    if (getSelection().toString().trim().length >= ed.div.textContent.trim().length - 1) ed.div.style.lineHeight = val * 1.22 * k() + 'px'
  } else if (cmd === 'color') { S.newColor = val; if (!ed) return; if (!ed.div.textContent) { ed.div.style.color = val; ed.div.focus(); return } if (restore()) document.execCommand('foreColor', false, val) }
  else if (cmd === 'align') { if (ed) ed.div.style.textAlign = val }
  else if (restore()) document.execCommand(cmd)
  ed?.place(); sync()
}
export function sync() {
  const n = ed && (savedRange?.startContainer || ed.div), e = n && (n.nodeType === 3 ? n.parentElement : n), r = $('#ribbon')
  const f = r.querySelector('.font'); if (!f) return
  if (!e || !ed.div.contains(e)) return
  const cs = getComputedStyle(e), fam = S.fonts.find(x => x.css === cs.fontFamily.replace(/["']/g, ''))
  if (fam) f.value = fam.name
  const s = r.querySelector('.fsize'); if (document.activeElement !== s) s.value = Math.round(parseFloat(cs.fontSize) / k() * 2) / 2
  r.querySelector('.fcolor').value = hex(cs.color.match(/[\d.]+/g).slice(0, 3).map(v => v / 255))
  for (const c of ['bold', 'italic', 'underline']) r.querySelector(`[data-c=${c}]`)?.classList.toggle('on', document.queryCommandState(c))
  const al = getComputedStyle(ed.div).textAlign; r.querySelectorAll('[data-al]').forEach(b => b.classList.toggle('on', b.dataset.al === al || (al === 'start' && b.dataset.al === 'left')))
}
