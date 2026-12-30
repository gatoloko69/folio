import { casa } from '../casa.mjs'
export default {
  titulo: 'La lista para formatear', parte: 'renacer', desde: '2.7.0', portada: 4,
  prepara: () => casa('/tmp/Ana2'),
  graba: async k => {
    const { w } = k, M = '.mod-renacer '
    await k.dice('En «Lista» está todo lo que se suele olvidar, antes y después.')
    await k.pulsa(w.locator('.cd', { hasText: 'Renacer' }).locator('.ac button', { hasText: 'Lista' })); await k.espera(2000)
    await k.dice('Marca lo que ya tengas hecho.')
    await k.pulsa(w.locator(M + 'li', { hasText: 'clave de la wifi' }).locator('input')); await k.espera(600)
    await k.dice('Y añade lo tuyo, para que no se te pase.')
    await k.pulsa(M + '.mas-antes input'); await k.escribe('Guardar las partidas del juego', 55); await k.tecla('Enter'); await k.espera(900)
  }
}
