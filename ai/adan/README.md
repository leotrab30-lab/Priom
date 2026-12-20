# Adán (Rattle)

Muestreo adaptativo guiado por una red neuronal + denoise, en Rattle (dialecto Rust).

1. Vista previa de 2 muestras por pixel.
2. Un MLP 3→6→1 (ReLU) predice el ruido de cada pixel y reparte hasta 14 muestras extra.
3. Filtro 3x3 que respeta bordes.
4. Compara contra un render uniforme del mismo presupuesto y contra una referencia de 128 spp.

## Estado honesto

- **Este codigo no se compilo con Rattle** (el compilador no esta construido en la maquina donde se escribio).
  Solo usa construcciones que aparecen en `ejemplos/first_programs` del paquete oficial, pero pueden salir errores.
- El **algoritmo** si se valido con un prototipo equivalente en Python (`tools/evaluar.py`):

  | (media ≈ 3.15 spp, 64x40 px) | error cuadratico medio |
  |---|---|
  | uniforme (3 spp) | 0.000804 |
  | adaptativo | 0.000472 |
  | adaptativo + denoise | 0.000300 |

  La salida real de Rattle puede diferir en los ultimos decimales (redondeos, orden de operaciones).
- Dialecto Rust: Rattle solo prueba que el programa es **seguro** (sin comportamiento indefinido).
  No prueba que el render sea correcto ni que la red acierte. Es vista previa de investigacion, no apta para produccion.
- La escena es sintetica (3 esferas y un suelo), no un motor real. El MLP se entreno con 6 escenas aleatorias; es una demo, no un denoiser de produccion.

## Como ejecutarlo (Linux x86-64)

1. Construye el compilador (ver `LEEME-PRIMERO.md` del paquete de Rattle).
2. En `MODULE.bazel` cambia `path = "../rattle"` por la ruta de tu carpeta `rattle/`.
3. `bazel run //:program`

## Reentrenar la red

```
cd tools && python3 escena_prototipo.py && python3 train.py
```
Pega los pesos impresos en las constantes `W1`, `B1`, `W2`, `B2` de `src/main.rt` (requiere numpy).

## Integrarlo en un motor real

La parte reutilizable es `features` + `predict` + el reparto de muestras: cambia `shade` por tu trazador de rayos y reentrena con tus escenas.
