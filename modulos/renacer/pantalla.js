/* Tres partes: la copia, la lista y recuperar. Las órdenes largas avisan con el evento «avance» */
const FOLIO = '@folio'
const bajo = (p, dir) => p !== dir && p.startsWith(/[\\/]$/.test(dir) ? dir : dir + (dir.includes('\\') ? '\\' : '/'))
const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d }), son = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`
const pesa = b => b >= 1e9 ? num(b / 1e9, 1) + ' GB' : b >= 1e6 ? num(b / 1e6) + ' MB' : b ? num(Math.max(1, b / 1e3)) + ' KB' : '0 KB'
const cuando = f => new Date(f).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export async function abrir(f) {
  const { el, ic, esc, caja, sistema, toast } = f, d = await sistema('inicio')
  let { marcas, destino, modo, anadidas } = d, ultima = d.ultima, vista = 'copia', cuenta = null, contando = false, info = null, marcha = null, final = null, vivo = true, reloj, visto = null, traida = null
  const seguro = fn => (...a) => Promise.resolve(fn(...a)).catch(f.error)
  const boton = (texto, icono, pulsar, clase = '', mas = {}) => el('button', { className: 'btn ' + clase, html: (icono ? ic(icono) : '') + `<span>${esc(texto)}</span>`, onclick: seguro(pulsar), ...mas })
  const nota = (texto, clase = '', icono = 'triangle-alert') => el('p', { className: 'avi ' + clase, html: ic(icono) + `<span>${esc(texto)}</span>` })
  const recuerda = () => sistema('recordar', { marcas, destino, modo, anadidas: anadidas.map(a => a.ruta) })

  /* ---------- elegir ---------- */
  const hereda = p => { let k = null; for (const m of Object.keys(marcas)) if ((m === p || bajo(p, m)) && (k === null || m.length > k.length)) k = m; return k === null ? false : marcas[k] }
  const estado = p => { const s = hereda(p); return Object.keys(marcas).some(m => bajo(m, p) && marcas[m] !== s) ? 'medio' : s }
  const cambia = p => {
    const si = estado(p) !== true; for (const m of Object.keys(marcas)) if (m === p || bajo(m, p)) delete marcas[m]
    if (hereda(p) !== si) marcas[p] = si; final = null; pinta(); contar(); recuerda().catch(f.error)
  }
  const pinta = () => { for (const c of caja.querySelectorAll('.fila input')) { const s = estado(c.dataset.p); c.checked = s === true; c.indeterminate = s === 'medio' } }
  const fila = (x, { dir, icono, nivel = 0, extra } = {}) => {
    const c = el('input', { type: 'checkbox', onchange: () => cambia(x.ruta), disabled: !!x.falta }); c.dataset.p = x.ruta
    const flecha = el('button', { className: 'abre', title: 'Ver lo que hay dentro', 'aria-label': 'Ver lo que hay en ' + x.nombre, 'aria-expanded': 'false', html: ic('chevron-right'), hidden: !dir || !!x.falta })
    const linea = el('div', { className: 'fila', style: { paddingLeft: nivel * 22 + 'px' } }, dir ? flecha : el('i', { className: 'abre' }), el('label', {}, c, el('span', { className: 'ico', html: ic(icono || (dir ? 'folder' : 'file')) }), el('span', { className: 'nom', textContent: x.nombre, title: x.ruta === FOLIO ? '' : x.ruta }), el('small', { textContent: extra || (x.falta ? 'No está enchufada' : x.bytes !== undefined ? pesa(x.bytes) : '') })))
    if (!dir) return linea
    const dentro = el('div', { hidden: true }); let cargado = false
    flecha.onclick = seguro(async () => {
      const ab = dentro.hidden; dentro.hidden = !ab; flecha.setAttribute('aria-expanded', String(ab)); if (!ab || cargado) return; cargado = true
      let h; try { h = await sistema('hijos', x.ruta) } catch { cargado = false; dentro.replaceChildren(el('p', { className: 'vac', style: { paddingLeft: nivel * 22 + 52 + 'px' }, textContent: 'Windows no deja abrir esta carpeta.' })); return }
      const todo = [...h.carpetas.map(y => [y, true]), ...h.archivos.map(y => [y, false])]; let n = 0
      const mas = () => { const l = todo.slice(n, n += 200).map(([y, di]) => fila(y, { dir: di, nivel: nivel + 1 })); if (n < todo.length) l.push(el('button', { className: 'lnk mas', textContent: `Ver más (quedan ${num(todo.length - n)})`, onclick: e => { e.target.remove(); mas() } })); dentro.append(...l); pinta() }
      dentro.replaceChildren(); if (todo.length) mas(); else dentro.append(el('p', { className: 'vac', style: { paddingLeft: nivel * 22 + 52 + 'px' }, textContent: 'Está vacía.' }))
    })
    return el('div', {}, linea, dentro)
  }
  const contar = () => { contando = true; lado(); clearTimeout(reloj); reloj = setTimeout(async () => { try { const r = await sistema('calcular', marcas); if (!r || !vivo) return; cuenta = r; contando = false; lado() } catch (e) { contando = false; f.error(e) } }, 250) }
  const arbol = () => {
    const zona = (t, ...x) => [el('h3', { textContent: t }), ...x]
    const p = el('section', { className: 'panel elige' }, el('h1', { textContent: 'Qué quieres conservar' }), el('p', { className: 'sub', textContent: 'Marca carpetas enteras o ábrelas con la flecha y elige solo una parte.' }),
      ...zona('Tus carpetas', ...d.principales.map(x => fila(x, { dir: true }))),
      ...(d.otras.length ? zona('Otras carpetas tuyas', ...d.otras.map(x => fila(x, { dir: true }))) : []),
      ...(anadidas.length ? zona('Añadidas', ...anadidas.map(x => { const n = fila(x, { dir: true }); n.firstChild.append(el('button', { className: 'mini', title: 'Quitar de esta lista', 'aria-label': 'Quitar ' + x.nombre, html: ic('x'), onclick: seguro(async () => { anadidas = anadidas.filter(a => a !== x); for (const m of Object.keys(marcas)) if (m === x.ruta || bajo(m, x.ruta)) delete marcas[m]; await recuerda(); ver(); contar() }) })); return n })) : []),
      ...zona('Programa', fila({ ruta: FOLIO, nombre: 'Ajustes de Folio' }, { icono: 'settings-2', extra: 'Temas, firma, plantillas y recetas' })),
      boton('Añadir otra carpeta', 'folder-plus', async () => { const r = await sistema('elegirOtra'); if (!r) return; if (![...d.principales, ...d.otras, ...anadidas].some(x => x.ruta === r)) anadidas.push({ ruta: r, nombre: f.base(r) || r }); if (estado(r) !== true) { for (const m of Object.keys(marcas)) if (bajo(m, r)) delete marcas[m]; marcas[r] = true } await recuerda(); ver(); contar() }, 'otra'))
    return p
  }

  /* ---------- destino y copia ---------- */
  const panel = el('section', { className: 'panel lado' })
  const ponDestino = async ruta => { info = await sistema('mirarDestino', ruta); destino = info.base; final = null; if (!info.copias.length) modo = 'nueva'; await recuerda(); lado() }
  const eligeDestino = async () => {
    const l = await f.busy('Buscando discos…', () => sistema('discos')); if (!l.length) { const r = await sistema('elegirDestino'); return r && ponDestino(r) }
    const cierra = f.modal({ title: '¿Dónde guardo la copia?', width: 480, body: el('div', { className: 'renacer-discos' }, ...l.map(x => el('button', { className: 'btn', html: ic(x.usb ? 'usb' : 'hard-drive') + `<span><b>${esc(x.nombre)} (${esc(x.ruta.slice(0, 2))})</b><small>${pesa(x.libre)} libres de ${pesa(x.total)}${x.fat32 ? '. No admite archivos de más de 4 GB' : ''}</small></span>`, onclick: seguro(() => { cierra(); return ponDestino(x.ruta) }) }))), buttons: [{ label: 'Elegir una carpeta', fn: c => { c(); sistema('elegirDestino').then(r => r && ponDestino(r)).catch(f.error) } }, { label: 'Cancelar' }] })
  }
  const opcion = (v, t, txt) => el('label', { className: 'opc' }, el('input', { type: 'radio', name: 'renacer-modo', checked: modo === v, onchange: () => { modo = v; recuerda().catch(f.error); lado() } }), el('span', {}, el('b', { textContent: t }), el('small', { textContent: txt })))
  const barraDe = () => {
    const a = marcha.a || {}, pc = a.de ? Math.min(100, a.bytes / a.de * 100) : 0, seg = (Date.now() - marcha.desde) / 1000, queda = pc > 3 && seg > 4 ? seg / pc * (100 - pc) : 0
    const t = a.fase === 'mirando' || !a.fase ? 'Mirando qué hay que copiar…' : a.fase === 'comprobando' ? 'Comprobando la copia' : 'Copiando'
    return [el('h2', { textContent: t }), el('div', { className: 'pro', role: 'progressbar', 'aria-label': t, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(pc) }, el('i', { style: { width: pc + '%' } })),
      el('p', { className: 'cif', textContent: a.total ? `${num(Math.floor(pc))} % · ${num(a.hechos)} de ${son(a.total, 'archivo', 'archivos')}${queda ? ` · ${queda < 60 ? 'menos de un minuto' : `unos ${son(Math.round(queda / 60), 'minuto', 'minutos')}`}` : ''}` : a.hechos ? son(a.hechos, 'archivo', 'archivos') : '' }),
      el('p', { className: 'ruta', textContent: a.archivo ? a.archivo.replace(/^Archivos\//, '') : '' }), nota('No desenchufes el USB. Si cierras Renacer, se para.', 'suave', 'usb'), boton(marcha.para ? 'Parando…' : 'Parar', 'square', () => { marcha.para = true; lado(); return sistema('parar') }, '', { disabled: !!marcha.para })]
  }
  const fallos = l => el('details', { className: 'fal' }, el('summary', { textContent: `Ver ${l.length === 1 ? 'el archivo con problemas' : `los ${num(l.length)} archivos con problemas`}` }), el('ul', {}, ...l.slice(0, 200).map(x => el('li', {}, el('b', { textContent: f.base(x.ruta), title: x.ruta }), el('small', { textContent: x.motivo })))), l.length > 200 ? el('p', { textContent: `Y ${num(l.length - 200)} más.` }) : null)
  const FIN = { parada: 'Has parado la copia.', desconectado: 'El USB se ha desconectado.', lleno: 'El USB se ha llenado.', usb: 'El USB está dando fallos seguidos. Prueba con otro.' }
  const resultado = r => {
    const bien = r.estado === 'completa', l = r.fallos
    return el('div', { className: 'fin ' + (bien ? 'bien' : 'mal') }, el('h2', { html: ic(bien ? 'circle-check' : 'triangle-alert') + `<span>${bien ? 'Copia terminada' : r.fin ? 'La copia está a medias' : 'Copia terminada, con fallos'}</span>` }),
      el('p', { textContent: r.fin ? `${FIN[r.fin]} ${son(r.pendientes, 'archivo se ha quedado', 'archivos se han quedado')} sin copiar. Puedes seguir donde estaba.` : `${son(r.copiados, 'archivo copiado y comprobado', 'archivos copiados y comprobados')}${r.iguales ? `, y ${num(r.iguales)} que ya estaban` : ''}.` }), l.length ? fallos(l) : null,
      bien ? el('p', { className: 'sub', textContent: 'Ahora desenchufa el USB, vuelve a enchufarlo y comprueba la copia: es la prueba buena.' }) : null)
  }
  const copia = async () => {
    marcha = { desde: Date.now() }; final = null; lado(); let r
    try { r = await sistema('copiar', { marcas, destino, modo }); if (r.parado) { toast('Copia parada antes de empezar'); return } final = r; ultima = r; if (r.fin) modo = 'actualizar' } finally { marcha = null; if (vivo) { info = await sistema('mirarDestino', destino).catch(() => null); lado() } }
    toast(r.estado === 'completa' ? 'Copia terminada' : 'La copia ha terminado con avisos', { bad: r.estado !== 'completa' })
  }
  const comprueba = async dir => {
    marcha = { desde: Date.now(), a: { fase: 'comprobando' } }; final = null; vista = 'copia'; ver(); let r
    try { r = await sistema('comprobar', dir) } finally { marcha = null; if (vivo) { if (destino) info = await sistema('mirarDestino', destino).catch(() => null); lado() } }
    if (r.parado) return toast('Comprobación parada')
    if (r.mal.length) f.modal({ title: r.mal.length === 1 ? 'Hay un archivo dañado' : `Hay ${num(r.mal.length)} archivos dañados`, body: el('div', { className: 'renacer-mal' }, el('p', { textContent: 'Pulsa «Actualizar la última» y Renacer los copiará otra vez. Si vuelve a pasar, cambia de USB.' }), fallos(r.mal)), buttons: [{ label: 'Entendido', cls: 'pri' }], width: 480 })
    else toast(`Copia comprobada: ${son(r.total, 'archivo está bien', 'archivos están bien')}`)
  }
  function lado() {
    if (!vivo) return; if (marcha) return panel.replaceChildren(...barraDe())
    const c = info && !info.falta ? info.copias[0] : null, act = modo === 'actualizar' && c, nada = !Object.values(marcas).some(Boolean), justo = info && cuenta && !act && cuenta.bytes > info.libre
    panel.replaceChildren(...[final ? resultado(final) : null,
      el('h2', { textContent: 'Lo que has elegido' }), el('p', { className: 'tot' + (contando ? ' cal' : ''), textContent: nada ? 'Nada todavía' : cuenta ? pesa(cuenta.bytes) : 'Calculando…' }), el('p', { className: 'sub', textContent: nada ? 'Marca algo en la lista para empezar.' : contando ? 'Contando…' : cuenta ? son(cuenta.archivos, 'archivo', 'archivos') : '' }),
      cuenta?.grandes && !contando ? nota(`${son(cuenta.grandes, 'archivo pesa', 'archivos pesan')} más de 4 GB. Algunos USB no los admiten.`) : null,
      cuenta?.nube && !contando ? nota(`${son(cuenta.nube, 'archivo está', 'archivos están')} solo en OneDrive. Hace falta internet para copiarlos.`, 'suave', 'cloud-download') : null,
      cuenta?.error && !contando ? nota(`${son(cuenta.error, 'carpeta o archivo no se deja', 'carpetas o archivos no se dejan')} leer.`) : null,
      el('h2', { textContent: 'Dónde se guarda' }),
      el('button', { className: 'btn dest', html: ic(destino ? 'usb' : 'plus') + `<span><b>${esc(destino || 'Elegir el USB')}</b>${info ? `<small>${info.falta ? 'No está enchufado' : pesa(info.libre) + ' libres'}</small>` : ''}</span>`, onclick: seguro(eligeDestino) }),
      info?.mismoDisco ? nota('Está en el mismo disco que Windows: al formatear se borraría. Elige un USB.') : null, justo && !contando ? nota(`No cabe: faltan ${pesa(cuenta.bytes - info.libre)}.`) : null,
      c ? el('div', { className: 'opcs', role: 'radiogroup', 'aria-label': 'Tipo de copia' }, opcion('nueva', 'Copia nueva', 'En otra carpeta, con la fecha de hoy.'), opcion('actualizar', c.estado === 'incompleta' ? 'Seguir la que quedó a medias' : 'Actualizar la última', `La del ${cuando(c.fecha)}. Solo copia lo que ha cambiado y no borra nada.`)) : null,
      boton(act ? (c.estado === 'incompleta' ? 'Seguir la copia' : 'Actualizar la copia') : 'Hacer la copia', act ? 'refresh-cw' : 'copy-plus', copia, (final?.estado === 'completa' ? '' : 'pri ') + 'gran', { disabled: nada || !info || info.falta || (justo && !contando) }),
      c ? el('div', { className: 'ult' }, el('p', { html: ic(c.estado === 'completa' && c.comprobada ? 'shield-check' : 'eye') + `<span>${esc(c.estado === 'incompleta' ? 'La última copia está a medias.' : c.comprobada ? `Última copia comprobada el ${cuando(c.comprobada)}.` : 'La última copia aún no se ha vuelto a comprobar.')}</span>` }), el('div', {}, boton('Comprobar', 'shield-check', () => comprueba(c.dir), final?.estado === 'completa' ? 'pri' : ''), boton('Abrir', 'folder-open', () => sistema('abrirCarpeta', c.dir)))) : null,
      el('p', { className: 'pie', textContent: 'Tus archivos originales no se tocan. La copia no lleva contraseña: quien tenga el USB puede verla.' })].filter(Boolean))
  }

  /* ---------- lista ---------- */
  const verLista = async () => {
    const hueco = el('section', { className: 'panel lis' }); caja.replaceChildren(hueco)
    const dibuja = l => {
      if (vista !== 'lista' || !vivo) return; const usb = r => { if (r === false && ultima) toast('Guardado aquí. En el USB se guardará cuando lo enchufes y cambies algo.') }
      const linea = c => {
        const i = el('input', { type: 'checkbox', checked: !!l.hechas[c.id], disabled: !!c.solo && !l.hechas[c.id], onchange: seguro(async () => { l.hechas[c.id] = i.checked; li.classList.toggle('ya', i.checked); cab(); await sistema('marcar', { id: c.id, si: i.checked }) }) })
        const li = el('li', { className: l.hechas[c.id] ? 'ya' : '' }, el('label', {}, i, el('span', {}, el('b', { textContent: c.titulo }), l.visto[c.id] ? el('em', { textContent: l.visto[c.id] }) : null, c.pasos ? el('small', { textContent: c.pasos }) : null)),
          el('button', { className: 'mini', title: 'Quitar', 'aria-label': 'Quitar ' + c.titulo, html: ic('x'), onclick: seguro(async () => { const q = await sistema('quitar', c.id); await carga(); toast('Quitado de la lista', { action: 'Deshacer', fn: seguro(async () => { await sistema('devolver', q); await carga() }) }) }) })); return li
      }
      const parte = (fase, t) => { const e = el('input', { type: 'text', placeholder: 'Añadir algo tuyo…', 'aria-label': 'Añadir a ' + t, maxLength: 200 }); return el('div', {}, el('h2', { textContent: t }), el('ul', {}, ...l.cosas.filter(c => c.fase === fase).map(linea)), el('form', { onsubmit: seguro(async ev => { ev.preventDefault(); if (!e.value.trim()) return; usb(await sistema('anadir', { titulo: e.value, fase })); await carga(); caja.querySelector(`.mas-${fase} input`)?.focus() }), className: 'mas-' + fase }, e, el('button', { className: 'btn', type: 'submit', html: ic('plus') + '<span>Añadir</span>' }))) }
      const h = el('p', { className: 'sub' }), cab = () => { const a = l.cosas.filter(c => c.fase === 'antes'), n = a.filter(c => l.hechas[c.id]).length; h.textContent = n === a.length ? 'Todo lo de antes está hecho. Ya puedes formatear.' : `Antes de formatear: ${n} de ${a.length} hechas.` }; cab()
      const arriba = caja.scrollTop; hueco.replaceChildren(el('header', {}, el('div', {}, el('h1', { textContent: 'Lista para formatear' }), h), l.quitadas ? el('button', { className: 'lnk', textContent: `Recuperar ${son(l.quitadas, 'quitada', 'quitadas')}`, onclick: seguro(async () => { await sistema('devolver', 'todo'); await carga() }) }) : null),
        nota('También se guarda en el USB, en «LÉEME.html». Puedes abrirla desde el móvil o desde otro ordenador.', 'suave', 'usb'), el('div', { className: 'dos' }, parte('antes', 'Antes de formatear'), parte('despues', 'Después de formatear'))); caja.scrollTop = arriba
    }
    const carga = async () => { const l = await sistema('lista'); dibuja({ ...l, visto: visto || {} }) }
    await carga(); if (!visto) { visto = (await sistema('lista', true)).visto; await carga() }
  }

  /* ---------- recuperar ---------- */
  const busca = async () => { const r = await sistema('elegirDestino'); if (!r) return; const i = await sistema('mirarDestino', r); if (!i.copias.length) return toast('Ahí no hay ninguna copia de Renacer.', { bad: true }); traida = i.copias; verRecuperar() }
  const verRecuperar = () => {
    const l = traida || (info?.copias?.length ? info.copias : [])
    caja.replaceChildren(el('section', { className: 'panel rec1' }, el('h1', { textContent: 'Recuperar una copia' }), el('p', { className: 'sub', textContent: 'Para después de formatear, cuando ya tengas Folio otra vez.' }),
      ...l.map(c => el('article', {}, el('div', {}, el('b', { textContent: 'Copia del ' + cuando(c.fecha) }), el('small', { textContent: `${son(c.archivos, 'archivo', 'archivos')}, ${pesa(c.bytes)}${c.estado === 'completa' ? '' : c.estado === 'incompleta' ? '. Está a medias' : '. Tuvo fallos'}` })),
        el('div', { className: 'bts' }, boton('Abrir mis carpetas', 'folder-open', () => sistema('abrirCarpeta', c.dir)), c.ajustes ? boton('Recuperar ajustes de Folio', 'rotate-ccw', async () => {
          const q = await sistema('traer', c.dir), v = await f.ask('Recuperar los ajustes de Folio', `Se pondrán los de la copia: ${q.join(', ')}. También volverá tu lista. Guardo aparte los ajustes que tienes ahora. Folio se cerrará y se abrirá de nuevo.`, [{ label: 'Cancelar' }, { label: 'Recuperar y reiniciar', cls: 'pri', value: true }]); if (!v) return
          await sistema('recuperar', c.dir); await sistema('reiniciar')
        }, 'pri') : null, boton('Comprobar', 'shield-check', () => comprueba(c.dir))))),
      l.length ? null : el('p', { textContent: 'Enchufa el USB y dime dónde está la copia.' }), boton(l.length ? 'Buscar en otro sitio' : 'Buscar la copia', 'usb', busca, l.length ? '' : 'pri'),
      el('p', { className: 'sub', textContent: 'Tus carpetas son carpetas normales: ábrelas y cópialas a su sitio.' })))
  }

  const ver = () => {
    f.barra([['copia', 'copy-plus', 'Copia'], ['lista', 'list-checks', 'Lista'], ['recuperar', 'rotate-ccw', 'Recuperar']].map(([k, icono, texto]) => ({ icono, texto, activo: vista === k, pulsar: () => { vista = k; return ver() } })))
    if (vista === 'lista') return verLista(); if (vista === 'recuperar') return verRecuperar()
    caja.replaceChildren(el('div', { className: 'cop' }, arbol(), panel)); pinta(); lado()
  }
  f.al('avance', a => { if (marcha) { marcha.a = a; if (vista === 'copia') lado() } })
  if (destino) info = await sistema('mirarDestino', destino).catch(() => null)
  ver(); contar()
  return {
    accion: k => { vista = k; return ver() },
    volver: async () => { if (!marcha && destino && vivo) { info = await sistema('mirarDestino', destino).catch(() => info); if (vista === 'copia') lado() } },
    cerrar: () => { vivo = false; clearTimeout(reloj); return sistema('soltar') }
  }
}
