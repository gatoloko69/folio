# Renacer

Guarda lo tuyo en un USB antes de formatear.

## Qué funciona

- **Copia:** se elige dentro de Folio, por carpetas enteras, partes o archivos sueltos. Mira antes si cabe. Cada archivo se vuelve a leer después de escribirlo. Se puede parar y seguir.
- **Dos formas:** copia nueva con su fecha, o actualizar la última. Al actualizar, la versión anterior de lo cambiado pasa a `Cambiados/`, y lo borrado del portátil sigue en la copia.
- **Comprobar:** lee la copia entera y dice qué está dañado o falta. Al actualizarla, eso se vuelve a copiar.
- **Lista:** 24 recordatorios de antes y después, más los del dueño. Algunos solo salen si se ve el programa en el portátil. Se guarda también en el USB, en `lista.json` y en `LÉEME.html`, que se abre sin Folio.
- **Recuperar:** los ajustes de Folio, con copia de los que hubiera. Se ponen al cerrar Folio, porque si no el programa los pisaría.

## Qué hay en el USB

`Renacer/<fecha>/` con `Archivos/`, `Folio/`, `Cambiados/`, `renacer.json` (tamaño, fecha y huella de cada archivo), `lista.json` y `LÉEME.html`.

## Qué falta

- **Probado en el Windows del dueño** el 30 de diciembre de 2026, con archivos inventados y un USB FAT32 de verdad: certificados, redes wifi, OneDrive, copiar (207 archivos en 18 segundos), detectar un archivo dañado, actualizar, recuperar los ajustes, y comprobar la copia tras desenchufar y volver a enchufar (21 MB por segundo). **Falta** un archivo de más de 4 GB en un USB exFAT o NTFS.
- Lista de programas instalados y devolver las carpetas a su sitio con un botón.
- Las carpetas vacías y los accesos directos internos de Windows no se copian.
- La primera comprobación puede leer de la memoria del portátil y no del USB. Por eso la lista pide desenchufarlo y comprobar otra vez.

## Decisiones

- Del dueño, 28 de diciembre de 2026: elegir lo que se conserva dentro del programa y ofrecer las dos formas de copia.
- Al principio no hay ninguna carpeta marcada, solo los ajustes de Folio.
- No guarda contraseñas ni certificados. Los nombres de certificados y redes se enseñan en pantalla y no se escriben en ningún sitio.
- La copia no va cifrada. Se avisa en la pantalla.
