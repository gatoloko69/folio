# Botón derecho

Cuatro órdenes de Folio en el menú «Enviar a» de Windows: unir en un PDF, pasar a PDF, reducir tamaño y quitar fondo. Se abren en una ventana pequeña, sin arrancar Folio entero.

## Qué funciona

- **Ponerlo y quitarlo:** en el módulo, con un interruptor por orden. Son cuatro accesos directos en la carpeta «Enviar a» del usuario. Si se mueve la carpeta de Folio, se arreglan solos al abrir Folio. El icono nuevo se pone solo al arrancar (`ponIcono`, en `main.js`).
- **Unir:** PDF, fotos, Word, Excel y PowerPoint. Se cambia el orden arrastrando o con las flechas. Los PDF con contraseña la piden en su fila.
- **Pasar a PDF:** uno por archivo.
- **Reducir:** fotos y PDF, con tres niveles. Lo que no ahorra un 3 % no se copia.
- **Quitar fondo:** solo lisos. Se ve antes, con un mando de fuerza.
- **Fotos de iPhone (HEIC):** en las cuatro órdenes, aunque se llamen `.jpg`. Las lee el módulo Imágenes. Salen en JPG o PDF, o en PNG al quitar el fondo.
- **«Usar ahora»** hace lo mismo eligiendo los archivos desde Folio.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `ordenes.js` | Las órdenes, qué acepta cada una y los niveles |
| `mini.js` | La ventana pequeña |
| `pantalla.js` | Poner y quitar, y las instrucciones |
| `sistema.mjs` | «Enviar a» y los archivos |

Fuera de la carpeta: `ui/mini.html` y `ui/mini.js` (sirven a cualquier módulo con `"mini": true` y un `mini.js`), y en `main.js` `abreMini`, `argvOrden` y `abreFolio`. Las fotos usan `obra.js`, `heic.mjs`, `leer` y `escribirFoto` de Imágenes: si cambian, pasa también esta prueba.

## Qué falta

- **En Windows** se ha visto que los cuatro accesos se crean bien (29 de diciembre de 2026). Falta probar que lleguen los archivos elegidos, y convertir con Word o Excel desde la ventana pequeña.
- Cientos de archivos sueltos pueden pasar del límite de Windows para una orden. Enviando la carpeta entera no ocurre.
- Fondos que no sean lisos.

## Decisiones

- No tiene tarjeta en el inicio (`"oculto": true`): el dueño dijo que ahí no servía para nada. Se pone y se quita en Personalizar, o buscando «botón derecho».
- «Enviar a» y no el registro de Windows. El menú nuevo de Windows 11 deja sacar «Enviar a» a primera vista (Personalizar menú), y esconde lo que se añade por el registro. Además entrega todos los archivos de una vez; por el registro se abriría un programa por archivo.
- Salir en el primer nivel del menú pide un programa instalado y firmado. Folio no lo es.
- Un archivo se guarda al lado del original. Varios, en una carpeta nueva. Nunca se escribe sobre un original.
- De las fotos reducidas se quita la ubicación.
