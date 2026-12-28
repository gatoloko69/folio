---
name: modulo-folio
description: Pasos para crear o ampliar un módulo de Folio (Renacer, Pulso, Imágenes u otro nuevo), desde la idea hasta juntarlo en main. Usar al empezar un módulo o al añadirle una función. No usar para arreglar un fallo suelto.
---

# Crear o ampliar un módulo de Folio

Lee antes `CLAUDE.md` y `ESTADO.md`. El usuario no programa: háblale con palabras sencillas y enséñale resultados, no código.

## 1. Cerrar la idea

- Lee la ficha del módulo en `ESTADO.md` y, si ya existe, su `modulos/<id>/ESTADO.md`.
- Resume en tres líneas qué hará la primera versión y qué queda fuera. La primera versión tiene que servir por sí sola.
- Pregunta solo lo que cambie el resultado, y todo junto. Para la idea sirve la skill `creative-ideation`; para el diseño, `impeccable-guias`.
- Si toca archivos del usuario, Windows o drivers, explica antes qué puede salir mal y cómo se deshace.

## 2. Coger el módulo

```
git checkout main && git pull && git branch -r --no-merged origin/main
git checkout -b modulo/<id> && git commit --allow-empty -m "Empiezo <id>" && git push -u origin modulo/<id>
node tools/nuevo-modulo.mjs <id> "Nombre" "Qué hace, en una frase"
```

Si sale una rama de ese módulo en la lista, está ocupado: para y avisa.

## 3. Construir

Todo va dentro de `modulos/<id>/`:

| Archivo | Para qué |
|---|---|
| `modulo.json` | Nombre, icono, orden, acciones y palabras del buscador |
| `pantalla.js` | Lo que se ve. `abrir(f)` recibe lo que puede usar: `kit()`, en `ui/modulos.js` |
| `sistema.mjs` | Archivos, programas y Windows. Recibe `s`: `modTools()`, en `main.js` |
| `estilo.css` | Siempre bajo `.mod-<id>` |
| `iconos.json` | `node tools/icons.mjs --modulo <id> nombre-de-lucide` |
| `prueba.mjs` | Su prueba. `npm test` la encuentra sola |
| `ESTADO.md` | Qué funciona, qué falta y qué se ha decidido |

- El portátil tiene 8 GB de RAM: nada en marcha con el módulo cerrado, y lo pesado se carga al usarlo.
- Lo que tarde, con progreso y botón para parar. `s.avisar('evento', datos)` llega a `f.al('evento', fn)`.
- Colores del tema (`--ink`, `--soft`, `--act`, `--glass2`), nunca fijos.
- No añadas paquetes de npm sin necesidad. Si hace falta uno, mira su licencia y su tamaño, y díselo al usuario.
- Si necesitas cambiar algo fuera de tu carpeta, que sea pequeño y sirva a cualquier módulo. Anótalo en el commit.

## 4. Seguridad

- Nada se borra, se instala ni se cambia en Windows sin que el usuario lo vea antes y lo confirme.
- Al copiar o mover, comprueba el resultado antes de darlo por hecho. Nunca sobrescribas sin copia.
- No guardes claves, contraseñas ni certificados. Si hay que recordarlos, recuérdale al usuario que lo haga él.
- Los programas se lanzan con `execFile` y argumentos en lista. Nunca juntes texto del usuario en una orden.

## 5. Probar y juntar

- Prueba el camino normal, sin permisos, sin espacio, cancelando a medias, con tildes y con carpetas vacías.
- Lo que solo existe en Windows se separa en una función pequeña y se prueba con datos de ejemplo. Dile al usuario qué tiene que comprobar él en su portátil.
- Mira capturas en claro, en oscuro y con la ventana pequeña.
- Sigue «Al acabar» de `CLAUDE.md`. Antes de decir que está hecho, usa la skill `comprobar-antes`.
