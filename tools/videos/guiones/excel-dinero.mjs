export default {
  titulo: 'Llevar tu dinero al día', parte: 'excel', desde: '2.33.0', portada: 12,
  graba: async k => {
    const { w } = k
    await k.dice('En «Más», dentro de Excel, está la plantilla «Mi dinero».')
    await k.pulsa('#z-excel'); await k.espera(500); await k.pulsa(w.locator('.tr1', { hasText: 'Mi dinero' })); await w.locator('.dinsw').waitFor(); await k.espera(2200)
    const hoy = new Date(), dia = Date.UTC(hoy.getFullYear(), hoy.getMonth(), 2) / 864e5 + 25569
    await k.dice('En la hoja «Movimientos» apuntas lo que entra y lo que sale.')
    await w.evaluate(dia => { const H = __S.cur.frame.contentWindow.FolioHoja; H.goto({ sheet: 'Movimientos', startRow: 4, startColumn: 1 }); H.api().getActiveWorkbook().getSheetByName('Movimientos').getRange(4, 0, 6, 5).setValues([[dia, 'Nómina', '', 'Ingreso', 1650], [dia, 'Alquiler', 'Vivienda', 'Gasto', 600], [dia, 'Supermercado', 'Comida', 'Gasto', 210], [dia, 'Gasolina', 'Transporte', 'Gasto', 70], [dia, 'Cine y cena', 'Ocio', 'Gasto', 55], [dia, 'Zapatillas', 'Ropa', 'Gasto', 60]]) }, dia); await k.espera(2300)
    await k.dice('Pulsa «Panel» y te dice cuánto te queda este mes.')
    await k.pulsa(w.locator('.dinsw button', { hasText: 'Panel' })); await k.espera(2500); await k.va('.din .dmes')
  }
}
