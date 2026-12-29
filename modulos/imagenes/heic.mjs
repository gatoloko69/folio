/* Fotos HEIC del iPhone. La ventana no sabe leerlas, así que se pasan a PNG sin comprimir, con sus colores y su fecha dentro */
import fs from 'node:fs'
import zlib from 'node:zlib'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const PIX_MAX = 120e6
/** Se mira por dentro: muchas fotos de iPhone llegan con el nombre cambiado a .jpg */
export const esHeic = b => b.length > 16 && b.toString('latin1', 4, 8) === 'ftyp' && (m => /hei[cxms]|hev[cxms]|mif1|msf1/.test(m) && !/avi[fs]/.test(m))(b.toString('latin1', 8, Math.min(b.readUInt32BE(0), 80)))

/** Del archivo saca lo que el lector no da: el perfil de color de la foto principal y sus datos escondidos */
export function extras(b) {
  const r = { icc: null, exif: null }
  try {
    const v = new DataView(b.buffer, b.byteOffset, b.length), u = (p, n) => n === 8 ? Number(v.getBigUint64(p)) : n === 4 ? v.getUint32(p) : n === 2 ? v.getUint16(p) : n === 1 ? v.getUint8(p) : 0, tipo = p => String.fromCharCode(...b.subarray(p, p + 4))
    const cajas = (a, z) => { const l = []; while (a + 8 <= z) { let n = u(a, 4), c = 8; if (n === 1) { n = u(a + 8, 8); c = 16 } else if (!n) n = z - a; if (n < c || a + n > z) break; l.push({ t: tipo(a + 4), a: a + c, z: a + n }); a += n } return l }
    const meta = cajas(0, b.length).find(c => c.t === 'meta'); if (!meta) return r
    const m = cajas(meta.a + 4, meta.z), de = t => m.find(c => c.t === t), pitm = de('pitm'), primera = pitm && u(pitm.a + 4, b[pitm.a] ? 4 : 2)
    const iprp = de('iprp'), pr = iprp ? cajas(iprp.a, iprp.z) : [], ipco = pr.find(c => c.t === 'ipco'), props = ipco ? cajas(ipco.a, ipco.z) : [], suyas = []
    for (const c of pr.filter(c => c.t === 'ipma')) { const ver = b[c.a], ancho = b[c.a + 3] & 1; let p = c.a + 8; for (let n = u(c.a + 4, 4); n-- > 0 && p < c.z;) { const id = u(p, ver ? 4 : 2); p += ver ? 4 : 2; for (let k = b[p++]; k-- > 0;) { const i = ancho ? u(p, 2) & 0x7fff : b[p] & 0x7f; p += ancho ? 2 : 1; if (id === primera) suyas.push(props[i - 1]) } } }
    const perfil = c => c?.t === 'colr' && /prof|rICC/.test(tipo(c.a)), col = suyas.find(perfil) || props.find(perfil); if (col) r.icc = b.slice(col.a + 4, col.z)
    const iinf = de('iinf'), iloc = de('iloc'); if (!iinf || !iloc) return r
    const inf = cajas(iinf.a + (b[iinf.a] ? 8 : 6), iinf.z).find(c => c.t === 'infe' && b[c.a] >= 2 && tipo(c.a + (b[c.a] === 3 ? 10 : 8)) === 'Exif'); if (!inf) return r
    const busca = u(inf.a + 4, b[inf.a] === 3 ? 4 : 2), ver = b[iloc.a], tO = b[iloc.a + 4] >> 4, tL = b[iloc.a + 4] & 15, tB = b[iloc.a + 5] >> 4, tI = ver ? b[iloc.a + 5] & 15 : 0, tN = ver === 2 ? 4 : 2; let p = iloc.a + 6, n = u(p, tN); p += tN
    while (n-- > 0 && p < iloc.z) {
      const id = u(p, tN); p += tN; let modo = 0; if (ver) { modo = u(p, 2) & 15; p += 2 } p += 2; const bas = u(p, tB); p += tB; const tr = []
      for (let k = u(p, 2), _ = p += 2; k-- > 0;) { p += tI; const o = u(p, tO); p += tO; const l = u(p, tL); p += tL; tr.push([o, l]) }
      if (id !== busca) continue; const idat = de('idat'), cero = modo === 1 ? idat?.a : modo ? null : 0; if (cero == null) return r
      const x = Buffer.concat(tr.map(([o, l]) => b.subarray(cero + bas + o, cero + bas + o + l))), t = x.subarray(4 + x.readUInt32BE(0)); if (/^(II|MM)$/.test(t.toString('latin1', 0, 2))) r.exif = derecha(Buffer.from(t)); return r
    }
  } catch {} return r
}
/** El lector ya entrega la foto girada: si se dejara el giro apuntado, se giraría dos veces */
function derecha(t) { const le = t[0] === 0x49, u2 = p => le ? t.readUInt16LE(p) : t.readUInt16BE(p), p = le ? t.readUInt32LE(4) : t.readUInt32BE(4); for (let i = 0, n = u2(p); i < n; i++) { const e = p + 2 + i * 12; if (u2(e) === 0x0112) { if (le) t.writeUInt16LE(1, e + 8); else t.writeUInt16BE(1, e + 8) } } return t }

const trozo = (t, d) => { const c = Buffer.alloc(12 + d.length); c.writeUInt32BE(d.length); c.write(t, 4, 'latin1'); c.set(d, 8); c.writeUInt32BE(zlib.crc32(c.subarray(4, 8 + d.length)), 8 + d.length); return c }
/** PNG sin comprimir: solo viaja de un lado a otro del programa y así no se espera */
export function png(px, w, h, { icc, exif } = {}) {
  let claro = false; for (let i = 3; i < px.length; i += 4) if (px[i] !== 255) { claro = true; break }
  const n = claro ? 4 : 3, f = Buffer.allocUnsafe((w * n + 1) * h); let o = 0, i = 0
  for (let y = 0; y < h; y++) { f[o++] = 0; if (claro) { f.set(px.subarray(i, i + w * 4), o); o += w * 4; i += w * 4 } else for (let x = 0; x < w; x++, i += 4) { f[o++] = px[i]; f[o++] = px[i + 1]; f[o++] = px[i + 2] } }
  const cab = Buffer.alloc(13); cab.writeUInt32BE(w); cab.writeUInt32BE(h, 4); cab[8] = 8; cab[9] = claro ? 6 : 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), ...(icc ? [trozo('iCCP', Buffer.concat([Buffer.from('icc\0\0', 'latin1'), zlib.deflateSync(icc)]))] : []), ...(exif ? [trozo('eXIf', exif)] : []), trozo('IDAT', zlib.deflateSync(f, { level: 0 })), trozo('IEND', Buffer.alloc(0))])
}

let lib
export async function pasar(b) {
  lib ||= await createRequire(import.meta.url)('./heif/libheif.cjs')({ wasmBinary: fs.readFileSync(new URL('./heif/libheif.wasm', import.meta.url)) })
  const l = new lib.HeifDecoder().decode(b); if (!l?.length) throw new Error('dañada')
  try {
    const f = l.find(x => x.is_primary?.()) || l[0], w = f.get_width(), h = f.get_height(); if (!(w > 0 && h > 0) || w * h > PIX_MAX) throw new Error('grande')
    const d = await new Promise((ok, no) => f.display({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }, r => r ? ok(r) : no(new Error('dañada'))))
    return png(d.data, w, h, extras(b))
  } finally { for (const x of l) x.free?.() }
}

/* Se lee aparte, para no congelar Folio, y de una en una, para no llenar la memoria. A los 20 segundos sin fotos se cierra solo */
let w = null, cola = Promise.resolve(), reloj, turno = null
const cierra = () => { const t = w; w = null; t?.terminate() }, acaba = (e, r) => { const q = turno; if (!q) return; turno = null; clearTimeout(q.tope); reloj = setTimeout(cierra, 20000); reloj.unref?.(); e ? q.no(e) : q.ok(r) }
function ayudante() { const t = new Worker(fileURLToPath(import.meta.url)), cae = e => { if (w !== t) return; w = null; acaba(e) }; t.on('message', m => w === t && acaba(m.error && new Error(m.error), m.png)); t.on('error', cae); t.on('exit', () => cae(new Error('memoria'))); return t }
export const leerHeic = b => { const r = cola.then(() => new Promise((ok, no) => { clearTimeout(reloj); w ||= ayudante(); turno = { ok, no, tope: setTimeout(() => { cierra(); acaba(new Error('tarda')) }, 60000) }; w.postMessage(b) })); cola = r.catch(() => {}); return r }
if (!isMainThread && parentPort) console.log = () => {} // el lector escribe ahí sus quejas
if (!isMainThread && parentPort) parentPort.on('message', async b => { try { const p = await pasar(Buffer.from(b.buffer, b.byteOffset, b.length)), u = new Uint8Array(p.buffer, p.byteOffset, p.length); parentPort.postMessage({ png: u }, u.buffer.byteLength === u.length ? [u.buffer] : []) } catch (e) { parentPort.postMessage({ error: e.message }) } })
