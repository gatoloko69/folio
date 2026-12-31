/* Hablar en cualquier pantalla de Folio:
     import { voz } from 'folio://app/modulos/voz/voz.js'
     const v = voz({ texto: t => …, estado: e => … })      e: 'quieto', 'oyendo' o 'pensando'
     v.pulsa()     empieza, o termina si ya estaba oyendo. Si falta el modelo, pregunta antes de bajarlo
     v.para()      termina y entiende lo dicho       v.deja()   lo tira
   Para solo cuando dejas de hablar. «texto» no se llama si no se ha oído nada */
import { call, el, modal, toast, fail } from '../../ui/core.js'
const pide = (fn, a) => call('modulo', 'voz', fn, a), HZ = 16000
let va = null; window.folio.on('modulo', x => { if (x.id === 'voz' && x.evento === 'va') va?.(x.datos.parte) })
/** La barra de la descarga. Resuelve true si ha terminado */
export function descarga(pon) {
  const i = el('i'), t = el('p', { textContent: 'Bajando…' }); i.style.cssText = 'display:block;height:100%;width:0;background:var(--act)'; const b = el('div', { role: 'progressbar', 'aria-label': 'Descarga' }, i); b.style.cssText = 'height:8px;border-radius:5px;background:var(--fill);overflow:hidden;margin-top:12px'
  pon(el('div', {}, t, b)); va = p => { i.style.width = p * 100 + '%'; t.textContent = `Bajando, ${Math.round(p * 100)} %`; b.setAttribute('aria-valuenow', Math.round(p * 100)) }
  return pide('bajar').then(e => e.hay).finally(() => { va = null })
}
function pregunta(megas) {
  return new Promise(ok => {
    let hecho = false, bajando = false; const c = el('div', {}, el('p', { textContent: `Para entenderte, Folio tiene que bajar una vez un archivo de ${megas} MB. Después funciona sin internet. Tu voz no sale de este ordenador, y no se guarda.` })); c.style.cssText = 'display:grid;gap:10px'
    const cierra = modal({ title: 'Hablar con Folio', width: 440, body: c, onclose: () => { if (bajando) pide('parar'); ok(hecho) }, buttons: [{ label: 'Cancelar' }, { label: 'Bajar', cls: 'pri', fn: async () => { if (bajando) return; bajando = true; c.closest('.dlg').querySelector('footer .pri').disabled = true; try { hecho = await descarga(x => c.replaceChildren(x)) } catch (e) { fail(e) } bajando = false; cierra() } }] })
  })
}
const porque = e => e.name === 'NotAllowedError' ? 'El micrófono está bloqueado. Mira en Windows: Configuración, Privacidad, Micrófono.' : e.name === 'NotFoundError' ? 'No encuentro ningún micrófono.' : e.name === 'NotReadableError' ? 'Otro programa está usando el micrófono.' : ''
let otra = null // solo se oye en un sitio a la vez
export function voz({ texto, estado = () => {} }) {
  let c = null, q = 'quieto'; const pon = e => { q = e; estado(e) }
  const suelta = () => { const x = c; c = null; if (otra === yo) otra = null; if (!x) return null; clearTimeout(x.tope); x.pista?.getTracks().forEach(t => t.stop()); x.ctx?.close().catch(() => {}); return x }
  async function empieza() {
    if (q !== 'quieto') return; pon('pensando'); let yoC
    try {
      const e = await pide('estado'); if (!e.hay && !await pregunta(e.megas)) return pon('quieto'); otra?.deja(); otra = yo
      yoC = c = { trozos: [], ruido: .004, hablo: 0, callo: 0 }; pide('preparar').catch(() => {}) // si falla, lo dirá al entender
      /* quitar el eco y el ruido hacía oír «martas hasta» por «martes»: solo se ajusta el volumen */ const pista = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); if (c !== yoC) return pista.getTracks().forEach(t => t.stop()); c.pista = pista
      c.ctx = new AudioContext({ sampleRate: HZ }); await c.ctx.audioWorklet.addModule('folio://app/modulos/voz/coge.js'); if (c !== yoC) return
      const n = new AudioWorkletNode(c.ctx, 'coge', { numberOfOutputs: 0 }); n.port.onmessage = m => { if (c === yoC) oye(m.data) }; c.ctx.createMediaStreamSource(pista).connect(n); pon('oyendo')
    } catch (e) { suelta(); pon('quieto'); const m = porque(e); m ? toast(m, { bad: true }) : fail(e) }
  }
  function oye(b) {
    let s = 0; for (const x of b) s += x * x; const n = Math.sqrt(s / b.length); c.trozos.push(b); if (c.trozos.length <= 3 && n < .02) c.ruido = Math.max(c.ruido, n * 1.5)
    if (n > c.ruido * 2) { c.hablo++; c.callo = 0 } else c.callo++
    if (c.hablo > 2 && c.callo >= 15 || c.trozos.length >= 300) para(); else if (c.hablo <= 2 && c.trozos.length >= 70) { deja(); toast('No he oído nada. Prueba otra vez, más cerca del micrófono.') }
  }
  async function para() {
    if (q !== 'oyendo') return; const x = suelta(); if (!x.trozos.length) return pon('quieto'); pon('pensando'); const v = new Float32Array(x.trozos.length * 1600); x.trozos.forEach((b, i) => v.set(b, i * 1600))
    let t = ''; try { t = await pide('entender', v) } catch (e) { pon('quieto'); return fail(e) } pon('quieto'); if (t) await texto(t); else toast('No te he entendido. Prueba otra vez.')
  }
  function deja() { if (c) { suelta(); pon('quieto') } }
  const yo = { pulsa: () => q === 'oyendo' ? para() : empieza(), empieza, para, deja, get estado() { return q } }; return yo
}
