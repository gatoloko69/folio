# Estado de Folio

**Versión entregada:** 2.50.0, con la base de módulos, Renacer, Imágenes, Botón derecho, Pulso, Capturas, Carpetas, Actualizar, Buscar, Mi día, Voz, Ayuda y Asistente · **Actualizado:** 31 de diciembre de 2026

## Cómo arrancarlo

```
npm install
npm start
npm test                  # todas las pruebas, unos 12 minutos
npm test excel inicio     # solo las que empiecen así; también vale el nombre de un módulo
```

Las pruebas abren el programa de verdad y pulsan sus botones. Están pensadas para Linux y necesitan `xvfb`, Python con `openpyxl` y LibreOffice: si falta algo, instálalo antes de probar. El detalle y los errores quedan en `/tmp/pruebas`.

## Cómo está organizado

Cuatro partes que hablan entre sí:

- **`main.js`**: la ventana, los permisos y todo lo que toca el disco. La interfaz le pide cosas con `call('nombre', ...)`, que están en `handlers`.
- **`src/engine.mjs`**: el motor. Trabaja aparte para que la ventana no se congele. Se le llama con `engine('nombre', {...})`, y sus funciones están en `api`.
- **`ui/`**: lo que se ve. `app.js` lleva las pestañas y une las demás piezas a través del objeto `app`.
- **`modulos/`**: cada módulo nuevo, en su carpeta. No se carga hasta que se abre.

### Módulos y sus archivos

| Módulo | Archivos propios | Prueba |
|---|---|---|
| Inicio | `ui/home.js`, `src/thumb.mjs` (miniaturas) | `inicio` |
| PDF | `ui/editor.js`, `src/convert.mjs` | `pdf-herramientas`, `pdf-imagenes` |
| Firmar con certificado | `ui/certificado.js`, `src/firma.mjs`, `src/certificados.mjs` | `firma-certificado` |
| Word | `ui/doc.html`, `ui/doc.js`, `ui/doc-pre.js`, `ui/doc.css` | `word-escribir`, `word-foco`, `word-teclas` |
| Excel | `ui/sheets.js`, `ui/barra.js` (la barra de botones), `ui/dinero.js` y `ui/dinero-cuentas.mjs` (panel de «Mi dinero»), `ui/hoja.*`, `ui/ops.mjs`, `ui/chart.js`, `ui/formulas-es.js`, `src/xlsx.mjs`, `src/conserva.mjs`, `src/vista.mjs`, `src/antiguos.mjs` y `src/ods.mjs` (los .xls y .ods), `ui/hoja-fotos.js` y `ui/sitios.mjs` (fotos y tablas dinámicas), `src/dinamicas.mjs`, `ui/dinamicas.mjs` y `ui/hoja-dinamicas.js` (calcular las tablas dinámicas), `tools/hoja/`, `assets/hojas/` | `excel-herramientas`, `excel-casos`, `excel-conserva`, `excel-fotos`, `excel-dinamicas`, `excel-dinero`, `barra-excel` |
| Plantillas de Word | `ui/templates.js`, `src/template.mjs`, `assets/plantillas/` | `plantillas-y-recetas` |
| Recetas | `ui/recipes.js` | `plantillas-y-recetas` |
| Comparar versiones | `ui/compare.js`, `src/diff.mjs` | `comparar-y-buscador` |
| Aspecto y modo noche | `ui/theme.js`, y los temas y sus colores en `ui/temas.js`, que también usa el móvil | `personalizar`, `modo-noche` |
| Icono de Folio | `tools/icono/` (dibujos a píxeles, uno por tamaño), `tools/icono.py` (los monta), `assets/folio2.ico`, `assets/icon.ico`, `assets/icon.png`, `assets/logo.png` | |
| Base de módulos | `ui/modulos.js`, `tools/nuevo-modulo.mjs` | `modulos` |
| Guardar y copias de seguridad | `src/copias.js`, `puedeReemplazar` en `ui/core.js` | `guardar` |
| Que las piezas encajen | Reparto de archivos en `openFiles` (`ui/app.js`), Guardar en `quick` | `encaje` |

La tabla es de lo que ya existía. Los módulos nuevos llevan todo dentro de `modulos/<nombre>/`, incluido su propio `ESTADO.md`.

**Compartidos** (cambios pequeños y solo para enganchar tu módulo): `main.js`, `src/engine.mjs`, `ui/app.js`, `ui/tools.js`, `ui/extra.js` (buscador Ctrl+K), `ui/cheat.js` (chuleta), `ui/core.js`, `ui/index.html`, `ui/style.css`, `ui/icons.js`, `package.json`.

### Piezas de otros

- **PDF:** MuPDF. **Word:** SuperDoc. Su motor `docx-engine` tiene licencia propia y no se puede repartir: se instala con `npm install`.
- **Excel:** Univer 1.7.0 dibuja la hoja (`ui/vendor/hoja.js`, se regenera con `tools/hoja/build.sh`). ExcelJS lee y escribe el archivo. La versión gratuita de Univer no trae abrir `.xlsx`, gráficos ni tablas dinámicas: eso está hecho aquí.
- **Icono:** se retoca un PNG de `tools/icono/` y se ejecuta `python3 tools/icono.py`. Los grandes (48 o más) llevan las tres motos. Hasta 40, y dentro de Folio, va una F a píxeles con el mismo atardecer y la misma carretera: las motos ahí no se distinguen. Windows recuerda el dibujo por el nombre del archivo, así que si cambia el icono hay que cambiar también el nombre de `folio2.ico`; al arrancar, `ponIcono` (en `main.js`) pasa al nuevo los accesos directos que ya existían. `icon.ico` es una copia para los que apuntan al nombre antiguo.
- **Reconocer texto:** Tesseract, con español e inglés dentro de `assets/tess`.

Los datos del usuario (recientes, firma, temas, plantillas y copias) se guardan fuera de esta carpeta, en la de datos del programa. Nunca van al repositorio.

## Qué funciona

- **PDF:** leer, corregir texto e imágenes, comentar, firmar, ordenar páginas, unir, dividir, comprimir, convertir, reconocer texto, censurar y poner contraseña.
- **Firmar con certificado:** en Herramientas, Seguridad, en el buscador, desde «Firmar» o pinchando en el hueco que traiga el PDF. La clave no sale de Windows: Folio le pide que firme y es Windows quien pregunta el PIN. La firma (PAdES, la de los trámites) se añade al final del archivo, así que valen también las que ya tuviera, y se comprueba antes de guardar. El firmado va siempre en un archivo aparte. `.github/workflows/probar-firma.yml` lo prueba con certificados inventados en un Windows de GitHub.
- **PDF ya firmado:** si no se ha cambiado, Guardar no lo reescribe, porque eso anularía la firma.
- **Word:** crear, abrir, editar, guardar y pasar a PDF. Plantillas con huecos.
- **Barra de Excel:** una sola fila. Lo de cada día a la vista, «Herramientas» con las de Folio y «Más» con las 55 del motor. Lo que no cabe se esconde solo, pero sigue en esos menús. Las órdenes se piden a Univer por su nombre (`tool`, en `ui/hoja.js`): si una versión nueva trae otra herramienta, `barra-excel` avisa.
- **Excel:** fórmulas en español, filtros, formatos, gráficos, resumen, limpiar, cruzar, comparar, unir, dividir, revisar, buscar objetivo, fórmulas explicadas, PDF y CSV. Tres plantillas.
- **Panel de «Mi dinero»:** solo para esa plantilla, que se reconoce por sus hojas y títulos («Este mes», «Movimientos» y «Metas»). Suma desde los movimientos, igual que las fórmulas, y solo escribe si se pulsa un botón. Reparto, colchón y recibos se guardan en las hojas «Plan» y «Recibos»; a un Excel de antes de la 2.34 se le añaden la primera vez que se usan (`asegura`), copiadas de la plantilla. Lo ahorrado se apunta en «Movimientos» con el tipo «Ahorro». Un recibo cuenta como apuntado si ese mes hay un gasto con su mismo nombre. Una plantilla recién creada empieza en «Hoja»; al abrir una guardada se recuerda la última vista. Lo que trabaja sobre celdas (herramientas, buscar) vuelve solo a la hoja (`aHoja`).
- **Excel sin pérdidas:** si el archivo trae algo que Folio no maneja (fotos, tablas dinámicas, macros, botones, segmentaciones, protección…), al abrirlo se guarda una copia en `originales`, y al guardar se escribe sobre ella: solo se cambian las celdas y lo que se haya tocado (`graft`, en `src/conserva.mjs`). Cada fila y columna lleva una marca con su sitio de origen, así fotos, gráficos y tablas se mueven con ellas. Si algo no se puede conservar, `sheetSave` no escribe y devuelve la lista, y Folio pregunta. Las macros solo caben en `.xlsm` y nunca se ejecutan.
- **Excel antiguos y hojas de LibreOffice:** `convierte()` de `src/antiguos.mjs` hace con ellos un `.xlsx` de verdad en memoria, y desde ahí todo va como con cualquier Excel (fotos, gráficos y copia en `originales` incluidos). Del `.xls`, valores y fórmulas los saca SheetJS (`src/vendor/sheetjs.cjs`: es `dist/xlsx.full.min.js` de la 0.20.3 de cdn.sheetjs.com, sin cambios); el aspecto, las fotos, los gráficos y lo demás se leen aquí, pieza a pieza. El `.ods` lo lee entero `src/ods.mjs`. SheetJS escribe mal las fórmulas que miran a otro archivo, como si fueran de este: por eso `ajeno()` las busca aparte y deja solo su resultado. La pestaña se abre sin `path` y con `origen`, para no guardar nunca encima. Comparado con LibreOffice en unos 690 archivos de muestra de Apache POI.
- **Fotos y tablas dinámicas de un Excel:** al abrir, `src/vista.mjs` apunta solo sitios y medidas (`custom.base.ver`). `ui/hoja-fotos.js` las pinta con el motor de la hoja y pide cada foto a `originales` cuando está a la vista (`sheetFoto`), reducida al tamaño con el que se ve y con un tope de unos 48 MB. Las fotos son solo de mirar: no cuentan como cambio. Las tablas dinámicas se colorean al pintar, sin tocar las celdas; los colores siguen el estilo de Excel de forma aproximada. Las filas se siguen por su marca (`ui/sitios.mjs`), igual que al guardar.
- **Calcular las tablas dinámicas:** al abrir, `src/dinamicas.mjs` lee cómo está hecha cada una y la calcula con los datos que el archivo guarda junto a ella. Solo si sale idéntica a lo que se ve, celda por celda, Folio se hace cargo (`p.def`); si no, se queda como estaba y se avisa. `ui/hoja-dinamicas.js` la rehace al cambiar sus datos, sin contar como paso de deshacer: al deshacer el dato, vuelve sola. Las filas escritas justo debajo de los datos entran (Excel solo lo hace si es una tabla con formato), salvo un total. Si al crecer pisaría algo escrito, no se mueve y avisa. Al guardar se reescriben sus filas, columnas, listas y sitio, y se quita la copia de datos que Excel guarda aparte: la vuelve a leer de la hoja al abrir. Entran varios campos en filas y columnas, filtros, subtotales, totales, porcentajes del total, orden por valor, fechas y números agrupados y campos calculados sencillos. No entran las que leen de otro archivo o de una base de datos, los filtros por valor o por texto, «diferencia de» y parecidos, subtotales a medida ni filas vacías entre grupos. Lo cuenta `calcula`, en `ui/dinamicas.mjs`, sin pantalla.
- **Fotos:** se abren en Imágenes desde el inicio, también las HEIC de iPhone, y varias van a «Muchas fotos». Las TIFF, y las herramientas de PDF como firmar o reconocer texto, las siguen pasando a PDF.
- **Inicio:** una tarjeta por cada parte (Word, Excel, PDF y los módulos), con lo principal a la vista y «Más» para desplegar el resto y las plantillas. Debajo, lo reciente y lo que más se usa. El saludo solo sale si se escribe uno en Personalizar.
- **Guardar:** en Word, Excel, PDF e Imágenes es el último botón de la derecha y el único con color. Un módulo pone ahí los suyos con `derecha: true` en `f.barra`.
- **Guardar sin perder nada:** todo lo que se escribe pasa por `escribe` o `guarda`, en `src/copias.js`: primero a un archivo aparte, y se cambia al final. Antes de guardar encima se hace copia en `copias`: quedan las 5 últimas de cada documento y la primera de cada día. Se ordenan por la fecha del nombre, porque en Windows la del archivo es la del original. Si otro programa ha cambiado el archivo mientras estaba abierto, Folio pregunta (`sella` y `puedeReemplazar`). Un PDF que se abrió con contraseña se guarda con la misma, y su copia de recuperación también la lleva.
- **Memoria:** al cerrar un Word o un Excel se devuelve lo que ocupaban (`forget` y `tidy`). Para que siga así, nada de fuera puede quedarse con la pestaña cerrada: lo vigila `encaje`.
- **General:** inicio con miniaturas, buscador Ctrl+K (si no hay nada exacto, propone lo parecido), recetas, comparador, recuperación tras un cierre brusco, temas, folio independiente del tema y modo noche con horario.

## Qué falta o falla

- De un Excel, los botones, las formas, algunos gráficos y las fotos EMF, WMF, TIFF o SVG sueltas se conservan al guardar, pero no se ven. Las fotos se ven, pero no se pueden mover, añadir ni borrar. Las tablas dinámicas se ponen al día solas, pero en Folio no se pueden crear, ni cambiarles los campos o los filtros. Las que Folio no sabe calcular se quedan como estaban hasta abrirlas en Excel, y se avisa si cambian sus datos. Un gráfico hecho sobre una tabla dinámica no se alarga cuando ella crece.
- Lo que guarda Folio se ha comprobado con el validador de Microsoft y con LibreOffice, no con un Excel de verdad.
- Firmar está probado con un certificado de la FNMT en el portátil del dueño (la firma, no la pantalla). Falta el DNI electrónico y la web de Valide. No pone sello de tiempo, y Folio no dice si la firma de otra persona es de fiar.
- Lo que se crea a partir de un PDF con contraseña (comprimir, unir) sale sin ella. Uno con dos contraseñas, la de abrir y la de permisos, se guarda solo con la de abrir y sin límites.
- Los `.xls` y `.ods` los lee Folio. Solo si uno se le resiste prueba con el Excel o el LibreOffice del ordenador, y ese camino está sin probar en Windows. No pasan, y se avisa: macros, dibujos, cuadros de texto, botones, tablas dinámicas (quedan sus datos), hojas que solo son un gráfico, la protección y las fórmulas que miran a otro archivo o usan nombres que no son una celda o un trozo (queda su resultado). Tampoco los que tienen contraseña ni los `.doc`, que siguen pidiendo Word.
- Guardar solo se hace en `.xlsx`: Folio no escribe `.xls` ni `.ods`.
- Las pruebas automáticas son de Linux. La 2.43 se repasó además en el portátil del dueño con una copia aparte: arranque, ayuda, Excel antiguos, papeles escaneados, foto a PDF y recuperar un PDF con contraseña.
- En Windows, si Folio se corta de golpe, la siguiente vez puede tardar unos 6 segundos en abrir. Se va en la primera lectura de `localStorage` (`store`, en `ui/home.js`).

## Mapa de módulos

Decidido con el dueño el 28 de diciembre de 2026. Puede cambiar.

| Orden | Módulo | Carpeta | Estado |
|---|---|---|---|
| 1 | Base | `ui/modulos.js`, `tools/nuevo-modulo.mjs` | Hecha |
| 2 | Renacer | `modulos/renacer/` | Primera versión hecha. Probada en Windows, también con un USB |
| 3 | Pulso | `modulos/pulso/` | Primera versión hecha. Datos comprobados en Windows; falta probar allí la ventana |
| 4 | Imágenes | `modulos/imagenes/` | Primera versión hecha. Probada en Windows |
| 5 | Botón derecho | `modulos/derecho/` | Primera versión hecha. Falta probarla en Windows |
| 6 | Capturas | `modulos/capturas/` | Primera versión hecha. Probada en Windows, salvo el atajo |
| 7 | Carpetas solas, dentro de Imágenes | `modulos/carpetas/` | Primera versión hecha. Probada en Windows |
| 8 | Instalar y actualizar | `modulos/actualizar/`, `tools/instalador/`, `tools/publicar.mjs` | Primera versión hecha. Probada en un Windows de GitHub |
| 9 | Buscar en mis documentos | `modulos/buscar/` | Primera versión hecha. Falta probar las pantallas en Windows |
| 10 | Foto a PDF (dentro de PDF) | `modulos/papeles/` | Primera versión hecha. Probada con un tique de verdad; falta en Windows |
| 11 | Mi día | `modulos/dia/` | Hecha, y se puede llevar al móvil. Falta probar las pantallas en Windows |
| 12 | Ayuda | `modulos/guia/`, `tools/videos/` | Primera versión hecha, con 20 vídeos. Falta probarla en Windows |
| 14 | Hablar con Folio | `modulos/voz/` | Hecha, dentro de Mi día. Sirve para cualquier pantalla. Falta probarla con la voz del usuario |
| 13 | Mi día en el móvil | `movil/` (no va en lo que se publica) | Hecho. Falta usarlo unos días en un Android de verdad |
| 15 | Asistente | `modulos/asistente/` | Primera versión hecha. Falta probarla con una IA de verdad y en Windows |
| – | Documentos | Word, Excel y PDF, en la tabla de arriba | En marcha: arreglos y mejoras |

**Aparcados por decisión del dueño:** música, y la conexión entre módulos. No se empiezan sin que él lo pida.

### Renacer

Ayuda a formatear el portátil sin perder nada. El dueño suele hacerlo una vez al año.

- **Pedido por el dueño:** copia en un USB, solo de algunas carpetas, y que le recuerde cosas. Tiene que estar antes del próximo formateo, que aún no tiene fecha.
- **Hecho y pendiente:** en `modulos/renacer/ESTADO.md`.
- **Cuidado con:** no guarda contraseñas ni certificados, solo recuerda que hay que exportarlos. No formatea ni borra nada.

### Pulso

El estado del portátil: temperatura, memoria, disco, procesos y drivers.

- **Pedido por el dueño:** control de los componentes y de los drivers.
- **Hecho y pendiente:** en `modulos/pulso/ESTADO.md`.
- **Cuidado con:** no instala drivers por su cuenta. Leer la temperatura puede pedir permisos de administrador. No puede gastar memoria de fondo: el equipo tiene 8 GB.

### Imágenes

- **Pedido por el dueño:** un editor al estilo de Photoshop, más limpio y claro, y ediciones rápidas a muchas fotos a la vez. Lo adelantó a Pulso.
- **Hecho y pendiente:** en `modulos/imagenes/ESTADO.md`.
- **Cuidado con:** quitar el fondo de cualquier foto sigue sin hacerse. Sin internet irá lento en su equipo: hay que medirlo antes de prometerlo.

### Botón derecho

- **Pedido por el dueño:** unir, reducir o quitar el fondo desde la carpeta, sin abrir Folio antes.
- **Hecho y pendiente:** en `modulos/derecho/ESTADO.md`.

### Capturas

- **Pedido por el dueño:** recortar la pantalla con un atajo, poner flechas o tapar datos, y copiar o guardar.
- **Hecho y pendiente:** en `modulos/capturas/ESTADO.md`.

### Carpetas

- **Pedido por el dueño:** meter fotos en una carpeta y que salgan reducidas, con nombre y con su marca, siempre sobre copias.
- **Hecho y pendiente:** en `modulos/carpetas/ESTADO.md`.

### Buscar en mis documentos

- **Pedido por el dueño:** escribir una palabra y que salgan los Word, Excel y PDF donde aparece. Sin tarjeta en el inicio: va en el buscador de siempre.
- **Hecho y pendiente:** en `modulos/buscar/ESTADO.md`.
- **Cuidado con:** no lee ninguna carpeta que él no haya elegido, y al quitarla se borra lo leído. Para abrir un documento por un sitio concreto, `openAt` en `ui/app.js` (`f.abrirEn` desde un módulo).

### Papeles

- **Pedido por el dueño:** que la foto de un papel acabe en un PDF limpio, y copiar el texto de una captura (eso está en Capturas).
- **Dónde está:** dentro de PDF, no en una tarjeta propia. Lo pidió el dueño.
- **Hecho y pendiente:** en `modulos/papeles/ESTADO.md`.

### Mi día

- **Pedido por el dueño:** un calendario, y más: citas, tareas, hábitos, listas, cuenta atrás y un tema azul, con ideas de dos vídeos que mandó.
- **Hecho y pendiente:** en `modulos/dia/ESTADO.md`.
- **Cuidado con:** los avisos con Folio cerrado crean una tarea en Windows. Solo si él la activa.

## Cómo añadir un módulo

```
node tools/nuevo-modulo.mjs pulso "Pulso" "Qué hace, en una frase"
```

Crea `modulos/pulso/` con un ejemplo que ya funciona. En `modulo.json`, `color` pinta su tarjeta del inicio, y `corto` en una acción la enseña ahí (dos como mucho). Con `"mini": true` y un `mini.js`, puede tener una ventana pequeña propia (mira Botón derecho). Con `"mini": "sistema"` decide él qué ventanas abre (mira Capturas). Con `"panel": true` tiene botón arriba y se abre a la derecha, encima de lo que haya (mira Asistente). Con `"arranca": true`, Folio llama a `arrancar()` de su `sistema.mjs` al abrirse (mira Carpetas). Con `"cartel": true`, puede poner una tira arriba del inicio (mira Actualizar). Con `"oculto": true`, no tiene tarjeta: se llega por el buscador y por Personalizar (mira Botón derecho). Con `"dentro": "otro"`, no tiene tarjeta y se abre dentro de ese otro, que lo enseña con `f.parte` y `f.verParte` (mira Imágenes y Carpetas). Folio encuentra la carpeta solo: aparece en el inicio y en el buscador sin tocar ningún archivo compartido, y su prueba entra en `npm test`. Los pasos completos están en la skill `modulo-folio`, en `.claude/skills/`. Con `"ventana": 1040` se abre en una ventana de ese ancho encima de lo que haya, sin pestaña (mira Ayuda).

**Si es una herramienta de Word, Excel o PDF**, no un módulo:

1. Añádela a `TOOLS` en `ui/tools.js`, con su grupo `g`, clave, icono, título y descripción.
2. Si trabaja con archivos, pon la función en `api`, dentro de `src/engine.mjs`. Si es larga, en un archivo nuevo de `src/`.
3. Añade sinónimos en `WORDS`, en `ui/extra.js`.
