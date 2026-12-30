import { casa } from '../casa.mjs'
export default {
  titulo: 'Guardar lo tuyo en un USB', parte: 'renacer', desde: '2.7.0', portada: 9,
  prepara: () => casa('/tmp/Ana'),
  graba: async k => {
    const { w } = k, M = '.mod-renacer ', marca = async t => k.pulsa(w.locator(M + '.fila label', { hasText: t }).locator('input')); await k.elige('/tmp/Ana USB')
    await k.dice('¿Vas a formatear? Abre Renacer y marca lo que quieras conservar.')
    await k.pulsa(w.locator('.cd', { hasText: 'Renacer' }).locator('.cab')); await k.espera(900); await marca('Escritorio'); await marca('Documentos'); await marca('Imágenes')
    await k.dice('Elige tu USB.')
    await k.pulsa(M + '.dest'); await k.espera(900)
    await k.dice('Pulsa «Hacer la copia». Folio revisa que todo haya llegado bien.')
    await k.pulsa(w.locator(M + '.btn', { hasText: 'Hacer la copia' })); await w.locator(M + '.fin.bien').waitFor({ timeout: 30000 }); await k.espera(1500)
  }
}
