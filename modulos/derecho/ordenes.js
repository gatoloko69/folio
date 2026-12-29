/* Las cuatro órdenes y qué archivos acepta cada una. Lo usan las pantallas, la parte de sistema y la prueba */
const FOTO = /\.(jpe?g|jfif|png|webp|bmp|avif|hei[cf]|gif|tiff?)$/i, OFICINA = /\.(docx?|odt|rtf|txt|xls[xm]?|ods|pptx?)$/i, PDF = /\.pdf$/i
export const tipo = f => PDF.test(f) ? 'pdf' : FOTO.test(f) ? 'foto' : /\.(xls[xm]?|ods)$/i.test(f) ? 'excel' : /\.pptx?$/i.test(f) ? 'ppt' : OFICINA.test(f) ? 'word' : null
/** Fotos que el motor de PDF no entiende: antes se pasan a JPG */
export const RARA = /\.(webp|avif|jfif|hei[cf])$/i
const QUIETA = /\.(jpe?g|jfif|png|webp|bmp|avif|hei[cf])$/i // un GIF puede moverse y un TIFF no se sabe abrir
export const ORDENES = [
  { clave: 'unir', icono: 'combine', titulo: 'Unir en un PDF', texto: 'Fotos, Word, Excel y PDF en un solo documento.', acepta: f => !!tipo(f), pide: 'documentos ni fotos que se puedan unir' },
  { clave: 'pdf', icono: 'file-text', titulo: 'Pasar a PDF', texto: 'Un PDF por cada archivo.', acepta: f => !!tipo(f) && !PDF.test(f), pide: 'archivos que se puedan pasar a PDF', carpeta: 'En PDF' },
  { clave: 'reducir', icono: 'shrink', titulo: 'Reducir tamaño', texto: 'Fotos y PDF que ocupan menos, para enviarlos.', acepta: f => PDF.test(f) || QUIETA.test(f), pide: 'fotos ni PDF', carpeta: 'Reducidos', cola: 'reducido' },
  { clave: 'fondo', icono: 'eraser', titulo: 'Quitar fondo', texto: 'Solo si el fondo es liso, de un color.', acepta: f => QUIETA.test(f), pide: 'fotos', carpeta: 'Sin fondo', cola: 'sin fondo' }
]
export const orden = k => ORDENES.find(o => o.clave === k)
export const NIVELES = {
  poco: { texto: 'Un poco', nota: 'Se ve igual', lado: 3000, calidad: 88, pdf: 'low' },
  medio: { texto: 'Equilibrado', nota: 'Para correo', lado: 1920, calidad: 82, pdf: 'mid' },
  mucho: { texto: 'Mucho', nota: 'Para WhatsApp', lado: 1280, calidad: 75, pdf: 'high' }
}
/** Uno solo se queda al lado del original. Varios van juntos a una carpeta, para no revolver la tuya */
export const destino = (o, total) => total > 1 ? { sub: o.carpeta, cola: '' } : { sub: '', cola: o.cola ? ' - ' + o.cola : '' }
