# Hablar con Folio

Pasa a texto lo que se dice al micrófono. Todo ocurre en el ordenador: la voz no se guarda ni sale.

## Usarlo desde otra pantalla

```
import { voz } from '../voz/voz.js'
const v = voz({ texto: t => …, estado: e => … })   // e: 'quieto', 'oyendo' o 'pensando'
v.pulsa()   // empieza, o termina si ya oía. Si falta el modelo, pregunta antes de bajarlo
v.para()    // termina y entiende        v.deja()   // lo tira
```

Para solo al dejar de hablar. `texto` no se llama si no se ha oído nada: ya lo dice él. Los números llegan en cifras («las 10 y media», «3500 pasos»).

## Archivos

| Archivo | Qué lleva |
|---|---|
| `voz.js` | El micrófono, cuándo parar y la pregunta de la descarga |
| `coge.js` | Recoge el sonido |
| `sistema.mjs` | Baja el modelo, con su huella, y lo abre y lo cierra |
| `obrero.mjs` | Entiende, aparte, para no parar Folio |
| `cifras.mjs` | De números dichos a cifras, y dos arreglos de oído |
| `pantalla.js` | La ventana para bajarlo, probarlo o quitarlo. Se llega por el buscador |
| `prueba.mjs`, `windows.mjs` | La prueba, y la de un Windows de verdad (`probar-voz.yml`) |

## Decisiones

- **El modelo** es de NVIDIA, solo español (`stt_es_fastconformer_hybrid_large_pc`, licencia CC-BY 4.0), convertido para sherpa-onnx (Apache 2.0). Versión fija. Con frases de voz sintética se probó también Whisper: más lento y con más fallos.
- **El dictado de Windows** se descartó: manda la voz a Microsoft.
- **Sin quitar eco ni ruido** en el micrófono: empeoraba lo entendido.
- **Memoria:** unos 400 MB mientras está abierto. Se cierra tras 90 segundos sin uso.

## Qué falta

- Probarlo con voces y micrófonos de verdad, y con ruido de fondo.
