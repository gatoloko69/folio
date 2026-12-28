const fs = require('node:fs'), path = require('node:path')
/* Lee nombre de familia y estilo de cada .ttf/.otf sin cargar el archivo entero */
function readName(file) {
  const fd = fs.openSync(file, 'r')
  try {
    const rd = (o, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, o); return b }
    const h = rd(0, 12), sig = h.readUInt32BE(0)
    if (![0x00010000, 0x4f54544f, 0x74727565].includes(sig)) return null
    const nt = h.readUInt16BE(4), dir = rd(12, nt * 16), t = {}
    for (let i = 0; i < nt; i++) t[dir.toString('latin1', i * 16, i * 16 + 4)] = [dir.readUInt32BE(i * 16 + 8), dir.readUInt32BE(i * 16 + 12)]
    if (!t.name || t.fvar) return null
    const b = rd(...t.name), c = b.readUInt16BE(2), so = b.readUInt16BE(4); let fam = null, sty = null, symbol = false
    for (let i = 0; i < c; i++) {
      const p = 6 + i * 12, pid = b.readUInt16BE(p), lang = b.readUInt16BE(p + 4), nid = b.readUInt16BE(p + 6)
      if (pid !== 3 || (nid !== 1 && nid !== 2)) continue
      const s = Buffer.from(b.subarray(so + b.readUInt16BE(p + 10), so + b.readUInt16BE(p + 10) + b.readUInt16BE(p + 8))).swap16().toString('utf16le')
      if (nid === 1 && (!fam || lang === 0x409)) fam = s
      if (nid === 2 && (!sty || lang === 0x409)) sty = s
    }
    if (t['OS/2']) { const o = rd(t['OS/2'][0], 64), fs_ = o.readUInt16BE(62), type = o.readUInt16BE(8); if (type === 2) return null; return { fam, b: !!(fs_ & 32), i: !!(fs_ & 1) } }
    return fam && { fam, b: /bold/i.test(sty || ''), i: /italic|oblique/i.test(sty || '') }
  } catch { return null } finally { fs.closeSync(fd) }
}
const SKIP = /symbol|wingdings|webdings|mdl2|marlett|fluent icons|emoji|holo|specialty|extra/i
exports.scanFonts = dirs => {
  const m = new Map()
  for (const d of dirs) {
    let l = []; try { l = fs.readdirSync(d) } catch {}
    for (const f of l) if (/\.(ttf|otf)$/i.test(f)) {
      const p = path.join(d, f), r = readName(p); if (!r?.fam || SKIP.test(r.fam)) continue
      if (!m.has(r.fam)) m.set(r.fam, { name: r.fam, files: {} })
      m.get(r.fam).files[(r.b ? 'b' : '') + (r.i ? 'i' : '') || 'r'] ??= p
    }
  }
  return [...m.values()].map(f => (f.files.r ??= Object.values(f.files)[0], f)).sort((a, b) => a.name.localeCompare(b.name, 'es'))
}
