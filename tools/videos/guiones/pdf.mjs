export default {
  titulo: 'Corregir y firmar un PDF', sobre: 'pdf', desde: '1.0.0', portada: 13,
  recientes: cp => [cp('test/datos/contrato.pdf', 'Contrato de alquiler.pdf')],
  graba: async k => {
    const { w } = k, cinta = t => w.locator('#ribbon button', { hasText: t })
    await k.dice('Abre el PDF desde el inicio, o suéltalo encima de Folio.')
    await k.pulsa('.rc .rec'); await k.espera(1200)
    await k.dice('Pulsa «Editar» y luego el párrafo que quieras cambiar.')
    await k.pulsa(w.locator('#modes button', { hasText: 'Editar' })); await k.espera(500)
    await k.pulsa(w.locator('.blk').nth(2), 300, 10)
    await k.dice('Escribe como en Word. Cuando acabes, pulsa «Listo».')
    await k.doble(await k.palabra('.page [contenteditable]', '650')); await k.escribe('700', 160)
    await k.pulsa(w.locator('button', { hasText: 'Listo' })); await k.espera(500)
    await k.dice('Para firmar, pulsa «Firma» y dibújala con el ratón.')
    await k.pulsa(cinta('Firma'))
    const c = await k.caja('canvas.sg'), trazo = Array.from({ length: 60 }, (_, i) => { const a = i / 59; return [c.x + c.width * (.25 + a * .5), c.y + c.height * (.5 - Math.sin(a * 21) * .27 * (1 - a * .75))] })
    await k.arrastra(trazo); await k.pulsa(w.locator('#modal .pri'))
    await k.dice('Arrástrala hasta su sitio.')
    const b = await k.caja('.placer, .place, .plc, .grab'), de = [b.x + b.width / 2, b.y + b.height / 2], f = await w.evaluate(() => [...document.querySelectorAll('.blk')].map(b => { const r = b.getBoundingClientRect(); return { x: r.x, y: r.y } }).sort((a, b) => b.y - a.y)[0]), a = [f.x + 170, f.y + 42] // al lado de «Firma:»
    await k.arrastra(Array.from({ length: 30 }, (_, i) => [de[0] + (a[0] - de[0]) * i / 29, de[1] + (a[1] - de[1]) * i / 29])); await k.pulsa(w.locator('button:visible', { hasText: 'Listo' }))
    await k.dice('Guarda, y listo. Folio hace antes una copia del original.')
    await k.pulsa(w.locator('#modes .pri'))
  }
}
