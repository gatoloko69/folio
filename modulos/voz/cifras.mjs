/* De lo que se dice a lo que se escribe: «a las diez y media» se queda igual, «el tres de febrero» pasa a «el 3 de febrero» y «tres mil quinientos» a «3500» */
const U = { cero: 0, uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 }, E = { diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 }
const D = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 }, C = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900 }
const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function cifras(texto) {
  const p = texto.split(/(\s+)/), pal = i => llano(p[i] || '').replace(/[.,;:?!¿¡]+$/, ''), cola = i => /[.,;:?!]+$/.exec(p[i] || '')?.[0] || '', es = (o, i) => Object.hasOwn(o, pal(i))
  /** Menos de mil, desde la palabra i. Devuelve [número, siguiente] o null */
  const corto = i => {
    let n = 0, j = i, hay = false; if (es(C, j)) { n = C[pal(j)]; hay = true; if (cola(j)) return [n, j + 2]; j += 2 }
    if (es(E, j)) return [n + E[pal(j)], j + 2]; if (es(D, j)) { n += D[pal(j)]; hay = true; const fin = cola(j); j += 2; if (!fin && pal(j) === 'y' && es(U, j + 2) && U[pal(j + 2)]) return [n + U[pal(j + 2)], j + 4]; return [n, j] }
    if (es(U, j)) return [n + U[pal(j)], j + 2]; return hay ? [n, j] : null
  }
  const o = []; for (let i = 0; i < p.length;) {
    let r = i % 2 ? null : corto(i), solo = r && r[1] === i + 2; if (!(i % 2) && pal(i) === 'mil') r = [1, i], solo = false
    if (r && pal(r[1]) === 'mil' && !cola(r[1] - 2 < i ? i : r[1] - 2).length) { const q = cola(r[1]) ? null : corto(r[1] + 2); r = [r[0] * 1000 + (q?.[0] || 0), q ? q[1] : r[1] + 2]; solo = false }
    if (!r || solo && ['un', 'una', 'uno'].includes(pal(i))) { o.push(p[i++]); continue } // «una cosa» no es «1 cosa»
    let t = String(r[0]), j = r[1]; if (!cola(j - 2) && r[0] < 24 && /^las?$/.test(pal(i - 2))) { const m = corto(j); if (m && m[0] > 9 && m[0] < 60 && !['mil', 'de'].includes(pal(m[1]))) { t += ':' + m[0]; j = m[1] } } // «a las dieciocho treinta»
    o.push(t + cola(j - 2)); if (j - 1 < p.length) o.push(p[j - 1]); i = j
  } return o.join('')
}
/** Lo que llega del reconocedor, listo para leer. Arregla dos cosas que oye mal a menudo */
export const limpio = t => { const s = cifras(t.replace(/\s+/g, ' ').trim().replace(/\bhe han dado\b/gi, 'he andado').replace(/\b(el|los) (lune|marte|miércole|jueve|vierne)\b/gi, '$1 $2s')).replace(/[.]+$/, ''); return s && s[0].toUpperCase() + s.slice(1) }
