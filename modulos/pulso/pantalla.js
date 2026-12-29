/* Cuatro partes: hoy, disco, al encender y drivers. Aquí solo se pinta: lo que se dice está en frases.mjs */
const GB = 1073741824
const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d }), son = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`
const pesa = b => b >= GB ? num(b / GB, b < 1e11 ? 1 : 0) + ' GB' : b >= 1048576 ? num(b / 1048576) + ' MB' : b ? num(Math.max(1, b / 1024)) + ' KB' : '0 KB'
const dia = f => { const d = new Date(f); return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }) }
const hace = f => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(f).setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días` }
const ICONO = { memoria: 'memory-stick', cpu: 'cpu', discoocupado: 'hard-drive', calor: 'thermometer', grafica: 'thermometer', roto: 'hard-drive', lleno: 'hard-drive', crece: 'trending-up', frena: 'power', solos: 'power', averia: 'plug', apagon: 'zap-off', dias: 'rotate-ccw', bateria: 'battery-medium' }

export async function abrir(f) {
  const { el, ic, esc, caja, sistema, toast } = f
  let vista = 'hoy', vivo = true, hoy = null, mirando = false, disco = null, midiendo = null, pila = [], arr = null, dri = null, mej = null, mejorando = false, todos = false
  const seguro = fn => (...a) => Promise.resolve(fn(...a)).catch(e => vivo && f.error(e))
  const boton = (texto, icono, pulsar, clase = '', mas = {}) => el('button', { className: 'btn ' + clase, html: (icono ? ic(icono) : '') + `<span>${esc(texto)}</span>`, onclick: seguro(pulsar), ...mas })
  const p = (texto, clase = 'sub') => el('p', { className: clase, textContent: texto })
  const cab = (titulo, texto, ...bts) => el('header', {}, el('div', {}, el('h1', { textContent: titulo }), texto ? p(texto) : null), ...bts)
  const nota = (texto, icono = 'eye') => el('p', { className: 'avi', html: ic(icono) + `<span>${esc(texto)}</span>` })
  const espera = texto => el('p', { className: 'esp', role: 'status', html: ic('loader-circle') + `<span>${esc(texto)}</span>` })
  const pon = (...x) => { const y = caja.scrollTop; caja.replaceChildren(...x.filter(Boolean)); caja.scrollTop = y }

  /* ---------- hoy ---------- */
  const barraDe = (parte, clase = '') => el('i', { className: 'med ' + clase }, el('i', { style: { width: Math.max(1, Math.min(100, parte * 100)) + '%' } }))
  const dato = (nombre, valor, parte, alto) => el('div', { className: 'dat' }, el('span', { textContent: nombre }), el('b', { textContent: valor }), parte === undefined ? null : barraDe(parte, alto ? 'alto' : ''))
  const cosa = x => el('article', { className: 'cosa n' + x.nivel }, el('span', { className: 'ico', html: ic(ICONO[x.id] || 'activity') }), el('div', {}, el('h2', { textContent: x.titulo }), p(x.texto), x.accion ? boton(x.accion.texto, '', () => ir(x.accion.va)) : null))
  const verHoy = () => {
    if (!hoy) return pon(el('section', { className: 'panel una' }, el('h1', { textContent: 'Mirando tu portátil' }), espera('Comparo dos momentos para ver qué está trabajando. Son unos segundos.')))
    const h = hoy, u = 1 - h.memoria.libre / h.memoria.total, e = h.equipo || {}, l = h.frases, importa = l.filter(x => x.nivel), saber = l.filter(x => !x.nivel), pr = h.uso?.programas || [], tope = Math.max(1, ...pr.map(x => x.mem))
    pon(el('div', { className: 'dos' },
      el('section', { className: 'panel' }, el('header', {}, el('div', {}, el('h1', { textContent: h.veredicto.titulo }), p(mirando ? 'Mirando otra vez…' : importa.length ? 'De más a menos importante.' : 'No he visto nada que te esté frenando.')), boton(mirando ? 'Mirando…' : 'Mirar otra vez', 'refresh-cw', mira, '', { disabled: mirando })),
        importa.length ? null : el('div', { className: 'bien', html: ic('circle-check') }), ...importa.map(cosa), ...saber.map(cosa),
        mej?.lista.length ? boton(`Ver ${son(mej.lista.length, 'cosa que puedes hacer', 'cosas que puedes hacer')}`, 'trending-up', () => ir('mejorar'), 'pri') : null,
        h.windows ? null : nota('Fuera de Windows solo puedo mirar la memoria y el disco.'),
        el('p', { className: 'pie', textContent: 'Pulso solo mira y avisa. No cierra, borra ni instala nada.' })),
      el('div', { className: 'col' },
        el('section', { className: 'panel datos' }, el('h2', { textContent: 'Cómo está ahora' }), dato('Memoria', `${pesa(h.memoria.total - h.memoria.libre)} de ${pesa(h.memoria.total)}`, u, u >= 0.82), h.disco ? dato('Disco', `${pesa(h.disco.libre)} libres`, 1 - h.disco.libre / h.disco.total, h.disco.libre / h.disco.total < 0.12) : null, h.uso ? dato('Procesador', num(h.uso.cpu) + ' %', h.uso.cpu / 100, h.uso.cpu >= 70) : null,
          h.windows ? dato('Temperatura', e.grados ? e.grados + ' °C' : 'Tu portátil no la dice') : null, e.grafica ? dato('Gráfica', e.grafica.grados + ' °C') : null, h.windows ? dato('Salud de la batería', h.bateria ? h.bateria.salud + ' %' : 'Tu portátil no la dice') : null, dato('Sin reiniciar', h.dias < 1 ? 'Desde hoy' : son(Math.floor(h.dias), 'día', 'días'))),
        pr.length ? el('section', { className: 'panel uso' }, el('h2', { textContent: 'Quién ocupa la memoria' }), el('ul', {}, ...pr.map(x => el('li', {}, el('span', { textContent: x.nombre, title: x.nombre }), el('b', { textContent: pesa(x.mem) }), barraDe(x.mem / tope))))) : null,
        el('section', { className: 'panel comp' }, el('h2', { textContent: 'Antes y ahora' }), h.comparado ? el('table', {}, el('tbody', {}, ...h.comparado.filas.map(x => el('tr', { className: x.cambio }, el('th', { textContent: x.nombre, scope: 'row' }), el('td', { textContent: x.antes }), el('td', { textContent: x.ahora }), el('td', { textContent: x.cambio }))))) : null, p(h.comparado ? `Comparado con el ${dia(h.comparado.desde)}.` : 'Cuando lleves una semana usando Pulso, aquí verás si el portátil va a mejor o a peor.')))))
  }
  const mira = async () => {
    if (mirando) return; mirando = true; if (vista === 'hoy') verHoy()
    try {
      hoy = await sistema('hoy'); if (!vivo) return; if (vista === 'hoy') verHoy()
      if (hoy.windows && !arr) { arr = await sistema('arranque'); if (vivo) hoy = await sistema('contar') }
      if (vivo && !mej && !mejorando) { mej = await sistema('mejoras'); if (vivo && vista === 'mejorar') verMejorar() }
      if (vivo && await sistema('driversHoy') && vivo) hoy = await sistema('contar')
    } finally { mirando = false; if (vivo && vista === 'hoy' && hoy) verHoy() }
  }

  /* ---------- mejorar ---------- */
  const verMejorar = () => {
    if (!mej) return pon(el('section', { className: 'panel una' }, el('h1', { textContent: 'Buscando qué puedes mejorar' }), espera('Miro la papelera, los temporales, el arranque y las piezas.')))
    const l = mej.lista, t = mej.total, junto = [t.bytes >= 1048576 ? pesa(t.bytes) + ' de disco' : '', t.memoria >= 1048576 ? pesa(t.memoria) + ' de memoria' : ''].filter(Boolean).join(' y ')
    const BOTON = { papelera: 'Abrir la papelera', descargas: 'Abrir Descargas', arranque: 'Abrir la lista de Windows' }
    pon(el('div', { className: 'una' }, el('section', { className: 'panel' },
      cab(l.length ? son(l.length, 'cosa que puedes hacer', 'cosas que puedes hacer') : 'No hay nada que merezca la pena tocar', l.length ? junto ? `En total ganarías ${junto}. Lo que más se nota va primero.` : 'Lo que más se nota va primero.' : 'He mirado y no te voy a mandar hacer cosas que no se notan.', boton(mejorando ? 'Comprobando…' : 'Ya lo he hecho, comprueba', 'refresh-cw', () => cargaMejorar(true), '', { disabled: mejorando })),
      ...l.map(x => el('article', { className: 'cosa' }, el('span', { className: 'ico', html: ic(x.id.startsWith('solo:') ? 'power' : { ram: 'memory-stick', navegador: 'memory-stick', reiniciar: 'rotate-ccw', energia: 'battery-medium' }[x.id] || 'hard-drive') }), el('div', {}, el('h2', { textContent: x.titulo }), el('p', { className: 'gan', textContent: x.dice ? 'Ganas ' + x.dice : x.cuesta ? 'Cuesta dinero, pero es lo que más se nota' : 'No puedo medir cuánto, pero ayuda' }), p(x.pasos), x.abre ? boton(BOTON[x.abre] || 'Abrir en Windows', 'external-link', () => sistema('pantalla', x.abre)) : null))),
      el('p', { className: 'pie', textContent: 'Todo sale de lo medido en tu portátil. No verás aquí limpiadores de registro ni «aceleradores» de memoria: no mejoran nada.' })),
    mej.logros.length ? el('section', { className: 'panel' }, el('h2', { textContent: 'Lo que ya has conseguido' }), el('ul', { className: 'arr log' }, ...mej.logros.map(x => el('li', {}, el('span', { className: 'ico', html: ic('circle-check') }), el('div', {}, el('b', { textContent: x.texto }), p([x.gana, hace(x.fecha)].filter(Boolean).join(', '))))))) : null))
  }
  const cargaMejorar = async (otra = false) => {
    if (mejorando) return verMejorar(); if (mej && !otra) return verMejorar()
    mejorando = true; verMejorar(); try { if (otra && hoy?.windows) arr = await sistema('arranque') || false; const r = await sistema('mejoras'); if (r && vivo) { mej = r; if (otra) toast(r.nuevos ? 'Comprobado: ha mejorado' : 'Comprobado: aún no veo cambios') } } finally { mejorando = false; if (vivo && vista === 'mejorar') { if (mej) verMejorar(); else pon(el('section', { className: 'panel una' }, nota('No he podido mirarlo.'), boton('Probar otra vez', 'refresh-cw', () => cargaMejorar()))) } }
  }

  /* ---------- disco ---------- */
  const filaDisco = (x, tope, { abre } = {}) => {
    const b = el('button', { className: 'fil', disabled: x.archivo || x.carpeta === false, title: x.ruta, onclick: seguro(() => entrar(x.ruta)) }, el('span', { className: 'ico', html: ic(x.archivo || x.carpeta === false ? 'file' : 'folder') }), el('span', { className: 'nom' }, el('b', { textContent: x.nombre }), x.texto || x.sabe ? el('small', { textContent: x.texto || x.sabe }) : null, barraDe(x.bytes / tope)), el('span', { className: 'pes', textContent: pesa(x.bytes) }))
    return el('li', {}, b, abre && x.abre ? boton(x.abre === 'papelera' ? 'Abrir la papelera' : 'Abrir en Windows', '', () => sistema('pantalla', x.abre), 'peq') : null, el('button', { className: 'mini', title: 'Abrir la carpeta', 'aria-label': 'Abrir la carpeta de ' + x.nombre, html: ic('folder-open'), onclick: seguro(() => sistema('abrir', x.ruta)) }))
  }
  const entrar = async ruta => { const d = await sistema('dentro', ruta); pila.push(d); verDisco(); caja.scrollTop = 0; caja.querySelector('.atras')?.focus() }
  const midePor = async raiz => {
    if (midiendo) return; midiendo = {}; pila = []; ir('disco')
    try { const r = await sistema('medir', { raiz }); if (r) { disco = { ...disco, ...r }; if (hoy && vivo) hoy = await sistema('contar') } else if (vivo) toast('Parado. Se queda la medida anterior.') } finally { midiendo = null; if (vivo && vista === 'disco') verDisco() }
  }
  const verDisco = () => {
    if (midiendo) return pon(el('section', { className: 'panel una' }, el('h1', { textContent: 'Midiendo el disco' }), espera(midiendo.archivos ? `${num(midiendo.archivos)} archivos, ${pesa(midiendo.bytes)}` : 'Empezando…'), p(midiendo.carpeta || ' ', 'ruta'), p('Puede tardar unos minutos. Puedes seguir usando Folio. Si cierras Pulso, se para.'), boton('Parar', 'square', () => sistema('parar'))))
    if (!disco) return pon(el('section', { className: 'panel una' }, espera('Abriendo…')))
    const d = disco, otra = boton('Medir otra carpeta', 'folder', async () => { const r = await sistema('elegir'); if (r) await midePor(r) })
    if (!d.fecha) return pon(el('section', { className: 'panel una' }, cab('Qué está llenando el disco', d.espacio ? `Quedan ${pesa(d.espacio.libre)} libres de ${pesa(d.espacio.total)}.` : ''), p('Mido cuánto ocupa cada carpeta y te digo cuáles son las que más llenan. No abro ni borro nada.', ''), el('div', { className: 'bts' }, boton('Medir el disco', 'hard-drive', () => midePor(), 'pri'), otra)))
    if (pila.length) {
      const c = pila.at(-1), tope = Math.max(1, ...c.lista.map(x => x.bytes))
      return pon(el('section', { className: 'panel una' }, el('button', { className: 'lnk atras', html: ic('arrow-left') + `<span>${pila.length > 1 ? 'Volver a ' + esc(f.base(pila.at(-2).ruta)) : 'Volver al disco'}</span>`, onclick: () => { pila.pop(); verDisco() } }), cab(f.base(c.ruta) || c.ruta, pesa(c.bytes)), p(c.ruta, 'ruta'),
        c.lista.length ? el('ul', { className: 'dis' }, ...c.lista.map(x => filaDisco(x, tope))) : null, c.resto >= 1048576 ? p(`${c.lista.length ? 'Y ' : ''}${pesa(c.resto)} en cosas pequeñas.`) : null))
    }
    const tope = Math.max(1, ...d.culpables.map(x => x.bytes)), usado = d.espacio && d.espacio.total - d.espacio.libre, falta = d.entero && usado ? usado - d.bytes : 0, peor = d.culpables[0]
    pon(el('div', { className: 'una' },
      el('section', { className: 'panel' }, cab(peor ? `Lo que más ocupa es «${peor.nombre}»` : 'No hay ninguna carpeta grande', `${d.espacio ? `Quedan ${pesa(d.espacio.libre)} libres de ${pesa(d.espacio.total)}. ` : ''}Medido ${hace(d.fecha)}: ${son(d.archivos, 'archivo', 'archivos')} en ${d.raiz}`, el('div', { className: 'bts' }, boton('Medir otra vez', 'refresh-cw', () => midePor(d.raiz)), otra)),
        d.crece.length ? el('div', { className: 'cre' }, el('h2', { textContent: `Ha crecido desde el ${dia(d.creceDesde)}` }), el('ul', {}, ...d.crece.map(x => el('li', {}, el('span', { textContent: x.nombre, title: x.ruta }), el('b', { textContent: '+' + pesa(x.bytes) }))))) : null,
        el('ul', { className: 'dis' }, ...d.culpables.map(x => filaDisco(x, tope, { abre: true }))), boton('Verlo todo por carpetas', 'folder', () => entrar(d.raiz)),
        falta > 2 * GB ? nota(`Hay ${pesa(falta)} más que Windows no me deja mirar. Suelen ser copias del propio sistema.`) : null, d.nube > GB ? nota(`${pesa(d.nube)} están solo en internet y no ocupan sitio aquí.`, 'cloud-download') : null),
      d.grandes.length ? el('section', { className: 'panel' }, el('h2', { textContent: 'Los archivos más grandes' }), el('ul', { className: 'dis' }, ...d.grandes.slice(0, todos ? 30 : 6).map(x => filaDisco({ ...x, archivo: true, sabe: x.ruta.slice(0, -x.nombre.length - 1) }, d.grandes[0].bytes))), d.grandes.length > 6 ? el('button', { className: 'lnk', textContent: todos ? 'Ver menos' : `Ver ${d.grandes.length - 6} más`, onclick: () => { todos = !todos; verDisco() } }) : null) : null))
  }

  /* ---------- al encender ---------- */
  const verArranque = () => {
    if (arr === null) return pon(el('section', { className: 'panel una' }, espera('Mirando qué se abre al encender…')))
    if (!arr) return pon(el('section', { className: 'panel una' }, el('h1', { textContent: 'Qué se abre al encender' }), nota('Windows no me ha contestado. Prueba otra vez en un rato.'), boton('Probar otra vez', 'refresh-cw', () => { arr = null; return cargaArranque() })))
    const si = arr.programas.filter(x => x.activo), no = arr.programas.filter(x => !x.activo)
    const fila = x => el('li', {}, el('span', { className: 'ico', html: ic('power') }), el('div', {}, el('b', { textContent: x.nombre }), p(x.seg ? `Tarda unos ${num(x.seg, 1)} segundos en abrirse${x.veces > 1 ? `, visto ${x.veces} veces` : ''}.` : x.mem ? 'Ahora está abierto.' : 'Ahora no está abierto.')), x.seg >= 3 ? el('em', { textContent: 'Te frena' }) : null, el('span', { className: 'pes', textContent: x.mem ? pesa(x.mem) : '' }))
    const pide = async () => { if (await f.busy('Esperando a Windows…', () => sistema('permiso'))) { arr = await sistema('arranque'); if (hoy) hoy = await sistema('contar'); verArranque(); toast('Ya sé cuánto tarda cada uno') } else toast('No he podido leerlo. No ha cambiado nada.') }
    pon(el('div', { className: 'una' }, el('section', { className: 'panel' },
      cab(si.length ? `${son(si.length, 'programa se abre', 'programas se abren')} al encender` : 'Nada se abre solo al encender', arr.ultimo ? `El último arranque medido tardó ${num(arr.ultimo.seg)} segundos, ${hace(arr.ultimo.fecha)}.` : '', si.length ? boton('Cambiarlo en Windows', 'external-link', () => sistema('pantalla', 'arranque')) : null),
      el('ul', { className: 'arr' }, ...si.map(fila)), si.length ? p('Si quitas uno de aquí no se borra: solo deja de abrirse solo. No quites el antivirus.', 'pie') : null,
      no.length ? el('details', {}, el('summary', { textContent: son(no.length, 'quitado del arranque', 'quitados del arranque') }), p(no.map(x => x.nombre).join(', '))) : null),
    arr.permiso === 'denegado' || arr.permiso === 'guardado' ? el('section', { className: 'panel' }, el('h2', { textContent: arr.medido ? 'Volver a medir lo que tardan' : 'Saber cuánto tarda cada uno' }), p(`Windows lo apunta, pero solo lo enseña con permiso de administrador. Te saldrá su ventana para decir que sí. Solo leo esa lista.${arr.medido ? ` La última vez fue ${hace(arr.medido)}.` : ''}`), boton('Pedir permiso y mirar', 'shield-check', pide, arr.medido ? '' : 'pri')) : null,
    arr.windows.length ? el('section', { className: 'panel' }, el('h2', { textContent: 'Partes de Windows que van lentas' }), p('Estas no se pueden quitar. Si tardan mucho, suele ser por el disco o por falta de memoria.'), el('ul', { className: 'arr' }, ...arr.windows.map(x => el('li', {}, el('span', { className: 'ico', html: ic('cpu') }), el('div', {}, el('b', { textContent: x.nombre })), el('span', { className: 'pes', textContent: num(x.seg, 1) + ' s' }))))) : null))
  }
  const cargaArranque = async () => { verArranque(); if (arr === null) { arr = await sistema('arranque') || false; if (vivo && vista === 'arranque') verArranque() } }

  /* ---------- drivers ---------- */
  const verDrivers = () => {
    if (dri === null) return pon(el('section', { className: 'panel una' }, espera('Preguntando a Windows por los drivers. Puede tardar medio minuto.')))
    if (!dri) return pon(el('section', { className: 'panel una' }, el('h1', { textContent: 'Diario de drivers' }), nota('Windows no me ha contestado. Prueba otra vez en un rato.'), boton('Probar otra vez', 'refresh-cw', () => { dri = null; return cargaDrivers() })))
    const T = { driver: ['plug', 'Driver'], windows: ['refresh-cw', 'Windows'], apagon: ['zap-off', 'Apagón'] }, dias = new Map(); for (const x of dri.diario.filter(x => todos || x.tipo !== 'windows')) { const k = x.fecha.slice(0, 10); if (!dias.has(k)) dias.set(k, []); dias.get(k).push(x) }
    const g = new Map(); for (const x of dri.drivers) { if (!g.has(x.clase)) g.set(x.clase, []); if (!g.get(x.clase).some(y => y.nombre === x.nombre && y.version === x.version)) g.get(x.clase).push(x) }
    const orden = [...g].sort((a, b) => (a[0] === 'Otros') - (b[0] === 'Otros') || (b[0] === 'Gráfica') - (a[0] === 'Gráfica') || a[0].localeCompare(b[0], 'es')), ult = dri.diario.find(x => x.tipo === 'driver')
    pon(el('div', { className: 'dos' }, el('section', { className: 'panel' }, cab(dri.averias.length ? son(dri.averias.length, 'aparato no funciona bien', 'aparatos no funcionan bien') : 'Todos los drivers funcionan', ult ? `El último cambio fue ${hace(ult.fecha)}: ${ult.texto}.` : 'Desde hoy apunto cada cambio.', boton('Ver actualizaciones', 'external-link', () => sistema('pantalla', 'actualizaciones'))),
      ...dri.averias.map(x => cosa({ id: 'averia', nivel: 1, titulo: x.nombre, texto: x.motivo })),
      el('div', { className: 'tit' }, el('h2', { textContent: 'Diario' }), el('label', {}, el('input', { type: 'checkbox', checked: todos, onchange: e => { todos = e.target.checked; verDrivers() } }), 'Con lo de Windows')),
      dias.size ? el('ol', { className: 'dia' }, ...[...dias].map(([k, l]) => el('li', {}, el('time', { textContent: dia(k + 'T12:00:00') }), el('ul', {}, ...l.map(x => el('li', { className: x.tipo }, el('span', { className: 'ico', html: ic(T[x.tipo][0]) }), el('div', {}, el('b', { textContent: x.texto }), x.detalle || x.tras ? el('small', { textContent: x.tras ? `Poco antes, el ${dia(x.tras.fecha)}, cambió «${x.tras.texto}»` : x.detalle }) : null))))))) : p('Aún no hay nada apuntado.')),
    el('section', { className: 'panel dri' }, el('h2', { textContent: 'Los que tienes' }), ...orden.map(([c, l]) => el('details', { open: c === 'Gráfica' }, el('summary', {}, c + ' ', el('span', { textContent: num(l.length) })), el('ul', {}, ...l.map(x => el('li', {}, el('b', { textContent: x.nombre }), el('small', { textContent: `Versión ${x.version}${x.fecha ? ', de ' + new Date(x.fecha + 'T12:00:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : ''}` })))))), p('Un driver antiguo no es malo si todo funciona. No salen los que trae Windows.', 'pie'))))
  }
  const cargaDrivers = async () => { verDrivers(); if (dri === null) { dri = await sistema('drivers') || false; if (vivo && vista === 'drivers') verDrivers() } }

  /* ---------- moverse ---------- */
  const ver = async () => {
    f.barra([['hoy', 'activity', 'Hoy'], ['mejorar', 'trending-up', 'Mejorar'], ['disco', 'hard-drive', 'Disco'], ['arranque', 'power', 'Al encender'], ['drivers', 'plug', 'Drivers']].map(([k, icono, texto]) => ({ icono, texto, activo: vista === k, pulsar: () => ir(k) })))
    if (vista === 'hoy') return verHoy(); if (vista === 'mejorar') return cargaMejorar(); if (vista === 'arranque') return cargaArranque(); if (vista === 'drivers') return cargaDrivers()
    verDisco(); if (!disco) { disco = await sistema('disco'); if (vivo && vista === 'disco') verDisco() }
  }
  const ir = v => { if (v === 'medir') return midePor(); if (v === 'uso') { caja.querySelector('.uso')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return } if (v !== vista) { pila = []; todos = false; caja.scrollTop = 0 } vista = v; return ver() }
  f.al('avance', a => { if (midiendo) { midiendo = a; if (vista === 'disco') verDisco() } })
  ver(); seguro(mira)()
  return { accion: k => ir(k), cerrar: () => { vivo = false; return sistema('soltar') } }
}
