/* Trabaja aunque Mi día esté cerrado: enseña los avisos y deja la página guardada para abrirla sin cobertura */
import * as L from './logica.js'
import { toca } from './junta.js'
import { resumen, avisoFalta } from './charla.js'
import { lee, con, cambia, manda, sincroniza } from './caja.js'
const CAJON = 'mi-dia-' + 'VERSION', TODO = ['ARCHIVOS'], MIN = 6e4
self.addEventListener('install', e => e.waitUntil(caches.open(CAJON).then(c => c.addAll(TODO.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n !== CAJON).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; e.respondWith(caches.open(CAJON).then(c => c.match(e.request.mode === 'navigate' ? '/' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))) })

const muestra = (titulo, o) => self.registration.showNotification(titulo, { icon: '/icono-192.png', badge: '/chapa.png', lang: 'es', ...o })
const cierto = a => { const n = Date.now(), dia = a.d === L.diaDe(); if (/^luego|^falta\|luego/.test(a.clave)) return true; return a.tipo === 'cosa' ? a.h ? L.momento(a.d, a.h) > n - 60 * MIN : a.d >= L.diaDe() : dia && a.cuando > n - 6 * 60 * MIN }
function ensena(a, D) {
  const hoy = L.diaDe(), comun = { tag: a.clave, renotify: true, timestamp: a.cuando, data: { tipo: a.tipo, clave: a.clave, id: a.id, d: a.d, h: a.h } }, van = [{ action: 'hecho', title: 'Hecho' }, { action: 'luego', title: 'En 10 minutos' }]
  if (a.tipo === 'resumen') { const r = resumen(D, hoy); return muestra(r.titulo, { ...comun, body: r.texto, actions: [{ action: 'ver', title: 'Ver mi día' }, ...(r.atrasadas.length ? [{ action: 'ahoy', title: 'Pasar lo de ayer a hoy' }] : [])] }) }
  if (a.tipo === 'falta') { const f = avisoFalta(D, hoy); return muestra(f.titulo, { ...comun, body: f.texto, actions: [{ action: 'ver', title: 'Verlo' }, { action: 'falta1h', title: 'En 1 hora' }] }) }
  return muestra(a.t, { ...comun, body: [`${a.d === hoy ? 'Hoy' : L.cerca(a.d, hoy)[0].toUpperCase() + L.cerca(a.d, hoy).slice(1)}${a.h ? `, a las ${L.corta(a.h)}` : ''}.`, a.nota].filter(Boolean).join(' ').slice(0, 300), vibrate: [200, 100, 200], actions: van })
}
self.addEventListener('push', e => e.waitUntil((async () => {
  let x = await lee(); if (!x) return muestra('Mi día', { body: 'Este móvil ya no está conectado a Folio.', tag: 'fuera', silent: true })
  await Promise.race([sincroniza().catch(() => {}), new Promise(ok => setTimeout(ok, 8000))]) // con lo último de Folio, si hay cobertura; si no, con lo que tenga el móvil
  const { l, D, prueba } = await con(x => { // se mira un poco hacia delante, porque los relojes no van igual; «dados» evita repetir
    const n = Date.now(), dados = (x.dados || []).filter(([, t]) => t > n - 3 * 864e5), va = a => a.clave + '@' + a.cuando, l = toca(x.S, Math.max(x.visto || 0, n - 3 * 864e5), n + 1.5 * MIN).filter(a => cierto(a) && !dados.some(([k]) => k === va(a))), prueba = n - (x.prueba || 0) < 3 * MIN
    x.dados = [...dados, ...l.map(a => [va(a), n])]; x.visto = n; x.prueba = 0; return { l, D: x.S.D, prueba }
  })
  if (prueba) await muestra('Los avisos funcionan', { body: 'Así te llegarán los de Mi día.', tag: 'prueba' })
  for (const a of l.slice(-6)) await ensena(a, D)
  if (!l.length && !prueba) { const [a, b] = L.frase(D, L.diaDe(), L.horaDe()); await muestra(a, { body: b, tag: 'nada', silent: true }) } // el navegador obliga a enseñar algo cada vez que se despierta
})()))
self.addEventListener('notificationclick', e => { const n = e.notification, a = n.data || {}; n.close(); e.waitUntil((async () => {
  const luego = (clave, min) => cambia(S => { S.luego = [...S.luego.filter(x => x.clave !== clave), { clave, id: a.id || '', d: a.d, h: a.h || '', cuando: Date.now() + min * MIN }] })
  if (e.action === 'hecho') await cambia(S => { const c = S.D.cosas.find(x => x.id === a.id); if (c && !L.hecha(c, a.d)) c.hecho = [...c.hecho || [], a.d] })
  else if (e.action === 'luego') await luego(`luego|${a.id}|${a.d}`, 10); else if (e.action === 'falta1h') await luego('falta|luego', 60)
  else if (e.action === 'ahoy') await cambia(S => { const hoy = L.diaDe(); for (const c of L.atrasadas(S.D, hoy)) Object.assign(S.D.cosas.find(x => x.id === c.id), { d: hoy, hecho: [] }) })
  else { const [c] = await self.clients.matchAll({ type: 'window' }); const v = a.tipo === 'falta' ? '/?ver=falta' : '/'; return c ? (c.postMessage({ ver: a.tipo }), c.focus()) : self.clients.openWindow(v) }
  await sincroniza().catch(() => {})
})()) })
self.addEventListener('sync', e => { if (e.tag === 'subir') e.waitUntil(sincroniza()) })
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => { const s = e.newSubscription || e.oldSubscription && await self.registration.pushManager.subscribe(e.oldSubscription.options); if (s && await lee()) await manda('/movil', { aviso: s.endpoint }) })()))
