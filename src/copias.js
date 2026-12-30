/* Escribir sin romper lo que había, y guardar las versiones anteriores. Lo usan main.js y el motor */
const fs = require('node:fs'), path = require('node:path')
const NOMBRE = /^(\d{4}-\d\d-\d\d)T[\d-]+?(?:~(\d+))? (.+)$/ // «2026-12-30T10-15-00 Contrato.docx»; ~2 si coincide el segundo
const vez = n => +(NOMBRE.exec(n)?.[2] || 1)
const claro = m => Object.assign(new Error(m), { user: true, code: 'write' })
/** Se escribe aparte, se asegura en el disco y se cambia al final: si se va la luz, queda el de antes o el nuevo, nunca medio */
function escribe(f, bytes) {
  const tmp = f + '.folio-tmp'
  try {
    const h = fs.openSync(tmp, 'w'); try { fs.writeFileSync(h, bytes); fs.fsyncSync(h) } finally { fs.closeSync(h) }
    fs.renameSync(tmp, f)
  } catch (e) { try { fs.rmSync(tmp, { force: true }) } catch {} throw e }
}
const soloLeer = f => { try { return !(fs.statSync(f).mode & 0o200) } catch { return false } }
/** Lo mismo, para un documento del usuario: el fallo se cuenta claro */
function guarda(f, bytes) {
  if (!bytes?.length) throw claro('El documento ha salido vacío y no se ha guardado. El archivo de antes sigue igual.')
  try { escribe(f, bytes) } catch (e) {
    if (['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) try { fs.writeFileSync(f, bytes); return { path: f, size: bytes.length } } catch {} // otro programa lo tiene abierto y no deja cambiarlo, pero a veces sí escribir en él
    throw claro(e.code === 'ENOSPC' ? 'No queda sitio en el disco. No se ha guardado, y el archivo de antes sigue igual.' : e.code === 'ENOENT' ? 'Esa carpeta ya no está. Usa «Guardar como» y elige otra.' : soloLeer(f) ? `«${path.basename(f)}» es de solo lectura y no se puede cambiar. Usa «Guardar como» para guardar otro.` : `No se puede guardar en «${path.basename(f)}». Ciérralo si está abierto en otro programa y vuelve a intentarlo.`)
  }
  return { path: f, size: bytes.length }
}
/** Qué copias sobran. De cada documento quedan las 5 últimas y la primera de cada día, hasta 10 días. En total, 80 copias y 1 GB, pero nunca menos de 5.
    Se mira la fecha del nombre: en Windows, la del archivo es la del documento original, y una copia recién hecha de un documento viejo parecería vieja */
function sobran(l, tope = 1e9) {
  const v = l.filter(x => NOMBRE.test(x.n)).sort((a, b) => a.n.slice(0, 19) !== b.n.slice(0, 19) ? (a.n < b.n ? 1 : -1) : vez(b.n) - vez(a.n)), docs = new Map(), fuera = new Set()
  for (const x of v) { const [, dia, , doc] = NOMBRE.exec(x.n), k = doc.toLowerCase(); if (!docs.has(k)) docs.set(k, []); docs.get(k).push({ ...x, dia }) }
  for (const c of docs.values()) { const dias = [...new Set(c.map(x => x.dia))].slice(0, 10); c.forEach((x, i) => { if (i >= 5 && !(dias.includes(x.dia) && c[i + 1]?.dia !== x.dia)) fuera.add(x.n) }) }
  let n = 0, peso = 0; for (const x of v) if (!fuera.has(x.n)) { n++; peso += x.peso; if (n > 5 && (n > 80 || peso > tope)) fuera.add(x.n) }
  return [...fuera]
}
/** Copia de lo que hay antes de guardar encima. Si no se puede copiar, no se guarda */
function copia(f, dir) {
  if (!fs.existsSync(f)) return
  const pre = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  try {
    fs.mkdirSync(dir, { recursive: true })
    // detrás de la última del mismo segundo: un hueco que dejó una borrada no vale, o la nueva parecería vieja
    const base = path.basename(f), mias = fs.readdirSync(dir).filter(n => n.startsWith(pre) && NOMBRE.exec(n)?.[3] === base).map(vez), desde = Math.max(0, ...mias) + 1
    for (let i = desde; ; i++) try { fs.copyFileSync(f, path.join(dir, `${pre}${i > 1 ? '~' + i : ''} ${base}`), fs.constants.COPYFILE_EXCL); break } catch (e) { if (e.code !== 'EEXIST' || i > desde + 99) throw e }
  } catch (e) { throw claro(e.code === 'ENOSPC' ? 'No queda sitio en el disco para la copia de seguridad. No se ha guardado nada.' : `No se ha podido hacer la copia de seguridad de «${path.basename(f)}». No se ha guardado nada.`) }
  try { for (const n of sobran(fs.readdirSync(dir).map(n => ({ n, peso: fs.statSync(path.join(dir, n)).size })))) try { fs.rmSync(path.join(dir, n), { force: true }) } catch {} } catch (e) { console.error(e) } // limpiar puede esperar; guardar, no
}
module.exports = { escribe, guarda, copia, sobran }
