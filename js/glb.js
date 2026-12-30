/* Naija Ops - Zero-Dependency glTF 2.0 (.glb) Loader for WebGL2
 * Supports:
 * - Standard PBR metallic-roughness + KHR_materials_pbrSpecularGlossiness
 * - EXT_texture_webp + embedded PNG/JPEG/WebP bufferView textures
 * - UNSIGNED_BYTE / UNSIGNED_SHORT / UNSIGNED_INT indices
 * - Unified pose evaluation (animation[0] keyframe 0 applied to BOTH skinned & unskinned child nodes)
 */
(function () {
  'use strict';

  const { Mat4 } = window.NO;

  function quatToMat4(out, q) {
    const x = q[0], y = q[1], z = q[2], w = q[3];
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    out[0] = 1 - (yy + zz); out[1] = xy + wz; out[2] = xz - wy; out[3] = 0;
    out[4] = xy - wz; out[5] = 1 - (xx + zz); out[6] = yz + wx; out[7] = 0;
    out[8] = xz + wy; out[9] = yz - wx; out[10] = 1 - (xx + yy); out[11] = 0;
    out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
    return out;
  }

  function nodeLocalMatrix(n) {
    if (n.matrix) return new Float32Array(n.matrix);
    const m = Mat4.create();
    const t = n.translation || [0, 0, 0];
    const s = n.scale || [1, 1, 1];
    if (n.rotation) quatToMat4(m, n.rotation);
    m[0] *= s[0]; m[1] *= s[0]; m[2] *= s[0];
    m[4] *= s[1]; m[5] *= s[1]; m[6] *= s[1];
    m[8] *= s[2]; m[9] *= s[2]; m[10] *= s[2];
    m[12] = t[0]; m[13] = t[1]; m[14] = t[2];
    return m;
  }

  function readVecArray(dv, binOff, gltf, accIdx, numComp) {
    const acc = gltf.accessors[accIdx];
    if (!acc) return null;
    const bv = gltf.bufferViews[acc.bufferView];
    const byteOffset = binOff + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const ct = acc.componentType;
    const bpc = ct === 5126 ? 4 : (ct === 5123 ? 2 : 1);
    const stride = bv.byteStride || (numComp * bpc);
    const count = acc.count;
    const out = new Float32Array(count * numComp);
    for (let i = 0; i < count; i++) {
      const o = byteOffset + i * stride;
      for (let k = 0; k < numComp; k++) {
        if (ct === 5126) {
          out[i * numComp + k] = dv.getFloat32(o + k * 4, true);
        } else if (ct === 5123) {
          const v = dv.getUint16(o + k * 2, true);
          out[i * numComp + k] = acc.normalized ? v / 65535 : v;
        } else if (ct === 5121) {
          const v = dv.getUint8(o + k);
          out[i * numComp + k] = acc.normalized ? v / 255 : v;
        }
      }
    }
    return { data: out, count };
  }

  function readIndexArray(dv, binOff, gltf, accIdx, gl) {
    const acc = gltf.accessors[accIdx];
    if (!acc) return null;
    const bv = gltf.bufferViews[acc.bufferView];
    const byteOffset = binOff + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const count = acc.count;
    const ct = acc.componentType;
    if (ct === 5125) {
      const out = new Uint32Array(count);
      for (let i = 0; i < count; i++) out[i] = dv.getUint32(byteOffset + i * 4, true);
      return { data: out, count, indexType: gl.UNSIGNED_INT };
    } else if (ct === 5123) {
      const out = new Uint16Array(count);
      for (let i = 0; i < count; i++) out[i] = dv.getUint16(byteOffset + i * 2, true);
      return { data: out, count, indexType: gl.UNSIGNED_SHORT };
    } else {
      const out = new Uint8Array(count);
      for (let i = 0; i < count; i++) out[i] = dv.getUint8(byteOffset + i);
      return { data: out, count, indexType: gl.UNSIGNED_BYTE };
    }
  }

  function computeFlatNormals(pos, idxData) {
    const normals = new Float32Array(pos.length);
    const nTri = idxData ? idxData.length : pos.length / 3;
    for (let i = 0; i < nTri; i += 3) {
      const i0 = idxData ? idxData[i] : i;
      const i1 = idxData ? idxData[i + 1] : i + 1;
      const i2 = idxData ? idxData[i + 2] : i + 2;
      const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
      const bx = pos[i1 * 3] - ax, by = pos[i1 * 3 + 1] - ay, bz = pos[i1 * 3 + 2] - az;
      const cx = pos[i2 * 3] - ax, cy = pos[i2 * 3 + 1] - ay, cz = pos[i2 * 3 + 2] - az;
      let nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      normals[i0 * 3] += nx; normals[i0 * 3 + 1] += ny; normals[i0 * 3 + 2] += nz;
      normals[i1 * 3] += nx; normals[i1 * 3 + 1] += ny; normals[i1 * 3 + 2] += nz;
      normals[i2 * 3] += nx; normals[i2 * 3 + 1] += ny; normals[i2 * 3 + 2] += nz;
    }
    for (let i = 0; i < normals.length; i += 3) {
      const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
      normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
    }
    return normals;
  }

  function getMatTexIndex(mat) {
    if (!mat) return undefined;
    const pbr = mat.pbrMetallicRoughness;
    if (pbr && pbr.baseColorTexture && pbr.baseColorTexture.index !== undefined) {
      return pbr.baseColorTexture.index;
    }
    const sg = mat.extensions && mat.extensions.KHR_materials_pbrSpecularGlossiness;
    if (sg && sg.diffuseTexture && sg.diffuseTexture.index !== undefined) {
      return sg.diffuseTexture.index;
    }
    // Unlit/skybox GLBs often store their painted texture in emissiveTexture with black baseColorFactor!
    if (mat.emissiveTexture && mat.emissiveTexture.index !== undefined) {
      return mat.emissiveTexture.index;
    }
    return undefined;
  }

  function getMatBaseColor(mat) {
    if (!mat) return null;
    const pbr = mat.pbrMetallicRoughness;
    const hasBaseTex = pbr && pbr.baseColorTexture && pbr.baseColorTexture.index !== undefined;
    const sg = mat.extensions && mat.extensions.KHR_materials_pbrSpecularGlossiness;
    const hasSgTex = sg && sg.diffuseTexture && sg.diffuseTexture.index !== undefined;
    if (!hasBaseTex && !hasSgTex && mat.emissiveTexture && mat.emissiveTexture.index !== undefined) {
      const ef = mat.emissiveFactor || [1, 1, 1];
      const a = (pbr && pbr.baseColorFactor) ? pbr.baseColorFactor[3] : 1;
      return [ef[0], ef[1], ef[2], a];
    }
    if (pbr && pbr.baseColorFactor) return pbr.baseColorFactor;
    if (sg && sg.diffuseFactor) return sg.diffuseFactor;
    return null;
  }

  function decodeImageTexture(gl, renderer, buf, gltf, texIdx) {
    if (texIdx === undefined || !gltf.textures || !gltf.textures[texIdx]) return Promise.resolve(null);
    const texDef = gltf.textures[texIdx];
    const webpExt = texDef.extensions && texDef.extensions.EXT_texture_webp;
    const imgIdx = texDef.source !== undefined ? texDef.source : (webpExt ? webpExt.source : undefined);
    const imgDef = imgIdx !== undefined && gltf.images && gltf.images[imgIdx];
    if (!imgDef || imgDef.bufferView === undefined) return Promise.resolve(null);
    const bv = gltf.bufferViews[imgDef.bufferView];
    const start = (bv.byteOffset || 0);
    const bytes = new Uint8Array(buf, 28 + new DataView(buf).getUint32(12, true) + start, bv.byteLength);
    const blob = new Blob([bytes], { type: imgDef.mimeType || 'image/png' });
    const url = URL.createObjectURL(blob);

    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        if (renderer.aniso) {
          const max = gl.getParameter(renderer.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
          gl.texParameterf(gl.TEXTURE_2D, renderer.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
        }
        URL.revokeObjectURL(url);
        resolve(tex);
      };
      im.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      im.src = url;
    });
  }

  function linToSrgb(v) {
    return Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2);
  }

  // Evaluate posed node list + world matrices (shared across BOTH skinning & unskinned weapon attachments!)
  function evaluatePoseHierarchy(dv, binOff, gltf) {
    const poseNodes = (gltf.nodes || []).map(n => ({
      ...n,
      translation: n.translation ? n.translation.slice() : undefined,
      rotation: n.rotation ? n.rotation.slice() : undefined,
      scale: n.scale ? n.scale.slice() : undefined
    }));

    if (gltf.animations && gltf.animations.length > 0) {
      const anim = gltf.animations[0];
      for (const ch of anim.channels) {
        if (!ch.target || ch.target.node === undefined) continue;
        const samp = anim.samplers[ch.sampler];
        const path = ch.target.path;
        if (path !== 'translation' && path !== 'rotation' && path !== 'scale') continue;
        const nComp = path === 'rotation' ? 4 : 3;
        const arr = readVecArray(dv, binOff, gltf, samp.output, nComp);
        if (arr && arr.count > 0) {
          const val = [];
          for (let k = 0; k < nComp; k++) val.push(arr.data[k]);
          delete poseNodes[ch.target.node].matrix;
          poseNodes[ch.target.node][path] = val;
        }
      }
    }

    const worldMats = new Array(poseNodes.length);
    const id = Mat4.create();
    function walkNodes(ni, parentMat) {
      const wm = Mat4.create();
      Mat4.multiply(wm, parentMat, nodeLocalMatrix(poseNodes[ni]));
      worldMats[ni] = wm;
      if (poseNodes[ni].children) {
        for (const c of poseNodes[ni].children) walkNodes(c, wm);
      }
    }
    const scene = gltf.scenes && gltf.scenes[gltf.scene || 0];
    if (scene && scene.nodes) {
      for (const n of scene.nodes) walkNodes(n, id);
    }

    let skinMats = null;
    if (gltf.skins && gltf.skins.length > 0) {
      skinMats = gltf.skins.map(skin => {
        const ibmObj = skin.inverseBindMatrices !== undefined ? readVecArray(dv, binOff, gltf, skin.inverseBindMatrices, 16) : null;
        return skin.joints.map((ji, k) => {
          const jm = Mat4.create();
          const wm = worldMats[ji] || id;
          if (ibmObj) {
            const ibm = ibmObj.data.subarray(k * 16, k * 16 + 16);
            Mat4.multiply(jm, wm, ibm);
          } else {
            jm.set(wm);
          }
          return jm;
        });
      });
    }

    return { poseNodes, worldMats, skinMats };
  }

  async function loadGLB(url, renderer) {
    const res = await fetch(encodeURI(url));
    if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
    const buf = await res.arrayBuffer();
    const dv = new DataView(buf);
    const magic = dv.getUint32(0, true);
    if (magic !== 0x46546C67) throw new Error('Invalid GLB magic');
    const jsonLen = dv.getUint32(12, true);
    const jsonStr = new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen));
    const gltf = JSON.parse(jsonStr);
    const binOff = 28 + jsonLen;

    const reqExt = gltf.extensionsRequired || [];
    if (reqExt.includes('KHR_draco_mesh_compression')) {
      throw new Error('Draco compressed GLB (needs decompression): ' + url);
    }

    const gl = renderer.gl;
    const texCache = new Map();
    const mats = gltf.materials || [];
    await Promise.all(mats.map(async (m) => {
      const ti = getMatTexIndex(m);
      if (ti !== undefined && !texCache.has(ti)) {
        texCache.set(ti, await decodeImageTexture(gl, renderer, buf, gltf, ti));
      }
    }));

    const { poseNodes, worldMats, skinMats } = evaluatePoseHierarchy(dv, binOff, gltf);
    const parts = [];
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    const identityMat = Mat4.create();

    function walk(nodeIdx) {
      const node = poseNodes[nodeIdx];
      const worldMat = worldMats[nodeIdx] || identityMat;

      if (node.mesh !== undefined && gltf.meshes[node.mesh]) {
        const meshDef = gltf.meshes[node.mesh];
        const jMats = (node.skin !== undefined && skinMats && skinMats[node.skin]) ? skinMats[node.skin] : null;
        const partLocalMat = jMats ? identityMat : worldMat;

        for (const prim of meshDef.primitives) {
          if ((prim.mode ?? 4) !== 4) continue;
          const posObj = readVecArray(dv, binOff, gltf, prim.attributes.POSITION, 3);
          if (!posObj) continue;
          let pos = posObj.data;
          const count = posObj.count;

          const idxObj = prim.indices !== undefined ? readIndexArray(dv, binOff, gltf, prim.indices, gl) : null;
          const normObj = prim.attributes.NORMAL !== undefined ? readVecArray(dv, binOff, gltf, prim.attributes.NORMAL, 3) : null;
          let norm = normObj ? normObj.data : computeFlatNormals(pos, idxObj ? idxObj.data : null);
          const uvObj = prim.attributes.TEXCOORD_0 !== undefined ? readVecArray(dv, binOff, gltf, prim.attributes.TEXCOORD_0, 2) : null;
          const uv = uvObj ? uvObj.data : new Float32Array(count * 2);

          if (jMats && prim.attributes.JOINTS_0 !== undefined && prim.attributes.WEIGHTS_0 !== undefined) {
            const jointsObj = readVecArray(dv, binOff, gltf, prim.attributes.JOINTS_0, 4);
            const weightsObj = readVecArray(dv, binOff, gltf, prim.attributes.WEIGHTS_0, 4);
            const skinnedPos = new Float32Array(count * 3);
            const skinnedNorm = new Float32Array(count * 3);
            for (let i = 0; i < count; i++) {
              const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
              const nx = norm[i * 3], ny = norm[i * 3 + 1], nz = norm[i * 3 + 2];
              let sx = 0, sy = 0, sz = 0, snx = 0, sny = 0, snz = 0;
              for (let k = 0; k < 4; k++) {
                const wt = weightsObj.data[i * 4 + k];
                if (wt <= 0) continue;
                const ji = Math.round(jointsObj.data[i * 4 + k]);
                const m = jMats[ji] || identityMat;
                sx += wt * (m[0] * px + m[4] * py + m[8] * pz + m[12]);
                sy += wt * (m[1] * px + m[5] * py + m[9] * pz + m[13]);
                sz += wt * (m[2] * px + m[6] * py + m[10] * pz + m[14]);
                snx += wt * (m[0] * nx + m[4] * ny + m[8] * nz);
                sny += wt * (m[1] * nx + m[5] * ny + m[9] * nz);
                snz += wt * (m[2] * nx + m[6] * ny + m[10] * nz);
              }
              skinnedPos[i * 3] = sx; skinnedPos[i * 3 + 1] = sy; skinnedPos[i * 3 + 2] = sz;
              const nl = Math.hypot(snx, sny, snz) || 1;
              skinnedNorm[i * 3] = snx / nl; skinnedNorm[i * 3 + 1] = sny / nl; skinnedNorm[i * 3 + 2] = snz / nl;
            }
            pos = skinnedPos;
            norm = skinnedNorm;
          }

          for (let i = 0; i < count; i++) {
            const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
            const wx = partLocalMat[0] * x + partLocalMat[4] * y + partLocalMat[8] * z + partLocalMat[12];
            const wy = partLocalMat[1] * x + partLocalMat[5] * y + partLocalMat[9] * z + partLocalMat[13];
            const wz = partLocalMat[2] * x + partLocalMat[6] * y + partLocalMat[10] * z + partLocalMat[14];
            if (wx < min[0]) min[0] = wx; if (wx > max[0]) max[0] = wx;
            if (wy < min[1]) min[1] = wy; if (wy > max[1]) max[1] = wy;
            if (wz < min[2]) min[2] = wz; if (wz > max[2]) max[2] = wz;
          }

          const interleaved = new Float32Array(count * 8);
          for (let i = 0; i < count; i++) {
            const o = i * 8;
            interleaved[o]     = pos[i * 3];
            interleaved[o + 1] = pos[i * 3 + 1];
            interleaved[o + 2] = pos[i * 3 + 2];
            interleaved[o + 3] = norm[i * 3];
            interleaved[o + 4] = norm[i * 3 + 1];
            interleaved[o + 5] = norm[i * 3 + 2];
            interleaved[o + 6] = uv[i * 2];
            interleaved[o + 7] = uv[i * 2 + 1];
          }

          const vao = gl.createVertexArray();
          gl.bindVertexArray(vao);
          const vbo = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
          const stride = 32;
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
          gl.enableVertexAttribArray(1);
          gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
          gl.enableVertexAttribArray(2);
          gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);

          let drawCount = count, indexType = null;
          if (idxObj) {
            const ibo = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxObj.data, gl.STATIC_DRAW);
            drawCount = idxObj.count;
            indexType = idxObj.indexType;
          }
          gl.bindVertexArray(null);

          const mat = prim.material !== undefined ? (mats[prim.material] || {}) : {};
          const pbr = mat.pbrMetallicRoughness || {};
          const rawBase = getMatBaseColor(mat);
          const bcf = rawBase || [1, 1, 1, 1];
          const texIdx = getMatTexIndex(mat);
          const customTex = texIdx !== undefined ? (texCache.get(texIdx) || null) : null;

          const color = customTex && !rawBase
            ? [1, 1, 1]
            : [linToSrgb(bcf[0]), linToSrgb(bcf[1]), linToSrgb(bcf[2])];

          const ef = mat.emissiveFactor || [0, 0, 0];
          const isGlassLike = (bcf[3] ?? 1) < 0.96 || /glass|lens|window|visor/i.test(mat.name || '');

          parts.push({
            customMesh: { vao, count: drawCount, indexType },
            customTex,
            localMat: new Float32Array(partLocalMat),
            color,
            emissive: [ef[0] || 0, ef[1] || 0, ef[2] || 0],
            alpha: bcf[3] ?? 1.0,
            rough: pbr.roughnessFactor ?? 0.68,
            metal: pbr.metallicFactor ?? 0.18,
            bump: customTex ? 0.18 : 0.0,
            doubleSided: !!mat.doubleSided,
            blend: mat.alphaMode === 'BLEND' && isGlassLike
          });
        }
      }

      if (node.children) {
        for (const c of node.children) walk(c);
      }
    }

    const scene = gltf.scenes && gltf.scenes[gltf.scene || 0];
    if (scene && scene.nodes) {
      for (const n of scene.nodes) walk(n);
    }

    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    const center = [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5];
    return { parts, min, max, size, center };
  }

  function appendGLB(model, parentMat, target, opts = {}) {
    if (!model) return;
    const castShadow = opts.castShadow !== false;
    const noShadowRecv = !!opts.noShadowRecv;
    const tint = opts.tint || null;
    for (let i = 0; i < model.parts.length; i++) {
      const p = model.parts[i];
      const wm = Mat4.create();
      Mat4.multiply(wm, parentMat, p.localMat);
      const em = opts.emissive || p.emissive || [0, 0, 0];
      target.push({
        model: wm,
        customMesh: p.customMesh,
        customTex: p.customTex,
        tex: p.customTex ? null : 'white',
        color: tint ? [p.color[0] * tint[0], p.color[1] * tint[1], p.color[2] * tint[2]] : p.color,
        emissive: em,
        alpha: p.alpha,
        rough: opts.rough ?? p.rough,
        metal: opts.metal ?? p.metal,
        bump: opts.bump ?? p.bump,
        doubleSided: opts.doubleSided ?? p.doubleSided,
        blend: p.blend,
        unlit: !!opts.unlit,
        castShadow: p.blend ? false : castShadow,
        noShadowRecv
      });
    }
  }

  window.NO = window.NO || {};
  window.NO.loadGLB = loadGLB;
  window.NO.appendGLB = appendGLB;
})();
