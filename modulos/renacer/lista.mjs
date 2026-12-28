/* La lista de recordatorios y la hoja que se guarda en el USB. «si»: solo sale cuando se ha visto en el portátil */
export const COSAS = [
  { id: 'copia', fase: 'antes', titulo: 'Hacer la copia en el USB', solo: true, pasos: 'Se marca sola cuando termina sin fallos.' },
  { id: 'comprobar', fase: 'antes', titulo: 'Desenchufar el USB, volver a enchufarlo y comprobar la copia', solo: true, pasos: 'Al desenchufarlo te aseguras de que se lee del USB de verdad, y no de la memoria del portátil. Se marca sola.' },
  { id: 'otrousb', fase: 'antes', titulo: 'Tener otro USB distinto para instalar Windows', pasos: 'Al preparar el USB de instalación se borra todo lo que tenga dentro. Nunca uses el de la copia.' },
  { id: 'certificados', fase: 'antes', titulo: 'Exportar los certificados digitales', pasos: 'Busca en Inicio «Administrar certificados de usuario». Entra en Personal y luego en Certificados. Clic derecho en el tuyo, Todas las tareas, Exportar. Elige exportar la clave privada y ponle una contraseña que recuerdes.' },
  { id: 'contrasenas', fase: 'antes', titulo: 'Poner a salvo las contraseñas del navegador', pasos: 'Lo más fácil es activar la sincronización con tu cuenta y mirar en el móvil que están. Si las exportas a un archivo, cualquiera puede leerlo: bórralo cuando las hayas recuperado.' },
  { id: 'entrar', fase: 'antes', titulo: 'Entrar en tu correo desde el móvil, sin usar el portátil', pasos: 'Si el código para entrar solo te llega a este portátil, después de formatear te quedarías fuera.' },
  { id: 'bitlocker', fase: 'antes', titulo: 'Buscar la clave de recuperación de Windows', pasos: 'Algunos portátiles cifran el disco y la piden de golpe. Está en account.microsoft.com/devices/recoverykey. Si no sale ninguna, seguramente no la necesitas.' },
  { id: 'driver', fase: 'antes', titulo: 'Guardar en el USB el driver de la wifi', pasos: 'Windows recién instalado a veces no reconoce la wifi, y sin internet no puedes bajar nada. Descárgalo de la web del fabricante de tu portátil.' },
  { id: 'wifi', fase: 'antes', titulo: 'Apuntar la clave de la wifi', pasos: 'Suele estar en una pegatina del router.' },
  { id: 'licencias', fase: 'antes', titulo: 'Apuntar las licencias de los programas de pago', pasos: 'Busca en tu correo «licencia», «clave de producto» o «factura». Algunos programas piden desactivarlos antes en el portátil viejo.' },
  { id: 'folio', fase: 'antes', titulo: 'Guardar en el USB el .zip de Folio', pasos: 'Lo necesitas para volver a tener Folio y recuperar sus ajustes.' },
  { id: 'favoritos', fase: 'antes', titulo: 'Guardar los favoritos del navegador', pasos: 'Se guardan solos si tienes la sincronización activada. Si no, expórtalos desde el administrador de favoritos.' },
  { id: 'correo', fase: 'antes', si: true, titulo: 'Guardar el correo que solo está en el portátil', pasos: 'Comprueba en la web de tu correo si están los mensajes antiguos. Los que no estén hay que copiarlos.' },
  { id: 'whatsapp', fase: 'antes', si: true, titulo: 'Tener el móvil a mano para volver a vincular WhatsApp', pasos: 'Las conversaciones están en el móvil. Guarda aparte los archivos que hayas descargado en el portátil.' },
  { id: 'notas', fase: 'antes', si: true, titulo: 'Guardar las Notas rápidas de Windows', pasos: 'Abre Notas rápidas, entra en Configuración e inicia sesión para sincronizarlas. O copia el texto en un documento.' },
  { id: 'juegos', fase: 'antes', si: true, titulo: 'Guardar las partidas', pasos: 'Mira en las carpetas «Saved Games» y «My Games», y si el juego las guarda en la nube.' },
  { id: 'drivers', fase: 'despues', titulo: 'Pasar Windows Update hasta que no salga nada', pasos: 'Configuración, Windows Update, Buscar actualizaciones. Reinicia y repite. Así entran casi todos los drivers.' },
  { id: 'activado', fase: 'despues', titulo: 'Comprobar que Windows está activado', pasos: 'Configuración, Sistema, Activación.' },
  { id: 'recuperar', fase: 'despues', titulo: 'Recuperar los ajustes de Folio', solo: true, pasos: 'En la parte «Recuperar» de Renacer. Se marca sola.' },
  { id: 'devolver', fase: 'despues', titulo: 'Devolver tus carpetas a su sitio', pasos: 'Abre la copia, entra en «Archivos» y copia cada carpeta. No la muevas: deja la del USB donde está.' },
  { id: 'abrir', fase: 'despues', titulo: 'Abrir unos cuantos archivos al azar', pasos: 'Un documento, una foto y un Excel de carpetas distintas.' },
  { id: 'instalarcert', fase: 'despues', titulo: 'Instalar los certificados y probar uno', pasos: 'Doble clic en el archivo exportado. Al instalarlo, marca la clave como exportable, para poder sacarla la próxima vez. Luego entra con él en alguna web oficial.' },
  { id: 'borrarclaves', fase: 'despues', titulo: 'Borrar el archivo de contraseñas, si lo exportaste', pasos: 'Bórralo del USB y vacía la papelera.' },
  { id: 'esperar', fase: 'despues', titulo: 'No borrar el USB durante un mes', pasos: 'Lo que falta suele echarse de menos al cabo de unas semanas.' }
]
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
export const visibles = (l, visto = {}) => [...COSAS.filter(c => !l.ocultas?.includes(c.id) && (!c.si || visto[c.id] || l.vistas?.includes(c.id))), ...(l.propias || [])]
/** Una página que se abre en cualquier móvil u ordenador, sin Folio. No lleva nombres de certificados ni de redes */
export function hoja(l, r) {
  const parte = (f, t) => `<h2>${t}</h2><ul>${visibles(l).filter(c => c.fase === f).map(c => `<li class="${l.hechas?.[c.id] ? 'si' : ''}"><b>${esc(c.titulo)}</b>${c.pasos ? `<p>${esc(c.pasos)}</p>` : ''}</li>`).join('')}</ul>`
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lista para formatear</title><style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui,sans-serif;max-width:640px;margin:32px auto;padding:0 20px}h1{font-size:27px;line-height:1.2}h2{font-size:20px;margin:36px 0 8px}ul{list-style:none;padding:0;margin:0}li{padding:12px 0 12px 36px;border-bottom:1px solid #8884;position:relative}li:before{content:"";position:absolute;left:0;top:15px;width:18px;height:18px;border:2px solid;border-radius:5px;box-sizing:border-box;opacity:.6}li.si:before{content:"✓";font-size:14px;line-height:15px;text-align:center}li.si b{text-decoration:line-through;opacity:.6}p{margin:3px 0 0;opacity:.8}</style>
<h1>Lista para formatear</h1><p>Copia del ${esc(new Date(r.fecha).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' }))}. ${r.estado === 'completa' ? 'Terminó sin fallos.' : 'Atención: esta copia no está completa.'}</p><p>Tus archivos están en la carpeta «Archivos» y se abren con normalidad. Esta hoja también se puede leer desde otro ordenador.</p>${parte('antes', 'Antes de formatear')}${parte('despues', 'Después de formatear')}</html>\n`
}
