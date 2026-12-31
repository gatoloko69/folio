export default {
  titulo: 'Notas y hábitos', parte: 'dia', desde: '2.50.0', portada: 6,
  antes: async k => { await k.w.locator('.cd', { hasText: 'Mi día' }).locator('.cab').click(); await k.espera(900) },
  graba: async k => {
    const { w } = k, modo = t => w.locator('#modes button', { hasText: t })
    await k.dice('En «Notas», abre una o empieza otra.')
    await k.pulsa(modo('Notas')); await k.pulsa(w.locator('.nta', { hasText: 'Lista de la compra' })); await k.espera(500)
    await k.dice('Con «Casillas», cada línea se puede tachar.')
    await k.pulsa(w.locator('.nfl textarea').first()); await k.pulsa(w.locator('.nhe .nb', { hasText: 'Casillas' })); for (const t of ['Pan', 'Café', 'Aceite']) { await k.escribe(t, 80); if (t !== 'Aceite') await k.tecla('Enter') } await k.espera(900); await k.pulsa(w.locator('.nfl .cas').first()); await k.espera(600)
    await k.dice('En «Hábitos», añade algo que quieras hacer a menudo.')
    await k.pulsa(modo('Hábitos')); await k.pulsa(w.locator('.mod-dia .btn', { hasText: /hábito/i })); await k.pulsa(w.locator('.dia-ficha input').first()); await k.escribe('Leer un rato', 70); await k.pulsa(w.locator('.dlg footer .pri'))
    await k.dice('Marca cada día que lo cumplas y verás tu racha.')
    await k.pulsa('.gra .sie .hoy'); await k.espera(900)
  }
}
