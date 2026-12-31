/* Lo que Mi día sabe hacer con fechas, sin tocar la pantalla ni el disco. Los días son textos «2027-01-13» y las horas «16:00»: así no dependen del cambio de hora */
export const TIPOS = { trabajo: 'Trabajo', personal: 'Personal', pagos: 'Pagos', salud: 'Salud' }
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const p2 = n => String(n).padStart(2, '0'), num = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5, de = n => new Date(n * 864e5).toISOString().slice(0, 10)
export const esDia = d => typeof d === 'string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(num(d)) && de(num(d)) === d, esHora = h => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h)
export const diaDe = (t = new Date()) => `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`, horaDe = (t = new Date()) => `${p2(t.getHours())}:${p2(t.getMinutes())}`
export const suma = (d, n) => de(num(d) + n), entre = (a, b) => num(b) - num(a)
/** 0 es lunes */
export const semanal = d => (num(d) + 3) % 7, lunes = d => suma(d, -semanal(d))
export const diasMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate()
export const sumaMes = (d, n) => { const t = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + n, a = Math.floor(t / 12), m = t % 12 + 1; return `${a}-${p2(m)}-${p2(Math.min(+d.slice(8), diasMes(a, m)))}` }
export const minutos = h => +h.slice(0, 2) * 60 + +h.slice(3), deMinutos = n => { n = Math.max(0, Math.min(1439, Math.round(n))); return `${p2(Math.floor(n / 60))}:${p2(n % 60)}` }
export const corta = h => h.replace(/^0/, '')
/** Momento real, en la hora del ordenador */
export const momento = (d, h) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), +h.slice(0, 2), +h.slice(3)).getTime()

/* ---------- decir las fechas ---------- */
export const largo = (d, hoy) => `${DIAS[semanal(d)]} ${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}${hoy && d.slice(0, 4) !== hoy.slice(0, 4) ? ' de ' + d.slice(0, 4) : ''}`
export function cerca(d, hoy) {
  const n = entre(hoy, d); if (n === 0) return 'hoy'; if (n === 1) return 'mañana'; if (n === 2) return 'pasado mañana'; if (n === -1) return 'ayer'
  if (n > 0 && n < 7) return 'el ' + DIAS[semanal(d)]; if (n > 0 && n <= 21) return `en ${n} días`; return `el ${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}${d.slice(0, 4) !== hoy.slice(0, 4) ? ' de ' + d.slice(0, 4) : ''}`
}
const junta = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1)
export const repite = c => !c.r ? '' : c.r.c === 'dia' ? 'Todos los días' : c.r.c === 'semana' ? 'Cada ' + junta(c.r.dias.map(i => DIAS[i])) : c.r.c === 'mes' ? 'El ' + +c.d.slice(8) + ' de cada mes' : 'Cada año'
export const dichoAviso = (a, h) => a === null || a === undefined ? '' : !h ? (a ? 'Aviso el día antes, a las 9:00' : 'Aviso ese día, a las 9:00') : a === 0 ? 'Aviso a la hora' : a >= 1440 ? `Aviso ${a === 1440 ? 'un día' : a / 1440 + ' días'} antes` : a >= 60 && a % 60 === 0 ? `Aviso ${a === 60 ? 'una hora' : a / 60 + ' horas'} antes` : `Aviso ${a} minutos antes`

/* ---------- festivos de toda España ---------- */
export function festivo(d) {
  const f = { '01-01': 'Año Nuevo', '01-06': 'Reyes', '05-01': 'Día del Trabajo', '08-15': 'La Asunción', '10-12': 'Fiesta Nacional', '11-01': 'Todos los Santos', '12-06': 'La Constitución', '12-08': 'La Inmaculada', '12-25': 'Navidad' }[d.slice(5)]; if (f) return f
  if (d.slice(5, 7) !== '03' && d.slice(5, 7) !== '04') return ''
  const y = +d.slice(0, 4), a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114
  return entre(d, `${y}-${p2(Math.floor(n / 31))}-${p2(n % 31 + 1)}`) === 2 ? 'Viernes Santo' : ''
}

/* ---------- qué hay cada día ---------- */
export function cae(c, d) {
  if (!c.d || d < c.d) return false; if (!c.r) return d <= (c.z || c.d); if (c.r.hasta && d > c.r.hasta || c.salta?.includes(d)) return false
  if (c.r.c === 'dia') return true; if (c.r.c === 'semana') return c.r.dias.includes(semanal(d))
  const ult = diasMes(+d.slice(0, 4), +d.slice(5, 7)), toca = Math.min(+c.d.slice(8), ult) === +d.slice(8); return c.r.c === 'mes' ? toca : toca && d.slice(5, 7) === c.d.slice(5, 7)
}
export const hecha = (c, d) => c.d ? !!c.hecho?.includes(d) : !!c.ok
const orden = (a, b) => (a.h || '') < (b.h || '') ? -1 : (a.h || '') > (b.h || '') ? 1 : a.t.localeCompare(b.t, 'es')
export const delDia = (D, d) => D.cosas.filter(c => cae(c, d)).sort(orden)
export const parte = c => c.h ? c.h < '14:00' ? 'm' : c.h < '20:00' ? 't' : 'n' : c.p || ''
export const parteAhora = h => h < '14:00' ? 'm' : h < '20:00' ? 't' : 'n'
/** Tareas sin hora de días pasados que se quedaron sin hacer. Una cita con hora ya pasó, y no se arrastra */
export const atrasadas = (D, hoy) => D.cosas.filter(c => c.d && !c.r && !c.h && !c.z && c.d < hoy && entre(c.d, hoy) <= 60 && !hecha(c, c.d)).sort((a, b) => a.d < b.d ? 1 : -1)
export function proximas(D, desde, dias, max) { const o = []; for (let i = 0; i < dias && o.length < max; i++) { const d = suma(desde, i); for (const c of delDia(D, d)) if (!hecha(c, d) && !(c.r && ['dia', 'semana'].includes(c.r.c)) && !o.some(x => x.c === c) && o.length < max) o.push({ c, d }) } return o }
const recorta = t => t.length > 48 ? t.slice(0, 46).trimEnd() + '…' : t
/** La frase de arriba, en dos trozos */
export function frase(D, hoy, hora) {
  const l = delDia(D, hoy), q = l.filter(c => !hecha(c, hoy)), sig = q.find(c => c.h && c.h >= hora)
  if (q.length) return [q.length === 1 ? 'Hoy te queda una cosa.' : `Hoy te quedan ${q.length} cosas.`, sig ? `Lo próximo, «${recorta(sig.t)}» a las ${corta(sig.h)}.` : q.length === 1 ? `«${recorta(q[0].t)}».` : '']
  const [n] = proximas(D, suma(hoy, 1), 30, 1), luego = n ? `Lo próximo, «${recorta(n.c.t)}» ${cerca(n.d, hoy)}.` : ''
  return [l.length ? 'Hoy ya está todo hecho.' : 'Hoy no tienes nada apuntado.', luego]
}

/* ---------- hábitos y cuentas atrás ---------- */
export const enSemana = (h, lun) => { let n = 0; for (let i = 0; i < 7; i++) if (h.dias[suma(lun, i)]) n++; return n }
/** Semanas seguidas cumplidas. La de ahora solo suma si ya está cumplida */
export function racha(h, hoy) { let l = lunes(hoy), n = enSemana(h, l) >= h.meta ? 1 : 0; for (l = suma(l, -7); enSemana(h, l) >= h.meta; l = suma(l, -7)) n++; return n }
/* Un hábito con cantidad: «pide» es { n: cuánto al día, u: de qué, p: lo que suma cada toque } y «cant» lo que se lleva cada día. «dias» sigue siendo los días cumplidos, así que lo demás no cambia */
const dosD = n => Math.round(n * 100) / 100
export const IDEAS = [['Beber agua', 'glass-water', 7, 8, 'vasos', 1], ['Leer', 'book-open', 5, 15, 'páginas', 5], ['Andar', 'footprints', 5, 8000, 'pasos', 1000], ['Dormir', 'bed', 7, 8, 'horas', 1], ['Estudiar', 'languages', 5, 60, 'minutos', 15]]
export const cifra = n => dosD(n).toLocaleString('es-ES', { useGrouping: 'always' })
export const lleva = (h, d) => h.cant?.[d] ?? (h.pide && h.dias[d] ? h.pide.n : 0)
export const vaPor = (h, d) => `${cifra(lleva(h, d))} de ${cifra(h.pide.n)} ${h.pide.u}`.trim()
/** Deja un día en esa cantidad, y lo da por cumplido si llega */
export function pon(h, d, n) { n = Math.min(1e6, Math.max(0, dosD(n))); h.cant ||= {}; if (n) h.cant[d] = n; else delete h.cant[d]; if (n >= h.pide.n) h.dias[d] = 1; else delete h.dias[d] }
/** Marca o desmarca un día entero */
export function marcaDia(h, d) { const si = h.dias[d]; if (h.pide) return pon(h, d, si ? 0 : h.pide.n); if (si) delete h.dias[d]; else h.dias[d] = 1 }

/* ---------- lo que llevas del día y del año ---------- */
/** Los hábitos que cuentan un día: los cumplidos y los que aún hacían falta esa semana. Antes de estrenarlo no cuenta */
const cuentan = (D, d) => { const lun = lunes(d); return D.habitos.filter(h => { if (h.dias[d]) return true; let n = 0; for (let x = lun; x < d; x = suma(x, 1)) if (h.dias[x]) n++; return n < h.meta }) }
export function avance(D, d, hoy) {
  const l = delDia(D, d), hab = cuentan(D, d).filter(h => d === hoy || [...Object.keys(h.dias), ...Object.keys(h.cant || {})].some(x => x <= d)), n = l.length + hab.length
  const va = l.filter(c => hecha(c, d)).length + hab.reduce((a, h) => a + (h.dias[d] ? 1 : h.pide ? Math.min(1, lleva(h, d) / h.pide.n) : 0), 0); return { n, por: n ? va >= n ? 100 : Math.min(99, Math.round(va / n * 100)) : 0 }
}
/** Las importantes de un día, tres como mucho */
export const importantes = (D, d) => delDia(D, d).filter(c => c.im === d)
/** El año día a día: { d, cosas, hab }, y los totales de cada hábito */
export function anio(D, a) {
  const dias = [], c = {}; for (const x of D.cosas) for (const d of x.hecho || []) c[d] = (c[d] || 0) + 1
  for (let d = `${a}-01-01`; d.startsWith(a); d = suma(d, 1)) dias.push({ d, cosas: c[d] || 0, hab: D.habitos.filter(h => h.dias[d] || h.cant?.[d]).length })
  const habitos = D.habitos.map(h => ({ h, dias: Object.keys(h.dias).filter(d => d.startsWith(a)).length, total: h.pide ? dosD(dias.reduce((s, x) => s + lleva(h, x.d), 0)) : 0 }))
  return { dias, activos: dias.filter(x => x.cosas + x.hab).length, cosas: dias.reduce((s, x) => s + x.cosas, 0), habitos }
}
/** De 0 a 4, para pintar el día */
export const tono = x => { const n = x.cosas + x.hab; return n > 6 ? 4 : n > 3 ? 3 : n > 1 ? 2 : n }
export const dichoDia = x => [x.cosas && `${x.cosas} ${x.cosas === 1 ? 'cosa hecha' : 'cosas hechas'}`, x.hab && `${x.hab} ${x.hab === 1 ? 'hábito' : 'hábitos'}`].filter(Boolean).join(' y ') || 'nada marcado'
/** Semanas desde que se apuntó hasta el día, y por cuál se va */
export const semanas = (c, hoy) => { const total = Math.max(1, Math.ceil(entre(c.de, c.d) / 7)); return { total, va: Math.max(0, Math.min(total, Math.floor(entre(c.de, hoy) / 7))) } }

/* ---------- avisos ---------- */
/** Los avisos cuyo momento cae entre dos instantes */
export function avisos(D, desde, hasta) {
  const o = [], lim = d => diaDe(new Date(d))
  for (const c of D.cosas) { if (!c.d || c.a === null || c.a === undefined) continue; const extra = Math.ceil(c.a / 1440) + 1
    for (let d = c.r ? [c.d, lim(desde)].sort().at(-1) : c.d, n = 0, fin = suma(lim(hasta), extra); d <= fin && n < 800; d = suma(d, 1), n++) {
      if (!c.r && d !== c.d) break; if (!cae(c, d) || hecha(c, d)) continue; const t = momento(d, c.h || '09:00') - c.a * 6e4
      if (t > desde && t <= hasta) o.push({ clave: `${c.id}|${d}|${c.h}|${c.a}`, id: c.id, d, h: c.h || '', t: c.t, g: c.g, nota: c.n || '', cuando: t })
    }
  } return o.sort((a, b) => a.cuando - b.cuando)
}

/** Si al apuntar o cambiar algo su aviso ya habría pasado, se acerca al que aún llega a tiempo. Lo que se repite no se toca: vale para los demás días */
export function alcanza(c, antes, ahora = Date.now()) {
  if (!c.d || !c.h || c.r || c.a === null || c.a === undefined || antes && ['d', 'h', 'a'].every(k => antes[k] === c[k])) return c; const t = momento(c.d, c.h); if (t <= ahora || t - c.a * 6e4 > ahora) return c
  return { ...c, a: Math.max(...AVISOS.filter(a => a !== null && t - a * 6e4 > ahora)) }
}

/* ---------- entender lo que se escribe: «dentista el martes a las 10» ---------- */
const llano = s => s.split('').map(c => c.normalize('NFD')[0].toLowerCase()).join('')
const NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30 }, N = '(\\d{1,3}|' + Object.keys(NUMS).join('|') + ')', n_ = s => s in NUMS ? NUMS[s] : +s
const DS = DIAS.map(llano), D_ = '(' + DS.join('|') + ')', M_ = '(' + MESES.map(llano).join('|') + '|setiembre)', mes_ = s => s === 'setiembre' ? 9 : MESES.map(llano).indexOf(s) + 1
const HH = '(\\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:[:.](\\d{2})| y (media|cuarto|\\d{1,2})| menos (cuarto|\\d{1,2}))?', DEL = '(?:\\s?(am|pm)\\b|(?: horas| ?h)?(?: (?:de|por) la (manana|tarde|noche|madrugada)| (?:del) (mediodia))?)'
const GUIA = [['pagos', /\b(paga|pagar|pago|recibo|factura|alquiler|seguro|banco|hipoteca|impuesto|hacienda|renta|cuota|transferencia|ingreso)\b/], ['salud', /\b(dentista|medic[oa]|doctora?|gimnasio|gym|fisio\w*|analisis|hospital|farmacia|oculista|vacuna|entrenar|correr|yoga|gafas|psicolog[oa])\b/], ['trabajo', /\b(trabajo|reunion|informe|proyecto|clientes?|jef[ea]|presupuesto|entregar|entrega|oficina|entrevista|curro|turno|contrato)\b/]]
/** ¿A qué hora se refiere? «A las 5» suele ser por la tarde; «a las 05:00», no */
function hora_(h, m, media, menos, ap, trozo, medio) {
  const cero = /^0/.test(h); let H = n_(h), M = m ? +m : media === 'media' ? 30 : media === 'cuarto' ? 15 : media ? +media : 0
  if (H > 24 || M > 59) return null; if (menos) { M = 60 - (menos === 'cuarto' ? 15 : +menos); H = H === 1 ? 12 : H - 1; if (M < 0 || M > 59) return null }
  if (ap === 'pm' || trozo === 'tarde' || trozo === 'noche') { if (H < 12) H += 12; else if (H === 12 && trozo === 'noche') H = 0 } else if (ap === 'am' || trozo === 'madrugada' || trozo === 'manana') { if (H === 12 && trozo !== 'manana') H = 0 } else if (medio) { if (H < 5) H += 12 } else if (!cero && H >= 1 && H <= 7) H += 12
  if (H === 24) H = 0; return `${p2(H)}:${p2(M)}`
}
const fecha = (a, m, d) => { const s = `${a}-${p2(m)}-${p2(d)}`; return esDia(s) ? s : null }
export function entender(texto, hoy, avisoDe = 60) {
  let t = ' ' + String(texto).replace(/\s+/g, ' ').trim().slice(0, 300) + ' ', s = llano(t); const r = { t: '', d: null, z: null, h: '', f: '', r: null, a: undefined, p: '', g: 'personal' }, todo = s
  const quita = m => { t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length) }
  const saca = (re, fn) => { const m = new RegExp(re).exec(s); if (!m) return false; if (fn(m) === false) return false; quita(m); return true }
  const anual = (m, d) => { let f = fecha(+hoy.slice(0, 4), m, d) ; if (f && f < hoy) f = fecha(+hoy.slice(0, 4) + 1, m, d); return f || fecha(+hoy.slice(0, 4) + 1, m, d) || (m === 2 && d === 29 ? [2, 3, 4].map(i => fecha(+hoy.slice(0, 4) + i, 2, 29)).find(Boolean) : null) }, anyo = a => a.length === 2 ? 2000 + +a : +a

  // el aviso
  saca(`,?\\s\\b(?:y )?avisa(?:me|dme)?(?: (?:con )?(media hora|${N} (minutos?|min|horas?|dias?))(?: de antelacion| antes)?| (?:el dia antes|la vispera)| a la hora| (?:ese|el mismo) dia)?(?= |[.,])`, m => { r.a = m[1] === 'media hora' ? 30 : m[2] ? n_(m[2]) * (/^h/.test(m[3]) ? 60 : /^d/.test(m[3]) ? 1440 : 1) : /dia antes|vispera/.test(m[0]) ? 1440 : /a la hora|dia$/.test(m[0]) ? 0 : undefined; if (r.a === undefined) r.a = -1 })
  // lo que se repite
  saca(` (?:cada dia|todos los dias|a diario)(?= |[.,])`, () => { r.r = { c: 'dia' } }) || saca(` (?:cada|todos los|los) ${D_}s?((?:,| y|, y)(?: los)? ?${D_}s?)*(?= |[.,])`, m => { const l = [...new Set((m[0].match(new RegExp(D_, 'g')) || []).map(x => DS.indexOf(x)))].sort(); if (!l.length) return false; r.r = { c: 'semana', dias: l } }) ||
    saca(` de lunes a viernes(?= |[.,])`, () => { r.r = { c: 'semana', dias: [0, 1, 2, 3, 4] } }) || saca(` (?:cada fin de semana|los fines de semana)(?= |[.,])`, () => { r.r = { c: 'semana', dias: [5, 6] } }) || saca(` (?:cada semana|todas las semanas)(?= |[.,])`, () => { r.r = { c: 'semana', dias: null } }) || saca(` (?:el (?:dia )?(\\d{1,2}) de )?(?:cada mes|todos los meses)(?= |[.,])`, m => { r.r = { c: 'mes' }; const d = +m[1]; if (d >= 1 && d <= 31) { let f = hoy.slice(0, 8) + '01'; for (let i = 0; i < 3; i++, f = sumaMes(f, 1)) { const x = fecha(+f.slice(0, 4), +f.slice(5, 7), d); if (x && x >= hoy) { r.d = x; break } } } }) || saca(` (?:cada ano|todos los anos)(?= |[.,])`, () => { r.r = { c: 'ano' } })
  // el día
  const FIN = '(?= |[.,;]|$)', d1 = +hoy.slice(8)
  r.d || saca(` del? (?:dia )?(\\d{1,2})(?: de ${M_})? al (?:dia )?(\\d{1,2})(?: de ${M_}(?:,? del? (20\\d\\d))?)?${FIN}`, m => { const m2 = m[4] ? mes_(m[4]) : m[2] ? mes_(m[2]) : 0; let a, z; if (m2) { z = m[5] ? fecha(+m[5], m2, +m[3]) : anual(m2, +m[3]); if (!z) return false; const m1 = m[2] ? mes_(m[2]) : m2; a = fecha(+z.slice(0, 4) - (m1 > m2 ? 1 : 0), m1, +m[1]) } else { let b = hoy.slice(0, 7); for (let i = 0; i < 3 && !a; i++) { const f = sumaMes(b + '-01', i); const x = fecha(+f.slice(0, 4), +f.slice(5, 7), +m[1]); if (x && x >= hoy) a = x } if (!a) return false; z = fecha(+a.slice(0, 4), +a.slice(5, 7), +m[3]) || null; if (z && z < a) z = sumaMes(z, 1) } if (!a || !z || z < a || entre(a, z) > 366) return false; r.d = a; r.z = z > a ? z : null }) ||
    saca(` (?:el )?(?:${D_},? )?(?:dia )?(\\d{1,2}) de ${M_}(?:,? del? (20\\d\\d))?${FIN}`, m => { const f = m[4] ? fecha(+m[4], mes_(m[3]), +m[2]) : anual(mes_(m[3]), +m[2]); if (!f) return false; r.d = f }) ||
    saca(` (?:el )?(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{4}|\\d{2}))?${FIN}`, m => { const f = m[3] ? fecha(anyo(m[3]), +m[2], +m[1]) : +m[2] >= 1 && +m[2] <= 12 ? anual(+m[2], +m[1]) : null; if (!f) return false; r.d = f }) ||
    saca(` pasado manana${FIN}`, () => { r.d = suma(hoy, 2) }) || saca(` (?<!de la |por la |esta )manana${FIN}`, m => { if (/(de|por|a) la$|esta$/.test(s.slice(0, m.index))) return false; r.d = suma(hoy, 1) }) || saca(` manana(?= (?:por|a) la)`, () => { r.d = suma(hoy, 1) }) || saca(` hoy${FIN}`, () => { r.d = hoy }) || saca(` esta (manana|tarde|noche)${FIN}`, m => { r.d = hoy; r.p = m[1][0] }) ||
    saca(` (?:en|dentro de) ${N} (dias?|semanas?|meses|mes)${FIN}`, m => { const n = n_(m[1]); r.d = /^d/.test(m[2]) ? suma(hoy, n) : /^s/.test(m[2]) ? suma(hoy, n * 7) : sumaMes(hoy, n) }) ||
    saca(` (?:el |este |para el )?(?:proximo )?${D_}(?: que viene| proximo)?${FIN}`, m => { const n = (DS.indexOf(m[1]) - semanal(hoy) + 7) % 7; r.d = suma(hoy, n || 7) }) || saca(` (?:la (?:semana que viene|proxima semana))${FIN}`, () => { r.d = suma(lunes(hoy), 7) }) || saca(` (?:el (?:mes que viene|proximo mes))${FIN}`, () => { r.d = sumaMes(hoy, 1) }) ||
    saca(` el (?:dia )?(\\d{1,2})${FIN}`, m => { const d = +m[1]; if (d < 1 || d > 31) return false; let f = hoy.slice(0, 8) + '01'; if (d < d1) f = sumaMes(f, 1); for (let i = 0; i < 3; i++, f = sumaMes(f, 1)) { const x = fecha(+f.slice(0, 4), +f.slice(5, 7), d); if (x) { r.d = x; return } } return false })
  // la hora
  saca(` (?:de|desde) (?:las? )?${HH}${DEL} (?:a|hasta) (?:las? )?${HH}${DEL}${FIN}`, m => { const f = hora_(...m.slice(8, 15)); let h = hora_(m[1], m[2], m[3], m[4], m[5], m[6] || (m[13] && m[13] !== 'manana' && n_(m[1]) <= n_(m[8]) && n_(m[1]) < 12 ? m[13] : undefined), m[7]); if (!h || !f) return false; if (h > f && !m[5] && !m[6] && n_(m[1]) < 8) h = hora_('0' + n_(m[1]), m[2], m[3], m[4]); if (h >= f) return false; r.h = h; r.f = f }) ||
    saca(` (?:a|sobre|hacia|desde) las? ${HH}${DEL}${FIN}`, m => { const h = hora_(...m.slice(1, 8)); if (!h) return false; r.h = h }) || saca(` (?:a )?(\\d{1,2}):(\\d{2})${DEL}${FIN}`, m => { const h = m[3] || m[4] ? hora_(m[1], m[2], undefined, undefined, m[3], m[4]) : +m[1] < 24 && +m[2] < 60 ? hora_(m[1], m[2]) : null; if (!h) return false; r.h = h }) || saca(` (\\d{1,2}) ?h${FIN}`, m => { const h = hora_(m[1]); if (!h) return false; r.h = h }) || saca(` a(?:l)? mediodia${FIN}`, () => { r.h = '12:00' }) || saca(` a (?:la )?medianoche${FIN}`, () => { r.h = '00:00' })
  saca(` (?:por|a|de) la (manana|tarde|noche)${FIN}`, m => { if (/^ de/.test(m[0]) && !r.h) return false; if (!r.h) r.p = m[1][0] }); if (r.h) r.p = ''
  if (/\bcumple(anos)?\b/.test(todo) && !r.r && r.d && !r.h) r.r = { c: 'ano' }
  // encajar lo que se repite con su primer día
  if (r.r) { r.z = null; if (r.r.c === 'semana') { if (!r.r.dias) r.r.dias = [semanal(r.d || hoy)]; r.d ||= hoy; for (let i = 0; i < 7 && !r.r.dias.includes(semanal(r.d)); i++) r.d = suma(r.d, 1) } else r.d ||= hoy }
  if (r.a === -1) r.a = r.h ? avisoDe ?? 60 : 0; if (r.a === undefined) r.a = r.h ? avisoDe : null
  for (const [k, re] of GUIA) if (re.test(todo)) { r.g = k; break }
  t = t.replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').trim(); for (let a; a !== t;) { a = t; t = t.replace(/^(?:recu[eé]rdame|ap[uú]ntame|apunta|tengo que)\s+/i, '').replace(/[\s,;.:-]+$/, '').replace(/\s(?:el|la|los|las|a|al|de|del|para|por|en|y|desde|hasta)$/i, '').replace(/^[\s,;.:-]+/, '') }
  r.t = t ? t[0].toUpperCase() + t.slice(1) : ''; return r
}

/* ---------- datos ---------- */
export const VACIO = () => ({ v: 3, rev: 0, cosas: [], listas: [{ id: 'compra', n: 'Lista de la compra' }, { id: 'pendiente', n: 'Para cuando pueda' }], habitos: [], cuentas: [], ajustes: { aviso: 60, festivos: true, ocultas: [], tapa: false, resumen: '08:30', falta: '' } })
export const PARTES = { avance: 'Lo que llevas del día', calendario: 'Calendario', habitos: 'Hábitos', cuenta: 'Cuenta atrás', listas: 'Notas', ano: 'Mi año' }, AVISOS = [null, 0, 10, 30, 60, 120, 1440]
/* Una nota es una «lista» con sus líneas: cada línea es una cosa sin día. k: 't' es texto, 'h' es título y sin k es una casilla; o es su sitio. El recordatorio es una cosa con día y «rec» */
export const COLORES = { am: 'Amarillo', az: 'Azul', ro: 'Rosa', ve: 'Verde' }
export const lineas = (D, l) => D.cosas.filter(c => !c.d && c.l === l).map((c, i) => ({ c, i })).sort((a, b) => (a.c.o ?? 1e12) - (b.c.o ?? 1e12) || a.i - b.i).map(x => x.c)
export const recordatorio = (D, l) => D.cosas.find(c => c.d && c.rec && c.l === l)
/** Las fijadas primero, y después las últimas tocadas */
export const notas = D => D.listas.map((l, i) => ({ l, i })).sort((a, b) => !!b.l.pin - !!a.l.pin || (b.l.m || 0) - (a.l.m || 0) || a.i - b.i).map(x => x.l)
export const nombreNota = (D, l) => l.n || lineas(D, l.id)[0]?.t.split('\n').find(x => x.trim())?.trim().slice(0, 60) || 'Sin título'
export const nuevoId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
/** Deja pasar solo lo que tiene sentido. Lo que venga de más, fuera */
export function limpia(x) {
  const b = VACIO(), tx = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', id = v => /^[\w-]{1,30}$/.test(v || '') ? v : nuevoId(), li = (v, n) => Array.isArray(v) ? v.filter(o => o && typeof o === 'object').slice(0, n) : [], dd = v => Array.isArray(v) ? [...new Set(v.filter(esDia))].sort() : []
  if (!x || typeof x !== 'object') return b
  const listas = li(x.listas, 500).map(l => ({ id: id(l.id), n: tx(l.n, 100).trim(), ...(Object.hasOwn(COLORES, l.co) ? { co: l.co } : {}), ...(l.pin ? { pin: true } : {}), ...(Number.isInteger(l.m) && l.m > 0 ? { m: l.m } : {}) })), hay = new Set(listas.map(l => l.id))
  const cosas = li(x.cosas, 20000).flatMap(c => {
    const k = !esDia(c.d) && ['t', 'h'].includes(c.k) ? c.k : '', T = tx(c.t, k === 't' ? 20000 : 500), t = k === 't' ? T.trimEnd() : T.trim(); if (!t.trim()) return []; const o = { id: id(c.id), t, g: Object.hasOwn(TIPOS, c.g) ? c.g : 'personal' }; if (tx(c.n, 2000)) o.n = tx(c.n, 2000)
    if (!esDia(c.d)) return [{ ...o, d: null, l: hay.has(c.l) ? c.l : listas[0]?.id || null, ok: !k && !!c.ok, ...(k ? { k } : {}), ...(Number.isFinite(c.o) ? { o: c.o } : {}) }]
    o.d = c.d; o.h = esHora(c.h) ? c.h : ''; if (o.h && esHora(c.f) && c.f > o.h) o.f = c.f; if (!o.h && ['m', 't', 'n'].includes(c.p)) o.p = c.p; o.a = Number.isInteger(c.a) && c.a >= 0 && c.a <= 43200 ? c.a : null
    const R = c.r; if (R && ['dia', 'semana', 'mes', 'ano'].includes(R.c)) { o.r = { c: R.c }; if (R.c === 'semana') { o.r.dias = [...new Set((Array.isArray(R.dias) ? R.dias : []).filter(i => Number.isInteger(i) && i >= 0 && i < 7))].sort(); if (!o.r.dias.length) o.r.dias = [semanal(o.d)] } if (esDia(R.hasta)) o.r.hasta = R.hasta; o.salta = dd(c.salta) } else if (esDia(c.z) && c.z > c.d) o.z = c.z
    if (c.l && hay.has(c.l)) { o.l = c.l; if (c.rec) o.rec = true } o.hecho = dd(c.hecho); if (esDia(c.im)) o.im = c.im; return [o]
  })
  const num = (v, m) => typeof v === 'number' && v > 0 && v <= m ? dosD(v) : 0, cant = h => { const p = h.pide, n = num(p?.n, 1e5); if (!n) return {}; return { pide: { n, u: tx(p.u, 20).trim(), p: Math.min(n, num(p.p, 1e5) || 1) }, cant: Object.fromEntries(Object.entries(h.cant || {}).filter(([d, v]) => esDia(d) && num(v, 1e6)).map(([d, v]) => [d, dosD(v)])) } }
  const habitos = li(x.habitos, 30).map(h => ({ id: id(h.id), n: tx(h.n, 60) || 'Hábito', i: /^[a-z0-9-]{1,30}$/.test(h.i || '') ? h.i : 'repeat', meta: Number.isInteger(h.meta) ? Math.max(1, Math.min(7, h.meta)) : 3, dias: Object.fromEntries(Object.keys(h.dias || {}).filter(esDia).map(d => [d, 1])), ...cant(h) }))
  const cuentas = li(x.cuentas, 40).filter(c => esDia(c.d)).map(c => ({ id: id(c.id), n: tx(c.n, 80) || 'Algo bueno', d: c.d, de: esDia(c.de) && c.de < c.d ? c.de : suma(c.d, -1), pasos: li(c.pasos, 60).filter(p => tx(p.t, 120).trim()).map(p => ({ t: tx(p.t, 120).trim(), ok: !!p.ok })) }))
  const A = x.ajustes || {}; return { v: 3, rev: Number.isInteger(x.rev) ? x.rev : 0, cosas, listas, habitos, cuentas, ajustes: { aviso: AVISOS.includes(A.aviso) ? A.aviso : 60, festivos: A.festivos !== false, ocultas: (Array.isArray(A.ocultas) ? A.ocultas : []).filter(k => Object.hasOwn(PARTES, k)), tapa: !!A.tapa, resumen: A.resumen === '' || esHora(A.resumen) ? A.resumen : '08:30', falta: esHora(A.falta) ? A.falta : '' } }
}
