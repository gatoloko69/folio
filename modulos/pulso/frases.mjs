/* Convierte números en frases. No sabe nada de Windows ni de ventanas. nivel: 2 urgente, 1 conviene mirarlo, 0 solo para saberlo */
export const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d })
export const pesa = b => b >= 1073741824 ? num(b / 1073741824, b < 1e11 ? 1 : 0) + ' GB' : b >= 1048576 ? num(b / 1048576) + ' MB' : num(Math.max(1, b / 1024)) + ' KB'
export const son = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`
export const dia = f => { const d = new Date(f), y = d.getFullYear() !== new Date().getFullYear(); return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(y ? { year: 'numeric' } : {}) }) }
const GB = 1073741824, seg = s => s < 60 ? son(Math.round(s), 'segundo', 'segundos') : num(s / 60, 1) + ' minutos'

export function frases(d) {
  const r = [], pon = (id, nivel, titulo, texto, accion) => r.push({ id, nivel, titulo, texto, accion }), pr = d.uso?.programas || []
  const otros = pr.filter(p => p.nombre !== 'Folio'), masMem = otros.find(p => !p.de) || otros[0], porCpu = [...otros].sort((a, b) => b.cpu - a.cpu)[0], porDisco = [...otros].sort((a, b) => b.disco - a.disco)[0]
  /* ahora mismo */
  if (d.memoria) {
    const u = 1 - d.memoria.libre / d.memoria.total, mucho = masMem?.mem >= d.memoria.total * 0.15
    if (u >= 0.82) pon('memoria', u >= 0.92 ? 2 : 1, mucho ? `${masMem.nombre} se come la memoria` : 'Queda poca memoria', `Solo quedan libres ${pesa(d.memoria.libre)} de ${pesa(d.memoria.total)}, y con tan poca todo puede ir a tirones.${mucho ? ` ${masMem.nombre} ocupa ${pesa(masMem.mem)}. Ciérralo si no lo estás usando.` : masMem ? ` No es culpa de uno solo: el que más ocupa, ${masMem.nombre}, tiene ${pesa(masMem.mem)}. Cierra lo que no uses.` : ''}`, { texto: 'Ver programas abiertos', va: 'uso' })
  }
  if (d.uso?.cpu >= 70 && porCpu) pon('cpu', d.uso.cpu >= 90 ? 2 : 1, `${porCpu.nombre} hace trabajar mucho al portátil`, `El procesador va al ${num(d.uso.cpu)} %, y ${num(porCpu.cpu)} % es de ese programa. ${porCpu.de ? 'Es de Windows y suele acabar solo en un rato.' : 'Si no sabes por qué, ciérralo y vuelve a abrirlo.'}`)
  if (d.uso?.disco >= 85 && porDisco?.disco > 1e6) pon('discoocupado', 1, `${porDisco.nombre} tiene el disco ocupado`, `Está leyendo o guardando ${pesa(porDisco.disco)} por segundo. Mientras dure, abrir cosas tardará más.`)
  const e = d.equipo || {}
  if (e.frenado) pon('calor', 2, 'El calor está frenando el portátil', `Windows ha bajado la velocidad para que se enfríe${e.grados ? `. Está a ${e.grados} °C` : ''}. Ponlo sobre algo duro y comprueba que las rejillas no estén tapadas.`)
  else if (e.grados >= 88) pon('calor', 1, `El portátil está muy caliente: ${e.grados} °C`, 'Ponlo sobre algo duro y comprueba que las rejillas no estén tapadas.')
  if (e.grafica?.grados >= 87) pon('grafica', 1, `La gráfica está muy caliente: ${e.grafica.grados} °C`, 'Si no estás jugando, mira qué programa la está usando.')
  /* el disco */
  for (const x of e.discos || []) if (x.mal) pon('roto', 2, `El disco «${x.nombre}» puede estar fallando`, `${x.grave ? 'Windows lo da por estropeado.' : 'Windows ha visto señales de fallo.'} Haz hoy una copia de lo importante. Con Renacer puedes hacerla en un USB.`)
  if (d.disco) {
    const { libre, total } = d.disco, pc = libre / total, n = libre < 8 * GB || pc < 0.05 ? 2 : libre < 25 * GB || pc < 0.12 ? 1 : 0, c = d.culpable?.bytes >= total * 0.05 ? d.culpable : null
    if (n) pon('lleno', n, c ? `El disco se llena por «${c.nombre}»` : 'El disco está casi lleno', `Quedan ${pesa(libre)} libres de ${pesa(total)}.${c ? ` Esa carpeta ocupa ${pesa(c.bytes)}.` : ' Puedo buscar qué carpeta lo está llenando.'}`, { texto: c ? 'Ver el disco' : 'Buscar qué lo llena', va: c ? 'disco' : 'medir' })
  }
  if (d.crece?.length && !r.some(x => x.id === 'lleno' && x.accion.va === 'disco')) { const c = d.crece[0]; pon('crece', 1, `«${c.nombre}» ha crecido ${pesa(c.bytes)}`, `Es lo que más ha aumentado en el disco desde el ${dia(d.creceDesde)}.`, { texto: 'Ver el disco', va: 'disco' }) }
  /* al encender */
  const lento = d.arranque?.programas.find(p => p.activo && p.seg >= 3)
  if (lento) pon('frena', 1, `${lento.nombre} te frena al encender`, `Tarda unos ${seg(lento.seg)} en abrirse, y se abre solo cada vez que enciendes.`, { texto: 'Ver lo que se abre solo', va: 'arranque' })
  else if (d.arranque) {
    const a = d.arranque.programas.filter(p => p.activo && p.mem > 0), t = a.reduce((s, p) => s + p.mem, 0), m = [...a].sort((x, y) => y.mem - x.mem)[0]
    if (d.memoria && t >= d.memoria.total * 0.08) pon('solos', 1, a.length === 1 ? `${m.nombre} se abre solo y ocupa ${pesa(t)}` : `${a.length} programas se abren solos y ocupan ${pesa(t)}`, a.length === 1 ? 'Arranca al encender, lo uses o no.' : `El que más pesa es ${m.nombre}. Arrancan al encender, los uses o no.`, { texto: 'Ver lo que se abre solo', va: 'arranque' })
  }
  /* lo demás */
  for (const m of (d.averias || []).slice(0, 3)) pon('averia', 1, `«${m.nombre}» no funciona bien`, m.motivo, { texto: 'Ver drivers', va: 'drivers' })
  if (d.apagones?.length) { const [a] = d.apagones, x = a.tras; pon('apagon', 1, `El portátil ${a.texto === 'Pantallazo azul' ? 'dio un pantallazo azul' : 'se apagó de golpe'} el ${dia(a.fecha)}`, `${d.apagones.length > 1 ? `Van ${d.apagones.length} en un mes. ` : ''}${x ? `Poco antes, el ${dia(x.fecha)}, cambió el driver «${x.texto}». Puede que no tenga que ver, pero es lo primero que miraría.` : 'Pasa si se acaba la batería o si se deja pulsado el botón. Si no fue eso, vigila si se repite.'}`, { texto: 'Ver el diario', va: 'drivers' }) }
  if (d.dias >= 7) pon('dias', 1, `Llevas ${son(Math.floor(d.dias), 'día', 'días')} sin reiniciar`, 'Apagar no cuenta: Windows guarda parte de lo abierto para encender antes. Reiniciar lo limpia todo.')
  if (d.bateria && d.bateria.salud < 80) pon('bateria', d.bateria.salud < 55 ? 1 : 0, `La batería aguanta un ${d.bateria.salud} % de lo que aguantaba nueva`, d.bateria.salud < 55 ? 'Si te dura poco, cambiarla es lo que más se notará.' : 'Es normal con los años.')
  return r.sort((a, b) => b.nivel - a.nivel)
}
export function veredicto(l) { const g = l.filter(x => x.nivel === 2).length, n = l.filter(x => x.nivel >= 1).length; return n ? { nivel: g ? 2 : 1, titulo: n === 1 ? 'Hay una cosa que mirar' : `Hay ${n} cosas que mirar` } : { nivel: 0, titulo: 'Tu portátil va bien' } }

/** Compara el día más cercano a hace un mes con lo de ahora. Hace falta al menos una semana */
export function antesYahora(historia, ahora = new Date()) {
  const hoy = historia.at(-1), edad = h => (ahora - new Date(h.fecha)) / 864e5, l = historia.filter(h => edad(h) >= 7); if (!hoy || !l.length) return null
  const a = l.reduce((x, y) => Math.abs(edad(y) - 30) < Math.abs(edad(x) - 30) ? y : x), filas = [], f = (nombre, k, pinta, menos, margen) => { if (a[k] == null || hoy[k] == null) return; const d = hoy[k] - a[k]; filas.push({ nombre, antes: pinta(a[k]), ahora: pinta(hoy[k]), cambio: Math.abs(d) < margen ? 'igual' : (d < 0) === menos ? 'mejor' : 'peor' }) }
  f('Espacio libre', 'libre', pesa, false, 2 * GB); f('Memoria usada', 'memoria', v => num(v) + ' %', true, 8); f('Se abren al encender', 'solos', v => son(v, 'programa', 'programas'), true, 1); f('Tarda en encender', 'encender', seg, true, 8); f('Temperatura', 'grados', v => v + ' °C', true, 8); f('Salud de la batería', 'bateria', v => v + ' %', false, 3)
  return filas.length ? { desde: a.fecha, filas } : null
}
/** A cada apagón, el driver que cambió en los tres días de antes */
export function relacionar(diario) { for (const a of diario) if (a.tipo === 'apagon') { const t = new Date(a.fecha), x = diario.find(b => b.tipo === 'driver' && t - new Date(b.fecha) > 0 && t - new Date(b.fecha) < 3 * 864e5); if (x) a.tras = { texto: x.texto, fecha: x.fecha } } return diario }
