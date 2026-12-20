# Ruido para generación procedural de terreno.
# Ruido valor 2D suavizado + fBm, con generador congruencial propio para
# que el mundo sea 100% reproducible por semilla (igual espíritu que el
# `Rng` de Adán, mismo módulo LCG).

alias MODULUS: UInt64 = 2147483648


struct CaineRng:
    var state: UInt64

    fn __init__(out self, seed: UInt64):
        self.state = seed % MODULUS
        for _ in range(8):
            _ = self.next()

    fn next(mut self) -> Float64:
        self.state = (self.state * 1103515245 + 12345) % MODULUS
        return Float64(self.state) / 2147483648.0

    fn range(mut self, lo: Float64, hi: Float64) -> Float64:
        return lo + (hi - lo) * self.next()


fn hash2(ix: Int, iy: Int, seed: UInt64) -> Float64:
    var h: UInt64 = UInt64(ix) * 374761393 + UInt64(iy) * 668265263 + seed * 69069
    h = (h ^ (h >> 13)) * 1274126177
    h = h ^ (h >> 16)
    return Float64(h % 1000000) / 1000000.0


fn smooth(t: Float64) -> Float64:
    return t * t * (3.0 - 2.0 * t)


# Ruido valor 2D bilineal con interpolación suave, en [-1, 1].
fn value_noise(x: Float64, y: Float64, seed: UInt64) -> Float64:
    let ix = Int(x) if x >= 0 else Int(x) - 1
    let iy = Int(y) if y >= 0 else Int(y) - 1
    let fx = x - Float64(ix)
    let fy = y - Float64(iy)
    let v00 = hash2(ix, iy, seed)
    let v10 = hash2(ix + 1, iy, seed)
    let v01 = hash2(ix, iy + 1, seed)
    let v11 = hash2(ix + 1, iy + 1, seed)
    let sx = smooth(fx)
    let sy = smooth(fy)
    let a = v00 + (v10 - v00) * sx
    let b = v01 + (v11 - v01) * sx
    return (a + (b - a) * sy) * 2.0 - 1.0


# Fractal Brownian motion: 4 octavas de ruido valor, en [-1, 1].
fn fbm(x: Float64, y: Float64, seed: UInt64) -> Float64:
    var sum = 0.0
    var amp = 0.5
    var freq = 1.0
    for o in range(4):
        sum += amp * value_noise(x * freq, y * freq, seed + UInt64(o) * 101)
        amp *= 0.5
        freq *= 2.0
    return sum / 0.9375
