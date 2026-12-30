export default {
  titulo: 'Conoce Folio', parte: 'folio', desde: '1.0.0', portada: 0.5,
  recientes: cp => [cp('test/datos/contrato.pdf', 'Contrato de alquiler.pdf'), cp('assets/hojas/Mi dinero.xlsx'), cp('assets/plantillas/Presupuesto.docx', 'Presupuesto cocina.docx')],
  graba: async k => {
    await k.dice('Esto es Folio: Word, Excel, PDF y más, todo en el mismo sitio.')
    await k.va('.cd.word'); await k.espera(300); await k.va('.cd.excel'); await k.espera(300); await k.va('.cd.pdf')
    await k.dice('Cada tarjeta es una parte. En «Más» está todo lo que sabe hacer.')
    await k.pulsa('#z-pdf'); await k.espera(1600); await k.pulsa('#z-pdf')
    await k.dice('¿No sabes dónde está algo? Escribe arriba lo que quieres hacer.')
    await k.pulsa('.ask'); await k.escribe('firmar'); await k.espera(1200)
    await k.tecla('Escape')
    await k.dice('Lo último que abriste te espera aquí. Un clic y sigues.')
    await k.pulsa('.rc .rec'); await k.espera(1500)
    await k.dice('Con «Folio», arriba a la izquierda, vuelves al inicio.')
    await k.pulsa('#homeBtn')
    await k.dice('De noche, la luna lo pone oscuro para que no te canse la vista.')
    await k.pulsa('#nightBtn'); await k.espera(1500); await k.pulsa('#nightBtn')
    await k.dice('Y aquí tienes siempre los vídeos y las novedades.')
    await k.pulsa('#ayuda'); await k.espera(1800)
  }
}
