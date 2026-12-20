# MLP de CAINE: 6 -> 12 (ReLU) -> 8 (ReLU) -> 1 (sigmoide), entrenable en
# Mojo con mini-batch Adam + backpropagation. Gemela en espíritu de la red
# de Abel (abel.hpp), misma arquitectura conceptual serializada en texto.

from math import exp, sqrt
from collections import List

alias N_IN: Int = 6
alias N_H1: Int = 12
alias N_H2: Int = 8

alias D = Float64


fn sigmoid(z: D) -> D:
    let c = clamp(z, -30.0, 30.0)
    return 1.0 / (1.0 + exp(-c))


fn relu(z: D) -> D:
    return z if z > 0.0 else 0.0


# LCG compartido con noise.mojo: numeros reproducibles por semilla.
fn lcg_next(mut st: UInt64) -> D:
    st = (st * 1103515245 + 12345) % 2147483648
    return Float64(st) / 2147483648.0


struct Sample:
    var x: List[D]
    var y: D

    fn __init__(out self, x: List[D], y: D):
        self.x = x
        self.y = y


struct MLP:
    var w1: List[D]
    var b1: List[D]
    var w2: List[D]
    var b2: List[D]
    var w3: List[D]
    var b3: D
    var mw1: List[D]
    var vw1: List[D]
    var mw2: List[D]
    var vw2: List[D]
    var mw3: List[D]
    var vw3: List[D]

    fn __init__(out self, seed: UInt64 = 0xCA1E):
        self.w1 = List[D]()
        self.b1 = List[D]()
        self.w2 = List[D]()
        self.b2 = List[D]()
        self.w3 = List[D]()
        self.b3 = 0.0
        self.mw1 = List[D]()
        self.vw1 = List[D]()
        self.mw2 = List[D]()
        self.vw2 = List[D]()
        self.mw3 = List[D]()
        self.vw3 = List[D]()
        self.initialize(seed)

    fn initialize(mut self, seed: UInt64):
        var st = seed % 2147483648
        for _ in range(8):
            _ = lcg_next(st)
        for i in range(N_H1 * N_IN):
            self.w1.append((lcg_next(st) - 0.5) * 2.0 * sqrt(2.0 / N_IN))
            self.mw1.append(0.0)
            self.vw1.append(0.0)
        for _ in range(N_H1):
            self.b1.append(0.0)
        for i in range(N_H2 * N_H1):
            self.w2.append((lcg_next(st) - 0.5) * 2.0 * sqrt(2.0 / N_H1))
            self.mw2.append(0.0)
            self.vw2.append(0.0)
        for _ in range(N_H2):
            self.b2.append(0.0)
        for j in range(N_H2):
            self.w3.append((lcg_next(st) - 0.5) * 2.0 * sqrt(2.0 / N_H2))
            self.mw3.append(0.0)
            self.vw3.append(0.0)
        self.b3 = 0.0

    fn predict(self, x: List[D]) -> D:
        var a1 = List[D]()
        for i in range(N_H1):
            var z = self.b1[i]
            for j in range(N_IN):
                z += self.w1[i * N_IN + j] * x[j]
            a1.append(relu(z))
        var a2 = List[D]()
        for i in range(N_H2):
            var z = self.b2[i]
            for j in range(N_H1):
                z += self.w2[i * N_H1 + j] * a1[j]
            a2.append(relu(z))
        var z = self.b3
        for j in range(N_H2):
            z += self.w3[j] * a2[j]
        return sigmoid(z)

    # Mini-batch Adam. Igual que Abel: data debe ser pares reales
    # (features, error observado con referencia), nunca etiquetas inventadas.
    fn train(mut self, data: List[Sample], epochs: Int = 250, batch: Int = 64, lr: D = 0.002) -> D:
        if len(data) == 0:
            raise Error("Dataset vacio")
        let b1t = 0.9
        let b2t = 0.999
        let eps = 1e-8
        var t = 0
        var last_loss = 0.0
        for ep in range(epochs):
            var loss = 0.0
            var seen = 0
            var start = 0
            while start < len(data):
                let end = min(len(data), start + batch)
                var g1 = List[D]()
                var g2 = List[D]()
                var g3 = List[D]()
                for _ in range(N_H1 * N_IN):
                    g1.append(0.0)
                for _ in range(N_H2 * N_H1):
                    g2.append(0.0)
                for _ in range(N_H2):
                    g3.append(0.0)
                var gb3 = 0.0

                for k in range(start, end):
                    let s = data[k]
                    var z1 = List[D]()
                    var a1 = List[D]()
                    for i in range(N_H1):
                        var z = self.b1[i]
                        for j in range(N_IN):
                            z += self.w1[i * N_IN + j] * s.x[j]
                        z1.append(z)
                        a1.append(relu(z))
                    var z2 = List[D]()
                    var a2 = List[D]()
                    for i in range(N_H2):
                        var z = self.b2[i]
                        for j in range(N_H1):
                            z += self.w2[i * N_H1 + j] * a1[j]
                        z2.append(z)
                        a2.append(relu(z))
                    var z3 = self.b3
                    for j in range(N_H2):
                        z3 += self.w3[j] * a2[j]
                    let out = sigmoid(z3)
                    let e = out - s.y
                    loss += e * e
                    seen += 1

                    var dz = 2.0 * e * out * (1.0 - out)
                    gb3 += dz
                    for j in range(N_H2):
                        g3[j] += dz * a2[j]
                    for i in range(N_H2):
                        let da = dz * self.w3[i]
                        let dz2 = da if z2[i] > 0.0 else 0.0
                        for j in range(N_H1):
                            g2[i * N_H1 + j] += dz2 * a1[j]
                    for i in range(N_H1):
                        var da = 0.0
                        for j in range(N_H2):
                            da += (dz * self.w3[j]) * (1.0 if z2[j] > 0.0 else 0.0) * self.w2[j * N_H1 + i]
                        let dz1 = da if z1[i] > 0.0 else 0.0
                        for j in range(N_IN):
                            g1[i * N_IN + j] += dz1 * s.x[j]

                let inv = 1.0 / Float64(end - start)
                t += 1
                for i in range(N_H1 * N_IN):
                    let g = g1[i] * inv
                    self.mw1[i] = b1t * self.mw1[i] + (1 - b1t) * g
                    self.vw1[i] = b2t * self.vw1[i] + (1 - b2t) * g * g
                    let mh = self.mw1[i] / (1 - b1t ** t)
                    let vh = self.vw1[i] / (1 - b2t ** t)
                    self.w1[i] -= lr * mh / (sqrt(vh) + eps)
                for i in range(N_H2 * N_H1):
                    let g = g2[i] * inv
                    self.mw2[i] = b1t * self.mw2[i] + (1 - b1t) * g
                    self.vw2[i] = b2t * self.vw2[i] + (1 - b2t) * g * g
                    let mh = self.mw2[i] / (1 - b1t ** t)
                    let vh = self.vw2[i] / (1 - b2t ** t)
                    self.w2[i] -= lr * mh / (sqrt(vh) + eps)
                for i in range(N_H2):
                    let g = g3[i] * inv
                    self.mw3[i] = b1t * self.mw3[i] + (1 - b1t) * g
                    self.vw3[i] = b2t * self.vw3[i] + (1 - b2t) * g * g
                    let mh = self.mw3[i] / (1 - b1t ** t)
                    let vh = self.vw3[i] / (1 - b2t ** t)
                    self.w3[i] -= lr * mh / (sqrt(vh) + eps)
                self.b3 -= lr * gb3 * inv
                start = end
            last_loss = loss / Float64(seen)
        return last_loss

    fn save(self, path: String) raises:
        var f = open(path, "w")
        f.write("CAINE_MLP_V1\n")
        for v in self.w1:
            f.write(String(v) + " ")
        f.write("\n")
        for v in self.b1:
            f.write(String(v) + " ")
        f.write("\n")
        for v in self.w2:
            f.write(String(v) + " ")
        f.write("\n")
        for v in self.b2:
            f.write(String(v) + " ")
        f.write("\n")
        for v in self.w3:
            f.write(String(v) + " ")
        f.write("\n" + String(self.b3) + "\n")
        f.close()

    fn load(mut self, path: String) raises:
        var f = open(path, "r")
        let lines = f.read().split("\n")
        f.close()
        if len(lines) < 6 or lines[0] != "CAINE_MLP_V1":
            raise Error("Formato de modelo CAINE invalido")
        var rows = List[List[String]]()
        for li in range(1, 6):
            var toks = lines[li].split()
            rows.append(toks)
        if (len(rows[0]) != N_H1 * N_IN or len(rows[1]) != N_H1
                or len(rows[2]) != N_H2 * N_H1 or len(rows[3]) != N_H2
                or len(rows[4]) != N_H2 + 1):
            raise Error("Pesos incompletos")
        for i in range(N_H1 * N_IN):
            self.w1[i] = Float64(rows[0][i])
        for i in range(N_H1):
            self.b1[i] = Float64(rows[1][i])
        for i in range(N_H2 * N_H1):
            self.w2[i] = Float64(rows[2][i])
        for i in range(N_H2):
            self.b2[i] = Float64(rows[3][i])
        for i in range(N_H2):
            self.w3[i] = Float64(rows[4][i])
        self.b3 = Float64(rows[4][N_H2])
