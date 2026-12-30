// npm test              todas las pruebas, unos 12 minutos
// npm test excel inicio  solo las que empiecen por esas palabras
import { spawnSync } from 'child_process'
import fs from 'fs'
const FIJAS = ['inicio', 'encaje', 'guardar', 'modo-noche', 'personalizar', 'word-escribir', 'word-foco', 'word-teclas', 'pdf-imagenes', 'pdf-herramientas', 'firma-certificado', 'plantillas-y-recetas', 'comparar-y-buscador', 'excel-herramientas', 'excel-casos', 'excel-conserva', 'excel-fotos', 'excel-dinamicas', 'excel-antiguos', 'excel-dinero', 'barra-excel', 'modulos'], PROPIAS = fs.readdirSync('modulos').filter(m => fs.existsSync(`modulos/${m}/prueba.mjs`))
const TODAS = [...FIJAS, ...PROPIAS] // cada módulo trae su prueba
const pide = process.argv.slice(2), lista = pide.length ? TODAS.filter(t => pide.some(p => t.startsWith(p))) : TODAS, ANTIGUO = /plantillas|comparar|excel|pdf-herr/
if (!lista.length) { console.log('No hay ninguna prueba así. Hay: ' + TODAS.join(', ')); process.exit(1) }
let mal = 0; fs.mkdirSync('/tmp/pruebas', { recursive: true })
for (const t of lista) {
  const p = spawnSync('python3', ['test/preparar.py'], { encoding: 'utf8' }); if (p.status) { console.log(p.stderr); process.exit(1) }
  const orden = ['node', PROPIAS.includes(t) ? `modulos/${t}/prueba.mjs` : `test/${t}.mjs`], [c, ...a] = process.platform === 'linux' ? ['xvfb-run', '-a', '-s', '-screen 0 2000x1100x24', ...orden] : orden
  const r = spawnSync(c, a, { encoding: 'utf8', timeout: 300000, env: { ...process.env, ...(ANTIGUO.test(t) ? { TODAS: '1' } : {}) } }), s = r.stdout + r.stderr
  fs.writeFileSync(`/tmp/pruebas/${t}.txt`, s); const f = s.split('\n').filter(l => /^(FALLA|FALLO)|^\[err\]/.test(l)), ok = !f.length && r.status === 0
  if (!ok) mal++; console.log(`${ok ? 'BIEN ' : 'FALLA'} ${t}`); for (const l of f) console.log('      ' + l.slice(0, 220)); if (!ok && !f.length) console.log('      ' + s.trim().split('\n').slice(-6).join('\n      ').slice(0, 900))
}
console.log(mal ? `\n${mal} con fallos. El detalle está en /tmp/pruebas` : '\nTodo bien'); process.exit(mal ? 1 : 0)
