export default {
  titulo: 'Listas y hábitos', parte: 'dia', desde: '2.32.0', portada: 6,
  antes: async k => { await k.w.locator('.cd', { hasText: 'Mi día' }).locator('.cab').click(); await k.espera(900) },
  graba: async k => {
    const { w } = k, modo = t => w.locator('#modes button', { hasText: t })
    await k.dice('En «Listas», escribe varias cosas separadas por comas.')
    await k.pulsa(modo('Listas')); await k.pulsa(w.locator('.lis .mete input').first()); await k.escribe('pan, café, aceite', 80); await k.tecla('Enter'); await k.espera(700)
    await k.dice('Un clic y queda tachado.')
    await k.pulsa(w.locator('.lis').first().locator('[role=checkbox], .cas').first()); await k.espera(600)
    await k.dice('En «Hábitos», añade algo que quieras hacer a menudo.')
    await k.pulsa(modo('Hábitos')); await k.pulsa(w.locator('.mod-dia .btn', { hasText: /hábito/i })); await k.pulsa(w.locator('.dia-ficha input').first()); await k.escribe('Leer un rato', 70); await k.pulsa(w.locator('.dlg footer .pri'))
    await k.dice('Marca cada día que lo cumplas y verás tu racha.')
    await k.pulsa('.gra .sie .hoy'); await k.espera(900)
  }
}
