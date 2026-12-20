# Assets — PriomGL Apex 10 Trinity

Assets reales descargados de Poly Haven el 20 de diciembre de 2026. Todos los assets de Poly Haven están bajo licencia **CC0** (dominio público: uso libre, incluido comercial, sin atribución obligatoria), según https://polyhaven.com/license (verificado al descargar). La atribución de autores se incluye por cortesía y trazabilidad.

Rutas relativas desde `demo/`: `../assets/textures/<nombre>.jpg` y `../assets/models/<nombre>.glb`.

## Texturas PBR

Cada set incluye `<basename>_albedo.jpg` y `<basename>_normal.jpg` a 1024x1024 y `<basename>_rough.jpg` a 512x512 (la rugosidad es de baja frecuencia; a 512 se ahorra peso sin pérdida visible). Normal en convención OpenGL (`nor_gl` de Poly Haven, eje Y verde hacia arriba). Origen: albedo y normal descargados a 2k y reducidos a 1024 con Lanczos; rugosidad descargada a 1k y reducida a 512. Todo recomprimido a JPEG calidad 85. Todas tileables (son texturas PBR tileables de Poly Haven). La columna "tile" es el tamaño real que cubre una repetición según Poly Haven, útil para fijar el repeat sin que la escala se vea falsa.

| Archivos | Qué es | Autor(es) | Licencia | Página del asset | Descarga (albedo 2k; normal y rough análogas) | Tile | Tamaño del set |
|---|---|---|---|---|---|---|---|
| `textures/grass_albedo.jpg`, `grass_normal.jpg`, `grass_rough.jpg` | Hierba verde pisada con hojas y ramitas | Charlotte Baglioni | CC0 | https://polyhaven.com/a/leafy_grass | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/leafy_grass/leafy_grass_diff_2k.jpg | 2.0 m | 908 KiB |
| `textures/soil_albedo.jpg`, `soil_normal.jpg`, `soil_rough.jpg` | Tierra de bosque seca con piedras y grava | Rob Tuytel; Rico Cilliers (ajuste menor) | CC0 | https://polyhaven.com/a/forest_ground_04 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/forest_ground_04/forest_ground_04_diff_2k.jpg | 3.15 m | 841 KiB |
| `textures/rock_albedo.jpg`, `rock_normal.jpg`, `rock_rough.jpg` | Cara de roca erosionada marrón | Dario Barresi; Rico Cilliers (procesado) | CC0 | https://polyhaven.com/a/rock_face_03 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_face_03/rock_face_03_diff_2k.jpg | 2.7 m | 633 KiB |
| `textures/sand_albedo.jpg`, `sand_normal.jpg`, `sand_rough.jpg` | Arena seca compactada | Rob Tuytel | CC0 | https://polyhaven.com/a/sand_01 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_01/sand_01_diff_2k.jpg | 1.5 m | 532 KiB |
| `textures/bark_albedo.jpg`, `bark_normal.jpg`, `bark_rough.jpg` | Corteza marrón con surcos verticales y nudos | Rob Tuytel | CC0 | https://polyhaven.com/a/bark_brown_01 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/bark_brown_01/bark_brown_01_diff_2k.jpg | 1.0 m | 742 KiB |
| `textures/leaf_albedo.jpg`, `leaf_normal.jpg`, `leaf_rough.jpg` | Hojarasca otoñal densa sobre tierra | Dimitrios Savva; Dario Barresi (procesado) | CC0 | https://polyhaven.com/a/leaves_forest_ground | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/leaves_forest_ground/leaves_forest_ground_diff_2k.jpg | 1.26 m | 870 KiB |
| `textures/wood_albedo.jpg`, `wood_normal.jpg`, `wood_rough.jpg` | Tablones de madera oscura envejecida | Dimitrios Savva; Dario Barresi (procesado) | CC0 | https://polyhaven.com/a/weathered_planks | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/weathered_planks/weathered_planks_diff_2k.jpg | 2.0 m | 272 KiB |
| `textures/stonewall_albedo.jpg`, `stonewall_normal.jpg`, `stonewall_rough.jpg` | Muro rústico de bloques de piedra irregulares | Dimitrios Savva | CC0 | https://polyhaven.com/a/rustic_stone_wall | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rustic_stone_wall/rustic_stone_wall_diff_2k.jpg | 1.52 m | 632 KiB |
| `textures/cobble_albedo.jpg`, `cobble_normal.jpg`, `cobble_rough.jpg` | Adoquín húmedo con musgo entre juntas | Rob Tuytel | CC0 | https://polyhaven.com/a/cobblestone_floor_04 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/cobblestone_floor_04/cobblestone_floor_04_diff_2k.jpg | 1.5 m | 629 KiB |
| `textures/brick_albedo.jpg`, `brick_normal.jpg`, `brick_rough.jpg` | Ladrillo rojo con mortero gris | Rob Tuytel | CC0 | https://polyhaven.com/a/red_brick | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/red_brick/red_brick_diff_2k.jpg | 1.4 m | 480 KiB |
| `textures/metal_albedo.jpg`, `metal_normal.jpg`, `metal_rough.jpg` | Metal pintado con óxido naranja | Rob Tuytel | CC0 | https://polyhaven.com/a/rusty_metal_02 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rusty_metal_02/rusty_metal_02_diff_2k.jpg | 1.0 m | 356 KiB |
| `textures/marble_albedo.jpg`, `marble_normal.jpg`, `marble_rough.jpg` | Baldosas de mármol crema con vetas suaves | Rob Tuytel | CC0 | https://polyhaven.com/a/marble_01 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/marble_01/marble_01_diff_2k.jpg | 1.5 m | 153 KiB |

Total texturas (36 archivos): 7217864 bytes (7.22 MB).

Notas de uso: `grass` es hierba pisada con zonas marrones, no césped perfecto de jardín; mezclarla con `soil`/`leaf` por ruido da el suelo de bosque más creíble. `metal` necesita metalness alto en el material para leerse como metal (el mapa de rugosidad solo no basta). `marble` es baldosa: a repeat alto se nota la rejilla.

## Modelos GLB

Origen: glTF 1k de Poly Haven (`.gltf` + `.bin` + texturas JPEG), convertido a GLB único con texturas embebidas a 512x512 JPEG calidad 80 y simplificación de geometría con meshoptimizer donde se indica (vía gltf-transform, en local; sin compresión meshopt ni cuantización en el archivo final, para que un cargador glTF estándar lo lea sin decodificadores extra). Cada GLB lleva baseColor, normal y metallicRoughness (textura ARM de Poly Haven: R=AO, G=rugosidad, B=metalness, compatible con la convención glTF G/B). Materiales doubleSided como en origen.

| Archivo | Qué es | Autor(es) | Licencia | Página del asset | Descarga (glTF 1k) | Triángulos | Tamaño | Optimización | Notas honestas |
|---|---|---|---|---|---|---|---|---|---|
| `models/island_tree.glb` | Árbol frondoso escaneado (tronco, ramas y hojas, 3 materiales) | Rob Tuytel; Rico Cilliers | CC0 | https://polyhaven.com/a/island_tree_02 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/island_tree_02/island_tree_02_1k.gltf | 21374 | 2131 KiB | 1.072.213 a 21.374 tris (simplificación meshoptimizer al 2 %, error 0.01); texturas 1k a 512x512 JPEG q80 | 3.4 m de alto, copa de unos 4 m. Simplificación muy fuerte: apto para instanciar y distancias medias, no para primer plano. Material de hojas con alphaMode BLEND y textura JPEG sin canal alfa (así viene de origen). Requiere KHR_texture_transform. |
| `models/quiver_tree.glb` | Árbol aljaba (quiver tree) joven, forma escultórica | Dario Barresi; Rico Cilliers | CC0 | https://polyhaven.com/a/quiver_tree_02 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/quiver_tree_02/quiver_tree_02_1k.gltf | 28717 | 983 KiB | 82.074 a 28.717 tris (simplificación al 35 %); texturas 1k a 512x512 JPEG q80 | 1.47 m de alto en origen: escalar x3-x5 para árbol adulto. Aun simplificado es el modelo con más triángulos del paquete; usar como héroe o pocas instancias. |
| `models/fern.glb` | Helecho, 4 variantes en fila (nodos fern_02_a a _d) | Rob Tuytel; Rico Cilliers | CC0 | https://polyhaven.com/a/fern_02 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/fern_02/fern_02_1k.gltf | 6232 | 265 KiB | Sin simplificar (6.232 tris); texturas 1k a 512x512 JPEG q80 | Cada variante mide unos 0.43 m de alto y están desplazadas en X (0 a 1 m). Instanciar el GLB entero da una fila de 4 helechos; para uno solo, tomar un nodo. alphaMode MASK sin alfa real en el JPEG de origen. |
| `models/grass_clump.glb` | Mata de hierba, 5 variantes en fila (nodos _a a _e) | Rico Cilliers | CC0 | https://polyhaven.com/a/grass_medium_02 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/grass_medium_02/grass_medium_02_1k.gltf | 7842 | 332 KiB | Sin simplificar (7.842 tris); texturas 1k a 512x512 JPEG q80 | Cada mata mide unos 0.41 m de alto, desplazadas en X (0 a 1.11 m). Mismo aviso de variantes que fern. alphaMode BLEND sin alfa real en el JPEG de origen. |
| `models/shrub.glb` | Arbusto, 4 variantes en fila (nodos _a a _d) | Rico Cilliers | CC0 | https://polyhaven.com/a/shrub_03 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/shrub_03/shrub_03_1k.gltf | 8287 | 371 KiB | Sin simplificar (8.287 tris); texturas 1k a 512x512 JPEG q80 | Cada arbusto mide unos 0.4 m de alto, desplazados en X (0 a 1.23 m). Escalar para arbusto adulto. alphaMode MASK sin alfa real en el JPEG de origen. |
| `models/rock_01.glb` | Roca natural escaneada | Jenelle van Heerden | CC0 | https://polyhaven.com/a/rock_07 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/rock_07/rock_07_1k.gltf | 8906 | 426 KiB | 14.844 a 8.906 tris (simplificación al 60 %); texturas 1k a 512x512 JPEG q80 | Solo 0.32 m en su eje mayor en origen: escalar x5-x15 para peñasco. |
| `models/rock_02.glb` | Roca natural escaneada, distinta de rock_01 | Jenelle van Heerden | CC0 | https://polyhaven.com/a/rock_09 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/rock_09/rock_09_1k.gltf | 7448 | 321 KiB | 12.416 a 7.448 tris (simplificación al 60 %); texturas 1k a 512x512 JPEG q80 | Solo 0.14 m en su eje mayor en origen: escalar x10-x25 para peñasco. |
| `models/fort.glb` | Kit modular de fuerte: 22 piezas (muros gruesos/finos, esquinas, puerta, escaleras, pasarelas y torre redonda) | Rico Cilliers | CC0 | https://polyhaven.com/a/modular_fort_01 | https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/modular_fort_01/modular_fort_01_1k.gltf | 21233 | 1555 KiB | 28.218 a 21.233 tris (simplificación al 75 %); 9 texturas 1k a 512x512 JPEG q80 | No es un fuerte montado: las piezas vienen repartidas en una rejilla de decenas de metros (nodos modular_fort_01_*). Hay que colocar cada pieza o extraer una (p. ej. modular_fort_01_tower_round). Piezas de escala real, muros de varios metros. |

Total modelos (8 archivos): 6536420 bytes (6.54 MB).

**Total `assets/`: 13754284 bytes (13.75 MB).**

## Límites honestos

- Solo hay 2 árboles propiamente dichos (island_tree y quiver_tree). Los demás árboles de Poly Haven pesan entre 46 MB y 958 MB en glTF 1k (pino, abeto, jacaranda) por geometría escaneada de millones de triángulos; no se incluyeron. Para bosque denso, instanciar island_tree con variación de escala/rotación/tinte y rellenar con fern, grass_clump y shrub.
- island_tree está simplificado al 2 % de sus triángulos originales: silueta y copa se mantienen para instanciar, pero no es un modelo de primer plano.
- quiver_tree (28.717 tris) e island_tree (21.374 tris) son para héroe o instanciado GPU; no para cientos de copias sin instanciar.
- fort.glb es un kit modular sin montar, no una estructura colocable de una pieza.
- fern, grass_clump y shrub traen varias variantes desplazadas en X dentro del mismo GLB (así los publica Poly Haven); ver notas por modelo.
- Varios modelos vienen a escala real pequeña (rocas de centímetros, arbusto de 0.4 m): hay que escalarlos al colocarlos; las alturas de origen están en las notas.
- Los materiales de follaje traen alphaMode MASK/BLEND pero las texturas difusas de origen son JPEG sin canal alfa, así que el alfa es 1 en todas partes: la forma la da la geometría. Si el motor ordena por transparencia los BLEND (grass_clump, hojas de island_tree), puede convenir tratarlos como opacos.
- Sin mapas de desplazamiento ni AO sueltos en las texturas: solo albedo, normal y rugosidad, como se pidió. El AO va dentro de la textura ARM de los modelos.


## Apex 10: tarjetas de follaje con alfa (ambientCG, CC0)

Descargados el 20 de diciembre de 2026 de ambientCG (licencia **CC0 1.0**,
https://ambientcg.com/license). Son atlas fotográficos de hojas/agujas/briznas
individuales con mapa de opacidad; las tarjetas de rama se compusieron en
local recortando cada hoja por su opacidad y dispersando 150-420 copias con
rotación/escala/brillo variados sobre un lienzo 1024 con ramas finas, luego
reducido a 512x512 PNG RGBA (tamaño real de la familia de texturas). La hoja
de roble (otoñal en origen) y las agujas de pino se recolorearon a verde
conservando luminancia y detalle. `*_normal.jpg` es normal plana y
`*_rough.jpg` rugosidad constante 0.88: la tarjeta manda por su alfa y su
normal orientada por vértice, no por normal map.

| Archivo | Origen CC0 | Página | Descarga | Composición |
|---|---|---|---|---|
| `textures/oakcard_albedo.png` (+ normal/rough) | LeafSet030 (hojas de roble) | https://ambientcg.com/a/LeafSet030 | https://ambientcg.com/get?file=LeafSet030_1K-JPG.zip | 190 hojas recoloreadas a verde, cobertura alfa ~48 % |
| `textures/birchcard_albedo.png` (+ normal/rough) | LeafSet024 (hojas ovaladas verdes) | https://ambientcg.com/a/LeafSet024 | https://ambientcg.com/get?file=LeafSet024_1K-JPG.zip | 240 hojas, cobertura alfa ~58 % |
| `textures/pinecard_albedo.png` (+ normal/rough) | PineNeedles001 (agujas de pino) | https://ambientcg.com/a/PineNeedles001 | https://ambientcg.com/get?file=PineNeedles001_1K-JPG.zip | 420 grupos de agujas recoloreados, cobertura alfa ~35 % |
| `textures/grasscard_albedo.png` (+ normal/rough) | Foliage001 (briznas de hierba) | https://ambientcg.com/a/Foliage001 | https://ambientcg.com/get?file=Foliage001_1K-JPG.zip | 46 briznas en mata, cobertura alfa ~56 % |

## Apex 10: entorno HDRI (Poly Haven, CC0)

| Archivo | Qué es | Autor | Licencia | Página | Descarga |
|---|---|---|---|---|---|
| `env/kiara_late_afternoon.jpg` | Cielo equirect 2048x1024 derivado del tonemapeado de Kiara 7 Late-Afternoon (sol bajo cálido, cielo azul despejado sobre montañas rocosas) | Greg Zaal | CC0 | https://polyhaven.com/a/kiara_7_late-afternoon | https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/kiara_7_late-afternoon.jpg |

Derivación IBL honesta: el cielo visible y el reflejo especular usan el
equirect tonemapeado (LDR) con mipmaps como prefiltrado por rugosidad; el
IBL difuso usa armónicos esféricos L2 integrados del HDRI real 2K
(`kiara_7_late-afternoon_2k.hdr`, no incluido en el paquete por peso) con
base 1, y, x, z, xy, yz, 3z²-1, xz, x²-y² y convención
u = atan2(x,z)/2π+0.5, v = acos(y)/π. Azimut del sol dentro del HDRI:
atan2(0.8303, 0.5475) ≈ 0.987 rad, usado para alinear el cielo con el sol
de la escena. No es un cubemap HDR prefiltrado GGX completo: es la
aproximación documentada (SH difuso real + mip especular LDR).
