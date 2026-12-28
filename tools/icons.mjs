// añade iconos de Lucide. Al programa: node tools/icons.mjs nombre...   A un módulo: node tools/icons.mjs --modulo pulso nombre...
import fs from 'fs'
let pide = process.argv.slice(2), destino
if (pide[0] === '--modulo') { destino = `modulos/${pide[1]}/iconos.json`; pide = pide.slice(2) }
const ICONS = destino ? (fs.existsSync(destino) ? JSON.parse(fs.readFileSync(destino, 'utf8')) : {}) : (await import('../ui/icons.js')).ICONS
for (const n of pide) ICONS[n] = fs.readFileSync(`node_modules/lucide-static/icons/${n}.svg`, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/\s+/g, ' ').trim()
if (destino) fs.writeFileSync(destino, JSON.stringify(ICONS, null, 1) + '\n'); else fs.writeFileSync('ui/icons.js', 'export const ICONS=' + JSON.stringify(ICONS))
