const mete = async (k, l) => { await k.w.locator('.cd', { hasText: 'Mi día' }).locator('.cab').click(); for (const t of l) { await k.w.fill('.mod-dia .apu input', t); await k.w.keyboard.press('Enter'); await k.espera(500) } await k.espera(5500) }
export default {
  titulo: 'Ver el mes y la semana', parte: 'dia', desde: '2.32.0', portada: 4,
  antes: k => mete(k, ['reunión hoy a las 13', 'gimnasio mañana a las 19', 'cena con Marta el viernes a las 21']),
  graba: async k => {
    const { w } = k, modo = t => w.locator('#modes button', { hasText: t })
    await k.dice('En «Mes» lo ves todo de un vistazo, con los festivos.')
    await k.pulsa(modo('Mes')); await k.espera(1500)
    await k.dice('En «Semana», hora a hora.')
    await k.pulsa(modo('Semana')); await k.espera(900)
    await k.dice('¿Cambia la hora? Arrastra la cita a su sitio nuevo.')
    const c = await k.caja(w.locator('.mod-dia .bl', { hasText: 'Reunión' })), x = c.x + c.width / 2, y = c.y + 8; await k.arrastra(Array.from({ length: 28 }, (_, i) => [x, y - 114 * i / 27]), 30); await k.espera(900)
  }
}
