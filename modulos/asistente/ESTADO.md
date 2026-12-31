# Asistente

Un panel a la derecha, en cualquier pantalla, al que se le pide lo que se quiere hacer. Funciona sin IA. Quien quiera conecta la suya, con su cuenta.

## Cómo funciona

- **Botón «Asistente»**, arriba, y `Ctrl+J`. Es el primer módulo con `"panel": true` en `modulo.json`: `ui/modulos.js` pone el botón y lo abre encima de lo que haya. Cerrarlo solo lo esconde. Lo hablado no se guarda.
- **Sin IA** (`entiende.js`): reglas. Busca en los documentos (módulo Buscar), lleva a la herramienta (`f.acciones`, lo mismo que Ctrl+K) y apunta, marca o enseña cosas de Mi día. Para eso usa `charla.js` y `logica.js` de Mi día, sin copiar nada. Nada sale del ordenador.
- **Con IA**, además contesta lo demás. Primero se mira siempre si Folio sabe hacerlo solo: así no gasta preguntas.
- **Leer lo abierto** (`documento.js`): PDF, Word y Excel. Antes de mandar un documento se pregunta, y mientras se manda se ve encima de donde se escribe, con una X para dejar de hacerlo. Si la IA está en el ordenador no se pregunta, porque no sale.
- **Lo que propone la IA nunca se hace solo:** contesta `ORDEN: …`, y si es algo que Folio conoce sale un botón.
- **Voz:** si está el módulo `voz`, sale el micrófono.

## Las IA (`ia.mjs` y `sistema.mjs`)

| Cuál | Cómo se conecta | Qué cobra |
|---|---|---|
| OpenRouter | Con un botón, sin copiar claves (OAuth con PKCE, vuelve a `localhost`) | Nada: solo IA gratis que no guardan ni aprenden, y precio máximo cero en cada pregunta |
| Claude | Con su clave | Saldo propio. Usa Haiku, el más barato |
| En este ordenador | Con Ollama. Si no hay modelo, baja `qwen3.5:2b` | Nada |
| Tengo otra | Dirección, modelo y clave, como la de OpenAI. Solo `https`, o `http` en este ordenador | Lo que diga ella |

- Qué IA de OpenRouter se usa se decide al preguntar, con sus listas `models` y `endpoints/zdr`. El 31 de diciembre de 2026 solo valía una, `z-ai/glm-5.3:free`. Si no queda ninguna, se dice y no se pregunta.
- **La clave** se cierra con Windows (`safeStorage`), no vuelve a la pantalla y no viaja con Folio. Si el ordenador no puede protegerla, no se guarda.
- **Tope** de 20 preguntas al día, que se puede cambiar. Las que fallan no cuentan.
- La interfaz sigue sin salir a internet: solo sale `sistema.mjs`, y solo al conectar o preguntar.
- Folio no lleva ninguna clave dentro. No poner nunca una, ni de prueba.

## Decisiones

- Sin IA de serie, y cada uno con su cuenta: lo pidió el dueño, para que nadie gaste lo de otro.
- No se ofrecen Groq, Nvidia, Mistral, OpenAI ni Gemini gratis: sus normas no encajan con un uso personal en España. Quien quiera puede ponerlas en «Tengo otra», por su cuenta.

## Qué falta

- Probar con una cuenta de verdad: las pruebas usan una IA de mentira. De verdad se ha comprobado la lista de IA gratis y que OpenRouter y Claude rechazan una clave falsa como se espera.
- Ollama está sin probar en el portátil del dueño, que tiene 8 GB.
- «Lista», «verlista» y «nota» de Mi día se guardan en `dia()`, en `pantalla.js`. Si cambian las listas de Mi día, hay que cambiarlo aquí también.
- No crea documentos ni cambia lo que hay abierto.
