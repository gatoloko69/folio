import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'
import fs from 'fs'
const FOTOS = fileURLToPath(new URL('../fotos.py', import.meta.url))
export default {
  titulo: 'Muchas fotos a la vez', parte: 'imagenes', desde: '2.8.0', portada: 6,
  graba: async k => {
    const { w } = k, D = k.docs + '/Fotos', M = '.mod-imagenes '; execFileSync('python3', [FOTOS, D]); await k.elige(D)
    await k.dice('En Imágenes, pulsa «Muchas» y elige una carpeta.')
    await k.pulsa(w.locator('.cd', { hasText: 'Imágenes' }).locator('.ac button', { hasText: 'Muchas' })); await k.espera(600); await k.pulsa(w.locator(M + '.btn', { hasText: 'Elegir una carpeta' })); await k.espera(1500)
    await k.dice('Di para qué las quieres. Folio pone el tamaño y el formato.')
    await k.pulsa(w.locator(M + '.prs button', { hasText: 'web' })); await k.espera(1200)
    await k.dice('Salen en una carpeta aparte. Las tuyas no se tocan.')
    await k.pulsa(M + '.lot .gran'); await w.locator(M + '.fin').waitFor({ timeout: 40000 }); await k.espera(1500)
  }
}
