/* Chuleta: solo atajos que el programa atiende de verdad */
import { el, S, modal } from './core.js'
const D = 'doc', P = 'pdf'
export const CHEAT = [
  ['General', null, [['Buscar una acción o un documento', 'Ctrl+K'], ['Abrir o cerrar el asistente', 'Ctrl+J'], ['Abrir esta chuleta', 'F1'], ['Personalizar el aspecto', 'Ctrl+,'], ['Documento nuevo', 'Ctrl+N'], ['Abrir archivo', 'Ctrl+O'], ['Guardar', 'Ctrl+S'], ['Guardar como', 'Ctrl+Mayús+S'], ['Imprimir', 'Ctrl+P'], ['Cerrar pestaña', 'Ctrl+W'], ['Pestaña siguiente', 'Ctrl+Tab'], ['Pestaña anterior', 'Ctrl+Mayús+Tab'], ['Deshacer', 'Ctrl+Z'], ['Rehacer', 'Ctrl+Y'], ['Buscar', 'Ctrl+F']]],
  ['Escribir: letra', D, [['Negrita', 'Ctrl+B'], ['Cursiva', 'Ctrl+I'], ['Subrayado', 'Ctrl+U'], ['Tachado', 'Ctrl+Mayús+X'], ['Resaltar', 'Ctrl+Mayús+H'], ['Quitar formato', 'Ctrl+Alt+C'], ['Poner un enlace al texto elegido', 'Ctrl+K'], ['Pegar sin formato', 'Ctrl+Mayús+V'], ['Seleccionar todo', 'Ctrl+A']]],
  ['Escribir: párrafo', D, [['Título 1 a Título 6', 'Alt+1 … 6'], ['Volver a texto normal', 'Alt+0'], ['Lista con viñetas', 'Ctrl+Mayús+8'], ['Lista numerada', 'Ctrl+Mayús+7'], ['Aumentar sangría', 'Ctrl+M'], ['Reducir sangría', 'Ctrl+Mayús+M'], ['Alinear a la izquierda', 'Ctrl+Mayús+L'], ['Centrar', 'Ctrl+Mayús+E'], ['Alinear a la derecha', 'Ctrl+Mayús+R'], ['Justificar', 'Ctrl+Mayús+J']]],
  ['Escribir: página', D, [['Salto de página', 'Ctrl+Intro'], ['Encabezado o pie', '*Doble clic arriba o abajo'], ['Número de página, dentro del encabezado o pie', 'Ctrl+Mayús+Alt+P'], ['Actualizar índice y campos', 'F9'], ['Siguiente celda de una tabla', 'Tab']]],
  ['Hoja de cálculo', 'sheet', [['Cambiar lo que hay en una celda', 'F2'], ['Escribir una fórmula', '*Empieza por ='], ['Separar los datos de una fórmula', '*Con punto y coma'], ['Seleccionar todo', 'Ctrl+A'], ['Copiar y pegar', 'Ctrl+C / V'], ['Otra línea en la misma celda', 'Alt+Intro'], ['Deshacer', 'Ctrl+Z'], ['Hoja nueva', 'Ctrl+N']]],
  ['Comparar versiones', null, [['Diferencia siguiente', '*Flecha abajo'], ['Diferencia anterior', '*Flecha arriba']]],
  ['PDF: moverse', P, [['Página siguiente', 'Av Pág'], ['Página anterior', 'Re Pág'], ['Primera página', 'Ctrl+Inicio'], ['Última página', 'Ctrl+Fin'], ['Acercar', 'Ctrl++'], ['Alejar', 'Ctrl+-'], ['Tamaño real', 'Ctrl+0'], ['Zoom con el ratón', '*Ctrl + rueda'], ['Leer, Editar, Comentar, Páginas, Herramientas', 'Alt+1 … 5']]],
  ['PDF: editar texto', P, [['Cambiar un párrafo', '*Editar y clic en él'], ['Aplicar el cambio', 'Ctrl+Intro'], ['Cancelar el cambio', 'Esc'], ['Negrita, cursiva, subrayado', 'Ctrl+B / I / U'], ['Mover un texto', '*Arrastra el icono de las flechas']]],
  ['PDF: páginas', P, [['Seleccionar varias', '*Ctrl + clic'], ['Seleccionar un tramo', '*Mayús + clic'], ['Seleccionar todas', 'Ctrl+A'], ['Borrar las elegidas', 'Supr'], ['Cambiar el orden', '*Arrástralas'], ['Ir a una página', '*Doble clic en ella']]]
]
const keys = t => {
  const s = el('span', { className: 'keys' }); if (t[0] === '*') { s.textContent = t.slice(1); return s }
  const [combo, rest] = t.split(/ (?=[…/])/, 2), tail = t.slice(combo.length)
  combo.replace('++', '+＋').split('+').forEach(k => s.append(el('kbd', { textContent: k === '＋' ? '+' : k }))); if (tail) s.append(tail.trim()); return s
}
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function cheatSheet() {
  if (!document.querySelector('#modal').hidden) return
  const kind = S.cur?.kind === 'doc' ? D : S.cur?.kind === 'sheet' ? 'sheet' : S.cur ? P : null
  const list = [...CHEAT].sort((a, b) => (kind && b[1] === kind) - (kind && a[1] === kind)), cols = el('div', { className: 'cols' }), q = el('input', { type: 'text', placeholder: 'Buscar, por ejemplo: centrar' })
  const draw = () => {
    const w = plain(q.value.trim()); cols.replaceChildren(...list.map(([t, , rows]) => { const r = rows.filter(x => !w || plain(t + ' ' + x[0] + ' ' + x[1]).includes(w)); return r.length ? el('section', {}, el('h3', { textContent: t }), ...r.map(x => el('div', { className: 'k' }, el('span', { textContent: x[0] }), keys(x[1])))) : null }).filter(Boolean))
    if (!cols.children.length) cols.append(el('p', { className: 'no', textContent: 'No hay ningún atajo con ese nombre.' }))
  }
  q.oninput = draw; draw(); modal({ title: 'Chuleta de atajos', width: 820, body: el('div', { className: 'cheat' }, q, cols) })
}
