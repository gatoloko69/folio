/* Nombres de archivo para muchas fotos: {nombre}, {n} y {fecha} */
export const limpio = t => { const n = String(t).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 120); return !n ? 'foto' : /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n) ? n + '_' : n }
export function nombrar(patron, { nombre, n, total, fecha }) {
  const cifras = Math.max(2, String(total).length); return limpio((patron.trim() || '{nombre}').replace(/\{nombre\}/gi, nombre).replace(/\{n\}/gi, String(n).padStart(cifras, '0')).replace(/\{fecha\}/gi, fecha || 'sin fecha'))
}
