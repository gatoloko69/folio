# Buscar dentro de los documentos

Escribes «fianza» y salen el Word, el PDF o el Excel donde aparece. Al abrirlo, va al sitio: la celda, la página o la palabra.

## Cómo está hecho

- `textos.mjs` saca el texto: párrafos de Word, páginas de PDF y filas de Excel. No usa ExcelJS, que gasta mucho más.
- `obrero.mjs` lee aparte, de uno en uno, lo nuevo o cambiado. Se cierra al terminar y devuelve la memoria.
- `papeles.mjs` lee después las hojas escaneadas de los PDF, de una en una: las pinta, las endereza si van de lado y se las pasa al lector de Folio (`s.leerTexto`). Guarda dónde está cada palabra, y así se señala al abrir (`sitios`).
- `indice.mjs` guarda y busca. Usa SQLite, que ya viene dentro de Electron: no hay paquetes nuevos.
- `sistema.mjs` lleva las carpetas elegidas. `buscar` devuelve cada trozo en partes, y lo encontrado va entre corchetes: `['texto', ['fianza'], 'texto']`.

- `pantalla.js` es la lista completa y las carpetas. En el buscador de Ctrl+K (`ui/extra.js`) salen los tres más recientes.

## Decisiones

- Sin tarjeta en el inicio: lo eligió el dueño.
- Si hay una acción que se llama como lo escrito, sale primero. Si solo se parece, mandan los documentos.
- No lee nada hasta que se elige una carpeta. Al quitarla, lo leído se borra también del disco.
- Los `.doc`, `.xls`, `.odt`, `.ods` y `.rtf`, los que tienen contraseña y los que están solo en la nube se encuentran por el nombre, no por dentro.
- Si una carpeta no está (un USB sin enchufar), no se olvida lo suyo.
- No hay nada en marcha de fondo: se pone al día al abrir el buscador (`alDia`), como mucho cada cinco minutos.

- Los papeles se leen con el portátil enchufado, y entre hoja y hoja se descansa lo mismo que se ha trabajado. Si nadie toca el portátil, casi sin descanso. Se puede apagar, o pedir que siga con batería. Si se cierra Folio, sigue otro día por donde iba.
- De cada PDF, como mucho 100 hojas escaneadas.

## Medido en Linux, sin repetir

1.500 documentos de Word inventados, de unas 4.800 palabras: 7 segundos en leerlos la primera vez, unos 90 MB más de memoria mientras lee, 90 MB en el disco, y de 1 a 140 milésimas en buscar.

Una hoja escaneada llena de texto: unos 2,5 segundos de lectura, más el descanso, y unos 150 MB más de memoria mientras lee. De lado o del revés tarda bastante más.

## Qué falta

- Probar las pantallas en el portátil del dueño. Leer, buscar y olvidar ya va bien en un Windows de GitHub. Con OneDrive de verdad, falta ver que no descargue lo que está solo en la nube.
- Probar los papeles en el portátil del dueño: cuánto tarda y si se nota. Leer y señalar ya va bien en un Windows de GitHub.
- Las fotos sueltas de papeles (JPG, HEIC) no se leen: solo los PDF. La letra a mano tampoco.
