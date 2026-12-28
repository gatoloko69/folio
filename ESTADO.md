# Estado de Folio

**Versión entregada:** 2.6.0. La base de módulos ya está en `main` y saldrá en la siguiente · **Actualizado:** 28 de diciembre de 2026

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
| Word | `ui/doc.html`, `ui/doc.js`, `ui/doc-pre.js`, `ui/doc.css` | `word-escribir`, `word-foco`, `word-teclas` |
| Excel | `ui/sheets.js`, `ui/hoja.*`, `ui/ops.mjs`, `ui/chart.js`, `ui/formulas-es.js`, `src/xlsx.mjs`, `tools/hoja/`, `assets/hojas/` | `excel-herramientas`, `excel-casos` |
| Plantillas de Word | `ui/templates.js`, `src/template.mjs`, `assets/plantillas/` | `plantillas-y-recetas` |
| Recetas | `ui/recipes.js` | `plantillas-y-recetas` |
| Comparar versiones | `ui/compare.js`, `src/diff.mjs` | `comparar-y-buscador` |
| Aspecto y modo noche | `ui/theme.js` | `personalizar`, `modo-noche` |
| Base de módulos | `ui/modulos.js`, `tools/nuevo-modulo.mjs` | `modulos` |

La tabla es de lo que ya existía. Los módulos nuevos llevan todo dentro de `modulos/<nombre>/`, incluido su propio `ESTADO.md`.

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

## Mapa de módulos

Decidido con el dueño el 28 de diciembre de 2026. Puede cambiar.

| Orden | Módulo | Carpeta | Estado |
|---|---|---|---|
| 1 | Base | `ui/modulos.js`, `tools/nuevo-modulo.mjs` | Hecha |
| 2 | Renacer | `modulos/renacer/` | Sin empezar. Es el siguiente |
| 3 | Pulso | `modulos/pulso/` | Sin empezar |
| 4 | Imágenes | `modulos/imagenes/` | Sin empezar |
| – | Documentos | Word, Excel y PDF, en la tabla de arriba | En marcha: arreglos y mejoras |

**Aparcados por decisión del dueño:** música, y la conexión entre módulos. No se empiezan sin que él lo pida.

### Renacer

Ayuda a formatear el portátil sin perder nada. El dueño suele hacerlo una vez al año.

- **Pedido por el dueño:** copia en un USB, solo de algunas carpetas, y que le recuerde cosas. Tiene que estar antes del próximo formateo, que aún no tiene fecha.
- **Propuesto:** lista de programas instalados para volver a ponerlos, los ajustes de Folio (temas, firma, plantillas y recetas), comprobar que la copia se puede leer, y una lista que se va tachando después de formatear.
- **Cuidado con:** no guarda contraseñas ni certificados, solo recuerda que hay que exportarlos. No formatea ni borra nada.

### Pulso

El estado del portátil: temperatura, memoria, disco, procesos y drivers.

- **Pedido por el dueño:** control de los componentes y de los drivers.
- **Propuesto:** salud con historial para comparar, «¿por qué va mal ahora?» y un diario de qué driver cambió y cuándo.
- **Cuidado con:** no instala drivers por su cuenta. Leer la temperatura puede pedir permisos de administrador. No puede gastar memoria de fondo: el equipo tiene 8 GB.

### Imágenes

- **Pedido por el dueño:** una herramienta para imágenes.
- **Propuesto:** quitar el fondo, recortar, comprimir, borrar la ubicación y aplicar lo mismo a muchas fotos.
- **Cuidado con:** sin conexión a internet, quitar fondos irá lento en su equipo. Hay que medirlo antes de prometerlo.

## Cómo añadir un módulo

```
node tools/nuevo-modulo.mjs pulso "Pulso" "Qué hace, en una frase"
```

Crea `modulos/pulso/` con un ejemplo que ya funciona. Folio encuentra la carpeta solo: aparece en el inicio y en el buscador sin tocar ningún archivo compartido, y su prueba entra en `npm test`. Los pasos completos están en la skill `modulo-folio`, en `.claude/skills/`.

**Si es una herramienta de Word, Excel o PDF**, no un módulo:

1. Añádela a `TOOLS` en `ui/tools.js`, con su grupo `g`, clave, icono, título y descripción.
2. Si trabaja con archivos, pon la función en `api`, dentro de `src/engine.mjs`. Si es larga, en un archivo nuevo de `src/`.
3. Añade sinónimos en `WORDS`, en `ui/extra.js`.
