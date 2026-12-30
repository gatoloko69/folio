import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'
import fs from 'fs'
const FOTOS = fileURLToPath(new URL('../fotos.py', import.meta.url))
export default {
  titulo: 'Retocar una foto', parte: 'imagenes', desde: '2.8.0', portada: 11,
  graba: async k => {
    const { w } = k, D = k.docs + '/Fotos', M = '.mod-imagenes '; execFileSync('python3', [FOTOS, D]); await k.elige(D + '/Playa.jpg')
    await k.dice('En Imágenes, pulsa «Una foto» y elígela.')
    await k.pulsa(w.locator('.cd', { hasText: 'Imágenes' }).locator('.ac button').first()); await k.espera(700)
    if (!await w.locator(M + '.edi').count()) await k.pulsa(w.locator(M + '.pta button').first())
    await w.locator(M + '.edi').waitFor(); await k.espera(900)
    await k.dice('En «Filtros», un clic le cambia el aire.')
    await k.pulsa(w.locator(M + '.pes button', { hasText: 'Filtros' })); await k.espera(900); await k.pulsa(w.locator(M + '.fis button').nth(3)); await k.espera(900)
    await k.dice('Con la herramienta de texto, pincha en la foto y escribe.')
    await k.pulsa(M + '.rail .bi[data-u=texto]'); await k.pulsa(M + '.gui', 190, 190); await k.escribe('Verano', 110); await k.espera(500)
    await k.dice('Cada cosa va en su capa: tu foto original no se estropea.')
    await k.va(w.locator(M + '.lca li').first()); await k.espera(700)
  }
}
