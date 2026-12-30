# Imágenes

Retoca una foto o edita muchas a la vez. Todo se hace en el ordenador, sin internet. Para las fotos de iPhone lleva dentro el lector libheif (`heif/`), así que no hay que instalar nada.

## Qué funciona

- **Una foto:** capas (opacidad, mezcla, orden, fijar), mover, girar y cambiar de tamaño con tiradores, recortar con proporciones y enderezar, selección (rectángulo, óvalo, a mano, varita), pincel, borrador, rellenar, texto, formas, y retoque (manchas, clonar, pixelar, desenfocar, aclarar, oscurecer). Ajustes de luz, color y detalle con curva e histograma, «Mejorar» y 12 filtros. Comparar con el original, lista de pasos, copiar y pegar.
- **Guardar:** JPG, PNG, WebP con el peso a la vista, o proyecto `.foliofoto` con sus capas. Al guardar encima deja copia (las 20 últimas, en `modulos/imagenes/copias` de los datos del programa). Cada minuto aparta una copia por si se apaga el ordenador.
- **Muchas fotos:** tamaño, recorte o borde, mejora, filtro y ajustes, marca de agua de texto o imagen, marco, formato, calidad, peso máximo, nombre y datos escondidos. Prueba real con la foto elegida, recetas propias, y parar a medias.
- **Fotos de iPhone (HEIC):** se abren en las dos partes, de pie, con sus colores, fecha y cámara, aunque tengan el nombre cambiado a `.jpg`. Se guardan como JPG, PNG o WebP: la HEIC original no se toca nunca.
- **Carpetas solas:** una tercera parte, al lado de «Una foto» y «Muchas fotos». Está en `modulos/carpetas/`.
- **Desde fuera:** abrir una foto en Folio la trae aquí, y varias van a «Muchas fotos». Si quedó una a medias, pregunta antes. Lo abierto y lo guardado sale en «Sigue por donde ibas». El buscador de Folio lleva directo a quitar el fondo liso, recortar, girar, cambiar el tamaño y quitar manchas.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `pantalla.js` | Portada, paso de una parte a otra, soltar archivos |
| `editor.js` | Herramientas, paneles y guardar de una foto |
| `documento.js` | Capas, historial, dibujo y proyecto |
| `lote.js` | Muchas fotos |
| `obrero.js`, `obra.js` | Trabajo aparte, para no congelar la ventana |
| `heic.mjs`, `heif/` | Leer las fotos de iPhone. `heif/` es de otros y no se edita: ver `ORIGEN.txt` |
| `pixeles.js`, `exif.js`, `nombres.js` | Cuentas sin pantalla: se prueban solas |

## Qué falta

- **Probado en el Windows del dueño** el 30 de diciembre de 2026: abrir y guardar, copiar y pegar dentro de Folio, y 30 fotos de 12 megapíxeles en 27 segundos (hasta 1.148 MB de memoria). Falta pegar en otros programas, una HEIC de un iPhone de verdad y las letras del sistema.
- Quitar el fondo de cualquier foto. Los fondos lisos sí se borran. Hay que medir antes cuánto tarda en su equipo.
- Abrir TIFF y RAW. Folio lo dice al intentarlo.
- Guardar en HEIC. El brillo extra (HDR) y el vídeo de las Live Photos no se conservan.
- Solo se abre una foto a la vez en el editor. Las de más de 64 megapíxeles se abren reducidas, y avisa.

## Decisiones

- Copiar y pegar usa el portapapeles nuevo de Electron 45 y, si no está, el de antes. Las fotos se convierten a archivo en el obrero (`aArchivo`): hacerlo en la ventana podía tardar 5 segundos.
- Las HEIC se leen en la parte de sistema, en un ayudante aparte, porque la ventana tiene bloqueado lo que necesita el lector (y ese bloqueo no se abre). Llegan a la pantalla como PNG sin comprimir, que lleva dentro el perfil de color y los datos. Van de una en una para no llenar la memoria.
- El dueño pidió un estilo Photoshop, más limpio y claro, y un «imgbump» para muchas fotos. Se ha entendido como BIMP, el complemento de GIMP.
- En grupo nunca se escribe sobre un original ni sobre otro archivo: van a «Editadas» o a la carpeta elegida, y si el nombre existe se añade (2).
- La ubicación se quita siempre al guardar una sola foto. En grupo se quita salvo que se pida conservarla.
- La foto original empieza fija, y el pincel pinta en una capa aparte: así no se estropea sin querer.
- Los ajustes no cambian la capa: se calculan primero en pequeño y, al parar, a tamaño real.
