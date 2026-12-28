import * as X from 'docx'
import JSZip from 'jszip'
import { ColorSpace } from 'mupdf'
const tw = pt => Math.round(pt * 20)
const hex = c => c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()
const xmlSafe = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
export function wordFont(name, serif, mono) {
  const k = name.toLowerCase().replace(/[^a-z]/g, '')
  const T = [['calibrilight', 'Calibri Light'], ['calibri', 'Calibri'], ['carlito', 'Calibri'], ['cambria', 'Cambria'], ['caladea', 'Cambria'], ['arialnarrow', 'Arial Narrow'], ['arial', 'Arial'], ['helvetica', 'Arial'], ['liberationsans', 'Arial'], ['times', 'Times New Roman'], ['liberationserif', 'Times New Roman'], ['courier', 'Courier New'], ['liberationmono', 'Courier New'], ['verdana', 'Verdana'], ['tahoma', 'Tahoma'], ['georgia', 'Georgia'], ['garamond', 'Garamond'], ['trebuchet', 'Trebuchet MS'], ['segoeui', 'Segoe UI'], ['aptos', 'Aptos'], ['century', 'Century Gothic'], ['comicsans', 'Comic Sans MS'], ['consolas', 'Consolas']]
  return (T.find(t => k.includes(t[0])) || [0, mono ? 'Courier New' : serif ? 'Times New Roman' : 'Arial'])[1]
}
const run = (r, t) => new X.TextRun({ text: xmlSafe(t ?? r.t), font: wordFont(r.font, r.serif, r.mono), size: Math.max(2, Math.round(r.size * 2)), bold: r.b, italics: r.i, color: hex(r.color) })
function runsOf(g) {
  const out = []
  g.lines.forEach((l, k) => {
    const soft = k < g.lines.length - 1 && !l.hard
    l.runs.forEach((r, j) => {
      let t = r.t
      if (soft && j === l.runs.length - 1) t = /[a-záéíóúñü]-$/i.test(t) ? t.slice(0, -1) : t + ' '
      out.push(run(r, t))
    })
    if (l.hard && k < g.lines.length - 1) out.push(new X.TextRun({ break: 1 }))
  })
  return out
}
const inside = (b, t) => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return cx > t[0] - 2 && cx < t[2] + 2 && cy > t[1] - 2 && cy < t[3] + 2 }
const lineBox = l => [l.x0, l.base - l.size, l.x1, l.base]
function cellLines(t, lines) {
  const grid = t.ys.slice(1).map(() => t.xs.slice(1).map(() => []))
  for (const l of lines) {
    const y = l.base - l.size * 0.3, r = t.ys.findIndex((v, i) => i && y < v) - 1
    // un renglón puede cruzar varias celdas: se reparte por tramos
    for (const u of l.runs) {
      const c = t.xs.findIndex((v, i) => i && u.x + 1 < v) - 1
      if (r < 0 || c < 0) continue
      const cell = grid[r][c], last = cell.at(-1)
      if (last && last.src === l) { last.runs.push(u); last.x1 = u.x1 } else cell.push({ ...l, src: l, runs: [u], x0: u.x, x1: u.x1, hard: false })
    }
  }
  return grid
}
export async function toDocx(pdf, { readLines, groupLines, findTables }) {
  const sections = []
  for (let i = 0; i < pdf.countPages(); i++) {
    const page = pdf.loadPage(i), b = page.getBounds(), W = b[2] - b[0], H = b[3] - b[1]
    const { lines, images } = readLines(page)
    const tables = findTables(page).filter(t => lines.some(l => inside(lineBox(l), t.bbox)))
    const free = lines.filter(l => !tables.some(t => inside(lineBox(l), t.bbox)))
    const groups = groupLines(free)
    const items = groups.map((g, k) => ({ y0: g.y0, y1: g.y1, g, k }))
    const place = it => { // respeta el orden de lectura del texto
      let at = items.findIndex(o => o.y0 >= it.y0 - 2); if (at < 0) at = items.length; items.splice(at, 0, it)
    }
    tables.forEach(t => place({ y0: t.bbox[1], y1: t.bbox[3], t }))
    images.filter(m => m.bbox[2] - m.bbox[0] > 6 && m.bbox[3] - m.bbox[1] > 6).forEach(m => place({ y0: m.bbox[1], y1: m.bbox[3], m }))
    const xs0 = [...groups.map(g => g.x0), ...tables.map(t => t.bbox[0])], xs1 = [...groups.map(g => g.x1), ...tables.map(t => t.bbox[2])]
    const L = Math.max(18, Math.min(W * 0.25, xs0.length ? Math.min(...xs0) - b[0] : 56)), R = Math.max(18, Math.min(W * 0.25, xs1.length ? W - (Math.max(...xs1) - b[0]) : 56))
    const T = Math.max(18, Math.min(H * 0.3, items.length ? Math.min(...items.map(o => o.y0)) - b[1] : 56))
    let prev = b[1] + T
    const children = []
    for (const it of items) {
      const gap = Math.max(0, Math.min(200, it.y0 - prev))
      if (it.g) {
        const g = it.g, mid = (g.x0 + g.x1) / 2 - b[0], text = (W - L - R)
        let align = g.align
        if (g.lines.length === 1 && Math.abs(mid - W / 2) < 4 && g.x0 - b[0] > L + 12) align = 'center'
        else if (g.lines.length === 1 && Math.abs(g.x1 - b[0] - (W - R)) < 3 && g.x0 - b[0] > L + text * 0.4) align = 'right'
        const pitch = g.lines.length > 1 ? (g.lines.at(-1).base - g.lines[0].base) / (g.lines.length - 1) : g.lines[0].size * 1.2
        children.push(new X.Paragraph({
          children: runsOf(g),
          alignment: { left: X.AlignmentType.LEFT, center: X.AlignmentType.CENTER, right: X.AlignmentType.RIGHT, justify: X.AlignmentType.JUSTIFIED }[align],
          indent: align === 'left' || align === 'justify' ? { left: tw(Math.max(0, g.x0 - b[0] - L)) } : undefined,
          spacing: { before: tw(gap), after: 0, line: tw(pitch), lineRule: X.LineRuleType.AT_LEAST }
        }))
      } else if (it.t) {
        const t = it.t, grid = cellLines(t, lines.filter(l => inside(lineBox(l), t.bbox)))
        if (gap > 1) children.push(new X.Paragraph({ children: [], spacing: { before: 0, after: 0, line: tw(Math.max(1, gap)), lineRule: X.LineRuleType.EXACT } }))
        children.push(new X.Table({
          columnWidths: t.xs.slice(1).map((x, k) => tw(x - t.xs[k])),
          width: { size: tw(t.xs.at(-1) - t.xs[0]), type: X.WidthType.DXA },
          indent: { size: tw(Math.max(0, t.xs[0] - b[0] - L)), type: X.WidthType.DXA },
          rows: grid.map((row, r) => new X.TableRow({
            height: { value: tw(t.ys[r + 1] - t.ys[r]), rule: X.HeightRule.ATLEAST },
            children: row.map((cell, c) => new X.TableCell({
              width: { size: tw(t.xs[c + 1] - t.xs[c]), type: X.WidthType.DXA }, verticalAlign: X.VerticalAlign.CENTER,
              margins: { left: 80, right: 80 },
              children: cell.length ? groupLines(cell.map(q => ({ ...q, text: q.runs.map(z => z.t).join('') }))).map(g => {
                const lp = g.x0 - t.xs[c], rp = t.xs[c + 1] - g.x1
                return new X.Paragraph({ children: runsOf(g), alignment: lp > 12 && Math.abs(lp - rp) < 5 ? X.AlignmentType.CENTER : lp > rp + 12 ? X.AlignmentType.RIGHT : X.AlignmentType.LEFT })
              }) : [new X.Paragraph({})]
            }))
          }))
        }))
      } else {
        const m = it.m, w = m.bbox[2] - m.bbox[0], h = m.bbox[3] - m.bbox[1]
        let data
        try { data = m.image.toPixmap().convertToColorSpace(ColorSpace.DeviceRGB, false).asPNG().slice() } catch { continue }
        const k = Math.min(1, (W - L - R) / w), full = w > W * 0.9 && h > H * 0.9
        children.push(new X.Paragraph({
          spacing: { before: full ? 0 : tw(gap), after: 0 }, indent: { left: tw(Math.max(0, Math.min(m.bbox[0] - b[0] - L, W - L - R - w * k))) },
          children: [new X.ImageRun({ type: 'png', data, transformation: { width: w * k * 96 / 72, height: h * k * 96 / 72 },
            ...(full ? { floating: { behindDocument: true, horizontalPosition: { relative: X.HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: X.VerticalPositionRelativeFrom.PAGE, offset: 0 } } } : {}) })]
        }))
      }
      prev = Math.max(prev, it.y1)
    }
    sections.push({
      properties: { type: X.SectionType.NEXT_PAGE, page: { size: { width: tw(Math.min(W, H)), height: tw(Math.max(W, H)), orientation: W > H ? X.PageOrientation.LANDSCAPE : X.PageOrientation.PORTRAIT }, margin: { top: tw(T), left: tw(L), right: tw(R), bottom: tw(28), header: 0, footer: 0, gutter: 0 } } },
      children: children.length ? children : [new X.Paragraph({})]
    })
    page.destroy()
  }
  return X.Packer.toBuffer(new X.Document({ creator: 'Folio', sections }))
}

/* ---------- Excel ---------- */
const col = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s }
const esc = s => xmlSafe(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export function asNumber(s) { // números con formato español o inglés, sin tocar códigos como 0034
  const t = s.trim().replace(/\s?€$/, '')
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) || /^-?(0|[1-9]\d{0,14})(,\d+)?$/.test(t)) return +t.replace(/\./g, '').replace(',', '.')
  if (/^-?(0|[1-9]\d{0,14})\.\d{1,2}$/.test(t)) return +t
  return null
}
export async function toXlsx(pdf, { readLines, findTables }) {
  const sheets = []
  for (let i = 0; i < pdf.countPages(); i++) {
    const page = pdf.loadPage(i), { lines } = readLines(page), rows = []
    const tables = findTables(page).filter(t => lines.some(l => inside(lineBox(l), t.bbox))).sort((a, b) => a.bbox[1] - b.bbox[1])
    const free = lines.filter(l => !tables.some(t => inside(lineBox(l), t.bbox))).sort((a, b) => a.base - b.base)
    // sin líneas dibujadas: columnas según la posición de cada trozo
    const starts = []
    for (const l of free) if (!starts.some(s => Math.abs(s - l.x0) < 14)) starts.push(l.x0)
    starts.sort((a, b) => a - b)
    const items = []
    for (const l of free) {
      let r = items.at(-1); if (!r || r.t || Math.abs(r.y - l.base) > l.size * 0.5) items.push(r = { y: l.base, cells: [] })
      const c = starts.findIndex(s => Math.abs(s - l.x0) < 14); r.cells[c] = (r.cells[c] ? r.cells[c] + ' ' : '') + l.text.trim()
    }
    tables.forEach(t => items.push({ y: t.bbox[1], t })); items.sort((a, b) => a.y - b.y)
    for (const it of items) {
      if (it.t) { cellLines(it.t, lines.filter(l => inside(lineBox(l), it.t.bbox))).forEach(r => rows.push(r.map(c => c.map(l => l.runs.map(u => u.t).join('')).join(' ').trim()))); rows.push([]) }
      else rows.push(it.cells)
    }
    sheets.push(rows); page.destroy()
  }
  const z = new JSZip(), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  z.file('[Content_Types].xml', H + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`)
  z.file('_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
  z.file('xl/workbook.xml', H + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((_, i) => `<sheet name="Página ${i + 1}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join('')}</sheets></workbook>`)
  z.file('xl/_rels/workbook.xml.rels', H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="r${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`)
  sheets.forEach((rows, i) => {
    const wide = []; rows.forEach(r => r.forEach((c, k) => { if (c) wide[k] = Math.max(wide[k] || 8, Math.min(60, c.length + 2)) }))
    z.file(`xl/worksheets/sheet${i + 1}.xml`, H + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${wide.length ? `<cols>${Array.from(wide, (w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w || 8}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${rows.map((r, y) => `<row r="${y + 1}">${Array.from(r, (c, x) => { if (!c) return ''; const v = asNumber(c); return v !== null ? `<c r="${col(x)}${y + 1}"><v>${v}</v></c>` : `<c r="${col(x)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>` }).join('')}</row>`).join('')}</sheetData></worksheet>`)
  })
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
