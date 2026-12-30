export default {
  titulo: 'Firmar', parte: 'pdf', desde: '1.0.0', portada: 7,
  recientes: cp => [cp('test/datos/contrato.pdf', 'Contrato de alquiler.pdf')],
  antes: async k => { await k.w.click('.rc .rec'); await k.espera(1500) },
  graba: async k => {
    const { w } = k
    await k.dice('Con el PDF abierto, pulsa «Firmar» y dibújala con el ratón.')
    await k.pulsa(w.locator('#ribbon button', { hasText: 'Firmar' }))
    const c = await k.caja('canvas.sg'), trazo = Array.from({ length: 60 }, (_, i) => { const a = i / 59; return [c.x + c.width * (.25 + a * .5), c.y + c.height * (.5 - Math.sin(a * 21) * .27 * (1 - a * .75))] })
    await k.arrastra(trazo); await k.dice('Folio la recuerda para la próxima vez.'); await k.pulsa(w.locator('#modal .pri'))
    await k.dice('Arrástrala hasta su sitio y pulsa «Listo».')
    const b = await k.caja('.placer'), de = [b.x + b.width / 2, b.y + b.height / 2], f = await k.palabra('.page', 'Firma:'), a = [f[0] + 150, f[1] + 34]
    await k.arrastra(Array.from({ length: 30 }, (_, i) => [de[0] + (a[0] - de[0]) * i / 29, de[1] + (a[1] - de[1]) * i / 29])); await k.pulsa(w.locator('.grab button', { hasText: 'Listo' }))
    await k.dice('Para trámites oficiales, usa «Firmar con certificado», en Herramientas.')
    await k.pulsa(w.locator('#modes button', { hasText: 'Herramientas' })); await k.pulsa(w.locator('.rb.drop', { hasText: 'Seguridad' })); await k.espera(900)
  }
}
