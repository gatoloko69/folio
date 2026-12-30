/* Firmar un PDF con el certificado digital de Windows. La firma la hace src/firma.mjs; aquí se elige con quién, cómo se ve y dónde va */
import { $, el, ic, S, call, modal, busy, toast, fail, base, stem, bytesOf } from './core.js'
let app; export const bind = a => { app = a }
const usr = m => Object.assign(new Error(m), { user: true }), dia = t => new Date(t).toLocaleDateString('es-ES')
let gusta = { ver: true, nif: false, dibujo: true, huella: null } // lo último elegido, hasta cerrar Folio

const foto = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
/** El recuadro que se ve en la página, a cuatro puntos por punto para que se imprima bien */
async function sello(c, o, w, h) {
  const e = 4, cv = el('canvas', { width: Math.round(w * e), height: Math.round(h * e) }), x = cv.getContext('2d'), im = o.dibujo && S.sign ? await foto(S.sign.url) : null
  x.scale(e, e); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7d918a'; x.lineWidth = 0.7; x.strokeRect(0.35, 0.35, w - 0.7, h - 0.7)
  const m = Math.min(7, h * 0.12, w * 0.05), a = im ? w * 0.36 : 0; if (im) { const k = Math.min((a - m) / im.width, (h - m * 2) / im.height); x.drawImage(im, m + (a - m - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k) }
  const ancho = w - a - m * 2, L = [['Firmado digitalmente por', 0.8], [c.nombre, 1.12, 1], ...(c.de ? [['En nombre de ' + c.de, 0.86]] : []), ...(o.nif && c.nif ? [['NIF ' + c.nif, 0.86]] : []), [new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }), 0.8]]
  const letra = (s, b) => { x.font = `${b ? 650 : 400} ${s}px "Segoe UI", "Liberation Sans", sans-serif` }
  const parte = (t, s, b) => { letra(s, b); const l = ['']; for (const p of t.split(' ')) { const n = (l.at(-1) + ' ' + p).trim(); if (l.at(-1) && x.measureText(n).width > ancho) l.push(p); else l[l.length - 1] = n } return l }
  let s = Math.min(11, h / 3), R; for (;; s *= 0.95) { R = L.flatMap(([t, k, b]) => parte(t, s * k, b).map(t => [t, s * k, b])); if (s < 1.5 || (R.reduce((n, r) => n + r[1] * 1.28, 0) <= h - m * 2 && R.every(([t, q, b]) => { letra(q, b); return x.measureText(t).width <= ancho }))) break }
  let y = (h - R.reduce((n, r) => n + r[1] * 1.28, 0)) / 2; x.textBaseline = 'middle'; for (const [t, q, b] of R) { letra(q, b); x.fillStyle = b ? '#111' : '#3f4c47'; x.fillText(t, a + m, y + q * 0.64); y += q * 1.28 }
  const url = cv.toDataURL('image/png'); return { url, bytes: bytesOf(url), w, h }
}
async function remata(t, c, o, page, rect, k) {
  if (!S.tabs.includes(t)) return
  const path = await call('saveAs', { kind: 'pdf', name: (t.path ? t.path.replace(/\.[^.]+$/, '') : stem(t.name)) + ' firmado.pdf' }); if (!path) return
  if (S.tabs.some(x => x.path === path)) throw usr('Ese PDF está abierto. Guarda el firmado con otro nombre.')
  const png = rect ? (await sello(c, o, rect[2] - rect[0], rect[3] - rect[1])).bytes : null
  await busy('Firmando. Si Windows te pide la clave, escríbela', () => call('certSign', { huella: c.huella, path, id: t.id, de: t.path, limpio: !t.dirty, page, rect, png, k }))
  await app.openFiles([path]); toast(`Firmado: ${base(path)}. Envíalo tal cual: impreso, la firma no vale.`, { action: 'Abrir carpeta', fn: () => call('reveal', path), ms: 12000 })
}
/** hueco: { page, k, rect } si se firma en un sitio que ya trae el PDF */
export async function firmar(hueco) {
  await app.finish(); const t = S.cur; if (!t?.info) return
  if (S.mode === 'paginas') await app.mode('leer')
  const lista = el('div', { className: 'pickl certs', role: 'radiogroup', 'aria-label': 'Certificado' }), err = el('p', { className: 'err', hidden: true }), o = { ...gusta }; let certs = [], c = null, vivo = true
  const marca = (txt, k) => { const i = el('input', { type: 'checkbox', checked: o[k], onchange: () => { o[k] = i.checked; pinta() } }); return el('label', { className: 'ck' }, i, txt) }
  const ver = marca('Que se vea en la página', 'ver'), dib = marca('Con mi firma dibujada', 'dibujo'), nif = marca('Con mi NIF', 'nif'), ops = el('div', { className: 'cks', hidden: true }, hueco ? null : ver, S.sign ? dib : null, nif)
  const pinta = () => {
    for (const b of lista.querySelectorAll('[role=radio]')) { const si = b.c === c; b.classList.toggle('on', si); b.setAttribute('aria-checked', si) }
    ops.hidden = !c; dib.hidden = nif.hidden = !hueco && !o.ver; if (c && !c.nif) nif.hidden = true; const p = $('#modal footer .pri'); if (p) { p.disabled = !c; p.textContent = hueco || !o.ver ? 'Firmar' : 'Elegir el sitio' }
  }
  const busca = async () => {
    c = null; err.hidden = true; lista.replaceChildren(el('p', { className: 'none', textContent: 'Buscando tus certificados…' })); pinta()
    try { certs = await call('certs') } catch (e) { certs = null; lista.replaceChildren(); err.textContent = e.user ? e.message : 'No se han podido leer los certificados: ' + e.message; err.hidden = false } if (!vivo || !certs) return
    c = certs.find(x => x.vale && x.huella === gusta.huella) || certs.find(x => x.vale) || null
    lista.replaceChildren(...certs.map(x => { const b = el('button', { type: 'button', role: 'radio', disabled: !x.vale, html: ic('file-badge'), onclick: () => { c = x; pinta() } }, el('span', {}, el('b', { textContent: x.nombre }), el('small', { textContent: [x.de && 'En nombre de ' + x.de, x.emisor, x.vale ? 'caduca el ' + dia(x.caduca) : x.caduca < Date.now() ? 'caducó el ' + dia(x.caduca) : 'todavía no vale'].filter(Boolean).join(' · ') }))); b.c = x; return b }),
      ...(c ? [] : [el('p', { className: 'none', textContent: certs.length ? 'Ninguno de tus certificados vale ahora mismo. Renuévalo y vuelve a mirar.' : 'No hay ningún certificado en este Windows. Si lo tienes en un archivo .p12 o .pfx, ábrelo con doble clic para instalarlo. Si es el DNI electrónico, mételo en el lector.' }), el('div', {}, el('button', { type: 'button', className: 'btn', html: ic('refresh-cw') + 'Volver a mirar', onclick: busca }))]))
    pinta()
  }
  modal({ title: 'Firmar con certificado', width: 540, onclose: () => { vivo = false }, body: el('div', {}, el('p', { textContent: 'Tu PDF no cambia: el firmado se guarda aparte.' + (t.info.clave ? ' El firmado no llevará la contraseña que tiene este.' : '') }), lista, ops, err),
    buttons: [{ label: 'Cancelar' }, { label: 'Elegir el sitio', cls: 'pri', fn: async close => {
      if (!c) return; const x = c; gusta = { ...o, huella: x.huella }; close()
      try {
        if (hueco) return await remata(t, x, o, hueco.page, hueco.rect, hueco.k)
        if (!o.ver) return await remata(t, x, o, 0)
        app.colocar(await sello(x, o, 200, 62), 200, (i, r) => remata(t, x, o, i, r), 'Firmar aquí'); toast('Arrastra el recuadro a su sitio, o pincha donde lo quieras. También en otra página.', { ms: 7000 })
      } catch (e) { fail(e) }
    } }] })
  await busca()
}
