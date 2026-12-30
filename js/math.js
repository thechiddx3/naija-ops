/* Naija Ops - Math & Collision Utilities */
(function () {
  'use strict';

  const MathUtils = {
    clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp(a, b, t) { return a + (b - a) * t; },
    damp(a, b, lambda, dt) { return a + (b - a) * (1 - Math.exp(-lambda * dt)); },
    degToRad(d) { return d * 0.017453292519943295; },
    rand(min, max) { return min + Math.random() * (max - min); },
    randInt(min, max) { return Math.floor(min + Math.random() * (max - min + 1)); },
    smoothstep(e0, e1, x) {
      const t = MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    },
    wrapAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }
  };

  const Vec3 = {
    create(x = 0, y = 0, z = 0) { return new Float32Array([x, y, z]); },
    set(out, x, y, z) { out[0] = x; out[1] = y; out[2] = z; return out; },
    copy(out, a) { out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; return out; },
    add(out, a, b) { out[0] = a[0] + b[0]; out[1] = a[1] + b[1]; out[2] = a[2] + b[2]; return out; },
    sub(out, a, b) { out[0] = a[0] - b[0]; out[1] = a[1] - b[1]; out[2] = a[2] - b[2]; return out; },
    scale(out, a, s) { out[0] = a[0] * s; out[1] = a[1] * s; out[2] = a[2] * s; return out; },
    dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross(out, a, b) {
      const ax = a[0], ay = a[1], az = a[2];
      const bx = b[0], by = b[1], bz = b[2];
      out[0] = ay * bz - az * by;
      out[1] = az * bx - ax * bz;
      out[2] = ax * by - ay * bx;
      return out;
    },
    len(a) { return Math.hypot(a[0], a[1], a[2]); },
    lenSq(a) { return a[0] * a[0] + a[1] * a[1] + a[2] * a[2]; },
    dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); },
    distXZ(a, b) { return Math.hypot(a[0] - b[0], a[2] - b[2]); },
    normalize(out, a) {
      const l = Math.hypot(a[0], a[1], a[2]);
      if (l > 1e-6) {
        const inv = 1 / l;
        out[0] = a[0] * inv; out[1] = a[1] * inv; out[2] = a[2] * inv;
      } else {
        out[0] = 0; out[1] = 0; out[2] = 0;
      }
      return out;
    },
    transformMat4(out, v, m) {
      const x = v[0], y = v[1], z = v[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
      out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
      return out;
    }
  };

  const Mat4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    identity(m) {
      m.fill(0);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    copy(out, a) { out.set(a); return out; },
    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
        out[i * 4]     = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      }
      return out;
    },
    translate(out, a, x, y, z) {
      if (out !== a) out.set(a);
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
      return out;
    },
    scale(out, a, x, y, z) {
      out[0] = a[0] * x; out[1] = a[1] * x; out[2] = a[2] * x; out[3] = a[3] * x;
      out[4] = a[4] * y; out[5] = a[5] * y; out[6] = a[6] * y; out[7] = a[7] * y;
      out[8] = a[8] * z; out[9] = a[9] * z; out[10] = a[10] * z; out[11] = a[11] * z;
      if (out !== a) {
        out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      }
      return out;
    },
    rotateX(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (out !== a) out.set(a);
      out[4] = a10 * c + a20 * s;
      out[5] = a11 * c + a21 * s;
      out[6] = a12 * c + a22 * s;
      out[7] = a13 * c + a23 * s;
      out[8] = a20 * c - a10 * s;
      out[9] = a21 * c - a11 * s;
      out[10] = a22 * c - a12 * s;
      out[11] = a23 * c - a13 * s;
      return out;
    },
    rotateY(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (out !== a) out.set(a);
      out[0] = a00 * c - a20 * s;
      out[1] = a01 * c - a21 * s;
      out[2] = a02 * c - a22 * s;
      out[3] = a03 * c - a23 * s;
      out[8] = a00 * s + a20 * c;
      out[9] = a01 * s + a21 * c;
      out[10] = a02 * s + a22 * c;
      out[11] = a03 * s + a23 * c;
      return out;
    },
    rotateZ(out, a, rad) {
      const s = Math.sin(rad), c = Math.cos(rad);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      if (out !== a) out.set(a);
      out[0] = a00 * c + a10 * s;
      out[1] = a01 * c + a11 * s;
      out[2] = a02 * c + a12 * s;
      out[3] = a03 * c + a13 * s;
      out[4] = a10 * c - a00 * s;
      out[5] = a11 * c - a01 * s;
      out[6] = a12 * c - a02 * s;
      out[7] = a13 * c - a03 * s;
      return out;
    },
    fromTRS(out, px, py, pz, rx, ry, rz, sx, sy, sz) {
      Mat4.identity(out);
      Mat4.translate(out, out, px, py, pz);
      if (ry) Mat4.rotateY(out, out, ry);
      if (rx) Mat4.rotateX(out, out, rx);
      if (rz) Mat4.rotateZ(out, out, rz);
      if (sx !== 1 || sy !== 1 || sz !== 1) Mat4.scale(out, out, sx, sy, sz);
      return out;
    },
    perspective(out, fovY, aspect, near, far) {
      const f = 1.0 / Math.tan(fovY * 0.5);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    ortho(out, left, right, bottom, top, near, far) {
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = -2 * lr;
      out[5] = -2 * bt;
      out[10] = 2 * nf;
      out[12] = (left + right) * lr;
      out[13] = (top + bottom) * bt;
      out[14] = (far + near) * nf;
      out[15] = 1;
      return out;
    },
    lookAt(out, ex, ey, ez, tx, ty, tz, ux = 0, uy = 1, uz = 0) {
      let zx = ex - tx, zy = ey - ty, zz = ez - tz;
      let zl = Math.hypot(zx, zy, zz);
      if (zl < 1e-6) { zz = 1; zl = 1; }
      zx /= zl; zy /= zl; zz /= zl;

      let xx = uy * zz - uz * zy;
      let xy = uz * zx - ux * zz;
      let xz = ux * zy - uy * zx;
      let xl = Math.hypot(xx, xy, xz);
      if (xl < 1e-6) { xx = 1; xy = 0; xz = 0; xl = 1; }
      xx /= xl; xy /= xl; xz /= xl;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * ex + xy * ey + xz * ez);
      out[13] = -(yx * ex + yy * ey + yz * ez);
      out[14] = -(zx * ex + zy * ey + zz * ez);
      out[15] = 1;
      return out;
    },
    invert(out, a) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;

      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;

      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },
    normalFromMat4(out, m) {
      // Exact 3x3 column-major inverse-transpose: (1/det) * [C1xC2, C2xC0, C0xC1]
      const c0x = m[0], c0y = m[1], c0z = m[2];
      const c1x = m[4], c1y = m[5], c1z = m[6];
      const c2x = m[8], c2y = m[9], c2z = m[10];

      const k0x = c1y * c2z - c1z * c2y;
      const k0y = c1z * c2x - c1x * c2z;
      const k0z = c1x * c2y - c1y * c2x;

      const k1x = c2y * c0z - c2z * c0y;
      const k1y = c2z * c0x - c2x * c0z;
      const k1z = c2x * c0y - c2y * c0x;

      const k2x = c0y * c1z - c0z * c1y;
      const k2y = c0z * c1x - c0x * c1z;
      const k2z = c0x * c1y - c0y * c1x;

      const det = c0x * k0x + c0y * k0y + c0z * k0z;
      if (Math.abs(det) < 1e-8) {
        out[0] = 1; out[1] = 0; out[2] = 0;
        out[3] = 0; out[4] = 1; out[5] = 0;
        out[6] = 0; out[7] = 0; out[8] = 1;
        return out;
      }
      const inv = 1.0 / det;
      out[0] = k0x * inv; out[1] = k0y * inv; out[2] = k0z * inv;
      out[3] = k1x * inv; out[4] = k1y * inv; out[5] = k1z * inv;
      out[6] = k2x * inv; out[7] = k2y * inv; out[8] = k2z * inv;
      return out;
    }
  };

  // Ray vs AABB slab intersection. Returns distance t >= 0 or -1.
  function rayIntersectAABB(ox, oy, oz, dx, dy, dz, box, maxDist = 200) {
    let tmin = -Infinity, tmax = Infinity;
    if (Math.abs(dx) > 1e-8) {
      const inv = 1 / dx;
      let t1 = (box.minX - ox) * inv;
      let t2 = (box.maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
    } else if (ox < box.minX || ox > box.maxX) return -1;

    if (Math.abs(dy) > 1e-8) {
      const inv = 1 / dy;
      let t1 = (box.minY - oy) * inv;
      let t2 = (box.maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
    } else if (oy < box.minY || oy > box.maxY) return -1;

    if (Math.abs(dz) > 1e-8) {
      const inv = 1 / dz;
      let t1 = (box.minZ - oz) * inv;
      let t2 = (box.maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
    } else if (oz < box.minZ || oz > box.maxZ) return -1;

    if (tmax < 0 || tmin > tmax) return -1;
    const t = tmin >= 0 ? tmin : tmax;
    return t <= maxDist ? t : -1;
  }

  // Ray vs Sphere intersection. Returns distance t >= 0 or -1.
  function rayIntersectSphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
    const fx = ox - cx, fy = oy - cy, fz = oz - cz;
    const b = fx * dx + fy * dy + fz * dz;
    const c = fx * fx + fy * fy + fz * fz - r * r;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const t = -b - Math.sqrt(disc);
    if (t >= 0) return t;
    const t2 = -b + Math.sqrt(disc);
    return t2 >= 0 ? t2 : -1;
  }

  // Project world coordinate to normalized screen coordinates (0..width, 0..height)
  function projectToScreen(wx, wy, wz, viewProj, width, height) {
    const x = viewProj[0] * wx + viewProj[4] * wy + viewProj[8] * wz + viewProj[12];
    const y = viewProj[1] * wx + viewProj[5] * wy + viewProj[9] * wz + viewProj[13];
    const z = viewProj[2] * wx + viewProj[6] * wy + viewProj[10] * wz + viewProj[14];
    const w = viewProj[3] * wx + viewProj[7] * wy + viewProj[11] * wz + viewProj[15];
    const behind = w <= 0.01;
    const invW = 1 / (Math.abs(w) < 0.001 ? 0.001 : w);
    const ndcX = x * invW;
    const ndcY = y * invW;
    return {
      x: (ndcX * 0.5 + 0.5) * width,
      y: (1 - (ndcY * 0.5 + 0.5)) * height,
      z: z * invW,
      ndcX,
      ndcY,
      behind
    };
  }

  window.NO = window.NO || {};
  window.NO.MathUtils = MathUtils;
  window.NO.Vec3 = Vec3;
  window.NO.Mat4 = Mat4;
  window.NO.rayIntersectAABB = rayIntersectAABB;
  window.NO.rayIntersectSphere = rayIntersectSphere;
  window.NO.projectToScreen = projectToScreen;
})();
