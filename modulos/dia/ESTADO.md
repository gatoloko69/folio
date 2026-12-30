# Mi día

Citas, tareas, hábitos, listas y cuentas atrás. Sin internet: todo se queda en el ordenador.

## Qué funciona

- **Apuntar escribiendo:** «dentista el martes a las 10», «gimnasio los lunes y miércoles a las 19:30», «playa del 3 al 9 de agosto». Antes de apuntar enseña lo que ha entendido.
- **Hoy:** lo del día por mañana, tarde y noche, lo que se quedó sin hacer, el mes en pequeño, la cuenta atrás, los hábitos y la primera lista.
- **Mes y Semana:** se arrastra para mover. Doble clic en un día del mes, o un clic en un hueco de la semana, abre la ficha. Festivos de toda España.
- **Lo que se repite:** cada día, semana, mes o año. Mover afecta solo a ese día. Al borrar pregunta si solo ese o también los siguientes.
- **Listas, hábitos y cuenta atrás:** «A hoy» pasa algo de una lista a su día. De los hábitos se ven las últimas 12 semanas.
- **Avisos:** una ventana abajo a la derecha, con Hecho, En 10 minutos y En 1 hora. Con Folio cerrado funcionan si se activan en Ajustes.
- **Esconder partes:** en Ajustes.

## Archivos

| Archivo | Qué lleva |
|---|---|
| `logica.js` | Fechas, repeticiones, festivos, avisos, entender frases y limpiar los datos. Lo usan la pantalla y el sistema |
| `sistema.mjs` | Guardar, copias, el reloj de los avisos y su ventana |
| `tarea.mjs` | La tarea programada de Windows |
| `pantalla.js`, `estilo.css` | Lo que se ve |
| `mini.js` | La ventana de avisos |
| `prueba.mjs` | La prueba de siempre |
| `windows.mjs` | La tarea de Windows de verdad. La lanza GitHub (`.github/workflows/probar-dia.yml`) |

Fuera de la carpeta: el tema «Azul noche», en `ui/theme.js`.

## Cuidado con

- **Datos:** `datos.json`, con una copia por día (las 10 últimas). Si se estropea, se aparta como `danado-…` y se vuelve a la última copia. `rev` evita que la pantalla y un aviso se pisen.
- **La tarea de Windows** lleva solo fechas y la ruta de Folio, nunca lo que ha escrito el usuario. Es una sola, «Folio - Avisos de Mi dia», con los 40 avisos siguientes. Se pone al día con cada cambio.
- **Clases:** `ui/style.css` ya usa nombres cortos como `.fr` o `.sh`. Dos chocaron aquí.
- **`el()` no admite variables de CSS** en `style`: las ignora sin avisar.
- **El ancho** se mide por el hueco del módulo (`@container dia`), porque Personalizar le quita sitio.

## Qué falta

- Probar las pantallas en Windows.
- Festivos de cada comunidad: ahora se apuntan a mano.
- Verlo en el móvil: no, porque Folio va sin internet.
- Un resumen del mes y del año, cuando haya datos. Ver el Excel «Mi dinero» como un panel va aparte.
