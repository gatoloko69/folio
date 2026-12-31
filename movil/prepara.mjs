// Monta dist/: la página, más lo que comparte con Folio (fechas, juntar cambios, entender frases, temas) y su letra. Lo lanza wrangler solo
import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
const A = import.meta.dirname, D = A + '/dist', DIA = A + '/../modulos/dia/'
fs.rmSync(D, { recursive: true, force: true }); fs.cpSync(A + '/pagina', D, { recursive: true }); for (const f of ['logica.js', 'junta.js', 'charla.js', 'notas.js', 'notas.css']) fs.copyFileSync(DIA + f, `${D}/${f}`); fs.copyFileSync(A + '/../ui/ui.woff2', D + '/letra.woff2'); fs.copyFileSync(A + '/../ui/temas.js', D + '/temas.js')
const J = D + '/junta.js', j = fs.readFileSync(J, 'utf8'), j2 = j.replace("'../../ui/temas.js'", "'./temas.js'"); if (j === j2) throw new Error('junta.js ya no trae los temas de ahí'); fs.writeFileSync(J, j2)
const l = fs.readdirSync(D).filter(f => !['_headers', 'sw.js'].includes(f)).sort(), h = createHash('sha256'); for (const f of [...l, 'sw.js']) h.update(f).update(fs.readFileSync(path.join(D, f)))
const sw = fs.readFileSync(D + '/sw.js', 'utf8'), n = sw.replace("'VERSION'", `'${h.digest('hex').slice(0, 12)}'`).replace("['ARCHIVOS']", JSON.stringify(['/', ...l.filter(f => f !== 'index.html').map(f => '/' + f)])); if (n === sw) throw new Error('sw.js no tiene los huecos'); fs.writeFileSync(D + '/sw.js', n)
