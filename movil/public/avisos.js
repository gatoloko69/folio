/* Se despierta aunque Mi día esté cerrado: enseña el aviso y apunta a qué hora ha llegado */
const mio = async () => (await (await caches.open('mio')).match('/id'))?.text()
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('push', e => e.waitUntil((async () => {
  const hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  await self.registration.showNotification('Aviso de prueba', { body: `Ha llegado a las ${hora}.`, icon: '/icono-192.png', tag: 'prueba-' + Date.now(), lang: 'es', vibrate: [200, 100, 200] })
  const id = await mio(); if (id) for (let i = 0; i < 3; i++) try { const r = await fetch(`/api/b/${id}/llego`, { method: 'POST', body: '{}' }); if (r.ok) break } catch { await new Promise(ok => setTimeout(ok, 1500)) }
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('llego')
})()))
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { const [c] = await self.clients.matchAll({ type: 'window' }); return c ? c.focus() : self.clients.openWindow('/') })()) })
