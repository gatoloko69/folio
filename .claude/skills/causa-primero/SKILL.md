---
name: causa-primero
description: Método para arreglar fallos encontrando antes la causa. Usar ante cualquier error, prueba que falla, lentitud o comportamiento raro en Folio, antes de proponer un arreglo.
---

# La causa primero

Ningún arreglo sin saber por qué falla. Tapar el síntoma crea fallos nuevos.

1. **Reproducirlo.** Lee el error entero. Consigue que falle a voluntad y apunta los pasos. Si no se repite, reúne más datos en vez de adivinar.
2. **Ver qué ha cambiado.** `git log` y `git diff`. En Folio, pregúntate en qué parte ocurre: la ventana (`ui/`), los permisos y el disco (`main.js`), el motor (`src/engine.mjs`) o el módulo. Mira qué entra y qué sale de cada una.
3. **Comparar.** Busca algo parecido que sí funcione en el mismo código y anota las diferencias.
4. **Una hipótesis.** «Creo que es X porque Y». Haz el cambio más pequeño que la confirme o la descarte. De una en una.
5. **Arreglar el origen.** Primero una prueba que falle por ese motivo; después, un solo arreglo, sin mejoras de paso; por último, todas las pruebas.

**Si fallan tres arreglos seguidos, para.** Probablemente el problema es cómo está planteado. Cuéntaselo al usuario con opciones.

Señales de que te lo estás saltando: «pruebo esto a ver», varios cambios a la vez, o dar por buena una prueba que falla porque «será de la prueba» sin comprobarlo.

Adaptada y resumida de `systematic-debugging`, de [Superpowers](https://github.com/obra/superpowers). Ver `../LICENCIA-superpowers.txt`.
