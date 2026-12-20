"use strict";
(() => {
  // src/math.ts
  var Vec2 = class _Vec2 {
    constructor(x = 0, y = 0) {
      this.x = x;
      this.y = y;
    }
    set(x, y) {
      this.x = x;
      this.y = y;
      return this;
    }
    clone() {
      return new _Vec2(this.x, this.y);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      return this;
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      return this;
    }
    scale(s) {
      this.x *= s;
      this.y *= s;
      return this;
    }
    dot(v) {
      return this.x * v.x + this.y * v.y;
    }
    length() {
      return Math.hypot(this.x, this.y);
    }
    normalize() {
      const l = this.length() || 1;
      this.x /= l;
      this.y /= l;
      return this;
    }
  };
  var Vec3 = class _Vec3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    clone() {
      return new _Vec3(this.x, this.y, this.z);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      return this;
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      this.z += v.z;
      return this;
    }
    addScaled(v, s) {
      this.x += v.x * s;
      this.y += v.y * s;
      this.z += v.z * s;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      this.z -= v.z;
      return this;
    }
    scale(s) {
      this.x *= s;
      this.y *= s;
      this.z *= s;
      return this;
    }
    mul(s) {
      return this.scale(s);
    }
    dot(v) {
      return this.x * v.x + this.y * v.y + this.z * v.z;
    }
    cross(v) {
      const x = this.y * v.z - this.z * v.y, y = this.z * v.x - this.x * v.z, z = this.x * v.y - this.y * v.x;
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    length() {
      return Math.hypot(this.x, this.y, this.z);
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y + this.z * this.z;
    }
    normalize() {
      const l = this.length() || 1;
      this.x /= l;
      this.y /= l;
      this.z /= l;
      return this;
    }
    distanceTo(v) {
      return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
    }
    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      this.z += (v.z - this.z) * t;
      return this;
    }
    applyQuaternion(q) {
      const x = this.x, y = this.y, z = this.z;
      const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z;
      const iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
      this.x = ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y;
      this.y = iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z;
      this.z = iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x;
      return this;
    }
    static sub(a, b) {
      return new _Vec3(a.x - b.x, a.y - b.y, a.z - b.z);
    }
    static cross(a, b) {
      return new _Vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
    }
  };
  var Quat = class _Quat {
    constructor(x = 0, y = 0, z = 0, w = 1) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
    }
    set(x, y, z, w) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
      return this;
    }
    clone() {
      return new _Quat(this.x, this.y, this.z, this.w);
    }
    copy(q) {
      this.x = q.x;
      this.y = q.y;
      this.z = q.z;
      this.w = q.w;
      return this;
    }
    identity() {
      this.x = this.y = this.z = 0;
      this.w = 1;
      return this;
    }
    setFromAxisAngle(axis, angle) {
      const s = Math.sin(angle / 2);
      this.x = axis.x * s;
      this.y = axis.y * s;
      this.z = axis.z * s;
      this.w = Math.cos(angle / 2);
      return this;
    }
    setFromEuler(x, y, z) {
      const qx = new _Quat().setFromAxisAngle(new Vec3(1, 0, 0), x);
      const qy = new _Quat().setFromAxisAngle(new Vec3(0, 1, 0), y);
      const qz = new _Quat().setFromAxisAngle(new Vec3(0, 0, 1), z);
      return this.copy(qy).multiply(qx).multiply(qz);
    }
    multiply(q) {
      const ax = this.x, ay = this.y, az = this.z, aw = this.w;
      this.x = aw * q.x + ax * q.w + ay * q.z - az * q.y;
      this.y = aw * q.y - ax * q.z + ay * q.w + az * q.x;
      this.z = aw * q.z + ax * q.y - ay * q.x + az * q.w;
      this.w = aw * q.w - ax * q.x - ay * q.y - az * q.z;
      return this;
    }
    normalize() {
      const l = Math.hypot(this.x, this.y, this.z, this.w) || 1;
      this.x /= l;
      this.y /= l;
      this.z /= l;
      this.w /= l;
      return this;
    }
    setFromRotationMat4(m) {
      const e = m.e, m11 = e[0], m12 = e[4], m13 = e[8], m21 = e[1], m22 = e[5], m23 = e[9], m31 = e[2], m32 = e[6], m33 = e[10], trace = m11 + m22 + m33;
      if (trace > 0) {
        const s = 0.5 / Math.sqrt(trace + 1);
        this.w = 0.25 / s;
        this.x = (m32 - m23) * s;
        this.y = (m13 - m31) * s;
        this.z = (m21 - m12) * s;
      } else if (m11 > m22 && m11 > m33) {
        const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
        this.w = (m32 - m23) / s;
        this.x = 0.25 * s;
        this.y = (m12 + m21) / s;
        this.z = (m13 + m31) / s;
      } else if (m22 > m33) {
        const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
        this.w = (m13 - m31) / s;
        this.x = (m12 + m21) / s;
        this.y = 0.25 * s;
        this.z = (m23 + m32) / s;
      } else {
        const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
        this.w = (m21 - m12) / s;
        this.x = (m13 + m31) / s;
        this.y = (m23 + m32) / s;
        this.z = 0.25 * s;
      }
      return this.normalize();
    }
  };
  var Mat4 = class _Mat4 {
    e = new Float32Array(16);
    constructor() {
      this.identity();
    }
    identity() {
      this.e.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      return this;
    }
    clone() {
      const m = new _Mat4();
      m.e.set(this.e);
      return m;
    }
    copy(m) {
      this.e.set(m.e);
      return this;
    }
    multiply(m) {
      const a = this.e, b = m.e, o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
      this.e.set(o);
      return this;
    }
    compose(p, q, s) {
      const x = q.x, y = q.y, z = q.z, w = q.w;
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
      const wx = w * x2, wy = w * y2, wz = w * z2;
      this.e.set([
        (1 - (yy + zz)) * s.x,
        (xy + wz) * s.x,
        (xz - wy) * s.x,
        0,
        (xy - wz) * s.y,
        (1 - (xx + zz)) * s.y,
        (yz + wx) * s.y,
        0,
        (xz + wy) * s.z,
        (yz - wx) * s.z,
        (1 - (xx + yy)) * s.z,
        0,
        p.x,
        p.y,
        p.z,
        1
      ]);
      return this;
    }
    makePerspective(fovDeg, aspect, near, far) {
      const f = 1 / Math.tan(fovDeg * Math.PI / 360), nf = 1 / (near - far);
      this.e.set([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
      return this;
    }
    makeOrthographic(l, r, b, t, n, f) {
      this.e.set([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
      return this;
    }
    lookAt(eye, target, up) {
      const z = Vec3.sub(eye, target).normalize();
      const x = Vec3.cross(up, z).normalize();
      const y = Vec3.cross(z, x);
      this.e.set([x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, eye.x, eye.y, eye.z, 1]);
      return this;
    }
    invert() {
      const a = [];
      for (let r = 0; r < 4; r++) {
        a.push([
          this.e[r],
          this.e[4 + r],
          this.e[8 + r],
          this.e[12 + r],
          r === 0 ? 1 : 0,
          r === 1 ? 1 : 0,
          r === 2 ? 1 : 0,
          r === 3 ? 1 : 0
        ]);
      }
      for (let c = 0; c < 4; c++) {
        let piv = c;
        for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[piv][c])) piv = r;
        if (Math.abs(a[piv][c]) < 1e-12) return this.identity();
        [a[c], a[piv]] = [a[piv], a[c]];
        const d = a[c][c];
        for (let j = 0; j < 8; j++) a[c][j] /= d;
        for (let r = 0; r < 4; r++) {
          if (r === c) continue;
          const f = a[r][c];
          for (let j = 0; j < 8; j++) a[r][j] -= f * a[c][j];
        }
      }
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) this.e[c * 4 + r] = a[r][4 + c];
      return this;
    }
    getNormalMatrix(m) {
      return this.copy(m).invert().transpose();
    }
    transpose() {
      const a = Float32Array.from(this.e);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) this.e[c * 4 + r] = a[r * 4 + c];
      return this;
    }
  };
  var Color = class _Color {
    constructor(r = 1, g = 1, b = 1) {
      this.r = r;
      this.g = g;
      this.b = b;
    }
    setRGB(r, g, b) {
      this.r = r;
      this.g = g;
      this.b = b;
      return this;
    }
    clone() {
      return new _Color(this.r, this.g, this.b);
    }
    copy(c) {
      this.r = c.r;
      this.g = c.g;
      this.b = c.b;
      return this;
    }
    lerp(c, t) {
      this.r += (c.r - this.r) * t;
      this.g += (c.g - this.g) * t;
      this.b += (c.b - this.b) * t;
      return this;
    }
  };
  var AABB = class {
    min = new Vec3(Infinity, Infinity, Infinity);
    max = new Vec3(-Infinity, -Infinity, -Infinity);
    expandByPoint(p) {
      this.min.x = Math.min(this.min.x, p.x);
      this.min.y = Math.min(this.min.y, p.y);
      this.min.z = Math.min(this.min.z, p.z);
      this.max.x = Math.max(this.max.x, p.x);
      this.max.y = Math.max(this.max.y, p.y);
      this.max.z = Math.max(this.max.z, p.z);
      return this;
    }
    containsPoint(p) {
      return p.x >= this.min.x && p.x <= this.max.x && p.y >= this.min.y && p.y <= this.max.y && p.z >= this.min.z && p.z <= this.max.z;
    }
    center(out = new Vec3()) {
      return out.set((this.min.x + this.max.x) / 2, (this.min.y + this.max.y) / 2, (this.min.z + this.max.z) / 2);
    }
  };
  function registerPriomMath() {
    const g = globalThis;
    if (!g.PriomMath) g.PriomMath = { Vec2, Vec3, Quat, Mat4, Color, AABB };
    return g.PriomMath;
  }

  // src/renderer/pure.ts
  function halton(index, base) {
    let f = 1, r = 0, i = index;
    while (i > 0) {
      f /= base;
      r += f * (i % base);
      i = Math.floor(i / base);
    }
    return r;
  }
  var ResolutionGovernor = class {
    scale;
    ema = null;
    cooldown = 0;
    minScale;
    maxScale;
    targetMs;
    constructor(opts = {}) {
      this.minScale = opts.minScale ?? 0.5;
      this.maxScale = opts.maxScale ?? 1;
      this.targetMs = opts.targetMs ?? 16.7;
      this.scale = Math.min(this.maxScale, Math.max(this.minScale, opts.initialScale ?? 1));
    }
    update(frameMs) {
      if (!isFinite(frameMs) || frameMs <= 0) return this.scale;
      this.ema = this.ema === null ? frameMs : this.ema * 0.92 + frameMs * 0.08;
      if (this.cooldown > 0) {
        this.cooldown--;
        return this.scale;
      }
      const e = this.ema;
      if (e > this.targetMs * 1.15 && this.scale > this.minScale) {
        const ratio = Math.sqrt(this.targetMs / e);
        this.scale = Math.max(this.minScale, this.scale * Math.max(0.8, Math.min(0.97, ratio)));
        this.cooldown = 20;
      } else if (e < this.targetMs * 0.62 && this.scale < this.maxScale) {
        this.scale = Math.min(this.maxScale, this.scale * 1.05);
        this.cooldown = 45;
      }
      return this.scale;
    }
  };
  function decomposeMatrixRows(m) {
    const c0 = [m[0], m[4], m[8]], c1 = [m[1], m[5], m[9]], c2 = [m[2], m[6], m[10]];
    const len = (v) => Math.hypot(v[0], v[1], v[2]);
    let sx = len(c0), sy = len(c1), sz = len(c2);
    const det = c0[0] * (c1[1] * c2[2] - c1[2] * c2[1]) - c0[1] * (c1[0] * c2[2] - c1[2] * c2[0]) + c0[2] * (c1[0] * c2[1] - c1[1] * c2[0]);
    if (det < 0) sx = -sx;
    const r = [
      [c0[0] / (sx || 1), c1[0] / (sy || 1), c2[0] / (sz || 1)],
      [c0[1] / (sx || 1), c1[1] / (sy || 1), c2[1] / (sz || 1)],
      [c0[2] / (sx || 1), c1[2] / (sy || 1), c2[2] / (sz || 1)]
    ];
    const tr = r[0][0] + r[1][1] + r[2][2];
    let x = 0, y = 0, z = 0, w = 1;
    if (tr > 0) {
      const s = Math.sqrt(tr + 1) * 2;
      w = 0.25 * s;
      x = (r[2][1] - r[1][2]) / s;
      y = (r[0][2] - r[2][0]) / s;
      z = (r[1][0] - r[0][1]) / s;
    } else if (r[0][0] > r[1][1] && r[0][0] > r[2][2]) {
      const s = Math.sqrt(1 + r[0][0] - r[1][1] - r[2][2]) * 2;
      w = (r[2][1] - r[1][2]) / s;
      x = 0.25 * s;
      y = (r[0][1] + r[1][0]) / s;
      z = (r[0][2] + r[2][0]) / s;
    } else if (r[1][1] > r[2][2]) {
      const s = Math.sqrt(1 + r[1][1] - r[0][0] - r[2][2]) * 2;
      w = (r[0][2] - r[2][0]) / s;
      x = (r[0][1] + r[1][0]) / s;
      y = 0.25 * s;
      z = (r[1][2] + r[2][1]) / s;
    } else {
      const s = Math.sqrt(1 + r[2][2] - r[0][0] - r[1][1]) * 2;
      w = (r[1][0] - r[0][1]) / s;
      x = (r[0][2] + r[2][0]) / s;
      y = (r[1][2] + r[2][1]) / s;
      z = 0.25 * s;
    }
    const ql = Math.hypot(x, y, z, w) || 1;
    return { position: [m[3], m[7], m[11]], quaternion: [x / ql, y / ql, z / ql, w / ql], scale: [sx, sy, sz] };
  }
  function convertInstancesToCanonical(data, count, maxInstances) {
    const out = new Float32Array(count * 16);
    if (count <= 0 || maxInstances <= 0) return out;
    const stride = Math.round(data.length / maxInstances);
    if (stride === 14) {
      for (let i = 0; i < count; i++) {
        const s = i * 14, d = i * 16;
        out[d] = data[s];
        out[d + 1] = data[s + 1];
        out[d + 2] = data[s + 2];
        out[d + 3] = data[s + 13];
        out[d + 4] = data[s + 3];
        out[d + 5] = data[s + 4];
        out[d + 6] = data[s + 5];
        out[d + 7] = data[s + 6];
        out[d + 8] = data[s + 7];
        out[d + 9] = data[s + 8];
        out[d + 10] = data[s + 9];
        out[d + 11] = 0;
        out[d + 12] = data[s + 10];
        out[d + 13] = data[s + 11];
        out[d + 14] = data[s + 12];
        out[d + 15] = 1;
      }
    } else if (stride === 16) {
      for (let i = 0; i < count; i++) {
        const s = i * 16, d = i * 16;
        const dec = decomposeMatrixRows(data.subarray(s, s + 12));
        out[d] = dec.position[0];
        out[d + 1] = dec.position[1];
        out[d + 2] = dec.position[2];
        out[d + 3] = data[s + 15];
        out[d + 4] = dec.quaternion[0];
        out[d + 5] = dec.quaternion[1];
        out[d + 6] = dec.quaternion[2];
        out[d + 7] = dec.quaternion[3];
        out[d + 8] = dec.scale[0];
        out[d + 9] = dec.scale[1];
        out[d + 10] = dec.scale[2];
        out[d + 11] = 0;
        out[d + 12] = data[s + 12];
        out[d + 13] = data[s + 13];
        out[d + 14] = data[s + 14];
        out[d + 15] = 1;
      }
    } else {
      throw new Error(`PriomGL: layout de instancias no reconocido (stride=${stride}, esperado 14 o 16)`);
    }
    return out;
  }
  function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }
  function mat4Multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function mat4Invert(m) {
    const a = Array.from(m);
    const inv = new Float32Array(16);
    inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15] + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
    inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15] - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
    inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15] + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
    inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14] - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
    inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15] - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
    inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15] + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
    inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15] - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
    inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14] + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
    inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15] + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
    inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15] - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
    inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15] + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
    inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[1] * a[14] - a[4] * a[2] * a[13] - a[12] * a[1] * a[6] + a[12] * a[2] * a[5];
    inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11] - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
    inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11] + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
    inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11] - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
    inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
    let det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12];
    det = det === 0 ? 0 : 1 / det;
    for (let i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }
  function mat4Compose(px, py, pz, qx, qy, qz, qw, sx, sy, sz) {
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2, wx = qw * x2, wy = qw * y2, wz = qw * z2;
    const m = new Float32Array(16);
    m[0] = (1 - (yy + zz)) * sx;
    m[1] = (xy + wz) * sx;
    m[2] = (xz - wy) * sx;
    m[3] = 0;
    m[4] = (xy - wz) * sy;
    m[5] = (1 - (xx + zz)) * sy;
    m[6] = (yz + wx) * sy;
    m[7] = 0;
    m[8] = (xz + wy) * sz;
    m[9] = (yz - wx) * sz;
    m[10] = (1 - (xx + yy)) * sz;
    m[11] = 0;
    m[12] = px;
    m[13] = py;
    m[14] = pz;
    m[15] = 1;
    return m;
  }
  function frustumPlanes(vp) {
    const rows = [
      [vp[3] + vp[0], vp[7] + vp[4], vp[11] + vp[8], vp[15] + vp[12]],
      [vp[3] - vp[0], vp[7] - vp[4], vp[11] - vp[8], vp[15] - vp[12]],
      [vp[3] + vp[1], vp[7] + vp[5], vp[11] + vp[9], vp[15] + vp[13]],
      [vp[3] - vp[1], vp[7] - vp[5], vp[11] - vp[9], vp[15] - vp[13]],
      [vp[3] + vp[2], vp[7] + vp[6], vp[11] + vp[10], vp[15] + vp[14]],
      [vp[3] - vp[2], vp[7] - vp[6], vp[11] - vp[10], vp[15] - vp[14]]
    ];
    const out = new Float32Array(24);
    rows.forEach((r, i) => {
      const l = Math.hypot(r[0], r[1], r[2]) || 1;
      out.set([r[0] / l, r[1] / l, r[2] / l, r[3] / l], i * 4);
    });
    return out;
  }

  // src/renderer/core.ts
  function vec3(x = 0, y = 0, z = 0) {
    const PM = globalThis.PriomMath;
    if (PM?.Vec3) return new PM.Vec3(x, y, z);
    return { x, y, z, set(a, b, c) {
      this.x = a;
      this.y = b;
      this.z = c;
      return this;
    }, clone() {
      return vec3(this.x, this.y, this.z);
    } };
  }
  function quat() {
    const PM = globalThis.PriomMath;
    if (PM?.Quat) return new PM.Quat(0, 0, 0, 1);
    return { x: 0, y: 0, z: 0, w: 1, setFromAxisAngle(ax, ang) {
      const s = Math.sin(ang / 2);
      this.x = ax.x * s;
      this.y = ax.y * s;
      this.z = ax.z * s;
      this.w = Math.cos(ang / 2);
      return this;
    } };
  }
  function color(r = 1, g = 1, b = 1) {
    const PM = globalThis.PriomMath;
    if (PM?.Color) return new PM.Color(r, g, b);
    return { r, g, b, setRGB(a, b2, c) {
      this.r = a;
      this.g = b2;
      this.b = c;
      return this;
    }, clone() {
      return color(this.r, this.g, this.b);
    } };
  }
  var nextId = 1;
  var Geometry = class _Geometry {
    id = nextId++;
    attributes = {};
    indices = null;
    _version = 0;
    userData = {};
    setAttribute(name, data, size) {
      this.attributes[name] = { data: data instanceof Float32Array ? data : new Float32Array(data), size };
      this._version++;
      return this;
    }
    getAttribute(name) {
      return this.attributes[name];
    }
    setIndex(index) {
      this.indices = index == null ? null : index instanceof Uint32Array ? index : new Uint32Array(index);
      this._version++;
      return this;
    }
    get vertexCount() {
      const p = this.attributes.position;
      return p ? Math.floor(p.data.length / p.size) : 0;
    }
    get indexCount() {
      return this.indices ? this.indices.length : this.vertexCount;
    }
    computeNormals() {
      const pos = this.attributes.position;
      if (!pos) return this;
      const n = this.vertexCount;
      const normals = new Float32Array(n * 3);
      const idx = this.indices;
      const triCount = Math.floor((idx ? idx.length : n) / 3);
      const p = pos.data;
      for (let t = 0; t < triCount; t++) {
        const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
        const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
        const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
        const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const i of [a, b, c]) {
          normals[i * 3] += nx;
          normals[i * 3 + 1] += ny;
          normals[i * 3 + 2] += nz;
        }
      }
      for (let i = 0; i < n; i++) {
        const l = Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1;
        normals[i * 3] /= l;
        normals[i * 3 + 1] /= l;
        normals[i * 3 + 2] /= l;
      }
      this.setAttribute("normal", normals, 3);
      return this;
    }
    toFlatShaded() {
      const pos = this.attributes.position;
      if (!pos) return this;
      const idx = this.indices;
      const triCount = Math.floor((idx ? idx.length : this.vertexCount) / 3);
      const out = new _Geometry();
      for (const [name, attr] of Object.entries(this.attributes)) {
        if (name === "normal") continue;
        const data = new Float32Array(triCount * 3 * attr.size);
        for (let t = 0; t < triCount * 3; t++) {
          const src = idx ? idx[t] : t;
          data.set(attr.data.subarray(src * attr.size, src * attr.size + attr.size), t * attr.size);
        }
        out.setAttribute(name, data, attr.size);
      }
      out.computeNormals();
      return out;
    }
    boundingSphere() {
      const pos = this.attributes.position;
      if (!pos) return { center: [0, 0, 0], radius: 1 };
      let minX = 1e9, minY = 1e9, minZ = 1e9, maxX = -1e9, maxY = -1e9, maxZ = -1e9;
      const d = pos.data;
      for (let i = 0; i < d.length; i += pos.size) {
        minX = Math.min(minX, d[i]);
        maxX = Math.max(maxX, d[i]);
        minY = Math.min(minY, d[i + 1]);
        maxY = Math.max(maxY, d[i + 1]);
        minZ = Math.min(minZ, d[i + 2]);
        maxZ = Math.max(maxZ, d[i + 2]);
      }
      const c = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];
      return { center: c, radius: Math.max(1e-3, Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2) };
    }
  };
  function buildGeometry(positions, normals, uvs, indices) {
    const g = new Geometry();
    g.setAttribute("position", new Float32Array(positions), 3);
    g.setAttribute("normal", new Float32Array(normals), 3);
    g.setAttribute("uv", new Float32Array(uvs), 2);
    const n = positions.length / 3;
    g.setAttribute("color", new Float32Array(n * 3).fill(1), 3);
    g.setIndex(new Uint32Array(indices));
    return g;
  }
  var Primitives = {
    plane(width = 1, height = 1, segX = 1, segY = 1) {
      const pos = [], nor = [], uv = [], idx = [];
      for (let j = 0; j <= segY; j++) for (let i = 0; i <= segX; i++) {
        pos.push((i / segX - 0.5) * width, 0, (j / segY - 0.5) * height);
        nor.push(0, 1, 0);
        uv.push(i / segX, j / segY);
      }
      for (let j = 0; j < segY; j++) for (let i = 0; i < segX; i++) {
        const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      return buildGeometry(pos, nor, uv, idx);
    },
    box(w = 1, h = 1, d = 1) {
      const faces = [
        [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
        [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
        [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
        [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
        [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
        [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]
      ];
      const pos = [], nor = [], uv = [], idx = [];
      faces.forEach(([n, verts], f) => {
        verts.forEach((v, i) => {
          pos.push(v[0] * w / 2, v[1] * h / 2, v[2] * d / 2);
          nor.push(n[0], n[1], n[2]);
          uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0);
        });
        const a = f * 4;
        idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
      });
      return buildGeometry(pos, nor, uv, idx);
    },
    sphere(radius = 1, widthSeg = 24, heightSeg = 16) {
      const pos = [], nor = [], uv = [], idx = [];
      for (let j = 0; j <= heightSeg; j++) {
        const v = j / heightSeg, phi = v * Math.PI;
        for (let i = 0; i <= widthSeg; i++) {
          const u = i / widthSeg, theta = u * Math.PI * 2;
          const x = -radius * Math.cos(theta) * Math.sin(phi);
          const y = radius * Math.cos(phi);
          const z = radius * Math.sin(theta) * Math.sin(phi);
          pos.push(x, y, z);
          const l = Math.hypot(x, y, z) || 1;
          nor.push(x / l, y / l, z / l);
          uv.push(u, 1 - v);
        }
      }
      for (let j = 0; j < heightSeg; j++) for (let i = 0; i < widthSeg; i++) {
        const a = j * (widthSeg + 1) + i, b = a + widthSeg + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      return buildGeometry(pos, nor, uv, idx);
    },
    cylinder(rTop = 0.5, rBottom = 0.5, height = 1, seg = 16) {
      const pos = [], nor = [], uv = [], idx = [];
      const slope = (rBottom - rTop) / height;
      for (let j = 0; j <= 1; j++) {
        const r = j === 0 ? rBottom : rTop, y = (j - 0.5) * height;
        for (let i = 0; i <= seg; i++) {
          const t = i / seg * Math.PI * 2, cx = Math.cos(t), sz = Math.sin(t);
          pos.push(cx * r, y, sz * r);
          const l = Math.hypot(cx, slope, sz);
          nor.push(cx / l, slope / l, sz / l);
          uv.push(i / seg, j);
        }
      }
      for (let i = 0; i < seg; i++) {
        const a = i, b = i + seg + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const addCap = (y, r, ny) => {
        const base = pos.length / 3;
        pos.push(0, y, 0);
        nor.push(0, ny, 0);
        uv.push(0.5, 0.5);
        for (let i = 0; i <= seg; i++) {
          const t = i / seg * Math.PI * 2;
          pos.push(Math.cos(t) * r, y, Math.sin(t) * r);
          nor.push(0, ny, 0);
          uv.push(0.5 + Math.cos(t) * 0.5, 0.5 + Math.sin(t) * 0.5);
        }
        for (let i = 0; i < seg; i++) {
          if (ny > 0) idx.push(base, base + 1 + i + 1, base + 1 + i);
          else idx.push(base, base + 1 + i, base + 1 + i + 1);
        }
      };
      addCap(height / 2, rTop, 1);
      addCap(-height / 2, rBottom, -1);
      return buildGeometry(pos, nor, uv, idx);
    },
    cone(radius = 0.5, height = 1, seg = 16) {
      return Primitives.cylinder(1e-4, radius, height, seg);
    }
  };
  var TEXTURE_FAMILIES = [
    "soil",
    "grass",
    "leaf",
    "bark",
    "rock",
    "fur",
    "water",
    "sand",
    "wood",
    "stonewall",
    "cobble",
    "brick",
    "metal",
    "marble",
    "oakcard",
    "birchcard",
    "pinecard",
    "grasscard"
  ];
  var ALPHA_CARD_FAMILIES = /* @__PURE__ */ new Set(["oakcard", "birchcard", "pinecard", "grasscard"]);
  var Material = class _Material {
    id = nextId++;
    albedo;
    metallic;
    roughness;
    ao;
    albedoMap = null;
    normalMap = null;
    roughnessMap = null;
    metallicMap = null;
    aoMap = null;
    transparent;
    opacity;
    side;
    shader;
    natureType;
    textureFamily;
    clearcoat;
    clearcoatRoughness;
    sheen;
    sheenColor;
    subsurface;
    emissive;
    emissiveIntensity;
    transmission;
    ior;
    normalStrength;
    detailScale;
    wetnessResponse;
    windStrength;
    vertexColors;
    alphaTest;
    translucency;
    userData = {};
    constructor(opts = {}) {
      this.albedo = opts.albedo ?? color(1, 1, 1);
      this.metallic = opts.metallic ?? 0;
      this.roughness = opts.roughness ?? 0.7;
      this.ao = opts.ao ?? 1;
      this.albedoMap = opts.albedoMap ?? null;
      this.normalMap = opts.normalMap ?? null;
      this.roughnessMap = opts.roughnessMap ?? null;
      this.metallicMap = opts.metallicMap ?? null;
      this.aoMap = opts.aoMap ?? null;
      this.transparent = opts.transparent ?? false;
      this.opacity = opts.opacity ?? 1;
      this.side = opts.side ?? "front";
      this.shader = opts.shader ?? "pbr";
      this.natureType = opts.natureType;
      this.textureFamily = opts.textureFamily;
      this.clearcoat = opts.clearcoat ?? 0;
      this.clearcoatRoughness = opts.clearcoatRoughness ?? 0.1;
      this.sheen = opts.sheen ?? 0;
      this.sheenColor = opts.sheenColor ?? color(1, 1, 1);
      this.subsurface = opts.subsurface ?? 0;
      this.emissive = opts.emissive ?? color(0, 0, 0);
      this.emissiveIntensity = opts.emissiveIntensity ?? 1;
      this.transmission = opts.transmission ?? 0;
      this.ior = opts.ior ?? 1.5;
      this.normalStrength = opts.normalStrength ?? 1;
      this.detailScale = opts.detailScale ?? 1;
      this.wetnessResponse = opts.wetnessResponse ?? 0;
      this.windStrength = opts.windStrength ?? 0;
      this.vertexColors = opts.vertexColors ?? true;
      this.alphaTest = opts.alphaTest ?? 0;
      this.translucency = opts.translucency ?? 0;
    }
    clone() {
      const m = new _Material(this);
      m.albedo = color(this.albedo.r, this.albedo.g, this.albedo.b);
      m.emissive = color(this.emissive.r, this.emissive.g, this.emissive.b);
      m.sheenColor = color(this.sheenColor.r, this.sheenColor.g, this.sheenColor.b);
      return m;
    }
  };
  var AdvancedMaterial = class extends Material {
    baseRoughness;
    baseAlbedo;
    constructor(opts = {}) {
      super(opts);
      this.baseRoughness = this.roughness;
      this.baseAlbedo = color(this.albedo.r, this.albedo.g, this.albedo.b);
    }
    wet(amount) {
      const a = Math.min(1, Math.max(0, amount)) * (this.wetnessResponse || 1);
      this.roughness = this.baseRoughness * (1 - 0.75 * a);
      const dark = 1 - 0.35 * a;
      this.albedo = color(this.baseAlbedo.r * dark, this.baseAlbedo.g * dark, this.baseAlbedo.b * dark);
      this.clearcoat = Math.max(this.clearcoat, a * 0.8);
      return this;
    }
  };
  function adv(opts) {
    return new AdvancedMaterial(opts);
  }
  var AdvancedMaterials = {
    skin: () => adv({ albedo: color(0.76, 0.55, 0.44), roughness: 0.55, subsurface: 0.6, sheen: 0.2 }),
    fur: () => adv({ albedo: color(0.45, 0.36, 0.28), roughness: 0.95, sheen: 0.7, textureFamily: "fur" }),
    wetStone: () => adv({ albedo: color(0.32, 0.34, 0.36), roughness: 0.35, clearcoat: 0.7, textureFamily: "rock", wetnessResponse: 1 }),
    soil: () => adv({ albedo: color(0.36, 0.27, 0.18), roughness: 1, textureFamily: "soil", wetnessResponse: 0.8 }),
    leaf: () => adv({ albedo: color(0.22, 0.45, 0.18), roughness: 0.8, subsurface: 0.5, textureFamily: "leaf", windStrength: 0.4 }),
    snow: () => adv({ albedo: color(0.92, 0.95, 1), roughness: 0.55, sheen: 0.4, subsurface: 0.3 }),
    glass: () => adv({ albedo: color(0.9, 0.97, 1), roughness: 0.05, metallic: 0, transparent: true, opacity: 0.25, transmission: 0.9, ior: 1.5 }),
    brushedMetal: () => adv({ albedo: color(0.72, 0.74, 0.78), roughness: 0.35, metallic: 1 }),
    water: () => adv({ albedo: color(0.05, 0.23, 0.32), roughness: 0.08, transparent: true, opacity: 0.82, shader: "water", textureFamily: "water" })
  };
  var MaterialLibrary = {
    bark: (tint) => new Material({ albedo: tint ?? color(1.12, 0.98, 0.86), roughness: 0.95, textureFamily: "bark", natureType: "bark", detailScale: 2 }),
    foliage: (variant = 0) => new Material({ albedo: [color(0.62, 1.22, 0.52), color(0.72, 1.32, 0.55), color(0.52, 1.12, 0.62)][variant % 3], roughness: 0.85, textureFamily: "leaf", subsurface: 0.45, windStrength: 0.35, natureType: "foliage", detailScale: 2.5 }),
    autumnFoliage: () => new Material({ albedo: color(0.72, 0.38, 0.12), roughness: 0.85, textureFamily: "leaf", subsurface: 0.4, windStrength: 0.35 }),
    snowFoliage: () => new Material({ albedo: color(0.55, 0.68, 0.62), roughness: 0.8, textureFamily: "leaf", subsurface: 0.3, windStrength: 0.2 }),
    stoneWorn: () => new Material({ albedo: color(1.05, 1.02, 0.98), roughness: 0.9, textureFamily: "rock", detailScale: 1.6 }),
    stoneDark: () => new Material({ albedo: color(0.55, 0.56, 0.62), roughness: 0.85, textureFamily: "rock", detailScale: 1.6 }),
    snowRock: () => new Material({ albedo: color(0.7, 0.74, 0.8), roughness: 0.75, textureFamily: "rock" }),
    ice: () => new Material({ albedo: color(0.65, 0.82, 0.95), roughness: 0.12, transparent: true, opacity: 0.75, transmission: 0.6, ior: 1.31 }),
    gold: () => new Material({ albedo: color(1, 0.71, 0.29), roughness: 0.25, metallic: 1 }),
    emberGlow: () => new Material({ albedo: color(0.2, 0.05, 0.02), roughness: 0.9, emissive: color(1, 0.35, 0.08), emissiveIntensity: 3 }),
    moonstone: () => new Material({ albedo: color(0.75, 0.82, 0.95), roughness: 0.3, sheen: 0.8, subsurface: 0.4, emissive: color(0.2, 0.3, 0.55), emissiveIntensity: 0.6 }),
    furDeer: () => new Material({ albedo: color(1.05, 0.82, 0.62), roughness: 0.95, textureFamily: "fur", sheen: 0.5 }),
    furWolf: () => new Material({ albedo: color(0.42, 0.43, 0.46), roughness: 0.95, textureFamily: "fur", sheen: 0.5 }),
    furBear: () => new Material({ albedo: color(0.3, 0.22, 0.16), roughness: 0.97, textureFamily: "fur", sheen: 0.4 }),
    woodPlanks: () => new Material({ albedo: color(1.08, 0.96, 0.84), roughness: 0.82, textureFamily: "wood", detailScale: 1.5 }),
    stoneWall: () => new Material({ albedo: color(1.04, 1, 0.94), roughness: 0.92, textureFamily: "stonewall", detailScale: 1.4 }),
    cobble: () => new Material({ albedo: color(1.02, 1, 0.96), roughness: 0.9, textureFamily: "cobble", detailScale: 2 }),
    brick: () => new Material({ albedo: color(1.06, 0.94, 0.88), roughness: 0.9, textureFamily: "brick", detailScale: 1.6 }),
    rustedMetal: () => new Material({ albedo: color(1, 0.96, 0.92), roughness: 0.62, metallic: 0.55, textureFamily: "metal", detailScale: 1.4 }),
    marble: () => new Material({ albedo: color(1.06, 1.05, 1.04), roughness: 0.32, textureFamily: "marble", detailScale: 1.2 }),
    sand: () => new Material({ albedo: color(1.05, 1, 0.92), roughness: 0.96, textureFamily: "sand", detailScale: 3 }),
    grassGround: () => new Material({ albedo: color(0.96, 1.06, 0.86), roughness: 0.95, textureFamily: "grass", detailScale: 3 }),
    // Apex 10: follaje de tarjetas con alfa real, doble cara, viento y
    // translucidez a contraluz. detailScale 1: la tarjeta es la textura entera.
    oakLeaves: () => new Material({ albedo: color(1.05, 1.1, 0.95), roughness: 0.85, textureFamily: "oakcard", side: "double", alphaTest: 0.3, translucency: 0.45, subsurface: 0.45, windStrength: 0.5, natureType: "foliage-card", detailScale: 1, normalStrength: 0.25 }),
    birchLeaves: () => new Material({ albedo: color(1.1, 1.12, 0.9), roughness: 0.85, textureFamily: "birchcard", side: "double", alphaTest: 0.38, translucency: 0.7, subsurface: 0.5, windStrength: 0.6, natureType: "foliage-card", detailScale: 1, normalStrength: 0.25 }),
    pineNeedles: () => new Material({ albedo: color(0.95, 1.05, 0.9), roughness: 0.9, textureFamily: "pinecard", side: "double", alphaTest: 0.3, translucency: 0.35, subsurface: 0.3, windStrength: 0.35, natureType: "foliage-card", detailScale: 1, normalStrength: 0.25 }),
    grassBlades: () => new Material({ albedo: color(1.05, 1.1, 0.9), roughness: 0.9, textureFamily: "grasscard", side: "double", alphaTest: 0.35, translucency: 0.55, subsurface: 0.4, windStrength: 0.8, natureType: "grass-card", detailScale: 1, normalStrength: 0.2 }),
    feather: () => new Material({ albedo: color(0.6, 0.55, 0.5), roughness: 0.9, textureFamily: "fur", sheen: 0.8 })
  };
  var Object3D = class {
    id = nextId++;
    name = "";
    position = vec3();
    rotation = quat();
    scale = vec3(1, 1, 1);
    matrix = { e: mat4Identity() };
    matrixWorld = { e: mat4Identity() };
    parent = null;
    children = [];
    visible = true;
    userData = {};
    add(child) {
      if (child.parent) child.parent.remove(child);
      child.parent = this;
      this.children.push(child);
      return this;
    }
    remove(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) {
        this.children.splice(i, 1);
        child.parent = null;
      }
      return this;
    }
    updateMatrix() {
      this.matrix.e = mat4Compose(
        this.position.x,
        this.position.y,
        this.position.z,
        this.rotation.x,
        this.rotation.y,
        this.rotation.z,
        this.rotation.w,
        this.scale.x,
        this.scale.y,
        this.scale.z
      );
    }
    updateMatrixWorld(force = false) {
      this.updateMatrix();
      if (this.parent) this.matrixWorld.e = mat4Multiply(this.parent.matrixWorld.e, this.matrix.e);
      else this.matrixWorld.e = new Float32Array(this.matrix.e);
      for (const c of this.children) c.updateMatrixWorld(force);
    }
    traverse(fn) {
      fn(this);
      for (const c of this.children) c.traverse(fn);
    }
  };
  var Mesh = class extends Object3D {
    geometry;
    material;
    castShadow = true;
    receiveShadow = true;
    frustumCulled = true;
    isMesh = true;
    constructor(geometry, material) {
      super();
      this.geometry = geometry;
      this.material = material;
    }
  };
  var InstancedMesh = class extends Object3D {
    geometry;
    material;
    count = 0;
    maxInstances;
    instanceData;
    castShadow = true;
    receiveShadow = true;
    frustumCulled = true;
    isInstanced = true;
    _needsUpload = true;
    constructor(geometry, material, maxInstances) {
      super();
      this.geometry = geometry;
      this.material = material;
      this.maxInstances = maxInstances;
      this.instanceData = new Float32Array(maxInstances * 14);
      this.count = maxInstances;
    }
    setInstance(i, x, y, z, rotY, sx, sy, sz, r, g, b, phase = 0) {
      const o = i * 14;
      const half = rotY / 2;
      this.instanceData[o] = x;
      this.instanceData[o + 1] = y;
      this.instanceData[o + 2] = z;
      this.instanceData[o + 3] = 0;
      this.instanceData[o + 4] = Math.sin(half);
      this.instanceData[o + 5] = 0;
      this.instanceData[o + 6] = Math.cos(half);
      this.instanceData[o + 7] = sx;
      this.instanceData[o + 8] = sy;
      this.instanceData[o + 9] = sz;
      this.instanceData[o + 10] = r;
      this.instanceData[o + 11] = g;
      this.instanceData[o + 12] = b;
      this.instanceData[o + 13] = phase;
      this._needsUpload = true;
    }
  };
  var DirectionalLight = class {
    color;
    intensity;
    direction;
    castShadow = true;
    shadowMapSize = 2048;
    cascades = 4;
    cascadeSplits = [12, 35, 90, 260];
    constructor(colorIn = color(1, 0.95, 0.88), intensity = 3, direction = vec3(-0.5, -1, -0.35)) {
      this.color = colorIn;
      this.intensity = intensity;
      const l = Math.hypot(direction.x, direction.y, direction.z) || 1;
      this.direction = vec3(direction.x / l, direction.y / l, direction.z / l);
    }
  };
  var Scene = class extends Object3D {
    environment = null;
    background = color(0.14, 0.36, 0.76);
    fogColor = color(0.7, 0.68, 0.64);
    // Con la fórmula exp2 del shader (factor 90), 0.00055 da ~5 % de niebla
    // a 45 m y ~20 % a 95 m: atmósfera sutil, no un velo. El valor anterior
    // (0.0035) tapaba el 76 % a solo 70 m.
    fogDensity = 55e-5;
    ambientColor = color(0.28, 0.4, 0.6);
    ambientIntensity = 0.5;
    sun = new DirectionalLight();
    pointLights = [];
    weather = null;
    wind = null;
    windStrength = 0;
    waterLevel = null;
    environmentIntensity = 1;
  };
  var PerspectiveCamera = class extends Object3D {
    fov;
    aspect;
    near;
    far;
    projectionMatrix = { e: mat4Identity() };
    viewMatrix = { e: mat4Identity() };
    target = vec3(0, 0, -1);
    constructor(fov = 60, aspect = 1, near = 0.1, far = 1e3) {
      super();
      this.fov = fov;
      this.aspect = aspect;
      this.near = near;
      this.far = far;
      this.updateProjection();
      this.updateView();
    }
    updateProjection() {
      const f = 1 / Math.tan(this.fov * Math.PI / 180 / 2);
      const e = new Float32Array(16);
      e[0] = f / this.aspect;
      e[5] = f;
      e[10] = (this.far + this.near) / (this.near - this.far);
      e[11] = -1;
      e[14] = 2 * this.far * this.near / (this.near - this.far);
      this.projectionMatrix.e = e;
    }
    lookAt(target) {
      this.target = vec3(target.x, target.y, target.z);
      this.updateView();
    }
    updateView() {
      const eye = this.position, t = this.target;
      let zx = eye.x - t.x, zy = eye.y - t.y, zz = eye.z - t.z;
      let l = Math.hypot(zx, zy, zz) || 1;
      zx /= l;
      zy /= l;
      zz /= l;
      let xx = 1 * zz - 0 * zy, xy = 0 * zx - 0 * zz, xz = 0 * zy - 1 * zx;
      xx = zz;
      xy = 0;
      xz = -zx;
      l = Math.hypot(xx, xy, xz) || 1;
      xx /= l;
      xy /= l;
      xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      const e = new Float32Array(16);
      e[0] = xx;
      e[1] = yx;
      e[2] = zx;
      e[3] = 0;
      e[4] = xy;
      e[5] = yy;
      e[6] = zy;
      e[7] = 0;
      e[8] = xz;
      e[9] = yz;
      e[10] = zz;
      e[11] = 0;
      e[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
      e[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
      e[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
      e[15] = 1;
      this.viewMatrix.e = e;
    }
    getForward() {
      const e = this.viewMatrix.e;
      return vec3(-e[2], -e[6], -e[10]);
    }
  };
  var GeometryMerger = {
    merge(items) {
      const pos = [], nor = [], uv = [], col = [], idx = [];
      let base = 0;
      for (const item of items) {
        const g = item.geometry;
        const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
        if (!p) continue;
        const m = item.matrix;
        const count = g.vertexCount;
        for (let i = 0; i < count; i++) {
          let x = p.data[i * 3], y = p.data[i * 3 + 1], z = p.data[i * 3 + 2];
          let nx = n ? n.data[i * 3] : 0, ny = n ? n.data[i * 3 + 1] : 1, nz = n ? n.data[i * 3 + 2] : 0;
          if (m) {
            const tx = m[0] * x + m[4] * y + m[8] * z + m[12];
            const ty = m[1] * x + m[5] * y + m[9] * z + m[13];
            const tz = m[2] * x + m[6] * y + m[10] * z + m[14];
            const tnx = m[0] * nx + m[4] * ny + m[8] * nz;
            const tny = m[1] * nx + m[5] * ny + m[9] * nz;
            const tnz = m[2] * nx + m[6] * ny + m[10] * nz;
            x = tx;
            y = ty;
            z = tz;
            const l = Math.hypot(tnx, tny, tnz) || 1;
            nx = tnx / l;
            ny = tny / l;
            nz = tnz / l;
          }
          pos.push(x, y, z);
          nor.push(nx, ny, nz);
          uv.push(u ? u.data[i * 2] : 0, u ? u.data[i * 2 + 1] : 0);
          const cc = item.color;
          col.push(cc ? cc.r : c ? c.data[i * 3] : 1, cc ? cc.g : c ? c.data[i * 3 + 1] : 1, cc ? cc.b : c ? c.data[i * 3 + 2] : 1);
        }
        if (g.indices) for (let i = 0; i < g.indices.length; i++) idx.push(base + g.indices[i]);
        else for (let i = 0; i < count; i++) idx.push(base + i);
        base += count;
      }
      const out = new Geometry();
      out.setAttribute("position", new Float32Array(pos), 3);
      out.setAttribute("normal", new Float32Array(nor), 3);
      out.setAttribute("uv", new Float32Array(uv), 2);
      out.setAttribute("color", new Float32Array(col), 3);
      out.setIndex(new Uint32Array(idx));
      return out;
    }
  };

  // src/renderer/common.ts
  var TIERS = {
    low: { msaa: 1, shadowSize: 1024, cascades: 2, ssao: false, bloomMips: 3, taa: false, godRays: false, maxPixelRatio: 1, maxPointLights: 64, foliageDensity: 0.45, grassDensity: 0.25, triangleBudget: 35e4 },
    medium: { msaa: 1, shadowSize: 1024, cascades: 4, ssao: true, bloomMips: 4, taa: true, godRays: true, maxPixelRatio: 1.5, maxPointLights: 128, foliageDensity: 0.75, grassDensity: 0.6, triangleBudget: 75e4 },
    high: { msaa: 4, shadowSize: 2048, cascades: 4, ssao: true, bloomMips: 5, taa: true, godRays: true, maxPixelRatio: 2, maxPointLights: 256, foliageDensity: 1, grassDensity: 1, triangleBudget: 14e5 },
    ultra: { msaa: 4, shadowSize: 4096, cascades: 4, ssao: true, bloomMips: 6, taa: true, godRays: true, maxPixelRatio: 2, maxPointLights: 256, foliageDensity: 1, grassDensity: 1.6, triangleBudget: 26e5 }
  };
  var SharedState = class {
    exposure = 1;
    time = 0;
    ssaoEnabled = true;
    bloomEnabled = true;
    godRaysEnabled = true;
    useNeuralTonemap = false;
    // compat: mapea a AgX (no hay red neuronal)
    tonemap = "agx";
    gpuCullingEnabled = true;
    shadowCascadeScale = 1;
    isMobile = false;
    tier = "high";
    quality = "high";
    pixelRatio = 1;
    maxPixelRatio = 2;
    width = 0;
    height = 0;
    dynamicResolution = true;
    taaEnabled = true;
    autoExposure = false;
    vignette = 0.32;
    saturation = 1.14;
    contrast = 1.06;
    temperature = 0.15;
    tint = 0;
    gamma = 1;
    bloomStrength = 0.28;
    grain = 0.035;
    // Apex 10: grano fílmico sutil
    aoStrength = 0.85;
    godRayStrength = 0.1;
    stats = { drawCalls: 0, triangles: 0, frameMs: 0, fps: 0 };
    dynamicScale = 1;
    /** Apex 10: objetivo fps configurable + escala externa de Trinity
     *  (gobernador de calidad) que multiplica al gobernador interno. */
    targetFps = 60;
    externalScale = 1;
    environmentUrl = null;
    passTimes = {};
    errors = [];
    materialReady = false;
    // Apex 8 Trinity: plan de muestras de Abel (extra por píxel, media res)
    aiEnabled = true;
    aiDenoise = true;
    aiPlan = null;
    applyOptions(opts) {
      if (opts.mobile !== void 0) this.isMobile = opts.mobile;
      if (opts.quality) this.quality = opts.quality;
      else if (opts.tier) {
        const t = String(opts.tier).toLowerCase();
        if (t.includes("low") || t.includes("bajo")) this.quality = "low";
        else if (t.includes("med")) this.quality = "medium";
        else if (t.includes("ultra")) this.quality = "ultra";
        else if (t.includes("high") || t.includes("alto")) this.quality = "high";
        this.tier = opts.tier;
      } else if (this.isMobile) this.quality = "medium";
      this.tier = this.quality;
      const preset = TIERS[this.quality];
      this.maxPixelRatio = opts.maxPixelRatio ?? preset.maxPixelRatio;
      if (opts.exposure !== void 0) this.exposure = opts.exposure;
      if (opts.gpuCulling !== void 0) this.gpuCullingEnabled = opts.gpuCulling;
      if (opts.dynamicResolution !== void 0) this.dynamicResolution = opts.dynamicResolution;
      this.taaEnabled = opts.taa ?? preset.taa;
      if (this.isMobile && opts.taa === void 0) this.taaEnabled = false;
      if (opts.autoExposure !== void 0) this.autoExposure = opts.autoExposure;
      if (opts.saturation !== void 0) this.saturation = opts.saturation;
      if (opts.vignette !== void 0) this.vignette = opts.vignette;
      if (opts.contrast !== void 0) this.contrast = opts.contrast;
      if (opts.tonemap !== void 0) this.tonemap = opts.tonemap;
      if (opts.targetFps !== void 0) this.targetFps = Math.max(10, Math.min(240, opts.targetFps));
      if (opts.environmentUrl !== void 0) this.environmentUrl = opts.environmentUrl;
      this.ssaoEnabled = preset.ssao;
      this.godRaysEnabled = preset.godRays;
    }
    preset() {
      return TIERS[this.quality];
    }
  };
  function collectScene(scene, cameraPos) {
    const opaque = [];
    const transparent = [];
    const visit = (obj) => {
      if (!obj || obj.visible === false) return;
      if (obj.geometry && obj.material) {
        const mw = obj.matrixWorld?.e;
        const px = mw ? mw[12] : obj.position?.x ?? 0;
        const py = mw ? mw[13] : obj.position?.y ?? 0;
        const pz = mw ? mw[14] : obj.position?.z ?? 0;
        const dist = Math.hypot(px - cameraPos.x, py - cameraPos.y, pz - cameraPos.z);
        const item = { obj, geometry: obj.geometry, material: obj.material, instanced: !!obj.isInstanced, distance: dist };
        if (obj.material.transparent || obj.material.opacity !== void 0 && obj.material.opacity < 0.999) transparent.push(item);
        else opaque.push(item);
      }
      const children = obj.children ?? [];
      for (const c of children) visit(c);
    };
    visit(scene);
    opaque.sort((a, b) => a.distance - b.distance);
    transparent.sort((a, b) => b.distance - a.distance);
    return { opaque, transparent };
  }
  function prepareScene(scene, camera) {
    if (scene?.updateMatrixWorld) scene.updateMatrixWorld(true);
    if (camera?.updateProjection) camera.updateProjection();
    if (camera?.updateView) camera.updateView();
  }
  function glToWebGPUProjection(e) {
    const o = new Float32Array(e);
    o[2] = 0.5 * e[2] + 0.5 * e[3];
    o[6] = 0.5 * e[6] + 0.5 * e[7];
    o[10] = 0.5 * e[10] + 0.5 * e[11];
    o[14] = 0.5 * e[14] + 0.5 * e[15];
    return o;
  }
  function computeCascades(scene, camera, view, projGL, cascadeScale, count) {
    const sun = scene?.sun;
    const splitsIn = sun?.cascadeSplits ?? [12, 35, 90, 260];
    const near = camera?.near ?? 0.1;
    const far = camera?.far ?? 1e3;
    const invView = mat4Invert(view);
    const tanY = 1 / (projGL[5] || 1);
    const tanX = 1 / (projGL[0] || 1);
    const dir = sun?.direction ?? { x: -0.5, y: -1, z: -0.35 };
    const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const L = [dir.x / dl, dir.y / dl, dir.z / dl];
    const up = Math.abs(L[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let rx = up[1] * L[2] - up[2] * L[1], ry = up[2] * L[0] - up[0] * L[2], rz = up[0] * L[1] - up[1] * L[0];
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl;
    ry /= rl;
    rz /= rl;
    const ux = L[1] * rz - L[2] * ry, uy = L[2] * rx - L[0] * rz, uz = L[0] * ry - L[1] * rx;
    const out = [];
    let prev = near;
    for (let c = 0; c < 4; c++) {
      const split = Math.min(far, (splitsIn[Math.min(c, splitsIn.length - 1)] ?? far) * cascadeScale);
      const d0 = c === 0 ? near : prev;
      const d1 = Math.max(split, d0 + 0.1);
      prev = split;
      if (c >= count) {
        out.push({ vp: out.length ? out[out.length - 1].vp : new Float32Array(16), split });
        continue;
      }
      const corners = [];
      for (const d of [d0, d1]) {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          const vx = sx * tanX * d, vy = sy * tanY * d, vz = -d;
          corners.push([
            invView[0] * vx + invView[4] * vy + invView[8] * vz + invView[12],
            invView[1] * vx + invView[5] * vy + invView[9] * vz + invView[13],
            invView[2] * vx + invView[6] * vy + invView[10] * vz + invView[14]
          ]);
        }
      }
      const center = [0, 0, 0];
      corners.forEach((p) => {
        center[0] += p[0] / 8;
        center[1] += p[1] / 8;
        center[2] += p[2] / 8;
      });
      let radius = 0;
      corners.forEach((p) => {
        radius = Math.max(radius, Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]));
      });
      radius = Math.max(radius, 1);
      const eye = [center[0] - L[0] * radius * 2, center[1] - L[1] * radius * 2, center[2] - L[2] * radius * 2];
      const viewM = new Float32Array(16);
      viewM[0] = rx;
      viewM[1] = ux;
      viewM[2] = -L[0];
      viewM[3] = 0;
      viewM[4] = ry;
      viewM[5] = uy;
      viewM[6] = -L[1];
      viewM[7] = 0;
      viewM[8] = rz;
      viewM[9] = uz;
      viewM[10] = -L[2];
      viewM[11] = 0;
      viewM[12] = -(rx * eye[0] + ry * eye[1] + rz * eye[2]);
      viewM[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
      viewM[14] = -(-L[0] * eye[0] - L[1] * eye[1] - L[2] * eye[2]);
      viewM[15] = 1;
      const ortho = new Float32Array(16);
      ortho[0] = 1 / radius;
      ortho[5] = 1 / radius;
      const zNear = 0, zFar = radius * 4;
      ortho[10] = -1 / (zFar - zNear);
      ortho[14] = -zNear / (zFar - zNear);
      ortho[15] = 1;
      out.push({ vp: mat4Multiply(ortho, viewM), split });
    }
    return out;
  }
  function weatherParams(scene) {
    const w = scene?.weather;
    if (!w) return { cloud: 0.45, rain: 0 };
    if (typeof w === "string") {
      const s = w.toLowerCase();
      if (s.includes("rain") || s.includes("lluvia") || s.includes("storm") || s.includes("tormenta")) return { cloud: 0.9, rain: 0.8 };
      if (s.includes("cloud") || s.includes("nublado")) return { cloud: 0.75, rain: 0 };
      if (s.includes("snow") || s.includes("nieve")) return { cloud: 0.8, rain: 0.4 };
      if (s.includes("clear") || s.includes("despejado")) return { cloud: 0.15, rain: 0 };
      return { cloud: 0.45, rain: 0 };
    }
    return { cloud: w.cloudCover ?? w.clouds ?? 0.45, rain: w.rain ?? w.precipitation ?? 0 };
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var FAMILY_TINTS = {
    soil: [0.42, 0.32, 0.2],
    grass: [0.3, 0.52, 0.16],
    leaf: [0.24, 0.5, 0.18],
    bark: [0.4, 0.29, 0.19],
    rock: [0.5, 0.48, 0.45],
    fur: [0.5, 0.4, 0.3],
    water: [0.35, 0.55, 0.65],
    sand: [0.78, 0.69, 0.5],
    wood: [0.55, 0.4, 0.26],
    stonewall: [0.55, 0.52, 0.47],
    cobble: [0.52, 0.5, 0.48],
    brick: [0.58, 0.3, 0.22],
    metal: [0.5, 0.48, 0.46],
    marble: [0.85, 0.86, 0.88],
    oakcard: [0.2, 0.42, 0.14],
    birchcard: [0.32, 0.5, 0.18],
    pinecard: [0.12, 0.3, 0.14],
    grasscard: [0.26, 0.48, 0.16]
  };
  function familyHeight(family, n) {
    const [n1, n2, n3, n4] = n;
    switch (family) {
      case "bark":
        return (u, v) => 0.5 + 0.5 * Math.sin((u * 26 + n2(u, v) * 3.2) * Math.PI) * 0.6 + (n3(u, v) - 0.5) * 0.5;
      case "grass":
        return (u, v) => 0.45 + n3(u * 0.4, v * 3) * 0.55 + (n4(u, v) - 0.5) * 0.3;
      case "leaf":
        return (u, v) => 0.35 + n2(u, v) * 0.45 + n3(u, v) * 0.35;
      case "rock":
      case "stonewall":
      case "cobble":
        return (u, v) => 0.25 + Math.abs(n2(u, v) - 0.5) * 1.1 + (n3(u, v) - 0.5) * 0.45;
      case "fur":
        return (u, v) => 0.5 + Math.sin(u * 60 + v * 8 + n3(u, v) * 6) * 0.22 + (n4(u, v) - 0.5) * 0.35;
      case "water":
        return (u, v) => 0.5 + 0.28 * Math.sin((u * 9 + n2(u, v) * 2.4) * Math.PI * 2) * Math.cos((v * 7 + n2(v, u) * 2) * Math.PI * 2) + (n3(u, v) - 0.5) * 0.25;
      case "wood":
        return (u, v) => 0.5 + 0.4 * Math.sin((v * 18 + n2(u, v) * 2.2) * Math.PI) + (n3(u, v) - 0.5) * 0.3;
      case "brick":
        return (u, v) => {
          const row = Math.floor(v * 8);
          const bx = (u * 4 + row % 2 * 0.5) % 1;
          const by = v * 8 % 1;
          return bx < 0.06 || by < 0.1 ? 0.25 : 0.65 + (n3(u, v) - 0.5) * 0.3;
        };
      case "sand":
        return (u, v) => 0.5 + (n4(u, v) - 0.5) * 0.5 + Math.sin((u * 14 + v * 4) * Math.PI) * 0.08;
      case "marble":
        return (u, v) => 0.75 + Math.sin((u * 3 + n1(u, v) * 4) * Math.PI) * 0.12;
      case "metal":
        return (u, v) => 0.45 + n3(u, v) * 0.4;
      default:
        return (u, v) => 0.3 + n1(u, v) * 0.4 + n3(u, v) * 0.4;
    }
  }
  function familyNoise(family) {
    const rand = mulberry32(1234 + TEXTURE_FAMILIES.indexOf(family) * 777);
    const grid = (cells) => {
      const g = new Float32Array((cells + 1) * (cells + 1));
      for (let i = 0; i < g.length; i++) g[i] = rand();
      return (x, y) => {
        const fx = x * cells, fy = y * cells;
        const ix = Math.floor(fx) % cells, iy = Math.floor(fy) % cells;
        const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const at = (a, b) => g[b % cells * (cells + 1) + a % cells];
        return at(ix, iy) * (1 - sx) * (1 - sy) + at(ix + 1, iy) * sx * (1 - sy) + at(ix, iy + 1) * (1 - sx) * sy + at(ix + 1, iy + 1) * sx * sy;
      };
    };
    return [grid(6), grid(14), grid(34), grid(72)];
  }
  function upscaleNearest(src, srcSize, size) {
    if (srcSize === size) return src;
    const out = new Uint8ClampedArray(size * size * 4);
    const ratio = srcSize / size;
    for (let y = 0; y < size; y++) {
      const sy = Math.min(srcSize - 1, Math.floor(y * ratio));
      for (let x = 0; x < size; x++) {
        const sx = Math.min(srcSize - 1, Math.floor(x * ratio));
        const si = (sy * srcSize + sx) * 4, di = (y * size + x) * 4;
        out[di] = src[si];
        out[di + 1] = src[si + 1];
        out[di + 2] = src[si + 2];
        out[di + 3] = src[si + 3];
      }
    }
    return out;
  }
  function proceduralFamilyData(family, size = 256) {
    if (size > 256) return upscaleNearest(proceduralFamilyData(family, 256), 256, size);
    const hAt = familyHeight(family, familyNoise(family));
    const tint = FAMILY_TINTS[family] ?? [0.6, 0.6, 0.6];
    const data = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const h = Math.max(0.15, Math.min(1.2, hAt(x / size, y / size)));
      const i = (y * size + x) * 4;
      data[i] = Math.round(255 * Math.min(1, Math.sqrt(tint[0]) * (0.45 + h * 0.85)));
      data[i + 1] = Math.round(255 * Math.min(1, Math.sqrt(tint[1]) * (0.45 + h * 0.85)));
      data[i + 2] = Math.round(255 * Math.min(1, Math.sqrt(tint[2]) * (0.45 + h * 0.85)));
      data[i + 3] = 255;
      if (ALPHA_CARD_FAMILIES.has(family)) {
        const u = x / size, v = y / size;
        const dx = u - 0.5, dy = v - 0.5;
        const cluster = hAt(u * 3.1, v * 3.1) * 0.65 + hAt(u * 7.3, v * 7.3) * 0.35;
        const inside = family === "grasscard" ? v > 0.25 && cluster > 0.42 : dx * dx + dy * dy < 0.21 && cluster > 0.4;
        data[i + 3] = inside ? 255 : 0;
      }
    }
    return data;
  }
  function proceduralFamilyNormalRough(family, size = 256) {
    if (size > 256) return upscaleNearest(proceduralFamilyNormalRough(family, 256), 256, size);
    const hAt = familyHeight(family, familyNoise(family));
    const rough = family === "water" ? 0.08 : family === "marble" ? 0.3 : family === "metal" ? 0.5 : 0.92;
    const data = new Uint8ClampedArray(size * size * 4);
    const e = 1 / size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const dx = (hAt((u + e) % 1, v) - hAt((u - e + 1) % 1, v)) * 1.6;
      const dy = (hAt(u, (v + e) % 1) - hAt(u, (v - e + 1) % 1)) * 1.6;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      data[i + 3] = Math.round(rough * 255);
    }
    return data;
  }
  function downsampleRGBA(data, size) {
    const half = Math.max(1, size >> 1);
    const out = new Uint8ClampedArray(half * half * 4);
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      const di = (y * half + x) * 4;
      for (let c = 0; c < 4; c++) {
        const i00 = (y * 2 * size + x * 2) * 4 + c;
        out[di + c] = data[i00] + data[i00 + 4] + data[i00 + size * 4] + data[i00 + size * 4 + 4] >> 2;
      }
    }
    return { data: out, size: half };
  }
  var REAL_TEXTURE_FAMILIES = /* @__PURE__ */ new Set([
    "soil",
    "grass",
    "leaf",
    "bark",
    "rock",
    "sand",
    "wood",
    "stonewall",
    "cobble",
    "brick",
    "metal",
    "marble",
    "oakcard",
    "birchcard",
    "pinecard",
    "grasscard"
  ]);
  async function loadFamilyPBR(base, basename, size) {
    const root = base.replace(/\/$/, "");
    const fetchBitmap = async (suffix) => {
      try {
        const ext = suffix === "albedo" && ALPHA_CARD_FAMILIES.has(basename) ? "png" : "jpg";
        const res = await fetch(`${root}/textures/${basename}_${suffix}.${ext}`);
        if (!res.ok) return null;
        return await createImageBitmap(await res.blob(), { resizeWidth: size, resizeHeight: size });
      } catch {
        return null;
      }
    };
    const [albedo, normal, rough] = await Promise.all([fetchBitmap("albedo"), fetchBitmap("normal"), fetchBitmap("rough")]);
    if (!albedo) return null;
    const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(size, size) : Object.assign(document.createElement("canvas"), { width: size, height: size });
    const ctx = canvas.getContext("2d");
    if (normal) ctx.drawImage(normal, 0, 0, size, size);
    else {
      ctx.fillStyle = "rgb(128,128,255)";
      ctx.fillRect(0, 0, size, size);
    }
    const img = ctx.getImageData(0, 0, size, size);
    if (rough) {
      ctx.drawImage(rough, 0, 0, size, size);
      const rImg = ctx.getImageData(0, 0, size, size);
      for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = rImg.data[i];
    } else {
      for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = 235;
    }
    ctx.drawImage(albedo, 0, 0, size, size);
    const albedoData = ctx.getImageData(0, 0, size, size).data;
    return { albedo, albedoData, normalRough: img.data, size };
  }
  function familyIndex(material) {
    const f = material?.textureFamily;
    if (!f) return -1;
    const i = TEXTURE_FAMILIES.indexOf(f);
    return i >= 0 ? i : -1;
  }
  function shaderType(material) {
    if (material?.shader === "water") return 1;
    if (material?.shader === "terrain" || material?.userData?.generator) return 2;
    return 0;
  }

  // src/renderer/particles.ts
  var ParticleEmitter = class {
    active = true;
    position = { x: 0, y: 0, z: 0 };
    color = [1, 0.6, 0.2, 1];
    colorEnd = [0.4, 0.05, 0.02, 0];
    blendMode = "additive";
    rate = 120;
    life = 1.6;
    size = 0.35;
    speed = 2.2;
    spread = 0.6;
    gravity = 0;
    drag = 0.4;
    area = 0.4;
    maxParticles = 2e3;
    intensity = 1.6;
    particles = [];
    accumulator = 0;
    constructor(opts = {}) {
      Object.assign(this, opts);
    }
    update(dt) {
      if (this.active) {
        this.accumulator += this.rate * dt;
        while (this.accumulator >= 1 && this.particles.length < this.maxParticles) {
          this.accumulator -= 1;
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * this.area;
          this.particles.push({
            x: this.position.x + Math.cos(a) * r,
            y: this.position.y + (Math.random() - 0.5) * this.area * 0.4,
            z: this.position.z + Math.sin(a) * r,
            vx: (Math.random() - 0.5) * this.spread,
            vy: this.speed * (0.7 + Math.random() * 0.6),
            vz: (Math.random() - 0.5) * this.spread,
            age: 0,
            life: this.life * (0.6 + Math.random() * 0.7),
            size: this.size * (0.6 + Math.random() * 0.9),
            seed: Math.random()
          });
        }
      }
      const dragF = Math.max(0, 1 - this.drag * dt);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += this.gravity * dt;
        p.vx *= dragF;
        p.vy *= dragF;
        p.vz *= dragF;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
    }
    // Escribe pos3+life01+size1 por partícula (formato legacy). Devuelve n.
    fillBuffer(out, max) {
      const n = Math.min(max, this.particles.length, Math.floor(out.length / 5));
      for (let i = 0; i < n; i++) {
        const p = this.particles[i];
        out[i * 5] = p.x;
        out[i * 5 + 1] = p.y;
        out[i * 5 + 2] = p.z;
        out[i * 5 + 3] = 1 - p.age / p.life;
        out[i * 5 + 4] = p.size;
      }
      return n;
    }
    get count() {
      return this.particles.length;
    }
  };
  var ParticleSystem = class {
    renderer;
    maxParticles;
    emitters = [];
    scratch;
    constructor(renderer, maxParticles = 4e3) {
      this.renderer = renderer;
      this.maxParticles = maxParticles;
      this.scratch = new Float32Array(maxParticles * 5);
      if (renderer && typeof renderer._registerParticleSystem === "function") {
        renderer._registerParticleSystem(this);
      }
    }
    addEmitter(emitter) {
      this.emitters.push(emitter);
      return emitter;
    }
    removeEmitter(emitter) {
      const i = this.emitters.indexOf(emitter);
      if (i >= 0) this.emitters.splice(i, 1);
    }
    update(dt) {
      for (const e of this.emitters) if (e.update) e.update(dt);
    }
    // Compat legacy: encola para el próximo render() del backend activo
    // (el sistema viejo dibujaba en un canvas desechable y no se veía con WebGPU).
    render(_camera, _scale = 1) {
      if (this.renderer && typeof this.renderer._queueParticles === "function") {
        this.renderer._queueParticles(this.collect());
      }
    }
    collect() {
      const out = [];
      for (const e of this.emitters) {
        if (e.active === false) continue;
        if (typeof e.fillBuffer !== "function") continue;
        const n = e.fillBuffer(this.scratch, this.maxParticles);
        if (n <= 0) continue;
        out.push({
          data: this.scratch.slice(0, n * 5),
          count: n,
          color: e.color ?? [1, 1, 1, 1],
          colorEnd: e.colorEnd ?? e.color ?? [1, 1, 1, 0],
          blendMode: e.blendMode ?? "additive",
          intensity: e.intensity ?? 1.4
        });
      }
      return out;
    }
    static createFire(EmitterClass, x = 0, y = 0, z = 0, scale = 1) {
      const e = new EmitterClass();
      e.position = { x, y, z };
      e.color = [1, 0.62, 0.18, 0.9];
      e.colorEnd = [0.45, 0.06, 0.02, 0];
      e.blendMode = "additive";
      e.rate = 160 * scale;
      e.life = 1.1;
      e.size = 0.42 * scale;
      e.speed = 2.4 * scale;
      e.spread = 0.7;
      e.gravity = 1.2;
      e.area = 0.45 * scale;
      e.intensity = 2.2;
      return e;
    }
    static createRain(EmitterClass, x = 0, y = 30, z = 0, area = 60) {
      const e = new EmitterClass();
      e.position = { x, y, z };
      e.color = [0.65, 0.75, 0.9, 0.35];
      e.colorEnd = [0.65, 0.75, 0.9, 0.1];
      e.blendMode = "alpha";
      e.rate = 900;
      e.life = 1.4;
      e.size = 0.09;
      e.speed = -22;
      e.spread = 1.2;
      e.gravity = -6;
      e.area = area;
      e.drag = 0;
      e.intensity = 0.7;
      e.maxParticles = 4e3;
      return e;
    }
    static createSnow(EmitterClass, x = 0, y = 26, z = 0, area = 55) {
      const e = new EmitterClass();
      e.position = { x, y, z };
      e.color = [0.95, 0.97, 1, 0.85];
      e.colorEnd = [0.95, 0.97, 1, 0.4];
      e.blendMode = "alpha";
      e.rate = 260;
      e.life = 7;
      e.size = 0.14;
      e.speed = -1.6;
      e.spread = 1.4;
      e.gravity = -0.25;
      e.area = area;
      e.drag = 0.15;
      e.intensity = 0.9;
      e.maxParticles = 3e3;
      return e;
    }
    static createEmbers(EmitterClass, x = 0, y = 0, z = 0) {
      const e = new EmitterClass();
      e.position = { x, y, z };
      e.color = [1, 0.55, 0.15, 1];
      e.colorEnd = [0.6, 0.1, 0.02, 0];
      e.blendMode = "additive";
      e.rate = 40;
      e.life = 2.6;
      e.size = 0.07;
      e.speed = 1.4;
      e.spread = 1.6;
      e.gravity = 0.35;
      e.area = 0.6;
      e.intensity = 2.6;
      return e;
    }
  };

  // src/renderer/shaders.ts
  var GLOBAL_WGSL = (
    /* wgsl */
    `
struct Global {
  viewProj: mat4x4f,
  invViewProj: mat4x4f,
  prevViewProj: mat4x4f,
  view: mat4x4f,
  camPos: vec4f,
  sunDir: vec4f,
  sunColor: vec4f,
  ambient: vec4f,
  fog: vec4f,
  fogParams: vec4f,
  screen: vec4f,
  misc: vec4f,
  cascadeSplits: vec4f,
  lightVP0: mat4x4f,
  lightVP1: mat4x4f,
  lightVP2: mat4x4f,
  lightVP3: mat4x4f,
  windDir: vec4f,
  sky: vec4f,
  // Apex 10: entorno HDRI (rotaci\xF3n, fuerza, IBL difuso, IBL especular)
  env: vec4f,
  sh: array<vec4f, 9>,
};
struct Obj {
  model: mat4x4f,
  albedo: vec4f,
  pbr: vec4f,
  pbr2: vec4f,
  emissive: vec4f,
  sheenColor: vec4f,
  flags: vec4f,
  flags2: vec4f,
  bounds: vec4f,
  // Apex 10: (alphaTest, translucidez hoja, recibe sombra, libre)
  extra: vec4f,
};
fn hash12(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
fn noise2(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2f(1.0, 0.0)), u.x),
             mix(hash12(i + vec2f(0.0, 1.0)), hash12(i + vec2f(1.0, 1.0)), u.x), u.y);
}
fn fbm(p: vec2f) -> f32 {
  var v = 0.0; var a = 0.5; var q = p;
  for (var i = 0; i < 5; i++) { v += a * noise2(q); q = q * 2.03 + vec2f(17.3, 9.1); a *= 0.5; }
  return v;
}
fn envUV(dir: vec3f, rot: f32) -> vec2f {
  let c = cos(rot); let sn = sin(rot);
  let d = vec3f(c * dir.x - sn * dir.z, dir.y, sn * dir.x + c * dir.z);
  return vec2f(atan2(d.x, d.z) / 6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
fn quatRotate(q: vec4f, v: vec3f) -> vec3f {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
`
  );
  var MESH_WGSL = GLOBAL_WGSL + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
// IBL difuso: irradiancia SH L2 derivada del HDRI real (coeficientes en
// G.sh, base 1,y,x,z,xy,yz,3z\xB2-1,xz,x\xB2-y\xB2 integrados sobre la esfera).
fn shIrradiance(n: vec3f) -> vec3f {
  var e = 0.25 * G.sh[0].rgb;
  e += 0.5 * (G.sh[1].rgb * n.y + G.sh[2].rgb * n.x + G.sh[3].rgb * n.z);
  e += 0.234375 * (G.sh[4].rgb * n.x * n.y + G.sh[5].rgb * n.y * n.z + G.sh[7].rgb * n.x * n.z)
     + 0.078125 * G.sh[6].rgb * (3.0 * n.z * n.z - 1.0)
     + 0.1171875 * G.sh[8].rgb * (n.x * n.x - n.y * n.y);
  return max(e, vec3f(0.0));
}
@group(0) @binding(1) var<uniform> O: Obj;
@group(0) @binding(2) var familyTex: texture_2d_array<f32>;
@group(0) @binding(3) var linSampler: sampler;
@group(0) @binding(4) var albedoTex: texture_2d<f32>;
@group(0) @binding(5) var shadowTex: texture_depth_2d_array;
@group(0) @binding(6) var shadowSampler: sampler_comparison;
@group(0) @binding(7) var<storage, read> pointLights: array<vec4f>;
@group(0) @binding(8) var<storage, read> tileCounts: array<u32>;
@group(0) @binding(9) var<storage, read> tileIndices: array<u32>;
@group(0) @binding(10) var<storage, read> instances: array<vec4f>;
@group(0) @binding(11) var normalTex: texture_2d<f32>;
@group(0) @binding(12) var familyNR: texture_2d_array<f32>; // Apex 9: normal RGB + roughness A
@group(0) @binding(13) var envTex: texture_2d<f32>; // Apex 10: cielo HDRI equirect

struct VSIn {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) color: vec3f,
  @builtin(instance_index) instanceIndex: u32,
};
struct VSOut {
  @builtin(position) clip: vec4f,
  @location(0) worldPos: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) color: vec3f,
  @location(4) viewZ: f32,
};
@vertex fn vsMain(in: VSIn) -> VSOut {
  var out: VSOut;
  var local = in.position;
  var nrm = in.normal;
  var instColor = vec3f(1.0);
  var phase = 0.0;
  if (O.flags2.z > 0.5) {
    let b = in.instanceIndex * 4u;
    let p0 = instances[b]; let q = instances[b + 1u];
    let s = instances[b + 2u]; let c = instances[b + 3u];
    phase = p0.w;
    local = quatRotate(q, local * s.xyz) + p0.xyz;
    nrm = quatRotate(q, nrm / max(s.xyz, vec3f(0.0001)));
    instColor = c.rgb;
  }
  // viento: balanceo proporcional a la altura local y a la fase de instancia
  let windAmt = O.flags2.y * G.fogParams.y;
  if (windAmt > 0.001) {
    let sway = sin(G.camPos.w * 1.7 + phase * 6.2831 + local.x * 0.15 + local.z * 0.11);
    let h = clamp(in.position.y * 0.25, 0.0, 1.5);
    local += G.windDir.xyz * sway * windAmt * h * 0.12;
  }
  let wp = (O.model * vec4f(local, 1.0)).xyz;
  let wn = normalize((O.model * vec4f(nrm, 0.0)).xyz);
  out.clip = G.viewProj * vec4f(wp, 1.0);
  out.worldPos = wp;
  out.normal = wn;
  out.uv = in.uv;
  out.color = in.color * instColor;
  out.viewZ = -(G.view * vec4f(wp, 1.0)).z;
  return out;
}

fn distributionGGX(NdotH: f32, rough: f32) -> f32 {
  let a = rough * rough;
  let a2 = a * a;
  let d = NdotH * NdotH * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159265 * d * d, 1e-6);
}
fn geometrySmith(NdotV: f32, NdotL: f32, rough: f32) -> f32 {
  let k = (rough + 1.0) * (rough + 1.0) / 8.0;
  let gv = NdotV / max(NdotV * (1.0 - k) + k, 1e-6);
  let gl = NdotL / max(NdotL * (1.0 - k) + k, 1e-6);
  return gv * gl;
}
fn fresnelSchlick(cosT: f32, F0: vec3f) -> vec3f {
  return F0 + (vec3f(1.0) - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0);
}
// Perturbaci\xF3n por gradiente de altura con diferencias finitas (sin dpdx en
// ramas no uniformes): dpx/dpy/dux/duy se calculan en flujo uniforme.
fn perturbNormal(N: vec3f, dpx: vec3f, dpy: vec3f, dux: vec2f, duy: vec2f, heightGrad: vec2f, strength: f32) -> vec3f {
  let det = dux.x * duy.y - duy.x * dux.y;
  if (abs(det) < 1e-8) { return N; }
  let T = normalize((dpx * duy.y - dpy * dux.y) / det);
  let B = normalize(cross(N, T));
  let dhx = heightGrad.x * dux.x + heightGrad.y * dux.y;
  let dhy = heightGrad.x * duy.x + heightGrad.y * duy.y;
  let grad = (T * dhx + B * dhy) * strength;
  return normalize(N - grad);
}
fn familyHeightGrad(uv: vec2f, layer: i32) -> vec2f {
  let e = 1.0 / 256.0;
  let hx = textureSampleLevel(familyTex, linSampler, uv + vec2f(e, 0.0), layer, 0.0).g
         - textureSampleLevel(familyTex, linSampler, uv - vec2f(e, 0.0), layer, 0.0).g;
  let hy = textureSampleLevel(familyTex, linSampler, uv + vec2f(0.0, e), layer, 0.0).g
         - textureSampleLevel(familyTex, linSampler, uv - vec2f(0.0, e), layer, 0.0).g;
  return vec2f(hx, hy) / (2.0 * e) * 0.02;
}
fn shadowFactor(wp: vec3f, viewZ: f32, NdotL: f32) -> f32 {
  if (G.sunColor.w < 0.5) { return 1.0; }
  var cascade = 3;
  if (viewZ < G.cascadeSplits.x) { cascade = 0; }
  else if (viewZ < G.cascadeSplits.y) { cascade = 1; }
  else if (viewZ < G.cascadeSplits.z) { cascade = 2; }
  var vp = G.lightVP3;
  if (cascade == 0) { vp = G.lightVP0; }
  else if (cascade == 1) { vp = G.lightVP1; }
  else if (cascade == 2) { vp = G.lightVP2; }
  let lp = vp * vec4f(wp, 1.0);
  let ndc = lp.xyz / lp.w;
  let uv = vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || ndc.z < 0.0 || ndc.z > 1.0) { return 1.0; }
  let bias = max(0.0018 * (1.0 - NdotL), 0.0004) * (1.0 + f32(cascade) * 0.7);
  let texel = 1.0 / 2048.0;
  var sum = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      sum += textureSampleCompareLevel(shadowTex, shadowSampler, uv + vec2f(f32(x), f32(y)) * texel, cascade, ndc.z - bias);
    }
  }
  return sum / 9.0;
}
fn skyApprox(dir: vec3f) -> vec3f {
  let t = clamp(dir.y * 2.2, 0.0, 1.0);
  let horizon = G.fog.rgb * 0.95;
  let zenith = G.sky.rgb * 1.2;
  var col = mix(horizon, zenith, pow(t, 0.60));
  let sunAmt = pow(max(dot(dir, -G.sunDir.xyz), 0.0), 220.0);
  col += G.sunColor.rgb * sunAmt * 1.2;
  if (G.env.y > 0.001) {
    // Reflejo del HDRI real, desenfocado por mip seg\xFAn uso (nivel 2).
    let envCol = textureSampleLevel(envTex, linSampler, envUV(dir, G.env.x), 2.0).rgb;
    col = mix(col, envCol * G.env.y * 1.6, 0.85);
  }
  return col;
}

struct LightResult { diffuse: vec3f, specular: vec3f };
fn evalLight(N: vec3f, V: vec3f, L: vec3f, radiance: vec3f, albedo: vec3f, metallic: f32, rough: f32, F0: vec3f, clearcoat: f32, ccRough: f32, sheen: f32, sheenCol: vec3f, subsurface: f32) -> LightResult {
  var r: LightResult;
  let H = normalize(V + L);
  let NdotL = max(dot(N, L), 0.0);
  let NdotV = max(dot(N, V), 0.001);
  let NdotH = max(dot(N, H), 0.0);
  let VdotH = max(dot(V, H), 0.0);
  let D = distributionGGX(NdotH, rough);
  let Gg = geometrySmith(NdotV, NdotL, rough);
  let F = fresnelSchlick(VdotH, F0);
  var spec = (D * Gg * F) / max(4.0 * NdotV * NdotL, 0.001);
  // clearcoat: segundo l\xF3bulo GGX con F0=0.04
  if (clearcoat > 0.001) {
    let Dc = distributionGGX(NdotH, ccRough);
    let Gc = geometrySmith(NdotV, NdotL, ccRough);
    let Fc = fresnelSchlick(VdotH, vec3f(0.04));
    spec += clearcoat * (Dc * Gc * Fc) / max(4.0 * NdotV * NdotL, 0.001);
  }
  let kd = (vec3f(1.0) - F) * (1.0 - metallic);
  // subsurface: wrap difuso
  let wrap = subsurface * 0.6;
  let diffWrap = clamp((dot(N, L) + wrap) / (1.0 + wrap), 0.0, 1.0);
  var diff = kd * albedo / 3.14159265 * mix(NdotL, diffWrap, subsurface);
  // sheen: retrorreflexi\xF3n suave en bordes rasantes
  if (sheen > 0.001) {
    let sheenAmt = pow(1.0 - NdotV, 3.0) * pow(1.0 - NdotL, 2.0) * sheen;
    diff += sheenCol * sheenAmt * 0.6;
  }
  r.diffuse = diff * radiance;
  r.specular = spec * radiance * NdotL;
  return r;
}

@fragment fn fsMain(in: VSOut, @builtin(front_facing) frontFacing: bool) -> @location(0) vec4f {
  let time = G.camPos.w;
  let dpx = dpdx(in.worldPos); let dpy = dpdy(in.worldPos);
  let duvX = dpdx(in.uv); let duvY = dpdy(in.uv);
  var albedo = O.albedo.rgb;
  if (O.flags2.x > 0.5) { albedo *= in.color; }
  var metallic = O.pbr.x;
  var roughness = clamp(O.pbr.y, 0.03, 1.0);
  let ao = O.pbr.z;
  var N = normalize(in.normal);
  if (!frontFacing) { N = -N; }
  let V = normalize(G.camPos.xyz - in.worldPos);
  let shaderType = O.flags.x;
  var alpha = O.albedo.a;

  if (shaderType > 1.5) {
    // ---- terreno: splat por altura/pendiente/humedad ----
    let slope = clamp(1.0 - N.y, 0.0, 1.0);
    let hN = clamp((in.worldPos.y - G.fogParams.x) / 14.0, 0.0, 1.0);
    let moisture = fbm(in.worldPos.xz * 0.02 + 3.7);
    var sand = 1.0 - smoothstep(-0.03, 0.025, hN);
    var rock = smoothstep(0.30, 0.60, slope * 1.6);
    var snow = smoothstep(0.68, 0.92, hN) * (1.0 - smoothstep(0.25, 0.55, slope * 1.6));
    var grass = clamp(1.0 - sand - rock - snow, 0.0, 1.0);
    let sum = max(grass + rock + sand + snow, 1e-4);
    grass /= sum; rock /= sum; sand /= sum; snow /= sum;
    // Apex 9: splat con texturas PBR reales (hierba 1, roca 4, arena 7, suelo 0)
    let uvw = in.worldPos.xz * 0.055 * O.flags.z;
    let gx = dpx.xz * 0.055 * O.flags.z; let gy = dpy.xz * 0.055 * O.flags.z;
    let gTex = textureSampleGrad(familyTex, linSampler, uvw, 1, gx, gy).rgb;
    let rTex = textureSampleGrad(familyTex, linSampler, uvw * 0.7, 4, gx * 0.7, gy * 0.7).rgb;
    let aTex = textureSampleGrad(familyTex, linSampler, uvw * 1.6, 7, gx * 1.6, gy * 1.6).rgb;
    let sTex = textureSampleGrad(familyTex, linSampler, uvw * 1.4, 0, gx * 1.4, gy * 1.4).rgb;
    // macro-variaci\xF3n para romper la repetici\xF3n del tile
    let macroVar = 0.82 + fbm(in.worldPos.xz * 0.008) * 0.42;
    var grassCol = gTex * mix(vec3f(0.82, 1.18, 0.58), vec3f(0.58, 1.05, 0.5), moisture);
    let soilMix = smoothstep(0.55, 0.85, moisture) * 0.55;
    grassCol = mix(grassCol, sTex * vec3f(1.05, 0.92, 0.78), soilMix);
    let rockCol = rTex * vec3f(1.06, 1.02, 0.98);
    let sandCol = aTex * vec3f(1.08, 1.02, 0.92);
    let snowCol = vec3f(0.92, 0.95, 1.0) * (0.8 + sTex.g * 0.3);
    albedo = (grassCol * grass + rockCol * rock + sandCol * sand + snowCol * snow) * macroVar;
    albedo *= in.color;
    let gNR = textureSampleGrad(familyNR, linSampler, uvw, 1, gx, gy);
    let rNR = textureSampleGrad(familyNR, linSampler, uvw * 0.7, 4, gx * 0.7, gy * 0.7);
    roughness = clamp(mix(gNR.a, rNR.a, rock) - snow * 0.35, 0.35, 1.0);
    metallic = 0.0;
    let tnT = normalize(mix(gNR.rgb, rNR.rgb, rock) * 2.0 - 1.0);
    N = perturbNormal(N, dpx, dpy, gx, gy, vec2f(tnT.x, tnT.y) * (0.35 + rock * 0.45), 0.55 * O.flags.w);
  } else if (shaderType > 0.5) {
    // ---- agua: normales animadas, fresnel, reflejo anal\xEDtico de cielo/sol ----
    let uvw = in.worldPos.xz * 0.045 * O.flags.z;
    let w1 = textureSampleGrad(familyTex, linSampler, uvw + vec2f(time * 0.018, time * 0.011), 6, dpx.xz * 0.045 * O.flags.z, dpy.xz * 0.045 * O.flags.z).rgb;
    let w2 = textureSampleGrad(familyTex, linSampler, uvw * 2.3 - vec2f(time * 0.013, time * 0.02), 6, dpx.xz * 0.1035 * O.flags.z, dpy.xz * 0.1035 * O.flags.z).rgb;
    let waveH = w1.g * 0.6 + w2.g * 0.4 + sin(in.worldPos.x * 0.35 + time * 1.3) * 0.03 + cos(in.worldPos.z * 0.3 + time * 1.1) * 0.03;
    N = perturbNormal(vec3f(0.0, 1.0, 0.0), dpx, dpy, dpx.xz * 0.045 * O.flags.z, dpy.xz * 0.045 * O.flags.z,
      familyHeightGrad(uvw + vec2f(time * 0.018, time * 0.011), 6) * 1.6 + vec2f(cos(in.worldPos.x * 0.35 + time * 1.3) * 0.02, -sin(in.worldPos.z * 0.3 + time * 1.1) * 0.02),
      1.4 * O.flags.w);
    let fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    let reflectDir = reflect(-V, N);
    let skyRef = skyApprox(reflectDir);
    let deep = O.albedo.rgb;
    var col = mix(deep, skyRef, clamp(0.10 + fres * 0.62, 0.0, 1.0));
    // espuma por ruido (aproximaci\xF3n; sin profundidad de escena en este pase)
    let foamN = fbm(in.worldPos.xz * 0.35 + vec2f(time * 0.25, -time * 0.18));
    let foam = smoothstep(0.72, 0.92, foamN) * 0.18;
    col = mix(col, vec3f(0.9, 0.95, 0.97), foam);
    // brillo especular del sol
    let L = -G.sunDir.xyz;
    let H = normalize(V + L);
    col += G.sunColor.rgb * pow(max(dot(N, H), 0.0), 240.0) * G.sunDir.w * 2.2;
    alpha = clamp(O.albedo.a + fres * 0.25, 0.0, 1.0);
    return vec4f(applyFog(col, in.worldPos), alpha);
  } else {
    // ---- PBR est\xE1ndar ----
    let mapCol = textureSampleGrad(albedoTex, linSampler, in.uv, duvX, duvY);
    if (O.extra.x > 0.001 && O.flags.y < 0.0 && mapCol.a < O.extra.x) { discard; }
    albedo *= mapCol.rgb;
    let nTex = textureSampleGrad(normalTex, linSampler, in.uv, duvX, duvY).rgb;
    if (O.flags.y >= 0.0) {
      // Apex 9: albedo/normal/roughness reales de la familia PBR
      let fam = textureSampleGrad(familyTex, linSampler, in.uv * O.flags.z, i32(O.flags.y), duvX * O.flags.z, duvY * O.flags.z);
      let nr = textureSampleGrad(familyNR, linSampler, in.uv * O.flags.z, i32(O.flags.y), duvX * O.flags.z, duvY * O.flags.z);
      // Apex 10: alpha-test de tarjetas de follaje (recorte real, sin blend)
      if (O.extra.x > 0.001 && fam.a < O.extra.x) { discard; }
      albedo *= fam.rgb * 1.35;
      roughness = clamp(mix(roughness, nr.a, 0.7), 0.03, 1.0);
      let tn = normalize(nr.rgb * 2.0 - 1.0);
      N = perturbNormal(N, dpx, dpy, duvX * O.flags.z, duvY * O.flags.z, vec2f(tn.x, tn.y) * 0.4, 0.6 * O.flags.w);
    }
    if (nTex.b > 0.01 && length(nTex - vec3f(0.5, 0.5, 1.0)) > 0.01) {
      let tn = normalize(nTex * 2.0 - 1.0);
      N = perturbNormal(N, dpx, dpy, duvX, duvY, vec2f(tn.x, tn.y) * 0.35, O.flags.w * 0.8);
    }
  }

  let F0 = mix(vec3f(0.04), albedo, metallic);
  let clearcoat = O.pbr.w;
  let ccRough = clamp(O.pbr2.x, 0.03, 1.0);
  let sheen = O.pbr2.y;
  let subsurface = O.pbr2.z;

  // sol con CSM
  let Lsun = -G.sunDir.xyz;
  let shadow = shadowFactor(in.worldPos, in.viewZ, max(dot(N, Lsun), 0.0));
  let sunRad = G.sunColor.rgb * G.sunDir.w * shadow;
  var lit = evalLight(N, V, Lsun, sunRad, albedo, metallic, roughness, F0, clearcoat, ccRough, sheen, O.sheenColor.rgb, subsurface);
  var color = lit.diffuse + lit.specular;

  // ambiente: IBL difuso SH del HDRI real + hemisf\xE9rico de respaldo
  let hemi = mix(G.ambient.rgb * 0.45, G.ambient.rgb * 1.25, N.y * 0.5 + 0.5);
  var ambientCol = hemi * G.ambient.w;
  if (G.env.z > 0.001) {
    ambientCol = mix(ambientCol, shIrradiance(N) * G.env.z, 0.55);
  }
  color += albedo * ambientCol * ao * (1.0 - metallic * 0.7);
  let envF = fresnelSchlick(max(dot(N, V), 0.0), F0);
  var envSpec = skyApprox(reflect(-V, N));
  if (G.env.w > 0.001) {
    // IBL especular: HDRI prefiltrado por mip seg\xFAn rugosidad.
    let lod = roughness * 6.0;
    envSpec = textureSampleLevel(envTex, linSampler, envUV(reflect(-V, N), G.env.x), lod).rgb * G.env.w * 1.6;
  }
  color += envSpec * envF * pow(1.0 - roughness, 2.0) * ao * 0.55;
  // Apex 10: translucidez de hoja a contraluz (sol tras la tarjeta)
  if (O.extra.y > 0.001) {
    let back = pow(max(dot(V, -Lsun), 0.0), 3.0) * O.extra.y;
    color += albedo * G.sunColor.rgb * back * shadow * 0.9;
  }

  // luces puntuales por tile (compute culling)
  let tileX = u32(in.clip.x) / 16u;
  let tileY = u32(in.clip.y) / 16u;
  let tileIdx = tileY * u32(G.misc.y) + tileX;
  let lightCount = tileCounts[tileIdx];
  for (var i = 0u; i < lightCount; i++) {
    let li = tileIndices[tileIdx * 64u + i];
    let lp = pointLights[li * 2u];
    let lc = pointLights[li * 2u + 1u];
    let toL = lp.xyz - in.worldPos;
    let dist = length(toL);
    if (dist > lp.w) { continue; }
    let atten = pow(clamp(1.0 - dist / lp.w, 0.0, 1.0), 2.0) / max(dist * dist, 0.05);
    let rad = lc.rgb * lc.w * atten;
    let res = evalLight(N, V, toL / max(dist, 1e-4), rad, albedo, metallic, roughness, F0, clearcoat, ccRough, sheen, O.sheenColor.rgb, subsurface);
    color += res.diffuse + res.specular;
  }

  color += O.emissive.rgb * O.emissive.w;
  // transmisi\xF3n aproximada: tinte transl\xFAcido hacia el sol (no es refracci\xF3n real)
  if (O.pbr2.w > 0.001) {
    let through = pow(max(dot(V, -Lsun), 0.0), 3.0) * O.pbr2.w;
    color += albedo * G.sunColor.rgb * through * 0.8;
    alpha = clamp(alpha * (1.0 - O.pbr2.w * 0.55), 0.05, 1.0);
  }
  return vec4f(applyFog(color, in.worldPos), alpha);
}
fn applyFog(color: vec3f, wp: vec3f) -> vec3f {
  let dist = length(G.camPos.xyz - wp);
  let density = G.fog.w;
  var fogFactor = 1.0 - exp(-density * density * dist * dist * 90.0);
  // niebla por altura: m\xE1s densa cerca del suelo
  let heightFog = exp(-max(wp.y, 0.0) * 0.06) * clamp(dist * 0.0022, 0.0, 0.34) * step(0.0001, density);
  // Techo 0.88: ni la silueta m\xE1s lejana se convierte en niebla plana.
  fogFactor = clamp(max(fogFactor, heightFog * min(density * 140.0, 1.0)), 0.0, 0.88);
  return mix(color, G.fog.rgb, fogFactor);
}
`;
  var DEPTH_WGSL = GLOBAL_WGSL + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var<uniform> O: Obj;
@group(0) @binding(2) var familyTex: texture_2d_array<f32>;
@group(0) @binding(3) var linSampler: sampler;
@group(0) @binding(10) var<storage, read> instances: array<vec4f>;
struct VSIn {
  @location(0) position: vec3f,
  @location(2) uv: vec2f,
  @builtin(instance_index) instanceIndex: u32,
};
struct DepthOut { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
fn transformLocal(in: VSIn) -> vec3f {
  var local = in.position;
  if (O.flags2.z > 0.5) {
    let b = in.instanceIndex * 4u;
    let p0 = instances[b]; let q = instances[b + 1u]; let s = instances[b + 2u];
    local = quatRotate(q, local * s.xyz) + p0.xyz;
  }
  let windAmt = O.flags2.y * G.fogParams.y;
  if (windAmt > 0.001) {
    var phase = 0.0;
    if (O.flags2.z > 0.5) { phase = instances[in.instanceIndex * 4u].w; }
    let sway = sin(G.camPos.w * 1.7 + phase * 6.2831 + local.x * 0.15 + local.z * 0.11);
    let h = clamp(in.position.y * 0.25, 0.0, 1.5);
    local += G.windDir.xyz * sway * windAmt * h * 0.12;
  }
  return (O.model * vec4f(local, 1.0)).xyz;
}
@vertex fn vsDepth(in: VSIn) -> @builtin(position) vec4f {
  return G.viewProj * vec4f(transformLocal(in), 1.0);
}
@fragment fn fsDepth() {}
`;
  var SHADOW_WGSL = GLOBAL_WGSL + /* wgsl */
  `
struct Cascade { vp: mat4x4f, misc: vec4f };
@group(0) @binding(0) var<uniform> C: Cascade;
@group(0) @binding(1) var<uniform> O: Obj;
@group(0) @binding(10) var<storage, read> instances: array<vec4f>;
struct VSIn {
  @location(0) position: vec3f,
  @builtin(instance_index) instanceIndex: u32,
};
@vertex fn vsShadow(in: VSIn) -> @builtin(position) vec4f {
  var local = in.position;
  if (O.flags2.z > 0.5) {
    let b = in.instanceIndex * 4u;
    let p0 = instances[b]; let q = instances[b + 1u]; let s = instances[b + 2u];
    local = quatRotate(q, local * s.xyz) + p0.xyz;
  }
  let wp = (O.model * vec4f(local, 1.0)).xyz;
  return C.vp * vec4f(wp, 1.0);
}
@fragment fn fsShadow() {}
`;

  // src/renderer/shaders2.ts
  var SKY_WGSL = GLOBAL_WGSL + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var envTex: texture_2d<f32>;
@group(0) @binding(2) var envSampler: sampler;
struct VSOut { @builtin(position) clip: vec4f, @location(0) ndc: vec2f };
@vertex fn vsSky(@builtin(vertex_index) vi: u32) -> VSOut {
  var out: VSOut;
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  out.ndc = p * 2.0 - 1.0;
  out.clip = vec4f(out.ndc, 1.0, 1.0);
  return out;
}
@fragment fn fsSky(in: VSOut) -> @location(0) vec4f {
  let farPoint = G.invViewProj * vec4f(in.ndc, 1.0, 1.0);
  let dir = normalize(farPoint.xyz / farPoint.w - G.camPos.xyz);
  let sunDir = -G.sunDir.xyz;
  let mu = max(dot(dir, sunDir), 0.0);
  let t = clamp(dir.y, -1.0, 1.0);
  // atm\xF3sfera anal\xEDtica simplificada (gradiente + dispersi\xF3n hacia el sol)
  // Horizonte c\xE1lido (niebla te\xF1ida hacia el sol) y cenit azul saturado:
  // el azul baja hasta cerca del horizonte (exponente 0.42) para que el
  // cielo no salga gris\xE1ceo.
  let warm = clamp(pow(mu, 3.0) * 0.85 + 0.15, 0.0, 1.0);
  let horizon = mix(G.fog.rgb * 0.95, G.fog.rgb * vec3f(1.22, 0.94, 0.66), warm);
  let zenith = G.sky.rgb * 1.5;
  // Banda de horizonte fina: a 13 grados de elevaci\xF3n ya domina el azul.
  var col = mix(horizon, zenith, pow(clamp(t * 5.0, 0.0, 1.0), 0.60));
  col = mix(col, G.fog.rgb * 0.80, 1.0 - smoothstep(-0.25, 0.0, t));
  if (G.env.y > 0.001) {
    // Apex 10: cielo HDRI real (equirect tonemapeado del HDRI CC0),
    // atenuado de noche y con niebla de horizonte para coser con el mundo.
    let envCol = textureSampleLevel(envTex, envSampler, envUV(dir, G.env.x), 0.0).rgb;
    let dayFade = clamp(sunDir.y * 3.0 + 0.55, 0.08, 1.0);
    var hdri = envCol * G.env.y * 1.7 * dayFade;
    hdri = mix(hdri, G.fog.rgb, (1.0 - smoothstep(-0.02, 0.16, t)) * 0.45);
    col = mix(col, hdri, 0.92);
  }
  col += G.sunColor.rgb * pow(mu, 8.0) * 0.16 * G.sunDir.w;
  col += G.sunColor.rgb * pow(mu, 90.0) * 0.55 * G.sunDir.w;
  // disco solar (contenido: brilla para el bloom sin convertirse en mancha)
  let disc = smoothstep(0.99955, 0.99985, mu);
  col += G.sunColor.rgb * disc * 8.0 * G.sunDir.w;
  // nubes fbm en plano proyectado
  let cloudCover = G.misc.z;
  if (dir.y > 0.015 && cloudCover > 0.01) {
    let cuv = dir.xz / (dir.y + 0.12) * 0.55 + vec2f(G.camPos.w * 0.004, G.camPos.w * 0.0016);
    let n = fbm(cuv * 1.6);
    let n2 = fbm(cuv * 4.2 + 7.3);
    var density = smoothstep(1.0 - cloudCover * 0.85, 1.15 - cloudCover * 0.85, n * 0.75 + n2 * 0.35);
    density *= smoothstep(0.015, 0.22, dir.y);
    let cloudLight = mix(vec3f(0.42, 0.46, 0.55), vec3f(1.05, 1.0, 0.95), clamp(mu * 1.4 + 0.35, 0.0, 1.0));
    let cloudCol = cloudLight * (0.55 + 0.65 * n2) * (0.30 + G.sunDir.w * 0.30);
    col = mix(col, cloudCol, clamp(density, 0.0, 1.0) * select(0.88, 0.45, G.env.y > 0.001));
  }
  // estrellas cuando el sol est\xE1 bajo
  let night = clamp(-sunDir.y * 2.2, 0.0, 1.0);
  if (night > 0.01 && dir.y > 0.0) {
    let sp = dir.xz / (dir.y + 0.4) * 90.0;
    let star = step(0.9985, hash12(floor(sp))) * night;
    col += vec3f(star) * (0.6 + 0.4 * sin(G.camPos.w * 3.0 + hash12(floor(sp) + 4.0) * 40.0));
  }
  return vec4f(col, 1.0);
}
`;
  var PARTICLE_WGSL = GLOBAL_WGSL + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
struct PParams { color: vec4f, colorEnd: vec4f, misc: vec4f };
@group(0) @binding(1) var<uniform> P: PParams;
@group(0) @binding(2) var<storage, read> particles: array<vec4f>;
// particles: 2 vec4 por part\xEDcula: (pos, life01), (size, seed, 0, 0)
struct VSOut { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) life: f32, @location(2) seed: f32 };
@vertex fn vsParticle(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VSOut {
  var out: VSOut;
  let p = particles[ii * 2u];
  let q = particles[ii * 2u + 1u];
  let corner = vec2f(f32(vi & 1u), f32((vi >> 1u) & 1u)) * 2.0 - 1.0;
  // billboard en espacio de vista
  let viewPos = (G.view * vec4f(p.xyz, 1.0)).xyz;
  let size = q.x * P.misc.x * (0.6 + p.w * 0.8);
  let vp = viewPos + vec3f(corner * size, 0.0);
  // proyectar usando viewProj * invView aproximado: reconstruir con ejes de c\xE1mara
  let right = vec3f(G.view[0][0], G.view[1][0], G.view[2][0]);
  let up = vec3f(G.view[0][1], G.view[1][1], G.view[2][1]);
  let wp = p.xyz + (right * corner.x + up * corner.y) * size;
  out.clip = G.viewProj * vec4f(wp, 1.0);
  out.uv = corner;
  out.life = p.w;
  out.seed = q.y;
  return out;
}
@fragment fn fsParticle(in: VSOut) -> @location(0) vec4f {
  let d = length(in.uv);
  if (d > 1.0) { discard; }
  let soft = 1.0 - smoothstep(0.15, 1.0, d);
  let flicker = 0.85 + 0.3 * sin(G.camPos.w * 11.0 + in.seed * 43.0);
  let col = mix(P.colorEnd.rgb, P.color.rgb, in.life) * flicker;
  let alpha = soft * P.color.a * clamp(in.life * 1.6, 0.0, 1.0);
  return vec4f(col * P.misc.y, alpha);
}
`;
  var FULLSCREEN_VS = (
    /* wgsl */
    `
struct VSOut { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vsFull(@builtin(vertex_index) vi: u32) -> VSOut {
  var out: VSOut;
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  // uv con origen arriba-izquierda (convenci\xF3n de texturas WebGPU):
  // p.y=1 es clip y=+1 (arriba) y debe dar uv.y=0. Sin el volteo, cada
  // pasada fullscreen espejaba verticalmente bloom/AO/historia TAA.
  out.uv = vec2f(p.x, 1.0 - p.y);
  out.clip = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  return out;
}
`
  );
  var SSAO_WGSL = GLOBAL_WGSL + FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var depthTex: texture_depth_2d;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
fn worldFromDepth(uv: vec2f, depth: f32) -> vec3f {
  let ndc = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth, 1.0);
  let wp = G.invViewProj * ndc;
  return wp.xyz / wp.w;
}
@fragment fn fsSSAO(in: VSOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depthTex));
  let coord = vec2i(in.uv * dims);
  let depth = textureLoad(depthTex, coord, 0);
  let wp = worldFromDepth(in.uv, min(depth, 0.99999));
  let viewPos = (G.view * vec4f(wp, 1.0)).xyz;
  // normal desde derivadas de la posici\xF3n mundial (flujo uniforme)
  let dpx = dpdx(wp); let dpy = dpdy(wp);
  if (depth >= 0.99999) { return vec4f(1.0); }
  var N = normalize(cross(dpy, dpx));
  if (dot(N, G.camPos.xyz - wp) < 0.0) { N = -N; }
  let radius = P.misc.x;
  let intensity = P.misc.y;
  var occlusion = 0.0;
  let samples = 12;
  let rot = hash12(in.uv * dims) * 6.2831;
  for (var i = 0; i < samples; i++) {
    let fi = f32(i);
    let ang = rot + fi * 2.39996;
    let r = radius * (0.25 + 0.75 * (fi + 0.5) / f32(samples));
    // direcci\xF3n hemisf\xE9rica construida con tangentes arbitrarias
    let tangent = normalize(cross(N, vec3f(0.0, 1.0, 0.001)));
    let bitangent = cross(N, tangent);
    let dir = normalize(tangent * cos(ang) + bitangent * sin(ang) + N * 1.4);
    let sampleWorld = wp + dir * r;
    let clip = G.viewProj * vec4f(sampleWorld, 1.0);
    if (clip.w <= 0.0) { continue; }
    let suv = vec2f(clip.x / clip.w * 0.5 + 0.5, 0.5 - clip.y / clip.w * 0.5);
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) { continue; }
    let sDepth = textureLoad(depthTex, vec2i(suv * dims), 0);
    let sWorld = worldFromDepth(suv, sDepth);
    let sViewZ = -(G.view * vec4f(sWorld, 1.0)).z;
    let sampleViewZ = -(G.view * vec4f(sampleWorld, 1.0)).z;
    let rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(-viewPos.z - sViewZ), 0.001));
    if (sViewZ < sampleViewZ - 0.03) { occlusion += rangeCheck; }
  }
  let ao = clamp(1.0 - (occlusion / f32(samples)) * intensity, 0.0, 1.0);
  return vec4f(ao, ao, ao, 1.0);
}
`;
  var BLUR_WGSL = FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { dir: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
@fragment fn fsBlur(in: VSOut) -> @location(0) vec4f {
  let texel = P.dir.xy;
  var sum = textureSample(tex, samp, in.uv).rgb * 0.227;
  sum += textureSample(tex, samp, in.uv + texel * 1.3846).rgb * 0.316;
  sum += textureSample(tex, samp, in.uv - texel * 1.3846).rgb * 0.316;
  sum += textureSample(tex, samp, in.uv + texel * 3.2308).rgb * 0.0703;
  sum += textureSample(tex, samp, in.uv - texel * 3.2308).rgb * 0.0703;
  return vec4f(sum, 1.0);
}
`;
  var BLOOM_DOWN_WGSL = FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
// misc: texelX, texelY, threshold, knee
fn bright(c: vec3f) -> vec3f {
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let soft = clamp((lum - P.misc.z + P.misc.w) / (2.0 * P.misc.w), 0.0, 1.0);
  let w = max(soft * soft, step(P.misc.z, lum));
  return c * w;
}
@fragment fn fsBloomDown(in: VSOut) -> @location(0) vec4f {
  let t = P.misc.xy;
  var sum = vec3f(0.0);
  // dual-Kawase simplificado 5 taps con pesos
  sum += textureSample(tex, samp, in.uv).rgb * 4.0;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, -t.y)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, -t.y)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, t.y)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, t.y)).rgb;
  sum /= 8.0;
  if (P.misc.z > 0.0) { sum = bright(sum); }
  return vec4f(sum, 1.0);
}
`;
  var BLOOM_UP_WGSL = FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
@fragment fn fsBloomUp(in: VSOut) -> @location(0) vec4f {
  let t = P.misc.xy;
  var sum = vec3f(0.0);
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x * 2.0, 0.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, t.y)).rgb * 2.0;
  sum += textureSample(tex, samp, in.uv + vec2f(0.0, t.y * 2.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, t.y)).rgb * 2.0;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x * 2.0, 0.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(t.x, -t.y)).rgb * 2.0;
  sum += textureSample(tex, samp, in.uv + vec2f(0.0, -t.y * 2.0)).rgb;
  sum += textureSample(tex, samp, in.uv + vec2f(-t.x, -t.y)).rgb * 2.0;
  return vec4f(sum / 12.0 * P.misc.z, 1.0);
}
`;
  var COMPOSITE_WGSL = GLOBAL_WGSL + FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var hdrTex: texture_2d<f32>;
@group(0) @binding(2) var bloomTex: texture_2d<f32>;
@group(0) @binding(3) var aoTex: texture_2d<f32>;
@group(0) @binding(4) var depthTex: texture_depth_2d;
@group(0) @binding(5) var historyTex: texture_2d<f32>;
@group(0) @binding(6) var samp: sampler;
struct Params {
  misc: vec4f,   // exposure, tonemapMode(0 AgX 1 ACES), bloomStrength, aoStrength
  misc2: vec4f,  // vignette, saturation, godRayStrength, taaBlend (0 = off)
  sunScreen: vec4f, // xy uv del sol, z visible, w aspect
  grade: vec4f,  // contraste, temperatura, tinte, gamma
};
@group(0) @binding(7) var<uniform> P: Params;

fn aces(x: vec3f) -> vec3f {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));
}
fn agx(x: vec3f) -> vec3f {
  // AgX aproximado: matriz de entrada, curva sigmoide en log2, matriz de salida
  let m1 = mat3x3f(
    vec3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051),
    vec3f(0.0784335999999992, 0.878468636469772, 0.0784336),
    vec3f(0.0792237451477643, 0.0791661274605434, 0.879142973793104));
  let m2 = mat3x3f(
    vec3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438),
    vec3f(-0.0980208811401368, 1.15190312990417, -0.0980434501171241),
    vec3f(-0.0990297440797205, -0.0989611768448433, 1.15107367264116));
  var c = m1 * max(x, vec3f(0.0));
  let minEv = -12.47393; let maxEv = 4.026069;
  c = clamp(log2(max(c, vec3f(1e-10))), vec3f(minEv), vec3f(maxEv));
  c = (c - minEv) / (maxEv - minEv);
  let c2 = c * c; let c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = m2 * c;
  return clamp(c, vec3f(0.0), vec3f(1.0));
}
struct CompositeOut { @location(0) history: vec4f, @location(1) full: vec4f };
@fragment fn fsComposite(in: VSOut) -> CompositeOut {
  var hdr = textureSampleLevel(hdrTex, samp, in.uv, 0.0).rgb;
  // TAA: reproyecci\xF3n por profundidad + clamp de vecindario
  if (P.misc2.w > 0.001) {
    let dims = vec2f(textureDimensions(depthTex));
    let depth = textureLoad(depthTex, vec2i(in.uv * dims), 0);
    let ndc = vec4f(in.uv.x * 2.0 - 1.0, 1.0 - in.uv.y * 2.0, depth, 1.0);
    let wp4 = G.invViewProj * ndc;
    let wp = wp4.xyz / wp4.w;
    let prevClip = G.prevViewProj * vec4f(wp, 1.0);
    if (prevClip.w > 0.0) {
      let prevUv = vec2f(prevClip.x / prevClip.w * 0.5 + 0.5, 0.5 - prevClip.y / prevClip.w * 0.5);
      if (prevUv.x >= 0.0 && prevUv.x <= 1.0 && prevUv.y >= 0.0 && prevUv.y <= 1.0) {
        var history = textureSampleLevel(historyTex, samp, prevUv, 0.0).rgb;
        // clamp al rango del vecindario 3x3 actual
        let texel = 1.0 / vec2f(textureDimensions(hdrTex));
        var mn = hdr; var mx = hdr;
        for (var y = -1; y <= 1; y++) {
          for (var x = -1; x <= 1; x++) {
            let s = textureSampleLevel(hdrTex, samp, in.uv + vec2f(f32(x), f32(y)) * texel, 0.0).rgb;
            mn = min(mn, s); mx = max(mx, s);
          }
        }
        history = clamp(history, mn, mx);
        hdr = mix(hdr, history, P.misc2.w);
      }
    }
  }
  var out: CompositeOut;
  out.history = vec4f(hdr, 1.0);
  let ao = textureSampleLevel(aoTex, samp, in.uv, 0.0).r;
  hdr *= mix(1.0, ao, P.misc.w);
  hdr += textureSampleLevel(bloomTex, samp, in.uv, 0.0).rgb * P.misc.z;
  // god rays radiales hacia el sol
  if (P.misc2.z > 0.001 && P.sunScreen.z > 0.5) {
    let delta = (P.sunScreen.xy - in.uv) / 24.0;
    var pos = in.uv;
    var rays = vec3f(0.0);
    var decay = 1.0;
    for (var i = 0; i < 24; i++) {
      pos += delta;
      let s = textureSampleLevel(hdrTex, samp, pos, 0.0).rgb;
      let lum = dot(s, vec3f(0.2126, 0.7152, 0.0722));
      // Solo brillos reales (disco solar, fuego): el cielo con niebla
      // (~0.6-1.0) no debe generar un velo de god rays sobre todo el frame.
      rays += s * smoothstep(1.4, 3.5, lum) * decay;
      decay *= 0.92;
    }
    hdr += rays / 24.0 * P.misc2.z;
  }
  // history = solo escena resuelta por TAA (sin bloom/AO: sin realimentaci\xF3n)
  out.full = vec4f(hdr, 1.0);
  return out;
}
`;
  var GRADE_WGSL = FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params {
  misc: vec4f,
  misc2: vec4f,
  sunScreen: vec4f,
  grade: vec4f,
};
@group(0) @binding(2) var<uniform> P: Params;
fn aces(x: vec3f) -> vec3f {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));
}
fn agx(x: vec3f) -> vec3f {
  let m1 = mat3x3f(
    vec3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051),
    vec3f(0.0784335999999992, 0.878468636469772, 0.0784336),
    vec3f(0.0792237451477643, 0.0791661274605434, 0.879142973793104));
  let m2 = mat3x3f(
    vec3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438),
    vec3f(-0.0980208811401368, 1.15190312990417, -0.0980434501171241),
    vec3f(-0.0990297440797205, -0.0989611768448433, 1.15107367264116));
  var c = m1 * max(x, vec3f(0.0));
  let minEv = -12.47393; let maxEv = 4.026069;
  c = clamp(log2(max(c, vec3f(1e-10))), vec3f(minEv), vec3f(maxEv));
  c = (c - minEv) / (maxEv - minEv);
  let c2 = c * c; let c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = m2 * c;
  return clamp(c, vec3f(0.0), vec3f(1.0));
}
@fragment fn fsGrade(in: VSOut) -> @location(0) vec4f {
  let hdr = textureSampleLevel(tex, samp, in.uv, 0.0).rgb;
  var col = hdr * P.misc.x;
  if (P.misc.y < 0.5) { col = agx(col); } else { col = aces(col); }
  let lum = dot(col, vec3f(0.2126, 0.7152, 0.0722));
  col = mix(vec3f(lum), col, P.misc2.y);
  col = (col - 0.5) * P.grade.x + 0.5;
  col *= vec3f(1.0 + P.grade.y * 0.12, 1.0 + P.grade.z * 0.06, 1.0 - P.grade.y * 0.12);
  col = pow(clamp(col, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / max(P.grade.w, 0.2)));
  let d = distance(in.uv, vec2f(0.5));
  col *= 1.0 - P.misc2.x * smoothstep(0.45, 0.95, d);
  // Apex 10: grano f\xEDlmico sutil (misc2.z = fuerza, misc2.w = semilla tiempo)
  if (P.misc2.z > 0.001) {
    let g = fract(sin(dot(in.uv * vec2f(1920.0, 1080.0) + P.misc2.w, vec2f(12.9898, 78.233))) * 43758.5453);
    col += (g - 0.5) * P.misc2.z * (1.0 - lum * 0.6);
  }
  return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;
  var FXAA_WGSL = FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.299, 0.587, 0.114)); }
@fragment fn fsFXAA(in: VSOut) -> @location(0) vec4f {
  let t = P.misc.xy;
  let c = textureSampleLevel(tex, samp, in.uv, 0.0).rgb;
  let nw = textureSampleLevel(tex, samp, in.uv + vec2f(-t.x, -t.y), 0.0).rgb;
  let ne = textureSampleLevel(tex, samp, in.uv + vec2f(t.x, -t.y), 0.0).rgb;
  let sw = textureSampleLevel(tex, samp, in.uv + vec2f(-t.x, t.y), 0.0).rgb;
  let se = textureSampleLevel(tex, samp, in.uv + vec2f(t.x, t.y), 0.0).rgb;
  let lc = luma(c);
  let lMin = min(lc, min(min(luma(nw), luma(ne)), min(luma(sw), luma(se))));
  let lMax = max(lc, max(max(luma(nw), luma(ne)), max(luma(sw), luma(se))));
  if (lMax - lMin < 0.0312) { return vec4f(c, 1.0); }
  var dir = vec2f(-((luma(nw) + luma(ne)) - (luma(sw) + luma(se))),
                   ((luma(nw) + luma(sw)) - (luma(ne) + luma(se))));
  let reduce = max((luma(nw) + luma(ne) + luma(sw) + luma(se)) * 0.03125, 0.0078125);
  let rcpMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
  dir = clamp(dir * rcpMin, vec2f(-8.0), vec2f(8.0)) * t;
  let a = 0.5 * (textureSampleLevel(tex, samp, in.uv + dir * (1.0 / 3.0 - 0.5), 0.0).rgb +
                 textureSampleLevel(tex, samp, in.uv + dir * (2.0 / 3.0 - 0.5), 0.0).rgb);
  let b = a * 0.5 + 0.25 * (textureSampleLevel(tex, samp, in.uv + dir * -0.5, 0.0).rgb +
                             textureSampleLevel(tex, samp, in.uv + dir * 0.5, 0.0).rgb);
  if (luma(b) < lMin || luma(b) > lMax) { return vec4f(a, 1.0); }
  return vec4f(b, 1.0);
}
`;
  var LIGHT_CULL_WGSL = GLOBAL_WGSL + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var<storage, read> pointLights: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> tileCounts: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> tileIndices: array<u32>;
fn tileRay(ndc: vec2f) -> vec3f {
  let p = G.invViewProj * vec4f(ndc, 1.0, 1.0);
  return normalize(p.xyz / p.w - G.camPos.xyz);
}
@compute @workgroup_size(64) fn csLightCull(@builtin(global_invocation_id) gid: vec3u) {
  let tilesX = u32(G.misc.y);
  let tilesY = u32(ceil(G.screen.y / 16.0));
  let tileIdx = gid.x;
  if (tileIdx >= tilesX * tilesY) { return; }
  let tx = tileIdx % tilesX;
  let ty = tileIdx / tilesX;
  let x0 = f32(tx * 16u) / G.screen.x * 2.0 - 1.0;
  let x1 = f32((tx + 1u) * 16u) / G.screen.x * 2.0 - 1.0;
  let y0 = 1.0 - f32(ty * 16u) / G.screen.y * 2.0;
  let y1 = 1.0 - f32((ty + 1u) * 16u) / G.screen.y * 2.0;
  let r00 = tileRay(vec2f(x0, y0));
  let r10 = tileRay(vec2f(x1, y0));
  let r01 = tileRay(vec2f(x0, y1));
  let r11 = tileRay(vec2f(x1, y1));
  let centerDir = normalize(r00 + r11);
  // 4 planos por el origen de c\xE1mara, normales hacia el interior del tile
  var planes: array<vec3f, 4>;
  planes[0] = normalize(cross(r01, r00));
  planes[1] = normalize(cross(r10, r11));
  planes[2] = normalize(cross(r00, r10));
  planes[3] = normalize(cross(r11, r01));
  for (var i = 0; i < 4; i++) {
    if (dot(planes[i], centerDir) < 0.0) { planes[i] = -planes[i]; }
  }
  atomicStore(&tileCounts[tileIdx], 0u);
  let lightCount = u32(G.misc.x);
  for (var li = 0u; li < lightCount; li++) {
    let lp = pointLights[li * 2u];
    let rel = lp.xyz - G.camPos.xyz;
    let dist = length(rel);
    if (dist - lp.w > G.fogParams.w) { continue; }
    var inside = true;
    for (var i = 0; i < 4; i++) {
      if (dot(planes[i], rel) < -lp.w) { inside = false; break; }
    }
    if (!inside) { continue; }
    let slot = atomicAdd(&tileCounts[tileIdx], 1u);
    if (slot < 64u) {
      tileIndices[tileIdx * 64u + slot] = li;
    } else {
      atomicStore(&tileCounts[tileIdx], 64u);
    }
  }
}
`;
  var INSTANCE_CULL_WGSL = (
    /* wgsl */
    `
struct CullParams {
  model: mat4x4f,
  planes: array<vec4f, 6>,
  camPosDist: vec4f,
  bounds: vec4f,
  counts: vec4f,
};
@group(0) @binding(0) var<uniform> P: CullParams;
@group(0) @binding(1) var<storage, read> src: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> dst: array<vec4f>;
struct Indirect { indexCount: u32, instanceCount: atomic<u32>, firstIndex: u32, baseVertex: i32, firstInstance: u32 };
@group(0) @binding(3) var<storage, read_write> indirect: Indirect;
@compute @workgroup_size(64) fn csInstanceCull(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u32(P.counts.x)) { return; }
  let b = i * 4u;
  let p0 = src[b];
  let s = src[b + 2u];
  let centerLocal = p0.xyz + P.bounds.xyz * s.xyz;
  let center = (P.model * vec4f(centerLocal, 1.0)).xyz;
  let maxScale = max(s.x, max(s.y, s.z));
  let modelScale = max(length(P.model[0].xyz), max(length(P.model[1].xyz), length(P.model[2].xyz)));
  let radius = P.bounds.w * maxScale * modelScale;
  if (P.camPosDist.w > 0.0 && distance(center, P.camPosDist.xyz) - radius > P.camPosDist.w) { return; }
  for (var k = 0; k < 6; k++) {
    let plane = P.planes[k];
    if (dot(plane.xyz, center) + plane.w < -radius) { return; }
  }
  let slot = atomicAdd(&indirect.instanceCount, 1u);
  let d = slot * 4u;
  dst[d] = src[b];
  dst[d + 1u] = src[b + 1u];
  dst[d + 2u] = src[b + 2u];
  dst[d + 3u] = src[b + 3u];
}
`
  );
  var LUMINANCE_WGSL = (
    /* wgsl */
    `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var<storage, read_write> accum: array<atomic<u32>, 2>;
@compute @workgroup_size(8, 8) fn csLuminance(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= 32u || gid.y >= 32u) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / 32.0;
  let c = textureSampleLevel(tex, samp, uv, 0.0).rgb;
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let logLum = clamp(log2(max(lum, 1e-4)), -10.0, 10.0);
  atomicAdd(&accum[0], u32((logLum + 10.0) * 1024.0));
  atomicAdd(&accum[1], 1u);
}
`
  );
  var STOCH_AO_WGSL = GLOBAL_WGSL + FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var<uniform> G: Global;
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var planTex: texture_2d<f32>;
struct Params { misc: vec4f };
@group(0) @binding(3) var<uniform> P: Params;
fn worldFromDepth(uv: vec2f, depth: f32) -> vec3f {
  let ndc = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth, 1.0);
  let wp = G.invViewProj * ndc;
  return wp.xyz / wp.w;
}
@fragment fn fsStochAO(in: VSOut) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(depthTex));
  let coord = vec2i(in.uv * dims);
  let depth = textureLoad(depthTex, coord, 0);
  let wp = worldFromDepth(in.uv, min(depth, 0.99999));
  let viewPos = (G.view * vec4f(wp, 1.0)).xyz;
  let dpx = dpdx(wp); let dpy = dpdy(wp);
  if (depth >= 0.99999) { return vec4f(1.0); }
  var N = normalize(cross(dpy, dpx));
  if (dot(N, G.camPos.xyz - wp) < 0.0) { N = -N; }
  let radius = P.misc.x;
  let intensity = P.misc.y;
  let frameSeed = P.misc.z;
  let planDims = vec2i(textureDimensions(planTex));
  let extra = textureLoad(planTex, vec2i(in.uv * vec2f(planDims)), 0).r * 14.0;
  let samples = i32(clamp(2.0 + extra, 2.0, 16.0));
  var occlusion = 0.0;
  let rot = hash12(in.uv * dims + frameSeed * 17.31) * 6.2831;
  let tangent = normalize(cross(N, vec3f(0.0, 1.0, 0.001)));
  let bitangent = cross(N, tangent);
  for (var i = 0; i < 16; i++) {
    if (i >= samples) { break; }
    let fi = f32(i);
    let ang = rot + fi * 2.39996;
    let r = radius * (0.25 + 0.75 * (fi + 0.5) / f32(samples));
    let dir = normalize(tangent * cos(ang) + bitangent * sin(ang) + N * 1.4);
    let sampleWorld = wp + dir * r;
    let clip = G.viewProj * vec4f(sampleWorld, 1.0);
    if (clip.w <= 0.0) { continue; }
    let suv = vec2f(clip.x / clip.w * 0.5 + 0.5, 0.5 - clip.y / clip.w * 0.5);
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) { continue; }
    let sDepth = textureLoad(depthTex, vec2i(suv * dims), 0);
    let sWorld = worldFromDepth(suv, sDepth);
    let sViewZ = -(G.view * vec4f(sWorld, 1.0)).z;
    let sampleViewZ = -(G.view * vec4f(sampleWorld, 1.0)).z;
    let rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(-viewPos.z - sViewZ), 0.001));
    if (sViewZ < sampleViewZ - 0.03) { occlusion += rangeCheck; }
  }
  let ao = clamp(1.0 - (occlusion / f32(samples)) * intensity, 0.0, 1.0);
  return vec4f(ao, ao, ao, 1.0);
}
`;
  var ADAN_DENOISE_WGSL = FULLSCREEN_VS + /* wgsl */
  `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var depthTex: texture_depth_2d;
struct Params { misc: vec4f };
@group(0) @binding(2) var<uniform> P: Params;
@fragment fn fsAdanDenoise(in: VSOut) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(tex));
  let coord = vec2i(in.uv * vec2f(dims));
  let c = textureLoad(tex, coord, 0).r;
  let depthDims = vec2f(textureDimensions(depthTex));
  let cDepth = textureLoad(depthTex, vec2i(in.uv * depthDims), 0);
  var sw = 0.0;
  var s = 0.0;
  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      let qCoord = clamp(coord + vec2i(dx, dy), vec2i(0), dims - vec2i(1));
      let q = textureLoad(tex, qCoord, 0).r;
      let qUv = (vec2f(qCoord) + 0.5) / vec2f(dims);
      let qDepth = textureLoad(depthTex, vec2i(qUv * depthDims), 0);
      let dd = (q - c) / 0.12;
      let depthW = 1.0 / (1.0 + abs(qDepth - cDepth) * 400.0);
      let base = select(1.0, 2.0, dx == 0 && dy == 0);
      let wt = base / (1.0 + dd * dd) * depthW;
      sw += wt;
      s += wt * q;
    }
  }
  let denoised = s / max(sw, 0.0001);
  let ao = mix(c, denoised, P.misc.x);
  return vec4f(ao, ao, ao, 1.0);
}
`;

  // src/renderer/webgpu.ts
  var GLOBAL_SIZE = 1024;
  var OBJ_STRIDE = 256;
  var MAX_LIGHTS = 256;
  var TILE = 16;
  var MAX_PER_TILE = 64;
  var WebGPUBackend = class {
    backend = "webgpu";
    ready = false;
    failed = false;
    failureReason = "";
    adapterInfo = null;
    features = [];
    canvas;
    state;
    opts;
    hooks;
    device = null;
    context = null;
    format = "bgra8unorm";
    depthFormat = "depth24plus";
    cssW = 1;
    cssH = 1;
    internalW = 1;
    internalH = 1;
    governor = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
    lastFrameTime = 0;
    frameIndex = 0;
    prevViewProj = null;
    historyIndex = 0;
    errorCount = 0;
    warnedLegacyTexture = false;
    // recursos persistentes
    globalBuffer;
    objPool;
    objPoolCapacity = 512;
    lightBuffer;
    dummyInstanceBuffer;
    familyTexture;
    familyNRTexture;
    familySize = 512;
    realTextureFamilies = [];
    familySampler;
    linearSampler;
    shadowSampler;
    whiteTexture;
    flatNormalTexture;
    envTexture;
    envLoadedUrl = null;
    envReady = false;
    shadowTexture;
    shadowSize = 2048;
    cascadeBuffers = [];
    layouts = {};
    pipelines = {};
    geometryCache = /* @__PURE__ */ new WeakMap();
    instanceCache = /* @__PURE__ */ new WeakMap();
    imageTextureCache = /* @__PURE__ */ new WeakMap();
    bindGroupCache = /* @__PURE__ */ new Map();
    targets = null;
    aiPlanTex = null;
    aiPlanVersion = -1;
    aiPlanSize = [0, 0];
    tileCountsBuffer;
    tileIndicesBuffer;
    tilesX = 1;
    tilesY = 1;
    particleBuffer;
    particleCapacity = 0;
    particleParamsPool;
    postParamsBuffer;
    cullParamsPool;
    cullParamsCapacity = 64;
    luminanceBuffer;
    luminanceStaging;
    luminancePending = false;
    autoExposureFactor = 1;
    timestampQuerySet = null;
    timestampBuffer;
    timestampStaging;
    timestampNames = [];
    timestampPending = false;
    materialReadyPromise = Promise.resolve(false);
    constructor(canvas, state, opts, hooks) {
      this.canvas = canvas;
      this.state = state;
      this.opts = opts;
      this.hooks = hooks;
    }
    async init() {
      const nav = navigator;
      if (!nav.gpu) {
        this.fail("WebGPU no est\xE1 disponible en este navegador (navigator.gpu ausente)");
        return false;
      }
      try {
        const adapter = await nav.gpu.requestAdapter({ powerPreference: "high-performance" });
        if (!adapter) {
          this.fail("WebGPU: no se encontr\xF3 adaptador GPU");
          return false;
        }
        this.adapterInfo = adapter.info ?? null;
        this.features = Array.from(adapter.features ?? []);
        const wanted = [];
        if (adapter.features?.has("timestamp-query")) wanted.push("timestamp-query");
        if (adapter.features?.has("texture-compression-bc")) wanted.push("texture-compression-bc");
        this.device = await adapter.requestDevice({ requiredFeatures: wanted });
      } catch (e) {
        this.fail(`WebGPU: fallo al crear el dispositivo: ${e?.message ?? e}`);
        return false;
      }
      const device = this.device;
      device.addEventListener?.("uncapturederror", (ev) => {
        const msg = ev?.error?.message ?? "error de validaci\xF3n WebGPU";
        this.errorCount++;
        this.state.errors.push(msg);
        if (this.state.errors.length > 20) this.state.errors.shift();
        if (this.errorCount > 12 && !this.failed) {
          this.fail(`WebGPU: errores de validaci\xF3n repetidos: ${msg}`);
          this.hooks.onError(this.failureReason);
        }
      });
      device.lost.then((info) => {
        if (info?.reason === "destroyed") return;
        if (!this.failed) this.hooks.onLost(`Dispositivo WebGPU perdido: ${info?.message ?? info?.reason ?? "desconocido"}`);
      });
      try {
        this.context = this.canvas.getContext("webgpu");
        if (!this.context) {
          this.fail("WebGPU: no se pudo obtener el contexto del canvas");
          return false;
        }
        this.format = nav.gpu.getPreferredCanvasFormat();
        this.createPersistentResources();
        this.createPipelines();
        this.resize(this.canvas.clientWidth || this.canvas.width || 1280, this.canvas.clientHeight || this.canvas.height || 720);
        this.ready = true;
        this.state.materialReady = true;
        this.materialReadyPromise = this.loadMaterialAssets();
        return true;
      } catch (e) {
        this.fail(`WebGPU: fallo de inicializaci\xF3n: ${e?.message ?? e}`);
        return false;
      }
    }
    fail(reason) {
      this.failed = true;
      this.failureReason = reason;
      this.state.errors.push(reason);
    }
    createPersistentResources() {
      const device = this.device;
      const U = GPUBufferUsage;
      this.globalBuffer = device.createBuffer({ size: GLOBAL_SIZE, usage: U.UNIFORM | U.COPY_DST });
      this.objPool = device.createBuffer({ size: OBJ_STRIDE * this.objPoolCapacity, usage: U.UNIFORM | U.COPY_DST });
      this.lightBuffer = device.createBuffer({ size: MAX_LIGHTS * 32, usage: U.STORAGE | U.COPY_DST });
      this.dummyInstanceBuffer = device.createBuffer({ size: 64, usage: U.STORAGE | U.COPY_DST });
      this.cascadeBuffers = [0, 1, 2, 3].map(() => device.createBuffer({ size: 80, usage: U.UNIFORM | U.COPY_DST }));
      this.postParamsBuffer = device.createBuffer({ size: 64, usage: U.UNIFORM | U.COPY_DST });
      this.particleParamsPool = device.createBuffer({ size: 256 * 32, usage: U.UNIFORM | U.COPY_DST });
      this.cullParamsPool = device.createBuffer({ size: 256 * this.cullParamsCapacity, usage: U.UNIFORM | U.COPY_DST });
      this.luminanceBuffer = device.createBuffer({ size: 8, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
      this.luminanceStaging = device.createBuffer({ size: 8, usage: U.MAP_READ | U.COPY_DST });
      this.familySampler = device.createSampler({
        magFilter: "linear",
        minFilter: "linear",
        mipmapFilter: "linear",
        addressModeU: "repeat",
        addressModeV: "repeat",
        maxAnisotropy: this.state.isMobile ? 4 : 8
      });
      this.linearSampler = device.createSampler({ magFilter: "linear", minFilter: "linear", mipmapFilter: "linear", addressModeU: "clamp-to-edge", addressModeV: "clamp-to-edge" });
      this.shadowSampler = device.createSampler({ compare: "less" });
      const size = this.opts.familyTextureSize ?? 512;
      this.familySize = size;
      const mipLevels = Math.floor(Math.log2(size)) + 1;
      const mkArray = (format) => device.createTexture({
        size: [size, size, TEXTURE_FAMILIES.length],
        mipLevelCount: mipLevels,
        format,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
      });
      this.familyTexture = mkArray("rgba8unorm-srgb");
      this.familyNRTexture = mkArray("rgba8unorm");
      TEXTURE_FAMILIES.forEach((family, layer) => {
        this.writeLayerWithMips(this.familyTexture, layer, proceduralFamilyData(family, size), size);
        this.writeLayerWithMips(this.familyNRTexture, layer, proceduralFamilyNormalRough(family, size), size);
      });
      this.whiteTexture = this.solidTexture([255, 255, 255, 255], "rgba8unorm-srgb");
      this.envTexture = this.solidTexture([90, 120, 170, 255], "rgba8unorm-srgb");
      this.flatNormalTexture = this.solidTexture([128, 128, 255, 255], "rgba8unorm");
      const preset = this.state.preset();
      this.shadowSize = Math.min(preset.shadowSize, device.limits?.maxTextureDimension2D ?? 8192);
      this.shadowTexture = device.createTexture({
        size: [this.shadowSize, this.shadowSize, 4],
        format: "depth32float",
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
      });
      if (this.features.includes("timestamp-query")) {
        this.timestampQuerySet = device.createQuerySet({ type: "timestamp", count: 32 });
        this.timestampBuffer = device.createBuffer({ size: 32 * 8, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
        this.timestampStaging = device.createBuffer({ size: 32 * 8, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
      }
    }
    solidTexture(rgba, format) {
      const tex = this.device.createTexture({ size: [1, 1], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      this.device.queue.writeTexture({ texture: tex }, new Uint8Array(rgba), { bytesPerRow: 4 }, [1, 1]);
      return tex;
    }
    /** Apex 10: carga el cielo HDRI equirect (2048x1024, mips en CPU). */
    async loadEnvironment(url) {
      if (this.envLoadedUrl === url && this.envReady) return true;
      this.envLoadedUrl = url;
      try {
        const res = await fetch(url);
        if (!res.ok) return false;
        const bmp = await createImageBitmap(await res.blob(), { resizeWidth: 2048, resizeHeight: 1024 });
        const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(2048, 1024) : Object.assign(document.createElement("canvas"), { width: 2048, height: 1024 });
        const ctx = canvas.getContext("2d");
        ctx.drawImage(bmp, 0, 0, 2048, 1024);
        let cur = { data: ctx.getImageData(0, 0, 2048, 1024).data, size: 2048 };
        const tex = this.device.createTexture({
          size: [2048, 1024],
          mipLevelCount: 12,
          format: "rgba8unorm-srgb",
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
        });
        let w = 2048, h = 1024;
        for (let level = 0; level < 12; level++) {
          this.device.queue.writeTexture(
            { texture: tex, mipLevel: level },
            cur.data,
            { bytesPerRow: w * 4, rowsPerImage: h },
            [w, h]
          );
          if (w <= 1) break;
          const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1);
          const out = new Uint8ClampedArray(nw * nh * 4);
          for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
            const di = (y * nw + x) * 4;
            for (let c = 0; c < 4; c++) {
              const i00 = (y * 2 * w + x * 2) * 4 + c;
              out[di + c] = cur.data[i00] + cur.data[i00 + 4] + cur.data[i00 + w * 4] + cur.data[i00 + w * 4 + 4] >> 2;
            }
          }
          cur = { data: out, size: nw };
          w = nw;
          h = nh;
        }
        this.envTexture = tex;
        this.envReady = true;
        this.bindGroupCache.clear();
        return true;
      } catch {
        return false;
      }
    }
    async loadMaterialAssets() {
      const base = this.opts.materialAssetBase;
      const envUrl = this.opts.environmentUrl ?? this.state.environmentUrl;
      const envPromise = envUrl ? this.loadEnvironment(envUrl) : Promise.resolve(true);
      if (!base) {
        await envPromise;
        return true;
      }
      const size = this.familySize;
      await Promise.all(TEXTURE_FAMILIES.map(async (family, layer) => {
        if (!REAL_TEXTURE_FAMILIES.has(family) && !this.opts.textureAssets?.[family]) return;
        const basename = this.opts.textureAssets?.[family] ?? family;
        const pbr = await loadFamilyPBR(base, basename, size);
        if (!pbr) return;
        this.writeLayerWithMips(this.familyTexture, layer, pbr.albedoData, size);
        this.writeLayerWithMips(this.familyNRTexture, layer, pbr.normalRough, size);
        this.realTextureFamilies.push(family);
      }));
      await envPromise;
      return true;
    }
    /** Sube una capa con todos sus mipmaps generados en CPU: cero pases GPU
     *  extra (en SwiftShader los pases de mip saturaban la cola minutos). */
    writeLayerWithMips(texture, layer, data, size) {
      let cur = { data, size };
      for (let level = 0; ; level++) {
        this.device.queue.writeTexture(
          { texture, mipLevel: level, origin: [0, 0, layer] },
          cur.data,
          { bytesPerRow: cur.size * 4, rowsPerImage: cur.size },
          [cur.size, cur.size, 1]
        );
        if (cur.size <= 1) break;
        cur = downsampleRGBA(cur.data, cur.size);
      }
    }
    createPipelines() {
      const device = this.device;
      const preset = this.state.preset();
      const msaa = (this.opts.msaa ?? preset.msaa) >= 4 ? 4 : 1;
      this.msaa = msaa;
      const meshLayout = device.createBindGroupLayout({
        entries: [
          { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
          { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform", hasDynamicOffset: true } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float", viewDimension: "2d-array" } },
          { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
          { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
          { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth", viewDimension: "2d-array" } },
          { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "comparison" } },
          { binding: 7, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
          { binding: 8, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
          { binding: 9, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
          { binding: 10, visibility: GPUShaderStage.VERTEX, buffer: { type: "read-only-storage" } },
          { binding: 11, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
          { binding: 12, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float", viewDimension: "2d-array" } },
          { binding: 13, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } }
        ]
      });
      const depthLayout = device.createBindGroupLayout({
        entries: [
          { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
          { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform", hasDynamicOffset: true } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float", viewDimension: "2d-array" } },
          { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
          { binding: 10, visibility: GPUShaderStage.VERTEX, buffer: { type: "read-only-storage" } }
        ]
      });
      this.layouts = { mesh: meshLayout, depth: depthLayout };
      const vertexBuffers = [{
        arrayStride: 44,
        attributes: [
          { shaderLocation: 0, offset: 0, format: "float32x3" },
          { shaderLocation: 1, offset: 12, format: "float32x3" },
          { shaderLocation: 2, offset: 24, format: "float32x2" },
          { shaderLocation: 3, offset: 32, format: "float32x3" }
        ]
      }];
      const meshModule = device.createShaderModule({ code: MESH_WGSL });
      const meshPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [meshLayout] });
      const makeMesh = (transparent, side) => device.createRenderPipeline({
        layout: meshPipelineLayout,
        vertex: { module: meshModule, entryPoint: "vsMain", buffers: vertexBuffers },
        fragment: {
          module: meshModule,
          entryPoint: "fsMain",
          targets: [{
            format: "rgba16float",
            blend: transparent ? {
              color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
              alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" }
            } : void 0
          }]
        },
        primitive: { topology: "triangle-list", cullMode: side === "double" ? "none" : side === "back" ? "front" : "back", frontFace: "ccw" },
        depthStencil: { format: this.depthFormat, depthWriteEnabled: !transparent, depthCompare: "less" },
        multisample: { count: msaa }
      });
      for (const side of ["front", "back", "double"]) {
        this.pipelines[`mesh-${side}`] = makeMesh(false, side);
        this.pipelines[`meshT-${side}`] = makeMesh(true, side);
      }
      const depthModule = device.createShaderModule({ code: DEPTH_WGSL });
      const depthPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [depthLayout] });
      const depthBuffers = [{ arrayStride: 44, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }, { shaderLocation: 2, offset: 24, format: "float32x2" }] }];
      this.pipelines.depth = device.createRenderPipeline({
        layout: depthPipelineLayout,
        vertex: { module: depthModule, entryPoint: "vsDepth", buffers: depthBuffers },
        fragment: { module: depthModule, entryPoint: "fsDepth", targets: [] },
        primitive: { topology: "triangle-list", cullMode: "back" },
        depthStencil: { format: this.depthFormat, depthWriteEnabled: true, depthCompare: "less" }
      });
      this.pipelines.depthDouble = device.createRenderPipeline({
        layout: depthPipelineLayout,
        vertex: { module: depthModule, entryPoint: "vsDepth", buffers: depthBuffers },
        fragment: { module: depthModule, entryPoint: "fsDepth", targets: [] },
        primitive: { topology: "triangle-list", cullMode: "none" },
        depthStencil: { format: this.depthFormat, depthWriteEnabled: true, depthCompare: "less" }
      });
      const shadowModule = device.createShaderModule({ code: SHADOW_WGSL });
      this.pipelines.shadow = device.createRenderPipeline({
        layout: depthPipelineLayout,
        vertex: { module: shadowModule, entryPoint: "vsShadow", buffers: depthBuffers },
        fragment: { module: shadowModule, entryPoint: "fsShadow", targets: [] },
        primitive: { topology: "triangle-list", cullMode: "none", frontFace: "ccw" },
        depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less", depthBias: 2, depthBiasSlopeScale: 2 }
      });
      const skyModule = device.createShaderModule({ code: SKY_WGSL });
      this.pipelines.sky = device.createRenderPipeline({
        layout: "auto",
        vertex: { module: skyModule, entryPoint: "vsSky" },
        fragment: { module: skyModule, entryPoint: "fsSky", targets: [{ format: "rgba16float" }] },
        primitive: { topology: "triangle-list" },
        depthStencil: { format: this.depthFormat, depthWriteEnabled: false, depthCompare: "less-equal" },
        multisample: { count: msaa }
      });
      const particleModule = device.createShaderModule({ code: PARTICLE_WGSL });
      const makeParticle = (blendMode) => device.createRenderPipeline({
        layout: "auto",
        vertex: { module: particleModule, entryPoint: "vsParticle" },
        fragment: {
          module: particleModule,
          entryPoint: "fsParticle",
          targets: [{
            format: "rgba16float",
            blend: blendMode === "additive" ? { color: { srcFactor: "src-alpha", dstFactor: "one", operation: "add" }, alpha: { srcFactor: "one", dstFactor: "one", operation: "add" } } : { color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" }, alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" } }
          }]
        },
        primitive: { topology: "triangle-strip" },
        depthStencil: { format: this.depthFormat, depthWriteEnabled: false, depthCompare: "less" },
        multisample: { count: msaa }
      });
      this.pipelines.particleAdditive = makeParticle("additive");
      this.pipelines.particleAlpha = makeParticle("alpha");
      const post = (code, entry, format, blend) => {
        const module = device.createShaderModule({ code });
        return device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "vsFull" },
          fragment: { module, entryPoint: entry, targets: [{ format, blend }] },
          primitive: { topology: "triangle-list" }
        });
      };
      this.pipelines.ssao = post(SSAO_WGSL, "fsSSAO", "rgba8unorm");
      this.pipelines.stochAO = post(STOCH_AO_WGSL, "fsStochAO", "rgba8unorm");
      this.pipelines.adanDenoise = post(ADAN_DENOISE_WGSL, "fsAdanDenoise", "rgba8unorm");
      this.pipelines.blur = post(BLUR_WGSL, "fsBlur", "rgba8unorm");
      this.pipelines.bloomDown = post(BLOOM_DOWN_WGSL, "fsBloomDown", "rgba16float");
      this.pipelines.bloomUp = post(BLOOM_UP_WGSL, "fsBloomUp", "rgba16float", {
        color: { srcFactor: "one", dstFactor: "one", operation: "add" },
        alpha: { srcFactor: "one", dstFactor: "one", operation: "add" }
      });
      {
        const module = device.createShaderModule({ code: COMPOSITE_WGSL });
        this.pipelines.composite = device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "vsFull" },
          fragment: { module, entryPoint: "fsComposite", targets: [{ format: "rgba16float" }, { format: "rgba16float" }] },
          primitive: { topology: "triangle-list" }
        });
      }
      this.pipelines.grade = post(GRADE_WGSL, "fsGrade", this.format);
      this.pipelines.gradeLdr = post(GRADE_WGSL, "fsGrade", "rgba8unorm");
      this.pipelines.fxaa = post(FXAA_WGSL, "fsFXAA", this.format);
      const compute = (code, entry) => device.createComputePipeline({
        layout: "auto",
        compute: { module: device.createShaderModule({ code }), entryPoint: entry }
      });
      this.pipelines.lightCull = compute(LIGHT_CULL_WGSL, "csLightCull");
      this.pipelines.instanceCull = compute(INSTANCE_CULL_WGSL, "csInstanceCull");
      this.pipelines.luminance = compute(LUMINANCE_WGSL, "csLuminance");
    }
    resize(cssW, cssH) {
      this.cssW = Math.max(1, cssW);
      this.cssH = Math.max(1, cssH);
      this.state.width = this.cssW;
      this.state.height = this.cssH;
      const dpr = Math.min(globalThis.devicePixelRatio || 1, this.state.maxPixelRatio);
      this.state.pixelRatio = dpr;
      const displayW = Math.max(1, Math.round(this.cssW * dpr));
      const displayH = Math.max(1, Math.round(this.cssH * dpr));
      if (this.canvas.width !== displayW) this.canvas.width = displayW;
      if (this.canvas.height !== displayH) this.canvas.height = displayH;
      const scale = this.state.dynamicResolution ? this.governor.scale * this.state.externalScale : this.state.externalScale;
      this.state.dynamicScale = scale;
      const iw = Math.max(2, Math.round(displayW * scale));
      const ih = Math.max(2, Math.round(displayH * scale));
      if (iw === this.internalW && ih === this.internalH && this.targets) {
        this.configureContext();
        return;
      }
      this.internalW = iw;
      this.internalH = ih;
      this.createTargets();
      this.configureContext();
      this.prevViewProj = null;
    }
    configureContext() {
      if (!this.context || !this.device) return;
      this.context.configure({
        device: this.device,
        format: this.format,
        alphaMode: "opaque",
        usage: GPUTextureUsage.RENDER_ATTACHMENT
      });
    }
    createTargets() {
      const device = this.device;
      const w = this.internalW, h = this.internalH;
      const msaa = this.msaa ?? 4;
      const old = this.targets;
      if (old) for (const t of Object.values(old)) {
        if (Array.isArray(t)) t.forEach((x) => x?.destroy?.());
        else t?.destroy?.();
      }
      const tex = (width, height, format, usage, sampleCount = 1) => device.createTexture({ size: [Math.max(1, width), Math.max(1, height)], format, usage, sampleCount });
      const RT = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
      const preset = this.state.preset();
      const bloomMips = [];
      let bw = Math.max(1, w >> 1), bh = Math.max(1, h >> 1);
      for (let i = 0; i < preset.bloomMips; i++) {
        bloomMips.push(tex(bw, bh, "rgba16float", RT));
        bw = Math.max(1, bw >> 1);
        bh = Math.max(1, bh >> 1);
      }
      this.targets = {
        hdrMSAA: msaa > 1 ? tex(w, h, "rgba16float", GPUTextureUsage.RENDER_ATTACHMENT, msaa) : null,
        hdr: tex(w, h, "rgba16float", RT),
        depthMSAA: msaa > 1 ? tex(w, h, this.depthFormat, GPUTextureUsage.RENDER_ATTACHMENT, msaa) : null,
        depth: tex(w, h, this.depthFormat, RT),
        depthMain: tex(w, h, this.depthFormat, GPUTextureUsage.RENDER_ATTACHMENT),
        history: [tex(w, h, "rgba16float", RT), tex(w, h, "rgba16float", RT)],
        resolved: tex(w, h, "rgba16float", RT),
        ao: tex(Math.max(1, w >> 1), Math.max(1, h >> 1), "rgba8unorm", RT),
        aoBlur: tex(Math.max(1, w >> 1), Math.max(1, h >> 1), "rgba8unorm", RT),
        bloomMips,
        ldr: tex(w, h, "rgba8unorm", RT)
      };
      this.tilesX = Math.ceil(w / TILE);
      this.tilesY = Math.ceil(h / TILE);
      const tileCount = this.tilesX * this.tilesY;
      this.tileCountsBuffer?.destroy?.();
      this.tileIndicesBuffer?.destroy?.();
      this.tileCountsBuffer = device.createBuffer({ size: tileCount * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      this.tileIndicesBuffer = device.createBuffer({ size: tileCount * MAX_PER_TILE * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      this.bindGroupCache.clear();
    }
    geometryBuffers(geometry) {
      const cached = this.geometryCache.get(geometry);
      const version = geometry._version ?? 0;
      const vertexCount = geometry.vertexCount ?? Math.floor((geometry.attributes?.position?.data.length ?? 0) / 3);
      if (cached && cached.version === version && cached.vertexCount === vertexCount) return cached;
      const device = this.device;
      const pos = geometry.attributes?.position;
      if (!pos) return null;
      const nor = geometry.attributes?.normal;
      const uv = geometry.attributes?.uv;
      const col = geometry.attributes?.color;
      const interleaved = new Float32Array(vertexCount * 11);
      for (let i = 0; i < vertexCount; i++) {
        interleaved.set([pos.data[i * 3], pos.data[i * 3 + 1], pos.data[i * 3 + 2]], i * 11);
        interleaved.set(nor ? [nor.data[i * 3], nor.data[i * 3 + 1], nor.data[i * 3 + 2]] : [0, 1, 0], i * 11 + 3);
        interleaved.set(uv ? [uv.data[i * 2], uv.data[i * 2 + 1]] : [0, 0], i * 11 + 6);
        interleaved.set(col ? [col.data[i * 3], col.data[i * 3 + 1], col.data[i * 3 + 2]] : [1, 1, 1], i * 11 + 8);
      }
      const vb = device.createBuffer({ size: interleaved.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(vb, 0, interleaved);
      let ib = null;
      let indexCount = vertexCount;
      if (geometry.indices && geometry.indices.length) {
        const idx = geometry.indices instanceof Uint32Array ? geometry.indices : new Uint32Array(geometry.indices);
        ib = device.createBuffer({ size: idx.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(ib, 0, idx);
        indexCount = idx.length;
      }
      const bounds = typeof geometry.boundingSphere === "function" ? geometry.boundingSphere() : { center: [0, 0, 0], radius: 1 };
      const entry = { vb, ib, indexCount, vertexCount, version, bounds };
      cached?.vb?.destroy?.();
      cached?.ib?.destroy?.();
      this.geometryCache.set(geometry, entry);
      return entry;
    }
    instanceBuffers(item) {
      const obj = item.obj;
      let entry = this.instanceCache.get(obj);
      const maxInstances = Math.max(1, obj.maxInstances ?? obj.count ?? 1);
      if (!entry || entry.capacity < maxInstances) {
        const device = this.device;
        entry?.src?.destroy?.();
        entry?.dst?.destroy?.();
        entry?.indirect?.destroy?.();
        const size = maxInstances * 64;
        entry = {
          capacity: maxInstances,
          src: device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }),
          dst: device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }),
          indirect: device.createBuffer({ size: 20, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST }),
          uploaded: false,
          uploadedCount: -1
        };
        this.instanceCache.set(obj, entry);
      }
      const count = Math.min(obj.count ?? maxInstances, maxInstances);
      if (obj._needsUpload || !entry.uploaded || entry.uploadedCount !== count) {
        const canonical = convertInstancesToCanonical(obj.instanceData, count, maxInstances);
        if (canonical.length) this.device.queue.writeBuffer(entry.src, 0, canonical);
        entry.uploaded = true;
        entry.uploadedCount = count;
        obj._needsUpload = false;
      }
      entry.count = count;
      return entry;
    }
    imageTexture(image, srgb) {
      if (!image) return srgb ? this.whiteTexture : this.flatNormalTexture;
      const isBitmap = typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;
      const isCanvas = typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement;
      const isImg = typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement;
      if (!isBitmap && !isCanvas && !isImg) {
        if (!this.warnedLegacyTexture) {
          this.warnedLegacyTexture = true;
          console.warn("PriomGL Apex 7: textura WebGL heredada ignorada (pasa ImageBitmap/canvas/imagen o usa textureFamily).");
        }
        return srgb ? this.whiteTexture : this.flatNormalTexture;
      }
      const cached = this.imageTextureCache.get(image);
      if (cached) return cached;
      const device = this.device;
      const w = Math.max(1, image.width), h = Math.max(1, image.height);
      const tex = device.createTexture({
        size: [w, h],
        format: srgb ? "rgba8unorm-srgb" : "rgba8unorm",
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
      });
      try {
        device.queue.copyExternalImageToTexture({ source: image }, { texture: tex }, [w, h]);
      } catch {
        return srgb ? this.whiteTexture : this.flatNormalTexture;
      }
      this.imageTextureCache.set(image, tex);
      return tex;
    }
    meshBindGroup(item, instanceBuffer) {
      const mat = item.material;
      const albedoTex = this.imageTexture(mat.albedoMap, true);
      const normalTex = this.imageTexture(mat.normalMap, false);
      const key = `mesh|${mat.id ?? 0}|${instanceBuffer === this.dummyInstanceBuffer ? "dummy" : item.obj.id ?? Math.random()}|${albedoTex === this.whiteTexture ? "w" : "a"}|${normalTex === this.flatNormalTexture ? "n" : "m"}`;
      let bg = this.bindGroupCache.get(key);
      if (bg) return bg;
      bg = this.device.createBindGroup({
        layout: this.layouts.mesh,
        entries: [
          { binding: 0, resource: { buffer: this.globalBuffer } },
          { binding: 1, resource: { buffer: this.objPool, offset: 0, size: 208 } },
          { binding: 2, resource: this.familyTexture.createView({ dimension: "2d-array" }) },
          { binding: 3, resource: this.familySampler },
          { binding: 4, resource: albedoTex.createView() },
          { binding: 5, resource: this.shadowTexture.createView({ dimension: "2d-array" }) },
          { binding: 6, resource: this.shadowSampler },
          { binding: 7, resource: { buffer: this.lightBuffer } },
          { binding: 8, resource: { buffer: this.tileCountsBuffer } },
          { binding: 9, resource: { buffer: this.tileIndicesBuffer } },
          { binding: 10, resource: { buffer: instanceBuffer } },
          { binding: 11, resource: normalTex.createView() },
          { binding: 12, resource: this.familyNRTexture.createView({ dimension: "2d-array" }) },
          { binding: 13, resource: this.envTexture.createView() }
        ]
      });
      this.bindGroupCache.set(key, bg);
      return bg;
    }
    depthBindGroup(cascadeBuffer, instanceBuffer, cacheKey) {
      let bg = this.bindGroupCache.get(cacheKey);
      if (bg) return bg;
      bg = this.device.createBindGroup({
        layout: this.layouts.depth,
        entries: [
          { binding: 0, resource: { buffer: cascadeBuffer } },
          { binding: 1, resource: { buffer: this.objPool, offset: 0, size: 208 } },
          { binding: 2, resource: this.familyTexture.createView({ dimension: "2d-array" }) },
          { binding: 3, resource: this.familySampler },
          { binding: 10, resource: { buffer: instanceBuffer } }
        ]
      });
      this.bindGroupCache.set(cacheKey, bg);
      return bg;
    }
    fillObjSlot(data, slot, item) {
      const o = slot * (OBJ_STRIDE / 4);
      const mat = item.material;
      const mw = item.obj.matrixWorld?.e ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      data.set(mw, o);
      const albedo = mat.albedo ?? { r: 1, g: 1, b: 1 };
      data.set([albedo.r, albedo.g, albedo.b, mat.opacity ?? 1], o + 16);
      data.set([mat.metallic ?? 0, mat.roughness ?? 0.7, mat.ao ?? 1, mat.clearcoat ?? 0], o + 20);
      data.set([mat.clearcoatRoughness ?? 0.1, mat.sheen ?? 0, mat.subsurface ?? 0, mat.transmission ?? 0], o + 24);
      const em = mat.emissive ?? { r: 0, g: 0, b: 0 };
      data.set([em.r, em.g, em.b, mat.emissiveIntensity ?? 1], o + 28);
      const sc = mat.sheenColor ?? { r: 1, g: 1, b: 1 };
      data.set([sc.r, sc.g, sc.b, mat.ior ?? 1.5], o + 32);
      data.set([shaderType(mat), familyIndex(mat), mat.detailScale ?? 1, mat.normalStrength ?? 1], o + 36);
      data.set([
        mat.vertexColors === false ? 0 : 1,
        mat.windStrength ?? 0,
        item.instanced ? 1 : 0,
        item.obj.receiveShadow === false ? 0 : 1
      ], o + 40);
      const bounds = this.geometryBuffers(item.geometry)?.bounds ?? { center: [0, 0, 0], radius: 1 };
      data.set([bounds.center[0], bounds.center[1], bounds.center[2], bounds.radius], o + 44);
      data.set([mat.alphaTest ?? 0, mat.translucency ?? 0, item.obj.receiveShadow === false ? 0 : 1, 0], o + 48);
    }
    render(scene, camera, particles) {
      if (!this.ready || this.failed || !this.device) return;
      const device = this.device;
      const state = this.state;
      const now = performance.now();
      if (this.lastFrameTime > 0) {
        const frameMs = now - this.lastFrameTime;
        state.stats.frameMs = state.stats.frameMs > 0 ? state.stats.frameMs * 0.9 + frameMs * 0.1 : frameMs;
        state.stats.fps = state.stats.frameMs > 0 ? 1e3 / state.stats.frameMs : 0;
        if (state.dynamicResolution && this.frameIndex > 10) {
          this.governor.targetMs = 1e3 / Math.max(10, state.targetFps);
          const before = this.governor.scale;
          const after = this.governor.update(frameMs);
          if (Math.abs(after - before) > 0.02) this.resize(this.cssW, this.cssH);
        }
      }
      this.lastFrameTime = now;
      state.time += 1 / 60;
      prepareScene(scene, camera);
      const camPos = camera?.position ?? { x: 0, y: 0, z: 5 };
      if (camera && Math.abs((camera.aspect ?? 1) - this.cssW / this.cssH) > 1e-3) {
        camera.aspect = this.cssW / this.cssH;
        camera.updateProjection?.();
      }
      const { opaque, transparent } = collectScene(scene, camPos);
      const all = [...opaque, ...transparent];
      for (const item of all) {
        if (item.obj.id === void 0) item.obj.id = Math.floor(Math.random() * 1e9);
        if (item.material.id === void 0) item.material.id = Math.floor(Math.random() * 1e9);
      }
      const view = new Float32Array(camera.viewMatrix.e);
      let proj = glToWebGPUProjection(camera.projectionMatrix.e);
      const useTAA = state.taaEnabled;
      if (useTAA) {
        const jx = (halton(this.frameIndex % 16 + 1, 2) - 0.5) * 2 / this.internalW;
        const jy = (halton(this.frameIndex % 16 + 1, 3) - 0.5) * 2 / this.internalH;
        proj = new Float32Array(proj);
        proj[8] += jx;
        proj[9] += jy;
      }
      const viewProj = mat4Multiply(proj, view);
      const invViewProj = mat4Invert(viewProj);
      const prevViewProj = this.prevViewProj ?? viewProj;
      const sun = scene?.sun ?? {};
      const sunDirRaw = sun.direction ?? { x: -0.5, y: -1, z: -0.35 };
      const sdl = Math.hypot(sunDirRaw.x, sunDirRaw.y, sunDirRaw.z) || 1;
      const sunDir = [sunDirRaw.x / sdl, sunDirRaw.y / sdl, sunDirRaw.z / sdl];
      const weather = weatherParams(scene);
      const preset = state.preset();
      const cascadeCount = Math.min(preset.cascades, sun.cascades ?? 4);
      const cascades = computeCascades(scene, camera, view, camera.projectionMatrix.e, state.shadowCascadeScale, cascadeCount);
      const fog = scene?.fogColor ?? { r: 0.7, g: 0.68, b: 0.64 };
      const ambient = scene?.ambientColor ?? { r: 0.28, g: 0.4, b: 0.6 };
      const background = scene?.background ?? { r: 0.14, g: 0.36, b: 0.76 };
      const windStrength = scene?.windStrength ?? (scene?.wind ? 1 : 0.35);
      const windDirRaw = scene?.wind ?? { x: 1, y: 0, z: 0.3 };
      const wdl = Math.hypot(windDirRaw.x, windDirRaw.y, windDirRaw.z) || 1;
      const pointLights = (scene?.pointLights ?? []).slice(0, Math.min(MAX_LIGHTS, preset.maxPointLights));
      const lightData = new Float32Array(MAX_LIGHTS * 8);
      pointLights.forEach((l, i) => {
        lightData.set([l.position.x, l.position.y, l.position.z, l.radius ?? 10], i * 8);
        lightData.set([l.color.r, l.color.g, l.color.b, l.intensity ?? 1], i * 8 + 4);
      });
      device.queue.writeBuffer(this.lightBuffer, 0, lightData);
      const g = new Float32Array(GLOBAL_SIZE / 4);
      g.set(viewProj, 0);
      g.set(invViewProj, 16);
      g.set(prevViewProj, 32);
      g.set(view, 48);
      g.set([camPos.x, camPos.y, camPos.z, state.time], 64);
      const sunIntensity = (sun.intensity ?? 3) * (1 - weather.cloud * 0.35);
      g.set([sunDir[0], sunDir[1], sunDir[2], sunIntensity], 68);
      const sunColor = sun.color ?? { r: 1, g: 0.95, b: 0.88 };
      g.set([sunColor.r, sunColor.g, sunColor.b, sun.castShadow === false ? 0 : 1], 72);
      g.set([ambient.r, ambient.g, ambient.b, (scene?.ambientIntensity ?? 0.5) * (scene?.environmentIntensity ?? 1)], 76);
      const fogDensity = (scene?.fogDensity ?? 55e-5) * (1 + weather.rain * 1.5);
      g.set([fog.r, fog.g, fog.b, fogDensity], 80);
      g.set([scene?.waterLevel ?? 0, windStrength, camera?.near ?? 0.1, camera?.far ?? 1e3], 84);
      g.set([this.internalW, this.internalH, 1 / this.internalW, 1 / this.internalH], 88);
      g.set([pointLights.length, this.tilesX, weather.cloud, weather.rain], 92);
      g.set(cascades.map((c) => c.split), 96);
      cascades.forEach((c, i) => g.set(c.vp, 100 + i * 16));
      g.set([windDirRaw.x / wdl, windDirRaw.y / wdl, windDirRaw.z / wdl, 0], 164);
      g.set([background.r, background.g, background.b, 1], 168);
      const env = scene?.environment ?? null;
      if (env?.url && env.url !== this.envLoadedUrl) void this.loadEnvironment(env.url);
      const sunAz = Math.atan2(-sunDir[0], -sunDir[2]);
      const envRot = env ? sunAz - (env.sunAzimuth ?? 0) + (env.rotation ?? 0) : 0;
      const envStrength = env && this.envReady ? env.strength ?? 1 : 0;
      g.set([envRot, envStrength, env?.sh ? env.strength ?? 1 : 0, envStrength], 172);
      if (env?.sh) env.sh.slice(0, 9).forEach((c, i) => g.set([c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 0], 176 + i * 4));
      device.queue.writeBuffer(this.globalBuffer, 0, g);
      cascades.forEach((c, i) => {
        const buf = new Float32Array(20);
        buf.set(c.vp, 0);
        device.queue.writeBuffer(this.cascadeBuffers[i], 0, buf);
      });
      if (all.length > this.objPoolCapacity) {
        this.objPoolCapacity = Math.ceil(all.length * 1.5);
        this.objPool.destroy();
        this.objPool = device.createBuffer({ size: OBJ_STRIDE * this.objPoolCapacity, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.bindGroupCache.clear();
      }
      const objData = new Float32Array(all.length * (OBJ_STRIDE / 4));
      all.forEach((item, i) => {
        item.slot = i;
        this.fillObjSlot(objData, i, item);
      });
      if (all.length) device.queue.writeBuffer(this.objPool, 0, objData);
      const instanceEntries = /* @__PURE__ */ new Map();
      for (const item of all) if (item.instanced) instanceEntries.set(item, this.instanceBuffers(item));
      const encoder = device.createCommandEncoder();
      const passNames = [];
      let tsIndex = 0;
      const tsWrites = (name) => {
        if (!this.timestampQuerySet || tsIndex >= 30) return void 0;
        passNames.push(name);
        const begin = tsIndex++;
        const end = tsIndex++;
        return { querySet: this.timestampQuerySet, beginningOfPassWriteIndex: begin, endOfPassWriteIndex: end };
      };
      let drawCalls = 0;
      let triangles = 0;
      {
        const pass = encoder.beginComputePass({ timestampWrites: tsWrites("light-cull") });
        pass.setPipeline(this.pipelines.lightCull);
        pass.setBindGroup(0, device.createBindGroup({
          layout: this.pipelines.lightCull.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: this.globalBuffer } },
            { binding: 1, resource: { buffer: this.lightBuffer } },
            { binding: 2, resource: { buffer: this.tileCountsBuffer } },
            { binding: 3, resource: { buffer: this.tileIndicesBuffer } }
          ]
        }));
        pass.dispatchWorkgroups(Math.ceil(this.tilesX * this.tilesY / 64));
        pass.end();
      }
      const useGpuCulling = state.gpuCullingEnabled;
      if (useGpuCulling) {
        const planes = frustumPlanes(viewProj);
        const instancedItems = all.filter((i) => i.instanced);
        if (instancedItems.length > this.cullParamsCapacity) {
          this.cullParamsCapacity = Math.ceil(instancedItems.length * 1.5);
          this.cullParamsPool.destroy();
          this.cullParamsPool = device.createBuffer({ size: 256 * this.cullParamsCapacity, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        }
        const params = new Float32Array(instancedItems.length * 64);
        instancedItems.forEach((item, i) => {
          const o = i * 64;
          const mw = item.obj.matrixWorld?.e ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
          params.set(mw, o);
          params.set(planes, o + 16);
          const maxDist = item.obj.userData?.apex6CullDistance ?? 0;
          params.set([camPos.x, camPos.y, camPos.z, maxDist], o + 40);
          const bounds = this.geometryBuffers(item.geometry)?.bounds ?? { center: [0, 0, 0], radius: 1 };
          params.set([bounds.center[0], bounds.center[1], bounds.center[2], bounds.radius], o + 44);
          const entry = instanceEntries.get(item);
          params.set([entry.count, 0, 0, 0], o + 48);
          const geo = this.geometryBuffers(item.geometry);
          device.queue.writeBuffer(entry.indirect, 0, new Uint32Array([geo?.indexCount ?? 0, 0, 0, 0, 0]));
          item.cullSlot = i;
        });
        if (instancedItems.length) device.queue.writeBuffer(this.cullParamsPool, 0, params);
        if (instancedItems.length) {
          const pass = encoder.beginComputePass({ timestampWrites: tsWrites("instance-cull") });
          pass.setPipeline(this.pipelines.instanceCull);
          for (const item of instancedItems) {
            const entry = instanceEntries.get(item);
            pass.setBindGroup(0, device.createBindGroup({
              layout: this.pipelines.instanceCull.getBindGroupLayout(0),
              entries: [
                { binding: 0, resource: { buffer: this.cullParamsPool, offset: item.cullSlot * 256, size: 208 } },
                { binding: 1, resource: { buffer: entry.src } },
                { binding: 2, resource: { buffer: entry.dst } },
                { binding: 3, resource: { buffer: entry.indirect } }
              ]
            }));
            pass.dispatchWorkgroups(Math.ceil(Math.max(1, entry.count) / 64));
          }
          pass.end();
        }
      }
      const drawItem = (pass, item, mode, cascade = 0) => {
        const geo = this.geometryBuffers(item.geometry);
        if (!geo) return;
        const slot = item.slot ?? 0;
        const entry = item.instanced ? instanceEntries.get(item) : null;
        const instanceBuffer = entry ? useGpuCulling ? entry.dst : entry.src : this.dummyInstanceBuffer;
        if (mode === "mesh") {
          const side = item.material.side ?? "front";
          const transparent2 = item.material.transparent || (item.material.opacity ?? 1) < 0.999;
          pass.setPipeline(this.pipelines[transparent2 ? `meshT-${side}` : `mesh-${side}`]);
          pass.setBindGroup(0, this.meshBindGroup(item, instanceBuffer), [slot * OBJ_STRIDE]);
        } else if (mode === "depth") {
          pass.setPipeline(item.material.side === "double" ? this.pipelines.depthDouble : this.pipelines.depth);
          pass.setBindGroup(0, this.depthBindGroup(this.globalBuffer, instanceBuffer, `depth|${item.obj.id}`), [slot * OBJ_STRIDE]);
        } else {
          pass.setPipeline(this.pipelines.shadow);
          pass.setBindGroup(0, this.depthBindGroup(this.cascadeBuffers[cascade], instanceBuffer, `shadow${cascade}|${item.obj.id}`), [slot * OBJ_STRIDE]);
        }
        pass.setVertexBuffer(0, geo.vb);
        const instanceCount = entry ? entry.count : 1;
        if (geo.ib) {
          pass.setIndexBuffer(geo.ib, "uint32");
          if (entry && useGpuCulling) pass.drawIndexedIndirect(entry.indirect, 0);
          else pass.drawIndexed(geo.indexCount, instanceCount);
        } else {
          pass.draw(geo.vertexCount, instanceCount);
        }
        if (mode === "mesh") {
          drawCalls++;
          triangles += geo.indexCount / 3 * instanceCount;
        }
      };
      if (sun.castShadow !== false) {
        const casters = opaque.filter((i) => i.obj.castShadow !== false);
        for (let c = 0; c < cascadeCount; c++) {
          const pass = encoder.beginRenderPass({
            colorAttachments: [],
            depthStencilAttachment: {
              view: this.shadowTexture.createView({ dimension: "2d", baseArrayLayer: c, arrayLayerCount: 1 }),
              depthLoadOp: "clear",
              depthStoreOp: "store",
              depthClearValue: 1
            },
            timestampWrites: tsWrites(`shadow-${c}`)
          });
          for (const item of casters) drawItem(pass, item, "shadow", c);
          pass.end();
        }
      }
      {
        const pass = encoder.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: this.targets.depth.createView(),
            depthLoadOp: "clear",
            depthStoreOp: "store",
            depthClearValue: 1
          },
          timestampWrites: tsWrites("depth-prepass")
        });
        for (const item of opaque) drawItem(pass, item, "depth");
        pass.end();
      }
      {
        const msaa = this.msaa ?? 4;
        const colorView = msaa > 1 ? this.targets.hdrMSAA.createView() : this.targets.hdr.createView();
        const depthView = msaa > 1 ? this.targets.depthMSAA.createView() : this.targets.depthMain.createView();
        const pass = encoder.beginRenderPass({
          colorAttachments: [{
            view: colorView,
            resolveTarget: msaa > 1 ? this.targets.hdr.createView() : void 0,
            loadOp: "clear",
            storeOp: msaa > 1 ? "discard" : "store",
            clearValue: { r: fog.r, g: fog.g, b: fog.b, a: 1 }
          }],
          depthStencilAttachment: {
            view: depthView,
            depthLoadOp: "clear",
            depthStoreOp: "store",
            depthClearValue: 1
          },
          timestampWrites: tsWrites("main")
        });
        for (const item of opaque) drawItem(pass, item, "mesh");
        pass.setPipeline(this.pipelines.sky);
        pass.setBindGroup(0, device.createBindGroup({
          layout: this.pipelines.sky.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: this.globalBuffer } },
            { binding: 1, resource: this.envTexture.createView() },
            { binding: 2, resource: this.linearSampler }
          ]
        }));
        pass.draw(3);
        drawCalls++;
        for (const item of transparent) drawItem(pass, item, "mesh");
        this.drawParticles(pass, particles);
        pass.end();
      }
      this.postProcess(encoder, scene, camera, sunDir, tsWrites);
      device.queue.submit([encoder.finish()]);
      this.prevViewProj = viewProj;
      this.frameIndex++;
      state.stats.drawCalls = drawCalls;
      state.stats.triangles = Math.round(triangles);
      this.timestampNames = passNames;
      if (this.timestampQuerySet && tsIndex > 0 && !this.timestampPending) {
        this.readTimestamps(tsIndex);
      }
      if (state.autoExposure && this.frameIndex % 45 === 0 && !this.luminancePending) {
        this.runAutoExposure();
      }
    }
    drawParticles(pass, particles) {
      const total = particles.reduce((s, p) => s + p.count, 0);
      if (!total) return;
      const device = this.device;
      if (total > this.particleCapacity) {
        this.particleCapacity = Math.ceil(total * 1.5);
        this.particleBuffer?.destroy?.();
        this.particleBuffer = device.createBuffer({ size: this.particleCapacity * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      }
      const paddedTotal = total + particles.length * 8;
      const data = new Float32Array(paddedTotal * 8);
      const params = new Float32Array(particles.length * 64);
      let offset = 0;
      particles.forEach((p, pi) => {
        for (let i = 0; i < p.count; i++) {
          const s = i * 5, d = (offset + i) * 8;
          data[d] = p.data[s];
          data[d + 1] = p.data[s + 1];
          data[d + 2] = p.data[s + 2];
          data[d + 3] = p.data[s + 3];
          data[d + 4] = p.data[s + 4];
          data[d + 5] = i * 2654435761 % 1e3 / 1e3;
        }
        params.set([p.color[0], p.color[1], p.color[2], p.color[3] ?? 1], pi * 64);
        params.set([p.colorEnd[0], p.colorEnd[1], p.colorEnd[2], p.colorEnd[3] ?? 0], pi * 64 + 4);
        params.set([1, p.intensity, 0, 0], pi * 64 + 8);
        p._offset = offset;
        offset += Math.ceil(p.count / 8) * 8;
      });
      device.queue.writeBuffer(this.particleBuffer, 0, data);
      device.queue.writeBuffer(this.particleParamsPool, 0, params);
      particles.forEach((p, pi) => {
        const pipeline = p.blendMode === "additive" ? this.pipelines.particleAdditive : this.pipelines.particleAlpha;
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: this.globalBuffer } },
            { binding: 1, resource: { buffer: this.particleParamsPool, offset: pi * 256, size: 48 } },
            { binding: 2, resource: { buffer: this.particleBuffer, offset: p._offset * 32, size: p.count * 32 } }
          ]
        }));
        pass.draw(4, p.count);
      });
    }
    fullscreenPass(encoder, pipeline, targetView, entries, tsWrites, name, loadOp = "clear", extraTargetView = null) {
      const attachments = [{ view: targetView, loadOp, storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } }];
      if (extraTargetView) attachments.push({ view: extraTargetView, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } });
      const pass = encoder.beginRenderPass({
        colorAttachments: attachments,
        timestampWrites: tsWrites(name)
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, this.device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
      pass.draw(3);
      pass.end();
    }
    uploadAIPlan() {
      const plan = this.state.aiPlan;
      if (!plan || plan.version === this.aiPlanVersion) return;
      const device = this.device;
      if (!this.aiPlanTex || this.aiPlanSize[0] !== plan.width || this.aiPlanSize[1] !== plan.height) {
        this.aiPlanTex?.destroy?.();
        this.aiPlanTex = device.createTexture({
          size: [plan.width, plan.height],
          format: "r8unorm",
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
        });
        this.aiPlanSize = [plan.width, plan.height];
      }
      const data = new Uint8Array(plan.width * plan.height);
      for (let i = 0; i < data.length; i++) data[i] = Math.round(Math.min(14, plan.extra[i]) / 14 * 255);
      device.queue.writeTexture(
        { texture: this.aiPlanTex },
        data,
        { bytesPerRow: plan.width, rowsPerImage: plan.height },
        [plan.width, plan.height]
      );
      this.aiPlanVersion = plan.version;
    }
    /** Luminancia preview del último frame resuelto, reducida a w x h (async). */
    async readPreviewLuminance(w = 160, h = 90) {
      if (!this.device || !this.targets?.resolved) return null;
      const device = this.device;
      const srcW = this.internalW, srcH = this.internalH;
      const bytesPerRow = Math.ceil(srcW * 8 / 256) * 256;
      const buf = device.createBuffer({
        size: bytesPerRow * srcH,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
      });
      const encoder = device.createCommandEncoder();
      encoder.copyTextureToBuffer(
        { texture: this.targets.resolved },
        { buffer: buf, bytesPerRow, rowsPerImage: srcH },
        [srcW, srcH]
      );
      device.queue.submit([encoder.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const raw = new Uint16Array(buf.getMappedRange());
      const half = (bits) => {
        const sign = bits >> 15 & 1, exp = bits >> 10 & 31, frac = bits & 1023;
        if (exp === 0) return (sign ? -1 : 1) * frac / 1024 * Math.pow(2, -14);
        if (exp === 31) return frac ? NaN : sign ? -Infinity : Infinity;
        return (sign ? -1 : 1) * (1 + frac / 1024) * Math.pow(2, exp - 15);
      };
      const out = new Float32Array(w * h);
      const rowFloats = bytesPerRow / 2;
      for (let y = 0; y < h; y++) {
        const sy = Math.min(srcH - 1, Math.floor((y + 0.5) / h * srcH));
        for (let x = 0; x < w; x++) {
          const sx = Math.min(srcW - 1, Math.floor((x + 0.5) / w * srcW));
          const o = sy * rowFloats + sx * 4;
          const lum = 0.2126 * half(raw[o]) + 0.7152 * half(raw[o + 1]) + 0.0722 * half(raw[o + 2]);
          out[y * w + x] = Math.max(0, Math.min(1, lum / (1 + lum)));
        }
      }
      buf.unmap();
      buf.destroy();
      return out;
    }
    postProcess(encoder, scene, camera, sunDir, tsWrites) {
      const device = this.device;
      const state = this.state;
      const t = this.targets;
      const paramsBuffer = (values) => {
        const buf = device.createBuffer({ size: Math.max(16, values.length * 4), usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        device.queue.writeBuffer(buf, 0, new Float32Array(values));
        return buf;
      };
      let aoTexture = t.aoBlur;
      if (state.ssaoEnabled && state.aiEnabled && state.aiPlan) {
        this.uploadAIPlan();
        this.fullscreenPass(encoder, this.pipelines.stochAO, t.ao.createView(), [
          { binding: 0, resource: { buffer: this.globalBuffer } },
          { binding: 1, resource: t.depth.createView() },
          { binding: 2, resource: this.aiPlanTex.createView() },
          { binding: 3, resource: { buffer: paramsBuffer([1.6, 1.15, this.frameIndex % 64, 0]) } }
        ], tsWrites, "abel-stoch-ao");
        if (state.aiDenoise) {
          this.fullscreenPass(encoder, this.pipelines.adanDenoise, t.aoBlur.createView(), [
            { binding: 0, resource: t.ao.createView() },
            { binding: 1, resource: t.depth.createView() },
            { binding: 2, resource: { buffer: paramsBuffer([0.9, 0, 0, 0]) } }
          ], tsWrites, "adan-denoise");
        } else {
          this.fullscreenPass(encoder, this.pipelines.blur, t.aoBlur.createView(), [
            { binding: 0, resource: t.ao.createView() },
            { binding: 1, resource: this.linearSampler },
            { binding: 2, resource: { buffer: paramsBuffer([2 / this.internalW, 0, 0, 0]) } }
          ], tsWrites, "ao-blur");
        }
      } else if (state.ssaoEnabled) {
        this.fullscreenPass(encoder, this.pipelines.ssao, t.ao.createView(), [
          { binding: 0, resource: { buffer: this.globalBuffer } },
          { binding: 1, resource: t.depth.createView() },
          { binding: 2, resource: { buffer: paramsBuffer([1.6, 1.15, 0, 0]) } }
        ], tsWrites, "ssao");
        this.fullscreenPass(encoder, this.pipelines.blur, t.aoBlur.createView(), [
          { binding: 0, resource: t.ao.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: paramsBuffer([2 / this.internalW, 0, 0, 0]) } }
        ], tsWrites, "ao-blur");
      } else {
        const pass = encoder.beginRenderPass({
          colorAttachments: [{ view: t.aoBlur.createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 1, g: 1, b: 1, a: 1 } }]
        });
        pass.end();
      }
      const mips = t.bloomMips;
      if (state.bloomEnabled && mips.length) {
        let src = t.hdr;
        let srcW = this.internalW, srcH = this.internalH;
        mips.forEach((mip, i) => {
          const threshold = i === 0 ? 1 : 0;
          this.fullscreenPass(encoder, this.pipelines.bloomDown, mip.createView(), [
            { binding: 0, resource: src.createView() },
            { binding: 1, resource: this.linearSampler },
            { binding: 2, resource: { buffer: paramsBuffer([1 / srcW, 1 / srcH, threshold, 0.25]) } }
          ], tsWrites, `bloom-down-${i}`);
          src = mip;
          srcW = Math.max(1, srcW >> 1);
          srcH = Math.max(1, srcH >> 1);
        });
        for (let i = mips.length - 2; i >= 0; i--) {
          const srcMip = mips[i + 1];
          const w = Math.max(1, this.internalW >> i + 2);
          const h = Math.max(1, this.internalH >> i + 2);
          this.fullscreenPass(encoder, this.pipelines.bloomUp, mips[i].createView(), [
            { binding: 0, resource: srcMip.createView() },
            { binding: 1, resource: this.linearSampler },
            { binding: 2, resource: { buffer: paramsBuffer([1 / w, 1 / h, 0.55, 0]) } }
          ], tsWrites, `bloom-up-${i}`, "load");
        }
      }
      const camPos = camera?.position ?? { x: 0, y: 0, z: 0 };
      const sunPoint = [camPos.x - sunDir[0] * 400, camPos.y - sunDir[1] * 400, camPos.z - sunDir[2] * 400];
      const vp = new Float32Array(16);
      const view = new Float32Array(camera.viewMatrix.e);
      const proj = glToWebGPUProjection(camera.projectionMatrix.e);
      vp.set(mat4Multiply(proj, view));
      const clip = [
        vp[0] * sunPoint[0] + vp[4] * sunPoint[1] + vp[8] * sunPoint[2] + vp[12],
        vp[1] * sunPoint[0] + vp[5] * sunPoint[1] + vp[9] * sunPoint[2] + vp[13],
        vp[3] * sunPoint[0] + vp[7] * sunPoint[1] + vp[11] * sunPoint[2] + vp[15]
      ];
      const sunUv = clip[2] > 0 ? [clip[0] / clip[2] * 0.5 + 0.5, 0.5 - clip[1] / clip[2] * 0.5] : [-1, -1];
      const sunVisible = clip[2] > 0 && sunUv[0] > -0.3 && sunUv[0] < 1.3 && sunUv[1] > -0.3 && sunUv[1] < 1.3 ? 1 : 0;
      const useTAA = state.taaEnabled;
      const historyRead = t.history[this.historyIndex];
      const historyWrite = t.history[1 - this.historyIndex];
      const compositeTarget = historyWrite;
      const postParams = new Float32Array(16);
      const effectiveExposure = state.exposure * (state.autoExposure ? this.autoExposureFactor : 1);
      postParams.set([
        effectiveExposure,
        state.useNeuralTonemap || state.tonemap === "agx" ? 0 : 1,
        state.bloomEnabled ? state.bloomStrength : 0,
        state.ssaoEnabled ? state.aoStrength : 0
      ], 0);
      postParams.set([
        state.vignette,
        state.saturation,
        state.godRaysEnabled ? state.godRayStrength : 0,
        useTAA && this.frameIndex > 0 ? 0.78 : 0
      ], 4);
      postParams.set([sunUv[0], sunUv[1], sunVisible, this.internalW / this.internalH], 8);
      postParams.set([state.contrast, state.temperature, state.tint, state.gamma], 12);
      device.queue.writeBuffer(this.postParamsBuffer, 0, postParams);
      const gradeParams = new Float32Array(postParams);
      gradeParams.set([state.vignette, state.saturation, state.grain ?? 0.035, this.frameIndex % 64], 4);
      if (!this.gradeParamsBuffer)
        this.gradeParamsBuffer = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(this.gradeParamsBuffer, 0, gradeParams);
      this.fullscreenPass(encoder, this.pipelines.composite, compositeTarget.createView(), [
        { binding: 0, resource: { buffer: this.globalBuffer } },
        { binding: 1, resource: t.hdr.createView() },
        { binding: 2, resource: (state.bloomEnabled && mips.length ? mips[0] : t.hdr).createView() },
        { binding: 3, resource: aoTexture.createView() },
        { binding: 4, resource: t.depth.createView() },
        { binding: 5, resource: historyRead.createView() },
        { binding: 6, resource: this.linearSampler },
        { binding: 7, resource: { buffer: this.postParamsBuffer } }
      ], tsWrites, "composite", "clear", t.resolved.createView());
      const resolvedTexture = t.resolved;
      const msaa = this.msaa ?? 4;
      const useFxaa = !useTAA && msaa <= 1;
      if (useFxaa) {
        this.fullscreenPass(encoder, this.pipelines.gradeLdr, t.ldr.createView(), [
          { binding: 0, resource: resolvedTexture.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: this.gradeParamsBuffer } }
        ], tsWrites, "grade");
        const swapView = this.context.getCurrentTexture().createView();
        this.fullscreenPass(encoder, this.pipelines.fxaa, swapView, [
          { binding: 0, resource: t.ldr.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: paramsBuffer([1 / this.internalW, 1 / this.internalH, 0, 0]) } }
        ], tsWrites, "fxaa");
      } else {
        const swapView = this.context.getCurrentTexture().createView();
        this.fullscreenPass(encoder, this.pipelines.grade, swapView, [
          { binding: 0, resource: resolvedTexture.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: this.gradeParamsBuffer } }
        ], tsWrites, "grade");
      }
      if (useTAA) this.historyIndex = 1 - this.historyIndex;
    }
    runAutoExposure() {
      const device = this.device;
      this.luminancePending = true;
      device.queue.writeBuffer(this.luminanceBuffer, 0, new Uint32Array([0, 0]));
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(this.pipelines.luminance);
      pass.setBindGroup(0, device.createBindGroup({
        layout: this.pipelines.luminance.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.targets.hdr.createView() },
          { binding: 1, resource: this.linearSampler },
          { binding: 2, resource: { buffer: this.luminanceBuffer } }
        ]
      }));
      pass.dispatchWorkgroups(4, 4);
      pass.end();
      encoder.copyBufferToBuffer(this.luminanceBuffer, 0, this.luminanceStaging, 0, 8);
      device.queue.submit([encoder.finish()]);
      this.luminanceStaging.mapAsync(GPUMapMode.READ).then(() => {
        const data = new Uint32Array(this.luminanceStaging.getMappedRange().slice(0));
        this.luminanceStaging.unmap();
        this.luminancePending = false;
        if (data[1] > 0) {
          const avgLog = data[0] / 1024 / data[1] - 10;
          const avgLum = Math.pow(2, avgLog);
          const target = Math.min(2.2, Math.max(0.45, 0.62 / Math.max(avgLum, 0.01)));
          this.autoExposureFactor += (target - this.autoExposureFactor) * 0.25;
        }
      }).catch(() => {
        this.luminancePending = false;
      });
    }
    readTimestamps(count) {
      const device = this.device;
      this.timestampPending = true;
      const encoder = device.createCommandEncoder();
      encoder.resolveQuerySet(this.timestampQuerySet, 0, count, this.timestampBuffer, 0);
      encoder.copyBufferToBuffer(this.timestampBuffer, 0, this.timestampStaging, 0, count * 8);
      device.queue.submit([encoder.finish()]);
      const names = [...this.timestampNames];
      this.timestampStaging.mapAsync(GPUMapMode.READ).then(() => {
        const data = new BigUint64Array(this.timestampStaging.getMappedRange().slice(0));
        this.timestampStaging.unmap();
        this.timestampPending = false;
        names.forEach((name, i) => {
          const begin = data[i * 2], end = data[i * 2 + 1];
          if (end > begin) this.state.passTimes[name] = Number(end - begin) / 1e6;
        });
      }).catch(() => {
        this.timestampPending = false;
      });
    }
    /** Resuelve cuando la cola GPU termina el trabajo enviado (capturas). */
    async whenIdle() {
      await this.device?.queue?.onSubmittedWorkDone?.();
    }
    getDiagnostics() {
      return {
        backend: "webgpu",
        ready: this.ready,
        failed: this.failed,
        failureReason: this.failureReason,
        adapter: this.adapterInfo ? { vendor: this.adapterInfo.vendor, architecture: this.adapterInfo.architecture, device: this.adapterInfo.device, description: this.adapterInfo.description } : null,
        features: this.features,
        internalResolution: [this.internalW, this.internalH],
        dynamicScale: this.state.dynamicScale,
        gpuCulling: this.state.gpuCullingEnabled,
        materialReady: this.state.materialReady,
        msaa: this.msaa,
        shadowSize: this.shadowSize,
        pointLightsMax: Math.min(MAX_LIGHTS, this.state.preset().maxPointLights),
        errors: [...this.state.errors],
        passTimesMs: { ...this.state.passTimes },
        drawCalls: this.state.stats.drawCalls,
        triangles: this.state.stats.triangles,
        fps: Math.round(this.state.stats.fps)
      };
    }
    dispose() {
      try {
        this.device?.destroy?.();
      } catch {
      }
      this.ready = false;
    }
  };

  // src/renderer/webgl2.ts
  var MAX_LIGHTS_GL = 32;
  var GLSL_TONEMAP = `
vec3 acesCurve(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3(0.0), vec3(1.0)); }
vec3 agxCurve(vec3 x) {
  mat3 m1 = mat3(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  mat3 m2 = mat3(
    1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  vec3 c = m1 * max(x, vec3(0.0));
  float minEv = -12.47393; float maxEv = 4.026069;
  c = clamp(log2(max(c, vec3(1e-10))), vec3(minEv), vec3(maxEv));
  c = (c - minEv) / (maxEv - minEv);
  vec3 c2 = c * c; vec3 c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  return clamp(m2 * c, vec3(0.0), vec3(1.0));
}
vec3 tonemapCurve(vec3 x, float mode) { return mode < 0.5 ? agxCurve(x) : acesCurve(x); }
`;
  var MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 color;
layout(location=4) in vec4 instPosPhase;
layout(location=5) in vec4 instQuat;
layout(location=6) in vec4 instScale;
layout(location=7) in vec4 instColor;
uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uLightVP;
uniform float uTime;
uniform float uWindStrength;
uniform vec3 uWindDir;
uniform float uInstanced;
uniform float uMaterialWind;
out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out vec3 vColor;
out vec4 vLightClip;
out float vViewZ;
uniform mat4 uView;
vec3 quatRotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 local = position;
  vec3 nrm = normal;
  vec3 instCol = vec3(1.0);
  float phase = 0.0;
  if (uInstanced > 0.5) {
    phase = instPosPhase.w;
    local = quatRotate(instQuat, local * instScale.xyz) + instPosPhase.xyz;
    nrm = quatRotate(instQuat, nrm / max(instScale.xyz, vec3(0.0001)));
    instCol = instColor.rgb;
  }
  float windAmt = uMaterialWind * uWindStrength;
  if (windAmt > 0.001) {
    float sway = sin(uTime * 1.7 + phase * 6.2831 + local.x * 0.15 + local.z * 0.11);
    float h = clamp(position.y * 0.25, 0.0, 1.5);
    local += uWindDir * sway * windAmt * h * 0.12;
  }
  vec4 wp = uModel * vec4(local, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * nrm);
  vUv = uv;
  vColor = color * instCol;
  vLightClip = uLightVP * wp;
  vViewZ = -(uView * wp).z;
  gl_Position = uViewProj * wp;
}`;
  var MESH_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec3 vColor;
in vec4 vLightClip;
in float vViewZ;
out vec4 fragColor;
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uAmbient;
uniform float uAmbientIntensity;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uSkyColor;
uniform float uWaterLevel;
uniform vec4 uAlbedo;
uniform vec4 uPbr;
uniform vec4 uPbr2;
uniform vec4 uEmissive;
uniform vec3 uSheenColor;
uniform vec4 uFlags;
uniform vec4 uFlags2;
uniform sampler2DArray uFamilyTex;
uniform sampler2DArray uFamilyNR;
uniform sampler2D uAlbedoTex;
uniform sampler2D uNormalTex;
uniform sampler2DShadow uShadowTex;
uniform float uShadowEnabled;
uniform vec4 uLightPos[${MAX_LIGHTS_GL}];
uniform vec4 uLightColor[${MAX_LIGHTS_GL}];
uniform int uLightCount;
uniform float uTonemapInShader;
uniform float uTonemapMode;
uniform float uExposure;
uniform sampler2D uEnvTex;
uniform vec4 uEnvParams; // rotaci\xF3n, fuerza cielo, IBL difuso, IBL especular
uniform vec3 uSh[9];
uniform vec2 uExtra; // alphaTest, translucidez hoja
${GLSL_TONEMAP}
vec2 envUV(vec3 dir, float rot) {
  float c = cos(rot); float sn = sin(rot);
  vec3 d = vec3(c * dir.x - sn * dir.z, dir.y, sn * dir.x + c * dir.z);
  return vec2(atan(d.x, d.z) / 6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
vec3 shIrradiance(vec3 n) {
  vec3 e = 0.25 * uSh[0];
  e += 0.5 * (uSh[1] * n.y + uSh[2] * n.x + uSh[3] * n.z);
  e += 0.234375 * (uSh[4] * n.x * n.y + uSh[5] * n.y * n.z + uSh[7] * n.x * n.z)
     + 0.078125 * uSh[6] * (3.0 * n.z * n.z - 1.0)
     + 0.1171875 * uSh[8] * (n.x * n.x - n.y * n.y);
  return max(e, vec3(0.0));
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), u.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise2(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }
vec3 applyFog(vec3 color, vec3 wp) {
  float dist = length(uCamPos - wp);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist * 90.0);
  float heightFog = exp(-max(wp.y, 0.0) * 0.06) * clamp(dist * 0.0022, 0.0, 0.34) * step(0.0001, uFogDensity);
  fogFactor = clamp(max(fogFactor, heightFog * min(uFogDensity * 140.0, 1.0)), 0.0, 0.88);
  return mix(color, uFogColor, fogFactor);
}
vec3 perturbNormal(vec3 N, vec3 wp, vec2 uv, float height, float strength) {
  vec3 dpx = dFdx(wp); vec3 dpy = dFdy(wp);
  vec2 dux = dFdx(uv); vec2 duy = dFdy(uv);
  float det = dux.x * duy.y - duy.x * dux.y;
  if (abs(det) < 1e-8) return N;
  vec3 T = normalize((dpx * duy.y - dpy * dux.y) / det);
  vec3 B = normalize(cross(N, T));
  return normalize(N - (T * dFdx(height) + B * dFdy(height)) * strength);
}
float shadowFactor(float NdotL) {
  if (uShadowEnabled < 0.5) return 1.0;
  vec3 ndc = vLightClip.xyz / vLightClip.w;
  vec2 uv = ndc.xy * 0.5 + 0.5;
  float depth = ndc.z * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || depth < 0.0 || depth > 1.0) return 1.0;
  float bias = max(0.0018 * (1.0 - NdotL), 0.0004);
  float texel = 1.0 / 2048.0;
  float sum = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    sum += texture(uShadowTex, vec3(uv + vec2(float(x), float(y)) * texel, depth - bias));
  }
  return sum / 9.0;
}
float distributionGGX(float NdotH, float rough) {
  float a = rough * rough; float a2 = a * a;
  float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159265 * d * d, 1e-6);
}
float geometrySmith(float NdotV, float NdotL, float rough) {
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  return (NdotV / max(NdotV * (1.0 - k) + k, 1e-6)) * (NdotL / max(NdotL * (1.0 - k) + k, 1e-6));
}
vec3 fresnelSchlick(float cosT, vec3 F0) { return F0 + (vec3(1.0) - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0); }
vec3 skyApprox(vec3 dir) {
  float t = clamp(dir.y * 2.2, 0.0, 1.0);
  vec3 col = mix(uFogColor * 0.95, uSkyColor * 1.2, pow(t, 0.60));
  col += uSunColor * pow(max(dot(dir, -uSunDir), 0.0), 220.0) * 1.2;
  if (uEnvParams.y > 0.001) {
    vec3 envCol = textureLod(uEnvTex, envUV(dir, uEnvParams.x), 2.0).rgb;
    col = mix(col, envCol * uEnvParams.y * 1.6, 0.85);
  }
  return col;
}
vec3 evalLight(vec3 N, vec3 V, vec3 L, vec3 radiance, vec3 albedo, float metallic, float rough, vec3 F0) {
  vec3 H = normalize(V + L);
  float NdotL = max(dot(N, L), 0.0);
  float NdotV = max(dot(N, V), 0.001);
  float NdotH = max(dot(N, H), 0.0);
  float VdotH = max(dot(V, H), 0.0);
  float D = distributionGGX(NdotH, rough);
  float Gg = geometrySmith(NdotV, NdotL, rough);
  vec3 F = fresnelSchlick(VdotH, F0);
  vec3 spec = (D * Gg * F) / max(4.0 * NdotV * NdotL, 0.001);
  float clearcoat = uPbr.w;
  if (clearcoat > 0.001) {
    float ccRough = clamp(uPbr2.x, 0.03, 1.0);
    spec += clearcoat * (distributionGGX(NdotH, ccRough) * geometrySmith(NdotV, NdotL, ccRough) * fresnelSchlick(VdotH, vec3(0.04))) / max(4.0 * NdotV * NdotL, 0.001);
  }
  vec3 kd = (vec3(1.0) - F) * (1.0 - metallic);
  float wrap = uPbr2.z * 0.6;
  float diffWrap = clamp((dot(N, L) + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 diff = kd * albedo / 3.14159265 * mix(NdotL, diffWrap, uPbr2.z);
  if (uPbr2.y > 0.001) diff += uSheenColor * pow(1.0 - NdotV, 3.0) * pow(1.0 - NdotL, 2.0) * uPbr2.y * 0.6;
  return (diff + spec * NdotL) * radiance;
}
void main() {
  vec3 albedo = uAlbedo.rgb;
  if (uFlags2.x > 0.5) albedo *= vColor;
  float metallic = uPbr.x;
  float roughness = clamp(uPbr.y, 0.03, 1.0);
  float ao = uPbr.z;
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float alpha = uAlbedo.a;
  float shaderType = uFlags.x;
  if (shaderType > 1.5) {
    float slope = clamp(1.0 - N.y, 0.0, 1.0);
    float hN = clamp((vWorldPos.y - uWaterLevel) / 14.0, 0.0, 1.0);
    float moisture = fbm(vWorldPos.xz * 0.02 + 3.7);
    float sand = 1.0 - smoothstep(-0.03, 0.025, hN);
    float rock = smoothstep(0.30, 0.60, slope * 1.6);
    float snow = smoothstep(0.68, 0.92, hN) * (1.0 - smoothstep(0.25, 0.55, slope * 1.6));
    float grass = clamp(1.0 - sand - rock - snow, 0.0, 1.0);
    float sum = max(grass + rock + sand + snow, 1e-4);
    grass /= sum; rock /= sum; sand /= sum; snow /= sum;
    // Apex 9: splat con texturas PBR reales (hierba 1, roca 4, arena 7, suelo 0)
    vec2 uvw = vWorldPos.xz * 0.055 * uFlags.z;
    vec3 gTex = texture(uFamilyTex, vec3(uvw, 1.0)).rgb;
    vec3 rTex = texture(uFamilyTex, vec3(uvw * 0.7, 4.0)).rgb;
    vec3 aTex = texture(uFamilyTex, vec3(uvw * 1.6, 7.0)).rgb;
    vec3 sTex = texture(uFamilyTex, vec3(uvw * 1.4, 0.0)).rgb;
    float macro = 0.82 + fbm(vWorldPos.xz * 0.008) * 0.42;
    vec3 grassCol = gTex * mix(vec3(0.82,1.18,0.58), vec3(0.58,1.05,0.5), moisture);
    grassCol = mix(grassCol, sTex * vec3(1.05,0.92,0.78), smoothstep(0.55, 0.85, moisture) * 0.55);
    albedo = (grassCol * grass + rTex * vec3(1.06,1.02,0.98) * rock
      + aTex * vec3(1.08,1.02,0.92) * sand
      + vec3(0.92,0.95,1.0) * (0.8 + sTex.g * 0.3) * snow) * macro;
    albedo *= vColor;
    vec4 gNR = texture(uFamilyNR, vec3(uvw, 1.0));
    vec4 rNR = texture(uFamilyNR, vec3(uvw * 0.7, 4.0));
    roughness = clamp(mix(gNR.a, rNR.a, rock) - snow * 0.35, 0.35, 1.0);
    metallic = 0.0;
    vec3 tnT = normalize(mix(gNR.rgb, rNR.rgb, rock) * 2.0 - 1.0);
    N = perturbNormal(N, vWorldPos, uvw, (tnT.x + tnT.y) * (0.2 + rock * 0.3), 0.55 * uFlags.w);
  } else if (shaderType > 0.5) {
    vec2 uvw = vWorldPos.xz * 0.045 * uFlags.z;
    vec3 w1 = texture(uFamilyTex, vec3(uvw + vec2(uTime * 0.018, uTime * 0.011), 6.0)).rgb;
    vec3 w2 = texture(uFamilyTex, vec3(uvw * 2.3 - vec2(uTime * 0.013, uTime * 0.02), 6.0)).rgb;
    float waveH = w1.g * 0.6 + w2.g * 0.4 + sin(vWorldPos.x * 0.35 + uTime * 1.3) * 0.03 + cos(vWorldPos.z * 0.3 + uTime * 1.1) * 0.03;
    N = perturbNormal(vec3(0,1,0), vWorldPos, uvw, waveH, 0.55 * uFlags.w);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 col = mix(uAlbedo.rgb, skyApprox(reflect(-V, N)), clamp(0.10 + fres * 0.62, 0.0, 1.0));
    float foam = smoothstep(0.72, 0.92, fbm(vWorldPos.xz * 0.35 + vec2(uTime * 0.25, -uTime * 0.18))) * 0.10;
    col = mix(col, vec3(0.9, 0.95, 0.97), foam);
    vec3 H = normalize(V - uSunDir);
    col += uSunColor * pow(max(dot(N, H), 0.0), 240.0) * uSunIntensity * 2.2;
    alpha = clamp(uAlbedo.a + fres * 0.25, 0.0, 1.0);
    col = applyFog(col, vWorldPos);
    if (uTonemapInShader > 0.5) col = tonemapCurve(col * uExposure, uTonemapMode);
    fragColor = vec4(col, alpha);
    return;
  } else {
    vec4 mapCol = texture(uAlbedoTex, vUv);
    if (uExtra.x > 0.001 && uFlags.y < 0.0 && mapCol.a < uExtra.x) discard;
    albedo *= mapCol.rgb;
    if (uFlags.y >= 0.0) {
      // Apex 9/10: albedo/normal/roughness reales; alpha-test de tarjetas
      vec4 fam4 = texture(uFamilyTex, vec3(vUv * uFlags.z, uFlags.y));
      if (uExtra.x > 0.001 && fam4.a < uExtra.x) discard;
      vec3 fam = fam4.rgb;
      vec4 nr = texture(uFamilyNR, vec3(vUv * uFlags.z, uFlags.y));
      albedo *= fam * 1.35;
      roughness = clamp(mix(roughness, nr.a, 0.7), 0.03, 1.0);
      vec3 tn = normalize(nr.rgb * 2.0 - 1.0);
      N = perturbNormal(N, vWorldPos, vUv * uFlags.z, (tn.x + tn.y) * 0.25, 0.6 * uFlags.w);
    }
  }
  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  vec3 Lsun = -uSunDir;
  float shadow = shadowFactor(max(dot(N, Lsun), 0.0));
  vec3 color = evalLight(N, V, Lsun, uSunColor * uSunIntensity * shadow, albedo, metallic, roughness, F0);
  vec3 hemi = mix(uAmbient * 0.45, uAmbient * 1.25, N.y * 0.5 + 0.5);
  vec3 ambientCol = hemi * uAmbientIntensity;
  if (uEnvParams.z > 0.001) ambientCol = mix(ambientCol, shIrradiance(N) * uEnvParams.z, 0.55);
  color += albedo * ambientCol * ao * (1.0 - metallic * 0.7);
  vec3 envF = fresnelSchlick(max(dot(N, V), 0.0), F0);
  vec3 envSpec = skyApprox(reflect(-V, N));
  if (uEnvParams.w > 0.001)
    envSpec = textureLod(uEnvTex, envUV(reflect(-V, N), uEnvParams.x), roughness * 6.0).rgb * uEnvParams.w * 1.6;
  color += envSpec * envF * pow(1.0 - roughness, 2.0) * ao * 0.55;
  if (uExtra.y > 0.001) {
    float back = pow(max(dot(V, -Lsun), 0.0), 3.0) * uExtra.y;
    color += albedo * uSunColor * back * shadowFactor(max(dot(N, Lsun), 0.0)) * 0.9;
  }
  for (int i = 0; i < ${MAX_LIGHTS_GL}; i++) {
    if (i >= uLightCount) break;
    vec3 toL = uLightPos[i].xyz - vWorldPos;
    float dist = length(toL);
    if (dist > uLightPos[i].w) continue;
    float atten = pow(clamp(1.0 - dist / uLightPos[i].w, 0.0, 1.0), 2.0) / max(dist * dist, 0.05);
    color += evalLight(N, V, toL / max(dist, 1e-4), uLightColor[i].rgb * uLightColor[i].w * atten, albedo, metallic, roughness, F0);
  }
  color += uEmissive.rgb * uEmissive.w;
  if (uPbr2.w > 0.001) {
    color += albedo * uSunColor * pow(max(dot(V, uSunDir), 0.0), 3.0) * uPbr2.w * 0.8;
    alpha = clamp(alpha * (1.0 - uPbr2.w * 0.55), 0.05, 1.0);
  }
  color = applyFog(color, vWorldPos);
  if (uTonemapInShader > 0.5) color = tonemapCurve(color * uExposure, uTonemapMode);
  fragColor = vec4(color, alpha);
}`;
  var SKY_VS = `#version 300 es
precision highp float;
out vec2 vNdc;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vNdc = p * 2.0 - 1.0;
  gl_Position = vec4(vNdc, 1.0, 1.0);
}`;
  var SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uFogColor;
uniform vec3 uSkyColor;
uniform float uCloudCover;
uniform float uTonemapInShader;
uniform float uTonemapMode;
uniform float uExposure;
uniform sampler2D uEnvTex;
uniform vec4 uEnvParams;
${GLSL_TONEMAP}
vec2 envUV(vec3 dir, float rot) {
  float c = cos(rot); float sn = sin(rot);
  vec3 d = vec3(c * dir.x - sn * dir.z, dir.y, sn * dir.x + c * dir.z);
  return vec2(atan(d.x, d.z) / 6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), u.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise2(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }
void main() {
  vec4 farPoint = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(farPoint.xyz / farPoint.w - uCamPos);
  vec3 sunDir = -uSunDir;
  float mu = max(dot(dir, sunDir), 0.0);
  float t = dir.y;
  float warm = clamp(pow(mu, 3.0) * 0.85 + 0.15, 0.0, 1.0);
  vec3 horizon = mix(uFogColor * 0.95, uFogColor * vec3(1.22, 0.94, 0.66), warm);
  vec3 col = mix(horizon, uSkyColor * 1.5, pow(clamp(t * 5.0, 0.0, 1.0), 0.60));
  col = mix(col, uFogColor * 0.80, smoothstep(0.0, -0.25, t));
  if (uEnvParams.y > 0.001) {
    vec3 envCol = texture(uEnvTex, envUV(dir, uEnvParams.x)).rgb;
    float dayFade = clamp(sunDir.y * 3.0 + 0.55, 0.08, 1.0);
    vec3 hdri = envCol * uEnvParams.y * 1.7 * dayFade;
    hdri = mix(hdri, uFogColor, (1.0 - smoothstep(-0.02, 0.16, t)) * 0.45);
    col = mix(col, hdri, 0.92);
  }
  col += uSunColor * pow(mu, 8.0) * 0.16 * uSunIntensity;
  col += uSunColor * pow(mu, 90.0) * 0.55 * uSunIntensity;
  col += uSunColor * smoothstep(0.99955, 0.99985, mu) * 8.0 * uSunIntensity;
  if (dir.y > 0.015 && uCloudCover > 0.01) {
    vec2 cuv = dir.xz / (dir.y + 0.12) * 0.55 + vec2(uTime * 0.004, uTime * 0.0016);
    float n = fbm(cuv * 1.6);
    float n2 = fbm(cuv * 4.2 + 7.3);
    float density = smoothstep(1.0 - uCloudCover * 0.85, 1.15 - uCloudCover * 0.85, n * 0.75 + n2 * 0.35);
    density *= smoothstep(0.015, 0.22, dir.y);
    vec3 cloudLight = mix(vec3(0.42,0.46,0.55), vec3(1.05,1.0,0.95), clamp(mu * 1.4 + 0.35, 0.0, 1.0));
    vec3 cloudCol = cloudLight * (0.55 + 0.65 * n2) * (0.30 + uSunIntensity * 0.30);
    col = mix(col, cloudCol, clamp(density, 0.0, 1.0) * (uEnvParams.y > 0.001 ? 0.45 : 0.88));
  }
  if (uTonemapInShader > 0.5) col = tonemapCurve(col * uExposure, uTonemapMode);
  fragColor = vec4(col, 1.0);
}`;
  var DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=2) in vec2 uv;
out vec2 vUv;
layout(location=4) in vec4 instPosPhase;
layout(location=5) in vec4 instQuat;
layout(location=6) in vec4 instScale;
uniform mat4 uLightVP;
uniform mat4 uModel;
uniform float uInstanced;
vec3 quatRotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 local = position;
  if (uInstanced > 0.5) local = quatRotate(instQuat, local * instScale.xyz) + instPosPhase.xyz;
  vUv = uv;
  gl_Position = uLightVP * uModel * vec4(local, 1.0);
}`;
  var DEPTH_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 vUv;
out vec4 c;
uniform sampler2DArray uFamilyTex;
uniform vec4 uFlags;
uniform vec2 uExtra;
void main() {
  if (uExtra.x > 0.001 && uFlags.y >= 0.0 &&
      texture(uFamilyTex, vec3(vUv * uFlags.z, uFlags.y)).a < uExtra.x) discard;
  c = vec4(1.0);
}`;
  var PARTICLE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 posLife;
layout(location=1) in vec2 sizeSeed;
uniform mat4 uViewProj;
uniform mat4 uView;
uniform float uScale;
out vec2 vUv;
out float vLife;
out float vSeed;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  vec3 right = vec3(uView[0][0], uView[1][0], uView[2][0]);
  vec3 up = vec3(uView[0][1], uView[1][1], uView[2][1]);
  float size = sizeSeed.x * uScale * (0.6 + posLife.w * 0.8);
  vec3 wp = posLife.xyz + (right * corner.x + up * corner.y) * size;
  vUv = corner; vLife = posLife.w; vSeed = sizeSeed.y;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;
  var PARTICLE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vLife;
in float vSeed;
out vec4 fragColor;
uniform vec4 uColor;
uniform vec4 uColorEnd;
uniform float uTime;
uniform float uIntensity;
uniform float uTonemapInShader;
uniform float uTonemapMode;
uniform float uExposure;
${GLSL_TONEMAP}
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float soft = smoothstep(1.0, 0.15, d);
  float flicker = 0.85 + 0.3 * sin(uTime * 11.0 + vSeed * 43.0);
  vec3 col = mix(uColorEnd.rgb, uColor.rgb, vLife) * flicker * uIntensity;
  if (uTonemapInShader > 0.5) col = tonemapCurve(col * uExposure, uTonemapMode);
  fragColor = vec4(col, soft * uColor.a * clamp(vLife * 1.6, 0.0, 1.0));
}`;
  var POST_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
  var BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 4.0;
  sum += texture(uTex, vUv + vec2(-uTexel.x, -uTexel.y)).rgb;
  sum += texture(uTex, vUv + vec2(uTexel.x, -uTexel.y)).rgb;
  sum += texture(uTex, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  sum += texture(uTex, vUv + vec2(uTexel.x, uTexel.y)).rgb;
  sum /= 8.0;
  if (uThreshold > 0.0) {
    float lum = dot(sum, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp((lum - uThreshold + 0.35) / 0.7, 0.0, 1.0);
    sum *= max(soft * soft, step(uThreshold, lum));
  }
  fragColor = vec4(sum, 1.0);
}`;
  var STOCH_AO_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uDepth;
uniform sampler2D uPlan;
uniform mat4 uInvViewProj;
uniform mat4 uView;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uFrame;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 worldFromDepth(vec2 uv, float depth) {
  vec4 ndc = vec4(uv.x * 2.0 - 1.0, uv.y * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj * ndc;
  return wp.xyz / wp.w;
}
void main() {
  float depth = texture(uDepth, vUv).r;
  if (depth >= 0.99999) { fragColor = vec4(1.0); return; }
  vec3 wp = worldFromDepth(vUv, depth);
  vec3 dpx = dFdx(wp); vec3 dpy = dFdy(wp);
  vec3 N = normalize(cross(dpy, dpx));
  if (dot(N, uCamPos - wp) < 0.0) N = -N;
  float extra = texture(uPlan, vUv).r * 14.0;
  int samples = int(clamp(2.0 + extra, 2.0, 16.0));
  float radius = 1.6;
  float occlusion = 0.0;
  float rot = hash(vUv * 913.7 + uFrame * 17.31) * 6.2831;
  vec3 tangent = normalize(cross(N, vec3(0.0, 1.0, 0.001)));
  vec3 bitangent = cross(N, tangent);
  float viewZ = -(uView * vec4(wp, 1.0)).z;
  for (int i = 0; i < 16; i++) {
    if (i >= samples) break;
    float fi = float(i);
    float ang = rot + fi * 2.39996;
    float r = radius * (0.25 + 0.75 * (fi + 0.5) / float(samples));
    vec3 dir = normalize(tangent * cos(ang) + bitangent * sin(ang) + N * 1.4);
    vec3 sampleWorld = wp + dir * r;
    vec4 clip = uViewProj * vec4(sampleWorld, 1.0);
    if (clip.w <= 0.0) continue;
    vec2 suv = clip.xy / clip.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float sDepth = texture(uDepth, suv).r;
    vec3 sWorld = worldFromDepth(suv, sDepth);
    float sViewZ = -(uView * vec4(sWorld, 1.0)).z;
    float sampleViewZ = -(uView * vec4(sampleWorld, 1.0)).z;
    float rangeCheck = smoothstep(0.0, 1.0, radius / max(abs(viewZ - sViewZ), 0.001));
    if (sViewZ < sampleViewZ - 0.03) occlusion += rangeCheck;
  }
  float ao = clamp(1.0 - (occlusion / float(samples)) * 1.15, 0.0, 1.0);
  fragColor = vec4(ao, ao, ao, 1.0);
}`;
  var ADAN_DENOISE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform sampler2D uDepth;
uniform vec2 uTexel;
uniform float uStrength;
void main() {
  float c = texture(uTex, vUv).r;
  float cDepth = texture(uDepth, vUv).r;
  float sw = 0.0; float s = 0.0;
  for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    vec2 uv = vUv + vec2(float(dx), float(dy)) * uTexel;
    float q = texture(uTex, uv).r;
    float qDepth = texture(uDepth, uv).r;
    float dd = (q - c) / 0.12;
    float depthW = 1.0 / (1.0 + abs(qDepth - cDepth) * 400.0);
    float base = (dx == 0 && dy == 0) ? 2.0 : 1.0;
    float wt = base / (1.0 + dd * dd) * depthW;
    sw += wt; s += wt * q;
  }
  float ao = mix(c, s / max(sw, 0.0001), uStrength);
  fragColor = vec4(ao, ao, ao, 1.0);
}`;
  var COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform sampler2D uAO;
uniform float uAOStrength;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uTonemap;
uniform float uVignette;
uniform float uSaturation;
uniform float uFxaa;
uniform float uTonemapMode;
uniform float uContrast;
uniform float uTemperature;
uniform float uTint;
uniform float uGamma;
${GLSL_TONEMAP}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 sampleFxaa(vec2 uv) {
  vec3 c = texture(uTex, uv).rgb;
  if (uFxaa < 0.5) return c;
  vec3 nw = texture(uTex, uv + vec2(-uTexel.x, -uTexel.y)).rgb;
  vec3 ne = texture(uTex, uv + vec2(uTexel.x, -uTexel.y)).rgb;
  vec3 sw = texture(uTex, uv + vec2(-uTexel.x, uTexel.y)).rgb;
  vec3 se = texture(uTex, uv + vec2(uTexel.x, uTexel.y)).rgb;
  float lc = luma(c);
  float lMin = min(lc, min(min(luma(nw), luma(ne)), min(luma(sw), luma(se))));
  float lMax = max(lc, max(max(luma(nw), luma(ne)), max(luma(sw), luma(se))));
  if (lMax - lMin < 0.0312) return c;
  vec2 dir = vec2(-((luma(nw) + luma(ne)) - (luma(sw) + luma(se))), ((luma(nw) + luma(sw)) - (luma(ne) + luma(se))));
  float reduce = max((luma(nw) + luma(ne) + luma(sw) + luma(se)) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), vec2(-8.0), vec2(8.0)) * uTexel;
  vec3 a = 0.5 * (texture(uTex, uv + dir * (1.0/3.0 - 0.5)).rgb + texture(uTex, uv + dir * (2.0/3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(uTex, uv - dir * 0.5).rgb + texture(uTex, uv + dir * 0.5).rgb);
  return (luma(b) < lMin || luma(b) > lMax) ? a : b;
}
void main() {
  vec3 hdr = sampleFxaa(vUv);
  hdr *= mix(1.0, texture(uAO, vUv).r, uAOStrength);
  hdr += texture(uBloom, vUv).rgb * uBloomStrength;
  vec3 col = hdr;
  if (uTonemap > 0.5) col = tonemapCurve(hdr * uExposure, uTonemapMode);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, uSaturation);
  col = (col - 0.5) * uContrast + 0.5;
  col *= vec3(1.0 + uTemperature * 0.12, 1.0 + uTint * 0.06, 1.0 - uTemperature * 0.12);
  col = pow(clamp(col, vec3(0.0), vec3(1.0)), vec3(1.0 / max(uGamma, 0.2)));
  float d = distance(vUv, vec2(0.5));
  col *= 1.0 - uVignette * smoothstep(0.45, 0.95, d);
  fragColor = vec4(clamp(col, vec3(0.0), vec3(1.0)), 1.0);
}`;
  var WebGL2Backend = class {
    backend = "webgl2";
    ready = false;
    failed = false;
    failureReason = "";
    hdrFloat = false;
    canvas;
    state;
    opts;
    hooks;
    gl = null;
    programs = {};
    geometryCache = /* @__PURE__ */ new WeakMap();
    instanceCache = /* @__PURE__ */ new WeakMap();
    imageCache = /* @__PURE__ */ new WeakMap();
    familyTexture = null;
    familyNRTexture = null;
    familySize = 512;
    realTextureFamilies = [];
    whiteTexture = null;
    envTexture = null;
    envLoadedUrl = null;
    envReady = false;
    shadowTexture = null;
    shadowFbo = null;
    shadowSize = 2048;
    cssW = 1;
    cssH = 1;
    internalW = 1;
    internalH = 1;
    governor = new ResolutionGovernor({ minScale: 0.5, maxScale: 1, targetMs: 16.7 });
    lastFrameTime = 0;
    frameIndex = 0;
    targets = null;
    aiPlanTex = null;
    aiPlanVersion = -1;
    particleVao = null;
    particleBuffer = null;
    warnedLegacy = false;
    materialReadyPromise = Promise.resolve(true);
    constructor(canvas, state, opts, hooks) {
      this.canvas = canvas;
      this.state = state;
      this.opts = opts;
      this.hooks = hooks;
    }
    async init() {
      const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
      if (!gl) {
        this.failed = true;
        this.failureReason = "WebGL2 no est\xE1 disponible en este navegador";
        return false;
      }
      this.gl = gl;
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.hooks.onLost("Contexto WebGL2 perdido");
      });
      this.hdrFloat = !!gl.getExtension("EXT_color_buffer_float");
      gl.getExtension("OES_texture_float_linear");
      try {
        this.programs.mesh = this.makeProgram(MESH_VS, MESH_FS);
        this.programs.sky = this.makeProgram(SKY_VS, SKY_FS);
        this.programs.depth = this.makeProgram(DEPTH_VS, DEPTH_FS);
        this.programs.particle = this.makeProgram(PARTICLE_VS, PARTICLE_FS);
        this.programs.blur = this.makeProgram(POST_VS, BLUR_FS);
        this.programs.composite = this.makeProgram(POST_VS, COMPOSITE_FS);
        this.programs.stochAO = this.makeProgram(POST_VS, STOCH_AO_FS);
        this.programs.adanDenoise = this.makeProgram(POST_VS, ADAN_DENOISE_FS);
        this.createFamilyTexture();
        this.whiteTexture = this.solidTexture([255, 255, 255, 255]);
        this.envTexture = this.solidTexture([90, 120, 170, 255]);
        this.createShadowTarget();
        this.resize(this.canvas.clientWidth || this.canvas.width || 1280, this.canvas.clientHeight || this.canvas.height || 720);
        this.ready = true;
        this.state.materialReady = true;
        this.materialReadyPromise = this.loadMaterialAssets();
        return true;
      } catch (e) {
        this.failed = true;
        this.failureReason = `WebGL2: fallo de inicializaci\xF3n: ${e?.message ?? e}`;
        this.state.errors.push(this.failureReason);
        return false;
      }
    }
    makeProgram(vs, fs) {
      const gl = this.gl;
      const compile = (type, src) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`);
        }
        return shader;
      };
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`programa: ${gl.getProgramInfoLog(program)}`);
      }
      return { program, uniforms: /* @__PURE__ */ new Map() };
    }
    uniform(prog, name) {
      if (!prog.uniforms.has(name)) prog.uniforms.set(name, this.gl.getUniformLocation(prog.program, name));
      return prog.uniforms.get(name);
    }
    setU(prog, name, fn) {
      const loc = this.uniform(prog, name);
      if (loc) fn(loc);
    }
    solidTexture(rgba) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    }
    createFamilyTexture() {
      const gl = this.gl;
      const size = this.opts.familyTextureSize ?? 512;
      this.familySize = size;
      const levels = Math.floor(Math.log2(size)) + 1;
      const mk = (internal, dataOf) => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, internal, size, size, TEXTURE_FAMILIES.length);
        TEXTURE_FAMILIES.forEach((family, layer) => {
          gl.texSubImage3D(
            gl.TEXTURE_2D_ARRAY,
            0,
            0,
            0,
            layer,
            size,
            size,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            dataOf(family)
          );
        });
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
        const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
        if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.state.isMobile ? 4 : 8);
        return tex;
      };
      this.familyTexture = mk(gl.SRGB8_ALPHA8, (f) => proceduralFamilyData(f, size));
      this.familyNRTexture = mk(gl.RGBA8, (f) => proceduralFamilyNormalRough(f, size));
    }
    async loadEnvironment(url) {
      if (!this.gl || this.envLoadedUrl === url && this.envReady) return this.envReady;
      this.envLoadedUrl = url;
      try {
        const res = await fetch(url);
        if (!res.ok) return false;
        const bmp = await createImageBitmap(await res.blob(), { resizeWidth: 2048, resizeHeight: 1024 });
        const gl = this.gl;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.envTexture = tex;
        this.envReady = true;
        return true;
      } catch {
        return false;
      }
    }
    async loadMaterialAssets() {
      const base = this.opts.materialAssetBase;
      const envUrl = this.opts.environmentUrl ?? this.state.environmentUrl;
      const envPromise = envUrl ? this.loadEnvironment(envUrl) : Promise.resolve(true);
      if (!base || !this.gl) {
        await envPromise;
        return true;
      }
      const gl = this.gl, size = this.familySize;
      await Promise.all(TEXTURE_FAMILIES.map(async (family, layer) => {
        if (!REAL_TEXTURE_FAMILIES.has(family) && !this.opts.textureAssets?.[family]) return;
        const basename = this.opts.textureAssets?.[family] ?? family;
        const pbr = await loadFamilyPBR(base, basename, size);
        if (!pbr) return;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyTexture);
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          0,
          0,
          layer,
          size,
          size,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pbr.albedo
        );
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyNRTexture);
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          0,
          0,
          layer,
          size,
          size,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pbr.normalRough
        );
        this.realTextureFamilies.push(family);
      }));
      for (const tex of [this.familyTexture, this.familyNRTexture]) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }
      await envPromise;
      return true;
    }
    createShadowTarget() {
      const gl = this.gl;
      this.shadowSize = Math.min(this.state.preset().shadowSize, 4096);
      this.shadowTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.shadowFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTexture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    resize(cssW, cssH) {
      this.cssW = Math.max(1, cssW);
      this.cssH = Math.max(1, cssH);
      this.state.width = this.cssW;
      this.state.height = this.cssH;
      const dpr = Math.min(globalThis.devicePixelRatio || 1, this.state.maxPixelRatio);
      this.state.pixelRatio = dpr;
      const displayW = Math.max(1, Math.round(this.cssW * dpr));
      const displayH = Math.max(1, Math.round(this.cssH * dpr));
      if (this.canvas.width !== displayW) this.canvas.width = displayW;
      if (this.canvas.height !== displayH) this.canvas.height = displayH;
      const scale = this.state.dynamicResolution ? this.governor.scale * this.state.externalScale : this.state.externalScale;
      this.state.dynamicScale = scale;
      const iw = Math.max(2, Math.round(displayW * scale));
      const ih = Math.max(2, Math.round(displayH * scale));
      if (iw === this.internalW && ih === this.internalH && this.targets) return;
      this.internalW = iw;
      this.internalH = ih;
      this.createTargets();
    }
    createTargets() {
      const gl = this.gl;
      const w = this.internalW, h = this.internalH;
      const makeFbo = (width, height, float) => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, fbo, width, height };
      };
      const main = makeFbo(w, h, this.hdrFloat);
      const depthTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, depthTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
      const bloomA = makeFbo(Math.max(1, w >> 1), Math.max(1, h >> 1), this.hdrFloat);
      const bloomB = makeFbo(Math.max(1, w >> 2), Math.max(1, h >> 2), this.hdrFloat);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const ao = makeFbo(Math.max(1, w >> 1), Math.max(1, h >> 1), false);
      const aoBlur = makeFbo(Math.max(1, w >> 1), Math.max(1, h >> 1), false);
      this.targets = { main, depthTex, bloomA, bloomB, ao, aoBlur };
    }
    geometryBuffers(geometry) {
      const gl = this.gl;
      const cached = this.geometryCache.get(geometry);
      const version = geometry._version ?? 0;
      const vertexCount = geometry.vertexCount ?? Math.floor((geometry.attributes?.position?.data.length ?? 0) / 3);
      if (cached && cached.version === version && cached.vertexCount === vertexCount) return cached;
      const pos = geometry.attributes?.position;
      if (!pos) return null;
      const nor = geometry.attributes?.normal;
      const uv = geometry.attributes?.uv;
      const col = geometry.attributes?.color;
      const interleaved = new Float32Array(vertexCount * 11);
      for (let i = 0; i < vertexCount; i++) {
        interleaved.set([pos.data[i * 3], pos.data[i * 3 + 1], pos.data[i * 3 + 2]], i * 11);
        interleaved.set(nor ? [nor.data[i * 3], nor.data[i * 3 + 1], nor.data[i * 3 + 2]] : [0, 1, 0], i * 11 + 3);
        interleaved.set(uv ? [uv.data[i * 2], uv.data[i * 2 + 1]] : [0, 0], i * 11 + 6);
        interleaved.set(col ? [col.data[i * 3], col.data[i * 3 + 1], col.data[i * 3 + 2]] : [1, 1, 1], i * 11 + 8);
      }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
      const stride = 44;
      const attribs = [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 3, 32]];
      for (const [loc, size, offset] of attribs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
      }
      let ib = null;
      let indexCount = vertexCount;
      if (geometry.indices && geometry.indices.length) {
        const idx = geometry.indices instanceof Uint32Array ? geometry.indices : new Uint32Array(geometry.indices);
        ib = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
        indexCount = idx.length;
      }
      gl.bindVertexArray(null);
      const bounds = typeof geometry.boundingSphere === "function" ? geometry.boundingSphere() : { center: [0, 0, 0], radius: 1 };
      const entry = { vao, vb, ib, indexCount, vertexCount, version, bounds };
      this.geometryCache.set(geometry, entry);
      return entry;
    }
    instanceBuffer(item) {
      const gl = this.gl;
      const obj = item.obj;
      let entry = this.instanceCache.get(obj);
      const maxInstances = Math.max(1, obj.maxInstances ?? obj.count ?? 1);
      if (!entry || entry.capacity < maxInstances) {
        entry = { capacity: maxInstances, buffer: gl.createBuffer(), uploaded: false, uploadedCount: -1 };
        this.instanceCache.set(obj, entry);
      }
      const count = Math.min(obj.count ?? maxInstances, maxInstances);
      if (obj._needsUpload || !entry.uploaded || entry.uploadedCount !== count) {
        const canonical = convertInstancesToCanonical(obj.instanceData, count, maxInstances);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, canonical, gl.DYNAMIC_DRAW);
        entry.uploaded = true;
        entry.uploadedCount = count;
        obj._needsUpload = false;
      }
      entry.count = count;
      return entry;
    }
    bindInstanceAttribs(entry) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
      for (let i = 0; i < 4; i++) {
        const loc = 4 + i;
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, i * 16);
        gl.vertexAttribDivisor(loc, 1);
      }
    }
    unbindInstanceAttribs() {
      const gl = this.gl;
      for (let i = 0; i < 4; i++) {
        gl.disableVertexAttribArray(4 + i);
        gl.vertexAttribDivisor(4 + i, 0);
      }
    }
    imageTexture(image) {
      const gl = this.gl;
      if (!image) return this.whiteTexture;
      if (typeof WebGLTexture !== "undefined" && image instanceof WebGLTexture) return image;
      const isBitmap = typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;
      const isCanvas = typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement;
      const isImg = typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement;
      if (!isBitmap && !isCanvas && !isImg) {
        if (!this.warnedLegacy) {
          this.warnedLegacy = true;
          console.warn("PriomGL Apex 7: textura heredada no reconocida ignorada.");
        }
        return this.whiteTexture;
      }
      const cached = this.imageCache.get(image);
      if (cached) return cached;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      this.imageCache.set(image, tex);
      return tex;
    }
    render(scene, camera, particles) {
      if (!this.ready || this.failed || !this.gl) return;
      const gl = this.gl;
      const state = this.state;
      const now = performance.now();
      if (this.lastFrameTime > 0) {
        const frameMs = now - this.lastFrameTime;
        state.stats.frameMs = state.stats.frameMs > 0 ? state.stats.frameMs * 0.9 + frameMs * 0.1 : frameMs;
        state.stats.fps = state.stats.frameMs > 0 ? 1e3 / state.stats.frameMs : 0;
        if (state.dynamicResolution && this.frameIndex > 10) {
          this.governor.targetMs = 1e3 / Math.max(10, state.targetFps);
          const before = this.governor.scale;
          const after = this.governor.update(frameMs);
          if (Math.abs(after - before) > 0.02) this.resize(this.cssW, this.cssH);
        }
      }
      this.lastFrameTime = now;
      state.time += 1 / 60;
      prepareScene(scene, camera);
      const camPos = camera?.position ?? { x: 0, y: 0, z: 5 };
      if (camera && Math.abs((camera.aspect ?? 1) - this.cssW / this.cssH) > 1e-3) {
        camera.aspect = this.cssW / this.cssH;
        camera.updateProjection?.();
      }
      const { opaque, transparent } = collectScene(scene, camPos);
      const view = new Float32Array(camera.viewMatrix.e);
      const proj = new Float32Array(camera.projectionMatrix.e);
      const viewProj = mat4Multiply(proj, view);
      const invViewProj = mat4Invert(viewProj);
      const sun = scene?.sun ?? {};
      const sunDirRaw = sun.direction ?? { x: -0.5, y: -1, z: -0.35 };
      const sdl = Math.hypot(sunDirRaw.x, sunDirRaw.y, sunDirRaw.z) || 1;
      const sunDir = [sunDirRaw.x / sdl, sunDirRaw.y / sdl, sunDirRaw.z / sdl];
      const weather = weatherParams(scene);
      const sunIntensity = (sun.intensity ?? 3) * (1 - weather.cloud * 0.35);
      const sunColor = sun.color ?? { r: 1, g: 0.95, b: 0.88 };
      const fog = scene?.fogColor ?? { r: 0.7, g: 0.68, b: 0.64 };
      const ambient = scene?.ambientColor ?? { r: 0.28, g: 0.4, b: 0.6 };
      const background = scene?.background ?? { r: 0.14, g: 0.36, b: 0.76 };
      const fogDensity = (scene?.fogDensity ?? 55e-5) * (1 + weather.rain * 1.5);
      const windStrength = scene?.windStrength ?? (scene?.wind ? 1 : 0.35);
      const windDirRaw = scene?.wind ?? { x: 1, y: 0, z: 0.3 };
      const wdl = Math.hypot(windDirRaw.x, windDirRaw.y, windDirRaw.z) || 1;
      const tonemapInShader = this.hdrFloat ? 0 : 1;
      const tonemapMode = state.useNeuralTonemap || state.tonemap === "agx" ? 0 : 1;
      const cascades = computeCascades(scene, camera, view, proj, state.shadowCascadeScale * 1.15, 2);
      const lightVP = wgpuToGlClip(cascades[1]?.vp ?? cascades[0].vp);
      let drawCalls = 0;
      let triangles = 0;
      const instanceEntries = /* @__PURE__ */ new Map();
      for (const item of [...opaque, ...transparent]) if (item.instanced) instanceEntries.set(item, this.instanceBuffer(item));
      const drawItem = (item, mode) => {
        const geo = this.geometryBuffers(item.geometry);
        if (!geo) return;
        const entry = item.instanced ? instanceEntries.get(item) : null;
        gl.bindVertexArray(geo.vao);
        if (entry) this.bindInstanceAttribs(entry);
        const prog = mode === "mesh" ? this.programs.mesh : this.programs.depth;
        const mw = item.obj.matrixWorld?.e ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
        this.setU(prog, "uModel", (loc) => gl.uniformMatrix4fv(loc, false, mw));
        this.setU(prog, "uInstanced", (loc) => gl.uniform1f(loc, entry ? 1 : 0));
        if (mode === "depth") {
          const mat = item.material;
          this.setU(prog, "uFlags", (loc) => gl.uniform4f(loc, shaderType(mat), familyIndex(mat), mat.detailScale ?? 1, mat.normalStrength ?? 1));
          this.setU(prog, "uExtra", (loc) => gl.uniform2f(loc, mat.alphaTest ?? 0, mat.translucency ?? 0));
        }
        if (mode === "mesh") {
          const mat = item.material;
          const albedo = mat.albedo ?? { r: 1, g: 1, b: 1 };
          this.setU(prog, "uAlbedo", (loc) => gl.uniform4f(loc, albedo.r, albedo.g, albedo.b, mat.opacity ?? 1));
          this.setU(prog, "uPbr", (loc) => gl.uniform4f(loc, mat.metallic ?? 0, mat.roughness ?? 0.7, mat.ao ?? 1, mat.clearcoat ?? 0));
          this.setU(prog, "uPbr2", (loc) => gl.uniform4f(loc, mat.clearcoatRoughness ?? 0.1, mat.sheen ?? 0, mat.subsurface ?? 0, mat.transmission ?? 0));
          const em = mat.emissive ?? { r: 0, g: 0, b: 0 };
          this.setU(prog, "uEmissive", (loc) => gl.uniform4f(loc, em.r, em.g, em.b, mat.emissiveIntensity ?? 1));
          const sc = mat.sheenColor ?? { r: 1, g: 1, b: 1 };
          this.setU(prog, "uSheenColor", (loc) => gl.uniform3f(loc, sc.r, sc.g, sc.b));
          this.setU(prog, "uFlags", (loc) => gl.uniform4f(loc, shaderType(mat), familyIndex(mat), mat.detailScale ?? 1, mat.normalStrength ?? 1));
          this.setU(prog, "uFlags2", (loc) => gl.uniform4f(loc, mat.vertexColors === false ? 0 : 1, mat.windStrength ?? 0, entry ? 1 : 0, 1));
          this.setU(prog, "uExtra", (loc) => gl.uniform2f(loc, mat.alphaTest ?? 0, mat.translucency ?? 0));
          this.setU(prog, "uMaterialWind", (loc) => gl.uniform1f(loc, mat.windStrength ?? 0));
          gl.activeTexture(gl.TEXTURE3);
          gl.bindTexture(gl.TEXTURE_2D, this.imageTexture(mat.albedoMap));
          gl.activeTexture(gl.TEXTURE4);
          gl.bindTexture(gl.TEXTURE_2D, this.imageTexture(mat.normalMap));
          const side = mat.side ?? "front";
          if (side === "double") gl.disable(gl.CULL_FACE);
          else {
            gl.enable(gl.CULL_FACE);
            gl.cullFace(side === "back" ? gl.FRONT : gl.BACK);
          }
        }
        const instanceCount = entry ? entry.count : 1;
        if (geo.ib) {
          if (entry) gl.drawElementsInstanced(gl.TRIANGLES, geo.indexCount, gl.UNSIGNED_INT, 0, instanceCount);
          else gl.drawElements(gl.TRIANGLES, geo.indexCount, gl.UNSIGNED_INT, 0);
        } else {
          if (entry) gl.drawArraysInstanced(gl.TRIANGLES, 0, geo.vertexCount, instanceCount);
          else gl.drawArrays(gl.TRIANGLES, 0, geo.vertexCount);
        }
        if (entry) this.unbindInstanceAttribs();
        gl.bindVertexArray(null);
        if (mode === "mesh") {
          drawCalls++;
          triangles += geo.indexCount / 3 * instanceCount;
        }
      };
      if (sun.castShadow !== false) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
        gl.viewport(0, 0, this.shadowSize, this.shadowSize);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.BLEND);
        gl.clearDepth(1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        const prog = this.programs.depth;
        gl.useProgram(prog.program);
        this.setU(prog, "uLightVP", (loc) => gl.uniformMatrix4fv(loc, false, lightVP));
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyTexture);
        this.setU(prog, "uFamilyTex", (loc) => gl.uniform1i(loc, 0));
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(2, 4);
        gl.disable(gl.CULL_FACE);
        for (const item of opaque) if (item.obj.castShadow !== false) drawItem(item, "depth");
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      const t = this.targets;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.main.fbo);
      gl.viewport(0, 0, this.internalW, this.internalH);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clearColor(fog.r, fog.g, fog.b, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const mesh = this.programs.mesh;
      gl.useProgram(mesh.program);
      this.setU(mesh, "uViewProj", (loc) => gl.uniformMatrix4fv(loc, false, viewProj));
      this.setU(mesh, "uView", (loc) => gl.uniformMatrix4fv(loc, false, view));
      this.setU(mesh, "uLightVP", (loc) => gl.uniformMatrix4fv(loc, false, lightVP));
      this.setU(mesh, "uCamPos", (loc) => gl.uniform3f(loc, camPos.x, camPos.y, camPos.z));
      this.setU(mesh, "uTime", (loc) => gl.uniform1f(loc, state.time));
      this.setU(mesh, "uSunDir", (loc) => gl.uniform3f(loc, sunDir[0], sunDir[1], sunDir[2]));
      this.setU(mesh, "uSunColor", (loc) => gl.uniform3f(loc, sunColor.r, sunColor.g, sunColor.b));
      this.setU(mesh, "uSunIntensity", (loc) => gl.uniform1f(loc, sunIntensity));
      this.setU(mesh, "uAmbient", (loc) => gl.uniform3f(loc, ambient.r, ambient.g, ambient.b));
      this.setU(mesh, "uAmbientIntensity", (loc) => gl.uniform1f(loc, (scene?.ambientIntensity ?? 0.5) * (scene?.environmentIntensity ?? 1)));
      this.setU(mesh, "uFogColor", (loc) => gl.uniform3f(loc, fog.r, fog.g, fog.b));
      this.setU(mesh, "uFogDensity", (loc) => gl.uniform1f(loc, fogDensity));
      this.setU(mesh, "uSkyColor", (loc) => gl.uniform3f(loc, background.r, background.g, background.b));
      this.setU(mesh, "uWaterLevel", (loc) => gl.uniform1f(loc, scene?.waterLevel ?? 0));
      this.setU(mesh, "uWindStrength", (loc) => gl.uniform1f(loc, windStrength));
      this.setU(mesh, "uWindDir", (loc) => gl.uniform3f(loc, windDirRaw.x / wdl, windDirRaw.y / wdl, windDirRaw.z / wdl));
      this.setU(mesh, "uShadowEnabled", (loc) => gl.uniform1f(loc, sun.castShadow === false ? 0 : 1));
      this.setU(mesh, "uTonemapInShader", (loc) => gl.uniform1f(loc, tonemapInShader));
      this.setU(mesh, "uTonemapMode", (loc) => gl.uniform1f(loc, tonemapMode));
      this.setU(mesh, "uExposure", (loc) => gl.uniform1f(loc, state.exposure));
      const env = scene?.environment ?? null;
      if (env?.url && env.url !== this.envLoadedUrl) void this.loadEnvironment(env.url);
      const sunAz = Math.atan2(-sunDir[0], -sunDir[2]);
      const envRot = env ? sunAz - (env.sunAzimuth ?? 0) + (env.rotation ?? 0) : 0;
      const envStrength = env && this.envReady ? env.strength ?? 1 : 0;
      const setEnv = (prog) => {
        this.setU(prog, "uEnvParams", (loc) => gl.uniform4f(
          loc,
          envRot,
          envStrength,
          env?.sh ? env.strength ?? 1 : 0,
          envStrength
        ));
        this.setU(prog, "uEnvTex", (loc) => gl.uniform1i(loc, 5));
        if (env?.sh) env.sh.slice(0, 9).forEach((c, i) => this.setU(prog, `uSh[${i}]`, (loc) => gl.uniform3f(loc, c[0] ?? 0, c[1] ?? 0, c[2] ?? 0)));
      };
      setEnv(mesh);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.envTexture);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyTexture);
      this.setU(mesh, "uFamilyTex", (loc) => gl.uniform1i(loc, 0));
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.familyNRTexture);
      this.setU(mesh, "uFamilyNR", (loc) => gl.uniform1i(loc, 2));
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture);
      this.setU(mesh, "uShadowTex", (loc) => gl.uniform1i(loc, 1));
      this.setU(mesh, "uAlbedoTex", (loc) => gl.uniform1i(loc, 3));
      this.setU(mesh, "uNormalTex", (loc) => gl.uniform1i(loc, 4));
      const pointLights = (scene?.pointLights ?? []).slice(0, MAX_LIGHTS_GL);
      this.setU(mesh, "uLightCount", (loc) => gl.uniform1i(loc, pointLights.length));
      pointLights.forEach((l, i) => {
        this.setU(mesh, `uLightPos[${i}]`, (loc) => gl.uniform4f(loc, l.position.x, l.position.y, l.position.z, l.radius ?? 10));
        this.setU(mesh, `uLightColor[${i}]`, (loc) => gl.uniform4f(loc, l.color.r, l.color.g, l.color.b, l.intensity ?? 1));
      });
      for (const item of opaque) drawItem(item, "mesh");
      gl.depthMask(false);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      const sky = this.programs.sky;
      gl.useProgram(sky.program);
      this.setU(sky, "uInvViewProj", (loc) => gl.uniformMatrix4fv(loc, false, invViewProj));
      this.setU(sky, "uCamPos", (loc) => gl.uniform3f(loc, camPos.x, camPos.y, camPos.z));
      this.setU(sky, "uTime", (loc) => gl.uniform1f(loc, state.time));
      this.setU(sky, "uSunDir", (loc) => gl.uniform3f(loc, sunDir[0], sunDir[1], sunDir[2]));
      this.setU(sky, "uSunColor", (loc) => gl.uniform3f(loc, sunColor.r, sunColor.g, sunColor.b));
      this.setU(sky, "uSunIntensity", (loc) => gl.uniform1f(loc, sunIntensity));
      this.setU(sky, "uFogColor", (loc) => gl.uniform3f(loc, fog.r, fog.g, fog.b));
      this.setU(sky, "uSkyColor", (loc) => gl.uniform3f(loc, background.r, background.g, background.b));
      this.setU(sky, "uCloudCover", (loc) => gl.uniform1f(loc, weather.cloud));
      this.setU(sky, "uTonemapInShader", (loc) => gl.uniform1f(loc, tonemapInShader));
      this.setU(sky, "uTonemapMode", (loc) => gl.uniform1f(loc, tonemapMode));
      this.setU(sky, "uExposure", (loc) => gl.uniform1f(loc, state.exposure));
      setEnv(sky);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.envTexture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drawCalls++;
      gl.depthFunc(gl.LESS);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(mesh.program);
      for (const item of transparent) drawItem(item, "mesh");
      this.drawParticles(particles, viewProj, view, tonemapInShader);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      let aoTex = t.aoBlur.tex;
      const aiActive = state.ssaoEnabled && state.aiEnabled && !!state.aiPlan;
      if (aiActive) {
        this.uploadAIPlan();
        gl.disable(gl.DEPTH_TEST);
        const aoProg = this.programs.stochAO;
        gl.useProgram(aoProg.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.ao.fbo);
        gl.viewport(0, 0, t.ao.width, t.ao.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t.depthTex);
        this.setU(aoProg, "uDepth", (loc) => gl.uniform1i(loc, 0));
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.aiPlanTex);
        this.setU(aoProg, "uPlan", (loc) => gl.uniform1i(loc, 1));
        this.setU(aoProg, "uInvViewProj", (loc) => gl.uniformMatrix4fv(loc, false, invViewProj));
        this.setU(aoProg, "uView", (loc) => gl.uniformMatrix4fv(loc, false, view));
        this.setU(aoProg, "uViewProj", (loc) => gl.uniformMatrix4fv(loc, false, viewProj));
        this.setU(aoProg, "uCamPos", (loc) => gl.uniform3f(loc, camera.position.x, camera.position.y, camera.position.z));
        this.setU(aoProg, "uFrame", (loc) => gl.uniform1f(loc, this.frameIndex % 64));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (state.aiDenoise) {
          const dn = this.programs.adanDenoise;
          gl.useProgram(dn.program);
          gl.bindFramebuffer(gl.FRAMEBUFFER, t.aoBlur.fbo);
          gl.viewport(0, 0, t.aoBlur.width, t.aoBlur.height);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, t.ao.tex);
          this.setU(dn, "uTex", (loc) => gl.uniform1i(loc, 0));
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, t.depthTex);
          this.setU(dn, "uDepth", (loc) => gl.uniform1i(loc, 1));
          this.setU(dn, "uTexel", (loc) => gl.uniform2f(loc, 1 / t.ao.width, 1 / t.ao.height));
          this.setU(dn, "uStrength", (loc) => gl.uniform1f(loc, 0.9));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else aoTex = t.ao.tex;
      }
      let bloomTex = t.bloomB.tex;
      if (state.bloomEnabled && this.hdrFloat) {
        const blur = this.programs.blur;
        gl.useProgram(blur.program);
        gl.disable(gl.DEPTH_TEST);
        const pass = (src, dst, threshold) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
          gl.viewport(0, 0, dst.width, dst.height);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, src.tex ?? src);
          this.setU(blur, "uTex", (loc) => gl.uniform1i(loc, 0));
          this.setU(blur, "uTexel", (loc) => gl.uniform2f(loc, 1 / (src.width ?? this.internalW), 1 / (src.height ?? this.internalH)));
          this.setU(blur, "uThreshold", (loc) => gl.uniform1f(loc, threshold));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        pass(t.main, t.bloomA, 1);
        pass(t.bloomA, t.bloomB, 0);
        pass(t.bloomB, t.bloomA, 0);
        bloomTex = t.bloomA.tex;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.disable(gl.DEPTH_TEST);
      const comp = this.programs.composite;
      gl.useProgram(comp.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.main.tex);
      this.setU(comp, "uTex", (loc) => gl.uniform1i(loc, 0));
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bloomTex);
      this.setU(comp, "uBloom", (loc) => gl.uniform1i(loc, 1));
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, aoTex);
      this.setU(comp, "uAO", (loc) => gl.uniform1i(loc, 2));
      this.setU(comp, "uAOStrength", (loc) => gl.uniform1f(loc, aiActive ? state.aoStrength : 0));
      this.setU(comp, "uTexel", (loc) => gl.uniform2f(loc, 1 / this.internalW, 1 / this.internalH));
      this.setU(comp, "uExposure", (loc) => gl.uniform1f(loc, state.exposure));
      this.setU(comp, "uBloomStrength", (loc) => gl.uniform1f(loc, state.bloomEnabled && this.hdrFloat ? state.bloomStrength : 0));
      this.setU(comp, "uTonemap", (loc) => gl.uniform1f(loc, this.hdrFloat ? 1 : 0));
      this.setU(comp, "uTonemapMode", (loc) => gl.uniform1f(loc, tonemapMode));
      this.setU(comp, "uContrast", (loc) => gl.uniform1f(loc, state.contrast));
      this.setU(comp, "uTemperature", (loc) => gl.uniform1f(loc, state.temperature));
      this.setU(comp, "uTint", (loc) => gl.uniform1f(loc, state.tint));
      this.setU(comp, "uGamma", (loc) => gl.uniform1f(loc, state.gamma));
      this.setU(comp, "uVignette", (loc) => gl.uniform1f(loc, state.vignette));
      this.setU(comp, "uSaturation", (loc) => gl.uniform1f(loc, state.saturation));
      this.setU(comp, "uFxaa", (loc) => gl.uniform1f(loc, 1));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.frameIndex++;
      state.stats.drawCalls = drawCalls;
      state.stats.triangles = Math.round(triangles);
    }
    uploadAIPlan() {
      const plan = this.state.aiPlan;
      if (!plan || plan.version === this.aiPlanVersion) return;
      const gl = this.gl;
      if (!this.aiPlanTex) this.aiPlanTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.aiPlanTex);
      const data = new Uint8Array(plan.width * plan.height);
      for (let i = 0; i < data.length; i++) data[i] = Math.round(Math.min(14, plan.extra[i]) / 14 * 255);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, plan.width, plan.height, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.aiPlanVersion = plan.version;
    }
    async readPreviewLuminance(w = 160, h = 90) {
      const gl = this.gl;
      if (!gl || !this.targets?.main) return null;
      const srcW = this.internalW, srcH = this.internalH;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets.main.fbo);
      let lumAt;
      if (this.hdrFloat) {
        const px = new Uint16Array(srcW * srcH * 4);
        gl.readPixels(0, 0, srcW, srcH, gl.RGBA, gl.HALF_FLOAT, px);
        const half = (bits) => {
          const sign = bits >> 15 & 1, exp = bits >> 10 & 31, frac = bits & 1023;
          if (exp === 0) return (sign ? -1 : 1) * frac / 1024 * Math.pow(2, -14);
          if (exp === 31) return frac ? 0 : (sign ? -1 : 1) * 65504;
          return (sign ? -1 : 1) * (1 + frac / 1024) * Math.pow(2, exp - 15);
        };
        lumAt = (x, y) => {
          const o = (y * srcW + x) * 4;
          return 0.2126 * half(px[o]) + 0.7152 * half(px[o + 1]) + 0.0722 * half(px[o + 2]);
        };
      } else {
        const px = new Uint8Array(srcW * srcH * 4);
        gl.readPixels(0, 0, srcW, srcH, gl.RGBA, gl.UNSIGNED_BYTE, px);
        lumAt = (x, y) => {
          const o = (y * srcW + x) * 4;
          return (0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2]) / 255;
        };
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const out = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        const sy = Math.min(srcH - 1, Math.floor((1 - (y + 0.5) / h) * srcH));
        for (let x = 0; x < w; x++) {
          const sx = Math.min(srcW - 1, Math.floor((x + 0.5) / w * srcW));
          const lum = Math.max(0, lumAt(sx, sy));
          out[y * w + x] = lum / (1 + lum);
        }
      }
      return out;
    }
    drawParticles(particles, viewProj, view, tonemapInShader) {
      const gl = this.gl;
      const total = particles.reduce((s, p) => s + p.count, 0);
      if (!total) return;
      if (!this.particleVao) {
        this.particleVao = gl.createVertexArray();
        this.particleBuffer = gl.createBuffer();
      }
      const data = new Float32Array(total * 6);
      let offset = 0;
      for (const p of particles) {
        for (let i = 0; i < p.count; i++) {
          const s = i * 5, d = (offset + i) * 6;
          data[d] = p.data[s];
          data[d + 1] = p.data[s + 1];
          data[d + 2] = p.data[s + 2];
          data[d + 3] = p.data[s + 3];
          data[d + 4] = p.data[s + 4];
          data[d + 5] = i * 2654435761 % 1e3 / 1e3;
        }
        p._offset = offset;
        offset += p.count;
      }
      gl.bindVertexArray(this.particleVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
      gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
      gl.vertexAttribDivisor(1, 1);
      const prog = this.programs.particle;
      gl.useProgram(prog.program);
      this.setU(prog, "uViewProj", (loc) => gl.uniformMatrix4fv(loc, false, viewProj));
      this.setU(prog, "uView", (loc) => gl.uniformMatrix4fv(loc, false, view));
      this.setU(prog, "uScale", (loc) => gl.uniform1f(loc, 1));
      this.setU(prog, "uTime", (loc) => gl.uniform1f(loc, this.state.time));
      this.setU(prog, "uTonemapInShader", (loc) => gl.uniform1f(loc, tonemapInShader));
      this.setU(prog, "uTonemapMode", (loc) => gl.uniform1f(loc, this.state.useNeuralTonemap || this.state.tonemap === "agx" ? 0 : 1));
      this.setU(prog, "uExposure", (loc) => gl.uniform1f(loc, this.state.exposure));
      gl.disable(gl.CULL_FACE);
      for (const p of particles) {
        if (p.blendMode === "additive") gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this.setU(prog, "uColor", (loc) => gl.uniform4f(loc, p.color[0], p.color[1], p.color[2], p.color[3] ?? 1));
        this.setU(prog, "uColorEnd", (loc) => gl.uniform4f(loc, p.colorEnd[0], p.colorEnd[1], p.colorEnd[2], p.colorEnd[3] ?? 0));
        this.setU(prog, "uIntensity", (loc) => gl.uniform1f(loc, p.intensity));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.count);
      }
      gl.vertexAttribDivisor(0, 0);
      gl.vertexAttribDivisor(1, 0);
      gl.bindVertexArray(null);
    }
    getDiagnostics() {
      const gl = this.gl;
      return {
        backend: "webgl2",
        ready: this.ready,
        failed: this.failed,
        failureReason: this.failureReason,
        hdrFloat: this.hdrFloat,
        renderer: gl ? gl.getParameter(gl.RENDERER) : null,
        version: gl ? gl.getParameter(gl.VERSION) : null,
        internalResolution: [this.internalW, this.internalH],
        dynamicScale: this.state.dynamicScale,
        gpuCulling: false,
        materialReady: this.state.materialReady,
        shadowSize: this.shadowSize,
        pointLightsMax: MAX_LIGHTS_GL,
        errors: [...this.state.errors],
        passTimesMs: {},
        drawCalls: this.state.stats.drawCalls,
        triangles: this.state.stats.triangles,
        fps: Math.round(this.state.stats.fps)
      };
    }
    dispose() {
      const ext = this.gl?.getExtension("WEBGL_lose_context");
      ext?.loseContext();
      this.ready = false;
    }
  };
  function wgpuToGlClip(e) {
    const o = new Float32Array(e);
    o[2] = 2 * e[2] - e[3];
    o[6] = 2 * e[6] - e[7];
    o[10] = 2 * e[10] - e[11];
    o[14] = 2 * e[14] - e[15];
    return o;
  }

  // src/renderer/index.ts
  var RendererFacade = class {
    canvas;
    state = new SharedState();
    opts;
    backendImpl = null;
    particleSystems = /* @__PURE__ */ new Set();
    queuedParticles = [];
    cssW = 0;
    cssH = 0;
    reinitAttempts = 0;
    ready = false;
    failed = false;
    failureReason = "";
    readyPromise;
    materialReadyPromise = Promise.resolve(false);
    assetGL = null;
    waterGeo;
    isWebGPU = false;
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.opts = opts;
      this.state.applyOptions(opts);
      this.cssW = canvas.clientWidth || canvas.width || 1280;
      this.cssH = canvas.clientHeight || canvas.height || 720;
      try {
        const assetCanvas = document.createElement("canvas");
        assetCanvas.width = 4;
        assetCanvas.height = 4;
        this.assetGL = assetCanvas.getContext("webgl2");
      } catch {
        this.assetGL = null;
      }
      this.waterGeo = Primitives.plane(1400, 1400, 1, 1);
      this.readyPromise = this.initBackend();
    }
    async initBackend() {
      const kinds = this.preferredBackends();
      let lastReason = "";
      for (const kind of kinds) {
        const backend = kind === "webgpu" ? new WebGPUBackend(this.canvas, this.state, this.opts, this.hooks()) : new WebGL2Backend(this.canvas, this.state, this.opts, this.hooks());
        const ok = await backend.init();
        if (ok) {
          this.backendImpl = backend;
          this.isWebGPU = kind === "webgpu";
          this.ready = true;
          this.failed = false;
          this.failureReason = "";
          this.materialReadyPromise = backend.materialReadyPromise;
          backend.resize(this.cssW, this.cssH);
          return true;
        }
        lastReason = backend.failureReason || `${kind} no disponible`;
        if (kind === "webgpu" && kinds.length > 1 && this.canvas.__apexContextLocked) break;
      }
      this.failed = true;
      this.failureReason = lastReason;
      this.ready = false;
      return false;
    }
    hooks() {
      return {
        onError: (msg) => {
          this.failed = true;
          this.failureReason = msg;
          this.ready = false;
        },
        onLost: (reason) => {
          if (this.reinitAttempts < 1) {
            this.reinitAttempts++;
            this.ready = false;
            this.backendImpl = null;
            this.readyPromise = this.initBackend().then((ok) => {
              if (!ok) {
                this.failed = true;
                this.failureReason = reason;
              }
              return ok;
            });
          } else {
            this.failed = true;
            this.failureReason = reason;
            this.ready = false;
          }
        }
      };
    }
    get backend() {
      return this.backendImpl?.backend ?? (this.failed ? "failed" : "initializing");
    }
    get stats() {
      return this.state.stats;
    }
    get exposure() {
      return this.state.exposure;
    }
    set exposure(v) {
      this.state.exposure = v;
    }
    get time() {
      return this.state.time;
    }
    set time(v) {
      this.state.time = v;
    }
    get pixelRatio() {
      return this.state.pixelRatio;
    }
    get maxPixelRatio() {
      return this.state.maxPixelRatio;
    }
    set maxPixelRatio(v) {
      this.state.maxPixelRatio = v;
      this.resize();
    }
    get ssaoEnabled() {
      return this.state.ssaoEnabled;
    }
    set ssaoEnabled(v) {
      this.state.ssaoEnabled = v;
    }
    get bloomEnabled() {
      return this.state.bloomEnabled;
    }
    set bloomEnabled(v) {
      this.state.bloomEnabled = v;
    }
    get godRaysEnabled() {
      return this.state.godRaysEnabled;
    }
    set godRaysEnabled(v) {
      this.state.godRaysEnabled = v;
    }
    get useNeuralTonemap() {
      return this.state.useNeuralTonemap;
    }
    set useNeuralTonemap(v) {
      this.state.useNeuralTonemap = v;
      if (v) this.state.tonemap = "agx";
    }
    get tonemap() {
      return this.state.tonemap;
    }
    set tonemap(v) {
      this.state.tonemap = v;
    }
    get gpuCullingEnabled() {
      return this.state.gpuCullingEnabled;
    }
    set gpuCullingEnabled(v) {
      this.state.gpuCullingEnabled = v;
    }
    setGPUCulling(v) {
      this.state.gpuCullingEnabled = v;
    }
    get shadowCascadeScale() {
      return this.state.shadowCascadeScale;
    }
    set shadowCascadeScale(v) {
      this.state.shadowCascadeScale = v;
    }
    get isMobile() {
      return this.state.isMobile;
    }
    get tier() {
      return this.state.tier;
    }
    get quality() {
      return this.state.quality;
    }
    /** Preset de calidad activo (presupuestos de follaje/triángulos Apex 10). */
    get qualityPreset() {
      return this.state.preset();
    }
    get width() {
      return this.cssW;
    }
    get height() {
      return this.cssH;
    }
    get dynamicScale() {
      return this.state.dynamicScale;
    }
    /** Apex 10: objetivo de fps del gobernador de resolución. */
    get targetFps() {
      return this.state.targetFps;
    }
    set targetFps(v) {
      this.state.targetFps = Math.max(10, Math.min(240, v));
    }
    /** Apex 10: escala externa (gobernador Trinity) 0.5..1. */
    setQualityScale(v) {
      const next = Math.max(0.5, Math.min(1, v));
      if (Math.abs(next - this.state.externalScale) > 0.01) {
        this.state.externalScale = next;
        this.backendImpl?.resize(this.cssW, this.cssH);
      }
    }
    get grain() {
      return this.state.grain;
    }
    set grain(v) {
      this.state.grain = Math.max(0, Math.min(0.15, v));
    }
    get materialReady() {
      return this.state.materialReady;
    }
    get taaEnabled() {
      return this.state.taaEnabled;
    }
    set taaEnabled(v) {
      this.state.taaEnabled = v;
    }
    get autoExposure() {
      return this.state.autoExposure;
    }
    set autoExposure(v) {
      this.state.autoExposure = v;
    }
    get dynamicResolution() {
      return this.state.dynamicResolution;
    }
    set dynamicResolution(v) {
      this.state.dynamicResolution = v;
    }
    get vignette() {
      return this.state.vignette;
    }
    set vignette(v) {
      this.state.vignette = v;
    }
    get saturation() {
      return this.state.saturation;
    }
    set saturation(v) {
      this.state.saturation = v;
    }
    get aiEnabled() {
      return this.state.aiEnabled;
    }
    set aiEnabled(v) {
      this.state.aiEnabled = v;
    }
    get aiDenoise() {
      return this.state.aiDenoise;
    }
    set aiDenoise(v) {
      this.state.aiDenoise = v;
    }
    aiPlanVersion = 0;
    /** Plan Trinity (Abel): muestras extra por píxel a media resolución. */
    setAIPlan(extra, width, height) {
      this.state.aiPlan = { extra, width, height, version: ++this.aiPlanVersion };
    }
    /** Luminancia preview del frame anterior para Caine/Abel/Adán. */
    async readPreviewLuminance(w = 160, h = 90) {
      const b = this.backendImpl;
      return b?.readPreviewLuminance ? b.readPreviewLuminance(w, h) : null;
    }
    _registerParticleSystem(ps) {
      this.particleSystems.add(ps);
    }
    _queueParticles(data) {
      this.queuedParticles.push(...data);
    }
    /** Espera a que la GPU termine el trabajo enviado (WebGPU; en WebGL2 resuelve ya). */
    async whenIdle() {
      await this.backendImpl?.whenIdle?.();
    }
    render(scene, camera) {
      if (!this.backendImpl || !this.ready) return;
      const particles = [...this.queuedParticles];
      this.queuedParticles = [];
      for (const ps of this.particleSystems) particles.push(...ps.collect());
      this.backendImpl.render(scene, camera, particles);
    }
    resize() {
      const w = this.canvas.clientWidth || this.cssW;
      const h = this.canvas.clientHeight || this.cssH;
      this.cssW = w;
      this.cssH = h;
      this.backendImpl?.resize(w, h);
    }
    setSize(w, h) {
      this.cssW = w;
      this.cssH = h;
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.backendImpl?.resize(w, h);
    }
    getDiagnostics() {
      const base = this.backendImpl?.getDiagnostics() ?? {
        backend: this.backend,
        ready: this.ready,
        failed: this.failed,
        failureReason: this.failureReason,
        errors: [...this.state.errors]
      };
      return {
        ...base,
        isWebGPU: this.isWebGPU,
        quality: this.state.quality,
        dynamicScale: this.state.dynamicScale,
        gpuCulling: this.state.gpuCullingEnabled && this.isWebGPU,
        materialReady: this.state.materialReady,
        drawCalls: this.state.stats.drawCalls,
        triangles: this.state.stats.triangles,
        passTimesMs: { ...this.state.passTimes }
      };
    }
    dispose() {
      this.backendImpl?.dispose();
      this.backendImpl = null;
      this.ready = false;
    }
  };
  var PriomRenderer = class extends RendererFacade {
    preferredBackends() {
      if (this.opts.backend === "webgl2") return ["webgl2"];
      if (this.opts.backend === "webgpu") return ["webgpu"];
      return ["webgpu", "webgl2"];
    }
  };
  var WebGPURenderer = class extends RendererFacade {
    constructor(canvas, opts = {}) {
      super(canvas, opts);
      this.isWebGPU = true;
    }
    preferredBackends() {
      return ["webgpu"];
    }
  };
  var WebGL2Renderer = class extends RendererFacade {
    preferredBackends() {
      return ["webgl2"];
    }
  };
  function createRenderer(canvas, opts = {}) {
    return new PriomRenderer(canvas, opts);
  }
  function registerGlobal() {
    const g = globalThis;
    const api = {
      Geometry,
      Primitives,
      Material,
      AdvancedMaterial,
      AdvancedMaterials,
      Object3D,
      Mesh,
      InstancedMesh,
      GeometryMerger,
      PerspectiveCamera,
      DirectionalLight,
      Scene,
      PriomRenderer,
      WebGPURenderer,
      WebGL2Renderer,
      MaterialLibrary,
      ParticleSystem,
      ParticleEmitter,
      createRenderer,
      version: "10.0.0"
    };
    g.PriomGL = Object.assign(g.PriomGL ?? {}, api);
    return api;
  }

  // src/ai/mlp.ts
  var Rng = class {
    state;
    constructor(seed) {
      this.state = (seed >>> 0) % 2147483648;
      for (let i = 0; i < 8; i++) this.next();
    }
    next() {
      this.state = (this.state * 1103515245 + 12345) % 2147483648;
      return this.state / 2147483648;
    }
    range(lo, hi) {
      return lo + (hi - lo) * this.next();
    }
  };
  var sigmoid = (z) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  var MLP = class _MLP {
    sizes;
    weights = [];
    biases = [];
    sigmoidOut;
    constructor(sizes, seed = 1, sigmoidOut = true) {
      this.sizes = sizes;
      this.sigmoidOut = sigmoidOut;
      const rng = new Rng(seed);
      for (let l = 0; l < sizes.length - 1; l++) {
        const fanIn = sizes[l], n = sizes[l + 1] * fanIn;
        const w = new Float64Array(n), s = Math.sqrt(2 / fanIn);
        for (let i = 0; i < n; i++) w[i] = (rng.next() - 0.5) * 2 * s;
        this.weights.push(w);
        this.biases.push(new Float64Array(sizes[l + 1]));
      }
    }
    static fromFlat(sizes, flat, sigmoidOut = true) {
      const m = new _MLP(sizes, 1, sigmoidOut);
      let o = 0;
      for (let l = 0; l < sizes.length - 1; l++) {
        m.weights[l].set(Array.from(flat).slice(o, o + m.weights[l].length));
        o += m.weights[l].length;
        m.biases[l].set(Array.from(flat).slice(o, o + m.biases[l].length));
        o += m.biases[l].length;
      }
      return m;
    }
    toFlat() {
      const out = [];
      for (let l = 0; l < this.weights.length; l++) {
        out.push(...this.weights[l], ...this.biases[l]);
      }
      return out;
    }
    forward(x) {
      const zs = [], as = [Float64Array.from(x)];
      let a = as[0];
      for (let l = 0; l < this.weights.length; l++) {
        const rows = this.sizes[l + 1], cols = this.sizes[l];
        const z = new Float64Array(rows);
        for (let i = 0; i < rows; i++) {
          let s = this.biases[l][i];
          for (let j = 0; j < cols; j++) s += this.weights[l][i * cols + j] * a[j];
          z[i] = s;
        }
        zs.push(z);
        const last = l === this.weights.length - 1;
        a = last ? Float64Array.from(z, (v) => this.sigmoidOut ? sigmoid(v) : v) : Float64Array.from(z, (v) => Math.max(0, v));
        as.push(a);
      }
      return { zs, as, out: a[0] };
    }
    predict(x) {
      return this.forward(x).out;
    }
    loss(data) {
      let s = 0;
      for (const d of data) {
        const e = this.predict(d.x) - d.y;
        s += e * e;
      }
      return data.length ? s / data.length : 0;
    }
    train(data, epochs = 120, batch = 64, lr = 2e-3, seed = 17) {
      if (!data.length) throw new Error("Dataset vac\xEDo");
      const L = this.weights.length;
      const mw = this.weights.map((w) => new Float64Array(w.length));
      const vw = this.weights.map((w) => new Float64Array(w.length));
      const mb = this.biases.map((b) => new Float64Array(b.length));
      const vb = this.biases.map((b) => new Float64Array(b.length));
      const rng = new Rng(seed);
      const order = data.map((_, i) => i);
      let t = 0, last = 0;
      for (let ep = 0; ep < epochs; ep++) {
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(rng.next() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
        let loss = 0;
        for (let start = 0; start < order.length; start += batch) {
          const idx = order.slice(start, start + batch);
          const gw = this.weights.map((w) => new Float64Array(w.length));
          const gb = this.biases.map((b) => new Float64Array(b.length));
          for (const k of idx) {
            const d = data[k], { zs, as, out } = this.forward(d.x);
            const e = out - d.y;
            loss += e * e;
            let delta = new Float64Array([2 * e * (this.sigmoidOut ? out * (1 - out) : 1)]);
            for (let l = L - 1; l >= 0; l--) {
              const rows = this.sizes[l + 1], cols = this.sizes[l];
              for (let i = 0; i < rows; i++) {
                gb[l][i] += delta[i];
                for (let j = 0; j < cols; j++) gw[l][i * cols + j] += delta[i] * as[l][j];
              }
              if (l > 0) {
                const nd = new Float64Array(cols);
                for (let j = 0; j < cols; j++) {
                  let s = 0;
                  for (let i = 0; i < rows; i++) s += delta[i] * this.weights[l][i * cols + j];
                  nd[j] = zs[l - 1][j] > 0 ? s : 0;
                }
                delta = nd;
              }
            }
          }
          t++;
          const c1 = 1 - Math.pow(0.9, t), c2 = 1 - Math.pow(0.999, t), inv = 1 / idx.length;
          const upd = (p, g, m, v) => {
            for (let i = 0; i < p.length; i++) {
              const gi = g[i] * inv;
              m[i] = 0.9 * m[i] + 0.1 * gi;
              v[i] = 0.999 * v[i] + 1e-3 * gi * gi;
              p[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8);
            }
          };
          for (let l = 0; l < L; l++) {
            upd(this.weights[l], gw[l], mw[l], vw[l]);
            upd(this.biases[l], gb[l], mb[l], vb[l]);
          }
        }
        last = loss / data.length;
      }
      return last;
    }
  };
  var clamp01 = (v) => Math.max(0, Math.min(1, v));

  // src/ai/caine.ts
  function hash2(ix, iy, seed) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 69069) >>> 0;
    h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0;
    h = (h ^ h >>> 16) >>> 0;
    return h % 1e6 / 1e6;
  }
  var smooth = (t) => t * t * (3 - 2 * t);
  function valueNoise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const v00 = hash2(ix, iy, seed), v10 = hash2(ix + 1, iy, seed);
    const v01 = hash2(ix, iy + 1, seed), v11 = hash2(ix + 1, iy + 1, seed);
    const sx = smooth(fx), sy = smooth(fy);
    return (v00 + (v10 - v00) * sx + (v01 + (v11 - v01) * sx - (v00 + (v10 - v00) * sx)) * sy) * 2 - 1;
  }
  function fbm(x, y, seed, octaves = 4) {
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * valueNoise(x * freq, y * freq, seed + o * 101);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }
  function generateWorld(seed, size = 240) {
    const rng = new Rng(seed);
    const light = [rng.range(-4, 4), rng.range(2.5, 5), rng.range(-3, 1)];
    const terrainAmp = rng.range(6, 16);
    const lakeCenter = [rng.range(-0.32, -0.12) * size, rng.range(-0.32, -0.1) * size];
    const lakeRadius = size * rng.range(0.13, 0.19);
    const heightAt = (x, z) => {
      let h = terrainAmp * 0.38 + fbm(x * 0.012, z * 0.012, seed, 5) * terrainAmp + fbm(x * 0.05, z * 0.05, seed + 7, 3) * terrainAmp * 0.18;
      const dl = Math.hypot(x - lakeCenter[0], z - lakeCenter[1]);
      const lakeBlend = Math.max(0, Math.min(1, (lakeRadius * 1.5 - dl) / (lakeRadius * 0.9)));
      h = h * (1 - lakeBlend) + -2.2 * lakeBlend;
      const edge = Math.max(Math.abs(x), Math.abs(z)) / (size / 2);
      if (edge > 0.82) h += (edge - 0.82) * terrainAmp * 2.4;
      return h;
    };
    const objects = [];
    const grid = 46, cell = size / grid;
    for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
      const wx = -size / 2 + (gx + 0.5 + rng.range(-0.42, 0.42)) * cell;
      const wz = -size / 2 + (gy + 0.5 + rng.range(-0.42, 0.42)) * cell;
      const h = heightAt(wx, wz);
      if (h < 0.4) continue;
      const slope = Math.abs(heightAt(wx + 2, wz) - h) + Math.abs(heightAt(wx, wz + 2) - h);
      const roll = rng.next();
      if (roll < 0.52 && slope < 2.6) objects.push({ x: wx, y: h, z: wz, r: rng.range(0.8, 1.7), kind: 0 });
      else if (roll < 0.6) objects.push({ x: wx, y: h, z: wz, r: rng.range(0.5, 1.6), kind: 1 });
      else if (roll < 0.72 && slope < 1.6) objects.push({ x: wx, y: h, z: wz, r: rng.range(0.5, 1), kind: 2 });
    }
    return {
      seed,
      size,
      terrainAmp,
      light,
      objects,
      lakeCenter,
      lakeRadius,
      heightAt,
      objectDensity() {
        let area = 0;
        for (const o of objects) area += o.r * o.r;
        return Math.min(1, area / (size * size * 0.15));
      }
    };
  }
  function luminanceEntropy(lum) {
    const bins = new Float64Array(8);
    for (let i = 0; i < lum.length; i++) bins[Math.min(7, Math.floor(clamp01(lum[i]) * 8))]++;
    let h = 0;
    const n = Math.max(1, lum.length);
    for (const c of bins) if (c > 0) {
      const p = c / n;
      h -= p * Math.log(p);
    }
    return h / Math.log(8);
  }
  function tileFeatures(lum, w, h, objDensity, terrainAmp, shadowFrac) {
    const n = Math.max(1, lum.length);
    let edges = 0, sum = 0;
    for (let i = 0; i < lum.length; i++) sum += lum[i];
    const mean = sum / n;
    let varSum = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = lum[y * w + x];
      varSum += (p - mean) * (p - mean);
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const avg = (lum[y * w + x - 1] + lum[y * w + x + 1] + lum[(y - 1) * w + x] + lum[(y + 1) * w + x]) * 0.25;
        edges += Math.abs(p - avg);
      }
    }
    return [
      edges / n,
      Math.sqrt(varSum / n),
      luminanceEntropy(lum),
      clamp01(objDensity),
      clamp01(terrainAmp / 16),
      clamp01(shadowFrac)
    ];
  }
  var Caine = class {
    net;
    world;
    budgetTotal;
    densityCache = null;
    shadowCache = /* @__PURE__ */ new Map();
    constructor(world, budgetTotal = 5, weights) {
      this.world = world;
      this.budgetTotal = budgetTotal;
      this.net = weights ? MLP.fromFlat([6, 12, 8, 1], weights, true) : new MLP([6, 12, 8, 1], 51742, true);
    }
    estimateShadow(cx, cy, tilesX, tilesY) {
      const key = `${cx},${cy},${tilesX},${tilesY}`;
      const cached = this.shadowCache.get(key);
      if (cached !== void 0) return cached;
      const objs = this.world.objects;
      if (!objs.length) return 0;
      let blocked = 0;
      for (const o of objs) {
        const sx = Math.floor((o.x + this.world.size / 2) / this.world.size * tilesX);
        const sy = Math.floor((o.z + this.world.size / 2) / this.world.size * tilesY);
        if (Math.abs(sx - cx) <= 1 && Math.abs(sy - cy) <= 1) blocked++;
      }
      const v = Math.min(1, blocked / Math.max(24, objs.length * 0.08));
      this.shadowCache.set(key, v);
      return v;
    }
    /** Prioridades por tile de pantalla desde la luminancia preview (media res). */
    screenTilePriorities(lum, w, h, tilesX, tilesY) {
      const out = [];
      const tw = Math.floor(w / tilesX), th = Math.floor(h / tilesY);
      for (let ty = 0; ty < tilesY; ty++) for (let tx = 0; tx < tilesX; tx++) {
        const tile = new Float32Array(tw * th);
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++)
          tile[y * tw + x] = lum[(ty * th + y) * w + tx * tw + x];
        if (this.densityCache === null) this.densityCache = this.world.objectDensity();
        const feats = tileFeatures(
          tile,
          tw,
          th,
          this.densityCache,
          this.world.terrainAmp,
          this.estimateShadow(tx, ty, tilesX, tilesY)
        );
        out.push(this.net.predict(feats));
      }
      return out;
    }
    allocateBudget(priorities, tilesX, tilesY) {
      const out = [];
      let sum = priorities.reduce((a, b) => a + b, 0);
      if (sum <= 0) sum = 1;
      const total = tilesX * tilesY;
      for (let cy = 0; cy < tilesY; cy++) for (let cx = 0; cx < tilesX; cx++) {
        const p = priorities[cy * tilesX + cx];
        const share = Math.max(1, Math.min(32, this.budgetTotal * total * p / sum));
        const d = Math.hypot(cx - tilesX / 2, cy - tilesY / 2);
        const lod = Math.min(2, Math.floor(d / Math.max(1, tilesX * 0.35)));
        out.push({ cx, cy, priority: p, targetSpp: share, maxExtra: Math.max(2, 14 - lod * 4), lod });
      }
      return out;
    }
    abelConfig(t) {
      return { previewSpp: 2, targetAverageSpp: t.targetSpp, maxExtra: t.maxExtra };
    }
    /** LOD de chunk de mundo por distancia a cámara (streaming). */
    chunkLod(distance) {
      return distance < 70 ? 0 : distance < 150 ? 1 : distance < 260 ? 2 : 3;
    }
  };

  // src/ai/abel-weights.ts
  var ABEL_WEIGHTS = [
    -1.02,
    0.11332,
    -2.66161,
    0.360656,
    0.0994661,
    1.55377,
    -1.79157,
    -0.0427846,
    0.126092,
    -1.09421,
    -0.940902,
    -2.29158,
    0.983107,
    0.353712,
    -1.05506,
    0.305971,
    -0.199458,
    -0.0386019,
    2.00065,
    0.336667,
    0.911563,
    -0.724082,
    -0.549107,
    -0.0755425,
    0.210004,
    -0.128459,
    0.0564796,
    -0.526215,
    -2.32041,
    0.448398,
    -0.679107,
    0.513099,
    -0.0717687,
    0.705391,
    -3.72895,
    -0.0735422,
    -0.166271,
    1.67852,
    0.408519,
    0.046247,
    0.352286,
    0.0709846,
    -0.5084,
    0.26258,
    -0.0710817,
    -192999e-8,
    -1.63747,
    0.512459,
    -0.603198,
    0.581383,
    -1.64306,
    -1.41236,
    1.2176,
    0.103731,
    0.235641,
    -0.175405,
    -0.613438,
    1.11768,
    2.4388,
    -1.35655,
    0.0448038,
    -0.875253,
    -0.697696,
    -1.1756,
    -0.108834,
    1.13436,
    317614e-8,
    -0.12764,
    2.34763,
    -1.23293,
    -0.305752,
    0.387803,
    0.102885,
    -0.242092,
    -1.28907,
    -0.71918,
    -0.13471,
    1.29562,
    -2.08971,
    1.72874,
    -1.45494,
    0.0631003,
    0.206575,
    -0.594419,
    0.113302,
    -0.221924,
    2.78202,
    0.4176,
    -0.172511,
    -0.449654,
    -0.300431,
    0.289371,
    0.242428,
    0.343813,
    0.174347,
    -5.01557,
    0.147162,
    -0.761044,
    -0.129776,
    0.986293,
    -2.0894,
    0.479929,
    -0.313586,
    1.56233,
    -0.259276,
    -1.75672,
    0.417186,
    -4.78522,
    -0.326217,
    0.114125,
    -0.293876,
    -4.77323,
    0.622448,
    0.938052,
    -1.36954,
    0,
    0.864072,
    -2.11094,
    1.26042,
    0.0180076,
    -0.158726,
    -0.318268,
    0,
    -0.117597,
    0.0477464,
    0.706291,
    -0.0229869,
    0.674981,
    -0.986743,
    -1.48232,
    3.30713,
    -0.21833,
    0.686287,
    -1.62854,
    1.0412,
    -0.76065,
    -0.96276,
    0.454153,
    138953e-8,
    0.416701,
    -0.324097,
    -1.66528,
    -1.43003,
    -0.247853,
    0.275922,
    -0.830194,
    -0.632592,
    -0.163935,
    -0.22177,
    0.112116,
    0.233072,
    -0.787202,
    -0.416685,
    1.279,
    -0.171971,
    -1.01168,
    -0.666195,
    -0.580206,
    -0.584051,
    -6.68672,
    0.678844,
    -1.38419,
    2.61355,
    0.164147,
    1.40762,
    0.189645,
    -0.0959843,
    -0.819207,
    -0.519852,
    -0.483776,
    0.258403,
    0.514459,
    -0.164236,
    -0.321131,
    -0.80158,
    0.0514954,
    0.873012,
    -0.578275,
    0.517492,
    -0.209098,
    0.454288,
    -1.317,
    1.52104,
    0.472204,
    -0.690985,
    0.433591,
    0.395558,
    -0.410404,
    -0.261043,
    -0.821008,
    -0.299741,
    -0.372023,
    0.645444,
    0.672914,
    -0.111807,
    0.121836,
    0.600871,
    8.48529,
    -0.165857,
    690401e-8,
    0.471401,
    0.477652,
    -0.229734,
    0.139804,
    1.37242,
    0.830445,
    0.042847,
    -0.1111,
    -0.587935,
    -0.187966,
    -1.7116,
    -0.409418,
    -2.10889,
    -1.11274,
    0.149503,
    -2.52207,
    -3.27658,
    -2.11019,
    0.303784,
    -1.69569,
    0.146133,
    -0.898684,
    -1.20561,
    0.0467386,
    -0.145063,
    0.656491,
    -0.0254847,
    0.161682,
    2.21356,
    -0.084259,
    -0.0367285,
    0.205026,
    1.40522,
    0.718989,
    0.503083,
    0.847383,
    -2.428,
    -4.89946,
    -0.324467,
    1.94844,
    1.28922,
    1.85263,
    -0.507021,
    -480101e-8,
    -1.67616,
    0.570779,
    0.201013,
    -0.105143,
    -0.441272,
    -0.342072,
    0.386419,
    -0.400293,
    -0.117453,
    -2.67181,
    -0.416482,
    0.909427,
    0.0876193,
    0.429119,
    0.962564,
    0.527901,
    -0.706682,
    0.696493,
    0.230314,
    0.623676,
    0.372812,
    0.327206,
    -0.346402,
    -0.363202,
    0.699883,
    -2.13394,
    -0.389764,
    -0.176631,
    -0.650475
  ];

  // src/ai/abel-wasm.ts
  var B64 = "AGFzbQEAAAABCQFgBX9/f39/AAMCAQAEBQFwAQEBBQMBAAEGCAF/AUGAgAQLBx8CBm1lbW9yeQIAEmFiZWxfcHJlZGljdF9pbWFnZQAACrkXAbYXCA9/AX0CfwF9AX8IfQF/CH0jgICAgABB4ABrIQUCQCACQQFIDQAgAUEBSA0AIAJBf2ohBiABQX9qIQdBACEIA0AgACAIQQFqIgkgBiAIIAZIIgobIAFsQQJ0aiELIAAgCSAGIAkgBkgbIAFsQQJ0aiEMIAAgCEF/aiINIAYgDSAGSBtBACAIGyABbEECdGohDiAAIAggAWwiD0ECdGohECAAIAggBiAKGyABbEECdGohESAAIAggCEEAR2sgAWxBAnRqIRJBACETA0BBACENQwAAAABDAACAPyAMIBMiCEEBaiITIAcgEyAHSBtBAnQiCmoqAgAiFCAMIAggByAIIAdIIhUbQQJ0IhZqKgIAIhcgDCAIQX9qIhggByAYIAdIG0EAIAgbQQJ0IhhqKgIAIhkgESAKaioCACIaIBEgFmoqAgAiGyARIBhqKgIAIhwgDiAKaioCACIdIA4gFmoqAgAiHiAOIBhqKgIAIh9DKGtuziAfQyhrbs5eGyIgIB4gIF4bIiAgHSAgXhsiICAcICBeGyIgIBsgIF4bIiAgGiAgXhsiICAZICBeGyIgIBcgIF4bIiAgFCAgXhsgFCAXIBkgGiAbIBwgHSAeIB9DKGtuTiAfQyhrbk5dGyIgIB4gIF0bIiAgHSAgXRsiICAcICBdGyIgIBsgIF0bIiAgGiAgXRsiICAZICBdGyIgIBcgIF0bIiAgFCAgXRuTQ83MTD+VIiAgIEMAAIA/XhsgIEMAAAAAXRshIEMAAAAAQwAAgD8gACAIIA9qQQJ0IiFqKgIAIiIgH0MAAAAAkiAekiAdkiAckiAbkiAakiAZkiAXkiAUkkMAABBBlSIjkyIkjCAkICRDAAAAAF0bQwAAgECUIiQgJEMAAIA/XhsgJEMAAAAAXRshJEMAAAAAQwAAgD9DAAAAACAUIBSUIBcgF5QgGSAZlCAaIBqUIBsgG5QgHCAclCAdIB2UIB4gHpQgHyAflEMAAAAAkpKSkpKSkpKSQwAAEEGVICMgI5STIhQgFEMAAAAAXRsiGUMK16M9lSIUIBRDAACAP14bIBRDAAAAAF0bIRdDAAAAAEMAAIA/IBmRQwAAgECUIhQgFEMAAIA/XhsgFEMAAAAAXRshGUMAAAAAQwAAgD8gIkMAAIDAlCALIAhBAnQiCmoqAgAiGyAQIBMgByAVG0ECdGoqAgAiHCAQIAggCEEAR2tBAnRqKgIAIh2SIBIgCmoqAgAiHpKSkiIUjCAUIBRDAAAAAF0bQ83MTD+VIhQgFEMAAIA/XhsgFEMAAAAAXRshGkMAAAAAQwAAgD8gHCAdkyIUIBSUIBsgHpMiFCAUlJKRQzMzMz+VIhQgFEMAAIA/XhsgFEMAAAAAXRshG0MAAAAAQwAAgD8gIiAiQwAAgD9eGyAiQwAAAABdGyEcA0ACQAJAIBcgAyANQQJ0IhZqIggqAoADlCAgIAgqAsAClCAcIAgqAoAClCAaIAgqAsABlCAkIAgqAoABlCAbIAgqAkCUIBkgCCoCAJQgCCoCwAOSkpKSkpKSIhRDAABAQV5FDQBDAACAPyEUDAELAkAgFEMAAEDBXUUNAEPz8B5IIRQMAQsgFIwiHSAdQzuquD+UQwAAAD9DAAAAvyAUQwAAAABfG5L8ACIKskMYcjG/lJIiFCAUIBQgFCAUQ4mICDyUQ6uqKj2SlEOrqio+kpRDAAAAP5KUQwAAgD+SlEMAAIA/kiEdAkACQCAKQX9KDQBBACAKayIYQQdxIQhDAACAPyEUAkAgCkF4Sw0AIBhB+P///wdxIQpDAACAPyEUA0AgFEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lCEUIApBeGoiCg0ACyAIRQ0CCwNAIBRDAAAAP5QhFCAIQX9qIggNAAwCCwsCQCAKDQBDAACAPyEUDAELIApBB3EhCEMAAIA/IRQCQCAKQQhJDQAgCkH4////B3EhCkMAAIA/IRQDQCAUIBSSIhQgFJIiFCAUkiIUIBSSIhQgFJIiFCAUkiIUIBSSIhQgFJIhFCAKQXhqIgoNAAsgCEUNAQsDQCAUIBSSIRQgCEF/aiIIDQALCyAdIBSUQwAAgD+SIRQLIAVBIGogFmpDAACAPyAUlTgCACANQQFqIg1BEEcNAAtBACENIAUqAlwhICAFKgJYISQgBSoCVCEXIAUqAlAhGSAFKgJMIRogBSoCSCEbIAUqAkQhHCAFKgJAIR0gBSoCPCEeIAUqAjghHyAFKgI0ISIgBSoCMCEjIAUqAiwhJSAFKgIoISYgBSoCJCEnIAUqAiAhKANAAkACQCAgIAMgDUECdCIWaiIIKgLgB5QgJCAIKgLAB5QgFyAIKgKgB5QgGSAIKgKAB5QgGiAIKgLgBpQgGyAIKgLABpQgHCAIKgKgBpQgHSAIKgKABpQgHiAIKgLgBZQgHyAIKgLABZQgIiAIKgKgBZQgIyAIKgKABZQgJSAIKgLgBJQgJiAIKgLABJQgJyAIKgKgBJQgKCAIKgKABJQgCCoCgAiSkpKSkpKSkpKSkpKSkpKSIhRDAABAQV5FDQBDAACAPyEUDAELAkAgFEMAAEDBXUUNAEPz8B5IIRQMAQsgFIwiKSApQzuquD+UQwAAAD9DAAAAvyAUQwAAAABfG5L8ACIKskMYcjG/lJIiFCAUIBQgFCAUQ4mICDyUQ6uqKj2SlEOrqio+kpRDAAAAP5KUQwAAgD+SlEMAAIA/kiEpAkACQCAKQX9KDQBBACAKayIYQQdxIQhDAACAPyEUAkAgCkF4Sw0AIBhB+P///wdxIQpDAACAPyEUA0AgFEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lEMAAAA/lCEUIApBeGoiCg0ACyAIRQ0CCwNAIBRDAAAAP5QhFCAIQX9qIggNAAwCCwsCQCAKDQBDAACAPyEUDAELIApBB3EhCEMAAIA/IRQCQCAKQQhJDQAgCkH4////B3EhCkMAAIA/IRQDQCAUIBSSIhQgFJIiFCAUkiIUIBSSIhQgFJIiFCAUkiIUIBSSIhQgFJIhFCAKQXhqIgoNAAsgCEUNAQsDQCAUIBSSIRQgCEF/aiIIDQALCyApIBSUQwAAgD+SIRQLIAUgFmpDAACAPyAUlTgCACANQQFqIg1BCEcNAAsCQAJAIAUqAhwgAyoCvAiUIAUqAhggAyoCuAiUIAUqAhQgAyoCtAiUIAUqAhAgAyoCsAiUIAUqAgwgAyoCrAiUIAUqAgggAyoCqAiUIAUqAgQgAyoCpAiUIAUqAgAgAyoCoAiUIAMqAsAIkpKSkpKSkpIiFEMAAEBBXkUNAEMAAIA/IRQMAQsCQCAUQwAAQMFdRQ0AQ/PwHkghFAwBCyAUjCIgICBDO6q4P5RDAAAAP0MAAAC/IBRDAAAAAF8bkvwAIgqyQxhyMb+UkiIUIBQgFCAUIBRDiYgIPJRDq6oqPZKUQ6uqKj6SlEMAAAA/kpRDAACAP5KUQwAAgD+SISACQAJAIApBf0oNAEEAIAprIg1BB3EhCEMAAIA/IRQCQCAKQXhLDQAgDUH4////B3EhCkMAAIA/IRQDQCAUQwAAAD+UQwAAAD+UQwAAAD+UQwAAAD+UQwAAAD+UQwAAAD+UQwAAAD+UQwAAAD+UIRQgCkF4aiIKDQALIAhFDQILA0AgFEMAAAA/lCEUIAhBf2oiCA0ADAILCwJAIAoNAEMAAIA/IRQMAQsgCkEHcSEIQwAAgD8hFAJAIApBCEkNACAKQfj///8HcSEKQwAAgD8hFANAIBQgFJIiFCAUkiIUIBSSIhQgFJIiFCAUkiIUIBSSIhQgFJIiFCAUkiEUIApBeGoiCg0ACyAIRQ0BCwNAIBQgFJIhFCAIQX9qIggNAAsLICAgFJRDAACAP5IhFAsgBCAhakMAAIA/IBSVOAIAIBMgAUcNAAsgCSEIIAkgAkcNAAsLCwA8BG5hbWUACglhYmVsLndhc20BFQEAEmFiZWxfcHJlZGljdF9pbWFnZQcSAQAPX19zdGFja19wb2ludGVyAGcJcHJvZHVjZXJzAQxwcm9jZXNzZWQtYnkBDFVidW50dSBjbGFuZ0AyMy4xLjggKCsrMjAyNjEyMDEwNzQwMjUrMDdkMWVlZDc4M2YzLTF+ZXhwMX4yMDI2MTIwMTE5NDAzNi4xMDQpAJQBD3RhcmdldF9mZWF0dXJlcwgrC2J1bGstbWVtb3J5Kw9idWxrLW1lbW9yeS1vcHQrFmNhbGwtaW5kaXJlY3Qtb3ZlcmxvbmcrCm11bHRpdmFsdWUrD211dGFibGUtZ2xvYmFscysTbm9udHJhcHBpbmctZnB0b2ludCsPcmVmZXJlbmNlLXR5cGVzKwhzaWduLWV4dA==";
  var instance = null;
  var tried = false;
  function abelWasmPredict(preview, width, height, weights) {
    if (!tried) {
      tried = true;
      try {
        const bin = atob(B64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        instance = new WebAssembly.Instance(new WebAssembly.Module(bytes), {});
      } catch {
        instance = null;
      }
    }
    if (!instance) return null;
    try {
      const memory = instance.exports.memory;
      const n = width * height;
      const previewOff = 65536;
      const weightsOff = previewOff + n * 4;
      const outOff = weightsOff + 273 * 4;
      const need = outOff + n * 4;
      const have = memory.buffer.byteLength;
      if (need > have) memory.grow(Math.ceil((need - have) / 65536));
      const mem = new Float32Array(memory.buffer);
      mem.set(preview, previewOff / 4);
      for (let i = 0; i < 273; i++) mem[weightsOff / 4 + i] = weights[i];
      instance.exports.abel_predict_image(previewOff, width, height, weightsOff, outOff);
      return new Float32Array(memory.buffer, outOff, n).slice();
    } catch {
      return null;
    }
  }

  // src/ai/abel.ts
  function abelFeatures(img, w, h, x, y) {
    const at = (xx, yy) => img[Math.max(0, Math.min(h - 1, yy)) * w + Math.max(0, Math.min(w - 1, xx))];
    let sum = 0, sum2 = 0, lo = 1e9, hi = -1e9;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const v = at(x + dx, y + dy);
      sum += v;
      sum2 += v * v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const mean = sum / 9, variance = Math.max(0, sum2 / 9 - mean * mean), c = at(x, y);
    const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1);
    const lap = Math.abs(4 * c - at(x - 1, y) - at(x + 1, y) - at(x, y - 1) - at(x, y + 1));
    return [
      clamp01(Math.sqrt(variance) / 0.25),
      clamp01(Math.hypot(gx, gy) / 0.7),
      clamp01(Math.abs(c - mean) / 0.25),
      clamp01(lap / 0.8),
      clamp01(c),
      clamp01((hi - lo) / 0.8),
      clamp01(variance / 0.08)
    ];
  }
  var Abel = class {
    net;
    cfg;
    usedWasm = false;
    constructor(cfg = {}, weights = ABEL_WEIGHTS) {
      this.cfg = { previewSpp: 2, targetAverageSpp: 5, maxExtra: 14, ...cfg };
      this.net = MLP.fromFlat([7, 16, 8, 1], weights, true);
    }
    analyze(preview, w, h, cfg = {}) {
      const c = { ...this.cfg, ...cfg };
      const n = w * h, extra = new Uint8Array(n);
      const previewArr = preview instanceof Float32Array ? preview : Float32Array.from(preview);
      let noise = abelWasmPredict(previewArr, w, h, this.net.toFlat());
      this.usedWasm = noise !== null;
      if (!noise) {
        noise = new Float32Array(n);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
          noise[y * w + x] = this.net.predict(abelFeatures(preview, w, h, x, y));
      }
      let total = 0;
      for (let i = 0; i < n; i++) total += noise[i];
      const budget = Math.max(0, Math.min(c.maxExtra * n, Math.round((c.targetAverageSpp - c.previewSpp) * n)));
      if (total > 1e-12 && budget > 0) {
        const buckets = new Uint32Array(1024);
        let used = 0;
        const remBucket = new Uint16Array(n);
        for (let i = 0; i < n; i++) {
          const ideal = budget * noise[i] / total;
          const fl = Math.floor(ideal);
          const v = Math.min(c.maxExtra, fl);
          extra[i] = v;
          used += v;
          const b = Math.min(1023, Math.floor((ideal - fl) * 1024));
          remBucket[i] = b;
          buckets[b]++;
        }
        let remaining = budget - used;
        for (let b = 1023; b >= 0 && remaining > 0; b--) {
          if (!buckets[b]) continue;
          for (let i = 0; i < n && remaining > 0; i++) {
            if (remBucket[i] === b && extra[i] < c.maxExtra) {
              extra[i]++;
              remaining--;
            }
          }
        }
      }
      let sum = 0;
      for (const v of extra) sum += v;
      return {
        width: w,
        height: h,
        predictedNoise: noise,
        extraSamples: extra,
        averageSpp: c.previewSpp + sum / n,
        meanNoise: total / n
      };
    }
  };

  // src/ai/adan.ts
  var ADAN_W1 = [
    -0.368314,
    51e-5,
    2.998354,
    0.125217,
    0.277963,
    0.131634,
    0.786076,
    -0.466685,
    -5.738841,
    -0.761851,
    -0.472841,
    -0.106424,
    -0.370898,
    -0.21378,
    -2.854127,
    -0.415475,
    -0.428873,
    -0.190905
  ];
  var ADAN_B1 = [5558e-6, 0.030873, 0.572262, -0.061383, 0.299628, -0.058806];
  var ADAN_W2 = [0.901814, 0.486297, 0.608427, 0.545317, -0.81537, 0.032127];
  var ADAN_B2 = -0.134393;
  var Adan = class {
    net;
    constructor(weights) {
      this.net = weights ? MLP.fromFlat([3, 6, 1], weights, false) : MLP.fromFlat([3, 6, 1], [...ADAN_W1, ...ADAN_B1, ...ADAN_W2, ADAN_B2], false);
    }
    predictNoise(img, w, h) {
      const out = new Float32Array(w * h);
      const W1 = this.net.weights[0], B1 = this.net.biases[0];
      const W2 = this.net.weights[1], B2 = this.net.biases[1][0];
      for (let y = 0; y < h; y++) {
        const yu = y > 0 ? y - 1 : 0, yd = y < h - 1 ? y + 1 : h - 1;
        for (let x = 0; x < w; x++) {
          const xl = x > 0 ? x - 1 : 0, xr = x < w - 1 ? x + 1 : w - 1;
          let lo = 1e30, hi = -1e30, sum = 0;
          for (let yy = yu; yy <= yd; yy++) for (let xx = xl; xx <= xr; xx++) {
            const q = img[yy * w + xx];
            if (q < lo) lo = q;
            if (q > hi) hi = q;
            sum += q;
          }
          const mean = sum / ((yd - yu + 1) * (xr - xl + 1));
          const f0 = hi - lo, f1 = mean, f2 = Math.abs(img[y * w + x] - mean);
          let acc = B2;
          for (let j = 0; j < 6; j++) {
            const z = B1[j] + f0 * W1[j] + f1 * W1[6 + j] + f2 * W1[12 + j];
            acc += W2[j] * (z > 0 ? z : 0);
          }
          out[y * w + x] = clamp01(acc);
        }
      }
      return out;
    }
    extraSamples(img, w, h, maxExtra = 14) {
      const noise = this.predictNoise(img, w, h), out = new Uint8Array(w * h);
      for (let i = 0; i < out.length; i++) out[i] = Math.round(noise[i] * maxExtra);
      return out;
    }
    denoise(img, w, h, strength = 1) {
      const at = (xx, yy) => img[Math.max(0, Math.min(h - 1, yy)) * w + Math.max(0, Math.min(w - 1, xx))];
      const out = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = img[y * w + x];
        let sw = 0, s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const q = at(x + dx, y + dy), dd = (q - c) / 0.12;
          const wt = (dx === 0 && dy === 0 ? 2 : 1) / (1 + dd * dd);
          sw += wt;
          s += wt * q;
        }
        out[y * w + x] = c + (s / sw - c) * strength;
      }
      return out;
    }
  };
  var mse = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const e = a[i] - b[i];
      s += e * e;
    }
    return a.length ? s / a.length : 0;
  };

  // src/ai/bus.ts
  var TRINITY_DOMAIN_OWNERS = {
    "caine.budget": "caine",
    "abel.demand": "abel",
    "adan.residual": "adan",
    "trinity.learning": "trinity",
    "trinity.governor": "trinity"
  };
  var TRINITY_DOMAINS = {
    "caine.budget": "presupuesto y LOD por tile",
    "abel.demand": "demanda y ruido por p\xEDxel",
    "adan.residual": "refuerzo y error residual",
    "trinity.learning": "aprendizaje en l\xEDnea del \xE1rbitro",
    "trinity.governor": "gobernador de calidad din\xE1mico del \xE1rbitro"
  };
  function copyMessage(msg) {
    switch (msg.type) {
      case "caine.budget":
        return { ...msg, tiles: msg.tiles.map((t) => ({ ...t })) };
      case "abel.demand":
        return { ...msg, tileDemand: [...msg.tileDemand] };
      case "adan.residual":
        return { ...msg, tileResidual: [...msg.tileResidual] };
      case "trinity.learning":
        return { ...msg };
      case "trinity.governor":
        return { ...msg };
    }
  }
  var TrinityBlackboard = class {
    lastByType = /* @__PURE__ */ new Map();
    cycle = 0;
    messagesThisCycle = 0;
    totalMessages = 0;
    beginCycle(cycle) {
      this.cycle = cycle;
      this.messagesThisCycle = 0;
    }
    publish(msg) {
      const owner = TRINITY_DOMAIN_OWNERS[msg.type];
      if (msg.from !== owner) {
        throw new Error(
          `Trinity: dominio '${msg.type}' (${TRINITY_DOMAINS[msg.type]}) solo puede escribirlo '${owner}', no '${msg.from}'`
        );
      }
      const stored = copyMessage(msg);
      this.lastByType.set(msg.type, stored);
      this.messagesThisCycle++;
      this.totalMessages++;
      return copyMessage(stored);
    }
    last(type) {
      const msg = this.lastByType.get(type);
      return msg ? copyMessage(msg) : null;
    }
    snapshot() {
      const last = {};
      for (const [type, msg] of this.lastByType) last[type] = copyMessage(msg);
      return {
        cycle: this.cycle,
        messagesPerCycle: this.messagesThisCycle,
        totalMessages: this.totalMessages,
        last
      };
    }
    reset() {
      this.lastByType.clear();
      this.cycle = 0;
      this.messagesThisCycle = 0;
      this.totalMessages = 0;
    }
  };

  // src/ai/trained-weights.ts
  var TRAINED_CAINE_WEIGHTS = [
    -0.61091405,
    0.1215393,
    -0.60348449,
    -0.15776,
    0.3584818,
    0.48322677,
    0.60027452,
    -0.06445253,
    0.59271737,
    0.37084113,
    -0.35812715,
    0.47960506,
    0.59255738,
    0.48160101,
    0.1757052,
    0.0458357,
    0.59812912,
    0.44219116,
    -0.05558177,
    -0.2171342,
    -0.27974958,
    0.53885728,
    0.3250053,
    0.39547543,
    0.64614155,
    -0.28363427,
    0.02950821,
    0.71148927,
    0.61073506,
    0.34502382,
    206039e-8,
    0.34598251,
    -0.34547085,
    0.52861582,
    0.22658993,
    0.44273486,
    -0.10038687,
    0.23018875,
    0.60298606,
    0.58914938,
    0.55714949,
    -0.0514501,
    -0.43900371,
    -0.43542987,
    0.20833177,
    0.19935946,
    0.59499568,
    -0.26783312,
    -0.06361236,
    0.37902288,
    0.26172289,
    -0.04203673,
    0.53523576,
    0.39038613,
    0.42888434,
    -0.50558467,
    -0.09940155,
    -0.45868443,
    0.39733611,
    0.1907506,
    -0.06308485,
    -0.44586313,
    0.18918598,
    0.02703403,
    -0.28723838,
    0.09791448,
    0.46887051,
    0.34132501,
    0.23964122,
    0.38879908,
    0.31136912,
    0.31211751,
    -0.0841784,
    0.21064011,
    0.22361641,
    0.21579588,
    0.15873821,
    0.27887387,
    0.14016255,
    0.1475622,
    0.08368918,
    -0.04044939,
    -0.05272015,
    -0.01905569,
    0.15879551,
    -0.07476076,
    -0.44981421,
    -0.02588006,
    0.01375719,
    -0.32890547,
    0.2310321,
    0.12009007,
    0.02156917,
    -0.31647976,
    0.30793355,
    -0.15877611,
    0.181115,
    -0.49372676,
    0.04222879,
    -0.06809941,
    -0.28156346,
    -0.03747897,
    0.10322514,
    0.2199659,
    -981735e-8,
    0.36337338,
    0.34924921,
    0.31366759,
    0.12126178,
    0.08621688,
    0.10561048,
    -0.20206923,
    -0.0786077,
    0.3873137,
    -0.11424284,
    -0.21657744,
    0.12927278,
    -0.01925626,
    0.32210607,
    -0.27801592,
    -0.15747907,
    -0.3368365,
    0.28535598,
    -0.22308244,
    0.08423493,
    -0.26308041,
    -0.13011397,
    -0.20156893,
    -0.29703824,
    -0.27262661,
    0.12518702,
    0.16884587,
    0.34977179,
    -0.03821157,
    0.1035106,
    -0.13324223,
    -0.28703537,
    -0.10379751,
    -0.15727643,
    -0.36134022,
    -0.11934185,
    0.08183958,
    0.35308523,
    0.11992597,
    0.06842355,
    0.27480425,
    0.53238275,
    0.53888548,
    0.19274842,
    0.19851183,
    0.48747114,
    0.50372689,
    0.24323052,
    0.23347449,
    0.19447292,
    -0.06771114,
    0.03219076,
    0.3785187,
    0.35279904,
    -0.06084194,
    -0.0931816,
    0.60618264,
    0.41537872,
    -0.06955386,
    0.18846789,
    0.13642408,
    -2925e-6,
    0.36559403,
    809467e-8,
    0.24506089,
    0.15852874,
    0.3191702,
    0.54561182,
    0.22301535,
    -0.0767365,
    0.57139647,
    -0.04949377,
    -0.29935238,
    -0.12964905,
    0.19210771,
    -0.06306254,
    -0.08928828,
    0,
    -0.01533902,
    0,
    0.17672408,
    0.22543651,
    0.20348675,
    0.18933718,
    0.34012318,
    0.48306203,
    0.13983921,
    -0.26992297,
    -0.51488003,
    -0.71212855,
    -0.42599077,
    -0.15678396
  ];
  var TRAINED_ABEL_WEIGHTS = [
    -0.78753726,
    0.23610444,
    -2.4692343,
    -972308e-8,
    0.95798475,
    1.61200219,
    -1.37220384,
    -0.22602519,
    0.06151924,
    -0.29767262,
    517693e-8,
    -3.71708392,
    1.0641687,
    0.41222974,
    -0.81017338,
    0.40274165,
    -0.09997983,
    0.40814805,
    1.9934946,
    0.35673887,
    0.76849915,
    -0.724082,
    -0.549107,
    -0.0755425,
    0.210004,
    -0.128459,
    0.0564796,
    -0.526215,
    -1.93111773,
    0.88456713,
    -0.31121534,
    0.66955693,
    -0.3906103,
    1.05339811,
    -3.19134863,
    -0.0594838,
    0.02459431,
    1.78906564,
    0.44035534,
    0.06141988,
    -0.05915782,
    0.14641445,
    -0.53710049,
    0.30255672,
    -0.02427677,
    -0.14023373,
    -1.55518629,
    0.66499131,
    -0.88056899,
    0.6671183,
    -1.39304027,
    -1.34051022,
    1.57053552,
    0.47032616,
    0.12926732,
    0.07598041,
    -0.6236474,
    1.38420129,
    2.06469675,
    -1.83987393,
    0.20770538,
    -0.79327527,
    -0.74727834,
    -1.27843634,
    0.03001741,
    1.06290509,
    0.10165465,
    0.28475623,
    2.30456168,
    -1.19040943,
    -0.305752,
    0.387803,
    0.102885,
    -0.242092,
    -1.28907,
    -0.71918,
    -0.13471,
    1.30596835,
    -1.6799126,
    1.74585839,
    -2.09502012,
    0.47598812,
    0.33882068,
    -0.07320107,
    -0.10365313,
    -0.13173649,
    2.87257438,
    0.58081765,
    -0.07802348,
    -0.65048359,
    0.04715429,
    0.17297657,
    0.33669198,
    0.40670585,
    0.14491498,
    -5.80213393,
    -0.2240256,
    -0.65706615,
    0.02547521,
    1.06988932,
    -2.03840668,
    0.63648581,
    -1.21876412,
    1.65370742,
    0.43699479,
    -1.54492842,
    -0.5451662,
    -5.63590153,
    -1.87113664,
    0.32120997,
    -0.20460294,
    -3.64345561,
    0.70494194,
    0.47272701,
    -1.54500658,
    0,
    1.22814871,
    -2.07901293,
    1.35922665,
    -0.1894493,
    0.01947146,
    -0.38915159,
    0,
    -0.4257609,
    0.01262977,
    0.36345708,
    -0.26175436,
    0.26620387,
    -1.20319697,
    -2.33317001,
    2.82176975,
    -0.21833,
    0.69238578,
    -0.41598983,
    1.52885151,
    -1.73066722,
    -0.52777659,
    0.13347986,
    138953e-8,
    0.34772528,
    -0.5075292,
    -2.19516192,
    0.06664596,
    0.25105631,
    0.63454046,
    -0.20862601,
    -0.43259844,
    -0.163935,
    0.22234667,
    0.07610664,
    0.2651919,
    -0.08808774,
    0.868834,
    1.31799308,
    -0.171971,
    -2.51563917,
    -0.7784306,
    -0.89154498,
    -1.04151176,
    -3.45246993,
    0.57990319,
    -0.53203257,
    2.83321292,
    0.164147,
    1.359413,
    -0.46933691,
    -0.06951671,
    -0.9213515,
    -0.22503106,
    -0.15506864,
    0.258403,
    0.30834137,
    -0.19982468,
    -0.27120351,
    -0.98594709,
    -0.08932808,
    0.55431425,
    0.10314289,
    0.63142791,
    -0.209098,
    0.41469044,
    -0.50869092,
    1.33519895,
    -0.13660592,
    -0.38493221,
    1.0730868,
    0.395558,
    -0.71911976,
    -0.33196971,
    -1.16279649,
    -0.98069225,
    -0.56581423,
    -0.06815087,
    0.14148909,
    -0.40202599,
    0.121836,
    0.83026781,
    7.5121848,
    -0.48010651,
    0.45281308,
    0.41907754,
    0.02610386,
    -0.229734,
    0.8135467,
    1.44010752,
    1.20568085,
    -0.10778269,
    -0.49009726,
    -1.01514873,
    -0.25772353,
    -1.94910981,
    -0.409418,
    -2.51023647,
    -2.17159529,
    0.67718962,
    -2.789502,
    -3.27523997,
    -1.10923881,
    0.303784,
    -0.48821007,
    0.04653983,
    -1.00161793,
    -2.37997006,
    0.0467386,
    -0.73313093,
    -0.62562137,
    0.24304435,
    0.161682,
    1.87252459,
    -0.084259,
    0.0786753,
    0.68280824,
    0.15593599,
    -0.63705167,
    0.503083,
    2.10536015,
    -3.13208841,
    -4.2693698,
    -0.42769904,
    1.74701912,
    0.6749859,
    2.45844196,
    -0.66620355,
    -480101e-8,
    -1.22695575,
    1.59164139,
    -0.09611428,
    -0.67644387,
    -0.07222422,
    0.03112841,
    0.386419,
    -0.64700228,
    -0.13190949,
    -3.34501869,
    -0.446332,
    0.86865773,
    0.22950153,
    0.60322403,
    1.26459547,
    0.30735185,
    -1.09827501,
    0.77906329,
    -0.14294907,
    0.99993864,
    0.5207016,
    0.84743276,
    -0.60284224,
    -0.36291234,
    0.79100173,
    -2.48447445,
    -1.33633684,
    -0.57396908,
    -0.51766196
  ];
  var TRAINED_ADAN_WEIGHTS = [
    -0.51810006,
    -138473e-8,
    3.22154421,
    0.27336152,
    0.47086973,
    0.46474521,
    0.06534292,
    -0.53048854,
    -5.57065285,
    -0.761851,
    -0.472841,
    -0.106424,
    -0.19941479,
    -0.08422814,
    -3.82250011,
    -0.415475,
    -0.428873,
    -0.190905,
    0.01439481,
    -0.04420558,
    0.86491345,
    -0.061383,
    0.38122711,
    -0.058806,
    1.14253718,
    0.56584664,
    0.69116333,
    0.545317,
    -1.02540181,
    0.032127,
    -0.17958017
  ];

  // src/ai/trinity.ts
  var TRINITY_LIMITS = {
    /** Muestras extra máximas por píxel, techo absoluto. */
    maxExtra: 14,
    /** Muestras base del preview (spp mínimo del plan). */
    previewSpp: 2,
    budgetScaleMin: 0.5,
    budgetScaleMax: 2,
    /** Sesgo aprendido por tile, en unidades de prioridad. */
    tileBiasMax: 0.3,
    /** Ajuste fino del sesgo de salida de Adán y su paso por observación. */
    adanBiasOffsetMax: 0.15,
    adanBiasStep: 0.01,
    /** Fracción del presupuesto reservada al refuerzo de Adán. */
    adanReserve: 0.15,
    /** Pesos de la mezcla de Caine: red propia, demanda Abel, residual Adán. */
    caineMix: { net: 0.55, demand: 0.25, residual: 0.2 },
    /** Histéresis de prioridades: señal nueva frente a prioridad anterior. */
    hysteresisNew: 0.6,
    /** Gobernador de calidad: rangos duros de cada mando. */
    resolutionScaleMin: 0.5,
    resolutionScaleMax: 1,
    foliageDensityMin: 0.35,
    foliageDensityMax: 1,
    /** Sesgo LOD: positivo = simplifica antes (más agresivo), negativo = detalle. */
    lodBiasMin: -1,
    lodBiasMax: 1,
    sppScaleMin: 0.6,
    sppScaleMax: 1.3,
    /** budgetScale * sppScale acotado: factor efectivo aplicado en plan(). */
    effectiveBudgetScaleMin: 0.3,
    effectiveBudgetScaleMax: 2.6,
    targetFpsMin: 15,
    targetFpsMax: 240,
    targetFpsDefault: 60
  };
  var TRINITY_LEARNING_STORAGE_KEY = "priomgl-trinity-learning-v2";
  var TRINITY_LEARNING_STORAGE_KEY_V1 = "priomgl-trinity-learning-v1";
  var clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function distribute(extra, indices, weights, amount, cap) {
    if (amount <= 0 || !indices.length) return 0;
    let weightSum = 0;
    for (const i of indices) weightSum += Math.max(0, weights[i]);
    if (weightSum <= 1e-12) return 0;
    let added = 0;
    const frac = new Float64Array(indices.length);
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k];
      const ideal = amount * Math.max(0, weights[i]) / weightSum;
      const give = Math.min(cap - extra[i], Math.floor(ideal));
      if (give > 0) {
        extra[i] += give;
        added += give;
      }
      frac[k] = ideal - Math.floor(ideal);
    }
    let remaining = amount - added;
    if (remaining <= 0) return added;
    const order = indices.map((_, k) => k).sort((a, b) => frac[b] - frac[a] || weights[indices[b]] - weights[indices[a]] || indices[a] - indices[b]);
    while (remaining > 0) {
      let progressed = false;
      for (const k of order) {
        if (remaining <= 0) break;
        const i = indices[k];
        if (extra[i] < cap) {
          extra[i]++;
          added++;
          remaining--;
          progressed = true;
        }
      }
      if (!progressed) break;
    }
    return added;
  }
  function defaultGovernor() {
    return {
      resolutionScale: 1,
      foliageDensity: 1,
      lodBias: 0,
      sppScale: 1,
      frameMsEma: 0,
      targetFps: TRINITY_LIMITS.targetFpsDefault,
      overloaded: false,
      frames: 0,
      adjustments: 0,
      costModel: {
        // Priors: el coste de píxel crece ~res^1.6 (no todo el frame es
        // píxel), el follaje y el spp son fracciones del frame y el LOD
        // ahorra vértices. El aprendizaje los corrige con frames reales.
        baseMs: 1e3 / TRINITY_LIMITS.targetFpsDefault,
        elasticityResolution: 1.6,
        elasticityFoliage: 0.35,
        elasticitySpp: 0.25,
        elasticityLod: 0.15,
        samples: 0,
        predictedMs: 0,
        lastPredictionError: 0
      }
    };
  }
  var Trinity = class {
    // Núcleos: acceso directo por compatibilidad (.caine/.abel/.adan) y como
    // órganos tipados de la entidad (.cores), con rol y dominio declarados.
    caine;
    abel;
    adan;
    cores;
    /** Pizarra tipada: único canal de comunicación entre núcleos. */
    bus = new TrinityBlackboard();
    enabled = { caine: true, abel: true, adan: true };
    tilesX;
    tilesY;
    budgetScale = 1;
    // aprendizaje en línea seguro: ajuste por error observado
    learningEnabled;
    lastPlan = null;
    frames = 0;
    cycle = 0;
    persistLearning;
    adanReserve;
    prevPriorities = null;
    tileBias;
    adanBaseBias;
    adanBiasOffset = 0;
    observations = 0;
    errorEma = 0;
    errorBefore = 0;
    errorAfter = 0;
    temporalError = 0;
    temporalEma = 0;
    residualEma = 0;
    motionEstimate = 0;
    effectiveError = 0;
    temporalSamples = 0;
    biasAcceptedLast = false;
    // Gobernador de calidad (dominio de la entidad) y su anti-oscilación:
    // cooldown entre ajustes y dirección del último ajuste aplicado.
    governor = defaultGovernor();
    governorCooldown = 0;
    governorLastDirection = 0;
    // -1 baja calidad, +1 la sube
    governorFramesSinceAdjustment = Number.POSITIVE_INFINITY;
    /** Ajuste pendiente de medir: respuesta real vs predicción del modelo. */
    governorPending = null;
    /** Historial corto de frameMs crudo para medir respuestas a ajustes. */
    governorFrameHistory = [];
    lastPreview = null;
    messagesLastCycle = 0;
    lastDemandMean = 0;
    lastResidualError = 0;
    lastCoverage = 0;
    lastReinforced = 0;
    constructor(world, opts = {}) {
      this.caine = new Caine(world, opts.budgetTotal ?? 5, opts.caineWeights ?? TRAINED_CAINE_WEIGHTS);
      this.abel = new Abel({}, opts.abelWeights ?? TRAINED_ABEL_WEIGHTS);
      this.adan = new Adan(opts.adanWeights ?? TRAINED_ADAN_WEIGHTS);
      this.tilesX = Math.max(1, Math.floor(opts.tilesX ?? 8));
      this.tilesY = Math.max(1, Math.floor(opts.tilesY ?? 6));
      Object.assign(this.enabled, opts.enabled || {});
      this.learningEnabled = opts.learning ?? true;
      this.persistLearning = opts.persistLearning ?? true;
      this.adanReserve = clamp(opts.adanReserve ?? TRINITY_LIMITS.adanReserve, 0, 0.5);
      this.tileBias = new Array(this.tilesX * this.tilesY).fill(0);
      this.adanBaseBias = this.adan.net.biases[this.adan.net.biases.length - 1][0];
      const self = this;
      this.cores = {
        caine: {
          id: "caine",
          name: "Caine",
          role: "mundo, tiles, presupuesto y LOD",
          domain: "presupuesto y LOD por tile",
          core: this.caine,
          get enabled() {
            return self.enabled.caine;
          }
        },
        abel: {
          id: "abel",
          name: "Abel",
          role: "ruido y demanda por p\xEDxel (WASM)",
          domain: "demanda y ruido por p\xEDxel",
          core: this.abel,
          get enabled() {
            return self.enabled.abel;
          }
        },
        adan: {
          id: "adan",
          name: "Ad\xE1n",
          role: "refuerzo de muestras y denoise",
          domain: "refuerzo y error residual",
          core: this.adan,
          get enabled() {
            return self.enabled.adan;
          }
        }
      };
      if (opts.learningState) this.importLearning(opts.learningState);
      else this.loadPersistedLearning();
    }
    /** Activa o apaga un núcleo; Trinity compensa su dominio (degradado). */
    setEnabled(core, on) {
      this.enabled[core] = on;
    }
    /** Foto de la pizarra: último mensaje de cada tipo y contadores. */
    messages() {
      return this.bus.snapshot();
    }
    /**
     * Factor spp realmente aplicado en plan(): lo aprendido por error
     * (budgetScale 0.5..2) combinado con el gobernador de frame
     * (sppScale 0.6..1.3), acotado a 0.3..2.6. Decisión de diseño: se
     * aplica dentro de plan() y no solo se expone, porque así el motor no
     * puede olvidar aplicarlo ni aplicarlo dos veces; es seguro porque el
     * techo por tile y por píxel del arbitraje se calcula ya con este
     * factor y el reparto nunca supera ese techo (allocated <= totalBudget
     * y cada píxel <= min(maxExtra del tile, 14) se mantienen).
     */
    get effectiveBudgetScale() {
      return clamp(
        this.budgetScale * this.governor.sppScale,
        TRINITY_LIMITS.effectiveBudgetScaleMin,
        TRINITY_LIMITS.effectiveBudgetScaleMax
      );
    }
    /** Decisión de calidad vigente sin alimentar un frame nuevo. */
    currentQuality() {
      const g = this.governor;
      return {
        resolutionScale: g.resolutionScale,
        foliageDensity: g.foliageDensity,
        lodBias: g.lodBias,
        sppScale: g.sppScale,
        frameMsEma: g.frameMsEma,
        targetMs: 1e3 / g.targetFps,
        targetFps: g.targetFps,
        overloaded: g.overloaded,
        adjusted: false
      };
    }
    /**
     * Gobernador de calidad dinámico: recibe el frameMs del frame ya
     * renderizado con la decisión anterior y devuelve la calidad del
     * siguiente. Histéresis (baja calidad si la EMA supera el presupuesto
     * un 3%, la recupera solo con un 15% de margen; umbrales más duros si
     * el ajuste revertiría la dirección reciente), cooldown de 10 frames
     * entre ajustes (5 en sobrecarga severa) y pasos acotados por mando.
     *
     * Con aprendizaje activo, el tamaño del ajuste sale del modelo de
     * coste aprendido: se reparte la reducción logarítmica de frameMs
     * necesaria entre mandos según su elasticidad aprendida y su coste
     * visual (follaje/LOD antes que resolución). Sin aprendizaje es un
     * gobernador reactivo simple de pasos fijos. El gobernador es dominio
     * de Trinity: no escribe en dominios de núcleos; publica
     * 'trinity.governor' solo cuando aplica un ajuste.
     */
    governQuality(frameMs, opts) {
      const g = this.governor;
      if (opts?.targetFps !== void 0 && Number.isFinite(opts.targetFps)) {
        g.targetFps = clamp(
          opts.targetFps,
          TRINITY_LIMITS.targetFpsMin,
          TRINITY_LIMITS.targetFpsMax
        );
      }
      const targetMs = 1e3 / g.targetFps;
      if (!Number.isFinite(frameMs) || frameMs <= 0) return this.currentQuality();
      g.frames++;
      this.governorFramesSinceAdjustment++;
      if (this.governorCooldown > 0) this.governorCooldown--;
      const alpha = g.frames === 1 ? 1 : frameMs > g.frameMsEma * 1.4 ? 0.35 : 0.18;
      g.frameMsEma = g.frames === 1 ? frameMs : (1 - alpha) * g.frameMsEma + alpha * frameMs;
      this.governorFrameHistory.push(frameMs);
      if (this.governorFrameHistory.length > 20) this.governorFrameHistory.shift();
      if (g.frameMsEma > targetMs * 1.03) g.overloaded = true;
      else if (g.frameMsEma < targetMs * 0.97) g.overloaded = false;
      if (this.learningEnabled) {
        this.learnCostModel(frameMs);
        this.learnFromAdjustmentResponse();
      }
      const reversing = this.governorFramesSinceAdjustment < 36;
      const overThreshold = targetMs * (reversing && this.governorLastDirection === 1 ? 1.1 : 1.03);
      const underThreshold = targetMs * (reversing && this.governorLastDirection === -1 ? 0.75 : 0.85);
      const severe = g.frameMsEma > targetMs * 1.6;
      let direction = 0;
      if (g.frameMsEma > overThreshold) direction = -1;
      else if (g.frameMsEma < underThreshold && this.qualityBelowMax()) direction = 1;
      const cooldownBlocks = this.governorCooldown > 0 && !(severe && this.governorCooldown <= 4) && !(g.frameMsEma > targetMs * 2.2);
      if (direction === 0 || cooldownBlocks) {
        if (this.learningEnabled && g.frames % 60 === 0) this.persistLearningState();
        return this.currentQuality();
      }
      const deltas = this.qualityDeltas(direction, targetMs, severe);
      const before = { ...g };
      g.resolutionScale = clamp(
        g.resolutionScale + deltas.resolutionScale,
        TRINITY_LIMITS.resolutionScaleMin,
        TRINITY_LIMITS.resolutionScaleMax
      );
      g.foliageDensity = clamp(
        g.foliageDensity + deltas.foliageDensity,
        TRINITY_LIMITS.foliageDensityMin,
        TRINITY_LIMITS.foliageDensityMax
      );
      g.lodBias = clamp(
        g.lodBias + deltas.lodBias,
        TRINITY_LIMITS.lodBiasMin,
        TRINITY_LIMITS.lodBiasMax
      );
      g.sppScale = clamp(
        g.sppScale + deltas.sppScale,
        TRINITY_LIMITS.sppScaleMin,
        TRINITY_LIMITS.sppScaleMax
      );
      const changed = Math.abs(g.resolutionScale - before.resolutionScale) + Math.abs(g.foliageDensity - before.foliageDensity) + Math.abs(g.lodBias - before.lodBias) + Math.abs(g.sppScale - before.sppScale);
      if (changed < 1e-4) return this.currentQuality();
      if (this.learningEnabled) {
        const m = g.costModel;
        const deltaFeatures = [
          Math.log(g.resolutionScale / before.resolutionScale),
          Math.log(g.foliageDensity / before.foliageDensity),
          Math.log(g.sppScale / before.sppScale),
          -(g.lodBias - before.lodBias)
        ];
        const elasticities = [
          m.elasticityResolution,
          m.elasticityFoliage,
          m.elasticitySpp,
          m.elasticityLod
        ];
        const hist = this.governorFrameHistory;
        const meanTail = (end) => {
          const slice = hist.slice(Math.max(0, end - 3), end);
          return slice.reduce((a, b) => a + b, 0) / Math.max(1, slice.length);
        };
        const msBefore = meanTail(hist.length);
        const msAgo = hist.length > 13 ? meanTail(hist.length - 10) : 0;
        const driftPerFrame = msAgo > 0 ? clamp(Math.log(msBefore / msAgo) / 10, -0.03, 0.03) : 0;
        this.governorPending = {
          deltaFeatures,
          predictedLogDelta: elasticities.reduce(
            (a, e, i) => a + e * deltaFeatures[i],
            0
          ),
          msBefore,
          driftPerFrame,
          wait: 0
        };
      }
      g.adjustments++;
      this.governorLastDirection = direction;
      this.governorFramesSinceAdjustment = 0;
      this.governorCooldown = severe ? 5 : 10;
      this.bus.publish({
        type: "trinity.governor",
        from: "trinity",
        cycle: this.cycle,
        resolutionScale: g.resolutionScale,
        foliageDensity: g.foliageDensity,
        lodBias: g.lodBias,
        sppScale: g.sppScale,
        frameMsEma: g.frameMsEma,
        targetMs,
        targetFps: g.targetFps,
        overloaded: g.overloaded,
        adjusted: true
      });
      this.persistLearningState();
      return { ...this.currentQuality(), adjusted: true };
    }
    qualityBelowMax() {
      const g = this.governor;
      return g.resolutionScale < TRINITY_LIMITS.resolutionScaleMax - 1e-6 || g.foliageDensity < TRINITY_LIMITS.foliageDensityMax - 1e-6 || g.lodBias > TRINITY_LIMITS.lodBiasMin + 1e-6 || g.sppScale < TRINITY_LIMITS.sppScaleMax - 1e-6;
    }
    /**
     * Aprende la carga base del modelo de coste con el frame recién
     * medido, renderizado con los mandos vigentes: predicción log-log
     * con rasgos [ln res, ln follaje, ln spp, -lodBias] y baseMs
     * absorbiendo la deriva de carga de la escena. Las elasticidades NO
     * se aprenden frame a frame: la calidad baja justo cuando la carga
     * sube, así que esa atribución se confunde; se aprenden de la
     * respuesta a cada ajuste (learnFromAdjustmentResponse).
     */
    learnCostModel(frameMs) {
      const g = this.governor, m = g.costModel;
      const features = [
        Math.log(g.resolutionScale),
        Math.log(g.foliageDensity),
        Math.log(g.sppScale),
        -g.lodBias
      ];
      const elasticities = [
        m.elasticityResolution,
        m.elasticityFoliage,
        m.elasticitySpp,
        m.elasticityLod
      ];
      const logPred = Math.log(Math.max(0.1, m.baseMs)) + elasticities.reduce((a, e, i) => a + e * features[i], 0);
      m.predictedMs = Math.exp(logPred);
      const err = clamp(Math.log(frameMs) - logPred, -1.5, 1.5);
      m.lastPredictionError = err;
      m.samples++;
      m.baseMs = clamp(
        Math.exp(Math.log(Math.max(0.1, m.baseMs)) + 0.1 * err),
        0.5,
        500
      );
    }
    /**
     * Aprende las elasticidades de la respuesta real a un ajuste: 10
     * frames después, compara el cambio logarítmico observado del
     * frameMs crudo (media de 3 frames antes/después) con el predicho
     * por el modelo y corrige cada elasticidad por LMS según cuánto se
     * movió su mando. Si bajar escala/densidad ahorró menos de lo
     * predicho, las elasticidades bajan y el siguiente ajuste se
     * dimensiona mayor (y viceversa). Cambio por ajuste acotado y
     * elasticidades en rangos físicos con suelo > 0 (ningún mando queda
     * inutilizado por una mala atribución); la deriva de carga estimada
     * por la tendencia previa se resta de lo observado antes de atribuir.
     */
    learnFromAdjustmentResponse() {
      const pending = this.governorPending;
      if (!pending) return;
      pending.wait++;
      if (pending.wait < 10) return;
      this.governorPending = null;
      const m = this.governor.costModel;
      const hist = this.governorFrameHistory;
      const tail = hist.slice(-3);
      const msAfter = tail.reduce((a, b) => a + b, 0) / Math.max(1, tail.length);
      if (pending.msBefore <= 0 || msAfter <= 0) return;
      if (Math.abs(pending.predictedLogDelta) < 0.01) return;
      const observed = Math.log(msAfter / pending.msBefore) - pending.driftPerFrame * pending.wait;
      const err = clamp(observed - pending.predictedLogDelta, -0.3, 0.3);
      const denom = pending.deltaFeatures.reduce((a, d) => a + d * d, 0) + 5e-3;
      const ranges = [[0.4, 3], [0.05, 1.5], [0.03, 1], [0.03, 0.8]];
      const elasticities = [
        m.elasticityResolution,
        m.elasticityFoliage,
        m.elasticitySpp,
        m.elasticityLod
      ];
      const updated = elasticities.map((e, i) => clamp(
        e + clamp(0.2 * err * pending.deltaFeatures[i] / denom, -0.04, 0.04),
        ranges[i][0],
        ranges[i][1]
      ));
      [
        m.elasticityResolution,
        m.elasticityFoliage,
        m.elasticitySpp,
        m.elasticityLod
      ] = updated;
    }
    /**
     * Deltas de calidad para un ajuste. Con aprendizaje: reparte la
     * variación logarítmica de frameMs necesaria (apuntar al 97% del
     * presupuesto al bajar, al 94% al recuperar, con ganancia <1 para no
     * pasarse) entre mandos según capacidad aprendida / coste visual.
     * Sin aprendizaje: pasos fijos reactivos. Siempre pasos acotados
     * (recuperar mueve la mitad que bajar; sobrecarga severa, 1.5x).
     */
    qualityDeltas(direction, targetMs, severe) {
      const g = this.governor;
      const knobs = [
        {
          key: "resolutionScale",
          signDown: -1,
          step: 0.08,
          visual: 1,
          elasticity: g.costModel.elasticityResolution,
          scale: g.resolutionScale,
          min: TRINITY_LIMITS.resolutionScaleMin,
          max: TRINITY_LIMITS.resolutionScaleMax,
          reactive: 0.05
        },
        {
          key: "foliageDensity",
          signDown: -1,
          step: 0.12,
          visual: 0.55,
          elasticity: g.costModel.elasticityFoliage,
          scale: g.foliageDensity,
          min: TRINITY_LIMITS.foliageDensityMin,
          max: TRINITY_LIMITS.foliageDensityMax,
          reactive: 0.08
        },
        {
          key: "lodBias",
          signDown: 1,
          step: 0.25,
          visual: 0.45,
          elasticity: g.costModel.elasticityLod,
          scale: 1,
          min: TRINITY_LIMITS.lodBiasMin,
          max: TRINITY_LIMITS.lodBiasMax,
          reactive: 0.15
        },
        {
          key: "sppScale",
          signDown: -1,
          step: 0.1,
          visual: 0.7,
          elasticity: g.costModel.elasticitySpp,
          scale: g.sppScale,
          min: TRINITY_LIMITS.sppScaleMin,
          max: TRINITY_LIMITS.sppScaleMax,
          reactive: 0.06
        }
      ];
      const stepFactor = (direction === 1 ? 0.55 : 1) * (severe ? 1.5 : 1);
      const deltas = {};
      if (!this.learningEnabled) {
        for (const k of knobs)
          deltas[k.key] = -direction * k.signDown * k.reactive * stepFactor;
        return deltas;
      }
      const neededLog = direction === -1 ? Math.log(g.frameMsEma / (targetMs * 0.97)) : Math.log(targetMs * 0.94 / g.frameMsEma);
      const desiredLog = Math.max(0, neededLog) * (direction === -1 ? 0.9 : 0.55);
      const specs = knobs.map((k) => {
        const sign = -direction * k.signDown;
        const value = g[k.key];
        const room = sign > 0 ? k.max - value : value - k.min;
        const maxMag = Math.min(k.step * stepFactor, Math.max(0, room));
        const capacityLog = k.elasticity >= 0.02 ? k.elasticity * maxMag / k.scale : 0;
        return { ...k, sign, maxMag, capacityLog, weight: capacityLog / k.visual };
      });
      const weightSum = specs.reduce((a, s) => a + s.weight, 0);
      for (const s of specs) {
        if (weightSum <= 1e-12 || s.capacityLog <= 0) {
          deltas[s.key] = 0;
          continue;
        }
        const allocLog = Math.min(s.capacityLog, desiredLog * s.weight / weightSum);
        const mag = Math.min(s.maxMag, allocLog * s.scale / s.elasticity);
        deltas[s.key] = s.sign * mag;
      }
      return deltas;
    }
    plan(previewLum, w, h) {
      const t0 = performance.now();
      const n = w * h, tileCount = this.tilesX * this.tilesY;
      this.cycle++;
      this.frames++;
      const cycle = this.cycle;
      this.bus.beginCycle(cycle);
      this.lastPreview = { lum: Float32Array.from(previewLum), w, h };
      const tilePixels = Array.from({ length: tileCount }, () => []);
      const tileOf = new Int32Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const tx = Math.min(this.tilesX - 1, Math.floor(x * this.tilesX / w));
        const ty = Math.min(this.tilesY - 1, Math.floor(y * this.tilesY / h));
        const t = ty * this.tilesX + tx, i = y * w + x;
        tileOf[i] = t;
        tilePixels[t].push(i);
      }
      let priorities;
      let tiles;
      if (this.enabled.caine) {
        const raw = this.caine.screenTilePriorities(previewLum, w, h, this.tilesX, this.tilesY);
        const rawMean = raw.reduce((a, b) => a + b, 0) / Math.max(1, raw.length);
        const normalized = raw.map((p) => rawMean > 1e-9 ? clamp01(p / (2 * rawMean)) : 0.5);
        const prevDemand = this.bus.last("abel.demand");
        const prevResidual = this.bus.last("adan.residual");
        const mix = TRINITY_LIMITS.caineMix;
        priorities = normalized.map((p, t) => {
          let signal = mix.net * p, weight = mix.net;
          if (prevDemand && prevDemand.tileDemand.length === tileCount) {
            signal += mix.demand * clamp01((prevDemand.tileDemand[t] - 0.15) / 0.25);
            weight += mix.demand;
          }
          if (prevResidual && !prevResidual.degraded && prevResidual.tileResidual.length === tileCount) {
            signal += mix.residual * clamp01(prevResidual.tileResidual[t]);
            weight += mix.residual;
          }
          signal /= weight;
          const prev = this.prevPriorities?.[t];
          const damped = prev === void 0 ? signal : TRINITY_LIMITS.hysteresisNew * signal + (1 - TRINITY_LIMITS.hysteresisNew) * prev;
          return clamp(damped + this.tileBias[t], 0.01, 1);
        });
        tiles = this.caine.allocateBudget(priorities, this.tilesX, this.tilesY);
      } else {
        priorities = new Array(tileCount).fill(0.5);
        tiles = this.caine.allocateBudget(priorities, this.tilesX, this.tilesY).map((t) => ({ ...t, priority: 0.5, maxExtra: TRINITY_LIMITS.maxExtra, lod: 0 }));
      }
      this.prevPriorities = [...priorities];
      const effScale = this.effectiveBudgetScale;
      const tileBudgets = tiles.map((t, ti) => {
        const perPixel = clamp(
          t.targetSpp * effScale - TRINITY_LIMITS.previewSpp,
          0,
          Math.min(t.maxExtra, TRINITY_LIMITS.maxExtra)
        );
        return Math.floor(perPixel * tilePixels[ti].length);
      });
      const totalBudget = tileBudgets.reduce((a, b) => a + b, 0);
      const meanTarget = tiles.reduce((a, t) => a + t.targetSpp, 0) / tiles.length;
      this.bus.publish({
        type: "caine.budget",
        from: "caine",
        cycle,
        tiles,
        totalBudget,
        meanTargetSpp: meanTarget,
        budgetScale: this.budgetScale,
        sppScale: this.governor.sppScale,
        effectiveBudgetScale: effScale,
        degraded: !this.enabled.caine,
        source: this.enabled.caine ? "caine" : "uniforme"
      });
      const t1 = performance.now();
      const adanNoise = this.enabled.adan ? this.adan.predictNoise(previewLum, w, h) : new Float32Array(n);
      let demandNoise;
      let demandSource;
      if (this.enabled.abel) {
        const report = this.abel.analyze(previewLum, w, h, {
          previewSpp: TRINITY_LIMITS.previewSpp,
          targetAverageSpp: clamp(meanTarget * effScale, 2, 16),
          maxExtra: TRINITY_LIMITS.maxExtra
        });
        demandNoise = report.predictedNoise;
        demandSource = "abel";
      } else if (this.enabled.adan) {
        demandNoise = Float32Array.from(adanNoise, (v) => clamp01(0.18 + v));
        demandSource = "adan";
      } else {
        demandNoise = new Float32Array(n).fill(0.5);
        demandSource = "uniforme";
      }
      const tileDemand = new Array(tileCount).fill(0);
      let demandSum = 0, totalDemand = 0;
      for (let i = 0; i < n; i++) {
        tileDemand[tileOf[i]] += demandNoise[i];
        demandSum += demandNoise[i];
        totalDemand += demandNoise[i] * Math.min(tiles[tileOf[i]].maxExtra, TRINITY_LIMITS.maxExtra);
      }
      for (let t = 0; t < tileCount; t++)
        tileDemand[t] = tilePixels[t].length ? tileDemand[t] / tilePixels[t].length : 0;
      this.lastDemandMean = n ? demandSum / n : 0;
      this.bus.publish({
        type: "abel.demand",
        from: "abel",
        cycle,
        meanNoise: this.lastDemandMean,
        tileDemand,
        // Demanda efectiva: el factor combinado (aprendido x gobernador)
        // también escala cuánto caso se hace a Abel; si no, subir el
        // presupuesto no gastaría más cuando la demanda es el límite y el
        // aprendizaje sería inútil. Con sppScale bajo, la demanda efectiva
        // baja en la misma proporción que el techo.
        totalDemand: Math.round(totalDemand * effScale),
        degraded: !this.enabled.abel,
        source: demandSource
      });
      const extra = new Uint8Array(n);
      const reserve = this.enabled.adan ? this.adanReserve : 0;
      let abelAllocated = 0;
      const tileDemandSamples = new Array(tileCount).fill(0);
      for (let t = 0; t < tileCount; t++) {
        const cap = Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra);
        let demandSamples = 0;
        for (const i of tilePixels[t]) demandSamples += demandNoise[i] * cap;
        tileDemandSamples[t] = demandSamples * effScale;
        const amount = Math.min(
          Math.floor(tileBudgets[t] * (1 - reserve)),
          Math.ceil(demandSamples)
        );
        abelAllocated += distribute(extra, tilePixels[t], demandNoise, amount, cap);
      }
      const t2 = performance.now();
      let allocated = abelAllocated;
      let reinforced = 0, candidates = 0;
      const tileSums = new Array(tileCount).fill(0);
      for (let i = 0; i < n; i++) tileSums[tileOf[i]] += extra[i];
      if (this.enabled.adan) {
        const scored = [];
        for (let i = 0; i < n; i++) {
          const t = tileOf[i];
          const threshold = 0.3 - 0.18 * clamp01(tiles[t].priority);
          if (adanNoise[i] > threshold && demandNoise[i] >= 0.22 && extra[i] < Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra)) {
            candidates++;
            scored.push({
              i,
              score: adanNoise[i] * (0.6 + 0.4 * demandNoise[i]) * (0.7 + 0.6 * clamp01(tiles[t].priority))
            });
          }
        }
        scored.sort((a, b) => b.score - a.score || a.i - b.i);
        let remanente = totalBudget - allocated;
        for (const c of scored) {
          if (remanente <= 0) break;
          const t = tileOf[c.i];
          if (tileSums[t] >= tileBudgets[t]) continue;
          extra[c.i]++;
          tileSums[t]++;
          reinforced++;
          allocated++;
          remanente--;
        }
      }
      let refill = 0;
      for (let t = 0; t < tileCount; t++) {
        const cap = Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra);
        const amount = Math.min(
          tileBudgets[t] - tileSums[t],
          Math.max(0, Math.ceil(tileDemandSamples[t]) - tileSums[t])
        );
        refill += distribute(extra, tilePixels[t], demandNoise, amount, cap);
      }
      allocated += refill;
      const tileResidual = new Array(tileCount).fill(0);
      if (this.enabled.adan) {
        for (let i = 0; i < n; i++) {
          const t = tileOf[i];
          const cap = Math.max(1, Math.min(tiles[t].maxExtra, TRINITY_LIMITS.maxExtra));
          const r = clamp01(adanNoise[i] * (1 - extra[i] / cap));
          tileResidual[t] += r * r;
        }
        for (let t = 0; t < tileCount; t++)
          tileResidual[t] = tilePixels[t].length ? clamp01(Math.sqrt(tileResidual[t] / tilePixels[t].length) * 3) : 0;
      }
      this.lastResidualError = n ? tileResidual.reduce((a, r, t) => a + r * tilePixels[t].length, 0) / n : 0;
      this.lastCoverage = !this.enabled.adan ? 0 : candidates === 0 ? 1 : Math.min(1, reinforced / candidates);
      this.lastReinforced = reinforced;
      this.bus.publish({
        type: "adan.residual",
        from: "adan",
        cycle,
        residualError: this.lastResidualError,
        tileResidual,
        coverage: this.lastCoverage,
        reinforced,
        degraded: !this.enabled.adan,
        source: this.enabled.adan ? "adan" : "sin-adan"
      });
      const noise = new Float32Array(n);
      let noiseSum = 0;
      for (let i = 0; i < n; i++) {
        noise[i] = demandSource === "uniforme" ? 0 : Math.max(demandNoise[i], adanNoise[i]);
        noiseSum += noise[i];
      }
      const t3 = performance.now();
      this.messagesLastCycle = this.bus.messagesThisCycle;
      this.lastPlan = {
        width: w,
        height: h,
        extraSamples: extra,
        predictedNoise: noise,
        tiles,
        tilesX: this.tilesX,
        tilesY: this.tilesY,
        meanNoise: n ? noiseSum / n : 0,
        averageSpp: TRINITY_LIMITS.previewSpp + (n ? allocated / n : 0),
        ms: { caine: t1 - t0, abel: t2 - t1, adan: t3 - t2 },
        cycle,
        totalBudget,
        allocatedSamples: allocated,
        reinforcedSamples: reinforced,
        remanente: totalBudget - allocated,
        arbitration: {
          totalBudget,
          tileBudgets,
          abelAllocated,
          reinforced,
          refill,
          allocated,
          remanente: totalBudget - allocated
        },
        messagesPerCycle: this.messagesLastCycle,
        sppScale: this.governor.sppScale,
        effectiveBudgetScale: effScale
      };
      return this.lastPlan;
    }
    /**
     * Ajuste seguro de presupuesto según error observado (MSE preview vs
     * actual). Con motionEstimate > 0 el error se normaliza por movimiento
     * antes de aprender: el error explicado por movimiento interpola hacia
     * el objetivo, así un frame con mucho movimiento ni dispara ni hunde
     * budgetScale. observeFrame pasa su movimiento estimado por aquí.
     */
    observeError(mseObserved, motionEstimate = 0) {
      if (!this.learningEnabled || !Number.isFinite(mseObserved)) return this.budgetScale;
      const target = 6e-4;
      const motion = clamp01(Number.isFinite(motionEstimate) ? motionEstimate : 0);
      const unexplained = (1 - motion) ** 3;
      const effective = Math.max(0, mseObserved) * unexplained + target * motion * motion;
      const ratio = clamp(Math.sqrt(effective / target), 0.7, 1.5);
      this.budgetScale = clamp(
        this.budgetScale * (0.9 + 0.1 * ratio),
        TRINITY_LIMITS.budgetScaleMin,
        TRINITY_LIMITS.budgetScaleMax
      );
      this.persistLearningState();
      return this.budgetScale;
    }
    /**
     * Observa el frame real y aprende de él: error temporal real de la
     * preview contra lo real (temporalError = errorBefore, con EMA),
     * residuo tras el denoise de Adán (residualError = errorAfter, con
     * EMA), sesgo por tile según dónde quedó error, presupuesto según el
     * residuo normalizado por movimiento estimado y ajuste fino del sesgo
     * de salida de Adán solo si reduce el error medido. Las mediciones
     * (errores, EMAs, movimiento) se actualizan siempre; los parámetros
     * aprendidos solo con aprendizaje activo. Sin preview previa de las
     * mismas dimensiones no aprende nada (ok: false).
     */
    observeFrame(actualLum, w, h) {
      const base = {
        ok: false,
        errorBefore: this.errorBefore,
        errorAfter: this.errorAfter,
        budgetScale: this.budgetScale,
        adanBiasOffset: this.adanBiasOffset,
        biasAccepted: false,
        temporalError: this.temporalError,
        temporalEma: this.temporalEma,
        residualError: this.errorAfter,
        residualEma: this.residualEma,
        motionEstimate: this.motionEstimate,
        effectiveError: this.effectiveError
      };
      const preview = this.lastPreview;
      if (!preview || preview.w !== w || preview.h !== h || actualLum.length < w * h)
        return base;
      const actual = Float32Array.from(actualLum).subarray(0, w * h);
      const denoised = this.enabled.adan ? this.adan.denoise(preview.lum, w, h) : preview.lum;
      this.errorBefore = mse(preview.lum, actual);
      this.errorAfter = mse(denoised, actual);
      this.temporalError = this.errorBefore;
      this.motionEstimate = this.estimateMotion(preview.lum, actual, w, h);
      const motion = this.motionEstimate;
      this.effectiveError = this.errorAfter * (1 - motion) ** 3 + 6e-4 * motion * motion;
      this.temporalSamples++;
      this.temporalEma = this.temporalSamples === 1 ? this.temporalError : 0.9 * this.temporalEma + 0.1 * this.temporalError;
      this.residualEma = this.temporalSamples === 1 ? this.errorAfter : 0.9 * this.residualEma + 0.1 * this.errorAfter;
      this.biasAcceptedLast = false;
      if (this.learningEnabled) {
        this.observations++;
        this.errorEma = this.observations === 1 ? this.errorAfter : 0.9 * this.errorEma + 0.1 * this.errorAfter;
        this.observeError(this.errorAfter, motion);
        this.learnTileBias(denoised, actual, w, h, 1 - 0.8 * motion);
        if (this.enabled.adan && motion < 0.7)
          this.biasAcceptedLast = this.tuneAdanBias(preview.lum, actual, w, h);
        this.bus.publish({
          type: "trinity.learning",
          from: "trinity",
          cycle: this.cycle,
          errorBefore: this.errorBefore,
          errorAfter: this.errorAfter,
          budgetScale: this.budgetScale,
          adanBiasOffset: this.adanBiasOffset,
          temporalError: this.temporalError,
          temporalEma: this.temporalEma,
          motionEstimate: motion,
          residualError: this.errorAfter
        });
        this.persistLearningState();
      }
      return {
        ok: true,
        errorBefore: this.errorBefore,
        errorAfter: this.errorAfter,
        budgetScale: this.budgetScale,
        adanBiasOffset: this.adanBiasOffset,
        biasAccepted: this.biasAcceptedLast,
        temporalError: this.temporalError,
        temporalEma: this.temporalEma,
        residualError: this.errorAfter,
        residualEma: this.residualEma,
        motionEstimate: motion,
        effectiveError: this.effectiveError
      };
    }
    /**
     * Movimiento estimado 0..1 a partir del error temporal preview-real.
     * El ruido estocástico es incoherente entre píxeles vecinos y el
     * denoise lo reduce; el movimiento produce error con signo coherente
     * en regiones (autocorrelación horizontal alta) que el denoise no
     * puede quitar (residuo ≈ error temporal). Se combina ambas señales,
     * escaladas por la magnitud del error para que un error diminuto no
     * cuente como movimiento.
     */
    estimateMotion(preview, actual, w, h) {
      let sumSq = 0, sumCross = 0;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const d = preview[row + x] - actual[row + x];
          sumSq += d * d;
          if (x + 1 < w) sumCross += d * (preview[row + x + 1] - actual[row + x + 1]);
        }
      }
      if (sumSq <= 1e-12) return 0;
      const coherence = clamp01(sumCross / sumSq);
      const residualRatio = this.errorBefore > 1e-12 ? clamp01((this.errorAfter / this.errorBefore - 0.35) / 0.65) : 0;
      const magnitude = clamp01(Math.sqrt(this.temporalError) / 0.08);
      return clamp01((0.65 * coherence + 0.35 * residualRatio) * magnitude);
    }
    /**
     * Sesgo por tile: sube donde el error residual supera la media.
     * stepScale (0..1) lo amortigua cuando hay movimiento: paso y
     * decaimiento se reducen en la misma proporción.
     */
    learnTileBias(denoised, actual, w, h, stepScale = 1) {
      const tileCount = this.tilesX * this.tilesY;
      const sums = new Float64Array(tileCount), counts = new Float64Array(tileCount);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const tx = Math.min(this.tilesX - 1, Math.floor(x * this.tilesX / w));
        const ty = Math.min(this.tilesY - 1, Math.floor(y * this.tilesY / h));
        const t = ty * this.tilesX + tx, i = y * w + x;
        const e = denoised[i] - actual[i];
        sums[t] += e * e;
        counts[t]++;
      }
      const norms = Array.from({ length: tileCount }, (_, t) => clamp01(Math.sqrt(counts[t] ? sums[t] / counts[t] : 0) / 0.08));
      const mean = norms.reduce((a, b) => a + b, 0) / tileCount;
      for (let t = 0; t < tileCount; t++) {
        this.tileBias[t] = clamp(
          this.tileBias[t] * (1 - 0.05 * stepScale) + 0.02 * stepScale * (norms[t] - mean),
          -TRINITY_LIMITS.tileBiasMax,
          TRINITY_LIMITS.tileBiasMax
        );
      }
    }
    /**
     * Ajuste fino del sesgo de salida de Adán: prueba +-paso (dentro de
     * +-0.15) y conserva solo el que reduce el MSE entre el ruido predicho
     * y el ruido observado |preview - real| normalizado. Si ninguno mejora,
     * revierte al sesgo anterior.
     */
    tuneAdanBias(preview, actual, w, h) {
      const proxy = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) proxy[i] = clamp01(Math.abs(preview[i] - actual[i]) / 0.25);
      const biasLayer = this.adan.net.biases[this.adan.net.biases.length - 1];
      const apply = (offset) => {
        biasLayer[0] = this.adanBaseBias + offset;
      };
      apply(this.adanBiasOffset);
      const currentError = mse(this.adan.predictNoise(preview, w, h), proxy);
      let bestOffset = this.adanBiasOffset, bestError = currentError;
      for (const delta of [TRINITY_LIMITS.adanBiasStep, -TRINITY_LIMITS.adanBiasStep]) {
        const trial = clamp(
          this.adanBiasOffset + delta,
          -TRINITY_LIMITS.adanBiasOffsetMax,
          TRINITY_LIMITS.adanBiasOffsetMax
        );
        if (trial === this.adanBiasOffset) continue;
        apply(trial);
        const err = mse(this.adan.predictNoise(preview, w, h), proxy);
        if (err < bestError - 1e-9) {
          bestError = err;
          bestOffset = trial;
        }
      }
      apply(bestOffset);
      const accepted = bestOffset !== this.adanBiasOffset;
      this.adanBiasOffset = bestOffset;
      return accepted;
    }
    /** Estado de aprendizaje serializable (versión 2, con gobernador). */
    exportLearning() {
      const g = this.governor;
      return {
        version: 2,
        budgetScale: this.budgetScale,
        tileBias: [...this.tileBias],
        adanBiasOffset: this.adanBiasOffset,
        observations: this.observations,
        errorEma: this.errorEma,
        temporalEma: this.temporalEma,
        governor: {
          resolutionScale: g.resolutionScale,
          foliageDensity: g.foliageDensity,
          lodBias: g.lodBias,
          sppScale: g.sppScale,
          frameMsEma: g.frameMsEma,
          targetFps: g.targetFps,
          overloaded: g.overloaded,
          frames: g.frames,
          adjustments: g.adjustments,
          costModel: { ...g.costModel }
        }
      };
    }
    /**
     * Importa un estado previo v1 o v2, acotando cada valor a sus límites
     * duros. Un v1 migra: conserva presupuesto/sesgos y el gobernador
     * arranca por defecto (calidad plena, elasticidades previas).
     */
    importLearning(state) {
      if (!state || typeof state !== "object") return false;
      const s = state;
      if (s.version !== 1 && s.version !== 2) return false;
      const num = (v) => typeof v === "number" && Number.isFinite(v) ? v : null;
      const budgetScale = num(s.budgetScale);
      if (budgetScale !== null) {
        this.budgetScale = clamp(
          budgetScale,
          TRINITY_LIMITS.budgetScaleMin,
          TRINITY_LIMITS.budgetScaleMax
        );
      }
      if (Array.isArray(s.tileBias)) {
        this.tileBias = Array.from({ length: this.tilesX * this.tilesY }, (_, t) => clamp(
          Number(s.tileBias?.[t]) || 0,
          -TRINITY_LIMITS.tileBiasMax,
          TRINITY_LIMITS.tileBiasMax
        ));
      }
      const adanBiasOffset = num(s.adanBiasOffset);
      if (adanBiasOffset !== null) {
        this.adanBiasOffset = clamp(
          adanBiasOffset,
          -TRINITY_LIMITS.adanBiasOffsetMax,
          TRINITY_LIMITS.adanBiasOffsetMax
        );
        const biasLayer = this.adan.net.biases[this.adan.net.biases.length - 1];
        biasLayer[0] = this.adanBaseBias + this.adanBiasOffset;
      }
      const observations = num(s.observations);
      if (observations !== null)
        this.observations = Math.max(0, Math.floor(observations));
      const errorEma = num(s.errorEma);
      if (errorEma !== null) this.errorEma = Math.max(0, errorEma);
      if (s.version === 2) {
        const temporalEma = num(s.temporalEma);
        if (temporalEma !== null) {
          this.temporalEma = Math.max(0, temporalEma);
          if (this.temporalEma > 0) this.temporalSamples = Math.max(1, this.temporalSamples);
        }
        const gov = s.governor;
        if (gov && typeof gov === "object") this.importGovernor(gov, num);
      }
      return true;
    }
    /** Importa el gobernador acotando mandos, EMA y modelo de coste. */
    importGovernor(gov, num) {
      const g = this.governor;
      const res = num(gov.resolutionScale), fol = num(gov.foliageDensity);
      const lod = num(gov.lodBias), spp = num(gov.sppScale);
      const ema = num(gov.frameMsEma), fps = num(gov.targetFps);
      if (res !== null) g.resolutionScale = clamp(
        res,
        TRINITY_LIMITS.resolutionScaleMin,
        TRINITY_LIMITS.resolutionScaleMax
      );
      if (fol !== null) g.foliageDensity = clamp(
        fol,
        TRINITY_LIMITS.foliageDensityMin,
        TRINITY_LIMITS.foliageDensityMax
      );
      if (lod !== null) g.lodBias = clamp(
        lod,
        TRINITY_LIMITS.lodBiasMin,
        TRINITY_LIMITS.lodBiasMax
      );
      if (spp !== null) g.sppScale = clamp(
        spp,
        TRINITY_LIMITS.sppScaleMin,
        TRINITY_LIMITS.sppScaleMax
      );
      if (ema !== null) g.frameMsEma = clamp(ema, 0, 1e3);
      if (fps !== null) g.targetFps = clamp(
        fps,
        TRINITY_LIMITS.targetFpsMin,
        TRINITY_LIMITS.targetFpsMax
      );
      if (typeof gov.overloaded === "boolean") g.overloaded = gov.overloaded;
      const frames = num(gov.frames), adjustments = num(gov.adjustments);
      if (frames !== null) g.frames = Math.max(0, Math.floor(frames));
      if (adjustments !== null) g.adjustments = Math.max(0, Math.floor(adjustments));
      const m = gov.costModel;
      if (m && typeof m === "object") {
        const cm = g.costModel;
        const base = num(m.baseMs), samples = num(m.samples);
        const eRes = num(m.elasticityResolution), eFol = num(m.elasticityFoliage);
        const eSpp = num(m.elasticitySpp), eLod = num(m.elasticityLod);
        const predicted = num(m.predictedMs), predErr = num(m.lastPredictionError);
        if (base !== null) cm.baseMs = clamp(base, 0.5, 500);
        if (eRes !== null) cm.elasticityResolution = clamp(eRes, 0.4, 3);
        if (eFol !== null) cm.elasticityFoliage = clamp(eFol, 0.05, 1.5);
        if (eSpp !== null) cm.elasticitySpp = clamp(eSpp, 0.03, 1);
        if (eLod !== null) cm.elasticityLod = clamp(eLod, 0.03, 0.8);
        if (samples !== null) cm.samples = Math.max(0, Math.floor(samples));
        if (predicted !== null) cm.predictedMs = clamp(predicted, 0, 1e3);
        if (predErr !== null) cm.lastPredictionError = clamp(predErr, -1.5, 1.5);
      }
    }
    /** Olvida lo aprendido: presupuesto, sesgos, gobernador y persistencia. */
    resetLearning() {
      this.budgetScale = 1;
      this.tileBias = new Array(this.tilesX * this.tilesY).fill(0);
      this.adanBiasOffset = 0;
      const biasLayer = this.adan.net.biases[this.adan.net.biases.length - 1];
      biasLayer[0] = this.adanBaseBias;
      this.observations = 0;
      this.errorEma = 0;
      this.errorBefore = 0;
      this.errorAfter = 0;
      this.temporalError = 0;
      this.temporalEma = 0;
      this.residualEma = 0;
      this.motionEstimate = 0;
      this.effectiveError = 0;
      this.temporalSamples = 0;
      this.governor = defaultGovernor();
      this.governorPending = null;
      this.governorFrameHistory = [];
      this.governorCooldown = 0;
      this.governorLastDirection = 0;
      this.governorFramesSinceAdjustment = Number.POSITIVE_INFINITY;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.removeItem(TRINITY_LEARNING_STORAGE_KEY);
          localStorage.removeItem(TRINITY_LEARNING_STORAGE_KEY_V1);
        }
      } catch {
      }
    }
    loadPersistedLearning() {
      if (!this.persistLearning) return;
      try {
        if (typeof localStorage === "undefined") return;
        const raw = localStorage.getItem(TRINITY_LEARNING_STORAGE_KEY) ?? localStorage.getItem(TRINITY_LEARNING_STORAGE_KEY_V1);
        if (raw) this.importLearning(JSON.parse(raw));
      } catch {
      }
    }
    persistLearningState() {
      if (!this.persistLearning) return;
      try {
        if (typeof localStorage === "undefined") return;
        localStorage.setItem(
          TRINITY_LEARNING_STORAGE_KEY,
          JSON.stringify(this.exportLearning())
        );
        localStorage.removeItem(TRINITY_LEARNING_STORAGE_KEY_V1);
      } catch {
      }
    }
    diagnostics() {
      const p = this.lastPlan;
      const snap = this.bus.snapshot();
      const lastMessages = {};
      for (const [type, msg] of Object.entries(snap.last)) {
        const { type: _t, ...rest } = msg;
        const summary = { type };
        for (const [k, v] of Object.entries(rest))
          if (!Array.isArray(v)) summary[k] = v;
        lastMessages[type] = summary;
      }
      return {
        enabled: { ...this.enabled },
        frames: this.frames,
        budgetScale: this.budgetScale,
        meanNoise: p?.meanNoise ?? 0,
        averageSpp: p?.averageSpp ?? 0,
        tiles: p?.tiles.length ?? 0,
        tileTargetRange: p ? [Math.min(...p.tiles.map((t) => t.targetSpp)), Math.max(...p.tiles.map((t) => t.targetSpp))] : [0, 0],
        ms: p?.ms ?? { caine: 0, abel: 0, adan: 0 },
        abelUsedWasm: this.abel.usedWasm,
        // Extensión Apex 9: entidad única, comunicación, arbitraje y aprendizaje.
        cycle: this.cycle,
        cores: {
          caine: {
            enabled: this.enabled.caine,
            role: this.cores.caine.role,
            domain: this.cores.caine.domain,
            priorityRange: p ? [Math.min(...p.tiles.map((t) => t.priority)), Math.max(...p.tiles.map((t) => t.priority))] : [0, 0]
          },
          abel: {
            enabled: this.enabled.abel,
            role: this.cores.abel.role,
            domain: this.cores.abel.domain,
            usedWasm: this.abel.usedWasm,
            meanDemand: this.lastDemandMean
          },
          adan: {
            enabled: this.enabled.adan,
            role: this.cores.adan.role,
            domain: this.cores.adan.domain,
            reinforced: this.lastReinforced,
            residualError: this.lastResidualError,
            coverage: this.lastCoverage
          }
        },
        messagesPerCycle: this.messagesLastCycle,
        totalMessages: snap.totalMessages,
        lastMessages,
        arbitration: p ? {
          totalBudget: p.arbitration.totalBudget,
          allocated: p.arbitration.allocated,
          abelAllocated: p.arbitration.abelAllocated,
          reinforced: p.arbitration.reinforced,
          refill: p.arbitration.refill,
          remanente: p.arbitration.remanente
        } : null,
        learning: {
          enabled: this.learningEnabled,
          observations: this.observations,
          budgetScale: this.budgetScale,
          learnedBudgetScale: this.budgetScale,
          errorBefore: this.errorBefore,
          errorAfter: this.errorAfter,
          errorEma: this.errorEma,
          // Error temporal real y residuo tras denoise, con sus EMA y el
          // movimiento estimado que normaliza el aprendizaje (Apex 10).
          temporalError: this.temporalError,
          temporalEma: this.temporalEma,
          residualError: this.errorAfter,
          residualEma: this.residualEma,
          motionEstimate: this.motionEstimate,
          effectiveError: this.effectiveError,
          tileBiasRange: [Math.min(...this.tileBias), Math.max(...this.tileBias)],
          adanBiasOffset: this.adanBiasOffset,
          biasAcceptedLast: this.biasAcceptedLast
        },
        // Gobernador de calidad dinámico y su modelo de coste (Apex 10).
        governor: {
          resolutionScale: this.governor.resolutionScale,
          foliageDensity: this.governor.foliageDensity,
          lodBias: this.governor.lodBias,
          sppScale: this.governor.sppScale,
          effectiveBudgetScale: this.effectiveBudgetScale,
          frameMsEma: this.governor.frameMsEma,
          targetFps: this.governor.targetFps,
          targetMs: 1e3 / this.governor.targetFps,
          overloaded: this.governor.overloaded,
          frames: this.governor.frames,
          adjustments: this.governor.adjustments,
          cooldownFrames: this.governorCooldown,
          costModel: { ...this.governor.costModel }
        },
        errorBefore: this.errorBefore,
        errorAfter: this.errorAfter,
        temporalError: this.temporalError,
        temporalEma: this.temporalEma,
        learnedBudgetScale: this.budgetScale
      };
    }
  };

  // src/engine/gltf.ts
  var COMP = {
    5120: { arr: Int8Array, size: 1 },
    5121: { arr: Uint8Array, size: 1 },
    5122: { arr: Int16Array, size: 2 },
    5123: { arr: Uint16Array, size: 2 },
    5125: { arr: Uint32Array, size: 4 },
    5126: { arr: Float32Array, size: 4 }
  };
  var TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  async function loadGLTF(urlOrBuffer) {
    let json, bin = null;
    if (typeof urlOrBuffer === "string") {
      const res = await fetch(urlOrBuffer);
      if (!res.ok) throw new Error(`GLTF: HTTP ${res.status} en ${urlOrBuffer}`);
      const buf = await res.arrayBuffer();
      ({ json, bin } = parseContainer(buf));
      if (!bin && json.buffers?.[0]?.uri && !json.buffers[0].uri.startsWith("data:")) {
        const base = urlOrBuffer.slice(0, urlOrBuffer.lastIndexOf("/") + 1);
        bin = await (await fetch(base + json.buffers[0].uri)).arrayBuffer();
      }
    } else ({ json, bin } = parseContainer(urlOrBuffer));
    if (!bin && json.buffers?.[0]?.uri?.startsWith("data:")) {
      const b64 = json.buffers[0].uri.split(",")[1];
      bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
    }
    if (!bin) throw new Error("GLTF: sin buffer binario");
    const accessor = (idx) => {
      const acc = json.accessors[idx], view = json.bufferViews[acc.bufferView];
      const comp = COMP[acc.componentType], n = TYPE_N[acc.type];
      const byteOffset = (view.byteOffset || 0) + (acc.byteOffset || 0);
      const stride = view.byteStride;
      if (!stride || stride === comp.size * n) {
        return { data: new comp.arr(bin, byteOffset, acc.count * n), itemSize: n, count: acc.count };
      }
      const out = new comp.arr(acc.count * n);
      const src = new Uint8Array(bin);
      const tmp = new DataView(bin);
      for (let i = 0; i < acc.count; i++) for (let k = 0; k < n; k++) {
        const off = byteOffset + i * stride + k * comp.size;
        out[i * n + k] = comp.arr === Float32Array ? tmp.getFloat32(off, true) : comp.arr === Uint32Array ? tmp.getUint32(off, true) : comp.arr === Uint16Array ? tmp.getUint16(off, true) : comp.arr === Int16Array ? tmp.getInt16(off, true) : src[off];
      }
      return { data: out, itemSize: n, count: acc.count };
    };
    const toFloat = (a) => a.data instanceof Float32Array ? a.data : Float32Array.from(a.data);
    const textureCache = /* @__PURE__ */ new Map();
    const loadTexture = (texIdx) => {
      if (!textureCache.has(texIdx)) {
        textureCache.set(texIdx, (async () => {
          const tex = json.textures[texIdx], img = json.images[tex.source];
          let blob;
          if (img.uri?.startsWith("data:")) blob = await (await fetch(img.uri)).blob();
          else if (img.bufferView !== void 0) {
            const view = json.bufferViews[img.bufferView];
            blob = new Blob(
              [new Uint8Array(bin, view.byteOffset || 0, view.byteLength)],
              { type: img.mimeType || "image/png" }
            );
          } else return null;
          return createImageBitmap(blob);
        })().catch(() => null));
      }
      return textureCache.get(texIdx);
    };
    const materials = [];
    for (const m of json.materials || []) {
      const pbr = m.pbrMetallicRoughness || {};
      const c = pbr.baseColorFactor || [1, 1, 1, 1];
      const mat = new Material({
        albedo: new Color(c[0], c[1], c[2]),
        metallic: pbr.metallicFactor ?? 1,
        roughness: pbr.roughnessFactor ?? 1,
        // BLEND con alfa 1 (JPEG sin canal alfa, p.ej. follaje Poly Haven) se trata opaco:
        // si no, el follaje se ordena como cristal y se ve mal.
        transparent: m.alphaMode === "BLEND" && (c[3] ?? 1) < 0.999,
        opacity: c[3] ?? 1,
        side: m.doubleSided ? "double" : "front"
      });
      if (m.emissiveFactor) mat.emissive = new Color(...m.emissiveFactor);
      if (pbr.baseColorTexture) mat.albedoMap = await loadTexture(pbr.baseColorTexture.index);
      if (m.normalTexture) mat.normalMap = await loadTexture(m.normalTexture.index);
      materials.push(mat);
    }
    const defaultMat = new Material({ albedo: new Color(0.8, 0.8, 0.8), roughness: 0.6 });
    let meshCount = 0, triCount = 0;
    const buildNode = (nodeIdx) => {
      const node = json.nodes[nodeIdx];
      const obj = new Object3D();
      obj.name = node.name || "";
      if (node.translation) obj.position.set(...node.translation);
      if (node.rotation) obj.rotation.set(node.rotation[0], node.rotation[1], node.rotation[2], node.rotation[3]);
      if (node.scale) obj.scale.set(...node.scale);
      if (node.matrix) {
        const e = node.matrix;
        obj.position.set(e[12], e[13], e[14]);
        obj.scale.set(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
      }
      if (node.mesh !== void 0) {
        for (const prim of json.meshes[node.mesh].primitives) {
          const geo = new Geometry();
          const pos = accessor(prim.attributes.POSITION);
          geo.setAttribute("position", toFloat(pos), 3);
          if (prim.attributes.NORMAL !== void 0)
            geo.setAttribute("normal", toFloat(accessor(prim.attributes.NORMAL)), 3);
          if (prim.attributes.TEXCOORD_0 !== void 0)
            geo.setAttribute("uv", toFloat(accessor(prim.attributes.TEXCOORD_0)), 2);
          if (prim.attributes.COLOR_0 !== void 0) {
            const col = accessor(prim.attributes.COLOR_0);
            geo.setAttribute("color", toFloat(col), col.itemSize);
          }
          if (prim.indices !== void 0) {
            const idx = accessor(prim.indices);
            geo.setIndex(Uint32Array.from(idx.data));
            triCount += idx.count / 3;
          } else triCount += pos.count / 3;
          if (!geo.attributes.normal) geo.computeNormals();
          const mesh = new Mesh(geo, prim.material !== void 0 ? materials[prim.material] : defaultMat);
          mesh.name = node.name || "";
          obj.add(mesh);
          meshCount++;
        }
      }
      for (const child of node.children || []) obj.add(buildNode(child));
      return obj;
    };
    const root = new Object3D();
    const scene = json.scenes[json.scene || 0];
    for (const n of scene.nodes) root.add(buildNode(n));
    return { root, meshes: meshCount, triangles: Math.round(triCount) };
  }
  function parseContainer(buf) {
    const view = new DataView(buf);
    if (view.getUint32(0, true) === 1179937895) {
      const jsonLen = view.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
      let bin = null;
      const off = 20 + jsonLen;
      if (off + 8 <= buf.byteLength) {
        const binLen = view.getUint32(off, true);
        bin = buf.slice(off + 8, off + 8 + binLen);
      }
      return { json, bin };
    }
    return { json: JSON.parse(new TextDecoder().decode(buf)), bin: null };
  }
  function makeTestGLB() {
    const pos = [], nrm = [], uv = [], idx = [];
    const quad = (a, b, c, d, n) => {
      const base = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      for (let i = 0; i < 4; i++) nrm.push(...n);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    quad([-2, 0, 2], [2, 0, 2], [2, 3, 2], [-2, 3, 2], [0, 0, 1]);
    quad([2, 0, -2], [-2, 0, -2], [-2, 3, -2], [2, 3, -2], [0, 0, -1]);
    quad([2, 0, 2], [2, 0, -2], [2, 3, -2], [2, 3, 2], [1, 0, 0]);
    quad([-2, 0, -2], [-2, 0, 2], [-2, 3, 2], [-2, 3, -2], [-1, 0, 0]);
    quad([-2.4, 3, 2.4], [2.4, 3, 2.4], [0, 5, 2.4], [0, 5, 2.4], [0, 0.6, 0.8]);
    quad([2.4, 3, -2.4], [-2.4, 3, -2.4], [0, 5, -2.4], [0, 5, -2.4], [0, 0.6, -0.8]);
    quad([-2.4, 3, 2.4], [0, 5, 2.4], [0, 5, -2.4], [-2.4, 3, -2.4], [-0.8, 0.6, 0]);
    quad([0, 5, 2.4], [2.4, 3, 2.4], [2.4, 3, -2.4], [0, 5, -2.4], [0.8, 0.6, 0]);
    const bin = new Float32Array([...pos, ...nrm, ...uv]);
    const idxArr = new Uint32Array(idx);
    const binBytes = new Uint8Array(bin.byteLength + idxArr.byteLength);
    binBytes.set(new Uint8Array(bin.buffer), 0);
    binBytes.set(new Uint8Array(idxArr.buffer), bin.byteLength);
    const vcount = pos.length / 3;
    const json = {
      asset: { version: "2.0", generator: "PriomGL Apex 8 test" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0, name: "casa-glb" }],
      meshes: [{ primitives: [
        { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 },
        { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 4, material: 1 }
      ] }],
      materials: [
        { name: "paredes", pbrMetallicRoughness: { baseColorFactor: [0.92, 0.78, 0.58, 1], metallicFactor: 0, roughnessFactor: 0.9 } },
        { name: "tejado", pbrMetallicRoughness: { baseColorFactor: [0.62, 0.24, 0.16, 1], metallicFactor: 0, roughnessFactor: 0.85 } }
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: vcount, type: "VEC3", min: [-2.4, 0, -2.4], max: [2.4, 5, 2.4] },
        { bufferView: 1, componentType: 5126, count: vcount, type: "VEC3" },
        { bufferView: 2, componentType: 5126, count: vcount, type: "VEC2" },
        { bufferView: 3, componentType: 5125, count: 24, type: "SCALAR" },
        { bufferView: 4, componentType: 5125, count: idx.length - 24, type: "SCALAR" }
      ],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: pos.length * 4 },
        { buffer: 0, byteOffset: pos.length * 4, byteLength: nrm.length * 4 },
        { buffer: 0, byteOffset: (pos.length + nrm.length) * 4, byteLength: uv.length * 4 },
        { buffer: 0, byteOffset: bin.byteLength, byteLength: 24 * 4 },
        { buffer: 0, byteOffset: bin.byteLength + 24 * 4, byteLength: idxArr.byteLength - 24 * 4 }
      ],
      buffers: [{ byteLength: binBytes.byteLength }]
    };
    const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
    const pad4 = (n) => (4 - n % 4) % 4;
    const total = 12 + 8 + jsonBytes.length + pad4(jsonBytes.length) + 8 + binBytes.length + pad4(binBytes.length);
    const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
    dv.setUint32(0, 1179937895, true);
    dv.setUint32(4, 2, true);
    dv.setUint32(8, total, true);
    dv.setUint32(12, jsonBytes.length + pad4(jsonBytes.length), true);
    dv.setUint32(16, 1313821514, true);
    u8.set(jsonBytes, 20);
    u8.fill(32, 20 + jsonBytes.length, 20 + jsonBytes.length + pad4(jsonBytes.length));
    const bo = 20 + jsonBytes.length + pad4(jsonBytes.length);
    dv.setUint32(bo, binBytes.length + pad4(binBytes.length), true);
    dv.setUint32(bo + 4, 5130562, true);
    u8.set(binBytes, bo + 8);
    return out;
  }

  // src/engine/world.ts
  function mergeGeometries(parts) {
    const pos = [], nrm = [], uv = [], col = [], idx = [];
    let base = 0;
    for (const part of parts) {
      const g = part.geo, p = g.attributes.position.data;
      const n = g.attributes.normal?.data, u = g.attributes.uv?.data;
      const c = part.color || [1, 1, 1];
      const rot = part.rotY || 0, cos = Math.cos(rot), sin = Math.sin(rot);
      const rotX = part.rotX || 0, cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const rotZ = part.rotZ || 0, cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);
      const sx = part.sx ?? 1, sy = part.sy ?? 1, sz = part.sz ?? 1;
      const rot3 = (x, y, z) => {
        let a = x * cosZ - y * sinZ, b = x * sinZ + y * cosZ, c2 = z;
        const b2 = b * cosX - c2 * sinX, c22 = b * sinX + c2 * cosX;
        return [a * cos + c22 * sin, b2, -a * sin + c22 * cos];
      };
      for (let i = 0; i < p.length / 3; i++) {
        const [rx, ry, rz] = rot3(p[i * 3] * sx, p[i * 3 + 1] * sy, p[i * 3 + 2] * sz);
        pos.push(rx + (part.x || 0), ry + (part.y || 0), rz + (part.z || 0));
        if (n) {
          const [nx, ny, nz] = rot3(n[i * 3] / sx, n[i * 3 + 1] / sy, n[i * 3 + 2] / sz);
          const l = Math.hypot(nx, ny, nz) || 1;
          nrm.push(nx / l, ny / l, nz / l);
        } else nrm.push(0, 1, 0);
        uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0);
        col.push(c[0], c[1], c[2]);
      }
      const indices = g.indices || Array.from({ length: p.length / 3 }, (_, i) => i);
      for (const i of indices) idx.push(base + i);
      base += p.length / 3;
    }
    const geo = new Geometry();
    geo.setAttribute("position", pos, 3).setAttribute("normal", nrm, 3).setAttribute("uv", uv, 2).setAttribute("color", col, 3).setIndex(idx);
    return geo;
  }
  var TREE_SPECIES = ["oak", "birch", "pine"];
  function cardsGeometry(cards, canopyCenter) {
    const pos = [], nrm = [], uv = [], col = [], idx = [];
    let base = 0;
    for (const card of cards) {
      const cy = Math.cos(card.yaw), sy = Math.sin(card.yaw);
      const cp = Math.cos(card.pitch), sp = Math.sin(card.pitch);
      const cr = Math.cos(card.roll), sr = Math.sin(card.roll);
      const rot = (x, y, z) => {
        const a = x * cr - y * sr, b = x * sr + y * cr;
        const b2 = b * cp - z * sp, c2 = b * sp + z * cp;
        return [a * cy + c2 * sy, b2, -a * sy + c2 * cy];
      };
      const right = rot(1, 0, 0), up = rot(0, 1, 0);
      let nx = card.cx - canopyCenter[0], ny = card.cy - canopyCenter[1] + 0.9, nz = card.cz - canopyCenter[2];
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const h = card.size / 2;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [sx, sy2] of corners) {
        pos.push(
          card.cx + (right[0] * sx + up[0] * sy2) * h,
          card.cy + (right[1] * sx + up[1] * sy2) * h,
          card.cz + (right[2] * sx + up[2] * sy2) * h
        );
        nrm.push(nx, ny, nz);
        uv.push(sx * 0.5 + 0.5, sy2 * 0.5 + 0.5);
        col.push(card.color[0], card.color[1], card.color[2]);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      base += 4;
    }
    const geo = new Geometry();
    geo.setAttribute("position", pos, 3).setAttribute("normal", nrm, 3).setAttribute("uv", uv, 2).setAttribute("color", col, 3).setIndex(idx);
    return geo;
  }
  var SPECIES_SHAPE = {
    oak: { trunkH: 3.6, trunkR: 0.34, canopyY: 5, canopyR: 2.35, canopySquash: 0.82, cardsNear: 26, cardSize: [2, 3.1], branches: 6 },
    birch: { trunkH: 4.6, trunkR: 0.2, canopyY: 5.9, canopyR: 1.75, canopySquash: 1.05, cardsNear: 22, cardSize: [1.6, 2.5], branches: 5 },
    pine: { trunkH: 5.4, trunkR: 0.26, canopyY: 5.2, canopyR: 1.65, canopySquash: 1.35, cardsNear: 22, cardSize: [1.9, 2.9], branches: 7 }
  };
  function speciesTreeGeometry(species, seed = 1, lod = 0) {
    const rng = new Rng(seed * 31 + species.length * 7 + lod);
    const shape = SPECIES_SHAPE[species];
    const trunkParts = [{
      geo: Primitives.cylinder(shape.trunkR * 0.55, shape.trunkR, shape.trunkH, 7),
      y: shape.trunkH / 2,
      color: species === "birch" ? [1.25, 1.2, 1.1] : [0.85, 0.72, 0.58]
    }];
    for (let i = 0; i < shape.branches; i++) {
      const ang = i / shape.branches * Math.PI * 2 + rng.range(-0.4, 0.4);
      const tilt = species === "pine" ? rng.range(0.9, 1.25) : rng.range(0.55, 0.95);
      const len = species === "pine" ? rng.range(1.2, 1.9) : rng.range(1.5, 2.3);
      const yBase = shape.trunkH * rng.range(0.62, 0.98);
      trunkParts.push({
        geo: Primitives.cylinder(0.035, 0.11, len, 5),
        x: Math.cos(ang) * Math.sin(tilt) * len * 0.42,
        y: yBase + Math.cos(tilt) * len * 0.42,
        z: Math.sin(ang) * Math.sin(tilt) * len * 0.42,
        rotY: -ang,
        rotZ: tilt,
        color: [0.8, 0.68, 0.55]
      });
    }
    const center = [0, shape.canopyY, 0];
    const cards = [];
    if (lod === 0) {
      for (let i = 0; i < shape.cardsNear; i++) {
        const th = rng.range(0, Math.PI * 2);
        const ph = Math.acos(rng.range(-1, 1));
        const rr = shape.canopyR * (0.35 + 0.65 * Math.pow(rng.next(), 0.45));
        const cx = Math.sin(ph) * Math.cos(th) * rr;
        const cz = Math.sin(ph) * Math.sin(th) * rr;
        const cyv = shape.canopyY + Math.cos(ph) * rr * shape.canopySquash;
        const outer = rr / shape.canopyR;
        const bright = 0.52 + outer * 0.62;
        cards.push({
          cx,
          cy: cyv,
          cz,
          size: rng.range(shape.cardSize[0], shape.cardSize[1]),
          yaw: rng.range(0, Math.PI * 2),
          pitch: rng.range(-0.85, 0.85),
          roll: rng.range(0, Math.PI * 2),
          color: [bright * rng.range(0.88, 1.05), bright * rng.range(0.95, 1.12), bright * rng.range(0.85, 1)]
        });
      }
      for (let i = 0; i < 5; i++) {
        const th = rng.range(0, Math.PI * 2), rr = shape.canopyR * rng.range(0.1, 0.62);
        cards.push({
          cx: Math.cos(th) * rr,
          cy: shape.canopyY + shape.canopyR * shape.canopySquash * rng.range(0.55, 0.9),
          cz: Math.sin(th) * rr,
          size: rng.range(shape.cardSize[0], shape.cardSize[1]) * 1.05,
          yaw: rng.range(0, Math.PI * 2),
          pitch: -Math.PI / 2 + rng.range(-0.35, 0.35),
          roll: 0,
          color: [1.02, 1.1, 0.95]
        });
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const yaw = i / 6 * Math.PI;
        cards.push({
          cx: 0,
          cy: shape.canopyY,
          cz: 0,
          size: shape.canopyR * 2.15,
          yaw,
          pitch: rng.range(-0.18, 0.18),
          roll: 0,
          color: [0.82, 0.9, 0.8]
        });
      }
      cards.push({
        cx: 0,
        cy: shape.canopyY + shape.canopyR * 0.35,
        cz: 0,
        size: shape.canopyR * 1.9,
        yaw: 0.4,
        pitch: -Math.PI / 2,
        roll: 0,
        color: [0.9, 0.98, 0.86]
      });
    }
    return { trunk: mergeGeometries(trunkParts), canopy: cardsGeometry(cards, center) };
  }
  function grassCardGeometry() {
    const cards = [];
    for (let i = 0; i < 3; i++) {
      cards.push({
        cx: 0,
        cy: 0.5,
        cz: 0,
        size: 1.15,
        yaw: i * Math.PI / 3,
        pitch: 0,
        roll: 0,
        color: [1, 1, 1]
      });
    }
    const geo = cardsGeometry(cards, [0, -1.5, 0]);
    const n = geo.attributes.normal.data;
    for (let i = 0; i < n.length; i += 3) {
      n[i] *= 0.35;
      n[i + 1] = 1;
      n[i + 2] *= 0.35;
    }
    return geo;
  }
  function bushCardGeometry(seed = 3) {
    const rng = new Rng(seed * 17 + 5);
    const cards = [];
    for (let i = 0; i < 12; i++) {
      const th = rng.range(0, Math.PI * 2), rr = rng.range(0.1, 0.72);
      cards.push({
        cx: Math.cos(th) * rr,
        cy: 0.62 + rng.range(-0.22, 0.34),
        cz: Math.sin(th) * rr,
        size: rng.range(1.15, 1.75),
        yaw: rng.range(0, Math.PI * 2),
        pitch: rng.range(-0.7, 0.7),
        roll: rng.range(0, Math.PI * 2),
        color: [rng.range(0.7, 1), rng.range(0.85, 1.12), rng.range(0.7, 0.95)]
      });
    }
    return cardsGeometry(cards, [0, 0.45, 0]);
  }
  function rockGeometry(seed = 2) {
    const geo = Primitives.sphere(1, 10, 8);
    const p = geo.attributes.position.data;
    for (let v = 0; v < p.length / 3; v++) {
      const d = 1 + fbm(p[v * 3] * 1.8 + seed, p[v * 3 + 2] * 1.8 - p[v * 3 + 1], seed, 3) * 0.38;
      p[v * 3] *= d;
      p[v * 3 + 1] *= d * 0.72;
      p[v * 3 + 2] *= d;
    }
    return geo.toFlatShaded();
  }
  function deerGeometry() {
    const body = Primitives.sphere(0.62, 10, 8);
    const parts = [
      { geo: body, y: 1.05, sx: 1.55, sy: 0.95, sz: 0.85, color: [0.62, 0.44, 0.3] },
      { geo: Primitives.cylinder(0.13, 0.2, 0.85, 7), x: 0.95, y: 1.55, color: [0.6, 0.42, 0.29] },
      { geo: Primitives.sphere(0.3, 9, 7), x: 1.25, y: 2, sx: 1.25, sy: 0.9, sz: 0.8, color: [0.66, 0.48, 0.33] },
      { geo: Primitives.cone(0.09, 0.55, 5), x: 1.1, y: 2.45, z: 0.18, color: [0.85, 0.78, 0.66] },
      { geo: Primitives.cone(0.09, 0.55, 5), x: 1.1, y: 2.45, z: -0.18, color: [0.85, 0.78, 0.66] }
    ];
    for (const [lx, lz] of [[0.62, 0.3], [0.62, -0.3], [-0.62, 0.3], [-0.62, -0.3]])
      parts.push({ geo: Primitives.cylinder(0.07, 0.09, 1, 6), x: lx, y: 0.5, z: lz, color: [0.55, 0.39, 0.27] });
    return mergeGeometries(parts);
  }
  var DEFAULT_DEMO_MODELS = [
    "island_tree.glb",
    "quiver_tree.glb",
    "fern.glb",
    "grass_clump.glb",
    "shrub.glb",
    "rock_01.glb",
    "rock_02.glb",
    "fort.glb"
  ];
  var MODEL_PLACEMENT = {
    // Árbol escaneado de 3,4 m: héroes cerca de la aldea y la orilla.
    "island_tree.glb": { count: 5, scale: 2.3, ring: 24 },
    // Árbol aljaba de 1,47 m en origen: x4 para adulto, pocas instancias.
    "quiver_tree.glb": { count: 2, scale: 4.2, ring: 30, nearLake: true },
    "fern.glb": { count: 10, scale: 2.6, ring: 20, pickNode: true },
    "grass_clump.glb": { count: 12, scale: 2.2, ring: 18, pickNode: true },
    "shrub.glb": { count: 8, scale: 3.4, ring: 22, pickNode: true },
    "rock_01.glb": { count: 4, scale: 14, ring: 26 },
    "rock_02.glb": { count: 4, scale: 26, ring: 28, nearLake: true },
    // Kit modular: torre + puerta + muros extraídos y colocados en la plaza.
    "fort.glb": {
      count: 5,
      scale: 0.85,
      ring: 21,
      nodes: [
        "modular_fort_01_tower_round",
        "modular_fort_01_wall_thin_gate_01",
        "modular_fort_01_wall_thick_straight_01",
        "modular_fort_01_wall_thin_corner_01",
        "modular_fort_01_wall_stairs_straight_01"
      ]
    }
  };
  async function buildWorld(world, seed, opts = {}) {
    const scene = new Scene();
    scene.fogDensity = 45e-5;
    scene.fogColor = new Color(0.62, 0.72, 0.86);
    scene.ambientColor = new Color(0.24, 0.38, 0.62);
    scene.ambientIntensity = 0.5;
    scene.sun.direction.set(0.46, -0.2, 0.87).normalize();
    scene.sun.intensity = 3.4;
    scene.sun.color = new Color(1, 0.66, 0.4);
    scene.sun.cascadeSplits = [28, 75, 150, 320];
    scene.wind = new Vec3(0.8, 0, 0.35);
    scene.windStrength = 0.06;
    scene.waterLevel = 0;
    const assetBaseEnv = (opts.assetBase ?? "../assets").replace(/\/$/, "");
    scene.environment = {
      url: `${assetBaseEnv}/env/kiara_late_afternoon.jpg`,
      strength: 1,
      sunAzimuth: Math.atan2(0.8303, 0.5475),
      sh: [
        [1.8537, 2.0455, 2.8257],
        [-0.0799, 0.2039, 0.8464],
        [0.125, 0.1689, 0.1845],
        [0.1492, 0.1823, 0.178],
        [0.0695, 0.0672, 0.0636],
        [0.0728, 0.0709, 0.0627],
        [0.3549, 0.445, 0.5565],
        [0.1481, 0.1667, 0.1872],
        [0.2212, 0.293, 0.3779]
      ]
    };
    const size = world.size, seg = 160;
    const terrain = Primitives.plane(size, size, seg, seg);
    {
      const p = terrain.attributes.position.data;
      for (let i = 0; i < p.length / 3; i++) p[i * 3 + 1] = world.heightAt(p[i * 3], p[i * 3 + 2]);
      terrain.computeNormals();
    }
    const terrainMesh = new Mesh(terrain, new Material({
      albedo: new Color(1, 1, 1),
      roughness: 0.95,
      shader: "terrain"
    }));
    terrainMesh.userData = { generator: { maxHeight: world.terrainAmp * 1.6 } };
    terrainMesh.castShadow = false;
    scene.add(terrainMesh);
    const water = new Mesh(
      Primitives.plane(world.lakeRadius * 2.6, world.lakeRadius * 2.6, 48, 48),
      new Material({
        albedo: new Color(0.05, 0.23, 0.32),
        roughness: 0.08,
        transparent: true,
        opacity: 0.84,
        shader: "water",
        textureFamily: "water"
      })
    );
    water.position.set(world.lakeCenter[0], 0.02, world.lakeCenter[1]);
    water.castShadow = false;
    scene.add(water);
    const trees = world.objects.filter((o) => o.kind === 0);
    const rocks = world.objects.filter((o) => o.kind === 1);
    const bushes = world.objects.filter((o) => o.kind === 2);
    const rng = new Rng(seed * 13 + 5);
    const chunks = [];
    const speciesOf = (t) => {
      const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1;
      if (t.y > world.terrainAmp * 0.85) return h < 0.72 ? "pine" : "oak";
      return h < 0.52 ? "oak" : h < 0.78 ? "birch" : "pine";
    };
    const speciesCount = { oak: 0, birch: 0, pine: 0 };
    const cell = 120;
    const byCellSpecies = /* @__PURE__ */ new Map();
    for (const t of trees) {
      const species = speciesOf(t);
      speciesCount[species]++;
      const key = `${Math.floor((t.x + size / 2) / cell)},${Math.floor((t.z + size / 2) / cell)}|${species}`;
      if (!byCellSpecies.has(key)) byCellSpecies.set(key, { species, list: [] });
      byCellSpecies.get(key).list.push(t);
    }
    const speciesGeo = /* @__PURE__ */ new Map();
    for (const species of TREE_SPECIES) {
      speciesGeo.set(species, {
        near: speciesTreeGeometry(species, seed, 0),
        far: speciesTreeGeometry(species, seed, 1)
      });
    }
    const canopyMats = {
      oak: MaterialLibrary.oakLeaves(),
      birch: MaterialLibrary.birchLeaves(),
      pine: MaterialLibrary.pineNeedles()
    };
    const trunkMats = {
      oak: MaterialLibrary.bark(),
      birch: MaterialLibrary.bark(new Color(1.3, 1.24, 1.12)),
      pine: MaterialLibrary.bark(new Color(0.92, 0.8, 0.66))
    };
    for (const { species, list } of byCellSpecies.values()) {
      const geos = speciesGeo.get(species);
      const cx = list.reduce((a, t) => a + t.x, 0) / list.length;
      const cz = list.reduce((a, t) => a + t.z, 0) / list.length;
      const center = new Vec3(cx, 0, cz);
      const transforms = list.map((t) => {
        const autumn = species !== "pine" && rng.next() < 0.1;
        const sc = t.r * rng.range(0.62, 1.05);
        return {
          x: t.x,
          y: t.y - 0.15,
          z: t.z,
          rot: rng.range(0, Math.PI * 2),
          sx: sc,
          sy: sc * rng.range(0.9, 1.3),
          sz: sc,
          r: autumn ? 1.55 : rng.range(0.78, 0.98),
          g: autumn ? 0.72 : rng.range(0.86, 1.04),
          b: autumn ? 0.38 : rng.range(0.72, 0.92),
          phase: rng.range(0, 100)
        };
      });
      const parts = [
        [geos.near.trunk, trunkMats[species], "trunk"],
        [geos.near.canopy, canopyMats[species], "canopyNear"],
        [geos.far.canopy, canopyMats[species], "canopyFar"]
      ];
      for (const [geo, mat, kind] of parts) {
        const im = new InstancedMesh(geo, mat, Math.max(1, list.length));
        transforms.forEach((tr, i) => im.setInstance(i, tr.x, tr.y, tr.z, tr.rot, tr.sx, tr.sy, tr.sz, tr.r, tr.g, tr.b, tr.phase));
        im.count = list.length;
        im._needsUpload = true;
        if (kind === "canopyFar") im.visible = false;
        scene.add(im);
        chunks.push({ mesh: im, center, fullCount: list.length, kind, species });
      }
    }
    const rockIM = new InstancedMesh(rockGeometry(seed), MaterialLibrary.stoneWorn(), Math.max(1, rocks.length));
    rocks.forEach((r, i) => {
      const s = r.r * rng.range(0.7, 1.8);
      rockIM.setInstance(
        i,
        r.x,
        r.y + s * 0.25,
        r.z,
        rng.range(0, 6.28),
        s,
        s * 0.8,
        s,
        rng.range(0.8, 1.1),
        rng.range(0.8, 1.05),
        rng.range(0.8, 1),
        0
      );
    });
    rockIM.count = rocks.length;
    rockIM._needsUpload = true;
    scene.add(rockIM);
    const bushIM = new InstancedMesh(bushCardGeometry(seed), MaterialLibrary.oakLeaves(), Math.max(1, bushes.length));
    bushes.forEach((b, i) => {
      const s = b.r * rng.range(0.8, 1.6);
      bushIM.setInstance(
        i,
        b.x,
        b.y - 0.05,
        b.z,
        rng.range(0, 6.28),
        s,
        s * 0.85,
        s,
        rng.range(0.75, 1.1),
        rng.range(0.9, 1.25),
        rng.range(0.7, 1),
        rng.range(0, 100)
      );
    });
    bushIM.count = bushes.length;
    bushIM._needsUpload = true;
    scene.add(bushIM);
    const grassCount = 6e3;
    const grassIM = new InstancedMesh(grassCardGeometry(), MaterialLibrary.grassBlades(), grassCount);
    let placed = 0, guard = 0;
    while (placed < grassCount && guard++ < grassCount * 8) {
      const rad = Math.pow(rng.next(), 0.55) * size * 0.48;
      const ang = rng.range(0, Math.PI * 2);
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      const h = world.heightAt(x, z);
      if (h < 0.3 || h > world.terrainAmp * 1.1) continue;
      const s = rng.range(0.85, 1.65);
      grassIM.setInstance(
        placed++,
        x,
        h - 0.03,
        z,
        rng.range(0, 6.28),
        s,
        s * rng.range(0.8, 1.3),
        s,
        rng.range(0.8, 1.2),
        rng.range(0.95, 1.3),
        rng.range(0.7, 1),
        rng.range(0, 100)
      );
    }
    grassIM.count = placed;
    grassIM._needsUpload = true;
    grassIM.castShadow = false;
    scene.add(grassIM);
    let houses = 0;
    let glbInstanced = 0;
    const villageCenter = new Vec3(size * 0.16, 0, size * 0.1);
    const assetBase = (opts.assetBase ?? "../assets").replace(/\/$/, "");
    const modelFiles = opts.models ?? DEFAULT_DEMO_MODELS;
    const placedModels = [];
    const bakeGeometry = (geo, e) => {
      const out = new Geometry();
      const pos = geo.attributes.position.data;
      const nrm = geo.attributes.normal?.data;
      const np = new Float32Array(pos.length), nn = new Float32Array(pos.length);
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        np[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        np[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        np[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (nrm) {
          let nx = e[0] * nrm[i] + e[4] * nrm[i + 1] + e[8] * nrm[i + 2];
          let ny = e[1] * nrm[i] + e[5] * nrm[i + 1] + e[9] * nrm[i + 2];
          let nz = e[2] * nrm[i] + e[6] * nrm[i + 1] + e[10] * nrm[i + 2];
          const l = Math.hypot(nx, ny, nz) || 1;
          nn[i] = nx / l;
          nn[i + 1] = ny / l;
          nn[i + 2] = nz / l;
        } else {
          nn[i + 1] = 1;
        }
      }
      out.setAttribute("position", np, 3).setAttribute("normal", nn, 3);
      if (geo.attributes.uv) out.setAttribute("uv", geo.attributes.uv.data, 2);
      if (geo.attributes.color) out.setAttribute("color", geo.attributes.color.data, 3);
      else out.setAttribute("color", new Float32Array(pos.length).fill(1), 3);
      if (geo.indices) out.setIndex(geo.indices);
      return out;
    };
    if (typeof fetch !== "undefined") {
      for (const file of modelFiles) {
        try {
          const res = await fetch(`${assetBase}/models/${file}`);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          const spec = MODEL_PLACEMENT[file] ?? { count: 3, scale: 1, ring: 16 };
          const placements = Array.from({ length: spec.count }, (_, i) => {
            const ang = i / Math.max(1, spec.count) * Math.PI * 2 + rng.range(-0.3, 0.3);
            const cx = spec.nearLake ? world.lakeCenter[0] + world.lakeRadius * 1.15 : villageCenter.x;
            const cz = spec.nearLake ? world.lakeCenter[1] + world.lakeRadius * 0.4 : villageCenter.z;
            const x = cx + Math.cos(ang) * spec.ring * rng.range(0.8, 1.25);
            const z = cz + Math.sin(ang) * spec.ring * rng.range(0.8, 1.25);
            return {
              i,
              x,
              z,
              y: Math.max(0.1, world.heightAt(x, z)) - 0.08,
              rot: rng.range(0, Math.PI * 2),
              sc: spec.scale * rng.range(0.85, 1.2)
            };
          });
          const extractRoot = async (i) => {
            const { root: loaded } = await loadGLTF(buf.slice(0));
            let root = loaded;
            if (spec.nodes?.length || spec.pickNode) {
              const wanted = spec.nodes?.[i % spec.nodes.length];
              const child = loaded.children.find((c) => wanted ? c.name === wanted : true) ?? loaded.children[i % Math.max(1, loaded.children.length)];
              if (child) {
                child.position.set(0, 0, 0);
                root = child;
              }
            }
            return root;
          };
          const instancedFile = /fern|grass_clump|shrub|rock_/.test(file);
          if (instancedFile) {
            const byVariant = /* @__PURE__ */ new Map();
            for (const pl of placements) {
              const variant = spec.pickNode ? pl.i : 0;
              if (!byVariant.has(variant)) byVariant.set(variant, []);
              byVariant.get(variant).push(pl);
            }
            for (const [variant, list] of byVariant) {
              const root = await extractRoot(variant);
              root.updateMatrixWorld(true);
              const meshes = [];
              root.traverse((o) => {
                if (o.geometry && o.material) meshes.push(o);
              });
              for (const mesh of meshes) {
                const geo = bakeGeometry(mesh.geometry, mesh.matrixWorld.e);
                const im = new InstancedMesh(geo, mesh.material, Math.max(1, list.length));
                list.forEach((pl, k) => im.setInstance(k, pl.x, pl.y, pl.z, pl.rot, pl.sc, pl.sc, pl.sc, 1, 1, 1, 0));
                im.count = list.length;
                im._needsUpload = true;
                if (/fern|grass_clump|shrub/.test(file)) im.castShadow = false;
                scene.add(im);
                glbInstanced += list.length;
              }
              houses += list.length;
            }
          } else {
            for (const pl of placements) {
              const root = await extractRoot(pl.i);
              root.position.set(pl.x, pl.y, pl.z);
              root.rotation.setFromAxisAngle(new Vec3(0, 1, 0), pl.rot);
              root.scale.set(pl.sc, pl.sc, pl.sc);
              scene.add(root);
              houses++;
            }
          }
          placedModels.push(file);
        } catch {
        }
      }
    }
    if (houses === 0) {
      try {
        const glb = makeTestGLB();
        for (let i = 0; i < 5; i++) {
          const { root } = await loadGLTF(glb.slice(0));
          const ang = i / 5 * Math.PI * 2;
          const x = villageCenter.x + Math.cos(ang) * 13, z = villageCenter.z + Math.sin(ang) * 13;
          root.position.set(x, world.heightAt(x, z) - 0.1, z);
          root.rotation.setFromAxisAngle(new Vec3(0, 1, 0), -ang + Math.PI / 2);
          const sc = rng.range(1.1, 1.7);
          root.scale.set(sc, sc, sc);
          scene.add(root);
          houses++;
        }
      } catch {
      }
    }
    scene.userData = { placedModels };
    const plaza = new Mesh(Primitives.cylinder(15, 15, 0.35, 40), MaterialLibrary.cobble());
    plaza.position.set(villageCenter.x, world.heightAt(villageCenter.x, villageCenter.z) + 0.05, villageCenter.z);
    plaza.castShadow = false;
    scene.add(plaza);
    const dock = new Mesh(Primitives.box(14, 0.35, 3.2), MaterialLibrary.woodPlanks());
    const dockX = world.lakeCenter[0] + world.lakeRadius * 0.92, dockZ = world.lakeCenter[1];
    dock.position.set(dockX, 0.55, dockZ);
    scene.add(dock);
    const postParts = [];
    for (let i = 0; i < 6; i++) {
      postParts.push({
        geo: Primitives.cylinder(0.16, 0.18, 1.6, 8),
        x: dockX - 6 + i * 2.4,
        y: 0.1,
        z: dockZ + (i % 2 ? 1.35 : -1.35)
      });
    }
    scene.add(new Mesh(mergeGeometries(postParts), MaterialLibrary.bark()));
    const wallParts = [];
    for (let i = 0; i < 7; i++) {
      const ang = i / 7 * Math.PI * 1.5 - 0.6;
      const x = villageCenter.x + Math.cos(ang) * 19, z = villageCenter.z + Math.sin(ang) * 19;
      wallParts.push({
        geo: Primitives.box(5.4, 2.1, 0.8),
        x,
        y: world.heightAt(x, z) + 0.95,
        z,
        rotY: -ang + Math.PI / 2
      });
    }
    scene.add(new Mesh(mergeGeometries(wallParts), MaterialLibrary.stoneWall()));
    const campfire = new Vec3(villageCenter.x, world.heightAt(villageCenter.x, villageCenter.z) + 0.4, villageCenter.z);
    const logs = new Mesh(Primitives.cylinder(0.14, 0.14, 1.6, 6), MaterialLibrary.bark());
    logs.position.copy(campfire);
    logs.rotation.setFromAxisAngle(new Vec3(0, 0, 1), Math.PI / 2);
    scene.add(logs);
    scene.pointLights.push({
      position: campfire.clone().add(new Vec3(0, 1.2, 0)),
      color: new Color(1, 0.55, 0.22),
      intensity: 15,
      radius: 20
    });
    for (let i = 0; i < 10; i++) {
      const ang = i / 10 * Math.PI * 2;
      const x = villageCenter.x + Math.cos(ang) * 15, z = villageCenter.z + Math.sin(ang) * 15;
      scene.pointLights.push({
        position: new Vec3(x, world.heightAt(x, z) + 2.6, z),
        color: new Color(1, 0.72, 0.4),
        intensity: 7,
        radius: 13
      });
    }
    const hues = [[0.3, 0.7, 1], [1, 0.35, 0.6], [0.4, 1, 0.6], [0.8, 0.5, 1]];
    for (let i = 0; i < 16; i++) {
      const x = rng.range(-size * 0.4, size * 0.4), z = rng.range(-size * 0.4, size * 0.4);
      const c = hues[i % hues.length];
      scene.pointLights.push({
        position: new Vec3(x, world.heightAt(x, z) + rng.range(1, 3), z),
        color: new Color(c[0], c[1], c[2]),
        intensity: 5,
        radius: 11
      });
    }
    const sampleMats = [
      MaterialLibrary.gold(),
      MaterialLibrary.marble(),
      MaterialLibrary.rustedMetal(),
      MaterialLibrary.brick(),
      MaterialLibrary.woodPlanks(),
      AdvancedMaterials.wetStone(),
      MaterialLibrary.emberGlow(),
      AdvancedMaterials.glass()
    ];
    const pedestalParts = [];
    sampleMats.forEach((mat, i) => {
      const x = villageCenter.x - 14 + i * 4, z = villageCenter.z + 18;
      const sphere = new Mesh(Primitives.sphere(1.35, 24, 18), mat);
      sphere.position.set(x, world.heightAt(x, z) + 1.5, z);
      scene.add(sphere);
      pedestalParts.push({
        geo: Primitives.cylinder(0.9, 1.1, 0.5, 12),
        x,
        y: world.heightAt(x, z) + 0.25,
        z
      });
    });
    scene.add(new Mesh(mergeGeometries(pedestalParts), MaterialLibrary.cobble()));
    const fauna = [];
    const deerGeo = deerGeometry();
    for (let i = 0; i < 6; i++) {
      const mesh = new Mesh(deerGeo, MaterialLibrary.furDeer());
      const center = new Vec3(rng.range(-size * 0.3, size * 0.3), 0, rng.range(-size * 0.3, size * 0.3));
      scene.add(mesh);
      fauna.push({
        mesh,
        angle: rng.range(0, 6.28),
        radius: rng.range(9, 26),
        speed: rng.range(0.05, 0.13) * (rng.next() < 0.5 ? 1 : -1),
        center
      });
    }
    return {
      scene,
      chunks,
      fauna,
      campfire,
      grassMesh: grassIM,
      stats: {
        trees: trees.length,
        rocks: rocks.length,
        bushes: bushes.length,
        grass: placed,
        houses,
        materialSamples: sampleMats.length,
        pointLights: scene.pointLights.length,
        species: speciesCount,
        glbInstanced
      }
    };
  }
  function applyWeather(scene, weather, hour) {
    scene.weather = weather;
    const sunElev = Math.sin((hour - 6) / 12 * Math.PI);
    const az = (hour - 6) / 12 * Math.PI;
    const dir = new Vec3(Math.cos(az) * 0.8, -Math.max(0.06, sunElev), 0.55).normalize();
    scene.sun.direction.copy(dir);
    const warm = Math.max(0, 1 - sunElev * 1.6);
    scene.sun.color = new Color(1, 0.92 - warm * 0.34, 0.82 - warm * 0.45);
    const table = {
      despejado: { sun: 3.6, fog: 28e-5, amb: 0.55 },
      nublado: { sun: 1.7, fog: 9e-4, amb: 0.62 },
      lluvia: { sun: 1.1, fog: 16e-4, amb: 0.5 },
      niebla: { sun: 1.3, fog: 4e-3, amb: 0.58 },
      nieve: { sun: 2, fog: 18e-4, amb: 0.72 }
    };
    const t = table[weather];
    scene.sun.intensity = t.sun * Math.max(0.12, sunElev + 0.25);
    scene.fogDensity = t.fog;
    scene.ambientIntensity = t.amb;
  }

  // src/engine/engine.ts
  var catmull = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  var PriomEngine = class {
    canvas;
    renderer;
    camera = new PerspectiveCamera(55, 1, 0.25, 900);
    world;
    trinity;
    build;
    ready;
    running = false;
    cinematic;
    weather;
    hour;
    time = 0;
    fps = 0;
    lastTs = 0;
    raf = 0;
    keys = /* @__PURE__ */ new Set();
    yaw = 0.78;
    pitch = -0.32;
    velocityY = 0;
    particles;
    precip = null;
    frame = 0;
    previewPending = false;
    chunkVisible = /* @__PURE__ */ new Map();
    onHud = null;
    assetBase;
    quality;
    targetFps;
    /** Última decisión del gobernador de calidad de Trinity. */
    governor = null;
    governorCooldown = 0;
    demoModels;
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      const seed = opts.seed ?? 8;
      this.world = generateWorld(seed, 240);
      this.trinity = new Trinity(this.world, {
        caineWeights: opts.aiWeights?.caine,
        abelWeights: opts.aiWeights?.abel,
        adanWeights: opts.aiWeights?.adan
      });
      this.cinematic = opts.cinematic ?? true;
      this.weather = opts.weather ?? "despejado";
      this.hour = opts.hour ?? 17.2;
      this.assetBase = opts.assetBase ?? "../assets";
      this.demoModels = opts.demoModels;
      this.quality = opts.quality ?? "medium";
      this.targetFps = opts.targetFps ?? 60;
      this.renderer = new PriomRenderer(canvas, {
        backend: opts.backend === "auto" ? void 0 : opts.backend,
        quality: this.quality,
        exposure: 0.72,
        mobile: /Android|iPhone|iPad/i.test(navigator.userAgent),
        materialAssetBase: this.assetBase,
        targetFps: this.targetFps,
        environmentUrl: `${this.assetBase.replace(/\/$/, "")}/env/kiara_late_afternoon.jpg`
      });
      this.renderer.saturation = 1.36;
      this.renderer.contrast = 1.09;
      this.ready = this.init();
      this.bindInput();
    }
    async init() {
      this.build = await buildWorld(this.world, this.world.seed, { assetBase: this.assetBase, models: this.demoModels });
      applyWeather(this.build.scene, this.weather, this.hour);
      this.particles = new ParticleSystem(this.renderer, 6e3);
      const cf = this.build.campfire;
      const fire = ParticleSystem.createFire(ParticleEmitter, cf.x, cf.y + 0.3, cf.z, 1.4);
      this.particles.addEmitter(fire);
      this.updatePrecip();
      const ok = await this.renderer.readyPromise;
      await Promise.race([
        this.renderer.materialReadyPromise ?? Promise.resolve(true),
        new Promise((r) => setTimeout(r, 2e4))
      ]);
      const lum = new Float32Array(128 * 72).fill(0.4);
      const plan = this.trinity.plan(lum, 128, 72);
      this.renderer.setAIPlan(plan.extraSamples, plan.width, plan.height);
      return ok;
    }
    updatePrecip() {
      if (!this.particles) return;
      if (this.precip) {
        this.precip.active = false;
        this.particles.emitters = this.particles.emitters.filter((e) => e !== this.precip);
        this.precip = null;
      }
      const center = this.camera.position.clone().add(new Vec3(0, 6, 0));
      if (this.weather === "lluvia") this.precip = ParticleSystem.createRain(ParticleEmitter, center.x, center.y + 24, center.z, 90);
      else if (this.weather === "nieve") this.precip = ParticleSystem.createSnow(ParticleEmitter, center.x, center.y + 20, center.z, 90);
      if (this.precip) this.particles.addEmitter(this.precip);
    }
    setWeather(w) {
      this.weather = w;
      if (this.build) applyWeather(this.build.scene, w, this.hour);
      this.updatePrecip();
    }
    setHour(h) {
      this.hour = h;
      if (this.build) applyWeather(this.build.scene, this.weather, h);
    }
    bindInput() {
      window.addEventListener("keydown", (e) => {
        this.keys.add(e.code);
        if (e.code === "KeyC") this.cinematic = !this.cinematic;
        if (["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(e.code)) this.cinematic = false;
      });
      window.addEventListener("keyup", (e) => this.keys.delete(e.code));
      this.canvas.addEventListener("click", () => {
        if (!this.cinematic && document.pointerLockElement !== this.canvas)
          this.canvas.requestPointerLock?.();
      });
      document.addEventListener("mousemove", (e) => {
        if (document.pointerLockElement !== this.canvas) return;
        this.yaw -= e.movementX * 22e-4;
        this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - e.movementY * 22e-4));
      });
      let joyId = null, lookId = null;
      let joyStart = [0, 0], lookLast = [0, 0];
      const joyVec = [0, 0];
      this._joyVec = joyVec;
      this.canvas.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this.cinematic = false;
        for (const t of Array.from(e.changedTouches)) {
          if (t.clientX < innerWidth * 0.45 && joyId === null) {
            joyId = t.identifier;
            joyStart = [t.clientX, t.clientY];
          } else if (lookId === null) {
            lookId = t.identifier;
            lookLast = [t.clientX, t.clientY];
          }
        }
      }, { passive: false });
      this.canvas.addEventListener("touchmove", (e) => {
        e.preventDefault();
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === joyId) {
            joyVec[0] = Math.max(-1, Math.min(1, (t.clientX - joyStart[0]) / 55));
            joyVec[1] = Math.max(-1, Math.min(1, (t.clientY - joyStart[1]) / 55));
          } else if (t.identifier === lookId) {
            this.yaw -= (t.clientX - lookLast[0]) * 5e-3;
            this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - (t.clientY - lookLast[1]) * 5e-3));
            lookLast = [t.clientX, t.clientY];
          }
        }
      }, { passive: false });
      const end = (e) => {
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === joyId) {
            joyId = null;
            joyVec[0] = joyVec[1] = 0;
          }
          if (t.identifier === lookId) lookId = null;
        }
      };
      this.canvas.addEventListener("touchend", end);
      this.canvas.addEventListener("touchcancel", end);
    }
    start() {
      if (this.running) return;
      this.running = true;
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1e3 || 1 / 60);
        this.lastTs = ts;
        this.step(dt);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
    /** Avanza y renderiza un frame (también usado por la verificación). */
    step(dt) {
      if (!this.build) return;
      this.time += dt;
      this.frame++;
      this.fps = this.fps * 0.92 + 1 / Math.max(dt, 1e-4) * 0.08;
      this.updateCamera(dt);
      for (const f of this.build.fauna) {
        f.angle += f.speed * dt;
        const x = f.center.x + Math.cos(f.angle) * f.radius;
        const z = f.center.z + Math.sin(f.angle) * f.radius;
        const y = Math.max(0.2, this.world.heightAt(x, z));
        f.mesh.position.set(x, y + Math.abs(Math.sin(this.time * 6 + f.angle * 4)) * 0.12, z);
        const heading = f.angle + (f.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
        f.mesh.rotation.setFromAxisAngle(new Vec3(0, 1, 0), -heading);
      }
      if ((this.frame === 6 || this.frame % 20 === 0) && typeof this.trinity.governQuality === "function") {
        const frameMs = this.fps > 0 ? 1e3 / this.fps : 16.7;
        this.governor = this.trinity.governQuality(frameMs, { targetFps: this.targetFps });
        if (this.governor?.resolutionScale)
          this.renderer.setQualityScale?.(this.governor.resolutionScale);
      }
      const govFoliage = this.governor?.foliageDensity ?? 1;
      const lodBias = this.governor?.lodBias ?? 0;
      const preset = this.renderer.qualityPreset ?? null;
      const qualityFoliage = preset?.foliageDensity ?? 1;
      const qualityGrass = preset?.grassDensity ?? 1;
      const cam = this.camera.position;
      for (const chunk of this.build.chunks) {
        const d = Math.hypot(chunk.center.x - cam.x, chunk.center.z - cam.z);
        const was = this.chunkVisible.get(chunk.mesh) ?? true;
        let visible = was ? d < 320 : d < 285;
        const lodDist = 165 - lodBias * 55;
        if (chunk.kind === "canopyNear") visible = visible && (was ? d < lodDist + 25 : d < lodDist);
        if (chunk.kind === "canopyFar") visible = visible && (was ? d >= lodDist - 25 : d >= lodDist);
        this.chunkVisible.set(chunk.mesh, visible);
        chunk.mesh.visible = visible;
        const lod = this.trinity.caine.chunkLod(d + lodBias * 60);
        const baseDensity = lod === 0 ? 1 : lod === 1 ? 0.8 : lod === 2 ? 0.55 : 0.3;
        const density = Math.max(0.12, baseDensity * qualityFoliage * govFoliage);
        chunk.mesh.count = Math.max(1, Math.round(chunk.fullCount * density));
      }
      if (this.build.grassMesh) {
        const full = this.build.stats.grass;
        const target = Math.max(0, Math.min(
          full,
          Math.round(full * qualityGrass * govFoliage)
        ));
        if (this.build.grassMesh.count !== target) this.build.grassMesh.count = target;
      }
      this.particles?.update(dt);
      this.renderer.render(this.build.scene, this.camera);
      if (this.frame % 10 === 0 && !this.previewPending && this.renderer.ready) {
        this.previewPending = true;
        this.renderer.readPreviewLuminance(128, 72).then((lum) => {
          this.previewPending = false;
          if (!lum) return;
          this.trinity.observeFrame?.(lum, 128, 72);
          const plan = this.trinity.plan(lum, 128, 72);
          this.renderer.setAIPlan(plan.extraSamples, plan.width, plan.height);
        }).catch(() => {
          this.previewPending = false;
        });
      }
      if (this.onHud && this.frame % 10 === 0) this.onHud(this.hudInfo());
    }
    updateCamera(dt) {
      const cam = this.camera;
      if (this.cinematic) {
        const t = this.time * 0.045;
        const pts = [
          [68, 30, 68],
          [24, 24, 78],
          [-48, 29, 48],
          [-74, 34, -20],
          [-22, 26, -74],
          [42, 29, -62],
          [78, 35, 6],
          [68, 30, 68]
        ];
        const seg = Math.floor(t) % (pts.length - 1), f = t - Math.floor(t);
        const p = (i) => pts[(seg + i + pts.length - 1) % (pts.length - 1)];
        const pos = [0, 1, 2].map((k) => catmull(p(-1)[k], p(0)[k], p(1)[k], p(2)[k], f));
        cam.position.set(pos[0], Math.max(pos[1], this.world.heightAt(pos[0], pos[2]) + 4), pos[2]);
        cam.lookAt(new Vec3(this.world.lakeCenter[0] * 0.22, 2.5, this.world.lakeCenter[1] * 0.22));
        this.yaw = Math.atan2(-cam.position.x, -cam.position.z);
      } else {
        const speed = this.keys.has("ShiftLeft") ? 34 : 16;
        const fwd = new Vec3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new Vec3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const move = new Vec3();
        if (this.keys.has("KeyW")) move.add(fwd);
        if (this.keys.has("KeyS")) move.addScaled(fwd, -1);
        if (this.keys.has("KeyD")) move.add(right);
        if (this.keys.has("KeyA")) move.addScaled(right, -1);
        const joy = this._joyVec;
        if (joy) {
          move.addScaled(fwd, -joy[1]);
          move.addScaled(right, joy[0]);
        }
        if (move.lengthSq() > 0) cam.position.addScaled(move.normalize(), speed * dt);
        const ground = Math.max(0.4, this.world.heightAt(cam.position.x, cam.position.z)) + 1.8;
        if (this.keys.has("Space") && cam.position.y <= ground + 0.05) this.velocityY = 7.5;
        this.velocityY -= 22 * dt;
        cam.position.y += this.velocityY * dt;
        if (cam.position.y < ground) {
          cam.position.y = ground;
          this.velocityY = 0;
        }
        const lim = this.world.size / 2 - 4;
        cam.position.x = Math.max(-lim, Math.min(lim, cam.position.x));
        cam.position.z = Math.max(-lim, Math.min(lim, cam.position.z));
        const look = cam.position.clone().add(new Vec3(
          -Math.sin(this.yaw) * Math.cos(this.pitch),
          Math.sin(this.pitch),
          -Math.cos(this.yaw) * Math.cos(this.pitch)
        ));
        cam.lookAt(look);
      }
    }
    /** Reinicia el aprendizaje en línea de Trinity (y su persistencia). */
    resetTrinityLearning() {
      this.trinity.resetLearning?.();
    }
    hudInfo() {
      const d = this.renderer.getDiagnostics();
      return {
        backend: d.backend,
        ready: d.ready,
        fps: Math.round(this.fps),
        drawCalls: d.drawCalls,
        triangles: d.triangles,
        dynamicScale: d.dynamicScale,
        passTimesMs: d.passTimesMs,
        world: this.build?.stats,
        trinity: this.trinity.diagnostics(),
        governor: this.governor,
        weather: this.weather,
        hour: this.hour,
        cinematic: this.cinematic
      };
    }
  };

  // src/index.ts
  registerPriomMath();
  function registerEngineGlobal() {
    registerPriomMath();
    const api = registerGlobal();
    const g = globalThis;
    Object.assign(api, { PriomEngine, Trinity, Caine, Abel, Adan, loadGLTF, version: "10.0.0" });
    g.PriomEngine = PriomEngine;
    return api;
  }

  // src/global.ts
  registerEngineGlobal();
})();
//# sourceMappingURL=priomgl-engine.global.js.map
