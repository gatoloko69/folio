export default {
  titulo: 'Escribir y sacar un PDF', parte: 'word', desde: '1.0.0', portada: 9,
  graba: async k => {
    const { w } = k; await k.guarda(k.docs + '/Carta.pdf')
    await k.dice('Pulsa «Nuevo» y ponte a escribir.')
    await k.pulsa(w.locator('.cd.word .ac button').first()); await k.espera(4200); const f = await k.hoja()
    await k.pulsa(f.locator('.ts-page, #ed').first(), 300, 120)
    await k.dice('Arriba eliges si es un título o texto normal.')
    await k.pulsa(f.locator('[data-item=btn-linkedStyles]')); await k.pulsa(f.getByText('Título 1', { exact: true })); await k.escribe('Fiesta de la primavera'); await k.tecla('Enter')
    await k.escribe('Nos vemos el sábado a las seis en la plaza. Trae algo de merienda.', 40)
    await k.dice('Lo puedes mandar en PDF: sale idéntico a lo que ves.')
    await k.pulsa(w.locator('#modes .rb', { hasText: 'Guardar como PDF' })); await w.locator('.toast').first().waitFor({ timeout: 20000 }); await k.espera(900)
  }
}
