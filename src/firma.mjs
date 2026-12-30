/* Firma digital de un PDF (PAdES-B). Se añade al final del archivo, sin tocar lo que ya había: así siguen valiendo las firmas anteriores.
   La clave privada nunca pasa por aquí: prepara() da los datos que hay que firmar, Windows los firma y termina() lo mete todo en el PDF */
import { createHash, verify, X509Certificate } from 'node:crypto'
import * as mu from 'mupdf'
const M = mu.Matrix ?? mu.default.Matrix, sha = b => createHash('sha256').update(b).digest(), SITIO = 16384 // bytes reservados para la firma y los certificados
const mal = m => Object.assign(new Error(m), { user: true })

/* ---------- DER, lo justo ---------- */
const largo = n => n < 128 ? Buffer.from([n]) : (h => Buffer.concat([Buffer.from([128 + h.length]), h]))(Buffer.from(n.toString(16).padStart(n.toString(16).length + 1 & ~1, '0'), 'hex'))
const der = (t, ...p) => { const b = Buffer.concat(p); return Buffer.concat([Buffer.from([t]), largo(b.length), b]) }
const SEQ = (...p) => der(0x30, ...p), SET = (...p) => der(0x31, ...p.sort(Buffer.compare)), OCT = b => der(4, b), NULL = Buffer.from([5, 0]), INT = n => der(2, Buffer.from([n]))
const OID = s => { const [a, b, ...r] = s.split('.').map(Number), o = [a * 40 + b]; for (let v of r) { const l = [v & 127]; while (v >>= 7) l.unshift(v & 127 | 128); o.push(...l) } return der(6, Buffer.from(o)) }
/** Trozos que hay dentro de b: [{ t, todo, dentro }] */
export function trozos(b) {
  const l = []; let p = 0
  while (p < b.length) { const t = b[p]; let n = b[p + 1], q = p + 2; if (n & 128) { const k = n & 127; n = b.readUIntBE(q, k); q += k } l.push({ t, todo: b.subarray(p, q + n), dentro: b.subarray(q, q + n) }); p = q + n }
  return l
}
const DATOS = OID('1.2.840.113549.1.7.1'), SHA256 = SEQ(OID('2.16.840.1.101.3.4.2.1'), NULL)
/** Emisor y número de serie, tal cual vienen en el certificado */
function deQuien(cert) { const t = trozos(trozos(trozos(cert)[0].dentro)[0].dentro), i = t[0].t === 0xa0 ? 1 : 0; return SEQ(t[i + 2].todo, t[i].todo) }
/** Lo que se firma: el resumen del documento y con qué certificado */
const atributos = (resumen, cert) => SET(
  SEQ(OID('1.2.840.113549.1.9.3'), SET(DATOS)), SEQ(OID('1.2.840.113549.1.9.4'), SET(OCT(resumen))),
  SEQ(OID('1.2.840.113549.1.9.16.2.47'), SET(SEQ(SEQ(SEQ(OCT(sha(cert))))))))
/** Windows da las firmas de curva elíptica como dos números pegados; aquí hacen falta sueltos */
const curva = f => SEQ(...[f.subarray(0, f.length / 2), f.subarray(f.length / 2)].map(n => { let i = 0; while (i < n.length - 1 && !n[i]) i++; n = n.subarray(i); return der(2, n[0] & 128 ? Buffer.concat([Buffer.from([0]), n]) : n) }))
function sobre(attrs, firma, cert, cadena, ec) {
  const quien = SEQ(INT(1), deQuien(cert), SHA256, Buffer.concat([Buffer.from([0xa0]), attrs.subarray(1)]), ec ? SEQ(OID('1.2.840.10045.4.3.2')) : SEQ(OID('1.2.840.113549.1.1.1'), NULL), OCT(firma))
  return SEQ(OID('1.2.840.113549.1.7.2'), der(0xa0, SEQ(INT(1), SET(SHA256), SEQ(DATOS), der(0xa0, ...[cert, ...cadena].sort(Buffer.compare)), SET(quien))))
}

/* ---------- el hueco en el PDF ---------- */
const dos = n => String(n).padStart(2, '0')
const fechaPdf = d => { const z = -d.getTimezoneOffset(), a = Math.abs(z); return `D:${d.getFullYear()}${[d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map(dos).join('')}${z < 0 ? '-' : '+'}${dos(a / 60 | 0)}'${dos(a % 60)}'` }
const cierto = o => o && !o.isNull()
/** Las firmas ya puestas. Con P = 1, quien lo firmó no deja añadir nada más */
export function cerrado(pdf) { try { return pdf.getTrailer().get('Root', 'Perms', 'DocMDP', 'Reference', 0, 'TransformParams', 'P').asNumber() === 1 } catch { return false } }
function nombreLibre(campos) { const hay = new Set(); for (let i = 0; i < campos.length; i++) try { hay.add(campos.get(i).get('T').asString()) } catch {} let n = 1; while (hay.has('Firma' + n)) n++; return 'Firma' + n }
/**
 * bytes: el PDF. cert: el certificado, en DER. rect: dónde se ve, en puntos desde arriba a la izquierda, o nada si no se ve. png: el dibujo.
 * k: si se firma en un hueco que ya trae el PDF, cuál de los de la página. Devuelve lo que hay que firmar
 */
export function prepara({ bytes, cert, nombre, page = 0, rect, png, k, fecha = new Date() }) {
  cert = Buffer.from(cert)
  const pdf = new mu.PDFDocument(bytes); if (cerrado(pdf)) throw mal('Quien firmó este PDF lo cerró: no admite más firmas.')
  if (!pdf.canBeSavedIncrementally()) throw mal('Este PDF no deja añadir una firma. Guárdalo antes con otro nombre y prueba con esa copia.')
  const hoja = pdf.loadPage(page), obj = hoja.getObject(), raiz = pdf.getTrailer().get('Root'), nuevo = o => { const d = pdf.newDictionary(); for (const [a, b] of Object.entries(o)) d.put(a, b); return d }, N = x => pdf.newName(x)
  let af = raiz.get('AcroForm'); if (!cierto(af)) { af = pdf.addObject(nuevo({ Fields: pdf.newArray() })); raiz.put('AcroForm', af) }
  if (!cierto(af.get('Fields'))) af.put('Fields', pdf.newArray())
  af.put('SigFlags', 3)
  const sig = nuevo({ Type: N('Sig'), Filter: N('Adobe.PPKLite'), SubFilter: N('ETSI.CAdES.detached'), Name: pdf.newString(nombre), M: pdf.newString(fechaPdf(fecha)) }), br = pdf.newArray()
  for (const v of [0, 1111111111, 1222222222, 1333333333]) br.push(pdf.newInteger(v))
  sig.put('ByteRange', br); sig.put('Contents', pdf.newByteString(new Uint8Array(SITIO))); const refSig = pdf.addObject(sig)
  const giro = (((cierto(obj.getInheritable('Rotate')) ? obj.getInheritable('Rotate').asNumber() : 0) % 360) + 360) % 360
  let w
  if (k !== undefined && k !== null) {
    w = hoja.getWidgets()[k]?.getObject(); if (!w || w.getInheritable('FT').asName() !== 'Sig') throw mal('Ese hueco no es para una firma.')
    if (cierto(w.getInheritable('V'))) throw mal('Ese hueco ya está firmado.')
    const campo = !cierto(w.get('T')) && cierto(w.get('Parent')) ? w.get('Parent') : w; campo.put('V', refSig)
  } else {
    const campos = af.get('Fields'); let r = [0, 0, 0, 0]
    if (rect) { const inv = M.invert(hoja.getTransform()), p = [[rect[0], rect[1]], [rect[2], rect[3]]].map(([x, y]) => [x * inv[0] + y * inv[2] + inv[4], x * inv[1] + y * inv[3] + inv[5]]); r = [Math.min(p[0][0], p[1][0]), Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), Math.max(p[0][1], p[1][1])] }
    const caja = pdf.newArray(); for (const v of r) caja.push(pdf.newReal(v))
    w = pdf.addObject(nuevo({ Type: N('Annot'), Subtype: N('Widget'), FT: N('Sig'), T: pdf.newString(nombreLibre(campos)), F: 132, Rect: caja, V: refSig, P: obj }))
    campos.push(w); if (!cierto(obj.get('Annots'))) obj.put('Annots', pdf.newArray()); obj.get('Annots').push(w)
  }
  if (png && rect) { // el dibujo se gira con la página, para que siempre se lea derecho
    const an = rect[2] - rect[0], al = rect[3] - rect[1], im = pdf.addImage(new mu.Image(png)), c = [1, 0, -1, 0][giro / 90 | 0], s = [0, 1, 0, -1][giro / 90 | 0], lista = v => { const a = pdf.newArray(); for (const x of v) a.push(pdf.newReal(x)); return a }
    const f = pdf.addStream(`q ${an.toFixed(3)} 0 0 ${al.toFixed(3)} 0 0 cm /Im0 Do Q`, nuevo({ Type: N('XObject'), Subtype: N('Form'), BBox: lista([0, 0, an, al]), Matrix: lista([c, s, -s, c, 0, 0]), Resources: nuevo({ XObject: nuevo({ Im0: im }) }) }))
    w.put('AP', nuevo({ N: f }))
  }
  const out = Buffer.from(pdf.saveToBuffer('incremental,compress').asUint8Array().slice()); pdf.destroy()
  if (out.length < bytes.length || !out.subarray(0, bytes.length).equals(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length))) throw new Error('El PDF ha cambiado al preparar la firma.')
  const cola = out.toString('latin1', bytes.length), m1 = /\/ByteRange\s*(\[\s*0\s+1111111111\s+1222222222\s+1333333333\s*\])/.exec(cola), i2 = cola.indexOf('<' + '0'.repeat(SITIO * 2) + '>')
  if (!m1 || i2 < 0) throw new Error('No se ha podido reservar el sitio de la firma.')
  const a = bytes.length + i2, b = a + SITIO * 2 + 2, donde = bytes.length + m1.index + m1[0].indexOf('[')
  out.write(`[0 ${a} ${b} ${out.length - b}]`.padEnd(m1[1].length), donde, 'latin1')
  const resumen = createHash('sha256').update(out.subarray(0, a)).update(out.subarray(b)).digest()
  return { out, a, cert, resumen, firmar: atributos(resumen, cert) }
}
/** Mete la firma y comprueba que vale antes de dar el PDF por bueno */
export function termina({ out, a, cert, firmar }, firma, cadena = []) {
  const x = new X509Certificate(cert), ec = x.publicKey.asymmetricKeyType === 'ec'; firma = Buffer.from(firma); if (ec) firma = curva(firma)
  if (!verify('sha256', firmar, x.publicKey, firma)) throw mal('Windows ha devuelto una firma que no corresponde a tu certificado. No se ha guardado nada.')
  const otros = cadena.map(c => Buffer.from(c)).filter(c => !c.equals(cert)); let s = sobre(firmar, firma, cert, otros, ec)
  while (s.length > SITIO && otros.length) { otros.pop(); s = sobre(firmar, firma, cert, otros, ec) }
  if (s.length > SITIO) throw new Error('La firma no cabe.')
  out.write(s.toString('hex'), a + 1, 'latin1'); return out
}
