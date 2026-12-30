/* Las fotos y las tablas dinámicas que traía el Excel, pintadas encima de la hoja. Aquí solo se pintan: no cuentan como cambio ni tocan lo que se guarda.
   Las tablas dinámicas que Folio sabe calcular se ponen al día en hoja-dinamicas.js.
   De cada foto se tiene en memoria una copia del tamaño con el que se ve, y solo de las que están a la vista */
import { axis } from './sitios.mjs'
import { vivas } from './hoja-dinamicas.js'
const FOTO = 'Foto', TOPE = 12e6 // puntos de imagen que se guardan a la vez: unos 48 MB
export function monta({ U, inj, wb, base, pide, vieja, avisa }) {
  const ver = base?.ver; if (!ver || ![ver.fotos, ver.celdas, ver.dinamicas].some(o => Object.keys(o || {}).length)) return null
  const book = wb.getWorkbook(), sheet = k => book.getSheetBySheetId(k), ejes = new Map()
  /** dónde está ahora cada fila y columna del original: solo se vuelve a mirar si se han metido, quitado o movido */
  const eje = k => { let e = ejes.get(k); if (!e) { const c = sheet(k).getConfig(), b = base.sheets[k]; ejes.set(k, e = { rows: axis(c.rowData, b.rows), cols: axis(c.columnData, b.cols) }) } return e }
  /* ---------- traer las fotos ---------- */
  const bank = new Map(); let queue = [], busy = 0, off = false
  const total = () => [...bank.values()].reduce((a, b) => a + (b.bmp ? b.bmp.width * b.bmp.height : 0), 0)
  const room = () => { let n = total(); if (n <= TOPE) return; const now = performance.now(); for (const b of [...bank.values()].filter(b => b.bmp).sort((x, y) => x.seen - y.seen)) { if (n <= TOPE || now - b.seen < 1500) return; n -= b.bmp.width * b.bmp.height; b.bmp.close(); b.bmp = null } }
  async function load(part, b) {
    let bmp = null; try { const bytes = await pide(part); if (bytes) bmp = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'none' }) } catch {}
    if (off) return bmp?.close(); if (!bmp) { b.bad = true; return } b.w = bmp.width; b.h = bmp.height; const k = b.want / bmp.width
    if (k < .7) { const small = await createImageBitmap(bmp, { resizeWidth: Math.max(1, Math.round(bmp.width * k)), resizeHeight: Math.max(1, Math.round(bmp.height * k)), resizeQuality: 'high' }).catch(() => null); if (small) { bmp.close(); bmp = small } }
    if (off) return bmp.close(); b.bmp?.close(); b.bmp = bmp; b.seen = performance.now(); room()
  }
  const next = () => { while (busy < 2 && queue.length && !off) { const part = queue.pop(), b = bank.get(part); busy++; load(part, b).finally(() => { b.wait = false; busy--; repaint(); next() }) } }
  /** la foto lista para pintar a ese ancho, o nada si aún está de camino */
  const get = (part, want) => { if (!part) return { bad: true }; let b = bank.get(part); if (!b) bank.set(part, b = { want: 0 }); b.seen = performance.now(); if (!b.bad && !b.wait && want && (!b.bmp || b.bmp.width < Math.min(want * .8, b.w))) { b.want = Math.ceil(want); b.wait = true; queue.push(part); next() } return b }
  /* ---------- pintarlas ---------- */
  class Lamina extends U.Shape {
    constructor(id, q) { super(id, { left: q.left, top: q.top, width: q.width, height: q.height, evented: false }); this.viewportCacheReusable = true; this.q = q }
    _draw(ctx) { const m = ctx.getTransform(); dibuja(ctx, this.q, get(this.q.p, ancho(this.q, Math.hypot(m.a, m.b)))) }
  }
  const ancho = (q, z) => q.w * z / Math.max(.02, 1 - (q.crop?.[0] || 0) - (q.crop?.[2] || 0))
  function dibuja(ctx, q, b) {
    const c = q.crop || [0, 0, 0, 0], g = b.bmp; ctx.save(); ctx.translate(q.width / 2, q.height / 2); if (q.rot) ctx.rotate(q.rot * Math.PI / 180); let { w, h } = q
    if (g) {
      ctx.scale(q.fh ? -1 : 1, q.fv ? -1 : 1); if (q.cell) { const k = Math.min(w / g.width, h / g.height); w = g.width * k; h = g.height * k } // en una celda se ve entera, sin deformarla
      // el recorte puede pasarse de los bordes: por ahí queda hueco
      const kx = w / (1 - c[0] - c[2]), ky = h / (1 - c[1] - c[3]), l = Math.max(0, c[0]), t = Math.max(0, c[1]), r = Math.max(0, c[2]), a = Math.max(0, c[3]); ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(g, l * g.width, t * g.height, (1 - l - r) * g.width, (1 - t - a) * g.height, -w / 2 + (l - c[0]) * kx, -h / 2 + (t - c[1]) * ky, (1 - l - r) * kx, (1 - t - a) * ky)
    } else { ctx.fillStyle = '#eef1f0'; ctx.fillRect(-w / 2, -h / 2, w, h); if (b.bad && w > 40 && h > 20) { ctx.fillStyle = '#5c6a65'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(w > 175 ? 'Foto que no se puede enseñar' : 'Foto', 0, 0, w - 8) } }
    ctx.restore()
  }
  let scene, skel // el motor los crea un poco después que el libro
  let mine = [], was = '', timer = 0; const repaint = () => { for (const o of mine) o.makeDirty(true) }
  const acc = (l, i) => i <= 0 ? 0 : l[Math.min(i, l.length) - 1] || 0
  /** en Excel lo normal es que una foto no se estire al ensanchar las columnas de debajo. Se apunta dónde acaba ahora para guardarla igual */
  function quieta(q, x, y, w, h, sk) {
    if (!q.fijo) { if (w >= 1 && h >= 1) q.fijo = [w, h]; return [w, h] } const [a, b] = q.fijo; if (Math.abs(a - w) < 1 && Math.abs(b - h) < 1) { delete q.fin; return q.fijo }
    const find = (l, v) => { let i = l.findIndex(z => z > v); if (i < 0) i = l.length - 1; return [i, Math.max(0, v - acc(l, i))] }
    q.fin = [...find(sk.rowHeightAccumulation, y + b), ...find(sk.columnWidthAccumulation, x + a)]; return q.fijo
  }
  /** sitio de cada foto de una hoja, en puntos desde la celda A1 */
  function sitios(k, sk) {
    const E = eje(k), X = i => acc(sk.columnWidthAccumulation, i), Y = i => acc(sk.rowHeightAccumulation, i), out = [], near = (ax, i) => ax.at(i) ?? ax.at(i, -1) ?? 0, dx = (c, o) => X(c) + Math.min(o, X(c + 1) - X(c)), dy = (r, o) => Y(r) + Math.min(o, Y(r + 1) - Y(r))
    for (const q of ver.fotos[k] || []) {
      let x, y, w, h
      if (q.pos) [x, y] = q.pos, [w, h] = q.size
      else {
        const r = near(E.rows, q.a[0]), c = near(E.cols, q.a[2]); x = dx(c, q.a[3]); y = dy(r, q.a[1])
        if (q.size) [w, h] = q.size; else { const R = E.rows.at(q.b[0]) ?? r + q.b[0] - q.a[0], C = E.cols.at(q.b[2]) ?? c + q.b[2] - q.a[2]; w = dx(C, q.b[3]) - x; h = dy(R, q.b[1]) - y; if (q.n !== undefined) [w, h] = quieta(q, x, y, w, h, sk) }
      }
      if (q.at) { x += q.at[0] * w; y += q.at[1] * h; w *= q.at[2]; h *= q.at[3] } if (w < 1 || h < 1) continue; let left = x, top = y, width = w, height = h
      if (q.rot) { const d = ((q.rot % 180) + 180) % 180, cx = x + w / 2, cy = y + h / 2; if (d >= 45 && d < 135) [w, h] = [h, w]; const a = q.rot * Math.PI / 180, s = Math.abs(Math.sin(a)), o = Math.abs(Math.cos(a)); width = w * o + h * s; height = w * s + h * o; left = cx - width / 2; top = cy - height / 2 }
      out.push({ p: q.p, crop: q.crop, rot: q.rot, fh: q.fh, fv: q.fv, left, top, width, height, w, h })
    }
    for (const { r, c, p } of enCeldas(k)) { const m = sheet(k).getMergedCell(r, c), left = X(c) + 1, top = Y(r) + 1, width = X((m?.endColumn ?? c) + 1) - left - 1, height = Y((m?.endRow ?? r) + 1) - top - 1; if (width > 2 && height > 2) out.push({ p, cell: true, left, top, width, height, w: width, h: height }) }
    return out
  }
  /** las que van dentro de una celda siguen ahí mientras nadie escriba otra cosa */
  const enCeldas = k => { const o = ver.celdas[k]; if (!o) return []; const E = eje(k), ws = sheet(k); return Object.entries(o).flatMap(([a, p]) => { const [i, j] = a.split(',').map(Number), r = E.rows.at(i), c = E.cols.at(j); return E.rows.has(i) && E.cols.has(j) && ws.getCellRaw(r, c)?.v === FOTO ? [{ r, c, p }] : [] }) }
  function layout() {
    timer = 0; if (off || !scene) return; const k = book.getActiveSheet()?.getSheetId(), sk = skel.getCurrentSkeleton(), some = base.sheets[k] && (ver.fotos[k] || ver.celdas[k]), l = some && sk ? sitios(k, sk) : [], left = sk?.rowHeaderWidthAndMarginLeft || 0, top = sk?.columnHeaderHeightAndMarginTop || 0
    const now = k + JSON.stringify([left, top, l]); if (now === was) return; was = now; for (const o of mine) { scene.removeObject(o); o.dispose() }
    mine = l.map((q, i) => new Lamina('folio-foto-' + i, { ...q, left: q.left + left, top: q.top + top })); if (mine.length) scene.addObjects(mine, 4); scene.makeDirty(true)
  }
  const soon = () => { if (!timer) timer = requestAnimationFrame(layout) }
  /* ---------- tablas dinámicas ---------- */
  const tablas = new Map(), dyn = k => { let l = tablas.get(k); if (!l) { const E = eje(k); tablas.set(k, l = ver.dinamicas[k].map(p => { const r0 = E.rows.at(p.r0) ?? p.r0, c0 = E.cols.at(p.c0) ?? p.c0; return { ...p, r0, c0, r1: r0 + p.r1 - p.r0, c1: c0 + p.c1 - p.c0, G: new Set(p.grand), S: new Set(p.sub), GC: new Set(p.grandC), SC: new Set(p.subC), memo: new Map() } })) } return l }
  function paint(p, r, c) {
    const L = p.look; if (!L) return null; const i = r - p.r0 - p.head, j = c - p.c0 - p.side, s = {}, line = (k, rgb) => { (s.bd ||= {})[k] = { s: 1, cl: { rgb } } }
    if (i < 0) { if (!p.ch) return null; s.bg = { rgb: L.head.bg }; s.bl = 1; if (L.head.cl) s.cl = { rgb: L.head.cl }; if (i === -1 && L.head.bd) line('b', L.head.bd); return s }
    if (p.G.has(i)) { s.bg = { rgb: L.total.bg }; s.bl = 1; line('t', L.total.bd); return s }
    if (p.S.has(i)) { s.bl = 1; if (L.sub.bg) s.bg = { rgb: L.sub.bg } } if (j >= 0 && (p.GC.has(j) || p.SC.has(j))) s.bl = 1; if ((p.rs && i % 2 === 0 || p.cs && j >= 0 && j % 2 === 0) && !s.bg) s.bg = { rgb: L.band }; return s.bl || s.bg ? s : null
  }
  const styles = book.getStyles(), hide = new Map(); let hidden = k => { let s = hide.get(k); if (!s) hide.set(k, s = new Set(enCeldas(k).map(q => q.r + ',' + q.c))); return s }
  inj.get(U.SheetInterceptorService).intercept(U.INTERCEPTOR_POINT.CELL_CONTENT, { priority: 4, displayOnly: true, handler: (cell, x, next) => {
    const k = x.subUnitId; if (ver.celdas[k] && base.sheets[k] && cell?.v === FOTO && hidden(k).has(x.row + ',' + x.col)) cell = { ...cell, v: '', t: 1 }
    if (ver.dinamicas[k] && base.sheets[k]) for (const p of dyn(k)) if (x.row >= p.r0 && x.row <= p.r1 && x.col >= p.c0 && x.col <= p.c1) {
      const add = paint(p, x.row, x.col); if (!add) break; const id = JSON.stringify(add) + (typeof cell?.s === 'string' ? cell.s : ''); let s = typeof cell?.s === 'object' && cell.s ? null : p.memo.get(id); if (!s) { const own = styles.getStyleByCell(cell) || {}; s = { ...add, ...own, ...(add.bl ? { bl: 1 } : {}), ...(own.bg?.rgb && add.cl && !own.cl ? { cl: undefined } : {}), ...(add.bd ? { bd: { ...add.bd, ...own.bd } } : {}) }; if (typeof cell?.s !== 'object') p.memo.set(id, s) } cell = { ...cell, s }; break
    }
    return next(cell)
  } })
  /* ---------- seguir a la hoja ---------- */
  const D = vivas({ U, inj, wb, base, eje, avisa: (n, que) => avisa?.(n, que), pinta: () => { tablas.clear(); scene?.makeDirty(true); skel?.getCurrentSkeleton()?.makeDirty(true) } })
  // las que Folio no sabe calcular: si cambian sus datos se avisa, una sola vez
  let mano = false; const espera = new Set(Object.entries(ver.dinamicas).flatMap(([k, l]) => l.filter(p => p.ref && !p.def).map(p => ({ ...p, k }))))
  function toca({ params: v, options: o }) {
    if (!mano || !espera.size || !v?.cellValue) return
    for (const p of espera) { const key = Object.keys(base.sheets).find(k => base.sheets[k].name === p.from), m = /^\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(p.ref); if (key !== v.subUnitId || !m) continue; const E = eje(key), ci = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1, r0 = E.rows.at(m[2] - 1), r1 = E.rows.at(m[4] - 1, -1), c0 = E.cols.at(ci(m[1])), c1 = E.cols.at(ci(m[3]), -1)
      if (Object.entries(v.cellValue).some(([r, l]) => +r >= r0 && +r <= r1 && Object.keys(l || {}).some(c => +c >= c0 && +c <= c1))) { espera.clear(); return vieja?.(sheet(p.k)?.getName()) } }
  }
  const subs = [], M = inj.get(U.IRenderManagerService), ready = r => { if (scene || !r || r.unitId !== wb.getId()) return; scene = r.scene; skel = r.with(U.SheetSkeletonManagerService); subs.push(skel.currentSkeleton$.subscribe(soon)) }
  ready(M.getRenderUnitById(wb.getId())); if (!scene) subs.push(M.created$.subscribe(ready)); const cmd = inj.get(U.ICommandService).onCommandExecuted(c => {
    if (c.type !== 2) return; if (/^sheet\.mutation\./.test(c.id) && !c.options?.fromFormula) mano = true; if (c.id === 'sheet.mutation.set-range-values') toca(c)
    if (/\.(insert|remove|move)-(row|col|rows|columns|cols|range)|\.(insert|remove)-sheet/.test(c.id)) { ejes.clear(); tablas.clear(); hide.clear(); soon() } else if (/set-range-values|merge/.test(c.id) && Object.keys(ver.celdas).length) { hide.clear(); soon() }
    if (mano) D?.toca(c.id, c.params)
  }); soon(); D?.abre()
  return {
    dia: () => D?.dia(),
    /** para el PDF: las fotos de una hoja ya dibujadas, con su sitio desde A1 */
    async list(name) {
      const s = wb.getSheetByName(name)?.getSheet(), k = s?.getSheetId(), out = []; if (!scene || !base.sheets[k] || !(ver.fotos[k] || ver.celdas[k])) return out; const sk = skel.getSkeleton(k) || skel.ensureSkeleton(k); if (!sk) return out
      for (const q of sitios(k, sk)) {
        const bytes = q.p && await pide(q.p), g = bytes && await createImageBitmap(new Blob([bytes]), { imageOrientation: 'none' }).catch(() => null), z = g ? Math.min(3, Math.max(1, g.width / ancho(q, 1))) : 1, cv = document.createElement('canvas'); cv.width = Math.min(4000, Math.ceil(q.width * z)); cv.height = Math.min(4000, Math.ceil(q.height * z))
        const x = cv.getContext('2d'), jpg = /jpe?g$/i.test(q.p) && !q.rot && !q.crop && !q.cell; x.scale(cv.width / q.width, cv.height / q.height); dibuja(x, q, g ? { bmp: g } : { bad: true }); g?.close(); out.push({ src: cv.toDataURL(jpg ? 'image/jpeg' : 'image/png', .9), left: q.left, top: q.top, width: q.width, height: q.height }); cv.width = 0
      }
      return out
    },
    stats: () => ({ fotos: mine.length, puntos: total(), listas: [...bank.values()].filter(b => b.bmp).length, sitios: mine.map(o => [o.left, o.top, o.width, o.height].map(Math.round)), baja: (v => [v?.viewportScrollX || 0, v?.viewportScrollY || 0])(scene?.getViewport('viewMain')) }),
    end() { off = true; queue = []; for (const q of subs) q.unsubscribe(); cmd.dispose(); for (const b of bank.values()) b.bmp?.close(); bank.clear() }
  }
}
