/* La lista completa de lo encontrado y las carpetas donde se busca. El buscador de Ctrl+K usa la misma parte de sistema */
const num = n => n.toLocaleString('es-ES'), son = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`
const LETRA = { word: 'W', excel: 'X', pdf: 'P' }, NOMBRE = { word: 'Word', excel: 'Excel', pdf: 'PDF' }, MAX = 100
const POR_QUE = [['escaneado', 'son papeles escaneados, y ahora no los leo'], ['sintexto', 'son fotos o papeles donde no he sabido leer nada'], ['clave', 'tienen contraseña'], ['antiguo', 'son de un tipo que no leo por dentro (.doc, .xls, .odt, .ods o .rtf)'], ['nube', 'están solo en la nube, y no los descargo'], ['grande', 'pesan demasiado'], ['cortado', 'son muy largos: solo leo el principio'], ['ocupado', 'los tenía cogidos otro programa: lo vuelvo a intentar'], ['fallo', 'están dañados']]

export async function abrir(f) {
  const { el, ic, esc, caja, sistema, toast } = f; let e = await sistema('estado'), tipo = '', turno = 0, vivo = true, reloj, ultimo = 0, r = null
  const seguro = fn => (...a) => Promise.resolve().then(() => fn(...a)).catch(x => vivo && f.error(x)), p = (t, c) => el('p', { className: c, textContent: t })
  const q = el('input', { type: 'text', placeholder: 'Una palabra, un nombre, un importe…', 'aria-label': 'Buscar dentro de tus documentos', spellcheck: false }), filtro = el('div', { className: 'seg2', role: 'group', 'aria-label': 'Tipo de documento' }), nota = el('small', { role: 'status' }), lista = el('div', { className: 'brs' }), lado = el('section', { className: 'panel bla' })
  const fil = el('div', { className: 'bfi' }, filtro, nota)
  caja.append(el('div', { className: 'bdo' }, el('section', { className: 'panel' }, el('label', { className: 'bcu', html: ic('search') }, q), fil, lista), lado))

  /* ---------- lo encontrado ---------- */
  const sitio = d => [d.celda ? `Hoja «${d.hoja}», celda ${d.celda}` : d.pagina ? 'Página ' + d.pagina : d.fila ? 'Fila ' + d.fila : '', d.papel ? 'papel escaneado' : '', d.carpeta, d.veces ? `en ${son(d.veces, 'sitio', 'sitios')}` : 'por su nombre'].filter(Boolean).join(' · ')
  const fila = d => el('button', { type: 'button', className: 'bre', title: d.ruta, onclick: seguro(() => f.abrirEn(d)) }, el('span', { className: 'tyb ' + d.tipo, textContent: LETRA[d.tipo], 'aria-hidden': 'true' }),
    el('span', { className: 'btx' }, el('b', { textContent: d.nombre }), d.trozo.length ? el('span', { className: 'btr' }, ...d.trozo.map(x => Array.isArray(x) ? el('mark', { textContent: x[0] }) : x)) : null, el('small', { textContent: sitio(d) })))
  const hayAlguna = () => e.carpetas.some(c => c.elegida)
  function pinta() {
    const v = q.value.trim(); fil.hidden = !v || !r?.total; q.disabled = !hayAlguna()
    if (!hayAlguna()) return lista.replaceChildren(el('div', { className: 'bva' }, el('h1', { textContent: 'Busca por lo que pone dentro' }), p('Elige a la derecha en qué carpetas quieres buscar. Leeré los Word, Excel y PDF que tengan, y luego bastará con escribir una palabra.', 'bsu')))
    if (!v || !r) return lista.replaceChildren(el('div', { className: 'bva' }, el('h1', { textContent: 'Busca por lo que pone dentro' }), p('Por ejemplo «fianza», «850,00» o «05/03/2026». Con varias palabras, salen los documentos que las tienen todas. Entre comillas, las busco seguidas.', 'bsu')))
    if (!r.total) return lista.replaceChildren(el('div', { className: 'bva' }, p(`No encuentro «${v}» en tus documentos.`, 'bno'), p(e.marcha ? 'Todavía estoy leyendo: puede salir en un momento.' : 'Prueba con menos palabras, o añade otra carpeta.', 'bsu')))
    filtro.replaceChildren(...[['', 'Todo', r.total], ...Object.keys(NOMBRE).filter(k => r.tipos[k]).map(k => [k, NOMBRE[k], r.tipos[k]])].map(([k, t, n]) => el('button', { type: 'button', className: k === tipo ? 'on' : '', 'aria-pressed': String(k === tipo), textContent: `${t} ${num(n)}`, onclick: seguro(() => { tipo = k; return busca() }) })))
    const de = tipo ? r.tipos[tipo] || 0 : r.total; nota.textContent = de > MAX ? `Los ${MAX} más recientes. Añade otra palabra para afinar.` : 'Lo más reciente, primero'
    const antes = [...lista.children].indexOf(document.activeElement); lista.replaceChildren(...r.docs.map(fila)); if (antes >= 0) lista.children[antes]?.focus({ preventScroll: true })
  }
  async function busca() {
    const v = q.value.trim(), t = ++turno; if (!v || !hayAlguna()) { r = null; return pinta() }
    let x = await sistema('buscar', { q: v, tipo, max: MAX }); if (tipo && !x.tipos[tipo]) { tipo = ''; x = await sistema('buscar', { q: v, max: MAX }) }
    if (t === turno && vivo) { r = x; pinta() }
  }
  q.oninput = () => { clearTimeout(reloj); reloj = setTimeout(seguro(busca), 140) }
  q.onkeydown = x => { if (x.key === 'Enter') { x.preventDefault(); clearTimeout(reloj); seguro(async () => { await busca(); if (r?.docs[0]) await f.abrirEn(r.docs[0]) })() } else if (x.key === 'ArrowDown' && lista.querySelector('.bre')) { x.preventDefault(); lista.querySelector('.bre').focus() } }
  lista.onkeydown = x => { const l = [...lista.querySelectorAll('.bre')], n = l.indexOf(document.activeElement); if (n < 0 || !['ArrowDown', 'ArrowUp'].includes(x.key)) return; x.preventDefault(); (x.key === 'ArrowUp' && !n ? q : l[n + (x.key === 'ArrowDown' ? 1 : -1)])?.focus() }

  /* ---------- las carpetas ---------- */
  const pon = async c => { e = await sistema('poner', c); carpetas(); await busca() }
  const quita = async c => { e = await sistema('quitar', c.ruta); carpetas(); await busca(); toast(`Ya no busco en «${c.nombre}», y he olvidado lo que leí de ahí. Tus documentos siguen en su sitio.`, { action: 'Deshacer', fn: seguro(() => pon(c.ruta)) }) }
  function situacion() {
    const m = e.marcha; if (m) return ['va', 'loader-circle', m.total ? `Leyendo ${num(Math.min(m.hechos + 1, m.total))} de ${num(m.total)}. Ya puedes ir buscando.` : 'Mirando si hay algo nuevo…']
    if (e.fallo) return ['mal', 'triangle-alert', e.fallo]; return ['', 'check', 'Al día.']
  }
  const enPapel = () => {
    const p = e.papeles, h = n => son(n, 'hoja', 'hojas'); if (!p.leer) return 'No los leo.'
    if (p.marcha) return `Leyendo la hoja ${num(Math.min(p.marcha.hechas + 1, p.marcha.total))} de ${num(p.marcha.total)}, sin prisa para no frenarte.`
    if (p.quedan) return p.bateria ? `${p.quedan === 1 ? 'Queda' : 'Quedan'} ${h(p.quedan)}. Sigo cuando enchufes el portátil.` : `${p.quedan === 1 ? 'Queda' : 'Quedan'} ${h(p.quedan)} por leer.`
    return p.leidos ? `${son(p.leidos, 'leído', 'leídos')}.` : 'No hay ninguno por leer.'
  }
  const filaPapel = () => el('div', { className: 'bpa' }, el('span', { className: 'bic', html: ic('scan-text') }), el('span', { className: 'bca' }, el('b', { textContent: 'Papeles escaneados' }), el('small', { role: 'status', textContent: enPapel() }), e.papeles.leer && e.papeles.quedan && e.papeles.bateria && !e.papeles.marcha ? el('button', { type: 'button', className: 'lnk', textContent: 'Leerlos ya', onclick: seguro(async () => { e = await sistema('papeles', { ya: true }); carpetas() }) }) : null),
    el('input', { type: 'checkbox', className: 'sw', checked: e.papeles.leer, 'aria-label': 'Leer también los papeles escaneados', onchange: seguro(async x => { e = await sistema('papeles', { leer: x.target.checked }); carpetas() }) }))
  function carpetas() {
    if (!vivo) return; const [c, icono, texto] = situacion(), sin = POR_QUE.filter(([k]) => e.sin[k]), n = sin.reduce((a, [k]) => a + e.sin[k], 0), abierto = lado.querySelector('details')?.open, act = lado.contains(document.activeElement) ? [...lado.querySelectorAll('input,button,summary')].indexOf(document.activeElement) : -1
    lado.replaceChildren(el('h2', { textContent: 'Dónde busco' }), el('ul', {}, ...e.carpetas.map(x => el('li', { title: x.ruta }, el('span', { className: 'bic', html: ic(x.falta ? 'triangle-alert' : 'folder') }), el('span', { className: 'bca' }, el('b', { textContent: x.nombre }), el('small', { textContent: !x.elegida ? 'No busco aquí' : x.falta ? 'No la encuentro. Si está en un disco externo, conéctalo.' : son(x.documentos, 'documento', 'documentos') })),
      el('input', { type: 'checkbox', className: 'sw', checked: x.elegida, 'aria-label': `Buscar en «${x.nombre}»`, onchange: seguro(y => y.target.checked ? pon(x.ruta) : quita(x)) })))),
    el('button', { type: 'button', className: 'btn', html: ic('folder-plus') + '<span>Añadir otra carpeta</span>', onclick: seguro(async () => { const x = await sistema('elegirCarpeta'); if (x) await pon(x) }) }),
    ...(hayAlguna() ? [filaPapel(), el('p', { className: 'bes ' + c, role: 'status', html: ic(icono) + `<span>${esc(texto)}</span>` })] : []),
    ...(n && !e.marcha ? [el('details', { open: !!abierto }, el('summary', { textContent: n === 1 ? '1 documento solo se encuentra por el nombre' : `${num(n)} documentos no los leo enteros` }), el('ul', {}, ...sin.map(([k, t]) => el('li', { textContent: `${num(e.sin[k])}: ${t}.` }))))] : []),
    el('p', { className: 'bes', html: ic('shield-check') + '<span>Lo que leo se queda en tu ordenador. Al quitar una carpeta, lo olvido.</span>' }))
    if (act >= 0) lado.querySelectorAll('input,button,summary')[act]?.focus({ preventScroll: true })
  }
  // mientras lee, la frase cambia a menudo; lo demás, solo de vez en cuando
  f.al('cambio', seguro(async x => {
    if (!vivo) return; e = { ...e, marcha: x.marcha, fallo: x.fallo, papeles: { ...e.papeles, marcha: x.hoja } }
    if (x.hoja && Date.now() - ultimo < 6000) { const s = lado.querySelector('.bpa small'); if (s) s.textContent = enPapel(); return }
    if (x.marcha && Date.now() - ultimo < 2500) { const s = lado.querySelector('.bes.va span'); if (s) s.textContent = situacion()[2]; return }
    ultimo = Date.now(); const y = await sistema('estado'); if (!vivo) return; e = y; carpetas(); await busca()
  }))
  carpetas(); pinta(); await sistema('alDia'); setTimeout(() => (hayAlguna() ? q : lado.querySelector('input'))?.focus(), 30)
  return {
    accion: a => { if (a?.q !== undefined) { q.value = a.q; tipo = ''; if (hayAlguna()) q.focus(); return busca() } if (a === 'carpetas') lado.querySelector('input,button')?.focus() },
    volver: seguro(async () => { if (!vivo) return; e = await sistema('estado'); carpetas(); await busca(); await sistema('alDia') }), cerrar: () => { vivo = false; clearTimeout(reloj) }
  }
}
