# Papeles

De la foto de un papel, hecha con el móvil, a un PDF limpio en el que se puede buscar. Todo se hace en el ordenador.

## Qué funciona

- **Encontrar el papel:** busca los cuatro bordes, también con la foto hecha de lado, en mesas claras u oscuras. Si no lo ve claro, avisa y se ponen a mano, con lupa o con las flechas.
- **Ponerlo recto:** si se parece a un A4, sale en A4 exacto. Los tiques y otros tamaños conservan su forma. Las hojas tumbadas o del revés se giran solas, leyendo el texto.
- **Limpiarlo:** quita sombras y deja el papel blanco sin apagar la firma ni los sellos. Tres aspectos: limpio, blanco y negro, y como la foto.
- **Varias hojas:** ordenar, girar, quitar, y el mismo aspecto en todas. Todas van a un solo PDF.
- **Buscar y copiar:** el texto va dentro del PDF, invisible. Se puede apagar. «Copiar el texto» saca lo que pone en una hoja.
- **Guardar:** pregunta dónde. Si ya había un PDF con ese nombre, queda copia. Si se para a medias, no se guarda nada.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `papel.js` | Las cuentas: bordes, enderezar y limpiar. Sin pantalla: se prueban solas |
| `obrero.js` | Las hace aparte, para no congelar la ventana. Una foto grande cada vez |
| `esquinas.js` | Mover las esquinas a mano, con la lupa |
| `pantalla.js`, `sistema.mjs` | Lo que se ve, y los archivos y el PDF |
| `prueba-fotos.py` | Crea las fotos inventadas de la prueba |

Fuera de la carpeta: en `main.js`, `s.leerTexto(imagen)` y `s.reconocer(...)` leen texto desde cualquier módulo. El lector se cierra tras un minuto sin usarse. Las fotos de iPhone usan `modulos/imagenes/heic.mjs`.

## Qué falta

- **Probarlo con fotos de verdad y en Windows.** De verdad, solo un tique del dueño, con luz de color, manchas y curvado: salió bien, con algún fallo en la letra más floja.
- Papeles arrugados o libros abiertos: se ponen rectos los bordes, no las curvas. La mesa que asoma por los lados sí se borra.
- La letra a mano no se lee. Se ve en el PDF, pero no se puede buscar.
- Dos papeles en la misma foto: solo coge uno.

## Decisiones

- Tiene tarjeta propia en el inicio y no va dentro de Imágenes: el resultado es un documento, no una foto. El dueño lo vio en las capturas y dio el sí.
- No se ha añadido ningún programa de otros: los bordes se buscan con cuentas propias, y el texto con el lector que ya llevaba Folio.
