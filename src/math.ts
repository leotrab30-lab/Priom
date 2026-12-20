// PriomMath propio de Apex 8 (sustituye core/math.js reimplementado):
// Vec2, Vec3, Quat, Mat4 column-major estilo OpenGL, Color y AABB.
export class Vec2 {
  constructor(public x = 0, public y = 0) {}
  set(x: number, y: number) { this.x = x; this.y = y; return this; }
  clone() { return new Vec2(this.x, this.y); }
  copy(v: Vec2) { this.x = v.x; this.y = v.y; return this; }
  add(v: Vec2) { this.x += v.x; this.y += v.y; return this; }
  sub(v: Vec2) { this.x -= v.x; this.y -= v.y; return this; }
  scale(s: number) { this.x *= s; this.y *= s; return this; }
  dot(v: Vec2) { return this.x * v.x + this.y * v.y; }
  length() { return Math.hypot(this.x, this.y); }
  normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; return this; }
}
export class Vec3 {
  constructor(public x = 0, public y = 0, public z = 0) {}
  set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new Vec3(this.x, this.y, this.z); }
  copy(v: Vec3) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v: Vec3) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  addScaled(v: Vec3, s: number) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  sub(v: Vec3) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  scale(s: number) { this.x *= s; this.y *= s; this.z *= s; return this; }
  mul(s: number) { return this.scale(s); }
  dot(v: Vec3) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  cross(v: Vec3) {
    const x = this.y * v.z - this.z * v.y, y = this.z * v.x - this.x * v.z, z = this.x * v.y - this.y * v.x;
    this.x = x; this.y = y; this.z = z; return this;
  }
  length() { return Math.hypot(this.x, this.y, this.z); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  distanceTo(v: Vec3) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  lerp(v: Vec3, t: number) {
    this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this;
  }
  applyQuaternion(q: Quat) {
    const x = this.x, y = this.y, z = this.z;
    const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z;
    const iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
    this.x = ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y;
    this.y = iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z;
    this.z = iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x;
    return this;
  }
  static sub(a: Vec3, b: Vec3) { return new Vec3(a.x - b.x, a.y - b.y, a.z - b.z); }
  static cross(a: Vec3, b: Vec3) {
    return new Vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  }
}
export class Quat {
  constructor(public x = 0, public y = 0, public z = 0, public w = 1) {}
  set(x: number, y: number, z: number, w: number) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  clone() { return new Quat(this.x, this.y, this.z, this.w); }
  copy(q: Quat) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  identity() { this.x = this.y = this.z = 0; this.w = 1; return this; }
  setFromAxisAngle(axis: Vec3, angle: number) {
    const s = Math.sin(angle / 2);
    this.x = axis.x * s; this.y = axis.y * s; this.z = axis.z * s; this.w = Math.cos(angle / 2);
    return this;
  }
  setFromEuler(x: number, y: number, z: number) {
    const qx = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), x);
    const qy = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), y);
    const qz = new Quat().setFromAxisAngle(new Vec3(0, 0, 1), z);
    return this.copy(qy).multiply(qx).multiply(qz);
  }
  multiply(q: Quat) {
    const ax = this.x, ay = this.y, az = this.z, aw = this.w;
    this.x = aw * q.x + ax * q.w + ay * q.z - az * q.y;
    this.y = aw * q.y - ax * q.z + ay * q.w + az * q.x;
    this.z = aw * q.z + ax * q.y - ay * q.x + az * q.w;
    this.w = aw * q.w - ax * q.x - ay * q.y - az * q.z;
    return this;
  }
  normalize() {
    const l = Math.hypot(this.x, this.y, this.z, this.w) || 1;
    this.x /= l; this.y /= l; this.z /= l; this.w /= l; return this;
  }
  setFromRotationMat4(m: Mat4) {
    const e = m.e, m11 = e[0], m12 = e[4], m13 = e[8], m21 = e[1], m22 = e[5], m23 = e[9],
      m31 = e[2], m32 = e[6], m33 = e[10], trace = m11 + m22 + m33;
    if (trace > 0) {
      const s = 0.5 / Math.sqrt(trace + 1);
      this.w = 0.25 / s; this.x = (m32 - m23) * s; this.y = (m13 - m31) * s; this.z = (m21 - m12) * s;
    } else if (m11 > m22 && m11 > m33) {
      const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
      this.w = (m32 - m23) / s; this.x = 0.25 * s; this.y = (m12 + m21) / s; this.z = (m13 + m31) / s;
    } else if (m22 > m33) {
      const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
      this.w = (m13 - m31) / s; this.x = (m12 + m21) / s; this.y = 0.25 * s; this.z = (m23 + m32) / s;
    } else {
      const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
      this.w = (m21 - m12) / s; this.x = (m13 + m31) / s; this.y = (m23 + m32) / s; this.z = 0.25 * s;
    }
    return this.normalize();
  }
}
export class Mat4 {
  e = new Float32Array(16);
  constructor() { this.identity(); }
  identity() { this.e.set([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); return this; }
  clone() { const m = new Mat4(); m.e.set(this.e); return m; }
  copy(m: Mat4) { this.e.set(m.e); return this; }
  multiply(m: Mat4) {
    const a = this.e, b = m.e, o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    this.e.set(o); return this;
  }
  compose(p: Vec3, q: Quat, s: Vec3) {
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    this.e.set([
      (1 - (yy + zz)) * s.x, (xy + wz) * s.x, (xz - wy) * s.x, 0,
      (xy - wz) * s.y, (1 - (xx + zz)) * s.y, (yz + wx) * s.y, 0,
      (xz + wy) * s.z, (yz - wx) * s.z, (1 - (xx + yy)) * s.z, 0,
      p.x, p.y, p.z, 1,
    ]);
    return this;
  }
  makePerspective(fovDeg: number, aspect: number, near: number, far: number) {
    const f = 1 / Math.tan(fovDeg * Math.PI / 360), nf = 1 / (near - far);
    this.e.set([f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1, 0,0,2 * far * near * nf,0]);
    return this;
  }
  makeOrthographic(l: number, r: number, b: number, t: number, n: number, f: number) {
    this.e.set([2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,-2/(f-n),0, -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);
    return this;
  }
  lookAt(eye: Vec3, target: Vec3, up: Vec3) {
    const z = Vec3.sub(eye, target).normalize();
    const x = Vec3.cross(up, z).normalize();
    const y = Vec3.cross(z, x);
    this.e.set([x.x,x.y,x.z,0, y.x,y.y,y.z,0, z.x,z.y,z.z,0, eye.x,eye.y,eye.z,1]);
    return this;
  }
  invert() {
    // Gauss-Jordan 4x4 (robusto para proyección y vista).
    const a: number[][] = [];
    for (let r = 0; r < 4; r++) {
      a.push([this.e[r], this.e[4 + r], this.e[8 + r], this.e[12 + r],
              r === 0 ? 1 : 0, r === 1 ? 1 : 0, r === 2 ? 1 : 0, r === 3 ? 1 : 0]);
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
  getNormalMatrix(m: Mat4) { return this.copy(m).invert().transpose(); }
  transpose() {
    const a = Float32Array.from(this.e);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) this.e[c * 4 + r] = a[r * 4 + c];
    return this;
  }
}
export class Color {
  constructor(public r = 1, public g = 1, public b = 1) {}
  setRGB(r: number, g: number, b: number) { this.r = r; this.g = g; this.b = b; return this; }
  clone() { return new Color(this.r, this.g, this.b); }
  copy(c: Color) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
  lerp(c: Color, t: number) {
    this.r += (c.r - this.r) * t; this.g += (c.g - this.g) * t; this.b += (c.b - this.b) * t; return this;
  }
}
export class AABB {
  min = new Vec3(Infinity, Infinity, Infinity);
  max = new Vec3(-Infinity, -Infinity, -Infinity);
  expandByPoint(p: Vec3) {
    this.min.x = Math.min(this.min.x, p.x); this.min.y = Math.min(this.min.y, p.y); this.min.z = Math.min(this.min.z, p.z);
    this.max.x = Math.max(this.max.x, p.x); this.max.y = Math.max(this.max.y, p.y); this.max.z = Math.max(this.max.z, p.z);
    return this;
  }
  containsPoint(p: Vec3) {
    return p.x >= this.min.x && p.x <= this.max.x && p.y >= this.min.y && p.y <= this.max.y && p.z >= this.min.z && p.z <= this.max.z;
  }
  center(out = new Vec3()) { return out.set((this.min.x+this.max.x)/2,(this.min.y+this.max.y)/2,(this.min.z+this.max.z)/2); }
}
export function registerPriomMath() {
  const g = globalThis as any;
  if (!g.PriomMath) g.PriomMath = { Vec2, Vec3, Quat, Mat4, Color, AABB };
  return g.PriomMath;
}
