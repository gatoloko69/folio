/* Plantillas: documentos de Word con huecos escritos entre llaves, por ejemplo {cliente} */
import JSZip from 'jszip'
const PART = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/
const TOKEN = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<\/?w:p(?=[\s>])[^>]*>|<w:(?:tab|br|cr)(?:\s[^>]*)?\/>/g
const HOLE = /\{([^{}]{1,300})\}/g
const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&amp;/g, '&')
const enc = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** «forma de pago: Bizum / Transferencia» → nombre y opciones */
export function parse(raw) {
  const s = raw.replace(/\s+/g, ' ').trim(), k = s.indexOf(':'), name = (k > 0 ? s.slice(0, k) : s).trim(), opts = k > 0 ? s.slice(k + 1).split('/').map(x => x.trim()).filter(Boolean) : []
  return { key: name.toLowerCase(), name, options: opts.length > 1 ? opts : null }
}
const valid = f => /\p{L}/u.test(f.name) && f.name.length <= 80
/** Trozos de texto seguidos de cada párrafo: Word reparte una misma palabra en varios */
function runs(xml) {
  const all = []; let now = []
  for (const m of xml.matchAll(TOKEN)) if (m[1] !== undefined) now.push({ at: m.index, len: m[0].length, t: dec(m[1]) }); else if (now.length) { all.push(now); now = [] }
  if (now.length) all.push(now); return all
}
async function open(bytes) { try { const z = await JSZip.loadAsync(bytes); if (!z.file('word/document.xml')) throw 0; return z } catch { throw Object.assign(new Error('Ese archivo no es un documento de Word válido.'), { user: true }) } }
const parts = z => Object.keys(z.files).filter(f => PART.test(f)).sort((a, b) => (b === 'word/document.xml') - (a === 'word/document.xml'))
export async function fields(bytes) {
  const z = await open(bytes), out = new Map()
  for (const p of parts(z)) for (const g of runs(await z.file(p).async('string'))) for (const m of g.map(x => x.t).join('').matchAll(HOLE)) { const f = parse(m[1]); if (!valid(f)) continue; const had = out.get(f.key); had ? had.options ||= f.options : out.set(f.key, f) }
  return [...out.values()]
}
export async function fill(bytes, values) {
  const z = await open(bytes)
  for (const p of parts(z)) {
    let xml = await z.file(p).async('string'); const cuts = []
    for (const g of runs(xml)) {
      const all = g.map(x => x.t).join(''), holes = [...all.matchAll(HOLE)].filter(m => { const f = parse(m[1]); return valid(f) && Object.hasOwn(values, f.key) }); if (!holes.length) continue
      let pos = 0
      for (const x of g) { // el valor entero va donde empieza el hueco y conserva su formato
        const s = pos, e = pos += x.t.length; let t = '', at = s
        for (const h of holes) { const a = h.index, b = a + h[0].length; if (b <= s || a >= e) continue; t += all.slice(at, Math.max(at, a)); if (a >= s) t += String(values[parse(h[1]).key]); at = Math.min(e, b) }
        t += all.slice(at, e); if (t !== x.t) cuts.push([x.at, x.len, t.split(/\r?\n/).map(l => `<w:t xml:space="preserve">${enc(l)}</w:t>`).join('<w:br/>')])
      }
    }
    for (const [at, len, s] of cuts.sort((a, b) => b[0] - a[0])) xml = xml.slice(0, at) + s + xml.slice(at + len)
    if (cuts.length) z.file(p, xml)
  }
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
