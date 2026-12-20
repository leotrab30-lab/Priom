# CAINE demo: genera un mundo, presupuesta tiles, entrena/exporta.
#
#   mojo src/main.mojo            -> demo completa
#   mojo src/main.mojo --train    -> entrena y guarda caine_model.nn

from collections import List
from sys import argv
from mlp import MLP
from manager import WorldManager
from noise import CaineRng
from world import World
from adan_io import export_rendeadan_scene


fn main() raises:
    let args = argv()  # entrada de la linea de comandos
    var train_mode = False
    for a in args:
        if a == "--train":
            train_mode = True

    var world = World(20261220, 12.0)
    print("CAINE | mundo generado: " + String(len(world.spheres)) +
          " objetos, terreno amp=" + String(world.terrain_amp))

    var mgr = WorldManager(world, 5.0)

    if train_mode:
        print("CAINE | generando dataset sintetico...")
        let data = mgr.make_training_set(180)
        let loss = mgr.net.train(data, 300, 64, 0.002)
        mgr.net.save("caine_model.nn")
        print("CAINE | entrenamiento final MSE=" + String(loss) +
              " -> caine_model.nn")
        print("CAINE | nota: es preentrenamiento sintetico; para calidad" +
              " real reentrenar con pares preview/referencia de Adán.")

    # Vista previa sintetica 16x16 (en el motor real viene de Adán).
    var rng = CaineRng(world.seed + 42)
    var prev = List[Float64]()
    for i in range(256):
        prev.append(0.5 + rng.range(-0.1, 0.1))

    var priorities = List[Float64]()
    let tx = 4
    let ty = 4
    for cy in range(ty):
        for cx in range(tx):
            var tile_lum = List[Float64]()
            for py in range(4):
                for px in range(4):
                    tile_lum.append(prev[(cy * 4 + py) * 16 + cx * 4 + px])
            priorities.append(mgr.tile_priority(tile_lum, 4, 4, cx, cy, tx, ty))

    let budgets = mgr.allocate_budget(priorities, tx, ty)
    print("CAINE | presupuesto por tile (prioridad, spp, extra, lod):")
    for b in budgets:
        print("  tile(" + String(b.cx) + "," + String(b.cy) + ") prio=" +
              String(b.priority) + " spp=" + String(b.target_spp) +
              " extra=" + String(b.max_extra) + " lod=" + String(b.lod))

    print("\n--- world_gen.rt (pegar en adan/src/main.rt) ---")
    print(export_rendeadan_scene(world))
    print("CAINE | listo. Siguiente paso: Adán traza con estas" +
          " constantes y CAINE fija la config de Abel por tile.")
