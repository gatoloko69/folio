export default {
  titulo: 'Ordenar, girar y quitar páginas', parte: 'pdf', desde: '1.0.0', portada: 6,
  recientes: cp => [cp('test/datos/form.pdf', 'Solicitud.pdf')],
  antes: async k => { await k.w.click('.rc .rec'); await k.espera(1500) },
  graba: async k => {
    const { w } = k, rb = t => w.locator('#ribbon .rb', { hasText: t }).first()
    await k.dice('Pulsa «Páginas» para verlas todas.')
    await k.pulsa(w.locator('#modes button', { hasText: 'Páginas' })); await k.espera(1100)
    await k.dice('Arrastra una para cambiarla de sitio.')
    const a = await k.caja(w.locator('.gp').nth(0)), b = await k.caja(w.locator('.gp').nth(2)), y = a.y + a.height / 2, x0 = a.x + a.width / 2, x1 = b.x + b.width * .85
    await k.arrastra(Array.from({ length: 28 }, (_, i) => [x0 + (x1 - x0) * i / 27, y]), 30); await k.espera(1000)
    await k.dice('O pincha una y gírala, duplícala o bórrala desde arriba.')
    await k.pulsa(w.locator('.gp').nth(1)); await k.pulsa(rb('Girar')); await k.espera(1200)
    await k.dice('Si te equivocas, deshaz con Ctrl y Z.')
    await k.tecla('Control+z'); await k.espera(800)
  }
}
