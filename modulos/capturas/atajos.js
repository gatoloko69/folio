/* Los atajos que se pueden elegir. «mod» y «tecla» son los números con los que Windows los guarda en el acceso directo (1 Mayús, 2 Ctrl, 4 Alt) */
export const ATAJOS = [
  { clave: 'r', texto: 'Ctrl + Alt + R', win: 'Ctrl+Alt+R', mod: 6, tecla: 0x52 },
  { clave: 's', texto: 'Ctrl + Alt + S', win: 'Ctrl+Alt+S', mod: 6, tecla: 0x53 },
  { clave: 'x', texto: 'Ctrl + Alt + X', win: 'Ctrl+Alt+X', mod: 6, tecla: 0x58 },
  { clave: 'fnueve', texto: 'Ctrl + Mayús + F9', win: 'Ctrl+Shift+F9', mod: 3, tecla: 0x78 }
]
export const atajo = k => ATAJOS.find(a => a.clave === k)
/** Lee las teclas dentro de un acceso directo de Windows (.lnk): dos bytes en la posición 64 */
export const teclasDe = b => b.length < 76 || b[0] !== 0x4c ? null : ATAJOS.find(a => a.tecla === b[64] && a.mod === b[65])?.clave || null
const dos = n => String(n).padStart(2, '0')
export const nombre = (d = new Date()) => `Captura ${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} a las ${dos(d.getHours())}.${dos(d.getMinutes())}.${dos(d.getSeconds())}`
