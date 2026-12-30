// Solo en Windows: una versión vieja ya publicada salta a la última de GitHub con su propio botón, como lo haría una persona.
// Va en una carpeta suelta en Documentos, sin instalador, como la del dueño. FOLIO_DESDE elige la vieja
import { _electron } from 'playwright-core'
import { execFileSync } from 'child_process'
import { createHash } from 'crypto'
import fs from 'fs'
const DESDE = process.env.FOLIO_DESDE || '2.27.0', T = 'C:\\salto', F = T + '\\Documentos ñ\\Folio', DATOS = T + '\\datos', FOTOS = 'C:\\fotos', G = 'https://github.com/gatoloko69/folio/releases/'
for (const d of [F, DATOS, FOTOS]) fs.mkdirSync(d, { recursive: true })
let mal = 0, app, w; const espera = ms => new Promise(ok => setTimeout(ok, ms)), hay = f => fs.existsSync(f), lee = f => JSON.parse(fs.readFileSync(f, 'utf8')), cierto = (x, m) => { if (!x) throw new Error(m); return x }, igual = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' no es ' + JSON.stringify(b)); return a }
const paso = async (n, fn) => { const t = Date.now(); try { console.log('OK  ', n, JSON.stringify(await fn()) ?? '', `(${((Date.now() - t) / 1000).toFixed(0)} s)`) } catch (e) { mal++; console.log('FALLA', n, e.message.split('\n').slice(0, 5).join(' ')); await w?.screenshot({ path: `${FOTOS}\\fallo-${mal}.png` }).catch(() => {}) } }
const ps = (c, env = {}) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', c + ';exit 0'], { encoding: 'utf8', env: { ...process.env, ...env } }).trim()
const abiertos = () => +ps('@(Get-Process electron -EA 0 | ? { $_.Path -like $env:F }).Count', { F: F + '\\*' }), mata = async () => { ps('Get-Process electron -EA 0 | ? { $_.Path -like $env:F } | Stop-Process -Force', { F: F + '\\*' }); await espera(1500) }
const diario = () => ps("Get-Content (Join-Path $env:TEMP 'folio-actualizar.log') -EA 0")
const abre = async () => { app = await _electron.launch({ executablePath: F + '\\node_modules\\electron\\dist\\electron.exe', args: [F], env: { ...process.env, FOLIO_DATA: DATOS }, timeout: 60000 }); w = await app.firstWindow(); w.setDefaultTimeout(30000); await w.locator('.cds').waitFor() }
const tar = (f, en, q) => execFileSync('C:\\Windows\\System32\\tar.exe', ['-xf', f, '-C', en, '--strip-components=' + q], { cwd: F })
const vieja = await (await fetch(`${G}download/v${DESDE}/version.json`)).json(), ultima = await (await fetch(G + 'latest/download/version.json')).json()
console.log(`De la ${DESDE} a la ${ultima.version}. Componentes que cambian: ${ultima.piezas.filter(p => vieja.piezas.find(v => v.ruta === p.ruta)?.version !== p.version).map(p => p.ruta).join(', ') || 'ninguno'}`)
await paso('monta la vieja, tal como se publicó', async () => {
  for (const [i, p] of [{ ruta: '.', ...vieja.programa }, ...vieja.piezas].entries()) { const b = Buffer.from(await (await fetch(p.url)).arrayBuffer()), f = `b${i}.tmp`; igual(createHash(p.sha256 ? 'sha256' : 'sha512').update(b).digest('hex'), p.sha256 || p.sha512); fs.writeFileSync(F + '\\' + f, b); fs.mkdirSync(F + '\\' + p.ruta, { recursive: true }); tar(f, p.ruta, p.sha512 ? 1 : 0); fs.rmSync(F + '\\' + f) }
  return lee(F + '\\package.json').version
}); if (mal) process.exit(1)
fs.writeFileSync(DATOS + '\\usos.json', '{"merge":7}'); fs.writeFileSync(DATOS + '\\misdatos.json', '{"nombre":"Ana"}'); fs.writeFileSync(DATOS + '\\recents.json', JSON.stringify([{ path: F + '\\LEEME.txt', at: 1 }]))
await paso('avisa y descarga con su botón', async () => { await abre(); await w.locator('.cartel', { hasText: 'versión nueva de Folio' }).locator('.btn').click(); await w.locator('.btn', { hasText: 'Descargar' }).click(); await w.locator('.btn', { hasText: 'Cerrar y actualizar' }).waitFor({ timeout: 240000 }); await w.screenshot({ path: FOTOS + '\\lista.png' }); return w.locator('.mod-actualizar h1').innerText() })
await paso('cambia y se vuelve a abrir sola', async () => { const fin = app.waitForEvent('close'); await w.locator('.btn', { hasText: 'Cerrar y actualizar' }).click(); await fin; for (let i = 0; i < 180 && !(lee(F + '\\package.json').version === ultima.version && !hay(F + '\\.nueva') && !hay(F + '\\.anterior')); i++) await espera(500); igual([lee(F + '\\package.json').version, hay(F + '\\.nueva'), hay(F + '\\.anterior'), hay(F + '\\.fallo')], [ultima.version, false, false, false]); return cierto(abiertos() > 0, 'no se ha abierto') })
await mata()
await paso('están todos los archivos y componentes que toca', async () => { for (const f of ultima.programa.archivos) cierto(hay(F + '\\' + f), 'falta ' + f); for (const p of ultima.piezas.slice(1)) igual([p.ruta, lee(`${F}\\${p.ruta}\\package.json`).version], [p.ruta, p.version]); return ultima.piezas.length })
await paso('conserva sus datos', () => igual([lee(DATOS + '\\usos.json').merge, lee(DATOS + '\\misdatos.json').nombre, lee(DATOS + '\\recents.json').length], [7, 'Ana', 1]))
await paso('la nueva funciona: inicio, módulos, Word y Excel', async () => {
  const err = []; await abre(); w.on('pageerror', e => err.push(e.message)); await w.waitForTimeout(2500); await w.screenshot({ path: FOTOS + '\\nueva.png' })
  const mods = await w.evaluate(() => folio.call('modulos')), ab = []; for (const m of mods.filter(m => !m.dentro)) { const n = await w.evaluate(async id => { try { const M = await import('folio://app/ui/modulos.js'); await M.open(id); return 'bien' } catch (e) { return e.message } }, m.id); ab.push(m.id + ':' + n); await w.waitForTimeout(400) }
  await w.keyboard.press('Control+n'); await w.waitForTimeout(6000); await w.screenshot({ path: FOTOS + '\\word.png' })
  const pdf = await w.evaluate(async () => { const b = await folio.call('tplOpen', (await folio.call('tplList'))[0]), p = await folio.call('docPdf', b.bytes, 'x'), h = await folio.call('engine', 'sheetOpen', { bytes: await folio.call('sheetTpl', 'Mi dinero'), name: 'x' }); return [p?.__error?.message ?? p.length, h?.__error?.message ?? Object.keys(h.data.sheets).length] })
  await app.evaluate(({ app }) => app.exit(0)).catch(() => {}); cierto(!err.length, err.join(' | ')); cierto(ab.every(x => x.endsWith(':bien')), ab.join(' ')); cierto(pdf[0] > 5000 && pdf[1] > 0, JSON.stringify(pdf)); return [ab.length, ...pdf]
})
await paso('sin errores apuntados', () => igual(hay(DATOS + '\\errores.log') ? fs.readFileSync(DATOS + '\\errores.log', 'utf8').slice(0, 600) : '', ''))
console.log('--- diario\n' + diario()); console.log(mal ? `\n${mal} con fallos` : '\nTodo bien'); process.exit(mal ? 1 : 0)
