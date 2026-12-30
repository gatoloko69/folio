const mete = async (k, l) => { await k.w.locator('.cd', { hasText: 'Mi día' }).locator('.cab').click(); for (const t of l) { await k.w.fill('.mod-dia .apu input', t); await k.w.keyboard.press('Enter'); await k.espera(500) } await k.espera(5500) }
export default {
  titulo: 'Apuntar citas y tareas', parte: 'dia', desde: '2.32.0', portada: 8,
  antes: async k => { await mete(k, ['llamar al seguro', 'regar las plantas', 'cena con Marta el viernes a las 21']); await k.w.click('#homeBtn'); await k.w.locator('.tab button').first().click(); await k.espera(600) },
  graba: async k => {
    const { w } = k
    await k.dice('Abre «Mi día». Aquí ves lo de hoy y lo que se acerca.')
    await k.pulsa(w.locator('.cd', { hasText: 'Mi día' }).locator('.cab')); await k.espera(800)
    await k.dice('Escribe lo que sea como lo dirías. Folio entiende el día y la hora.')
    await k.pulsa('.mod-dia .apu input'); await k.escribe('dentista el martes a las 10', 75); await k.espera(900); await k.tecla('Enter')
    await k.dice('¿Hecho? Un clic y tachado.')
    await k.pulsa(w.locator('.mod-dia [role=checkbox]')); await k.espera(900)
  }
}
