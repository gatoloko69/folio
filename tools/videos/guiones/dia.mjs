const apunta = async (k, t, ms) => { await k.pulsa('.mod-dia .apu input'); await k.escribe(t, ms) }
export default {
  titulo: 'Mi día: citas y tareas', sobre: 'dia', desde: '2.32.0', portada: 9,
  antes: async k => { await k.w.locator('.cd', { hasText: 'Mi día' }).locator('.cab').click(); for (const t of ['llamar al seguro', 'regar las plantas', 'reunión hoy a las 13', 'cena con Marta el viernes a las 21', 'gimnasio mañana a las 19']) { await k.w.fill('.mod-dia .apu input', t); await k.w.keyboard.press('Enter'); await k.espera(500) } await k.espera(5500); await k.w.click('#homeBtn'); await k.w.evaluate(() => document.querySelector('.tab button')?.click()); await k.espera(600) },
  graba: async k => {
    const { w } = k, modo = t => w.locator('#modes button', { hasText: t })
    await k.dice('Mi día junta tu calendario, tus tareas, tus hábitos y tus listas.')
    await k.pulsa(w.locator('.cd', { hasText: 'Mi día' }).locator('.cab')); await k.espera(800)
    await k.dice('Escribe lo que sea como lo dirías. Folio entiende el día y la hora.')
    await apunta(k, 'dentista el martes a las 10', 75); await k.espera(900); await k.tecla('Enter')
    await k.dice('¿Hecho? Un clic y tachado.')
    await k.pulsa(w.locator('.mod-dia [role=checkbox], .mod-dia .mk, .mod-dia input[type=checkbox]')); await k.espera(700)
    await k.dice('En «Mes» lo ves todo de un vistazo.')
    await k.pulsa(modo('Mes')); await k.espera(1200)
    await k.dice('Y en «Semana», hora a hora. Arrastra una cita y cambia sola.')
    await k.pulsa(modo('Semana')); await k.espera(1000)
    const c = await k.caja(w.locator('.mod-dia .bl', { hasText: 'Reunión' })), x = c.x + c.width / 2, y = c.y + 8; await k.arrastra(Array.from({ length: 28 }, (_, i) => [x, y - 114 * i / 27]), 30); await k.espera(1400)
  }
}
