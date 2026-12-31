/* El texto de lo que hay abierto. Solo se lee cuando el usuario ha dicho que sí */
import { S, engine } from '../../ui/core.js'
const TIPO = { doc: 'Word', sheet: 'Excel' }
export const abierto = () => { const t = S.cur; return t && (t.info || t.kind === 'doc' || t.kind === 'sheet') ? t : null }
export const detalle = t => t.info ? `PDF de ${t.info.pages.length === 1 ? 'una página' : t.info.pages.length + ' páginas'}` : `Documento de ${TIPO[t.kind]}`
const corta = (l, max) => { let s = '', n = 0; for (const x of l) { if (s.length + x.length > max) { s += x.slice(0, max - s.length); return { texto: s, cortado: true } } s += x + '\n'; n++ } return { texto: s.trim(), cortado: false } }
export async function lee(t, max) {
  if (t.info) { const l = []; let n = 0; for (let page = 0; page < t.info.pages.length && n <= max; page++) { const p = await engine('text', { id: t.id, page }), s = p.groups.map(g => g.lines.map(x => x.text).join('\n')).join('\n\n'); if (s.trim()) { l.push(`[Página ${page + 1}]\n${s}`); n += s.length } } return corta(l, max) }
  const w = t.frame?.contentWindow; if (t.kind === 'doc' ? !w?.FolioDoc?.sd()?.activeEditor?.doc : !t.ready) throw Object.assign(new Error('El documento aún se está abriendo. Prueba en un momento.'), { user: true })
  if (t.kind === 'doc') return corta((await w.FolioDoc.doc().getMarkdown({})).replace(/!\[[^\]]*\]\([^)]*\)/g, '').split('\n').filter(x => x.trim()), max) // con sus títulos y tablas, sin las fotos
  const { sheetOrder, sheets } = w.FolioHoja.save(), l = []; let n = 0
  for (const id of sheetOrder) { const h = sheets[id]; if (h.hidden) continue; l.push(`[Hoja ${h.name}]`)
    for (const [r, c] of Object.entries(h.cellData || {})) { const s = Object.entries(c || {}).filter(([, x]) => (x?.v ?? '') !== '').map(([k, x]) => `${letra(+k)}${+r + 1}: ${x.v}`).join(' | '); if (s) { l.push(s); n += s.length } if (n > max) return corta(l, max) } }
  return n ? corta(l, max) : { texto: '', cortado: false }
}
const letra = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s }
