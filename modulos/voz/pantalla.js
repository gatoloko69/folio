/* La ventana «Hablar con Folio»: bajar o quitar el modelo, y probar */
import { voz, descarga } from './voz.js'
export async function abrir({ el, caja, sistema, error, ask, toast }) {
  const p = el('p', { className: 'sub' }), sitio = el('div'), dicho = el('p', { className: 'dicho', role: 'status' }), bt = el('div', { className: 'bts' }); let bajando = false
  const boton = (t, fn, cls = 'btn') => el('button', { className: cls, textContent: t, onclick: () => Promise.resolve(fn()).catch(error) })
  const v = voz({ texto: t => { dicho.textContent = `«${t}»` }, estado: e => { const b = bt.querySelector('.pri'); if (b) { b.textContent = { quieto: 'Probar', oyendo: 'Te escucho. Pulsa al terminar', pensando: 'Un momento…' }[e]; b.disabled = e === 'pensando' } } })
  async function pinta() {
    const e = await sistema('estado'); sitio.replaceChildren(); dicho.textContent = ''; p.textContent = e.hay ? 'Listo. Puedes hablarle a Mi día. Tu voz no sale de este ordenador, y no se guarda.' : `Para entenderte, Folio tiene que bajar una vez un archivo de ${e.megas} MB. Después funciona sin internet, y tu voz no sale de este ordenador.`
    bt.replaceChildren(...(e.hay ? [boton('Quitar', async () => { if (!await ask('¿Quitar la voz?', `Se borra el archivo de ${e.megas} MB. Si luego quieres hablar, se baja otra vez.`, [{ label: 'Cancelar' }, { label: 'Quitar', cls: 'pri', value: true }])) return; await sistema('borrar'); toast('Quitado') }), boton('Probar', () => v.pulsa(), 'btn pri')] : [boton('Bajar', async () => { if (bajando) return; bajando = true; bt.replaceChildren(boton('Parar', () => sistema('parar'))); try { await descarga(x => sitio.replaceChildren(x)) } finally { bajando = false; await pinta() } }, 'btn pri')]))
  }
  caja.append(p, sitio, dicho, bt); await pinta(); return { cerrar: () => { v.deja(); if (bajando) sistema('parar') } }
}
