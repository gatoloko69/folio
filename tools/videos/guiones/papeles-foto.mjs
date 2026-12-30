import { execFileSync } from 'child_process'
export default {
  titulo: 'La foto de un papel, a PDF', parte: 'pdf', desde: '2.30.0', portada: 11,
  graba: async k => {
    const { w } = k, M = '.mod-papeles ', D = k.docs + '/Fotos'; execFileSync('python3', ['modulos/papeles/prueba-fotos.py', D]); await k.elige(D + '/1 madera.jpg'); await k.guarda(k.docs + '/Contrato.pdf')
    await k.dice('Haz una foto al papel con el móvil. En PDF, pulsa «Foto» y elígela.')
    await k.pulsa(w.locator('.cd.pdf .ac button', { hasText: 'Foto' })); await k.pulsa(M + '.pcas .btn'); await w.locator(M + '.pres').waitFor({ timeout: 40000 }); await k.espera(900)
    await k.dice('Folio encuentra los bordes, la pone recta y le quita las sombras.')
    await k.pulsa(w.locator('.btn', { hasText: 'Ajustar los bordes' })); await k.espera(1700); await k.pulsa(w.locator('.btn', { hasText: 'Listo' })); await w.locator(M + '.pres').waitFor(); await k.espera(900)
    await k.dice('Guárdala en PDF. Luego podrás buscar palabras dentro.')
    await k.pulsa(w.locator('#modes .rb', { hasText: 'Guardar PDF' })); await w.locator('.toast', { hasText: 'Guardado' }).waitFor({ timeout: 90000 }); await k.espera(900)
  }
}
