export default {
  titulo: 'Hacer una tabla y sumar', parte: 'excel', desde: '1.0.0', portada: 9,
  graba: async k => {
    const { w } = k, fila = async (...c) => { for (const [i, x] of c.entries()) { await k.escribe(x, 45); await k.w.keyboard.press(i === c.length - 1 ? 'Enter' : 'Tab'); await k.espera(150) } }
    await k.dice('Pulsa «Nuevo» en Excel y escribe. Con Tab pasas a la celda de al lado.')
    await k.pulsa(w.locator('.cd.excel .ac button').first()); await k.espera(3800)
    await fila('Compra', 'Precio'); await fila('Camiseta', '12,5'); await fila('Gorra', '8'); await fila('Mochila', '24')
    await k.dice('Para sumar, escribe igual, «suma» y las celdas entre paréntesis.')
    await k.escribe('Total', 60); await k.w.keyboard.press('Tab'); await k.escribe('=SUMA(B2:B4)', 110); await k.espera(500); await k.tecla('Enter'); await k.espera(700)
    await k.dice('¿No sabes la fórmula? En «Fórmulas» están explicadas en cristiano.')
    await k.pulsa(w.locator('#modes button', { hasText: 'Fórmulas' })); await k.espera(1800)
  }
}
