/* Qué quiere quien escribe, sin IA: son reglas, y nada sale del ordenador. No cambia nada: solo lo dice */
import * as C from '../dia/charla.js'
import * as L from '../dia/logica.js'
export const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[¿?¡!«»"]/g, ' ').replace(/\s+/g, ' ').trim()
const COSA = '(?:documentos?|contrato|pdf|word|excel|hoja|archivo|texto|carta|informe|factura|articulo|presupuesto|pagina|tabla)'
const SALUDO = /^(?:hola|buenas|buenos dias|buenas tardes|buenas noches|ayuda|que (?:puedes|sabes) hacer|como (?:funcionas|te uso))(?: folio| asistente)?$/
const BUSCA = /^(?:busca(?:me|r)?|encuentra(?:me)?|encontrar|localiza(?:r)?|donde (?:esta|estan|tengo|guarde|puse)|en que documento (?:sale|pone|aparece|esta))\s+(?:(?:el |los |mis |un |algun )?(?:documentos?|archivos?|papeles)\s+(?:que (?:pone|ponga|dice|diga|hable de)|de(?:l)?(?: la| el)?|con|donde (?:sale|pone))\s+)?/
const LEE = new RegExp(`^(?:me )?(?:haz(?:me)? un resumen|resumen\\b|resume(?:me|melo|lo)?\\b|resumir\\b|traduce(?:me|melo|lo)?\\b|traducir\\b|explica(?:me|melo|lo)?\\b)|\\bde que (?:va|trata|habla)\\b|\\b(?:que (?:pone|dice)|segun|sobre|en|de) (?:este|esta|el|la) ${COSA}(?: abiert[oa])?$|\\b(?:este|esta) ${COSA}\\b`)
const ESCRIBE = /^(?:me )?(?:redacta(?:me)?|escribe(?:me)?|reescribe(?:me|lo)?|inventa(?:me)?|dame ideas|corrige(?:me)? (?:esto|este texto|esta frase))\b/
const APUNTA = /^(?:por favor )?(?:apunta(?:me|melo)?|anota(?:me)?|agenda(?:me)?|recuerda(?:me)?|avisa(?:me)?|tengo que|tengo (?=.*\b(?:cita|reunion|dentista|medico)\b))/
const SOBRA = new Set('quiero quisiera querria necesito puedo puedes podrias como se hace hacer hago para por favor porfa me mi mis ayudame dos tres cuatro varios varias unos unas algun alguna esto eso aqui folio abre abrir abreme abra ve ir a al el la los las un una de del en con que lleva llevame y lo este esta'.split(' '))
/** Lo que de verdad cuenta de una orden: «quiero unir dos PDF» es «unir pdf» */
export const limpia = t => llano(t).split(/[^\p{L}\d]+/u).filter(p => p && !SOBRA.has(p) && !/^\d+$/.test(p)).join(' ')
export const esPregunta = t => /[¿?]/.test(t) || /^(?:que|quien|cual|cuales|cuanto|cuanta|cuantos|cuantas|cuando|donde|por que|como)\b/.test(llano(t))
/** El tiempo de la pregunta y nada más: «qué tengo mañana» sí, «cómo está mi portátil» no */
const soloDia = (s, hoy) => L.entender('x ' + s.replace(/^(?:dime |ver )?(?:que (?:tengo|hay|toca)|como (?:va|tengo|esta))(?: que hacer| apuntado)?(?: para)?/, ''), hoy).t.toLowerCase().replace(/ (?:el dia|mi dia|dia)$/, '') === 'x'
export function entiende(texto, { D = null, hoy = L.diaDe(), hora = L.horaDe() } = {}) {
  const t = String(texto).replace(/\s+/g, ' ').trim(), s = llano(t).replace(/[.!]+$/, ''); if (!s) return { tipo: 'nada' }
  if (SALUDO.test(s)) return { tipo: 'saludo' }
  const b = BUSCA.exec(s); if (b) { const q = s.slice(b[0].length).replace(/^(?:(?:el|la|los|las|mi|mis|un|una|lo|del|de) )+/, '').trim(); if (q) return { tipo: 'busca', q } }
  if (D) {
    const u = t.replace(/^\s*(?:por favor,?\s+)?(?:an[oó]ta(?:me)?|ag[eé]nda(?:me)?)\s+/i, 'apunta ').replace(/\s+en (?:mi d[ií]a|el calendario|la agenda)[.!]?$/i, ''), r = C.entiende(u, D, hoy, hora), pide = APUNTA.test(s)
    if (r.tipo === 'dia') { if (soloDia(s, hoy)) return { tipo: 'dia', r } } else if (r.tipo === 'noencuentro') { if (/^(?:ya )?(?:he |hecho|acabo de |tacha)/.test(s)) return { tipo: 'dia', r } } else if (r.tipo === 'apunta') {
      if (pide) return { tipo: 'dia', r }
      const e = L.entender(u, hoy); if (e.d && e.h && e.t && !esPregunta(t) && !LEE.test(s) && t.length < 120) return { tipo: 'dia', r } // «dentista el martes a las 10»
    } else if (r.tipo !== 'nada') return { tipo: 'dia', r }
  }
  if (LEE.test(s)) return { tipo: 'lee', largo: t.length > 160 } // si trae el texto dentro, no hace falta un documento
  if (ESCRIBE.test(s)) return { tipo: 'escribe' }
  const abre = /^(?:abre(?:me)?|abrir|ensename)\s+(.+)$/.exec(s)
  return { tipo: 'accion', q: limpia(s), abre: abre ? abre[1].replace(/^(?:(?:el|la|los|las|mi|mis|un|una) )+/, '') : null, pregunta: esPregunta(t) }
}
