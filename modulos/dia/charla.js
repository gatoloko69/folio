/* Lo que Mi día contesta en el móvil: «¿qué me falta?», la lista de la compra, marcar un hábito y el resumen de la mañana. Sin IA: son reglas, y nada sale del móvil para entenderlo */
import * as L from './logica.js'
const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), may = t => t ? t[0].toUpperCase() + t.slice(1) : '', y = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1), cuantas = (n, s, p) => n === 1 ? s : `${n} ${p}`
/** Hábitos que hoy siguen pendientes: sin marcar hoy y sin llegar a los días de la semana */
export const habitos = (D, hoy) => D.habitos.filter(h => !h.dias[hoy] && L.enSemana(h, L.lunes(hoy)) < h.meta)
export function falta(D, hoy) {
  const cosas = L.delDia(D, hoy).filter(c => !L.hecha(c, hoy)), h = habitos(D, hoy), p = [cosas.length ? cuantas(cosas.length, 'una cosa', 'cosas') : '', h.length ? cuantas(h.length, 'un hábito', 'hábitos') : ''].filter(Boolean)
  return { cosas, habitos: h, dicho: p.length ? `Te ${cosas.length + h.length === 1 ? 'queda' : 'quedan'} ${y(p)}` : 'No te queda nada para hoy' }
}
const corto = t => t.length > 60 ? t.slice(0, 58).trimEnd() + '…' : t, cuando = c => c.h ? ` a las ${L.corta(c.h)}` : ''
export function avisoFalta(D, hoy) { const f = falta(D, hoy); return { titulo: f.dicho, texto: [...f.cosas.map(c => corto(c.t) + cuando(c)), ...f.habitos.map(h => h.n)].slice(0, 8).join(', ') || 'Todo hecho por hoy.' } }
export function resumen(D, hoy) {
  const l = L.delDia(D, hoy).filter(c => !L.hecha(c, hoy)), a = L.atrasadas(D, hoy), con = l.find(c => c.h), o = [], fe = D.ajustes.festivos && L.festivo(hoy), flojo = D.habitos.map(h => ({ h, n: L.enSemana(h, L.lunes(hoy)), d: 7 - L.semanal(hoy) })).filter(x => x.n < x.h.meta).sort((p, q) => (p.d - (p.h.meta - p.n)) - (q.d - (q.h.meta - q.n)))[0]
  if (fe) o.push(`Es festivo: ${fe}.`); if (con) o.push(`${l[0] === con && l.length > 1 ? 'La primera' : 'Con hora'}, «${corto(con.t)}» a las ${L.corta(con.h)}.`); const sin = l.filter(c => c !== con).slice(0, 3); if (sin.length) o.push(`${con ? 'También' : 'Para hoy'}: ${y(sin.map(c => corto(c.t)))}.`)
  if (a.length) o.push(a.length === 1 ? `Se quedó sin hacer «${corto(a[0].t)}».` : `Se quedaron sin hacer ${a.length} cosas.`); if (flojo) o.push(`Hábito pendiente: ${flojo.h.n}, ${flojo.n} de ${flojo.h.meta} esta semana.`)
  return { titulo: `Buenos días. ${l.length ? `Hoy tienes ${cuantas(l.length, 'una cosa', 'cosas')}` : 'Hoy no tienes nada apuntado'}`, texto: o.join(' ') || 'Día libre.', atrasadas: a }
}
const NUM = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }
const VACIAS = new Set(['ya', 'he', 'hoy', 'la', 'el', 'los', 'las', 'un', 'una', 'de', 'del', 'al', 'a', 'que', 'mi', 'me', 'en', 'con', 'por', 'para', 'y', 'lo']), palabras = t => llano(t).split(/[^a-z0-9ñ]+/).filter(p => p && !VACIAS.has(p)), raiz = p => p.replace(/(?:ando|iendo|ado|ido|ar|er|ir|os|as|es|o|a|e|s)$/, '') || p
/** El que comparte todas sus palabras, o casi, con lo dicho. Si hay duda entre dos, ninguno */
function parecido(t, l, nombre) { const P = new Set(palabras(t).map(raiz)); const n = l.map(o => { const q = palabras(nombre(o)).map(raiz); return { o, s: q.length ? q.filter(p => P.has(p)).length / Math.min(q.length, 2, P.size) : 0 } }).filter(x => x.s >= 1).sort((a, b) => b.s - a.s); return n.length && (n.length === 1 || n[0].s > n[1].s) ? n[0].o : null }
const trozos = t => t.split(/,|;|\s+y\s+|\s+e\s+(?=[ihIH])/).map(x => x.trim().replace(/^(?:unos|unas|un|una|el|la|los|las)\s+/i, '').replace(/[.!]+$/, '')).filter(Boolean).slice(0, 40).map(may)
/** Qué quiere quien escribe. Devuelve { tipo, … } y no cambia nada: quien pinta decide */
export function entiende(texto, D, hoy, hora, notas = false) { // «notas»: quien pregunta sabe hacer una nota; a los demás no se les contesta con eso
  const t = texto.replace(/\s+/g, ' ').trim().slice(0, 300), s = llano(t).replace(/[¿?¡!]/g, '').trim(); if (!s) return { tipo: 'nada' }
  if (/^(?:y )?(?:(?:recuerda(?:me)?|dime|avisa(?:me)?)(?: de)? )?(?:lo )?que (?:me|nos) (?:falta|queda)|^que (?:tengo|hay) pendiente|^(?:mis )?pendientes$|^que me he dejado/.test(s)) { const r = /recuerda|avisa/.test(s) || /\ba las? \d|\bdentro de|\ben (?:una|media|\d)/.test(s) ? momentoDe(s, hoy, hora) : null; return r ? { tipo: 'recuerda', ...r } : { tipo: 'falta' } }
  if (/^(?:dime |ver )?(?:que (?:tengo|hay|toca)|como (?:va|tengo|esta))(?: (?:que hacer|apuntado|para))?\b/.test(s) && !/lista|compra/.test(s)) { const r = L.entender(s.replace(/^(?:dime |ver )?(?:que (?:tengo|hay|toca)|como (?:va|tengo|esta))(?: que hacer| apuntado)?(?: para)?/, 'x'), hoy); return { tipo: 'dia', d: r.d || hoy } }
  if (/(?:que|cual).*(?:lista|compra)|^(?:ver )?(?:la )?(?:lista de la )?compra$/.test(s) && !/^(?:apunta|anade|pon|mete)/.test(s)) return { tipo: 'verlista', l: D.listas.find(l => /compra/.test(llano(l.n)))?.id || D.listas[0]?.id }
  const m = /^(?:(?:apunta(?:me)?|a[nñ][aá]de(?:me)?|pon(?:me)?|mete|agrega)\s+)?(.+?)\s+(?:en|a)\s+(?:la\s+)?(?:lista(?:\s+(?:de\s+la|de|del))?\s+)?(.+?)[.!]?$/i.exec(t)
  if (m && (/^(?:apunta|a[nñ][aá]de|pon|mete|agrega)/i.test(t) || /\blista\b/i.test(t))) { const q = llano(m[2]), l = D.listas.find(x => { const n = llano(x.n); return n === q || q.length > 3 && palabras(x.n).some(p => p === q.replace(/^lista (?:de )?(?:la )?/, '')) }); if (l) return { tipo: 'lista', l: l.id, cosas: trozos(m[1]) } }
  const nt = /^(?:(?:apunta(?:me)?|a[nñ][aá]de|crea|haz(?:me)?|pon) )?(?:una |nueva |una nueva )?nota(?: nueva)?(?: que diga| de|:)?\s+(.+)$/i.exec(t); if (nt && notas) return { tipo: 'nota', t: may(nt[1]) }
  const c = /^(?:compra(?:r)?:|para la compra:?|a la compra:?|falta(?:n)? (?!el |la ))\s*(.+)$/i.exec(t); if (c) { const l = D.listas.find(x => /compra/.test(llano(x.n))); if (l) return { tipo: 'lista', l: l.id, cosas: trozos(c[1]) } }
  const k = /^(?:ya )?(?:(?:me )?he |hoy he |suma(?:r)? |anade |\+ ?)/.test(s) && /(?:^|[ +])(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d{1,2})?|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)(?: ([a-zñ]+))?/.exec(s)
  if (k) { const n = NUM[k[1]] || +(/^\d{1,3}(\.\d{3})+$/.test(k[1]) ? k[1].replace(/\./g, '') : k[1].replace(',', '.')), P = new Set(palabras(s).map(raiz)), l = D.habitos.filter(h => h.pide), u = l.filter(h => k[2] && h.pide.u && raiz(llano(h.pide.u)) === raiz(k[2])), h = u.length === 1 ? u[0] : (u.length ? u : k[2] ? [] : l).find(h => palabras(h.n).some(p => P.has(raiz(p)))); if (h && n > 0) return { tipo: 'cantidad', id: h.id, n: h.n, c: n } }
  if (/^(?:ya )?(?:he |hecho\b|marca(?:r)?\b|acabo de |tacha\b|ya esta\b|quita\b)/.test(s)) {
    const r = s.replace(/^(?:ya )?(?:he |hecho|marca(?:r)?|acabo de |tacha|ya esta|quita)(?: hecho)?\s*/, ''), abiertas = [...L.delDia(D, hoy).filter(x => !L.hecha(x, hoy)).map(x => ({ q: 'cosa', id: x.id, n: x.t })), ...D.habitos.filter(h => !h.dias[hoy]).map(h => ({ q: 'habito', id: h.id, n: h.n })), ...D.cosas.filter(x => !x.d && !x.ok && !x.k).map(x => ({ q: 'suelta', id: x.id, n: x.t }))], p = parecido(r, abiertas, o => o.n); return p ? { tipo: 'hecho', ...p } : { tipo: 'noencuentro', que: r }
  }
  const r = L.entender(t, hoy, D.ajustes.aviso); if (!r.t) return { tipo: 'nada' }; if (!r.d) { r.d = hoy; if (r.h && r.h < hora) r.d = L.suma(hoy, 1) } return { tipo: 'apunta', cosa: r }
}
function momentoDe(s, hoy, hora) { const m = /(?:en|dentro de) (media hora|(una|\d+) (hora|minuto)s?)/.exec(s); if (m) { const n = m[1] === 'media hora' ? 30 : (m[2] === 'una' ? 1 : +m[2]) * (m[3] === 'hora' ? 60 : 1), t = new Date(Date.now() + Math.min(1440, n) * 6e4); return { d: L.diaDe(t), h: L.horaDe(t) } } const r = L.entender('x ' + s.replace(/^.*?(?:falta|queda|pendiente|dejado)/, ''), hoy); return r.h ? { h: r.h, d: r.d || (r.h <= hora ? L.suma(hoy, 1) : hoy) } : null }
/** Lo que cambia cada respuesta, para darlo a quien guarda: cambia(efecto(r, hoy)). Lo usan Folio, el móvil y el asistente. Vacío si solo es enseñar algo */
export function efecto(r, hoy) {
  if (r.tipo === 'lista') return x => { for (const t of r.cosas) { const ya = x.cosas.find(c => !c.d && !c.k && c.l === r.l && c.t.toLowerCase() === t.toLowerCase()); if (ya) ya.ok = false; else x.cosas.push({ id: L.nuevoId(), t, g: 'personal', d: null, l: r.l }) } const l = x.listas.find(l => l.id === r.l); if (l) l.m = Date.now() }
  if (r.tipo === 'nota') { const id = r.id ||= L.nuevoId(); return x => { x.listas.push({ id, n: r.t.length > 60 ? '' : r.t, m: Date.now() }); if (r.t.length > 60) x.cosas.push({ id: L.nuevoId(), t: r.t, g: 'personal', d: null, l: id, k: 't', o: 1 }) } }
  if (r.tipo === 'cantidad') return x => { const h = x.habitos.find(h => h.id === r.id); if (h?.pide) L.pon(h, hoy, L.lleva(h, hoy) + r.c) }
  if (r.tipo === 'hecho') return x => { if (r.q === 'habito') { const h = x.habitos.find(h => h.id === r.id); if (h && !h.dias[hoy]) L.marcaDia(h, hoy); return } const c = x.cosas.find(c => c.id === r.id); if (!c) return; if (r.q === 'cosa') c.hecho = [...c.hecho || [], hoy]; else c.ok = true }
  return null
}
