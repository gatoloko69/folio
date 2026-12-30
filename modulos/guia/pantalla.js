/* Ayuda: una ventana con la lista a la izquierda y, a la derecha, el vídeo o lo nuevo. Un vídeo solo está en memoria mientras se ve */
const PARTES = [['folio', 'Para empezar'], ['word', 'Word'], ['excel', 'Excel'], ['pdf', 'PDF'], ['dia', 'Mi día'], ['imagenes', 'Imágenes'], ['capturas', 'Capturas'], ['renacer', 'Renacer'], ['pulso', 'Pulso']]
export async function abrir(f) {
  const { el, ic, caja, sistema } = f, bien = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(f.error), corta = v => v.replace(/\.0$/, ''), foto = v => `folio://app/modulos/guia/videos/${v.id}.jpg`
  const E = await sistema('estado'), V = E.videos, N = E.novedades, vistos = new Set(E.vistos), nuevas = new Set(E.nuevas), dura = s => `${Math.round(s)} segundos`
  let quita = () => {}, turno = 0, puesto = null

  const pes = { videos: el('button', { textContent: 'Vídeos', onclick: () => videos() }), novedades: el('button', { textContent: 'Novedades', onclick: () => novedades() }) }
  const lista = el('nav', { className: 'lis' }), lado = el('div', { className: 'lad' })
  caja.append(el('div', { className: 'gui' }, el('div', { className: 'izq' }, el('div', { className: 'seg2 full' }, pes.videos, pes.novedades), lista), lado))
  const pon = (...hijos) => { quita(); quita = () => {}; turno++; lado.replaceChildren(...hijos.filter(Boolean)); lado.scrollTop = 0 }
  const pestana = k => { for (const [n, b] of Object.entries(pes)) { b.classList.toggle('on', n === k); b.setAttribute('aria-pressed', n === k) } lista.setAttribute('aria-label', k === 'videos' ? 'Vídeos' : 'Versiones') }
  const marca = x => { puesto = x; for (const b of lista.querySelectorAll('button')) { b.classList.toggle('on', b.x === x); b.toggleAttribute('aria-current', b.x === x) } lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' }) }
  const cuanto = v => [el('span', { textContent: dura(v.dura) }), vistos.has(v.id) ? el('span', { className: 'vis', title: 'Visto', role: 'img', 'aria-label': 'Visto', html: ic('check') }) : null]

  function fila(v) {
    const b = el('button', { className: 'fil', onclick: bien(() => ver(v, true)) }, el('img', { src: foto(v), alt: '', draggable: false }), el('span', {}, el('b', { textContent: v.titulo }), el('small', {}, ...cuanto(v)))); b.x = v; return b
  }
  /** La lista entera, por partes. Con una parte, se queda delante la suya */
  function videos(parte, v = V.find(v => v.parte === parte) || V.find(v => v.id.startsWith(parte + '-')) || V[0], juega = false) {
    pestana('videos'); lista.replaceChildren(...PARTES.filter(([id]) => V.some(v => v.parte === id)).map(([id, t]) => { const s = el('section', {}, el('h3', { textContent: t }), ...V.filter(v => v.parte === id).map(fila)); s.dataset.parte = id; return s }))
    if (!v) { marca(null); return pon(el('p', { textContent: 'Aún no hay vídeos.' })) }
    const s = lista.querySelector(`[data-parte="${v.parte}"]`); lista.scrollTop = s.offsetTop; return ver(v, juega)
  }

  function novedades(n = N[0]) {
    pestana('novedades'); lista.replaceChildren(...N.map(n => { const b = el('button', { className: 'fil ver', onclick: () => version(n) }, el('b', { textContent: 'Folio ' + corta(n.version) }), nuevas.has(n.version) ? el('span', { className: 'nue', textContent: 'Nuevo' }) : null); b.x = n; return b }))
    lista.scrollTop = 0; sistema('enterado').catch(f.error); if (n) version(n); else pon(el('p', { textContent: 'Aún no hay novedades.' }))
  }
  function version(n) {
    const mios = V.filter(v => v.desde === n.version); marca(n)
    pon(el('h3', { textContent: 'Folio ' + corta(n.version) + (n.version === E.version ? ', la que tienes' : '') }), el('ul', {}, ...n.puntos.map(t => el('li', { textContent: t }))),
      mios.length ? el('div', { className: 'nvs' }, ...mios.map(v => el('button', { className: 'btn', html: ic('circle-play'), onclick: bien(() => videos(v.parte, v, true)) }, 'Ver el vídeo: ' + v.titulo))) : null)
  }

  async function ver(v, juega) {
    const sig = V[V.indexOf(v) + 1], video = el('video', { muted: true, playsInline: true, disablePictureInPicture: true, tabIndex: -1, poster: foto(v) }), dice = el('p', { className: 'dic', role: 'status' }), va = el('input', { type: 'range', min: 0, max: v.dura, step: 0.05, value: 0, 'aria-label': 'Por dónde va el vídeo' })
    const bot = el('button', { className: 'jue' }), fin = el('div', { className: 'fin', hidden: true }), gran = el('button', { className: 'gra', title: 'Ver el vídeo', 'aria-label': 'Ver el vídeo', html: ic('play') })
    let paso = -1, reloj = 0, url
    const seguir = async () => { if (!url && !await carga()) return; await video.play().catch(() => {}) }, alterna = bien(() => { if (video.ended) { video.currentTime = 0; return seguir() } if (video.paused) return seguir(); video.pause() })
    const pinta = () => {
      const n = v.pasos.findLastIndex(p => p.t <= video.currentTime + 0.02); va.value = video.currentTime; va.style.setProperty('--va', video.currentTime / v.dura * 100 + '%')
      if (n !== paso) { paso = n; dice.textContent = v.pasos[n]?.texto || '' }
      const t = video.ended ? 'Ver otra vez' : video.paused ? 'Seguir' : 'Parar'; if (bot.title !== t) { bot.title = t; bot.setAttribute('aria-label', t); bot.innerHTML = ic(video.ended ? 'rotate-ccw' : video.paused ? 'play' : 'pause') }
      fin.hidden = !video.ended; gran.hidden = !!url
    }
    fin.append(el('button', { className: 'btn', html: ic('rotate-ccw'), onclick: alterna }, 'Ver otra vez'), sig ? el('button', { className: 'btn pri', onclick: bien(() => ver(sig, true)) }, 'Siguiente: ' + sig.titulo) : el('button', { className: 'btn pri', textContent: 'Cerrar', onclick: () => f.cerrar() }))
    for (const e of ['timeupdate', 'play', 'pause', 'ended', 'seeked']) video['on' + e] = pinta
    gran.onclick = bot.onclick = video.onclick = alterna; va.oninput = bien(async () => { const t = +va.value; if (!url && !await carga()) return; video.currentTime = t; pinta() })
    pon(el('div', { className: 'mar' }, video, gran, fin), el('div', { className: 'man' }, bot, va), el('h3', { textContent: v.titulo }), dice); marca(v)
    const yo = turno, cada = () => { if (!caja.isConnected) return cerrar(); pinta(); reloj = requestAnimationFrame(cada) }
    async function carga() {
      const r = await fetch(`folio://app/modulos/guia/videos/${v.id}.webm`), b = await r.blob(); if (yo !== turno) return false; if (!r.ok) throw new Error('Falta este vídeo.')
      url ||= URL.createObjectURL(new Blob([b], { type: 'video/webm' })); if (!video.src) { video.src = url; cada() }
      if (!vistos.has(v.id)) { vistos.add(v.id); lista.querySelector('.on small')?.replaceChildren(...cuanto(v).filter(Boolean)); sistema('visto', v.id).catch(f.error) } return true
    }
    quita = () => { cancelAnimationFrame(reloj); video.pause(); video.removeAttribute('src'); video.load(); if (url) URL.revokeObjectURL(url) }
    pinta(); if (juega) { bot.focus(); await seguir() }
  }

  const teclas = e => { if (e.key !== ' ' || e.ctrlKey || e.altKey || !caja.isConnected || e.target.matches('button,input')) return; const b = lado.querySelector('.jue'); if (b) { e.preventDefault(); b.click() } }
  addEventListener('keydown', teclas); const cerrar = () => { quita(); quita = () => {}; turno++; removeEventListener('keydown', teclas) }
  return {
    /** «sobre:excel» empieza por los vídeos de lo que se tenga delante. Sin nada, desde la tira del inicio, toca la bienvenida o lo nuevo */
    accion: k => {
      const de = /^sobre:(.*)/.exec(k)?.[1]; if (k === 'novedades') return novedades(); if (k) return videos(de)
      if (E.bienvenida && V.length) { E.bienvenida = false; sistema('bienvenido').catch(f.error); return videos('folio', V[0], true) }
      return nuevas.size || !V.length ? novedades() : videos()
    },
    cerrar
  }
}
