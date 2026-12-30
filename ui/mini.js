/* Ventana pequeña: carga solo la pieza mini.js de un módulo, con el tema de Folio y sin el resto del programa */
import { $, el, ic, esc, S, call, toast, fail, ask, modal, base, stem, size } from './core.js'
import { ICONS } from './icons.js'
import { vars, clean } from './theme.js'
try {
  const o = await call('mini'), m = o.modulo, t = clean(o.tema || {}); if (['image', 'win'].includes(t.bg.type)) t.bg.type = 'grad' // la foto de fondo aquí solo estorba
  const pinta = () => { for (const [k, v] of Object.entries(vars(t))) document.documentElement.style.setProperty(k, v) }; pinta(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', pinta)
  S.theme = t; for (const [n, p] of Object.entries(m.iconos)) ICONS[n] ||= p
  if (m.css) await new Promise(ok => document.head.append(el('link', { rel: 'stylesheet', href: `folio://app/modulos/${m.id}/estilo.css`, onload: ok, onerror: ok })))
  const caja = $('#mini'); caja.className = 'mod-' + m.id
  const otro = id => (fn, args) => call('modulo', id, fn, args)
  await (await import(`folio://app/modulos/${m.id}/mini.js`)).abrir({ el, ic, esc, base, stem, size, toast, ask, modal, error: fail, caja, orden: o.orden, archivos: o.archivos, sistema: otro(m.id), otro, cerrar: () => window.close() })
} catch (e) { fail(e) }
