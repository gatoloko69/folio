/* Las dos ventanas del módulo: elegir el trozo de pantalla, y señalar o tapar antes de copiarlo */
export const abrir = async f => (await import(f.orden === 'zona' ? './zona.js' : './senalar.js')).abrir(f)
/** Los píxeles llegan de Windows con el azul y el rojo cambiados */
export function lienzoDe({ width, height, datos }) {
  const d = new Uint8ClampedArray(width * height * 4); for (let i = 0; i < d.length; i += 4) { d[i] = datos[i + 2]; d[i + 1] = datos[i + 1]; d[i + 2] = datos[i]; d[i + 3] = 255 }
  const c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d').putImageData(new ImageData(d, width, height), 0, 0); return c
}
