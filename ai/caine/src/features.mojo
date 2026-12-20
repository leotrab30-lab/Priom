# Características de complejidad por tile: mismo estilo que Abel
# (extract_features) pero semánticas y por región, no por píxel.
# 6 entradas -> la MLP de CAINE.

from math import log, sqrt
from collections import List


fn mean(data: List[Float64]) -> Float64:
    var s = 0.0
    for v in data:
        s += v
    return s / max(1, len(data))


fn variance(data: List[Float64]) -> Float64:
    let m = mean(data)
    var s = 0.0
    for v in data:
        s += (v - m) * (v - m)
    return s / max(1, len(data))


# Entropía de luminancia discretizada en 8 bins: regiones planas tienen
# entropía baja (pocas muestras) y regiones ricas en detalle, alta.
fn luminance_entropy(lum: List[Float64]) -> Float64:
    var bins = List[Float64]()
    for _ in range(8):
        bins.append(0.0)
    for v in lum:
        let b = min(7, Int(clamp(v, 0.0, 0.999) * 8.0))
        bins[b] += 1.0
    var h = 0.0
    let n = max(1, len(lum))
    for c in bins:
        if c > 0.0:
            let p = c / Float64(n)
            h -= p * log(p)
    return h / log(8.0)  # normalizada a [0,1]


# Calcula el vector de 6 features de un tile a partir de su buffer de
# luminancia preview (row-major, ancho*alto) y metadatos del mundo.
fn tile_features(
    lum: List[Float64], w: Int, h: Int,
    obj_density: Float64, terrain_amp: Float64, shadow_frac: Float64,
) -> List[Float64]:
    var feats = List[Float64]()
    let n = max(1, len(lum))

    # 1. densidad de bordes: |pixel - media 4 vecinos|
    var edges = 0.0
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            let p = lum[y * w + x]
            let avg = (lum[y * w + x - 1] + lum[y * w + x + 1]
                       + lum[(y - 1) * w + x] + lum[(y + 1) * w + x]) * 0.25
            edges += abs(p - avg)
    feats.append(edges / Float64(n))

    # 2. varianza de luminancia (rango local como en Abel, pero regional)
    feats.append(sqrt(variance(lum)))

    # 3. entropía de luminancia
    feats.append(luminance_entropy(lum))

    # 4-6. metadatos semánticos del mundo
    feats.append(obj_density)
    feats.append(clamp(terrain_amp / 1.4, 0.0, 1.0))
    feats.append(shadow_frac)
    return feats
