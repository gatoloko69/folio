# Imágenes

Retoca una foto o edita muchas a la vez. Todo se hace en el ordenador, sin internet y sin paquetes nuevos.

## Qué funciona

- **Una foto:** capas (opacidad, mezcla, orden, fijar), mover, girar y cambiar de tamaño con tiradores, recortar con proporciones y enderezar, selección (rectángulo, óvalo, a mano, varita), pincel, borrador, rellenar, texto, formas, y retoque (manchas, clonar, pixelar, desenfocar, aclarar, oscurecer). Ajustes de luz, color y detalle con curva e histograma, «Mejorar» y 12 filtros. Comparar con el original, lista de pasos, copiar y pegar.
- **Guardar:** JPG, PNG, WebP con el peso a la vista, o proyecto `.foliofoto` con sus capas. Al guardar encima deja copia (las 20 últimas, en `modulos/imagenes/copias` de los datos del programa). Cada minuto aparta una copia por si se apaga el ordenador.
- **Muchas fotos:** tamaño, recorte o borde, mejora, filtro y ajustes, marca de agua de texto o imagen, marco, formato, calidad, peso máximo, nombre y datos escondidos. Prueba real con la foto elegida, recetas propias, y parar a medias.
- **Desde fuera:** abrir una foto en Folio la trae aquí, y varias van a «Muchas fotos». Si quedó una a medias, pregunta antes. Lo abierto y lo guardado sale en «Sigue por donde ibas». El buscador de Folio lleva directo a quitar el fondo liso, recortar, girar, cambiar el tamaño y quitar manchas.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `pantalla.js` | Portada, paso de una parte a otra, soltar archivos |
| `editor.js` | Herramientas, paneles y guardar de una foto |
| `documento.js` | Capas, historial, dibujo y proyecto |
| `lote.js` | Muchas fotos |
| `obrero.js`, `obra.js` | Trabajo aparte, para no congelar la ventana |
| `pixeles.js`, `exif.js`, `nombres.js` | Cuentas sin pantalla: se prueban solas |

## Qué falta

- Probarlo en Windows: rendimiento en un equipo de 8 GB, letras del sistema, copiar y pegar con otros programas.
- Quitar el fondo de cualquier foto. Los fondos lisos sí se borran. Hay que medir antes cuánto tarda en su equipo.
- Abrir HEIC (iPhone), TIFF y RAW. Folio lo dice al intentarlo.
- Solo se abre una foto a la vez en el editor. Las de más de 64 megapíxeles se abren reducidas, y avisa.

## Decisiones

- El dueño pidió un estilo Photoshop, más limpio y claro, y un «imgbump» para muchas fotos. Se ha entendido como BIMP, el complemento de GIMP.
- En grupo nunca se escribe sobre un original ni sobre otro archivo: van a «Editadas» o a la carpeta elegida, y si el nombre existe se añade (2).
- La ubicación se quita siempre al guardar una sola foto. En grupo se quita salvo que se pida conservarla.
- La foto original empieza fija, y el pincel pinta en una capa aparte: así no se estropea sin querer.
- Los ajustes no cambian la capa: se calculan primero en pequeño y, al parar, a tamaño real.
