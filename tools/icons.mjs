// añade a ui/icons.js los iconos de Lucide que falten: node tools/icons.mjs nombre...
import fs from 'fs'
const { ICONS } = await import('../ui/icons.js')
for (const n of process.argv.slice(2)) ICONS[n] = fs.readFileSync(`node_modules/lucide-static/icons/${n}.svg`, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/\s+/g, ' ').trim()
fs.writeFileSync('ui/icons.js', 'export const ICONS=' + JSON.stringify(ICONS))
