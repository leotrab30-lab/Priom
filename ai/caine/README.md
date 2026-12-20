# CAINE — Core de Administración e INferencia de Entornos (generativos)

CAINE es el tercer módulo del motor gráfico, escrito en **Mojo**. No renderiza
ni decide el ruido por píxel: eso lo hacen Adán (Rattle) y Abel (C++17).
CAINE vive un nivel arriba:

1. **Genera mundos**: terreno por ruido fBm, esferas/objetos dispersos con
   ruido azul aproximado, cámara y luz. Emite escenas compatibles con las
   constantes `SPHERES`/`LIGHT` de `adan/src/main.rt`.
2. **Administra mundos**: divide el mundo en *chunks*, calcula complejidad por
   región, decide LOD y **presupuesto de muestras por tile** con una MLP
   entrenable en Mojo (Adam + backprop, igual que Abel).
3. **Alimenta a sus dos compañeros**:
   - A Adán le entrega escenas nuevas para entrenar/evaluar.
   - A Abel le entrega `Config` por tile (`target_average_spp`, `max_extra`,
     `preview_spp`) según la complejidad semántica de cada región, y genera
     los pares vista-previa/referencia que el README de Abel pide para el
     reentrenamiento real.

## Arquitectura

```
        +---------------------------------------------------+
        | CAINE (Mojo) — mundos: generar + administrar      |
        |  src/world.mojo      -> terreno, objetos, luz     |
        |  src/noise.mojo      -> ruido valor + fBm         |
        |  src/features.mojo   -> complejidad por tile      |
        |  src/mlp.mojo        -> MLP 6->12->8->1, Adam     |
        |  src/manager.mojo    -> chunks, LOD, presupuesto  |
        |  src/adan_io.mojo  -> escena .rt + config Abel  |
        +------------------+---------------+----------------+
                           |               |
        genera escenas     v               v  config por tile
   Adán (Rattle) -----> preview ---> Abel (C++17) -> plan
   traza rayos                2 spp          MLP 7->16->8->1  extra_samples
```

## Qué aprende la red de CAINE

Entradas por tile (6): densidad de bordes, varianza de luminancia, entropía,
densidad de objetos, amplitud del terreno, fracción de sombra estimada.
Salida (1): sigmoide → prioridad de presupuesto en [0,1], que el manager
convierte en spp objetivo del tile. Se entrena con pares
(complejidad del tile, error real de render a bajo presupuesto), exactamente
la misma filosofía de "etiqueta con referencia" que usa Abel.

## Compilar y ejecutar

```bash
mojo src/main.mojo            # demo: genera mundo, presupuesta tiles, exporta
mojo src/main.mojo --train    # entrena la MLP con escenas sintéticas
```

Los pesos se guardan en `caine_model.nn` (texto, formato `CAINE_MLP_V1`) y se
cargan igual que `abel_model.nn`.

## Estado honesto

- **Este código no se compiló con el toolchain de Mojo** al escribirse; sigue
  construcciones del stdlib documentado (`math`, `random`, `collections`),
  pero pueden salir errores de sintaxis en versiones nuevas. La lógica de
  presupuesto replica el validado en Python de Adán (`tools/evaluar.py`).
- Para pesos iniciales existe `tools/train_caine.py` (numpy), al estilo de
  `tools/train.py` de Adán: imprime los pesos para pegar en
  `MLP.init_pretrained` en `src/mlp.mojo`.
- CAINE entrega plan y escenas; no invoca al trazador ni a Abel. El puente es
  `adan_io.mojo` (genera `world_gen.rt`) más la función `abel_config(tile)`.

## Contrato de entrenamiento real (igual que Abel)

1. CAINE genera N escenas y las renderiza con Adán a bajo y alto spp.
2. Por cada tile: `features = tile_features(preview)` y
   `target = clamp(mse(tile_preview, tile_reference) * 8, 0, 1)`.
3. Esos pares alimentan `MLP.train`. El dataset sintético solo valida el ciclo.
