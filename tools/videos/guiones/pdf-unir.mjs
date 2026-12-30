export default {
  titulo: 'Unir varios en uno', parte: 'pdf', desde: '1.0.0', portada: 7,
  graba: async k => {
    const { w } = k; await k.elige(k.cp('test/datos/contrato.pdf', 'Contrato.pdf'), k.cp('test/datos/form.pdf', 'Solicitud.pdf'), k.cp('test/datos/foto.jpg', 'Foto del contrato.jpg'))
    await k.dice('En la tarjeta de PDF, pulsa «Unir».')
    await k.pulsa(w.locator('.cd.pdf .ac button', { hasText: 'Unir' })); await k.espera(500)
    await k.dice('Añade los archivos que quieras. También valen fotos.')
    await k.pulsa('.dlg .add .btn'); await k.espera(1500)
    await k.dice('Salen en ese orden. Pulsa «Unir» y tienes un solo PDF.')
    await k.pulsa('.dlg footer .pri'); await k.espera(2200)
  }
}
