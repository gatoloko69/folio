/* Qué puede hacer el dueño para que el portátil vaya mejor. Solo sale lo que se ha medido en su equipo, con lo que gana.
   gana: { bytes } en el disco, { memoria } al encender, { seg } al encender, o nada si no se puede medir: entonces se dice */
import { pesa, num, son } from './frases.mjs'
const GB = 1073741824, MB = 1048576
/** Lo que más vale dejar abierto: protección, sonido, ratón, gráfica y piezas del fabricante */
export const INTOCABLE = /defender|security|seguridad|antivirus|avast|\bavg\b|eset|kaspersky|bitdefender|norton|mcafee|malwarebytes|realtek|audio|synaptics|elan|touchpad|nvidia|\bamd\b|radeon|intel|\bhp\b|omen|autofirma|dnie|fnmt/i
const TIPO = { 24: 'DDR3', 26: 'DDR4', 34: 'DDR5' }

export function mejoras(d) {
  const r = [], pon = (id, titulo, pasos, gana, abre, mas = {}) => r.push({ id, titulo, pasos, gana, abre, ...mas }), s = d.sitios || {}, justo = d.disco && d.disco.libre / d.disco.total < 0.15
  if (s.papelera >= 300 * MB) pon('papelera', 'Vacía la papelera', 'Ábrela, mira que no haya nada tuyo que quieras, y vacíala.', { bytes: s.papelera }, 'papelera')
  if (s.temp >= 300 * MB) pon('temp', 'Limpia los archivos temporales', 'En la pantalla de Windows, entra en «Archivos temporales», desmarca Descargas si aparece y pulsa «Quitar archivos».', { bytes: s.temp }, 'almacenamiento')
  if (s.anterior >= 300 * MB) pon('anterior', 'Quita la copia de tu Windows anterior', 'Está en «Archivos temporales» como «Instalación anterior de Windows». Después no podrás volver a esa versión.', { bytes: s.anterior }, 'almacenamiento')
  if (s.instaladores?.bytes >= 300 * MB) pon('instaladores', `Borra ${son(s.instaladores.n, 'instalador viejo', 'instaladores viejos')} de Descargas`, `Llevan más de un mes ahí. ${s.instaladores.n === 1 ? 'Es' : 'Los más grandes son'} ${s.instaladores.nombres.join(', ')}. Los programas ya instalados no los necesitan.`, { bytes: s.instaladores.bytes }, 'descargas')
  for (const p of (d.arranque?.programas || []).filter(p => p.activo && !INTOCABLE.test(p.nombre + ' ' + p.exe) && (p.mem >= 100 * MB || p.seg >= 3)).slice(0, 4))
    pon('solo:' + p.nombre, `Quita ${p.nombre} del arranque`, 'Búscalo en la lista de Windows y apágalo. No se desinstala: lo abres tú cuando lo quieras.', { ...(p.mem ? { memoria: p.mem } : {}), ...(p.seg ? { seg: p.seg } : {}) }, 'arranque')
  if (d.dias >= 7) pon('reiniciar', 'Reinicia el portátil', `Llevas ${son(Math.floor(d.dias), 'día', 'días')} sin hacerlo. Usa «Reiniciar», no «Apagar».`, null)
  const e = d.piezas?.energia; if (e === 'ahorro') pon('energia', 'Cambia el modo de energía', 'Está en ahorro y Windows va más despacio a propósito. Ponlo en «Equilibrado» o «Máximo rendimiento» cuando esté enchufado.', null, 'energia')
  const nav = (d.uso?.programas || []).find(p => /^(google chrome|microsoft edge)$/i.test(p.nombre) && p.mem >= 1.5 * GB)
  if (nav) pon('navegador', /edge/i.test(nav.nombre) ? 'Haz que Edge duerma las pestañas' : 'Activa el ahorro de memoria de Chrome', `${nav.nombre} ocupa ${pesa(nav.mem)}. Está en su Configuración, en ${/edge/i.test(nav.nombre) ? '«Sistema y rendimiento»' : '«Rendimiento»'}. Las pestañas que no miras dejan de gastar.`, null)
  /* piezas: solo si lo medido dice que hacen falta */
  const llenos = (d.historia || []).filter(h => h.memoria >= 80).length, dias = (d.historia || []).filter(h => h.memoria != null).length, m = d.piezas?.memoria
  if (dias >= 5 && llenos / dias >= 0.5 && m?.total && m.total <= 8.5 * GB) pon('ram', 'Ponle más memoria', `${llenos} de los ${dias} días que he mirado estaba casi llena. Tienes ${pesa(m.total)}${m.tipo ? ' ' + m.tipo : ''}${m.huecos > m.usados ? ` y ${son(m.huecos - m.usados, 'hueco libre', 'huecos libres')}, según el portátil` : ''}. Antes de comprar, comprueba cuál admite tu modelo.`, null, '', { cuesta: true })
  if ((d.equipo?.discos || []).length && d.equipo.discos.every(x => x.mecanico)) pon('ssd', 'Cambia el disco por un SSD', 'El tuyo es de los que giran, y es lo que más frena a Windows al encender y al abrir programas. Un SSD se nota más que cualquier otra cosa.', null, '', { cuesta: true })
  const valor = x => x.cuesta ? -1 : x.gana?.bytes ? x.gana.bytes / GB * (justo ? 3 : 0.5) : x.gana?.memoria || x.gana?.seg ? (x.gana.memoria || 0) / GB * 8 + (x.gana.seg || 0) : 2
  return r.sort((a, b) => valor(b) - valor(a))
}
export const total = l => l.reduce((t, x) => ({ bytes: t.bytes + (x.gana?.bytes || 0), memoria: t.memoria + (x.gana?.memoria || 0) }), { bytes: 0, memoria: 0 })
/** Lo que ha mejorado de verdad entre dos miradas. Lo que ahora no se ha podido mirar no cuenta */
export function conseguido(antes, ahora) {
  if (!antes) return []; const r = [], N = { papelera: 'Papelera vaciada', temp: 'Temporales limpiados', anterior: 'Windows anterior quitado', instaladores: 'Instaladores borrados' }
  for (const [k, t] of Object.entries(N)) { const a = antes.sitios?.[k], b = ahora.sitios?.[k]; if (a != null && b != null && a - b >= 200 * MB) r.push({ texto: t, gana: pesa(a - b) + ' más de disco' }) }
  if (antes.solos && ahora.solos) for (const p of antes.solos) { const x = ahora.solos.find(y => y.nombre === p.nombre); if (p.activo && x && !x.activo) r.push({ texto: `${p.nombre} ya no se abre solo`, gana: p.mem ? pesa(p.mem) + ' menos de memoria al encender' : '' }) }
  return r
}
export function entenderPiezas(texto) {
  let v; try { v = JSON.parse(String(texto).replace(/^\uFEFF/, '').trim()) || {} } catch { return null }
  const l = [].concat(v.memoria || []).filter(m => m.b > 0), g = String(v.plan || '').toLowerCase(), o = String(v.modo || '').toLowerCase()
  return { memoria: l.length ? { total: l.reduce((a, m) => a + m.b, 0), usados: l.length, huecos: Number(v.huecos) || 0, tipo: TIPO[l[0].t] || '' } : null, energia: /a1841308-3541-4fab-bc81-f71556f20b4a/.test(g) || /961cc777-2547-4f9d-8174-7d86181b8a7a/.test(o) ? 'ahorro' : g ? 'normal' : '' }
}
export const ganancia = g => !g ? '' : [g.bytes ? `${pesa(g.bytes)} de disco` : '', g.memoria ? `${pesa(g.memoria)} de memoria` : '', g.seg ? `hasta ${num(g.seg, 1)} s al encender` : ''].filter(Boolean).join(' y ')
