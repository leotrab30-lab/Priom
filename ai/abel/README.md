# ABEL Neural — red neuronal complementaria para Adán

Abel ya no usa el controlador heurístico de la versión anterior para decidir
la prioridad de muestreo. Esta versión contiene una MLP real entrenable en C++17:

**7 entradas → 16 neuronas ReLU → 8 neuronas ReLU → 1 salida sigmoide**

La red se entrena con backpropagation y Adam, guarda/carga sus pesos y realiza
inferencia sin dependencias externas.

## Qué aprende

Cada ejemplo contiene siete características locales de la vista previa:
desviación local, gradiente, diferencia centro-media, laplaciano, luminancia,
rango local y varianza local. La etiqueta se obtiene comparando el píxel de
vista previa con su píxel de referencia limpia (error absoluto normalizado).

El entrenador incluido crea escenas sintéticas emparejadas para comprobar el
ciclo completo. Para calidad real se debe reentrenar con pares de renders de
Adán: preview de pocas spp + referencia de alta spp, usando la misma
función `extract_features` y etiquetas calculadas con la referencia.

## Compilar

```bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
```

## Entrenar un modelo

```bash
./build/abel_train abel_model.nn 180
```

En Windows, ejecuta `build/Release/abel_train.exe abel_model.nn 180`.

## Ejecutar demostración

```bash
./build/abel_demo
```

La demo entrena una red, guarda `abel_model.nn`, lo carga y realiza inferencia.

## Integración con Adán

Después de generar `preview` como luminancia lineal row-major:

```cpp
#include <abel/abel.hpp>

abel::Config config;
config.preview_spp = 2;
config.target_average_spp = 5.0;
config.max_extra = 14;

abel::Abel abel(config);
abel.load_model("abel_model.nn");
abel::Report plan = abel.analyze(preview, width, height);

for (int y = 0; y < height; ++y) {
    for (int x = 0; x < width; ++x) {
        int extra = plan.extra_samples[y * width + x];
        // Adán ejecuta extra muestras adicionales en este pixel.
    }
}
```

**Importante:** Abel entrega un plan; no puede invocar el trazador Rattle desde
C++ por sí solo. Hay que conectar el buffer de preview y el plan de muestras
en el puente del motor. No cambia automáticamente `main.rt`.

## Contrato de entrenamiento real

Para cada escena y píxel:
1. Renderiza `preview` con el presupuesto bajo.
2. Renderiza una referencia con presupuesto alto (idealmente varias semillas).
3. Calcula `features = extract_features(preview, ...)`.
4. Calcula `target = clamp(abs(preview[p] - reference[p]) * 4, 0, 1)`.
5. Alimenta esos pares a `NeuralNetwork::train`.

El dataset sintético solo valida el pipeline; no demuestra superioridad visual
ni sustituye el entrenamiento con escenas reales.

## Diseño

- `include/abel/abel.hpp`: red, entrenamiento, serialización, extracción de características e inferencia.
- `src/train.cpp`: entrenador.
- `src/demo.cpp`: demo completa.
- `tests/smoke.cpp`: prueba de entrenamiento, guardado/carga y presupuesto.
