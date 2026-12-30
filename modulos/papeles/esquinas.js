/* La foto entera con cuatro puntos para decir dónde está el papel, y una lupa para afinar */
const NOM = ['arriba a la izquierda', 'arriba a la derecha', 'abajo a la derecha', 'abajo a la izquierda'], NS = 'http://www.w3.org/2000/svg', FLECHA = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, lim = v => Math.max(0, Math.min(1, v)), L = 260
export function esquinas({ el, h, valen, cambia }) {
  const q = h.esquinas.map(p => [...p]), foto = el('img', { src: h.vista, alt: 'La foto entera', draggable: false }), marco = el('div', { className: 'pmar' }), lupa = el('canvas', { className: 'plup', width: L, height: L, hidden: true })
  const svg = document.createElementNS(NS, 'svg'), linea = document.createElementNS(NS, 'path'); svg.setAttribute('viewBox', '0 0 1 1'); svg.setAttribute('preserveAspectRatio', 'none'); svg.append(linea)
  const dibuja = () => { linea.setAttribute('d', 'M0 0H1V1H0ZM' + q.map(p => p.join(' ')).join('L') + 'Z'); puntos.forEach((b, i) => { b.style.left = q[i][0] * 100 + '%'; b.style.top = q[i][1] * 100 + '%' }) }
  /** La lupa se pone en el otro lado, para no tapar la esquina que se mueve */
  const mira = i => {
    const x = lupa.getContext('2d'), [a, b] = q[i], W = foto.naturalWidth, H = foto.naturalHeight, r = Math.max(W, H) / 16, m = L / 2; lupa.hidden = false; lupa.classList.toggle('der', a < 0.5); x.fillStyle = '#222'; x.fillRect(0, 0, L, L); x.drawImage(foto, a * W - r, b * H - r, 2 * r, 2 * r, 0, 0, L, L)
    for (const [c, g] of [['#000000aa', 5], ['#fff', 2]]) { x.strokeStyle = c; x.lineWidth = g; x.beginPath(); x.moveTo(m, m - 25); x.lineTo(m, m + 25); x.moveTo(m - 25, m); x.lineTo(m + 25, m); x.stroke() }
  }
  const pon = (i, x, y) => { const antes = q[i]; q[i] = [lim(x), lim(y)]; if (!valen(q)) q[i] = antes; dibuja(); mira(i) }
  let ultimo = JSON.stringify(q); const suelta = () => { lupa.hidden = true; const t = JSON.stringify(q); if (t !== ultimo) { ultimo = t; cambia(JSON.parse(t)) } }
  const puntos = q.map((_, i) => {
    let va = null; const dentro = e => { const c = marco.getBoundingClientRect(); return [(e.clientX - c.left) / c.width, (e.clientY - c.top) / c.height] }, fin = () => { if (va) { va = null; suelta() } }
    return el('button', { type: 'button', className: 'ppun', 'aria-label': `Esquina de ${NOM[i]}`, title: 'Arrástrala hasta la esquina del papel. También con las flechas',
      onpointerdown: e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = dentro(e); va = [x - q[i][0], y - q[i][1]]; mira(i) }, onpointermove: e => { if (!va) return; const [x, y] = dentro(e); pon(i, x - va[0], y - va[1]) }, onpointerup: fin, onpointercancel: fin,
      onkeydown: e => { const d = FLECHA[e.key]; if (!d) return; e.preventDefault(); const k = e.shiftKey ? 10 : 1; pon(i, q[i][0] + d[0] * k / foto.naturalWidth, q[i][1] + d[1] * k / foto.naturalHeight) }, onkeyup: e => { if (FLECHA[e.key]) suelta() } })
  })
  marco.append(foto, svg, ...puntos, lupa); dibuja(); return marco
}
