# Pulso

Dice qué le pasa al portátil, con frases claras. Solo mira y avisa.

## Qué funciona

- **Hoy:** compara dos momentos separados por 3 segundos y dice qué programa gasta memoria, procesador o disco. También calor, salud de la batería y del disco, días sin reiniciar, y una comparación con hace un mes.
- **Mejorar:** qué puede hacer el dueño y cuánto gana, solo con lo medido en su equipo: papelera, temporales, instaladores viejos, arranque, modo de energía, memoria… Si no se puede medir, lo dice. «Ya lo he hecho, comprueba» compara con la vez anterior y apunta lo conseguido.
- **Disco:** mide todas las carpetas en un hilo aparte, con botón para parar. Señala las que llenan el disco, explica las conocidas y dice cuánto han crecido desde la medida anterior.
- **Al encender:** los programas que se abren solos, lo que ocupan y, con permiso de administrador, lo que tardan.
- **Drivers:** averías, lista y diario. Junta lo que Windows tiene apuntado con lo que Pulso ve cambiar. Si hubo un apagón, dice qué driver cambió en los tres días de antes.
- **Tarjeta del inicio:** cuántas cosas hay que mirar. No pregunta nada a Windows.

## Cómo está hecho

- `windows.mjs`: las preguntas a Windows (`PREGUNTAS`) y cómo se entienden. `barrido.mjs`: medir el disco. `frases.mjs`: de números a frases. `mejoras.mjs`: los consejos. Los cuatro se prueban sin ventana.
- Con el módulo cerrado no queda nada en marcha. Se mira al abrirlo o al pulsar el botón. Los drivers, como mucho cada 12 horas.
- En las pruebas, un `powershell.exe` de mentira contesta con ejemplos. `FOLIO_PULSO_WINDOWS`, `FOLIO_PULSO_RAIZ` y `FOLIO_PULSO_EJEMPLO` son solo para eso.

## Qué falta

- **Probado en el Windows del dueño** el 29 de diciembre de 2026 con `diagnostico.mjs`, sin ventana. Falta probar allí la ventana y el permiso de administrador.
- La temperatura es la de la placa, no la del procesador, y muchos portátiles no la dan. La de la gráfica solo sale con NVIDIA.
- Un driver instalado a mano antes de usar Pulso puede no salir en el diario.
- Medir su disco (860.000 archivos) tarda unos dos minutos y medio.
- Su portátil no dice la salud real de la batería: da como capacidad de fábrica la del momento. Pulso lo nota y no enseña el dato.

## Decisiones

- Del dueño, 29 de diciembre de 2026: frases en vez de gráficas raras, y avisar sin borrar nada por su cuenta.
- Del dueño, el mismo día: que diga qué puede hacer para mejorar, «pero cosas reales». Por eso no hay consejos genéricos, y si todo está bien no manda hacer nada. No propone quitar del arranque el antivirus ni lo del fabricante (`INTOCABLE`).
- No cierra programas ni quita nada del arranque: abre la pantalla de Windows donde se hace.
- El permiso de administrador se pide solo al pulsar el botón, y solo para que `wevtutil` de Windows copie su registro de arranques. La copia se borra al leerla.
- Las carpetas se abren, pero los archivos solo se señalan: así nunca se ejecuta nada sin querer.
- No dice que un driver sea antiguo o malo solo por su fecha.
