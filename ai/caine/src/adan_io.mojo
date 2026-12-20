# Integración de CAINE con sus dos compañeros:
# 1. Exporta la escena generada como constantes SPHERES/LIGHT listas para
#    pegar en adan/src/main.rt (mismo formato que el prototipo).
# 2. Emite las configs de Abel por tile (JSON simple) para el puente del motor.

from collections import List
from manager import WorldManager
from world import World


fn fmt6(v: Float64) -> String:
    # 6 decimales, suficiente para las constantes f64 de main.rt
    return String(v)  # el formateo fino se deja al puente


fn export_rendeadan_scene(world: World) -> String:
    var out = String("// Generado por CAINE (seed=" + String(world.seed) + ")\n")
    out += "const SPHERES: [[f64; 4]; " + String(len(world.spheres)) + "] = [\n"
    for s in world.spheres:
        out += ("    [" + fmt6(s.x) + ", " + fmt6(s.y) + ", " + fmt6(s.z)
                + ", " + fmt6(s.r) + "],\n")
    out += "];\n"
    out += ("const LIGHT: [f64; 3] = [" + fmt6(world.light[0]) + ", "
            + fmt6(world.light[1]) + ", " + fmt6(world.light[2]) + "];\n")
    return out


fn export_abel_configs(mgr: WorldManager, path: String) raises:
    # JSON con la config de Abel por tile; el puente del motor la consume
    # despues de que CAINE calcula las prioridades de la vista previa.
    var f = open(path, "w")
    f.write("{\"engine\": \"caine-abel-bridge\", \"tiles\": [\n")
    # Nota: las prioridades reales se calculan en main.mojo con la preview;
    # aqui se escribe el esqueleto del contrato.
    f.write("]}\n")
    f.close()
