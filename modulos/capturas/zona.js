/* La pantalla congelada: se arrastra para elegir un trozo */
import { lienzoDe } from './mini.js'
export async function abrir(f) {
  const { el, caja, sistema } = f, k = f.archivos[0], seguro = fn => () => Promise.resolve().then(fn).catch(e => { f.error(e); setTimeout(() => sistema('dejar'), 2500) })
  document.title = 'Captura'; const c = lienzoDe(await sistema('pantalla', k)), hueco = el('div', { className: 'zhu', hidden: true }), mide = el('span', { className: 'zme' }), ayuda = el('p', { className: 'zay', html: 'Arrastra para elegir un trozo <kbd>Intro</kbd> toda la pantalla <kbd>Esc</kbd> salir' }), velo = el('div', { className: 'zve' })
  hueco.append(mide); caja.classList.add('zona'); caja.append(c, velo, hueco, ayuda)
  let a = null, r = null, hecho = false; const W = () => innerWidth, H = () => innerHeight, una = fn => { if (hecho) return; hecho = true; seguro(fn)() }, lim = (v, m) => Math.max(0, Math.min(m, v))
  const pinta = () => { hueco.hidden = !r; velo.hidden = !!r; ayuda.hidden = !!a; if (!r) return; Object.assign(hueco.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); mide.textContent = `${Math.round(r.w / W() * c.width)} × ${Math.round(r.h / H() * c.height)}`; mide.classList.toggle('den', r.y + r.h > H() - 34) }
  caja.onpointerdown = e => { if (e.button === 2) return una(() => sistema('dejar')); if (e.button) return; caja.setPointerCapture(e.pointerId); a = [e.clientX, e.clientY]; r = null; pinta() }
  caja.onpointermove = e => { if (!a) return; const x = lim(e.clientX, W()), y = lim(e.clientY, H()); r = { x: Math.min(a[0], x), y: Math.min(a[1], y), w: Math.abs(x - a[0]), h: Math.abs(y - a[1]) }; pinta() }
  caja.onpointerup = () => { if (!a) return; a = null; if (r && r.w >= 6 && r.h >= 6) { const q = r; return una(() => sistema('elegir', { k, x: q.x / W(), y: q.y / H(), w: q.w / W(), h: q.h / H() })) } r = null; pinta() } // un clic suelto no hace nada
  caja.onpointercancel = () => { a = r = null; pinta() }
  document.oncontextmenu = e => e.preventDefault()
  document.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); una(() => sistema('dejar')) } else if (e.key === 'Enter') { e.preventDefault(); una(() => sistema('entera')) } }
  await sistema('asoma', k); await new Promise(ok => { requestAnimationFrame(() => requestAnimationFrame(ok)); setTimeout(ok, 250) }); await sistema('lista', k)
}
