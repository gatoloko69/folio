import { portatil } from '../casa.mjs'
export default {
  titulo: 'Qué está llenando el disco', parte: 'pulso', desde: '2.15.0', portada: 7,
  prepara: o => portatil('/tmp/Ana4', o.datos),
  antes: async k => { await k.w.locator('.cd', { hasText: 'Pulso' }).locator('.cab').click(); await k.w.locator('.mod-pulso .btn', { hasText: 'Mirar otra vez' }).waitFor({ timeout: 20000 }) },
  graba: async k => {
    const { w } = k, M = '.mod-pulso '
    await k.dice('En «Disco», pulsa «Medir el disco».')
    await k.pulsa(w.locator('#modes .rb', { hasText: 'Disco' })); await k.pulsa(w.locator(M + '.btn', { hasText: 'Medir el disco' })); await w.locator(M + '.dis').first().waitFor(); await k.espera(1100)
    await k.dice('Salen las carpetas que más ocupan y los archivos más grandes.')
    await k.va(w.locator(M + '.dis').first()); await k.espera(900)
    await k.dice('Entra en ellas para ver qué hay. Borrar, lo decides tú.')
    await k.pulsa(w.locator(M + '.btn', { hasText: 'Verlo todo' })); await k.espera(500); await k.pulsa(w.locator(M + '.fil', { hasText: 'Descargas' })); await k.espera(1200)
  }
}
