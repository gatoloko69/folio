export default {
  titulo: 'Rellenar una plantilla', parte: 'word', desde: '1.0.0', portada: 8,
  graba: async k => {
    const { w } = k, pon = async (l, v) => { await k.pulsa(w.getByLabel(l, { exact: true })); await k.escribe(v, 45) }
    await k.dice('En «Más», dentro de Word, hay documentos ya hechos.')
    await k.pulsa('#z-word'); await k.espera(700); await k.pulsa(w.locator('.tr1', { hasText: 'Presupuesto' }))
    await k.dice('Rellena los huecos. Los tuyos se recuerdan para la próxima.')
    await pon('Mi nombre', 'Lucía'); await pon('Cliente', 'Norte y Sur'); await pon('Precio', '1250'); await pon('Concepto', 'Página web')
    const crea = w.locator('.btn', { hasText: 'Crear documento' })
    await k.dice('Pulsa «Crear documento». Si dejaste algo vacío, te avisa.')
    await k.pulsa(crea); await k.espera(1200)
    await k.dice('Pulsa otra vez y ahí queda una línea para rellenar a mano.')
    await k.pulsa(crea); await w.locator('.tab', { hasText: 'Presupuesto' }).first().waitFor(); await k.espera(4500)
  }
}
