/* Saca el texto de cada documento en trozos: párrafos de Word, páginas de PDF y filas de Excel. Aquí no se escribe nada */
import fs from 'node:fs'
import path from 'node:path'
import JSZip from 'jszip'
import * as O from '../../ui/ops.mjs'
export const TIPOS = { '.docx': 'word', '.docm': 'word', '.txt': 'word', '.doc': 'word', '.odt': 'word', '.rtf': 'word', '.xlsx': 'excel', '.xlsm': 'excel', '.csv': 'excel', '.xls': 'excel', '.ods': 'excel', '.pdf': 'pdf' }
const SOLO_NOMBRE = new Set(['.doc', '.odt', '.rtf', '.xls', '.ods']), MB = 1048576, TOPE = 4e6 // letras por documento
export const CORTE = '\u001f' // separa las celdas de una fila
export const esDocumento = n => !n.startsWith('~$') && !n.startsWith('.') && path.extname(n).toLowerCase() in TIPOS
export const tipoDe = f => TIPOS[path.extname(f).toLowerCase()]
const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([\da-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)) } catch { return ' ' } }).replace(/&amp;/g, '&')
const limpia = s => s.normalize('NFC').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()
const mal = estado => Object.assign(new Error(estado), { estado })

/** Abre el .docx o .xlsx sin fiarse: uno mal hecho puede ocupar poquísimo y descomprimirse en gigas */
async function zip(f) {
  const b = await fs.promises.readFile(f); if (b.length > 8 && b.readUInt32BE(0) === 0xd0cf11e0) throw mal('clave') // Office cifra así los que llevan contraseña
  const z = await JSZip.loadAsync(b)
  return { nombres: Object.keys(z.files), lee: async n => { const e = z.file(n); if (!e) return ''; if ((e._data?.uncompressedSize || 0) > 120 * MB) throw mal('grande'); return e.async('string') } }
}
async function word(f, pon) {
  const z = await zip(f), partes = ['word/document.xml', ...z.nombres.filter(n => /^word\/(header|footer)\d*\.xml$|^word\/(foot|end)notes\.xml$/.test(n))]
  if (!z.nombres.includes(partes[0])) throw mal('fallo')
  const vistos = new Set() // el mismo encabezado se repite en varias partes
  for (const n of partes) for (const p of (await z.lee(n)).replace(/<mc:Fallback[\s>][\s\S]*?<\/mc:Fallback>/g, '').split('</w:p>')) {
    let t = ''; for (const m of p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(?:tab|br|cr)(?:\s[^>]*)?\/>/g)) t += m[1] === undefined ? ' ' : dec(m[1])
    t = limpia(t); if (!t || (n !== partes[0] && vistos.has(t))) continue; if (n !== partes[0]) vistos.add(t); if (pon(t) === false) return
  }
}
const atr = (s, n) => new RegExp(`(?:^|\\s)${n}="([^"]*)"`).exec(s)?.[1]
async function excel(f, pon) {
  const z = await zip(f), libro = await z.lee('xl/workbook.xml'), rel = Object.fromEntries([...(await z.lee('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\s([^>]*)>/g)].map(m => [atr(m[1], 'Id'), atr(m[1], 'Target') || '']))
  if (!libro) throw mal('fallo')
  const letras = s => { let t = ''; for (const m of s.replace(/<rPh[\s>][\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)) t += dec(m[1]); return limpia(t) }
  const comunes = [...(await z.lee('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => m[1] ? letras(m[1]) : '')
  const est = await z.lee('xl/styles.xml'), propios = Object.fromEntries([...est.matchAll(/<numFmt\s([^>]*)>/g)].map(m => [atr(m[1], 'numFmtId'), dec(atr(m[1], 'formatCode') || '')])), formatos = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(est)?.[0] || '').matchAll(/<xf\s([^>]*)>/g)].map(m => { const id = +atr(m[1], 'numFmtId') || 0; return propios[id] || (id >= 14 && id <= 17 || id === 22 ? 'dd/mm/yyyy' : '') })
  const numero = (v, s) => { const n = +v; if (!Number.isFinite(n)) return v; const p = formatos[s] || ''; if (p && O.isDatePat(p)) try { return O.toDate(n).toLocaleDateString('es-ES', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }) } catch { return v } const e = /€/.test(p); return n.toLocaleString('es-ES', { useGrouping: false, minimumFractionDigits: e ? 2 : 0, maximumFractionDigits: e ? 2 : 6 }) + (e ? ' €' : '') }
  for (const h of libro.matchAll(/<sheet\s([^>]*)>/g)) {
    const hoja = dec(atr(h[1], 'name') || ''), destino = rel[atr(h[1], 'r:id')]; if (!destino) continue
    for (const r of (await z.lee(destino.startsWith('/') ? destino.slice(1) : 'xl/' + destino)).matchAll(/<row[\s>][\s\S]*?<\/row>/g)) {
      const celdas = [], refs = []
      for (const c of r[0].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        if (!c[2]) continue; const t = atr(c[1], 't'), v = /<v(?:\s[^>]*)?>([^<]*)<\/v>/.exec(c[2])?.[1]
        const x = t === 'inlineStr' ? letras(c[2]) : v === undefined ? '' : t === 's' ? comunes[+v] || '' : t === 'str' ? limpia(dec(v)) : t === 'b' || t === 'e' ? '' : numero(v, +atr(c[1], 's') || 0)
        if (x) { celdas.push(x); refs.push(atr(c[1], 'r') || '') }
      }
      if (celdas.length && pon(celdas.join(CORTE), { hoja, celdas: refs }) === false) return
    }
  }
}
async function plano(f, pon) {
  const b = await fs.promises.readFile(f); let t; try { t = new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(b) } catch { t = new TextDecoder('windows-1252').decode(b) }
  const hoja = /\.csv$/i.test(f); let n = 0; for (const l of t.split(/\r?\n/)) { n++; const x = limpia(l); if (x && pon(x, hoja ? { fila: n } : undefined) === false) return }
}
let mu
async function pdf(f, pon, foto) {
  mu ||= await import('mupdf'); const d = mu.Document.openDocument(await fs.promises.readFile(f), 'application/pdf'); let letras = 0
  try {
    if (d.needsPassword()) throw mal('clave')
    for (let i = 0, n = d.countPages(); i < n; i++) {
      let t = ''; try { const p = d.loadPage(i); try { const s = p.toStructuredText('preserve-ligatures=no,dehyphenate'); t = limpia(s.asText()); s.destroy() } finally { p.destroy() } } catch { continue } // una página rota no tira las demás
      letras += t.length; if (t.length < 13) foto(i) // sin texto: puede ser un papel escaneado, y se mira después
      if (t && pon(t, { pagina: i + 1 }) === false) return
      if (i % 20 === 19) mu.emptyStore?.()
    }
    if (letras < 13) return 'escaneado'
  } finally { d.destroy(); mu.emptyStore?.() }
}
/** Devuelve { estado, trozos: [[texto, sitio]], hojas } y en «hojas», las de un PDF que no tienen texto. Si algo falla, el documento se encuentra igual por su nombre */
export async function leer(f, peso) {
  const e = path.extname(f).toLowerCase(), trozos = [], hojas = []; let largo = 0, estado = 'ok'
  if (SOLO_NOMBRE.has(e)) return { estado: 'antiguo', trozos }; if (peso > (e === '.pdf' ? 200 : 60) * MB) return { estado: 'grande', trozos }
  const pon = (t, sitio) => { if (largo + t.length > TOPE || trozos.length > 1e6) { estado = 'cortado'; return false } largo += t.length; trozos.push([t, sitio]) }
  try { estado = await (e === '.pdf' ? pdf : e === '.txt' || e === '.csv' ? plano : tipoDe(f) === 'word' ? word : excel)(f, pon, i => hojas.push(i)) || estado } catch (x) { estado = x.estado || (['EBUSY', 'EPERM', 'EACCES', 'ENOENT'].includes(x.code) ? 'ocupado' : 'fallo') }
  return { estado, trozos, hojas }
}
