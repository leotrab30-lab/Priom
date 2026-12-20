#!/usr/bin/env python3
# Entrenador offline de la MLP de CAINE, al estilo de tools/train.py de
# Adán: entrena en numpy con escenas sinteticas generadas por el
# prototipo y pega los pesos impresos en MLP.initialize (src/mlp.mojo).
# Uso: python3 train_caine.py > pesos.txt

import numpy as np

N_IN, N_H1, N_H2 = 6, 12, 8
rng = np.random.default_rng(20261220)


def synthetic_scene(seed):
    r = np.random.default_rng(seed)
    n_obj = r.integers(0, 9)
    density = n_obj / 8.0
    amp = r.uniform(0.2, 1.4)
    lum = r.uniform(0.2, 0.8, size=(16, 16))
    # borde sintetico proporcional a objetos y amplitud
    lum += density * 0.3 * np.sign(np.sin(lum * 40))
    feats = np.array([
        np.abs(np.diff(lum, axis=0)).mean(),
        lum.var(),
        0.5,
        density,
        amp / 1.4,
        0.3,
    ])
    # etiqueta: error que CAINE deberia anticipar en esa region
    target = np.clip((density * 0.5 + amp * 0.2 + feats[0]) * 1.2, 0, 1)
    return feats, target


def main():
    X, Y = [], []
    for s in range(180):
        x, y = synthetic_scene(s)
        X.append(x)
        Y.append(y)
    X = np.array(X)
    Y = np.array(Y)

    # MLP 6->12->8->1 con Adam (equivalente a src/mlp.mojo)
    w1 = rng.normal(0, np.sqrt(2 / N_IN), (N_H1, N_IN))
    b1 = np.zeros(N_H1)
    w2 = rng.normal(0, np.sqrt(2 / N_H1), (N_H2, N_H1))
    b2 = np.zeros(N_H2)
    w3 = rng.normal(0, np.sqrt(2 / N_H2), N_H2)
    b3 = 0.0
    mw = [np.zeros_like(w1), np.zeros_like(w2), np.zeros_like(w3)]
    vw = [np.zeros_like(w1), np.zeros_like(w2), np.zeros_like(w3)]

    def sigmoid(z):
        return 1 / (1 + np.exp(-np.clip(z, -30, 30)))

    for ep in range(300):
        idx = rng.permutation(len(X))
        for start in range(0, len(X), 64):
            batch = idx[start:start + 64]
            xb, yb = X[batch], Y[batch]
            z1 = xb @ w1.T + b1
            a1 = np.maximum(0, z1)
            z2 = a1 @ w2.T + b2
            a2 = np.maximum(0, z2)
            out = sigmoid(a2 @ w3 + b3)
            err = out - yb
            dz = 2 * err * out * (1 - out) / len(batch)
            g3 = a2.T @ dz
            gb3 = dz.sum()
            da2 = dz[:, None] * w3[None, :]
            dz2 = da2 * (z2 > 0)
            g2 = dz2.T @ a1
            gb2 = dz2.sum(0)
            da1 = dz2 @ w2
            dz1 = da1 * (z1 > 0)
            g1 = dz1.T @ xb
            gb1 = dz1.sum(0)
            t = ep + 1
            for i, (g, w) in enumerate([(g1, w1), (g2, w2), (g3, w3)]):
                mw[i] = 0.9 * mw[i] + 0.1 * g
                vw[i] = 0.999 * vw[i] + 0.001 * g * g
                w -= 0.002 * (mw[i] / (1 - 0.9 ** t)) / (np.sqrt(vw[i] / (1 - 0.999 ** t)) + 1e-8)
            b3 -= 0.002 * gb3
    loss = float(np.mean((sigmoid(np.maximum(0, np.maximum(0, X @ w1.T + b1) @ w2.T + b2) @ w3 + b3) - Y) ** 2))
    print(f"# MSE final: {loss:.6f}")
    print(f"# Pegar en MLP.initialize (src/mlp.mojo), reemplazando los append aleatorios:")
    print(f"W1 = {w1.flatten().tolist()}")
    print(f"B1 = {b1.tolist()}")
    print(f"W2 = {w2.flatten().tolist()}")
    print(f"B2 = {b2.tolist()}")
    print(f"W3 = {w3.tolist()}")
    print(f"B3 = {b3}")


if __name__ == "__main__":
    main()
