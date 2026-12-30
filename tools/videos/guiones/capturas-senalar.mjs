/* Detrás de Folio hay una página inventada, que es lo que se captura */
const PAGINA = '<title>x</title><body style="margin:0;background:#eef1f6;font:16px sans-serif;color:#1d2733"><div style="background:#33507a;color:#fff;padding:18px 40px;font-size:22px">Tienda Ejemplo</div><div style="margin:44px auto;width:640px;background:#fff;border-radius:12px;padding:30px 36px"><h2 style="margin:0 0 18px">Tu pedido está en camino</h2><p>Llega el jueves por la mañana.</p><p>Tarjeta: 0000 1111 2222 3333</p><p>Total: 48,90 €</p><p style="background:#33507a;color:#fff;display:inline-block;padding:10px 20px;border-radius:8px">Ver el pedido</p></div>'
export default {
  titulo: 'Capturar, señalar y tapar', parte: 'capturas', desde: '2.20.0', portada: 10,
  antes: async k => { await k.app.evaluate(async ({ BrowserWindow, screen }, h) => { const b = new BrowserWindow({ ...screen.getPrimaryDisplay().bounds, frame: false, show: false }), v = BrowserWindow.getAllWindows().find(x => x !== b); await b.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(h)); b.showInactive(); globalThis.fondo = b; v.moveTop(); v.focus() }, PAGINA); await k.espera(600) },
  graba: async k => {
    const { w, app } = k, otra = async fn => { const n = app.waitForEvent('window', { timeout: 20000 }); await fn(); const v = await n; await v.waitForLoadState(); await v.locator('#mini.zona .zay, #mini.senalar .sgu').first().waitFor({ timeout: 15000 }); await k.espera(300); await k.con(v); return v }, recta = (a, b, n = 22) => Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * i / (n - 1), a[1] + (b[1] - a[1]) * i / (n - 1)])
    await k.dice('Pulsa «Capturar». Folio se aparta para que veas lo de detrás.')
    await otra(() => k.pulsa(w.locator('.cd', { hasText: 'Capturas' }).locator('.ac button').first()))
    await k.dice('Arrastra para elegir el trozo que quieres.')
    const s = await otra(() => k.arrastra(recta([232, 92], [890, 400], 34), 28).catch(() => {}))
    const g = await k.caja('.sgu'), en = (x, y) => [g.x + g.width * x, g.y + g.height * y]
    await k.dice('Con la flecha señalas algo, y con «Tapar» escondes lo privado.')
    await k.pulsa(s.locator('button', { hasText: 'Flecha' })); await k.arrastra(recta(en(.7, .16), en(.375, .3)))
    await k.pulsa(s.locator('button', { hasText: 'Tapar' })); await k.arrastra(recta(en(.165, .375), en(.35, .475)))
    await k.dice('«Copiar», y la pegas en WhatsApp o en un correo.')
    await k.pulsa(s.locator('.btn', { hasText: /^\s*Copiar\s*$/ })); await k.espera(700)
  }
}
