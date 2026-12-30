export default {
  titulo: 'Corregir un texto', parte: 'pdf', desde: '1.0.0', portada: 9,
  recientes: cp => [cp('test/datos/contrato.pdf', 'Contrato de alquiler.pdf')],
  graba: async k => {
    const { w } = k
    await k.dice('Abre el PDF desde el inicio, o suéltalo encima de Folio.')
    await k.pulsa('.rc .rec'); await k.espera(1000)
    await k.dice('Pulsa «Editar» y luego el párrafo que quieras cambiar.')
    await k.pulsa(w.locator('#modes button', { hasText: 'Editar' })); await k.espera(400)
    await k.pulsa(w.locator('.blk').nth(2), 300, 10)
    await k.dice('Escribe como en Word. Cuando acabes, pulsa «Listo».')
    await k.doble(await k.palabra('.page [contenteditable]', '650')); await k.escribe('700', 160)
    await k.pulsa(w.locator('button', { hasText: 'Listo' })); await k.espera(500)
    await k.dice('Guarda, y ya está. Folio hace antes una copia del original.')
    await k.pulsa(w.locator('#modes .pri'))
  }
}
