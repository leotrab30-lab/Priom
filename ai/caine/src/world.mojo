# Mundo generativo de CAINE: terreno, objetos, luz y cámara.
# La escena generada es compatible con las constantes SPHERES/LIGHT de
# adan/src/main.rt, para que el trazador la consuma sin cambios.

from math import sqrt
from collections import List
from noise import CaineRng, fbm


struct Sphere:
    var x: Float64
    var y: Float64
    var z: Float64
    var r: Float64

    fn luminance_hint(self) -> Float64:
        # Heurística barata de "cuánto contraste aporta" para el presupuesto.
        return self.r / max(0.2, abs(self.z))


struct World:
    var seed: UInt64
    var spheres: List[Sphere]
    var light: List[Float64]   # [x, y, z]
    var terrain_amp: Float64   # amplitud del terreno (para features/LOD)
    var size: Float64

    fn __init__(out self, seed: UInt64, size: Float64 = 12.0):
        self.seed = seed
        self.spheres = List[Sphere]()
        self.light = List[Float64]()
        self.terrain_amp = 0.0
        self.size = size
        self.generate()

    # Generación procedural: altura del terreno decide si cabe un objeto y
    # dispersión tipo rejilla jitter (aproximación de ruido azul barata).
    fn generate(mut self):
        var rng = CaineRng(self.seed)
        self.light.append(rng.range(-4.0, 4.0))
        self.light.append(rng.range(2.5, 5.0))
        self.light.append(rng.range(-3.0, 1.0))
        self.terrain_amp = rng.range(0.2, 1.4)

        let grid = 5
        let cell = self.size / Float64(grid)
        for gy in range(grid):
            for gx in range(grid):
                let wx = -self.size / 2 + (Float64(gx) + 0.5 + rng.range(-0.4, 0.4)) * cell
                let wz = -rng.range(1.5, self.size + 4.0)
                let h = fbm(wx * 0.35, wz * 0.35, self.seed)
                if h > 0.25 and rng.next() < 0.55:
                    let r = rng.range(0.25, 1.2)
                    self.spheres.append(Sphere(wx, h * self.terrain_amp - 1.0 + r, wz, r))

    fn max_spheres_cap() -> Int:
        return 8  # Adán usa un arreglo fijo de 3; CAINE respeta el cap

    fn object_density(self) -> Float64:
        # fracción del área de spawning ocupada por esferas
        var area = 0.0
        for s in self.spheres:
            area += s.r * s.r
        return min(1.0, area / (self.size * self.size * 0.15))
