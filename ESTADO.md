# Estado de Folio

**Versión:** 2.6.0 · **Actualizado:** 28 de diciembre de 2026

## Cómo arrancarlo

```
npm install
npm start
npm test                  # todas las pruebas, unos 12 minutos
npm test excel inicio     # solo las que empiecen así
```

Las pruebas abren el programa de verdad y pulsan sus botones. Están pensadas para Linux y necesitan `xvfb`, Python con `openpyxl` y LibreOffice. El detalle y los errores quedan en `/tmp/pruebas`.

## Cómo está organizado

Tres partes que hablan entre sí:

- **`main.js`**: la ventana, los permisos y todo lo que toca el disco. La interfaz le pide cosas con `call('nombre', ...)`, que están en `handlers`.
- **`src/engine.mjs`**: el motor. Trabaja aparte para que la ventana no se congele. Se le llama con `engine('nombre', {...})`, y sus funciones están en `api`.
- **`ui/`**: lo que se ve. `app.js` lleva las pestañas y une las demás piezas a través del objeto `app`.

### Módulos y sus archivos

| Módulo | Archivos propios | Prueba |
|---|---|---|
| Inicio | `ui/home.js`, `src/thumb.mjs` (miniaturas) | `inicio` |
| PDF | `ui/editor.js`, `src/convert.mjs` | `pdf-herramientas`, `pdf-imagenes` |
| Word | `ui/doc.html`, `ui/doc.js`, `ui/doc-pre.js`, `ui/doc.css` | `word-escribir`, `word-foco`, `word-teclas` |
| Excel | `ui/sheets.js`, `ui/hoja.*`, `ui/ops.mjs`, `ui/chart.js`, `ui/formulas-es.js`, `src/xlsx.mjs`, `tools/hoja/`, `assets/hojas/` | `excel-herramientas`, `excel-casos` |
| Plantillas de Word | `ui/templates.js`, `src/template.mjs`, `assets/plantillas/` | `plantillas-y-recetas` |
| Recetas | `ui/recipes.js` | `plantillas-y-recetas` |
| Comparar versiones | `ui/compare.js`, `src/diff.mjs` | `comparar-y-buscador` |
| Aspecto y modo noche | `ui/theme.js` | `personalizar`, `modo-noche` |

**Compartidos** (cambios pequeños y solo para enganchar tu módulo): `main.js`, `src/engine.mjs`, `ui/app.js`, `ui/tools.js`, `ui/extra.js` (buscador Ctrl+K), `ui/cheat.js` (chuleta), `ui/core.js`, `ui/index.html`, `ui/style.css`, `ui/icons.js`, `package.json`.

### Piezas de otros

- **PDF:** MuPDF. **Word:** SuperDoc. Su motor `docx-engine` tiene licencia propia y no se puede repartir: se instala con `npm install`.
- **Excel:** Univer 1.7.0 dibuja la hoja (`ui/vendor/hoja.js`, se regenera con `tools/hoja/build.sh`). ExcelJS lee y escribe el archivo. La versión gratuita de Univer no trae abrir `.xlsx`, gráficos ni tablas dinámicas: eso está hecho aquí.
- **Reconocer texto:** Tesseract, con español e inglés dentro de `assets/tess`.

Los datos del usuario (recientes, firma, temas, plantillas y copias) se guardan fuera de esta carpeta, en la de datos del programa. Nunca van al repositorio.

## Qué funciona

- **PDF:** leer, corregir texto e imágenes, comentar, firmar, ordenar páginas, unir, dividir, comprimir, convertir, reconocer texto, censurar y poner contraseña.
- **Word:** crear, abrir, editar, guardar y pasar a PDF. Plantillas con huecos.
- **Excel:** fórmulas en español, filtros, formatos, gráficos, resumen, limpiar, cruzar, comparar, unir, dividir, revisar, buscar objetivo, fórmulas explicadas, PDF y CSV. Tres plantillas.
- **General:** inicio con miniaturas, buscador Ctrl+K, recetas, comparador, recuperación tras un cierre brusco, temas, folio independiente del tema y modo noche con horario.

## Qué falta o falla

- Un Excel con imágenes, tablas dinámicas o macros las pierde al guardarlo. Folio avisa y propone una copia.
- La conversión de `.xls` y `.ods` necesita Excel o LibreOffice instalado y no está probada.
- Las pruebas se han hecho en Linux. En Windows, solo con el uso del dueño.
- Si cambias el color del tema con un Excel abierto, la barra de esa hoja conserva el color anterior hasta reabrirla.
- No hay copia de seguridad de los ajustes de Folio (temas, firma, plantillas y recetas). Haría falta antes de formatear el portátil.

## Ideas apuntadas, sin empezar

- Módulo de música con archivos propios.
- Herramienta de imágenes.
- Control de componentes y drivers del ordenador.
- Conexión entre módulos: aparcada por decisión del dueño.

## Cómo añadir un módulo

**Si es una herramienta** (abre algo, hace una cosa y termina):

1. Añádela a `TOOLS` en `ui/tools.js`, con su grupo `g`, clave, icono, título y descripción. Con eso ya sale en el inicio y en el buscador.
2. Si trabaja con archivos, pon la función en `api`, dentro de `src/engine.mjs`. Si es larga, en un archivo nuevo de `src/`.
3. Añade sinónimos en `WORDS`, en `ui/extra.js`, para que se encuentre escribiendo de varias formas.

**Si tiene pantalla propia** (como Excel, que sirve de ejemplo):

1. Crea `ui/tumodulo.js` con `export const bind = a => { app = a }` y añádelo a la lista de `bind` del final de `ui/app.js`.
2. Dale un tipo propio a su pestaña (`kind: 'tumodulo'`). Busca `kind === 'sheet'` en `ui/app.js`: cada sitio donde aparece es uno que tu módulo tiene que contestar (mostrar, guardar, cerrar, deshacer, imprimir y recuperar).
3. Si necesita leer o guardar en el disco, añade un `handler` en `main.js`. La interfaz no toca archivos directamente.
4. Para que tenga su pestaña de herramientas en el inicio, añádelo a `TABS` y a `isIn`, en `ui/home.js`.
5. Usa los colores del tema (`--ink`, `--act`, `--glass2`...), nunca colores fijos, para que siga los temas y el modo noche.
6. Los iconos salen de Lucide: `node tools/icons.mjs nombre-del-icono`.

**Siempre:** crea su prueba en `test/`, apúntala en la lista de `test/todo.mjs` y añade el módulo a la tabla de este archivo.
