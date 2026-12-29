/* Los datos escondidos de una foto (JPG, o PNG como llegan las HEIC): fecha, cámara y ubicación. Al conservarlos se escriben de nuevo solo los conocidos */
const TIPO = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }
const BUENOS = { ifd0: [0x010f, 0x0110, 0x0132, 0x013b, 0x8298], exif: [0x829a, 0x829d, 0x8827, 0x9003, 0x9004, 0x9010, 0x9011, 0x9204, 0x920a, 0xa405, 0xa433, 0xa434] }
/** Trozos de cabecera de un JPG: [marca, inicio, fin] */
function trozos(b) { const r = []; if (b[0] !== 0xff || b[1] !== 0xd8) return r; let p = 2; while (p + 4 < b.length && b[p] === 0xff) { const m = b[p + 1]; if (m === 0xda || m === 0xd9) break; const l = b[p + 2] << 8 | b[p + 3]; r.push([m, p, p + 2 + l]); p += 2 + l } return r }
/** En un PNG van en su propio trozo, antes de la imagen */
function dePng(b) { if (b[0] !== 0x89 || b[1] !== 0x50) return null; const v = new DataView(b.buffer, b.byteOffset, b.length); for (let p = 8; p + 12 < b.length;) { const n = v.getUint32(p), t = String.fromCharCode(...b.subarray(p + 4, p + 8)); if (t === 'eXIf' && n > 8) return b.slice(p + 8, p + 8 + n); if (t === 'IDAT') break; p += 12 + n } return null }
export function leerExif(b) {
  let s = dePng(b); if (!s) { const t = trozos(b).find(([m, i]) => m === 0xe1 && String.fromCharCode(...b.subarray(i + 4, i + 8)) === 'Exif'); if (!t) return null; s = b.slice(t[1] + 10, t[2]) }
  const v = new DataView(s.buffer), le = s[0] === 0x49; try { if (v.getUint16(2, le) !== 42) return null } catch { return null }
  const ifd = p => { const r = new Map(); try { const n = v.getUint16(p, le); for (let i = 0; i < Math.min(n, 200); i++) { const e = p + 2 + i * 12, id = v.getUint16(e, le), tipo = v.getUint16(e + 2, le), num = v.getUint32(e + 4, le), l = (TIPO[tipo] || 0) * num; if (!l || l > 60000) continue; const o = l > 4 ? v.getUint32(e + 8, le) : e + 8; if (o + l > s.length) continue; r.set(id, { tipo, num, dato: s.slice(o, o + l) }) } } catch {} return r }
  const nu = (x, i = 0) => { if (!x) return; const d = new DataView(x.dato.buffer), k = TIPO[x.tipo]; if (k === 8) return d.getUint32(i * 8, le) / (d.getUint32(i * 8 + 4, le) || 1); return k === 2 ? d.getUint16(i * 2, le) : k === 4 ? d.getUint32(i * 4, le) : x.dato[i] }, tx = x => x ? new TextDecoder().decode(x.dato).replace(/\0[\s\S]*$/, '').trim() : ''
  let p0; try { p0 = v.getUint32(4, le) } catch { return null }
  const ifd0 = ifd(p0), exif = ifd0.has(0x8769) ? ifd(nu(ifd0.get(0x8769))) : new Map(), gps = ifd0.has(0x8825) ? ifd(nu(ifd0.get(0x8825))) : new Map()
  const grados = (a, b) => { const x = gps.get(a); if (!x || x.num < 3) return null; const g = nu(x) + nu(x, 1) / 60 + nu(x, 2) / 3600; return Number.isFinite(g) ? (/[SW]/.test(tx(gps.get(b))) ? -g : g) : null }, la = grados(2, 1), lo = grados(4, 3)
  const f = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(tx(exif.get(0x9003)) || tx(ifd0.get(0x0132)))
  return { le, ifd0, exif, gps, orientacion: nu(ifd0.get(0x0112)) || 1, fecha: f && +f[1] > 1900 ? `${f[1]}-${f[2]}-${f[3]}` : null, hora: f ? `${f[4]}.${f[5]}` : null, camara: [tx(ifd0.get(0x010f)), tx(ifd0.get(0x0110))].filter((x, i, l) => x && !(i === 0 && l[1].startsWith(x))).join(' '), ubicacion: la !== null && lo !== null ? [la, lo] : null }
}
/** Crea la cabecera nueva. Nunca copia la miniatura vieja, que enseñaría la foto sin recortar */
function escribir(x, conGps) {
  const { le } = x, sacar = (m, l) => [...m].filter(([id]) => !l || l.includes(id)).sort((a, b) => a[0] - b[0]), a = sacar(x.ifd0, BUENOS.ifd0), e = sacar(x.exif, BUENOS.exif), g = conGps && x.ubicacion ? sacar(x.gps) : []
  const dato = n => { const u = new Uint8Array(4); new DataView(u.buffer).setUint32(0, n, le); return { tipo: 4, num: 1, dato: u } }, mide = l => 6 + l.length * 12 + l.reduce((s, [, y]) => s + (y.dato.length > 4 ? y.dato.length + (y.dato.length & 1) : 0), 0)
  if (e.length) a.push([0x8769, dato(0)]); if (g.length) a.push([0x8825, dato(0)]); if (!a.length) return null
  const p1 = 8 + mide(a), p2 = p1 + (e.length ? mide(e) : 0), s = new Uint8Array(p2 + (g.length ? mide(g) : 0)), v = new DataView(s.buffer); for (const y of a) if (y[0] === 0x8769) y[1] = dato(p1); else if (y[0] === 0x8825) y[1] = dato(p2)
  s[0] = s[1] = le ? 0x49 : 0x4d; v.setUint16(2, 42, le); v.setUint32(4, 8, le)
  const pon = (l, p) => { if (!l.length) return; v.setUint16(p, l.length, le); let z = p + 6 + l.length * 12; l.forEach(([id, y], i) => { const q = p + 2 + i * 12; v.setUint16(q, id, le); v.setUint16(q + 2, y.tipo, le); v.setUint32(q + 4, y.num, le); if (y.dato.length > 4) { v.setUint32(q + 8, z, le); s.set(y.dato, z); z += y.dato.length + (y.dato.length & 1) } else s.set(y.dato, q + 8) }) }
  pon(a, 8); pon(e, p1); pon(g, p2); return s
}
/** Pone en un JPG recién hecho la fecha y la cámara del original. La ubicación, solo si se pide */
export function ponerExif(jpg, x, conGps = false) {
  const s = x && escribir(x, conGps); if (!s || s.length > 65000 || jpg[0] !== 0xff) return jpg
  const l = s.length + 8, c = [0xff, 0xe1, l >> 8, l & 255, 0x45, 0x78, 0x69, 0x66, 0, 0], r = new Uint8Array(jpg.length + c.length + s.length); r.set(jpg.subarray(0, 2)); r.set(c, 2); r.set(s, 12); r.set(jpg.subarray(2), 12 + s.length); return r
}
