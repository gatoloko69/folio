import { portatil } from '../casa.mjs'
export default {
  titulo: 'Saber por qué va lento', parte: 'pulso', desde: '2.15.0', portada: 5,
  prepara: o => portatil('/tmp/Ana3', o.datos),
  graba: async k => {
    const { w } = k, M = '.mod-pulso '
    await k.dice('¿El portátil va lento? Abre Pulso y te dice por qué.')
    await k.pulsa(w.locator('.cd', { hasText: 'Pulso' }).locator('.cab')); await w.locator(M + '.btn', { hasText: 'Mirar otra vez' }).waitFor({ timeout: 20000 }); await k.espera(900); await k.va(w.locator(M + '.cosa h2').first(), 90, 10)
    await k.dice('En «Mejorar» tienes qué hacer y cuánto ganas con cada cosa.')
    await k.pulsa(w.locator('#modes .rb', { hasText: 'Mejorar' })); await w.locator(M + '.gan').first().waitFor(); await k.espera(900); await k.va(w.locator(M + '.gan').first())
    await k.dice('Folio no cambia nada solo: te lleva al sitio y decides tú.')
    await k.va(w.locator(M + '.cosa .btn').first()); await k.espera(600)
  }
}
