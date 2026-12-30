# Carpetas solas

Carpetas que trabajan solas: metes fotos y salen copias reducidas, con nombre y con tu marca. Los originales no se tocan.

Está **dentro de Imágenes**: no tiene tarjeta en el inicio. Se entra por la barra o la portada de Imágenes, por «Más» de su tarjeta o por el buscador.

## Qué funciona

- **Varias carpetas**, cada una con lo suyo: tamaño, marca de texto o logo, nombre (el que trae, número, fecha), formato y dónde salen. Se ve el resultado con una foto de verdad antes de ponerla en marcha.
- **Trabaja con Folio abierto**, en cualquier pantalla. Lo que metas con Folio cerrado se hace al abrirlo.
- **Fotos:** JPG, PNG, WebP, BMP, AVIF y HEIC de iPhone. No las GIF ni las TIFF, ni lo que haya en subcarpetas.
- **Espera** a que cada foto termine de copiarse. Una rota se explica y no para a las demás.
- **Avisa** si la carpeta no está o no se puede guardar, y sigue sola cuando se arregla. Pausa, quitar y deshacer.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `reglas.mjs` | Cuentas sin pantalla: qué es una foto, cuándo está entera, qué carpetas chocan |
| `sistema.mjs` | Mira las carpetas, reparte el trabajo y recuerda lo hecho |
| `taller.js` | Hace las fotos dentro de la ventana de Folio, de una en una |
| `pantalla.js` | La lista y los cambios de cada carpeta |

Fuera de la carpeta: `"arranca": true` en `modulo.json` hace que `main.js` llame a `arrancar()` de `sistema.mjs` al abrir Folio. Vale para cualquier módulo. Las fotos usan `obra.js`, `obrero.js`, `nombres.js`, `leer` y `escribirFoto` de Imágenes: si cambian, pasa también esta prueba.

## Qué falta

- **Probado en el Windows del dueño** el 30 de diciembre de 2026: 20 fotos de golpe en 9 segundos. Falta un USB que se quita, y OneDrive.
- Trabajar con Folio cerrado. Habría que dejarlo abierto de fondo desde que se enciende el portátil, y eso gasta memoria.
- Avisar con una notificación de Windows al terminar.

## Decisiones

- Va dentro de Imágenes porque solo trabaja con fotos (lo pidió el dueño). Sigue en su propia carpeta de archivos, con `"dentro": "imagenes"` en `modulo.json`: así se conservan las carpetas ya creadas, y quien copia la versión nueva encima de la vieja no se queda con el módulo repetido.
- Es la excepción a «nada en marcha con el módulo cerrado»: mirar es leer una lista de nombres cada 4 segundos, y solo si hay alguna carpeta en marcha. El obrero de las fotos se abre cuando hay trabajo y se cierra al acabar.
- Se mira cada poco en vez de pedir avisos a Windows (`fs.watch`): así no se queda cogido un USB, y funciona igual en red.
- La conexión entre módulos sigue aparcada. Esto solo reutiliza las piezas de Imágenes, como ya hace Botón derecho.
- No se puede encadenar: la salida de una carpeta no puede ser la entrada de otra, para no dar vueltas sin fin.
- El sitio donde se hizo la foto se quita siempre de las copias. La fecha y la cámara se conservan en los JPG.
- El logo se copia a los datos de Folio: si se mueve el original, no pasa nada.
