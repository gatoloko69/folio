/* Ayuda: vídeos cortos de cada parte y las novedades. Un vídeo solo está en memoria mientras se ve */
/* En este orden las filas quedan llenas en una ventana normal, que es de cuatro columnas */
const PARTES = [['folio', 'Para empezar'], ['word', 'Word'], ['papeles', 'Papeles'], ['excel', 'Excel'], ['imagenes', 'Imágenes'], ['pdf', 'PDF'], ['dia', 'Mi día'], ['capturas', 'Capturas'], ['renacer', 'Renacer'], ['pulso', 'Pulso']]
export async function abrir(f) {
  const { el, ic, caja, sistema } = f, bien = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(f.error), corta = v => v.replace(/\.0$/, '')
  const E = await sistema('estado'), V = E.videos, vistos = new Set(E.vistos), nuevas = new Set(E.nuevas), dura = s => s < 60 ? `${Math.round(s)} segundos` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`
  let vista = '', todas = false, solo = '', quita = () => {}, turno = 0

  const pon = (k, ...hijos) => { quita(); quita = () => {}; turno++; vista = k; caja.replaceChildren(...hijos); caja.scrollTop = 0; barra() }
  const barra = () => f.barra([{ icono: 'circle-play', texto: 'Vídeos', activo: vista === 'videos', pulsar: () => lista() }, { icono: 'sparkles', texto: 'Novedades', activo: vista === 'novedades', pulsar: novedades }])

  const ficha = v => el('button', { className: 'vd', onclick: bien(() => ver(v)) },
    el('span', { className: 'por' }, el('img', { src: `folio://app/modulos/guia/videos/${v.id}.jpg`, alt: '', draggable: false }), el('span', { className: 'pl', html: ic('play') })),
    el('b', { textContent: v.titulo }), el('small', { html: vistos.has(v.id) ? ic('check') : '' }, dura(v.dura) + (vistos.has(v.id) ? ', visto' : '')))
  /** Los vídeos por partes de Folio; con una parte, solo los suyos */
  function lista(parte = '') {
    solo = parte; const hay = PARTES.filter(([id]) => (!parte || id === parte) && V.some(v => v.parte === id)), nombre = parte && hay[0]?.[1]
    pon('videos', el('div', { className: 'gui' }, el('div', { className: 'cabv' }, nombre ? el('button', { className: 'btn', html: ic('arrow-left'), onclick: () => lista() }, 'Todos los vídeos') : null, el('h1', { textContent: nombre ? 'Vídeos de ' + nombre : 'Cómo se usa Folio' })),
      nombre ? null : el('p', { className: 'gsu', textContent: 'Un vídeo corto y sin sonido para cada cosa. Lo que pasa se cuenta debajo, y puedes ir a tu ritmo.' }),
      el('div', { className: 'ptes' }, ...hay.map(([id, t]) => { const l = V.filter(v => v.parte === id); return el('section', { className: 'pte n' + Math.min(l.length, 4) }, nombre ? null : el('h2', { textContent: t }), ...l.map(ficha)) })),
      V.length ? null : el('p', { textContent: 'Aún no hay vídeos.' })))
  }

  function novedades() {
    const l = todas ? E.novedades : E.novedades.filter((n, i) => i < 3 || nuevas.has(n.version))
    pon('novedades', el('div', { className: 'gui est' }, el('h1', { textContent: 'Novedades' }), el('p', { className: 'gsu', textContent: `Tienes Folio ${corta(E.version)}.` }),
      ...l.map(n => { const mios = V.filter(v => v.desde === n.version); return el('section', { className: 'panel nov' }, el('h2', {}, 'Folio ' + corta(n.version), nuevas.has(n.version) ? el('span', { className: 'nue', textContent: 'Nuevo' }) : null), el('ul', {}, ...n.puntos.map(t => el('li', { textContent: t }))),
        mios.length ? el('div', { className: 'nvs' }, ...mios.map(v => el('button', { className: 'btn', html: ic('circle-play'), onclick: bien(() => ver(v)) }, 'Ver el vídeo: ' + v.titulo))) : null) }),
      l.length < E.novedades.length ? el('button', { className: 'btn', textContent: 'Ver las anteriores', onclick: () => { todas = true; const y = caja.scrollTop; novedades(); caja.scrollTop = y } }) : null))
    sistema('enterado').catch(f.error)
  }

  async function ver(v) {
    const i = V.indexOf(v), sig = V[i + 1], video = el('video', { muted: true, playsInline: true, disablePictureInPicture: true, tabIndex: -1 }), dice = el('p', { className: 'dic', role: 'status' }), va = el('input', { type: 'range', min: 0, max: v.dura, step: 0.05, value: 0, 'aria-label': 'Por dónde va el vídeo' })
    const juega = el('button', { className: 'jue' }), pasos = el('ol', {}, ...v.pasos.map((p, n) => el('li', {}, el('button', { textContent: p.texto, onclick: () => { video.currentTime = p.t + 0.01; seguir() } })))), fin = el('div', { className: 'fin', hidden: true })
    const seguir = () => video.play().catch(() => {}), alterna = () => { if (video.ended) { video.currentTime = 0; seguir() } else video.paused ? seguir() : video.pause() }
    let paso = -1; const pinta = () => {
      const n = v.pasos.findLastIndex(p => p.t <= video.currentTime + 0.02); va.value = video.currentTime; va.style.setProperty('--va', video.currentTime / v.dura * 100 + '%')
      if (n !== paso) { paso = n; dice.textContent = v.pasos[n]?.texto || ''; [...pasos.children].forEach((x, k) => { x.classList.toggle('on', k === n); x.firstChild.toggleAttribute('aria-current', k === n) }) }
      const t = video.ended ? 'Ver otra vez' : video.paused ? 'Seguir' : 'Parar'; if (juega.title !== t) { juega.title = t; juega.setAttribute('aria-label', t); juega.innerHTML = ic(video.ended ? 'rotate-ccw' : video.paused ? 'play' : 'pause') }
      fin.hidden = !video.ended
    }
    fin.append(el('button', { className: 'btn', html: ic('rotate-ccw'), onclick: alterna }, 'Ver otra vez'), sig ? el('button', { className: 'btn pri', onclick: bien(() => ver(sig)) }, 'Siguiente: ' + sig.titulo) : el('button', { className: 'btn pri', textContent: 'Ir al inicio', onclick: () => f.inicio() }))
    for (const e of ['timeupdate', 'play', 'pause', 'ended', 'seeked']) video['on' + e] = pinta
    juega.onclick = video.onclick = alterna; va.oninput = () => { video.currentTime = +va.value; pinta() }
    pon('ver', el('div', { className: 'gui' }, el('div', { className: 'cabv' }, el('button', { className: 'btn', html: ic('arrow-left'), onclick: () => lista(solo) }, 'Volver a los vídeos'), el('h1', { textContent: v.titulo })),
      el('div', { className: 'vis' }, el('div', { className: 'pan' }, el('div', { className: 'mar' }, video, fin), el('div', { className: 'man' }, juega, va), dice), el('nav', { className: 'pas', 'aria-label': 'Pasos del vídeo' }, el('h2', { textContent: 'Paso a paso' }), pasos))))
    const yo = turno; let url, reloj = 0; const cada = () => { pinta(); reloj = requestAnimationFrame(cada) }
    quita = () => { cancelAnimationFrame(reloj); video.pause(); video.removeAttribute('src'); video.load(); if (url) URL.revokeObjectURL(url) }
    pinta(); const r = await fetch(`folio://app/modulos/guia/videos/${v.id}.webm`), b = await r.blob(); if (yo !== turno) return; if (!r.ok) throw new Error('Falta este vídeo.')
    url = URL.createObjectURL(new Blob([b], { type: 'video/webm' })); video.src = url; await seguir(); if (yo !== turno) return; cada(); juega.focus()
    vistos.add(v.id); await sistema('visto', v.id)
  }

  const teclas = e => { if (vista !== 'ver' || !caja.offsetParent || e.ctrlKey || e.altKey || e.target.matches('button,input') || !document.querySelector('#modal').hidden) return; if (e.key === ' ') { e.preventDefault(); caja.querySelector('.jue').click() } else if (e.key === 'Escape') lista(solo) }
  addEventListener('keydown', teclas)
  /* al irse a otra pestaña, el vídeo se para */
  const ojo = new IntersectionObserver(l => { if (!l.at(-1).isIntersecting) caja.querySelector('video')?.pause() }); ojo.observe(caja)

  /* Al abrir sin pedir nada concreto (desde la tira del inicio), lo que toque: la bienvenida o lo nuevo */
  setTimeout(bien(async () => { if (vista) return; if (E.bienvenida && V.length) { await sistema('bienvenido'); return ver(V[0]) } if (nuevas.size || !V.length) return novedades(); lista() }))
  return {
    /** «sobre:excel» enseña los vídeos de lo que se tenga delante; si no los hay, todos */
    accion: k => { const de = /^sobre:(.*)/.exec(k)?.[1]; if (k === 'novedades') return novedades(); if (de === undefined) return lista(); return lista(V.some(v => v.parte === de) ? de : '') },
    cerrar: () => { quita(); removeEventListener('keydown', teclas); ojo.disconnect() }
  }
}
