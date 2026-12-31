const $ = i => document.getElementById(i), hora = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }), dentro = matchMedia('(display-mode: standalone)').matches
const mio = await caches.open('mio'); let id = await (await mio.match('/id'))?.text(); if (!id) { id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); await mio.put('/id', new Response(id)) }
const pide = async (que, x) => { let r; try { r = await fetch(que === 'clave' ? '/api/clave' : `/api/b/${id}/${que}`, x ? { method: 'POST', body: JSON.stringify(x) } : {}) } catch { throw new Error('No hay conexión. Prueba otra vez.') } const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Algo ha fallado. Prueba otra vez.'); return j }
const pulsa = (i, fn) => { $(i).onclick = async () => { $(i).disabled = true; $('mal').textContent = ''; try { await fn() } catch (e) { $('mal').textContent = e.message } $(i).disabled = false } }
const deTexto = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), tarda = ms => ms < 9e4 ? `${Math.max(0, Math.round(ms / 1000))} segundos` : `${Math.round(ms / 6e4)} minutos`

/** Cada aviso, con lo que ha tardado desde la hora a la que tocaba */
function pinta({ alta, ahora, avisos }) {
  $('pruebas').hidden = !alta; $('permitir').hidden = alta; if (alta) $('estado').textContent = 'Hecho. Ya puedes recibir avisos.'; $('lista').hidden = !avisos.length; if (!avisos.length) return
  $('avisos').replaceChildren(...avisos.map(a => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), t = a.llegado - a.cuando, falla = a.enviado && a.estado && (a.estado < 200 || a.estado > 299); b.textContent = hora(a.cuando); s.textContent = a.llegado ? `Llegó: ${tarda(t)} después` : falla ? `No se pudo enviar (${a.estado})` : a.enviado ? 'Enviado, aún no ha llegado' : 'Pendiente'; li.className = a.llegado ? t < 6e4 ? 'bien' : 'mal' : falla || a.enviado && ahora - a.enviado > 6e4 ? 'mal' : ''; li.append(b, s); return li }))
  const quedan = avisos.filter(a => !a.enviado).length, tarde = avisos.filter(a => a.enviado && ahora - a.cuando > 6e4 && (!a.llegado || a.llegado - a.cuando >= 6e4)).length
  $('veredicto').textContent = quedan ? `En marcha. ${quedan === 1 ? 'Queda uno' : `Quedan ${quedan}`}. Puedes cerrar esto.` : avisos.some(a => !a.llegado) && !tarde ? 'Esperando a que llegue…' : tarde ? `${tarde} de ${avisos.length} ${tarde === 1 ? 'ha tardado' : 'han tardado'} más de un minuto. Haz una captura y enséñasela a Claude.` : avisos.length === 1 ? 'Ha llegado bien. Ya puedes empezar la prueba larga.' : 'Todo ha llegado a su hora. Haz una captura y enséñasela a Claude.'
}
const mira = async () => { if (!document.hidden) try { pinta(await pide('ver')) } catch {} }

if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) { $('estado').textContent = 'Este navegador no admite avisos. Ábrelo con Chrome.'; $('permitir').hidden = true }
else {
  await navigator.serviceWorker.register('/avisos.js'); navigator.serviceWorker.addEventListener('message', mira); $('instalar').hidden = dentro
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); $('poner').hidden = false; $('como').textContent = 'Así se abre como una aplicación más.'; pulsa('poner', async () => { await e.prompt(); if ((await e.userChoice).outcome === 'accepted') $('como').textContent = 'Puesta. Ciérrala aquí y ábrela desde su icono.', $('poner').hidden = true }) })
  pulsa('permitir', async () => {
    if (await Notification.requestPermission() !== 'granted') throw new Error('Los avisos están bloqueados. Actívalos en los ajustes de la aplicación.')
    const clave = deTexto((await pide('clave')).clave), sw = await navigator.serviceWorker.ready; let s = await sw.pushManager.getSubscription(); if (s && new Uint8Array(s.options.applicationServerKey).join() !== clave.join()) { await s.unsubscribe(); s = null }
    try { s ||= await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave }) } catch { throw new Error('El móvil no ha dejado activar los avisos. Comprueba que hay conexión y prueba otra vez.') } pinta(await pide('alta', { aviso: s.endpoint }))
  })
  pulsa('ahora', async () => pinta(await pide('empieza', { minutos: [0] }))); pulsa('larga', async () => pinta(await pide('empieza', { minutos: [1, 15, 45, 90] })))
  await mira(); setInterval(mira, 5000); document.addEventListener('visibilitychange', mira)
}
