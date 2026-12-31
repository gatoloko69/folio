# Mi día

Citas, tareas, hábitos, notas y cuentas atrás. Todo se queda en el ordenador, salvo que el usuario conecte su móvil: entonces viaja cerrado con llave por su propio buzón.

## Qué funciona

- **Apuntar escribiendo:** «dentista el martes a las 10», «gimnasio los lunes y miércoles a las 19:30», «playa del 3 al 9 de agosto». Antes de apuntar enseña lo que ha entendido.
- **Hablarle o preguntarle:** el micrófono (de `modulos/voz/`) y la caja de escribir contestan con `charla.js`, igual que el móvil. Lo dicho se hace en el momento, con Deshacer.
- **Hoy:** lo del día por mañana, tarde y noche, lo que se quedó sin hacer, el mes en pequeño, la cuenta atrás, los hábitos y una nota: la primera fijada o, si no hay, la compra.
- **Mes y Semana:** se arrastra para mover. Doble clic en un día del mes, o un clic en un hueco de la semana, abre la ficha. Festivos de toda España.
- **Lo que se repite:** cada día, semana, mes o año. Mover afecta solo a ese día. Al borrar pregunta si solo ese o también los siguientes.
- **Notas:** texto, títulos y casillas en la misma hoja, con color, fijar, buscar y recordatorio. Sustituyen a las listas. El calendario de cada casilla la pasa a un día.
- **Hábitos y cuenta atrás:** de los hábitos se ven las últimas 12 semanas.
- **Hábitos con cantidad:** vasos, páginas, pasos. `pide` es cuánto al día, de qué y lo que suma cada toque; `cant`, lo que se lleva cada día. `dias` sigue siendo los días cumplidos.
- **Lo que llevas del día:** el círculo y la tira de la semana (`avance`). Cuentan las cosas del día y los hábitos que aún hacían falta esa semana.
- **Lo importante:** la estrella guarda en `im` el día, tres como mucho.
- **Mi año:** un cuadro por día (`anio`), con las cosas hechas y los hábitos.
- **Avisos:** una ventana abajo a la derecha, con Hecho, En 10 minutos y En 1 hora. Con Folio cerrado funcionan si se activan en Ajustes. Si al apuntar algo el aviso ya habría pasado, se acerca al que aún llega (`alcanza`).
- **Esconder partes:** en Ajustes.
- **En el móvil:** «Conectar mi móvil», en Ajustes. Viene apagado. La página y el buzón están en `movil/`, con su `ESTADO.md`.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `logica.js` | Fechas, repeticiones, festivos, avisos, entender frases y limpiar los datos. Lo usan la pantalla y el sistema |
| `sistema.mjs` | Guardar, copias, el reloj de los avisos y su ventana |
| `tarea.mjs` | La tarea programada de Windows |
| `pantalla.js`, `estilo.css` | Lo que se ve |
| `mini.js` | La ventana de avisos |
| `junta.js` | Juntar lo cambiado en el ordenador y en el móvil, y cerrarlo con la llave. Lo usan los dos |
| `charla.js` | «¿Qué me falta?», el resumen, entender lo que se dice y lo que cambia (`efecto`). Lo usan Folio y el móvil. Son reglas, sin IA |
| `notas.js`, `notas.css` | El bloc de notas entero. Lo usan Folio y la página del móvil |
| `movil.mjs` | La parte de Folio que habla con el buzón |
| `conecta.js`, `qr.js` | La ventana «Conectar mi móvil» y su código |
| `prueba.mjs` | La prueba de siempre, con un buzón de mentira |
| `windows.mjs` | La tarea de Windows de verdad. La lanza GitHub (`.github/workflows/probar-dia.yml`) |

Fuera de la carpeta: el tema «Azul noche», en `ui/theme.js`.

## Cuidado con

- **Datos:** `datos.json`, con una copia por día (las 10 últimas). Si se estropea, se aparta como `danado-…` y se vuelve a la última copia. `rev` evita que la pantalla y un aviso se pisen.
- **El móvil:** `movil.json` guarda la llave, protegida por Windows, y lo último que tenían igual los dos (`base`). Sin `base` no se borra nada: se suma. Si se recuperan los datos de una copia, `sinBase()` lo olvida para no borrar lo del móvil. Lo que se añada a los datos hay que ponerlo también en `junta.js`.
- **Versiones distintas:** los datos llevan `v: 3`. Un Folio de antes borra lo que no conoce, así que `completa` (hasta la 2.47) y `completaNotas` (hasta la 2.50), en `junta.js`, se lo vuelve a poner. Si se añade algo más, hay que ponerlo ahí. Las cantidades sumadas en los dos lados se suman.
- **Una nota** es un elemento de `listas` (`co` color, `pin`, `m` cuándo se tocó) y sus líneas son cosas sin día con `l`. `k`: `t` texto, `h` título, sin `k` una casilla. `o` es su sitio. El recordatorio es una cosa con día y `rec`, así que avisa y sale en el día como las demás. Quien recorra `cosas` sin día tiene que saltar las que llevan `k`.
- **La hoja abierta no se repinta:** `pinta()` llama a `N.refresca()`, que junta lo nuevo sin mover el cursor. Si el mismo texto cambia en los dos sitios, se quedan los dos.
- **El tema:** `movil.json` guarda `vista`: `f` es el de Folio, `m` el del móvil si va aparte (o `null`) y `mias` los guardados. `movil.mjs` se entera de los cambios con `s.alTema` y los pone con `s.ponTema` (`main.js`). Solo viajan colores y formas (`receta`, en `ui/temas.js`): la foto de fondo, la letra y el inicio no.
- **La conexión** sale solo de `movil.mjs`, solo al buzón del usuario. La pantalla sigue sin poder conectarse a nada.
- **La tarea de Windows** lleva solo fechas y la ruta de Folio, nunca lo que ha escrito el usuario. Es una sola, «Folio - Avisos de Mi dia», con los 40 avisos siguientes. Se pone al día con cada cambio.
- **Clases:** `ui/style.css` ya usa nombres cortos como `.fr` o `.sh`. Dos chocaron aquí.
- **`el()` no admite variables de CSS** en `style`: las ignora sin avisar.
- **El ancho** se mide por el hueco del módulo (`@container dia`), porque Personalizar le quita sitio.

## Qué falta

- Probar las pantallas en Windows.
- Festivos de cada comunidad: ahora se apuntan a mano.
- Conectar una IA, opcional y de cada uno. Ahora no hay ninguna.
- Del vídeo de la agenda se dejó fuera: temporizador, sueño y ánimo, comidas, suplementos, respirar y diario.
