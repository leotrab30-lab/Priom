# PriomGL Apex 10 Trinity

Motor gráfico web completo en TypeScript + WGSL, sin dependencias de ejecución.
**No es un juego**: es un motor reutilizable, y el mundo que se muestra es una
demostración (showcase/benchmark) que exprime cada sistema.

Apex 10 ataca el techo visual declarado en Apex 9 y el rendimiento:

1. **Copas reales de tarjetas con alfa.** Se acabaron las copas-bola: tres
   especies instanciadas (roble, abedul, pino) con tronco ramificado y
   tarjetas de rama fotográficas CC0 (ambientCG) con alpha-test, doble cara,
   normales orientadas desde el centro de la copa, translucidez/backlight de
   hoja y viento por vértice. LOD por distancia: tarjetas cerca, impostor
   cruzado lejos (14 triángulos de copa), gobernado por Caine y Trinity.
   Hierba masiva en tarjetas con alfa (6.000 matas) y arbustos de tarjetas.
2. **HDRI real + IBL.** Cielo equirect CC0 de Poly Haven (Kiara 7
   Late-Afternoon) alineado con el sol de la escena, IBL difuso por
   armónicos esféricos L2 integrados del HDRI 2K y reflejo especular por
   mipmaps según rugosidad, en WebGPU y WebGL2. Height fog reforzada y
   grano cinematográfico sutil en el grado de color.
3. **Menos draw calls, presupuestos reales.** Colocaciones GLB repetidas
   instanciadas, estáticos fusionados por material, presupuestos de
   triángulos/follaje/hierba por calidad (low/medium/high/ultra realmente
   distintos) y resolución dinámica con objetivo de fps configurable.
4. **Trinity gobierna la calidad.** Además de presupuesto de muestreo,
   Trinity ajusta escala de resolución, densidad de follaje y sesgo LOD
   según el presupuesto de frame, aprende del error temporal real del
   renderizador y persiste su aprendizaje en formato versionado v2.

Base heredada de Apex 9: texturas PBR y GLB reales **CC0 de Poly Haven** y
Trinity como una sola entidad con núcleos Caine/Abel/Adán, pizarra tipada,
dominios de escritura únicos y aprendizaje en línea. Créditos y licencias en
[ASSETS.md](ASSETS.md).

## Qué hay dentro

- `src/renderer/` — renderizador WebGPU primero con fallback real a WebGL2:
  PBR GGX, CSM 4 cascadas, cielo atmosférico, agua, terreno splat con
  texturas reales, instancing en los dos layouts heredados (14 y 16 floats),
  compute culling e indirect draw en WebGPU, tiles de luces, TAA, bloom, god
  rays, AgX/ACES, auto-exposición, resolución dinámica y partículas.
- `src/ai/` — **Trinity** (entidad única), su pizarra de mensajes
  (`bus.ts`), los núcleos Caine/Abel/Adán, entrenamiento y pesos.
- `src/engine/` — `PriomEngine` (loop, cámara cinemática Catmull-Rom y libre
  con WASD/ratón o táctil, clima, fauna y colisión cámara-terreno como
  sistemas del motor), escena de demostración y cargador glTF/GLB propio.
- `assets/textures/` — 12 sets PBR reales CC0 (hierba, suelo de bosque, roca,
  arena, corteza, hojas, tablones, muro de piedra, adoquín, ladrillo, metal
  oxidado, mármol), albedo+normal 1024 y roughness 512.
- `assets/models/` — 8 GLB reales CC0: dos árboles escaneados, helecho, mata
  de hierba, arbusto, dos rocas y un kit modular de fuerte (torre, puerta,
  muros, escaleras extraídos y colocados en la plaza de la demo).
- `ai/adan/`, `ai/caine/`, `ai/abel/` — fuentes originales del usuario en
  Rattle, Mojo y C++17. `ai/trained/` — pesos calibrados e informes medidos.
- `demo/index.html` — demostración con HUD en español: Trinity en vivo
  (mensajes/ciclo, error antes/después, presupuesto aprendido, estado por
  núcleo), controles de backend, calidad, clima, hora, semilla, toggles por
  núcleo y botón de reinicio del aprendizaje. Sin objetivos ni mecánicas de
  juego: solo exhibe y estresa el motor.

## Assets reales: cómo entran en el render

El sistema de familias de Apex 8 (arrays procedurales en gris) se extendió de
verdad a PBR real:

- Dos arrays de texturas de 512 con mipmaps reales y anisotropía: **albedo
  sRGB** y **normal+roughness empaquetado** (RGB = normal, A = roughness),
  14 familias. El fallback procedural coloreado se muestra al instante y cada
  capa se sustituye cuando su asset real termina de cargar, sin bloquear el
  primer frame; si un asset falta, esa familia queda procedural y no rompe.
- El terreno mezcla hierba/suelo/roca/arena reales por altura, pendiente y
  humedad, con macro-variación para romper la repetición del tile, normales
  reales y roughness del mapa.
- Los materiales de familia (corteza, follaje, roca, madera, muro, adoquín,
  ladrillo, metal, mármol, arena) usan albedo/normal/roughness reales en
  WGSL y GLSL por igual.
- Los modelos GLB reales van en primer plano (aldea, plaza, orilla del lago)
  porque un árbol escaneado de 21k triángulos no se instancia miles de veces;
  el bosque masivo instanciado sigue detrás con texturas reales de corteza y
  hoja. Esto se declara, no se disimula.
- Rutas relativas: la demo carga `../assets/...`; `PriomEngine` acepta
  `assetBase` y el renderizador `materialAssetBase` + `textureAssets`.

## Trinity: una entidad, tres núcleos

API pública: una sola clase `Trinity`. `Caine`, `Abel` y `Adan` se conservan
como alias compatibles, pero la demo, el HUD y la documentación hablan de
Trinity y sus núcleos (`trinity.cores.caine/abel/adan`).

Cada núcleo tiene una tarea específica y un **dominio de escritura único**;
ninguno escribe en el dominio de otro, así que no hay conflicto por diseño:

| Núcleo | Origen | Tarea exclusiva | Escribe |
| --- | --- | --- | --- |
| Caine | Mojo | Mundo, tiles, presupuesto, LOD | Presupuesto y LOD por tile |
| Abel | C++17 → WASM | Predicción de ruido por píxel | Demanda/ruido por píxel |
| Adán | Rattle | Refuerzo de muestras + denoise | Refuerzo y error residual |

### Comunicación (pizarra tipada, `src/ai/bus.ts`)

Cada ciclo los núcleos publican y consumen mensajes tipados:
`caine.budget` (presupuesto/complejidad por tile), `abel.demand` (mapa de
ruido y demanda por tile), `adan.residual` (error residual tras denoise y
cobertura) y `trinity.learning`. La comunicación cambia decisiones reales:

1. Abel reparte su demanda **dentro del presupuesto por tile de Caine** (no
   solo con la media global) y respeta el `maxExtra` de cada tile.
2. Adán refuerza donde su ruido supera un umbral modulado por la prioridad
   de Caine del tile y la demanda de Abel del píxel es alta.
3. Caine, en el ciclo siguiente, mezcla su red (0,55) con la demanda de Abel
   (0,25) y el residual de Adán (0,20) del ciclo anterior, con histéresis
   (0,6 señal nueva + 0,4 prioridad anterior) para no oscilar.

### Arbitraje determinista sin conflicto

Prioridades fijas, en este orden: **1º** el presupuesto de Caine es techo
duro por tile y por píxel (ningún píxel supera el `maxExtra` de su tile ni 14
en absoluto); **2º** la demanda de Abel reparte dentro de ese techo,
ponderada por ruido; **3º** el refuerzo de Adán solo gasta el remanente (una
reserva del 15 % que Abel no toca si Adán está activo) y lo no gastado vuelve
a Abel como relleno determinista. Garantía testeable:
`suma(extraSamples) <= presupuesto total de Caine`, suma por tile <= techo del
tile, cada píxel <= min(maxExtra del tile, 14). El plan conjunto alimenta el
pase de AO estocástico a media resolución en ambos backends.

### Aprendizaje en línea

`trinity.observeFrame(luminanciaReal, w, h)` compara la preview con el frame
real, aplica el denoise de Adán y mide el error antes y después. Actualiza,
siempre con límites duros: escala de presupuesto (0,5–2), sesgo aprendido por
tile (±0,3) y un ajuste fino del sesgo de salida de Adán (±0,15, paso 0,01)
que solo se conserva si reduce el error medido; si no, se revierte. El estado
es serializable (`exportLearning`/`importLearning`, versión 1), se persiste
en `localStorage` si existe y se reinicia con `resetLearning()` (botón en la
demo). Apagar un núcleo degrada de forma visible pero Trinity compensa: sin
Caine el presupuesto es uniforme y Abel/Adán siguen diferenciando; sin Abel
la demanda sale del ruido de Adán; sin Adán no hay refuerzo ni residual y
Caine aprende solo de la demanda de Abel.

Prueba medida (`npm run learn`, informe en
`ai/trained/trinity-learning-report.json`): 120 ciclos de escena sintética
cambiante, misma semilla, con y sin aprendizaje. Con aprendizaje el error
medio final baja un **43,0 %** (0,00194 frente a 0,00340) y la varianza del
presupuesto cae unas 8 veces, **a cambio de un 57,4 % más de spp medio**
(6,90 frente a 4,39): Trinity aprende a gastar más donde duele, no hace magia
gratis. Es una simulación CPU del lazo plan-observar-aprender, no una medida
de GPU ni de la tablet.

## Entrenamiento medido

`npm run train` genera pares preview 2 spp / referencia 128 spp con un trazador
CPU equivalente al de Adán (esferas + suelo + luz esférica suave), escenas con
semillas de Caine y validación en semillas separadas. Resultado guardado en
`ai/trained/train-report.json` (pérdida de predicción en validación):

| Red | Antes | Después | Muestras |
| --- | ---: | ---: | ---: |
| Abel | 0.01386 | 0.00742 | 20 480 |
| Adán | 0.01315 | 0.01014 | 20 480 |
| Caine | 0.28890 | 0.00207 | 128 |

Evaluación adaptativa en validación, mismo presupuesto medio (5 spp):
MSE uniforme 0.000885, Abel adaptativo 0.000531, Abel + denoise de Adán
0.000313. Los pesos calibrados son el defecto de Trinity
(`src/ai/trained-weights.ts`); los pesos originales de Abel
(`abel_model.nn`) y Adán (`main.rt`) se conservan y pueden pasarse por
opciones (`aiWeights`). Caine no traía pesos preentrenados: partió de su
inicialización con semilla 0xCA1E. Límite honesto: el entrenamiento es sobre el
trazador CPU equivalente, no sobre frames del renderizador WebGPU; reentrenar
con preview/referencia del propio renderer queda como siguiente paso.

## Migración del `js/` original

Auditado leyendo el texto del repo original, sin ejecutarlo ni copiar su
código. Todo lo migrado está reimplementado desde cero en TypeScript.

| Carpeta original | ¿Migra? | Cómo / por qué |
| --- | --- | --- |
| `core/math` | Sí | PriomMath propio completo en `src/math.ts`. |
| `core/webgl` | Parcial | Solo lo que el backend WebGL2 necesita, ya cubierto por Apex 7. |
| `ecs` | Sí | Instancing en ambos layouts, chunks de bosque con culling por celdas e histéresis y LOD por distancia de Caine. Octree no aporta sobre eso y no entra. |
| `engine/PriomEngine` | Sí | Loop, cámara libre + cinemática Catmull-Rom, teclado/ratón/táctil, HUD de demostración, fallback WebGPU→WebGL2 y toggles. |
| `game/Terrain` | Sí | Terreno por altura fBm de Caine, splat por altura/pendiente/humedad y lago. |
| `geometry/MeshletLOD` | Parcial | No hay meshlets reales; el LOD efectivo es por chunk/distancia con densidad de instancias y error acotado por distancia. Documentado como límite. |
| `loaders/GLTFLoader` | Sí | Cargador glTF 2.0/GLB propio: mallas, materiales PBR, texturas embebidas y jerarquía de nodos; probado con un GLB generado por nosotros (casa con paredes y tejado). Sin skinning ni animación. |
| `nature/` + `procedural/` | Sí | Árboles con tronco ramificado y copa deformada por ruido, rocas esculpidas por ruido, ciervos procedurales animados. |
| `physics/PhysicsWorld` | Parcial | Colisión cámara-terreno como sistema del motor exhibido en la demo; sin cuerpos rígidos generales ni gameplay. |
| `world/ClimateEngine` + `utils/Wildlife` | Sí | Día/noche por hora, clima despejado/nublado/lluvia/niebla/nieve afectando sol, niebla y partículas, fauna en movimiento. |
| `apex5/` + `apex6/` | Ideas | Materiales por familia, culling GPU y correlación mundo-presupuesto integrados en la arquitectura nueva, no como parches. |
| `ai/` original | No | Sustituida por Caine + Abel + Adán + Trinity, como pidió el usuario. |
| `renderer/` original | Sustituido | Apex 7 extendido, con compatibilidad de API y layouts heredados. |

## Uso

```bash
npm install        # solo devDependencies: esbuild, typescript, puppeteer, pngjs
npm run build      # dist/priomgl-engine.mjs + .global.js + tipos
npm run typecheck
npm test           # 40 tests: math, layouts, redes, Trinity (bus/arbitraje/aprendizaje), assets, GLTF, terreno
npm run train      # reentrena y actualiza ai/trained/
npm run learn      # prueba de aprendizaje de Trinity -> ai/trained/trinity-learning-report.json
npm run verify     # capturas headless WebGPU + WebGL2 en screenshots/
```

API de motor reutilizable (la demo es solo un consumidor más):

```js
import { PriomRenderer, Scene, Mesh, InstancedMesh, Primitives,
         MaterialLibrary, PerspectiveCamera, loadGLTF } from './dist/priomgl-engine.mjs';

const renderer = new PriomRenderer(canvas, { quality: 'high' });
await renderer.readyPromise;
const scene = new Scene();
scene.add(new Mesh(Primitives.sphere(1, 32, 24), MaterialLibrary.gold()));
const trees = new InstancedMesh(Primitives.cone(1, 3, 8), MaterialLibrary.foliage(), 1000);
// trees.setInstance(i, x, y, z, rotY, sx, sy, sz, r, g, b, phase)
scene.add(trees);
scene.pointLights.push({ position: { x: 5, y: 4, z: 2 }, color: { r: 1, g: 0.7, b: 0.4 }, intensity: 20, radius: 15 });
const { root } = await loadGLTF(await (await fetch('modelo.glb')).arrayBuffer());
scene.add(root);
const camera = new PerspectiveCamera(55, canvas.width / canvas.height, 0.1, 500);
camera.position.set(8, 5, 12); camera.lookAt({ x: 0, y: 1, z: 0 });
renderer.render(scene, camera);
```

Showcase completo con Trinity, assets reales, clima y cámara de inspección:

```js
import { PriomEngine } from './dist/priomgl-engine.mjs';
const engine = new PriomEngine(canvas, { seed: 8, backend: 'auto', quality: 'medium', assetBase: '../assets' });
await engine.ready;
engine.start();
engine.setWeather('lluvia');
engine.setHour(18.5);
console.log(engine.hudInfo()); // backend, fps, drawCalls, Trinity en vivo
```

Drop-in global: `dist/priomgl-engine.global.js` registra `window.PriomGL`,
`window.PriomEngine` y `window.PriomMath`.

Demo: sirve la carpeta con cualquier servidor estático y abre
`demo/index.html`. Parámetros URL: `backend=webgpu|webgl2|auto`,
`quality=low|medium|high|ultra`, `seed=`, `hour=`, `weather=`, `cine=0`.
Controles de inspección: WASD + ratón (clic para capturar), C para
cinemática; en táctil, mitad izquierda desplaza la cámara y mitad derecha mira.
Botones: backend, calidad, AO IA, bloom, god rays, clima, hora, semilla y
toggles por núcleo de Trinity y reinicio de su aprendizaje.

## Apex 10: follaje, HDRI, gobernador

**Copas por especie.** `speciesTreeGeometry('oak'|'birch'|'pine', seed, lod)`
genera tronco ramificado (cilindros inclinados) y copa de tarjetas: 36/30/30
tarjetas cercanas orientadas en una elipsoide con normales desde el centro de
la copa (iluminación de volumen, no plana), más tarjetas horizontales en la
cima; el LOD lejano es un impostor cruzado de 14 triángulos. Materiales
`oakLeaves/birchLeaves/pineNeedles/grassBlades`: alpha-test real (también en
el pase de sombras/profundidad de ambos backends), doble cara, translucidez
de contraluz y viento por vértice. La demo siembra 1.079 árboles
(roble 550, abedul 276, pino 253 en la semilla 8; el pino domina en altura),
6.000 matas de hierba en tarjetas cruzadas y arbustos de tarjetas. Chunks de
120 m por especie con tronco/copa cercana/impostor: el motor alterna LOD a
~165 m con histéresis y sesgo de Trinity, y escala la densidad por calidad
(low 0.45, medium 0.75, high/ultra 1) y por el gobernador.

**HDRI + IBL.** `scene.environment = { url, strength, sunAzimuth, sh }`:
cielo equirect real CC0 alineado con el sol, IBL difuso SH L2 integrado del
HDRI 2K, especular por mipmaps según rugosidad y reflejo del entorno en el
agua. Aproximación honesta: cielo/especular usan el equirect tonemapeado
LDR, no un cubemap HDR GGX completo (ver ASSETS.md). Height fog reforzada y
grano fílmico sutil (`renderer.grain`, 0.035 por defecto).

**Rendimiento.** Colocaciones GLB repetidas (helecho, hierba, arbusto,
rocas) instanciadas por variante; postes/muros/pedestales fusionados.
Presupuestos por calidad en `TIERS`: triángulos 350k/750k/1,4M/2,6M,
follaje y hierba escalados, además de MSAA/sombras/post ya distintos.
Resolución dinámica con objetivo configurable (`targetFps` en
`PriomEngine`/`PriomRenderer`, parámetro `fps=` en la demo).
`scripts/benchmark.mjs` compara conteos Apex 9 vs 10 en headless.

**Trinity gobierna.** `trinity.governQuality(frameMs, { targetFps })`
devuelve escala de resolución (0.5-1), densidad de follaje (0.35-1), sesgo
LOD (-1..1) y `sppScale` (0.6-1.3, aplicado dentro de `plan()` sin romper
los techos de arbitraje), con histéresis, cooldown y un modelo de coste que
aprende elasticidades de la respuesta real a cada ajuste. El aprendizaje
usa el error temporal real del renderizador normalizado por movimiento
estimado (el movimiento no dispara el presupuesto) y persiste en formato
v2 (migra v1). Medido en `ai/trained/trinity-learning-report.json`: error
final -43,0 % con aprendizaje (+57,4 % de spp, no gratis); gobernador con
aprendizaje: 24,4 % de frames sobre presupuesto frente a 78,1 % sin
gobernador, varianza de escala ~2,6 veces menor que el reactivo sin
aprendizaje, a cambio de gastar margen en spp (error final 0,00204 frente
a 0,00344 del reactivo). Simulación sintética en CPU: no mide GPU ni tablet.


## Límites honestos

- Verificado en Chrome headless con SwiftShader, misma escena/cámara
  (semilla 8, t=8, medium): WebGL2 960x540 con captura revisada
  (`screenshots/demo-webgl2.png`, 0 errores de consola, píxeles sanos) y
  WebGPU listo sin errores de validación; ambos 109 draw calls y 499 845
  triángulos (Apex 9: 141 y 881 651, con hierba 1.800 frente a 6.000 ahora).
  La captura WebGPU expiró en SwiftShader también a 800x450 con 10 frames
  (compositor 100 s + canvas 60 s; intento registrado en
  `screenshots/verify-webgpu.json`) y no se incluye una captura vieja
  disfrazada: queda pendiente en GPU real. SwiftShader no mide rendimiento
  real ni el de la Galaxy Tab A11+; no está probado en la tablet.
- No hay ray tracing completo ni neural rendering. El muestreo adaptativo de
  Abel/Adán sí es real y está medido arriba. La reflexión del agua es
  analítica (sin SSR), la transmisión es aproximada sin refracción real y el
  AO es estocástico por profundidad, no GTAO completo.
- Rattle (Adán) y Mojo (Caine) no compilan a navegador (Mojo no tiene objetivo
  WebAssembly oficial; Rattle es vista previa de investigación solo x86-64
  Linux): sus fuentes se conservan en `ai/` y la lógica corre vía puertos
  fieles TS/WGSL. Abel sí corre compilado a WASM desde C++17, con fallback TS.
- Los assets reales son CC0 de Poly Haven y ambientCG (ver ASSETS.md). Solo
  hay dos árboles escaneados; el bosque masivo es instanciado por especies
  con tarjetas fotográficas compuestas desde hojas CC0 (no ramas escaneadas)
  y la fauna sigue procedural. A distancia la copa es impostor cruzado y de
  cerca se nota la tarjeta plana en ángulos rasantes: es el compromiso de
  instanciar 1.079 árboles. El follaje de los GLB trae alphaMode BLEND/MASK
  con JPEG sin alfa de origen: se trata opaco. `island_tree` está
  simplificado al 2 % de sus triángulos: apto para distancia media.
- El agua refleja el HDRI y el cielo analítico, no la escena: no hay
  reflexión planar ni SSR en ningún backend (declarado, no disimulado).
- El repo original no se ejecutó ni se integró ejecutándolo; la compatibilidad
  es por contrato de API auditado en texto. Integrarlo en el proyecto completo
  del usuario requiere su permiso expreso para ejecutar ese código.
- La proyección asume NDC z −1..1 estilo OpenGL convertido a WebGPU; si el
  PriomMath del usuario ya produce z 0..1, hay que ajustar la conversión.
