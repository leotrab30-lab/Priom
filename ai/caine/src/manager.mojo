# WorldManager: administración de mundos de CAINE.
# - Divide el mundo en chunks/tiles y les asigna presupuesto de muestras con
#   la MLP (nivel macro), complementando el plan por píxel de Abel (nivel micro).
# - Selecciona LOD por distancia a la cámara (streaming del mundo).
# - Genera el dataset de entrenamiento de su propia red con pares
#   (features, error observado), igual que el contrato de entrenamiento de Abel.

from collections import List
from features import tile_features
from mlp import MLP, Sample
from noise import CaineRng, fbm
from world import World


struct TileBudget:
    var cx: Int
    var cy: Int
    var priority: Float64   # salida de la MLP, [0,1]
    var target_spp: Float64
    var max_extra: Int
    var lod: Int


struct AbelTileConfig:
    var preview_spp: Int
    var target_average_spp: Float64
    var max_extra: Int


struct WorldManager:
    var world: World
    var net: MLP
    var budget_total: Float64   # spp promedio global del frame (p. ej. 5.0)

    fn __init__(out self, world: World, budget_total: Float64 = 5.0):
        self.world = world
        self.net = MLP(world.seed)
        self.budget_total = budget_total

    # Sombra estimada sin trazar: fracción de objetos que caen entre la luz
    # y el centro del tile. Barato y suficiente para priorizar regiones.
    fn estimate_shadow(self, cx: Int, cy: Int, tiles_x: Int, tiles_y: Int) -> Float64:
        var count = 0
        var blocked = 0
        for s in self.world.spheres:
            count += 1
            let sx = Int((s.x + self.world.size / 2) / self.world.size * Float64(tiles_x))
            let sy = Int((-s.z - 1.5) / (self.world.size + 4.0) * Float64(tiles_y))
            if abs(sx - cx) <= 1 and abs(sy - cy) <= 1:
                blocked += 1
        if count == 0:
            return 0.0
        return Float64(blocked) / Float64(count)

    # Prioridad de un tile a partir de las features de su preview.
    fn tile_priority(self, lum: List[Float64], w: Int, h: Int, cx: Int, cy: Int, tx: Int, ty: Int) -> Float64:
        let feats = tile_features(
            lum, w, h,
            self.world.object_density(),
            self.world.terrain_amp,
            self.estimate_shadow(cx, cy, tx, ty),
        )
        return self.net.predict(feats)

    # Presupuesto por tile con LOD por "distancia" al centro de la vista:
    # tiles lejanos (fondo) reciben LOD alto = menos spp y menos extra.
    fn allocate_budget(
        self, priorities: List[Float64], tiles_x: Int, tiles_y: Int
    ) -> List[TileBudget]:
        var out = List[TileBudget]()
        var sum = 0.0
        for p in priorities:
            sum += p
        if sum <= 0.0:
            sum = 1.0
        let total_tiles = Float64(tiles_x * tiles_y)
        for cy in range(tiles_y):
            for cx in range(tiles_x):
                let p = priorities[cy * tiles_x + cx]
                var share = self.budget_total * total_tiles * p / sum
                share = clamp(share, 1.0, 32.0)
                let d = sqrt(Float64((cx - tiles_x // 2) ** 2 + (cy - tiles_y // 2) ** 2))
                let lod = min(2, Int(d / max(1.0, Float64(tiles_x) * 0.35)))
                let extra = max(2, 14 - lod * 4)
                out.append(TileBudget(cx, cy, p, share, extra, lod))
        return out

    # Config de Abel por tile: CAINE fija el marco, Abel reparte el plan.
    fn abel_config(self, t: TileBudget) -> AbelTileConfig:
        return AbelTileConfig(2, t.target_spp, t.max_extra)

    # Dataset sintético para el ciclo de entrenamiento (igual filosofía que
    # make_synthetic_training_set de Abel): mundos aleatorios, etiqueta = MSE
    # observado de una pseudo-preview frente a una pseudo-referencia.
    fn make_training_set(self, scenes: Int) -> List[Sample]:
        var data = List[Sample]()
        var rng = CaineRng(self.world.seed + 7777)
        for sc in range(scenes):
            let w = World(self.world.seed + UInt64(sc) * 131 + 1)
            let n = 16
            var prev = List[Float64]()
            var ref = List[Float64]()
            for i in range(n * n):
                let base = 0.5 + 0.3 * fbm(Float64(i % n) * 0.4, Float64(i // n) * 0.4, w.seed)
                prev.append(base + rng.range(-0.12, 0.12))
                ref.append(base)
            # regiones con mas objetos = mas error a igual presupuesto
            var err_scale = 1.0 + 3.0 * w.object_density()
            var mse = 0.0
            for i in range(n * n):
                let d = (prev[i] - ref[i]) * err_scale
                mse += d * d
            mse /= Float64(n * n)
            let target = clamp(mse * 8.0, 0.0, 1.0)
            let feats = tile_features(prev, n, n, w.object_density(), w.terrain_amp, 0.3)
            data.append(Sample(feats, target))
        return data
