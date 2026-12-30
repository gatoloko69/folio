// Prepara en dist/ lo que se cuelga en GitHub al publicar una versión: node tools/publicar.mjs
//   Folio-X.zip           el programa, sin los componentes de otros
//   version.json          qué versión es, qué trae y de dónde baja cada componente. Lo leen el instalador y Folio
//   Instalar-Folio.zip    lo que descarga una persona
// FOLIO_ORIGEN cambia la dirección del programa: lo usan las pruebas
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), D = path.join(R, 'dist'), lee = f => fs.readFileSync(path.join(R, f))
const { version, dependencies } = JSON.parse(lee('package.json')), lock = JSON.parse(lee('package-lock.json')).packages
const ORIGEN = process.env.FOLIO_ORIGEN || `https://github.com/gatoloko69/folio/releases/download/v${version}/`
export const VA = ['assets', 'modulos', 'src', 'ui', 'main.js', 'preload.js', 'package.json', 'package-lock.json', 'LEEME.txt', 'LICENSE', 'NOVEDADES.md']

/* Novedades: las de esta versión no pueden faltar */
const novedades = lee('NOVEDADES.md').toString().split(/^## /m).slice(1).map(s => { const [v, ...l] = s.split('\n'); return { version: v.trim(), puntos: l.filter(x => x.startsWith('- ')).map(x => x.slice(2).trim()) } }).slice(0, 15)
if (novedades[0]?.version !== version || !novedades[0].puntos.length) throw new Error(`Falta contar qué trae la ${version} en NOVEDADES.md`)
if (!lee('LEEME.txt').toString().startsWith(`FOLIO ${version.replace(/\.0$/, '')} `)) throw new Error('El número de LEEME.txt no es el de package.json')

/* Componentes: solo lo que Folio usa. SuperDoc ya viene montado y de lo suyo solo necesita su motor, que cada equipo baja de npm porque su licencia no deja repartirlo */
const usa = new Set(), busca = (n, desde) => { for (let p = desde; ; p = p.slice(0, Math.max(0, p.lastIndexOf('/node_modules/')))) { const k = (p ? p + '/' : '') + 'node_modules/' + n; if (lock[k]) return k; if (!p) return null } }
const sigue = k => { if (!k || usa.has(k)) return; usa.add(k); const d = k.endsWith('node_modules/superdoc') ? ['@superdoc/docx-engine'] : Object.keys(lock[k].dependencies || {}); for (const n of d) { const f = busca(n, k); if (!f) throw new Error(`${k} pide ${n} y no está en package-lock.json`); sigue(f) } }
for (const n of Object.keys(dependencies)) sigue(busca(n, ''))
const piezas = [...usa].filter(k => !/@types|undici-types/.test(k)).map(k => { const l = lock[k]; if (!l.integrity?.startsWith('sha512-') || !l.resolved?.startsWith('https://registry.npmjs.org/')) throw new Error('No sé de dónde sale ' + k); return { ruta: k, version: l.version, url: l.resolved, sha512: Buffer.from(l.integrity.slice(7), 'base64').toString('hex') } })
const ev = lock['node_modules/electron'].version, eb = `https://github.com/electron/electron/releases/download/v${ev}/`, ez = `electron-v${ev}-win32-x64.zip`
const sumas = await (await fetch(eb + 'SHASUMS256.txt')).text(), es = sumas.split('\n').find(l => l.endsWith('*' + ez))?.slice(0, 64); if (!/^[0-9a-f]{64}$/.test(es || '')) throw new Error('No encuentro la huella de ' + ez)
piezas.unshift({ ruta: 'node_modules/electron/dist', version: ev, url: eb + ez, sha256: es })

/* El programa */
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D); const z = new JSZip()
const mete = f => { if (/(^|\/)(prueba\.mjs|\.DS_Store|Thumbs\.db)$/.test(f)) return; const a = path.join(R, f); if (fs.statSync(a).isDirectory()) for (const n of fs.readdirSync(a).sort()) mete(f + '/' + n); else z.file(f, fs.readFileSync(a)) }
for (const f of VA) mete(f)
const sale = async (zip, f) => { const b = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }); fs.writeFileSync(path.join(D, f), b); return b }
const n = `Folio-${version}.zip`, b = await sale(z, n), sha256 = createHash('sha256').update(b).digest('hex')
fs.writeFileSync(path.join(D, 'version.json'), JSON.stringify({ version, fecha: new Date().toISOString().slice(0, 10), novedades, programa: { url: ORIGEN + n, sha256, archivos: VA }, piezas }, null, 1))

/* El instalador: un solo .cmd, porque dentro de un .zip Windows abre solo el archivo que se pulsa. CRLF, que es lo que entiende cmd */
const crlf = s => s.replace(/\r?\n/g, '\r\n'), i = new JSZip()
i.file('Instalar Folio.cmd', crlf(lee('tools/instalador/cabecera.cmd') + '\n' + lee('tools/instalador/instalar.ps1'))); i.file('Léeme.txt', crlf(lee('tools/instalador/Leeme.txt').toString()))
await sale(i, 'Instalar-Folio.zip')
fs.writeFileSync(path.join(D, 'notas.md'), `Para instalar Folio, descarga **Instalar-Folio.zip**, ábrelo y haz doble clic en «Instalar Folio». Los demás archivos los usa Folio por dentro.\n\n**Qué trae la ${version}**\n\n${novedades[0].puntos.map(p => '- ' + p).join('\n')}\n`)
console.log(`Folio ${version}: ${(b.length / 1e6).toFixed(1)} MB y ${piezas.length} componentes, en dist/`)
