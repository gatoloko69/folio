import { parentPort } from 'node:worker_threads'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import * as O from '../ui/ops.mjs'
import { norm, match, changes } from './diff.mjs'
const matchRows = (a, b) => match(a, b)
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as mu from 'mupdf'
import { toDocx, toXlsx } from './convert.mjs'
import { createRequire } from 'node:module'
const { guarda, copia } = createRequire(import.meta.url)('./copias.js')

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FONTS = path.join(HERE, '..', 'assets', 'fonts')
const M = mu.Matrix ?? mu.default.Matrix
const RGB = mu.ColorSpace.DeviceRGB
const docs = new Map()
let nextId = 1
const n = v => (Math.round(v * 1000) / 1000).toString()

export class UserError extends Error { constructor(code, msg) { super(msg); this.code = code } }

/* ---------- abrir y guardar ---------- */
const IMG = /\.(jpe?g|png|gif|bmp|tiff?|jp2)$/i
function exifRotation(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 0
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let p = 2
  while (p + 4 < b.length && b[p] === 0xff) {
    const len = v.getUint16(p + 2)
    if (b[p + 1] === 0xe1 && v.getUint32(p + 4) === 0x45786966) {
      const t = p + 10, le = v.getUint16(t) === 0x4949
      const ifd = t + v.getUint32(t + 4, le)
      if (ifd + 2 > b.length) return 0
      const c = v.getUint16(ifd, le)
      for (let i = 0; i < c && ifd + 14 + i * 12 <= b.length; i++)
        if (v.getUint16(ifd + 2 + i * 12, le) === 0x112)
          return { 3: 180, 6: 90, 8: 270 }[v.getUint16(ifd + 10 + i * 12, le)] || 0
      return 0
    }
    p += 2 + len
  }
  return 0
}
function imagesToPdf(items, { size = 'auto', margin = 0 } = {}) {
  const out = new mu.PDFDocument()
  for (const bytes of items) {
    const img = new mu.Image(bytes), rot = exifRotation(bytes)
    let w = img.getWidth(), h = img.getHeight()
    const side = rot % 180 !== 0
    let pw, ph, iw, ih
    if (size === 'auto') {
      const k = Math.min(1, 842 / Math.max(w, h)) ; iw = w * k; ih = h * k
      pw = iw + margin * 2; ph = ih + margin * 2
    } else {
      const land = (side ? h : w) > (side ? w : h)
      ;[pw, ph] = land ? [841.89, 595.28] : [595.28, 841.89]
      if (side) [pw, ph] = [ph, pw]
      const k = Math.min((pw - margin * 2) / w, (ph - margin * 2) / h); iw = w * k; ih = h * k
    }
    const ref = out.addImage(img)
    const c = `q ${n(iw)} 0 0 ${n(ih)} ${n((pw - iw) / 2)} ${n((ph - ih) / 2)} cm /Im0 Do Q`
    out.insertPage(-1, out.addPage([0, 0, pw, ph], rot, { XObject: { Im0: ref } }, c))
  }
  return out
}
function rawOpen(bytes, name, password) {
  if (/\.hei[cf]$/i.test(name)) throw new UserError('heic', 'Las fotos de iPhone se abren en Imágenes. Guárdala ahí como JPG y ya podrás usarla en un PDF.')
  if (IMG.test(name)) return imagesToPdf([bytes])
  let d
  try { d = mu.Document.openDocument(bytes, /\.pdf$/i.test(name) ? 'application/pdf' : name) }
  catch (e) { throw new UserError('bad', `No se puede abrir «${path.basename(name)}». El archivo está dañado o no es un PDF.`) }
  if (d.needsPassword()) {
    if (!password) throw new UserError('password', 'Este PDF tiene contraseña.')
    if (!d.authenticatePassword(password)) throw new UserError('password', 'La contraseña no es correcta.')
  }
  const pdf = d.asPDF()
  if (!pdf) throw new UserError('bad', `«${path.basename(name)}» no es un PDF ni una imagen.`)
  if (!pdf.countPages()) throw new UserError('bad', `«${path.basename(name)}» no tiene ninguna página que se pueda leer.`)
  return pdf
}
/** Copia independiente. src: {id} o {path,password} */
function source(src) {
  if (src.id) return new mu.PDFDocument(snapshot(docs.get(src.id).pdf))
  return rawOpen(fs.readFileSync(src.path), src.path, src.password)
}
function register(pdf, extra = {}) {
  const id = nextId++
  docs.set(id, { pdf, fonts: new Map(), undo: [], redo: [], ...extra })
  return info(id)
}
function info(id) {
  const { pdf } = docs.get(id)
  const pages = []
  for (let i = 0; i < pdf.countPages(); i++) {
    const p = pdf.loadPage(i), b = p.getBounds()
    pages.push({ w: b[2] - b[0], h: b[3] - b[1] }); p.destroy()
  }
  let outline = []
  const flat = (it, d) => it?.forEach(o => { outline.push({ title: o.title || '', page: o.page ?? 0, depth: d }); flat(o.down, d + 1) })
  try { flat(pdf.loadOutline(), 0) } catch {}
  let signed = false
  try {
    const flags = pdf.getTrailer().get('Root', 'AcroForm', 'SigFlags')
    signed = !flags.isNull() && (flags.asNumber() & 1) === 1
  } catch {}
  return {
    id, pages, outline, signed, clave: !!docs.get(id).clave, canUndo: docs.get(id).undo.length > 0, canRedo: docs.get(id).redo.length > 0,
    meta: { title: pdf.getMetaData('info:Title') || '', author: pdf.getMetaData('info:Author') || '', subject: pdf.getMetaData('info:Subject') || '', keywords: pdf.getMetaData('info:Keywords') || '' }
  }
}
function finalBytes(pdf, opts = 'garbage=3,compress,encrypt=none') {
  const copy = new mu.PDFDocument(snapshot(pdf))
  try { copy.subsetFonts() } catch {}
  return copy.saveToBuffer(opts).asUint8Array().slice()
}
const writeSafe = guarda
const sello = b => createHash('sha256').update(b).digest('hex')
/** El archivo tal cual está en el disco, si es el que se abrió y no se ha cambiado nada (limpio). Volver a escribir un PDF firmado anula su firma */
function original(d, file, limpio) { if (!limpio || !d.huella || !file) return null; try { const b = fs.readFileSync(file); return sello(b) === d.huella ? b : null } catch { return null } }
function freeName(dir, base, ext) {
  let f = path.join(dir, base + ext), i = 2
  while (fs.existsSync(f)) f = path.join(dir, `${base} (${i++})${ext}`)
  return f
}
/* El historial guarda copias completas: el diario interno de mupdf deja de deshacer bien después de guardar. */
const HISTORY = 256e6
/** Un PDF que se abrió con contraseña se guarda con la misma y con sus permisos. MuPDF no admite comas ni «=» en ella: entonces sale sin contraseña, y save lo dice */
const cabe = l => !!l && !/[,=]/.test(l.clave)
const cierra = l => cabe(l) ? `garbage=3,compress,encrypt=aes-256,user-password=${l.clave},owner-password=${(l.permisos & 0xf3c) === 0xf3c ? l.clave : l.clave + randomUUID().slice(0, 12)},permissions=${l.permisos | 0}` : undefined
function snapshot(pdf) { const b = pdf.saveToBuffer('encrypt=none'), u = b.asUint8Array().slice(); b.destroy(); return u }
function restore(d, bytes) { d.pdf.destroy(); d.pdf = new mu.PDFDocument(bytes); d.fonts.clear() }
function op(id, name, fn) {
  const d = docs.get(id), before = snapshot(d.pdf)
  try {
    const r = fn(d.pdf, d)
    d.undo.push(before); d.redo = []
    let total = d.undo.reduce((a, b) => a + b.length, 0)
    while (d.undo.length > 3 && (total > HISTORY || d.undo.length > 60)) total -= d.undo.shift().length
    return r
  } catch (e) { restore(d, before); throw e }
}
export function parseRanges(s, count) {
  const out = []
  for (const part of String(s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)?\s*(-)?\s*(\d+)?$/)
    if (!m || (!m[1] && !m[3])) throw new UserError('range', `«${part}» no es un rango válido. Escribe, por ejemplo, 1-3, 5, 8-10.`)
    const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : count) : a
    if (a < 1 || b > count || a > b) throw new UserError('range', `El rango «${part}» se sale del documento, que tiene ${count} páginas.`)
    out.push(Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i))
  }
  return out
}
const pagesOf = (s, count) => s && s.trim() ? [...new Set(parseRanges(s, count).flat())] : Array.from({ length: count }, (_, i) => i)

/* ---------- pintar ---------- */
function render(pdf, i, scale, alpha = true) {
  const page = pdf.loadPage(i), b = page.getBounds()
  const m = M.concat(M.translate(-b[0], -b[1]), M.scale(scale, scale))
  const w = Math.max(1, Math.round((b[2] - b[0]) * scale)), h = Math.max(1, Math.round((b[3] - b[1]) * scale))
  const pix = new mu.Pixmap(RGB, [0, 0, w, h], alpha)
  pix.clear(255)
  const dev = new mu.DrawDevice(m, pix)
  page.run(dev, M.identity)
  dev.close(); dev.destroy(); page.destroy()
  return pix
}

/* ---------- escribir contenido en la página ---------- */
const fontCache = new Map()
function loadFont(file) {
  if (!fontCache.has(file)) fontCache.set(file, new mu.Font(path.basename(file).replace(/\W/g, ''), fs.readFileSync(file)))
  return fontCache.get(file)
}
const FALLBACK = [path.join(FONTS, 'LiberationSans-Regular.ttf'), 'C:\\Windows\\Fonts\\seguisym.ttf']
function fontRef(d, file) {
  if (!d.fonts.has(file)) { const ref = d.pdf.addFont(loadFont(file)); d.fonts.set(file, { ref, name: 'Fo' + ref.asIndirect() }) }
  return d.fonts.get(file)
}
function ownResources(pdf, obj) {
  const src = obj.getInheritable('Resources'), res = pdf.newDictionary()
  if (!src.isNull()) src.forEach((v, k) => res.put(k, v))
  for (const k of ['Font', 'XObject', 'ExtGState']) {
    const sub = pdf.newDictionary(), old = res.get(k)
    if (!old.isNull()) old.forEach((v, kk) => sub.put(kk, v))
    res.put(k, sub)
  }
  obj.put('Resources', res)
  return obj.get('Resources')
}
function addContent(d, i, build) {
  const pdf = d.pdf, page = pdf.loadPage(i), obj = page.getObject()
  const inv = M.invert(page.getTransform())
  const res = ownResources(pdf, obj)
  const { before = '', after = '' } = build(res, page)
  const cm = `${inv.map(v => (+v.toFixed(5)).toString()).join(' ')} cm\n`
  const old = obj.get('Contents'), arr = pdf.newArray()
  arr.push(pdf.addStream((before ? `q ${cm}${before}\nQ\n` : '') + 'q\n', {}))
  if (old.isArray()) old.forEach(v => arr.push(v)); else if (!old.isNull()) arr.push(old)
  arr.push(pdf.addStream(`\nQ\nq ${cm}${after}\nQ\n`, {}))
  obj.put('Contents', arr)
  page.destroy()
}
function fragOps(d, res, frags) {
  let s = ''
  for (const f of frags) {
    const parts = []
    let missing = false
    for (const ch of f.t) {
      const u = ch.codePointAt(0)
      let file = f.font, gid = 0
      for (const c of [f.font, ...FALLBACK]) {
        try { gid = loadFont(c).encodeCharacter(u) } catch { gid = 0 }
        if (gid) { file = c; break }
      }
      if (!gid) { if (/\s/.test(ch)) { file = f.font; gid = loadFont(file).encodeCharacter(32) } else { missing = true; continue } }
      const last = parts.at(-1)
      if (last && last.file === file) last.g.push(gid); else parts.push({ file, g: [gid] })
    }
    if (!parts.length) continue
    const [r, g, b] = f.color || [0, 0, 0]
    const rgb = `${n(r)} ${n(g)} ${n(b)}`
    s += `BT ${rgb} rg ${n(f.ls || 0)} Tc `
    if (f.hidden) s += '3 Tr '
    else if (f.sb) s += `2 Tr ${n(f.size * 0.03)} w ${rgb} RG `
    if (f.tz) s += `${n(f.tz)} Tz `
    s += `1 0 ${f.si ? 0.21 : 0} -1 ${n(f.x)} ${n(f.y)} Tm `
    for (const p of parts) {
      const { ref, name } = fontRef(d, p.file)
      res.get('Font').put(name, ref)
      s += `/${name} ${n(f.size)} Tf <${p.g.map(v => v.toString(16).padStart(4, '0')).join('')}> Tj `
    }
    s += 'ET\n'
    if (f.u && f.w) s += `${rgb} rg ${n(f.x)} ${n(f.y + f.size * 0.1)} ${n(f.w)} ${n(Math.max(0.5, f.size * 0.055))} re f\n`
  }
  return s
}
function redactText(pdf, i, rects) {
  const page = pdf.loadPage(i)
  for (const r of rects) { const a = page.createAnnotation('Redact'); a.setRect(r); a.update() }
  page.applyRedactions(false, 0, 0, 0)
  page.destroy()
}

/* ---------- leer texto ---------- */
const SANS = /inter|roboto|sans|lato|montserrat|poppins|gotham|futura|avenir|din|myriad|segoe|aptos|calibri|carlito|verdana|tahoma|trebuchet|franklin|univers|frutiger|helvet|arial|nunito|raleway|oswald|ubuntu|gothic|grotesk/i
const cleanFont = s => s.replace(/^[A-Z]{6}\+/, '')
function readLines(page) {
  const lines = [], images = []
  let line = null
  const { H, V } = ruled(page)
  const st = page.toStructuredText('preserve-whitespace,preserve-images,preserve-ligatures=no')
  st.walk({
    onImageBlock(bbox, transform, image) { images.push({ bbox: [...bbox], pw: image.getWidth(), ph: image.getHeight(), image, transform: [...transform] }) },
    beginLine(bbox, wmode, dir) { line = { bbox: [...bbox], dir: [...dir], wmode, runs: [], base: 0 } },
    onChar(c, o, font, size, quad, color) {
      const col = Array.isArray(color) ? (color.length === 1 ? [color[0], color[0], color[0]] : color.slice(0, 3)) : [0, 0, 0]
      const name = cleanFont(font.getName())
      const b = font.isBold() || /bold|black|heavy|semibold/i.test(name), it = font.isItalic() || /italic|oblique/i.test(name)
      if (c.trim()) {
        const gap = line.last === undefined ? 0 : o[0] - line.last
        if (gap > size * 1.6 || (gap > size * 0.3 && V.some(v => v[2] > line.last - 1 && v[2] < o[0] + 1 && v[0] < o[1] && v[1] > o[1] - size))) { const { bbox, dir, wmode } = line; finish(); line = { bbox, dir, wmode, runs: [], base: 0, cut: true } }
        line.last = quad[2]
      }
      let r = line.runs.at(-1)
      const x1 = quad[2]
      if (!r) line.base = o[1]
      if (!r || r.font !== name || Math.abs(r.size - size) > 0.1 || r.color.some((v, k) => Math.abs(v - col[k]) > 0.01) || Math.abs(r.y - o[1]) > 0.3)
        line.runs.push(r = { t: '', font: name, size, color: col, b, i: it, serif: font.isSerif() && !SANS.test(name), mono: font.isMono(), x: o[0], x1, y: o[1] })
      r.t += c; r.x1 = Math.max(r.x1, x1)
    },
    endLine() { finish() }
  })
  function finish() {
      while (line.runs.length && !line.runs.at(-1).t.trim() ) line.runs.pop()
      while (line.runs.length && !line.runs[0].t.trim()) line.runs.shift()
      if (line.runs.length) {
        const big = line.runs.reduce((a, r) => r.t.trim().length > a.t.trim().length ? r : a)
        line.base = big.y; line.size = big.size
        line.x0 = line.runs[0].x; line.x1 = line.runs.at(-1).x1
        line.text = line.runs.map(r => r.t).join('')
        const tr = line.text.length - line.text.trimEnd().length
        if (tr) { const l = line.runs.at(-1); const keep = l.t.trimEnd(); l.x1 -= (l.x1 - l.x) * (l.t.length - keep.length) / l.t.length * 0.6; l.t = keep; line.x1 = l.x1; line.text = line.text.trimEnd() }
        lines.push(line)
      }
  }
  st.destroy()
  // una raya entre dos renglones (borde de tabla, separador) los hace independientes
  if (H.length < 2000) lines.forEach((l, i) => { const p = lines[i - 1]; if (p && l.base > p.base) l.ruled = H.some(h => h[2] > p.base + p.size * 0.22 && h[2] < l.base - l.size * 0.5 && h[0] < l.x1 && h[1] > l.x0) })
  return { lines, images }
}
const BULLET = /^\s*([•●▪◦‣·–—\-*]|\(?\d{1,3}[.)]|\(?[a-zA-Z][.)])\s/
export function groupLines(lines) {
  const groups = []
  for (const l of lines) {
    const ok = Math.abs(l.dir[1]) < 0.01 && l.dir[0] > 0 && !l.wmode
    const g = groups.at(-1)
    if (g && ok && !g.fixed) {
      const p = g.lines.at(-1), gap = l.base - p.base
      const overlap = Math.min(l.x1, g.x1) - Math.max(l.x0, g.x0) > 0
      const pitch = g.lines.length > 1 ? (p.base - g.lines[0].base) / (g.lines.length - 1) : null
      if (gap > l.size * 0.6 && gap < l.size * 2.1 && (!pitch || Math.abs(gap - pitch) < pitch * 0.18) &&
        overlap && !l.ruled && Math.abs(l.size - p.size) / p.size < 0.12 && !BULLET.test(l.text) &&
        (gap < l.size * 1.5 || (p.x1 - p.x0 > l.size * 18 && l.x1 - l.x0 < (p.x1 - p.x0) * 1.05 && Math.abs(l.x0 - p.x0) < l.size * 3)) &&
        (l.runs[0].b === p.runs.at(-1).b || l.runs.length > 1 || p.runs.length > 1)) {
        g.lines.push(l); g.x0 = Math.min(g.x0, l.x0); g.x1 = Math.max(g.x1, l.x1); continue
      }
    }
    // mismo renglón partido en dos trozos muy próximos
    if (g && ok && !g.fixed && g.lines.length === 1 && !l.cut) {
      const p = g.lines[0]
      if (Math.abs(p.base - l.base) < 0.5 && l.x0 >= p.x1 - 1 && l.x0 - p.x1 < l.size * 0.9) {
        if (l.x0 - p.x1 > l.size * 0.12) p.runs.at(-1).t += ' '
        p.runs.push(...l.runs); p.x1 = l.x1; p.text = p.runs.map(r => r.t).join(''); g.x1 = Math.max(g.x1, l.x1); continue
      }
    }
    groups.push({ lines: [l], x0: l.x0, x1: l.x1, fixed: !ok })
  }
  for (const g of groups) {
    const f = g.lines[0], e = g.lines.at(-1)
    g.y0 = f.base - f.size * 0.95; g.y1 = e.base + e.size * 0.28
    const L = g.lines
    g.align = 'left'
    if (L.length > 1) {
      const sp = a => Math.max(...a) - Math.min(...a), tol = f.size * 0.25
      const body = L.slice(0, -1)
      const ls = sp(L.slice(1).map(l => l.x0)), rs = sp(L.map(l => l.x1)), cs = sp(L.map(l => l.x0 + l.x1))/2
      if (ls < tol && L.length > 2 && sp(body.map(l => l.x1)) < tol) g.align = 'justify'
      else if (cs < tol && rs > tol) g.align = 'center'
      else if (rs < tol && sp(L.map(l => l.x0)) > tol) g.align = 'right'
    }
    // ¿salto de línea propio del autor o simple ajuste al ancho?
    for (let k = 0; k < L.length - 1; k++) {
      const first = L[k + 1].text.trim().split(/\s+/)[0]
      const cw = (L[k + 1].x1 - L[k + 1].x0) / Math.max(1, L[k + 1].text.length)
      L[k].hard = (L[k].x1 - L[k].x0) + cw * (first.length + 1) < (g.x1 - g.x0) - cw * 1.5
    }
  }
  return groups
}
/** Recorre lo pintado en orden: texto invisible (OCR) y qué imágenes tapan texto */
function paintOrder(page) {
  const hidden = [], texts = [], pics = []; let k = 0
  const dev = new mu.Device({
    ignoreText(t, ctm) { try { hidden.push([...t.getBounds(null, ctm)]) } catch {} },
    fillText(t, ctm) { k++; try { texts.push({ k, b: [...t.getBounds(null, ctm)] }) } catch {} },
    fillImage(im, m) { k++; const x = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]], y = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]]; pics.push({ k, b: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }) }
  })
  try { page.runPageContents(dev, M.identity); dev.close() } catch {}
  return { hidden, covers: b => { const p = pics.find(q => q.b.every((v, i) => Math.abs(v - b[i]) < 1.5)); const under = p ? texts.filter(t => hit(t.b, b)) : []; return under.length > 0 && under.every(t => t.k < p.k) } }
}
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
function pageText(pdf, i) {
  const page = pdf.loadPage(i), { lines, images } = readLines(page)
  const { hidden, covers } = paintOrder(page)
  const groups = groupLines(lines).map(g => ({
    x0: g.x0, x1: g.x1, y0: g.y0, y1: g.y1, align: g.align, fixed: g.fixed,
    scan: hidden.some(h => hit(h, [g.x0, g.y0 + 1, g.x1, g.y1 - 1])),
    lines: g.lines.map(l => ({ x0: l.x0, x1: l.x1, base: l.base, size: l.size, hard: !!l.hard, runs: l.runs, text: l.text, bbox: l.bbox, dir: l.dir }))
  }))
  const imgs = images.map((im, k) => ({ k, bbox: im.bbox, pw: im.pw, ph: im.ph, top: covers(im.bbox), alone: !images.some((o, j) => j !== k && hit(o.bbox, im.bbox)) }))
  const widgets = page.getWidgets().map((w, k) => ({
    k, rect: [...w.getBounds()], type: w.getFieldType(), value: w.getValue(), firmado: w.getFieldType() === 'signature' && !w.getObject().getInheritable('V').isNull(), options: w.isChoice() ? w.getOptions() : null,
    multiline: w.isText() && w.isMultiline(), readOnly: w.isReadOnly(), label: w.getLabel()
  }))
  const annots = page.getAnnotations().map((a, k) => ({ k, type: a.getType(), rect: [...a.getBounds()], contents: a.getContents() })).filter(a => !['Popup', 'Link', 'Widget'].includes(a.type))
  const links = page.getLinks().map(l => { const uri = l.getURI(), ext = l.isExternal(); let to = null; if (!ext) try { to = pdf.resolveLink(l) } catch {} ; return { rect: [...l.getBounds()], uri: ext ? uri : null, page: to } })
  page.destroy()
  return { groups, images: imgs, widgets, annots, links }
}

/* ---------- tablas a partir de líneas dibujadas ---------- */
function ruled(page) {
  const H = [], V = []
  const seg = (x0, y0, x1, y1) => {
    if (Math.abs(y0 - y1) < 1 && Math.abs(x0 - x1) > 8) H.push([Math.min(x0, x1), Math.max(x0, x1), (y0 + y1) / 2])
    else if (Math.abs(x0 - x1) < 1 && Math.abs(y0 - y1) > 5) V.push([Math.min(y0, y1), Math.max(y0, y1), (x0 + x1) / 2])
  }
  const read = (p, ctm, fill) => {
    const T = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]]
    let pts = [], curve = false
    const flush = () => {
      if (pts.length > 1 && !curve) {
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1])
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
        if (fill) { if (y1 - y0 < 3) seg(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2); else if (x1 - x0 < 3) seg((x0 + x1) / 2, y0, (x0 + x1) / 2, y1) }
        else for (let k = 1; k < pts.length; k++) seg(...pts[k - 1], ...pts[k])
      }
      pts = []; curve = false
    }
    p.walk({ moveTo(x, y) { flush(); pts = [T(x, y)] }, lineTo(x, y) { pts.push(T(x, y)) }, curveTo() { curve = true }, closePath() { if (pts.length) pts.push(pts[0]) } })
    flush()
  }
  const dev = new mu.Device({
    strokePath(p, s, ctm) { read(p, ctm, false) },
    fillPath(p, eo, ctm) { read(p, ctm, true) }
  })
  try { page.runPageContents(dev, M.identity); dev.close() } catch {}
  return { H, V }
}
export function findTables(page) {
  const { H, V } = ruled(page)
  if (H.length > 4000 || V.length > 4000) return []
  const uniq = a => { a.sort((x, y) => x - y); const o = []; for (const v of a) if (!o.length || v - o.at(-1) > 3) o.push(v); return o }
  const used = new Set(), out = []
  for (let s = 0; s < V.length; s++) {
    if (used.has(s)) continue
    let hs = new Set(), vs = new Set([s]), grow = true
    while (grow) {
      grow = false
      H.forEach((h, k) => { if (!hs.has(k) && [...vs].some(v => { const q = V[v]; return q[2] >= h[0] - 2 && q[2] <= h[1] + 2 && h[2] >= q[0] - 2 && h[2] <= q[1] + 2 })) { hs.add(k); grow = true } })
      V.forEach((q, k) => { if (!vs.has(k) && [...hs].some(j => { const h = H[j]; return q[2] >= h[0] - 2 && q[2] <= h[1] + 2 && h[2] >= q[0] - 2 && h[2] <= q[1] + 2 })) { vs.add(k); grow = true } })
    }
    vs.forEach(v => used.add(v))
    const xs = uniq([...vs].map(k => V[k][2])), ys = uniq([...hs].map(k => H[k][2]))
    if (xs.length >= 3 && ys.length >= 3 && xs.length < 40 && ys.length < 200) out.push({ xs, ys, bbox: [xs[0], ys[0], xs.at(-1), ys.at(-1)] })
  }
  return out
}

/* ---------- comprimir imágenes ---------- */
function shrinkImages(pdf, dpi, quality) {
  const shown = new Map()
  for (let i = 0; i < pdf.countPages(); i++) {
    const page = pdf.loadPage(i)
    const seen = (img, ctm) => { const k = img.getWidth() + 'x' + img.getHeight(); shown.set(k, Math.max(shown.get(k) || 0, Math.hypot(ctm[0], ctm[1]), Math.hypot(ctm[2], ctm[3]) * img.getWidth() / img.getHeight())) }
    const dev = new mu.Device({ fillImage(img, ctm) { seen(img, ctm) } })
    try { page.run(dev, M.identity); dev.close() } catch {}
    page.destroy()
  }
  const count = pdf.countObjects()
  for (let k = 1; k < count; k++) {
    const o = pdf.newIndirect(k)
    try {
      if (!o.isStream() || o.get('Subtype').isNull() || o.get('Subtype').asName() !== 'Image') continue
      if (!o.get('ImageMask').isNull() || !o.get('Mask').isNull()) continue
      const w = o.get('Width').asNumber(), h = o.get('Height').asNumber()
      const bpc = o.get('BitsPerComponent'); if (!bpc.isNull() && bpc.asNumber() === 1) continue
      const pts = shown.get(w + 'x' + h); if (!pts || w * h < 4000) continue
      const scale = Math.min(1, dpi * pts / 72 / w)
      const img = pdf.loadImage(o)
      let pix = img.toPixmap()
      const nw = Math.max(1, Math.round(w * scale)), nh = Math.max(1, Math.round(h * scale))
      const small = new mu.Pixmap(RGB, [0, 0, nw, nh], false); small.clear(255)
      const dev = new mu.DrawDevice(M.identity, small)
      const flat = new mu.Image(pix.getAlpha() ? pix.convertToColorSpace(RGB, false) : pix)
      dev.fillImage(flat, [nw, 0, 0, nh, 0, 0], 1); dev.close()
      const jpg = small.asJPEG(quality, false)
      if (jpg.length < o.readRawStream().getLength() * 0.92) {
        o.writeRawStream(jpg)
        o.put('Filter', pdf.newName('DCTDecode')); o.put('ColorSpace', pdf.newName('DeviceRGB')); o.put('BitsPerComponent', 8)
        o.put('Width', nw); o.put('Height', nh); o.delete('DecodeParms'); o.delete('Decode')
      }
      for (const z of [pix, small, dev, flat, img]) z.destroy()
    } catch (e) { /* imagen no compatible: se deja como estaba */ }
  }
}

/* ---------- unir ---------- */
function appendAll(out, src, pages, at = -1) {
  const base = new mu.PDFDocument(src.saveToBuffer('encrypt=none').asUint8Array().slice())
  try { base.bake(true, true) } catch {}
  const map = out.newGraftMap()
  pages.forEach((p, k) => {
    const to = at < 0 ? -1 : at + k
    map.graftPage(to, base, p)
    const idx = to < 0 ? out.countPages() - 1 : to
    const a = base.loadPage(p), links = a.getLinks().filter(l => l.isExternal()).map(l => [[...l.getBounds()], l.getURI()])
    if (links.length) { const b = out.loadPage(idx); links.forEach(l => b.createLink(...l)); b.destroy() }
    a.destroy()
  })
}

const POS = (w, h, tw, size, pos, m = 28) => {
  const [v, c] = pos.split('-')
  return [c === 'l' ? m : c === 'r' ? w - m - tw : (w - tw) / 2, v === 't' ? m + size * 0.8 : v === 'b' ? h - m : h / 2]
}
const textWidth = (file, t, size) => { const f = loadFont(file); let w = 0; for (const c of t) w += f.advanceGlyph(f.encodeCharacter(c.codePointAt(0))); return w * size }

/** Palabras con su posición, sin los números de página sueltos */
function pageWords(pdf, i) {
  const p = pdf.loadPage(i), b = p.getBounds(), H = b[3] - b[1], st = p.toStructuredText('preserve-whitespace,preserve-ligatures=no'), out = []
  let line = [], w = null
  const end = () => { if (w) line.push(w); w = null }, flush = () => { end(); const s = line.map(x => x.t).join(' '), y = line[0] ? (line[0].r[1] + line[0].r[3]) / 2 - b[1] : 0; if (!((y < H * 0.09 || y > H * 0.91) && /^(p[áa]g(ina|\.)?\s*)?-?\s*\d+\s*-?((\s*(de|\/)\s*)\d+)?$/i.test(s))) out.push(...line); line = [] }
  st.walk({
    onChar(c, o, f, size, q) {
      if (!c.trim()) return end()
      const r = [Math.min(q[0], q[4]) - b[0], Math.min(q[1], q[3]) - b[1], Math.max(q[2], q[6]) - b[0], Math.max(q[5], q[7]) - b[1]]
      if (w && (r[0] - w.r[2] > size * 0.3 || r[0] < w.r[0] - size)) end()
      if (!w) w = { t: '', page: i, r }; w.t += c; w.r = [Math.min(w.r[0], r[0]), Math.min(w.r[1], r[1]), Math.max(w.r[2], r[2]), Math.max(w.r[3], r[3])]
    }, endLine: flush
  }); flush(); st.destroy(); p.destroy(); return out
}
const allWords = pdf => Array.from({ length: pdf.countPages() }, (_, i) => pageWords(pdf, i)).flat()
/** Une las palabras de un mismo renglón en un solo recuadro */
const boxes = l => { const out = []; for (const w of l) { const p = out.at(-1); if (p && p.page === w.page && Math.abs(p.r[3] - w.r[3]) < 4 && w.r[0] >= p.r[0] && w.r[0] - p.r[2] < 14) p.r = [p.r[0], Math.min(p.r[1], w.r[1]), w.r[2], Math.max(p.r[3], w.r[3])]; else out.push({ page: w.page, r: [...w.r] }) } return out }

/* ---------- hojas ---------- */
let XL; const xl = () => XL ||= import('./xlsx.mjs')
/** copia del Excel tal como se abrió, para poder guardar sobre ella lo que Folio no enseña */
const sheetKeep = (r, bytes, dir) => { if (r.data.custom?.base) { const h = r.data.custom.base.hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32), f = path.join(dir, h + '.xlsx'); fs.mkdirSync(dir, { recursive: true }); if (!fs.existsSync(f)) writeSafe(f, bytes) } return r }
const noF = r => r && Object.fromEntries(Object.entries(r).map(([k, { f, si, ...c }]) => [k, c]))
/** filas de {v, t, pat, f} desde A1 hasta la última celda con algo */
function grid(d, k) { const s = d.sheets[k], out = []; let h = -1, w = -1; for (const [r, row] of Object.entries(s.cellData || {})) for (const [c, x] of Object.entries(row || {})) if (x && ((x.v ?? '') !== '' || x.f)) { h = Math.max(h, +r); w = Math.max(w, +c) } for (let r = 0; r <= h; r++) out.push(Array.from({ length: w + 1 }, (_, c) => { const x = s.cellData[r]?.[c]; if (!x) return null; const st = typeof x.s === 'string' ? d.styles[x.s] : x.s; return { v: x.v ?? null, t: x.t, f: x.f, pat: st?.n?.pattern } })); return out }
/** tabla con cabecera, anchos y formatos de número */
function styled(X, rows, name, pre = 'e') { const styles = { [pre + 'H']: { bl: 1, bg: { rgb: '#e8f1ed' }, vt: 2, bd: { b: { s: 1, cl: { rgb: '#1b6a53' } } } } }, pats = new Map(), d = X.fromRows(rows.map((r, i) => r.map(c => { const o = c && typeof c === 'object' ? { v: c.v, t: c.t ?? (typeof c.v === 'number' ? 2 : 1) } : c === null || c === undefined || c === '' ? null : { v: c, t: typeof c === 'number' ? 2 : 1 }; if (!i) return { ...(o || { v: '', t: 1 }), s: pre + 'H' }; if (o && c.pat) { if (!pats.has(c.pat)) { pats.set(c.pat, pre + pats.size); styles[pats.get(c.pat)] = { n: { pattern: c.pat } } } o.s = pats.get(c.pat) } return o && (o.v ?? '') !== '' ? o : null })), name, name); d.styles = styles; d.sheets.h1.freeze = { xSplit: 0, ySplit: 1, startRow: 1, startColumn: -1 }; return d }

/* ---------- API ---------- */
let porFirmar = null
export const api = {
  open({ path: file, password }) {
    const bytes = fs.readFileSync(file), pdf = rawOpen(bytes, file, password), llave = password && { clave: password, permisos: pdf.getTrailer().get('Encrypt').get('P').asNumber() }
    if (!IMG.test(file) && pdf.wasRepaired()) return { ...register(pdf, llave ? { clave: true, llave } : {}), repaired: true }
    return register(pdf, IMG.test(file) || !pdf.getTrailer().get('Encrypt').isNull() ? { clave: !IMG.test(file), llave } : { huella: sello(bytes) })
  },
  openBytes({ bytes, name, password }) { const pdf = rawOpen(bytes, name || 'x.pdf', password); return register(pdf, password ? { clave: true, llave: { clave: password, permisos: pdf.getTrailer().get('Encrypt').get('P').asNumber() } } : {}) },
  /** miniatura para el inicio: dibujo de la primera página, o datos para dibujarla */
  async thumb({ path: file }) {
    const ext = path.extname(file).toLowerCase(), big = fs.statSync(file).size; if (big > (ext === '.pdf' ? 8e7 : 4e6)) return null
    if (ext === '.docx') return (await import('./thumb.mjs')).docThumb(fs.readFileSync(file))
    if (/^\.(xlsx|xlsm|csv|tsv)$/.test(ext)) return (await import('./thumb.mjs')).sheetThumb((await api.sheetOpen({ path: file })).data)
    if (ext !== '.pdf' && !IMG.test(file)) return null
    const d = rawOpen(fs.readFileSync(file), file); try { const b = d.loadPage(0).getBounds(), p = render(d, 0, Math.min(3, 420 / Math.max(1, b[2] - b[0])), false), png = p.asPNG().slice(); p.destroy(); return { kind: 'img', src: 'data:image/png;base64,' + Buffer.from(png).toString('base64') } } finally { d.destroy() }
  },
  blank({ landscape }) {
    const pdf = new mu.PDFDocument(), b = landscape ? [0, 0, 841.89, 595.28] : [0, 0, 595.28, 841.89]
    pdf.insertPage(-1, pdf.addPage(b, 0, {}, ''))
    return register(pdf)
  },
  info: ({ id }) => info(id),
  /** copia de recuperación: tal cual está, sin tocar el original. Si el PDF tenía contraseña, la copia también */
  keep({ id, path: file }) { const d = docs.get(id); if (!d) return null; return writeSafe(file, cabe(d.llave) ? finalBytes(d.pdf, cierra(d.llave)) : snapshot(d.pdf)) },
  /* hojas de cálculo */
  async sheetOpen({ path: file, bytes, name, keepDir }) {
    const b = bytes ? Buffer.from(bytes) : fs.readFileSync(file), n = name || path.basename(file)
    if (/\.(xls|ods)$/i.test(n)) { const c = await (await import('./antiguos.mjs')).convierte(b, n), r = await api.sheetOpen({ bytes: c.bytes, name: n + '.xlsx', keepDir }); return { ...r, lost: [...new Set([...r.lost || [], ...c.lost])] } } // el original solo se lee
    return /\.(csv|tsv|txt)$/i.test(n) ? (await xl()).readCsv(b, n) : sheetKeep(await (await xl()).read(b, n, { keep: !!keepDir }), b, keepDir)
  },
  /** una foto de un Excel abierto, tal como está en su original */
  async sheetFoto({ hash, part, keepDir }) { const f = /^[0-9a-f]{32}$/.test(hash) && path.join(keepDir, hash + '.xlsx'); return f && fs.existsSync(f) ? (await import('./vista.mjs')).foto(f, String(part)) : null },
  async sheetBytes({ data }) { return new Uint8Array(await (await xl()).write(data)) },
/** Si el Excel traía algo que Folio no maneja, se guarda sobre su original. Si aun así se perdería algo, no escribe: devuelve qué */
  async sheetSave({ data, path: file, backupDir, keepDir, force }) {
    const X = await xl(), base = data.custom?.base; let b, lost = []
    if (base && keepDir && /^[0-9a-f]{32}$/.test(base.hash)) { const o = path.join(keepDir, base.hash + '.xlsx'); ({ bytes: b, lost } = await X.writeOver(data, fs.existsSync(o) ? fs.readFileSync(o) : null, { macros: /\.xlsm$/i.test(file) })) } else b = await X.write(data)
    await X.read(b, 'copia'); if (lost.length && !force) return { lost }; if (backupDir) copia(file, backupDir); return writeSafe(file, b)
  },
  async sheetCsv({ rows, path: file }) { return writeSafe(file, (await xl()).writeCsv(rows)) },
  async sheetPeek({ path: file }) { const { data } = await api.sheetOpen({ path: file }); return data.sheetOrder.map(k => { const g = grid(data, k); return { name: data.sheets[k].name, rows: g.length, head: (g[0] || []).map(c => c?.v ?? '') } }) },
  async sheetJoin({ files, mode, source }) {
    const X = await xl(), books = []; for (const f of files) books.push({ n: path.basename(f).replace(/\.[^.]+$/, ''), d: (await api.sheetOpen({ path: f })).data })
    if (mode === 'rows') {
      const head = [], idx = new Map(), rows = []; for (const { n, d } of books) for (const k of d.sheetOrder) { if (d.sheets[k].hidden) continue; const g = grid(d, k).filter(r => r.some(c => (c?.v ?? '') !== '')); if (g.length < 2) continue; const rep = {}, map = g[0].map((c, j) => { let h = O.plain(c?.v); if (h) { rep[h] = (rep[h] || 0) + 1; if (rep[h] > 1) h += ' ' + rep[h] } h ||= g.some((r, i) => i && (r[j]?.v ?? '') !== '') ? 'columna ' + (j + 1) : ''; if (!h) return -1; if (!idx.has(h)) { idx.set(h, head.length); head.push(c?.v || 'Columna ' + (j + 1)) } return idx.get(h) }); for (const r of g.slice(1)) { const o = []; r.forEach((c, j) => { if (map[j] >= 0) o[map[j]] = c && { v: c.v, t: c.t, pat: c.pat } }); rows.push([o, d.sheetOrder.length > 1 ? `${n} / ${d.sheets[k].name}` : n]) } }
      if (!rows.length) throw new UserError('empty', 'No hay filas que unir. Cada hoja necesita los títulos en la primera fila.')
      return { data: styled(X, [[...head, ...(source ? ['Archivo'] : [])], ...rows.map(([r, n]) => [...Array.from({ length: head.length }, (_, j) => r[j] || null), ...(source ? [n] : [])])], 'Unido'), rows: rows.length }
    }
    const out = { id: 'libro', name: 'Unido', locale: 'esES', styles: {}, sheetOrder: [], sheets: {}, resources: [], custom: { charts: [] } }, names = new Set(), res = {}
    books.forEach(({ n, d }, i) => {
      const ren = new Map(); for (const k of d.sheetOrder) { const o = d.sheets[k].name; let m = (d.sheetOrder.length === 1 ? n : o).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Hoja', c = 2; while (names.has(m.toLowerCase())) { const s = ` (${c++})`; m = (d.sheetOrder.length === 1 ? n : o).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31 - s.length) + s } names.add(m.toLowerCase()); ren.set(o, m) }
      const fx = f => f.split(/("(?:[^"]|"")*")/).map((s, z) => z % 2 ? s : s.replace(/(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\d_.]*))!/gu, (m, a, b) => { const q = ren.get((a || b).replace(/''/g, "'")); return q ? X.quote(q) + '!' : m })).join('')
      for (const [k, s] of Object.entries(d.styles)) out.styles[i + k] = s
      for (const k of d.sheetOrder) { const s = d.sheets[k], nk = `l${i}${k}`; for (const r of Object.values(s.cellData)) for (const c of Object.values(r)) { if (typeof c.s === 'string') c.s = i + c.s; if (c.f) c.f = fx(c.f) } out.sheetOrder.push(nk); out.sheets[nk] = { ...s, id: nk, name: ren.get(s.name) } }
      for (const r of d.resources) { const j = JSON.parse(r.data); if (r.name === 'SHEET_DEFINED_NAME_PLUGIN') { for (const [k, v] of Object.entries(j)) (res[r.name] ||= {})[i + k] = { ...v, id: i + k, formulaOrRefString: fx(v.formulaOrRefString) } } else for (const [k, v] of Object.entries(j)) (res[r.name] ||= {})[`l${i}${k}`] = v }
      for (const c of d.custom?.charts || []) out.custom.charts.push({ ...c, sheet: ren.get(c.sheet) || c.sheet, cats: c.cats && fx(c.cats), series: c.series.map(s => ({ name: s.name && fx(s.name), ref: fx(s.ref) })) })
    })
    out.resources = Object.entries(res).map(([name, j]) => ({ name, data: JSON.stringify(j) })); return { data: out }
  },
  async sheetSplit({ data: own, name, path: file, sheet, mode, col, every, dir }) {
    const X = await xl(), data = own || (await api.sheetOpen({ path: file })).data, n = name || path.basename(file).replace(/\.[^.]+$/, ''), ok = s => String(s).replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'sin nombre', out = [], save = async (d, s) => out.push(writeSafe(freeName(dir, `${n} - ${ok(s)}`, '.xlsx'), await X.write(d)))
    if (mode === 'sheets') { const vis = data.sheetOrder.filter(k => !data.sheets[k].hidden); if (vis.length < 2) throw new UserError('one', 'Este Excel solo tiene una hoja.'); for (const k of vis) { const s = data.sheets[k], one = structuredClone({ ...data, sheetOrder: [k], sheets: { [k]: s }, custom: { charts: (data.custom.charts || []).filter(c => c.sheet === s.name) } }); one.resources = one.resources.filter(r => r.name !== 'SHEET_DEFINED_NAME_PLUGIN'); for (const r of Object.values(one.sheets[k].cellData)) for (const c of Object.values(r)) if (c.f && /!/.test(c.f)) delete c.f; await save(one, s.name) } return out }
    const k = data.sheetOrder[sheet || 0], g = grid(data, k), body = g.map((r, i) => i).slice(1).filter(i => g[i].some(c => (c?.v ?? '') !== '')); if (!body.length) throw new UserError('empty', 'Esa hoja no tiene filas debajo de los títulos.')
    const parts = new Map(); body.forEach((i, z) => { const c = g[i][col], v = mode === 'every' ? `parte ${Math.floor(z / every) + 1}` : (c?.v ?? '') === '' ? 'vacío' : typeof c.v === 'number' && O.isDatePat(c.pat) ? O.toDate(c.v).toISOString().slice(0, 10) : String(c.v).trim(), q = v.toLowerCase(); parts.has(q) ? parts.get(q).l.push(i) : parts.set(q, { v, l: [i] }) }); if (parts.size > 300) throw new UserError('many', `Saldrían ${parts.size} archivos. Elige una columna que se repita más, como el cliente o el mes.`)
    for (const { v, l } of parts.values()) { const s = data.sheets[k], cd = { 0: noF(s.cellData[0]) }; l.forEach((i, z) => { cd[z + 1] = noF(s.cellData[i]) }); await save({ ...data, sheetOrder: [k], sheets: { [k]: { ...s, cellData: cd, rowData: s.rowData?.[0] ? { 0: s.rowData[0] } : {}, mergeData: s.mergeData.filter(m => m.endRow === 0) } }, resources: [], custom: { charts: [] } }, v) } return out
  },
  async sheetCompare({ a, b }) {
    const X = await xl(), [da, db] = [a, b].map(x => x), names = db.sheetOrder.map(k => db.sheets[k].name), rows = [], marks = []; let n = 0
    for (const k of db.sheetOrder) { const s = db.sheets[k], ka = da.sheetOrder.find(q => da.sheets[q].name.toLowerCase() === s.name.toLowerCase()) || (da.sheetOrder.length === 1 && db.sheetOrder.length === 1 ? da.sheetOrder[0] : null); if (!ka) { rows.push([s.name, 'Hoja nueva', '', '', '', '']); n++; continue } const ga = grid(da, ka), gb = grid(db, k); if (!gb.length || !ga.length) { if (ga.length !== gb.length) { rows.push([s.name, gb.length ? 'Hoja con datos nuevos' : 'Hoja vaciada', '', '', '', '']); n++ } continue } const key = O.guessKey(ga, gb), d = O.diffTables(ga, gb, key, matchRows), nice = c => typeof c?.v !== 'number' ? c?.v ?? '' : O.isDatePat(c.pat) ? O.toDate(c.v).toLocaleDateString('es-ES', { timeZone: 'UTC' }) : /%/.test(c.pat || '') ? (c.v * 100).toLocaleString('es-ES') + ' %' : c.v.toLocaleString('es-ES'), who = x => (x.name ?? '') === '' ? `Fila ${(x.row || 0) + 1}` : x.name, V = c => c && (c.v ?? '') !== '' ? { v: c.v, t: c.t, pat: c.pat } : null
      for (const c of d.newCols) rows.push([s.name, 'Columna nueva', '', c, '', '']); for (const c of d.oldCols) rows.push([s.name, 'Columna quitada', '', c, '', '']); n += d.newCols.length + d.oldCols.length
      for (const x of d.list) { n++; if (x.t === 'mod') { rows.push([s.name, 'Cambia', { v: who(x), pat: typeof who(x) === 'number' ? x.nc?.pat : undefined }, gb[0][x.col]?.v || X.colName(x.col), V(x.a), V(x.b)]); marks.push([k, x.row, x.col, '#ffe9a8']) } else if (x.t === 'add') { rows.push([s.name, 'Fila nueva', { v: who(x), pat: typeof who(x) === 'number' ? x.nc?.pat : undefined }, '', '', '']); gb[x.row].forEach((c, j) => marks.push([k, x.row, j, '#c9efd4'])) } else rows.push([s.name, 'Fila quitada', { v: who(x), pat: typeof who(x) === 'number' ? x.nc?.pat : undefined }, '', x.cells.map(nice).filter(v => v !== '').join(' · ').slice(0, 300), '']) } }
    for (const k of da.sheetOrder) if (!db.sheetOrder.some(q => db.sheets[q].name.toLowerCase() === da.sheets[k].name.toLowerCase()) && !(da.sheetOrder.length === 1 && db.sheetOrder.length === 1)) { rows.push([da.sheets[k].name, 'Hoja quitada', '', '', '', '']); n++ }
    if (!n) return { n }
    const out = structuredClone(db); out.resources = (out.resources || []).filter(r => r.name !== 'SHEET_CONDITIONAL_FORMATTING_PLUGIN'); for (const [k, r, c, bg] of marks) { const x = ((out.sheets[k].cellData[r] ||= {})[c] ||= {}); x.s = { ...(typeof x.s === 'string' ? out.styles[x.s] : x.s), bg: { rgb: bg } } }
    const L = styled(X, [['Hoja', 'Qué pasa', 'Dónde', 'Columna', 'Antes', 'Ahora'], ...rows], 'Cambios', 'c'); let nm = 'Cambios', z = 2; while (names.some(q => q.toLowerCase() === nm.toLowerCase())) nm = `Cambios ${z++}`; Object.assign(out.styles, L.styles); out.sheetOrder.unshift('cambios'); out.sheets.cambios = { ...L.sheets.h1, id: 'cambios', name: nm }; return { n, data: out }
  },
  freeName: ({ dir, base, ext }) => freeName(dir, base, ext),
  compare({ a, b }) {
    const [A, B] = [a, b].map(id => allWords(docs.get(id).pdf)), [ka, kb] = [A, B].map(l => l.map(w => norm(w.t))), pairs = match(ka, kb)
    const near = (l, i) => l[Math.min(i, l.length - 1)] || { page: 0, r: [0, 0, 0, 0] }, txt = l => { const s = l.map(w => w.t).join(' '); return s.length > 400 ? s.slice(0, 400) + '…' : s }
    const list = changes(ka, kb, pairs).map(([a0, a1, b0, b1]) => {
      const x = A.slice(a0, a1), y = B.slice(b0, b1), pa = near(A, a0), pb = near(B, b0)
      return { type: x.length ? y.length ? 'mod' : 'del' : 'add', ta: txt(x), tb: txt(y), a: boxes(x), b: boxes(y), at: [[pa.page, pa.r[1]], [pb.page, pb.r[1]]] }
    })
    const step = Math.max(1, Math.floor(pairs.length / 1500)) // puntos comunes para que los dos lados avancen a la vez
    return { list, words: [A.length, B.length], same: pairs.length, sync: pairs.filter((_, i) => i % step === 0).map(([i, j]) => [A[i].page, A[i].r[1], B[j].page, B[j].r[1]]) }
  },
  close({ id }) { docs.get(id)?.pdf.destroy(); docs.delete(id) },
  save({ id, path: file, backupDir, de, limpio }) {
    const d = docs.get(id), igual = info(id).signed && original(d, de, limpio), bytes = igual || finalBytes(d.pdf, cierra(d.llave))
    if (igual && path.resolve(de) === path.resolve(file)) return { path: file, size: bytes.length }
    if (backupDir) copia(file, backupDir)
    const r = writeSafe(file, bytes); d.huella = d.llave ? undefined : sello(bytes); return { ...r, sinClave: !!d.llave && !cabe(d.llave) }
  },
  render({ id, page, scale }) {
    const pix = render(docs.get(id).pdf, page, scale)
    const r = { w: pix.getWidth(), h: pix.getHeight(), data: new Uint8Array(pix.getPixels()) }
    pix.destroy(); return r
  },
  text: ({ id, page }) => pageText(docs.get(id).pdf, page),
  search({ id, q }) {
    const { pdf } = docs.get(id), out = []
    for (let i = 0; i < pdf.countPages() && out.length < 2000; i++) {
      const p = pdf.loadPage(i)
      for (const quads of p.search(q, 'ignore-case,ignore-diacritics')) out.push({ page: i, quads: quads.map(a => [...a]) })
      p.destroy()
    }
    return out
  },
  /* firmar con certificado: la firma la hace Windows entre una llamada y la otra. Si el archivo no se ha tocado, se firma tal cual, y así siguen valiendo las firmas que ya tuviera */
  async signPrepare({ id, de, limpio, ...o }) {
    const d = docs.get(id); let bytes = original(d, de, limpio)
    if (!bytes) { if (info(id).signed) throw new UserError('signed', 'Este PDF ya lleva una firma y lo has cambiado, o ha cambiado en el disco. Al firmarlo así, la otra firma dejaría de valer. Ciérralo sin guardar, ábrelo de nuevo y firma sin tocar nada.'); bytes = finalBytes(d.pdf) }
    porFirmar = (await import('./firma.mjs')).prepara({ bytes, ...o }); return porFirmar.firmar
  },
  async signFinish({ path: file, firma, cadena }) { const p = porFirmar; porFirmar = null; return writeSafe(file, (await import('./firma.mjs')).termina(p, firma, cadena)) },
  undo({ id }) { const d = docs.get(id); if (d.undo.length) { d.redo.push(snapshot(d.pdf)); restore(d, d.undo.pop()) } return info(id) },
  redo({ id }) { const d = docs.get(id); if (d.redo.length) { d.undo.push(snapshot(d.pdf)); restore(d, d.redo.pop()) } return info(id) },

  /* edición */
  editText({ id, page, remove, frags, cover }) {
    op(id, 'Editar texto', (pdf, d) => {
      if (remove?.length) redactText(pdf, page, remove)
      if (frags?.length || cover) addContent(d, page, res => ({
        after: (cover ? `${cover.color.map(n).join(' ')} rg ${cover.rects.map(r => `${n(r[0])} ${n(r[1])} ${n(r[2] - r[0])} ${n(r[3] - r[1])} re`).join(' ')} f\n` : '') + fragOps(d, res, frags || [])
      }))
    })
  },
  addImage({ id, page, bytes, rect }) {
    op(id, 'Insertar imagen', (pdf, d) => addContent(d, page, res => {
      const ref = pdf.addImage(new mu.Image(bytes)), nm = 'FoI' + ref.asIndirect()
      res.get('XObject').put(nm, ref)
      return { after: `${n(rect[2] - rect[0])} 0 0 ${n(rect[1] - rect[3])} ${n(rect[0])} ${n(rect[3])} cm /${nm} Do` }
    }))
  },
  /** mueve, cambia de tamaño (rect) o borra (rect null) una imagen existente */
  editImage({ id, page, k, rect }) {
    op(id, rect ? 'Mover imagen' : 'Borrar imagen', (pdf, d) => {
      const p = pdf.loadPage(page), im = readLines(p).images[k]
      const b = im.bbox, keep = im.image
      const a = p.createAnnotation('Redact'); a.setRect([b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1]); a.update()
      p.applyRedactions(false, 1, 0, 1)
      p.destroy()
      if (rect) addContent(d, page, res => {
        const ref = pdf.addImage(keep), nm = 'FoI' + ref.asIndirect()
        res.get('XObject').put(nm, ref)
        const sx = (rect[2] - rect[0]) / (b[2] - b[0]), sy = (rect[3] - rect[1]) / (b[3] - b[1]), t = im.transform
        const q = [t[0] * sx, t[1] * sy, t[2] * sx, t[3] * sy, (t[4] - b[0]) * sx + rect[0], (t[5] - b[1]) * sy + rect[1]]
        // la transformación de fitz tiene el origen arriba; el operador Do lo tiene abajo
        return { after: `${[q[0], q[1], -q[2], -q[3], q[4] + q[2], q[5] + q[3]].map(n).join(' ')} cm /${nm} Do` }
      })
    })
  },
  redact({ id, page, rects }) {
    op(id, 'Censurar', pdf => {
      const p = pdf.loadPage(page)
      for (const r of rects) { const a = p.createAnnotation('Redact'); a.setRect(r); a.update() }
      p.applyRedactions(true, 2, 2, 0); p.destroy()
    })
  },
  annotate({ id, page, type, quads, points, rect, color, width, text }) {
    op(id, 'Comentar', pdf => {
      const p = pdf.loadPage(page), a = p.createAnnotation(type === 'Arrow' ? 'Line' : type)
      if (quads) a.setQuadPoints(quads)
      if (type === 'Ink') a.setInkList(points)
      if (type === 'Line' || type === 'Arrow') { a.setLine(points[0], points[1]); if (type === 'Arrow') a.setLineEndingStyles('None', 'ClosedArrow') }
      if (rect) a.setRect(type === 'Text' ? [rect[0], rect[1], rect[0] + 20, rect[1] + 20] : rect)
      a.setColor(color)
      if (type === 'Arrow') a.setInteriorColor(color)
      if (width && a.hasBorder()) a.setBorderWidth(width)
      if (text) a.setContents(text)
      a.update(); p.destroy()
    })
  },
  editAnnot({ id, page, k, contents, remove }) {
    op(id, 'Comentario', pdf => {
      const p = pdf.loadPage(page), a = p.getAnnotations()[k]
      if (remove) p.deleteAnnotation(a); else { a.setContents(contents); a.update() }
      p.destroy()
    })
  },
  setField({ id, page, k, value }) {
    op(id, 'Rellenar campo', pdf => {
      const p = pdf.loadPage(page), w = p.getWidgets()[k]
      if (w.isCheckbox() || w.isRadioButton()) w.toggle()
      else if (w.isChoice()) w.setChoiceValue(value)
      else w.setTextValue(value)
      w.update(); p.update(); p.destroy()
    })
  },

  /* páginas */
  arrange({ id, order }) { op(id, 'Ordenar páginas', pdf => pdf.rearrangePages(order)); return info(id) },
  rotate({ id, pages, by }) {
    op(id, 'Girar páginas', pdf => pages.forEach(i => {
      const o = pdf.findPage(i), r = o.getInheritable('Rotate')
      o.put('Rotate', (((r.isNull() ? 0 : r.asNumber()) + by) % 360 + 360) % 360)
    })); return info(id)
  },
  insertBlank({ id, at }) {
    op(id, 'Página en blanco', pdf => {
      const p = pdf.loadPage(Math.max(0, at - 1)), b = p.getBounds(); p.destroy()
      pdf.insertPage(at, pdf.addPage([0, 0, b[2] - b[0], b[3] - b[1]], 0, {}, ''))
    }); return info(id)
  },
  duplicate({ id, pages }) {
    const src = source({ id })
    op(id, 'Duplicar páginas', pdf => [...pages].sort((a, b) => b - a).forEach(p => appendAll(pdf, src, [p], p + 1))); return info(id)
  },
  insertFiles({ id, at, files }) {
    const srcs = files.map(source)
    op(id, 'Insertar archivo', pdf => { for (const s of srcs) { const c = s.countPages(); appendAll(pdf, s, Array.from({ length: c }, (_, i) => i), at); at += c } })
    return info(id)
  },
  extract({ id, pages }) { const s = source({ id }); s.rearrangePages(pages); return register(new mu.PDFDocument(s.saveToBuffer('garbage=3').asUint8Array().slice())) },
  crop({ id, pages, margins }) {
    op(id, 'Recortar', pdf => pagesOf(pages, pdf.countPages()).forEach(i => {
      const p = pdf.loadPage(i), b = p.getBounds(), inv = M.invert(p.getTransform())
      const r = [b[0] + margins.l, b[1] + margins.t, b[2] - margins.r, b[3] - margins.b]
      if (r[2] - r[0] < 20 || r[3] - r[1] < 20) throw new UserError('crop', 'Los márgenes son mayores que la página. Usa valores más pequeños.')
      const c = mu.Rect.transform(r, inv)
      p.getObject().put('CropBox', c); p.destroy()
    })); return info(id)
  },
  meta({ id, meta }) {
    op(id, 'Propiedades', pdf => { for (const [k, v] of Object.entries(meta)) pdf.setMetaData('info:' + k[0].toUpperCase() + k.slice(1), v) }); return info(id)
  },
  watermark({ id, text, size, color, opacity, angle, pages, bytes, scale, font }) {
    op(id, 'Marca de agua', (pdf, d) => {
      const img = bytes ? new mu.Image(bytes) : null, ref = img && pdf.addImage(img)
      for (const i of pagesOf(pages, pdf.countPages())) addContent(d, i, (res, page) => {
        const b = page.getBounds(), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2
        const gs = pdf.addObject({ Type: pdf.newName('ExtGState'), ca: opacity, CA: opacity })
        res.get('ExtGState').put('FoG' + gs.asIndirect(), gs)
        const a = -angle * Math.PI / 180, rot = `${n(Math.cos(a))} ${n(Math.sin(a))} ${n(-Math.sin(a))} ${n(Math.cos(a))} ${n(cx)} ${n(cy)} cm\n`
        let s = `/FoG${gs.asIndirect()} gs ${rot}`
        if (img) {
          const w = (b[2] - b[0]) * scale, h = w * img.getHeight() / img.getWidth()
          res.get('XObject').put('FoI' + ref.asIndirect(), ref)
          s += `${n(w)} 0 0 ${n(-h)} ${n(-w / 2)} ${n(h / 2)} cm /FoI${ref.asIndirect()} Do`
        } else s += fragOps(d, res, [{ t: text, font, size, color, x: -textWidth(font, text, size) / 2, y: size * 0.35 }])
        return { after: s }
      })
    }); return info(id)
  },
  numbers({ id, format, pos, size, from, pages, font, color }) {
    op(id, 'Numerar páginas', (pdf, d) => {
      const list = pagesOf(pages, pdf.countPages())
      list.forEach((i, k) => addContent(d, i, (res, page) => {
        const b = page.getBounds(), t = format.replace('{n}', from + k).replace('{t}', from + list.length - 1)
        const [x, y] = POS(b[2] - b[0], b[3] - b[1], textWidth(font, t, size), size, pos)
        return { after: fragOps(d, res, [{ t, font, size, color, x: x + b[0], y: y + b[1] }]) }
      }))
    }); return info(id)
  },
  flatten({ id }) { op(id, 'Aplanar', pdf => pdf.bake(true, true)); return info(id) },
  /** texto invisible reconocido encima del escaneo */
  ocrPage({ id, page, words, scale }) {
    op(id, 'Reconocer texto', (pdf, d) => addContent(d, page, (res, p) => {
      const b = p.getBounds(), font = path.join(FONTS, 'Carlito-Regular.ttf')
      return { after: fragOps(d, res, words.map(w => {
        const size = Math.max(3, w.size / scale), natural = textWidth(font, w.t, size)
        return { t: w.t + ' ', font, size, x: b[0] + w.x0 / scale, y: b[1] + w.base / scale, hidden: true, tz: natural ? 100 * ((w.x1 - w.x0) / scale) / natural : 100 }
      })) }
    }))
  },
  png({ id, page, scale }) { const p = render(docs.get(id).pdf, page, scale, false); const b = p.asPNG().slice(); p.destroy(); return b },
  hasText({ id }) {
    const { pdf } = docs.get(id), out = []
    for (let i = 0; i < pdf.countPages(); i++) { const p = pdf.loadPage(i), s = p.toStructuredText(''); out.push(s.asText().trim().length > 12); s.destroy(); p.destroy() }
    return out
  },

  /* herramientas con varios archivos o resultado nuevo */
  peek({ path: file, password }) { const d = rawOpen(fs.readFileSync(file), file, password), c = d.countPages(); d.destroy(); return { pages: c, size: fs.statSync(file).size } },
  merge({ files }) {
    const out = new mu.PDFDocument(), marks = []
    for (const f of files) {
      const s = source(f), c = s.countPages()
      marks.push([f.name, out.countPages()])
      appendAll(out, s, f.ranges?.trim() ? parseRanges(f.ranges, c).flat() : Array.from({ length: c }, (_, i) => i)); s.destroy()
    }
    try { const it = out.outlineIterator(); for (const [title, p] of marks) it.insert({ title, open: false, uri: `#page=${p + 1}` }) } catch {}
    return register(out)
  },
  split({ src, mode, ranges, every, dir, base }) {
    const one = source(src), c = one.countPages()
    let parts
    if (mode === 'ranges') { parts = parseRanges(ranges, c); if (!parts.length) throw new UserError('range', 'Escribe qué páginas quieres separar, por ejemplo 1-3, 5, 8-10.') }
    else { const k = mode === 'each' ? 1 : Math.max(1, every | 0); parts = []; for (let i = 0; i < c; i += k) parts.push(Array.from({ length: Math.min(k, c - i) }, (_, j) => i + j)) }
    const bytes = one.saveToBuffer('encrypt=none').asUint8Array().slice()
    return parts.map(p => {
      const d = new mu.PDFDocument(bytes); d.rearrangePages(p)
      const nm = p.length === 1 ? `página ${p[0] + 1}` : `páginas ${p[0] + 1}-${p.at(-1) + 1}`
      const r = writeSafe(freeName(dir, `${base} - ${nm}`, '.pdf'), finalBytes(d)); d.destroy(); return r
    })
  },
  compress({ src, level }) {
    const s = source(src), before = src.path ? fs.statSync(src.path).size : finalBytes(s).length
    const [dpi, q] = { low: [220, 85], mid: [150, 72], high: [96, 50] }[level]
    shrinkImages(s, dpi, q)
    try { s.subsetFonts() } catch {}
    const bytes = s.saveToBuffer('garbage=4,compress=yes,compress-images,compress-fonts,objstms,encrypt=none').asUint8Array().slice()
    if (bytes.length >= before) return { before, after: before, same: true }
    return { before, after: bytes.length, ...register(new mu.PDFDocument(bytes)) }
  },
  protect({ src, password, canPrint, canCopy, canEdit, path: file }) {
    if (/[,=]/.test(password)) throw new UserError('pw', 'La contraseña no puede llevar comas ni el signo igual.')
    let perm = -4 >>> 0 // bits de permiso del estándar PDF
    if (!canPrint) perm &= ~(4 | 2048); if (!canCopy) perm &= ~16; if (!canEdit) perm &= ~(8 | 32 | 256 | 1024)
    const owner = canPrint && canCopy && canEdit ? password : password + Math.random().toString(36).slice(2, 12)
    return writeSafe(file, finalBytes(source(src), `garbage=3,compress,encrypt=aes-256,user-password=${password},owner-password=${owner},permissions=${perm | 0}`))
  },
  unlock({ src }) { return register(source(src)) },
  imagesToPdf({ files, size, margin }) { return register(imagesToPdf(files.map(f => f.bytes || fs.readFileSync(f.path)), { size, margin })) },
  toImages({ src, dpi, format, pages, dir, base }) {
    const s = source(src)
    return pagesOf(pages, s.countPages()).map(i => {
      const rgb = render(s, i, dpi / 72, false)
      const b = format === 'png' ? rgb.asPNG() : rgb.asJPEG(90, false)
      const r = writeSafe(freeName(dir, `${base} - página ${i + 1}`, format === 'png' ? '.png' : '.jpg'), Buffer.from(b)); rgb.destroy(); return r
    })
  },
  extractImages({ src, dir, base }) {
    const s = source(src), out = [], c = s.countObjects()
    for (let k = 1; k < c; k++) {
      const o = s.newIndirect(k)
      try {
        if (!o.isStream() || o.get('Subtype').isNull() || o.get('Subtype').asName() !== 'Image') continue
        if (o.get('Width').asNumber() < 24 || o.get('Height').asNumber() < 24 || !o.get('ImageMask').isNull()) continue
        const f = o.get('Filter'), jpg = f.isName() && f.asName() === 'DCTDecode' && o.get('SMask').isNull()
        const data = jpg ? o.readRawStream().asUint8Array().slice() : s.loadImage(o).toPixmap().convertToColorSpace(RGB, false).asPNG()
        out.push(writeSafe(freeName(dir, `${base} - imagen ${out.length + 1}`, jpg ? '.jpg' : '.png'), Buffer.from(data)))
      } catch {}
    }
    if (!out.length) throw new UserError('none', 'Este PDF no contiene imágenes que se puedan extraer.')
    return out
  },
  toText({ src, path: file }) {
    const s = source(src), out = []
    for (let i = 0; i < s.countPages(); i++) { const p = s.loadPage(i); out.push(p.toStructuredText('').asText()); p.destroy() }
    return writeSafe(file, Buffer.from('\ufeff' + out.join('\n\n'), 'utf8'))
  },
  async toDocx({ src, path: file }) { return writeSafe(file, await toDocx(source(src), { readLines, groupLines, findTables })) },
  async toXlsx({ src, path: file }) { return writeSafe(file, await toXlsx(source(src), { readLines, groupLines, findTables })) }
}

parentPort?.on('message', async ({ rid, method, args }) => {
  try {
    if (!Object.hasOwn(api, method)) throw new Error('Método desconocido: ' + method)
    const result = await api[method](args || {})
    parentPort.postMessage({ rid, result }, result?.data?.buffer ? [result.data.buffer] : [])
  } catch (e) { parentPort.postMessage({ rid, error: { message: e.message || String(e), code: e.code, user: e instanceof UserError || !!e.user, stack: e.stack } }) }
})
