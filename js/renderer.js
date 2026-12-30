/* Naija Ops - Custom WebGL2 HDR Forward Renderer
 * Features:
 * - 16-tap Poisson-Disk PCF Soft Shadow Mapping (tight zero-float grounding)
 * - Screen-Space Ambient Occlusion (SSAO) from hardware depth buffer
 * - Multi-pass HDR Gaussian Bloom (muzzle flashes, fires, headlights, sun & speculars)
 * - Warm Lagos Sunlight Color Grading + ACES Filmic Tone Mapping
 */
(function () {
  'use strict';

  const { Mat4 } = window.NO;

  const LIT_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aNormal;
  layout(location = 2) in vec2 aUV;

  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform mat4 uLightVP;
  uniform mat3 uNormalMat;
  uniform vec2 uTexScale;

  out vec3 vWorldPos;
  out vec3 vNormal;
  out vec2 vUV;
  out vec4 vShadowPos;

  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(uNormalMat * aNormal);
    vUV = aUV * uTexScale;
    // Slight normal offset prevents shadow acne while keeping zero Peter-Panning at contact points
    vec4 spWorld = vec4(wp.xyz + vNormal * 0.022, 1.0);
    vShadowPos = uLightVP * spWorld;
    gl_Position = uViewProj * wp;
  }`;

  const LIT_FS = `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  precision highp sampler2DShadow;

  in vec3 vWorldPos;
  in vec3 vNormal;
  in vec2 vUV;
  in vec4 vShadowPos;

  uniform sampler2D uTex;
  uniform sampler2DShadow uShadowMap;
  uniform vec3 uColor;
  uniform vec3 uEmissive;
  uniform float uRoughness;
  uniform float uMetalness;
  uniform float uBumpStrength;
  uniform float uAlpha;
  uniform float uReceiveShadow;
  uniform float uGroundAO;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uGroundColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uTime;
  uniform int uNumLights;
  uniform vec4 uLightPos[8];
  uniform vec4 uLightCol[8];

  out vec4 fragColor;

  // 16-tap Poisson Disk for smooth PCFSoftShadowMap-style penumbras
  const vec2 POISSON[16] = vec2[](
    vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725),
    vec2(-0.09418410, -0.92938870), vec2(0.34495938,  0.29387760),
    vec2(-0.91588581,  0.45771432), vec2(-0.81544232, -0.87912464),
    vec2(-0.38277543,  0.27676845), vec2(0.97484398,  0.75648379),
    vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420),
    vec2(-0.26496911, -0.41893023), vec2(0.79197514,  0.19090188),
    vec2(-0.24188840,  0.99706507), vec2(-0.81409955,  0.91437590),
    vec2(0.19984126,  0.78641367), vec2(0.14383161, -0.14100790)
  );

  float calcShadow(vec4 sp, float ndl) {
    vec3 p = sp.xyz / sp.w;
    p = p * 0.5 + 0.5;
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
    float bias = clamp(0.00032 + 0.00080 * (1.0 - ndl), 0.00032, 0.00135);
    // Per-world-position rotation angle breaks up PCF banding into smooth penumbra
    float ang = fract(sin(dot(vWorldPos.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
    float ca = cos(ang), sa = sin(ang);
    mat2 rot = mat2(ca, sa, -sa, ca);
    vec2 radius = vec2(1.85 / 2048.0);
    float sum = 0.0;
    for (int i = 0; i < 16; i++) {
      vec2 off = (rot * POISSON[i]) * radius;
      sum += texture(uShadowMap, vec3(p.xy + off, p.z - bias));
    }
    return sum * 0.0625;
  }

  void main() {
    vec4 tex = texture(uTex, vUV);
    vec3 albedo = pow(max(tex.rgb * uColor, vec3(0.001)), vec3(2.2));
    float alpha = tex.a * uAlpha;
    if (alpha < 0.015) discard;

    // Pure unlit path for skybox domes (true painted colors, zero fog washout, zero shadow acne!)
    if (uReceiveShadow < -0.5) {
      fragColor = vec4(albedo, alpha);
      return;
    }

    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);

    if (uBumpStrength > 0.001) {
      float hC = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      float dX = dFdx(hC);
      float dY = dFdy(hC);
      vec3 dp1 = dFdx(vWorldPos);
      vec3 dp2 = dFdy(vWorldPos);
      vec3 r1 = cross(dp2, N);
      vec3 r2 = cross(N, dp1);
      float det = dot(dp1, r1);
      if (abs(det) > 1e-6) {
        vec3 surfGrad = sign(det) * (dX * r1 + dY * r2);
        N = normalize(abs(det) * N - surfGrad * uBumpStrength);
      }
    }

    vec3 L = normalize(uSunDir);
    float ndl = max(dot(N, L), 0.0);
    float shadow = (uReceiveShadow > 0.5 && ndl > 0.0) ? calcShadow(vShadowPos, ndl) : 1.0;

    vec3 F0 = mix(vec3(0.04), albedo, uMetalness);
    vec3 kd = (1.0 - F0) * (1.0 - uMetalness);
    float shin = mix(112.0, 7.0, uRoughness * uRoughness);
    float specScale = mix(0.75, 0.06, uRoughness);

    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0001), shin) * specScale * ndl;
    vec3 fres = F0 + (1.0 - F0) * pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 4.0) * (1.0 - uRoughness * 0.8);

    vec3 direct = (kd * albedo * ndl + fres * spec) * uSunColor * shadow;

    // Ground-proximity contact ambient occlusion (plants tires, barriers, containers & boots onto asphalt)
    float contactAO = 1.0;
    if (uGroundAO > 0.5) {
      float nearGround = smoothstep(0.0, 0.48, max(vWorldPos.y, 0.0));
      float downFacing = clamp(0.65 - N.y * 0.65, 0.0, 1.0);
      contactAO = mix(1.0, mix(0.36, 1.0, nearGround), downFacing);
    }

    float hemi = N.y * 0.5 + 0.5;
    vec3 amb = mix(uGroundColor, uSkyColor, hemi) * albedo * (1.0 - uMetalness * 0.42) * contactAO;
    amb += fres * mix(uGroundColor, uSkyColor, max(reflect(-V, N).y, 0.0)) * 0.34 * (1.0 - uRoughness * 0.7) * contactAO;

    // Dynamic point lights (HDR capable for Bloom)
    vec3 pt = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      if (i >= uNumLights) break;
      vec3 toL = uLightPos[i].xyz - vWorldPos;
      float d = length(toL);
      float rad = uLightPos[i].w;
      if (d < rad) {
        vec3 ld = toL / max(d, 0.001);
        float att = clamp(1.0 - d / rad, 0.0, 1.0);
        att *= att;
        float lndl = max(dot(N, ld), 0.0);
        vec3 lh = normalize(ld + V);
        float lspec = pow(max(dot(N, lh), 0.0001), shin) * specScale * lndl;
        pt += (kd * albedo * lndl + fres * lspec) * uLightCol[i].rgb * uLightCol[i].a * att;
      }
    }

    vec3 col = amb + direct + pt + uEmissive * 2.2;

    // Linear HDR Harmattan haze (warm golden horizon glow)
    float dist = length(uCamPos - vWorldPos);
    float heightFactor = exp(-max(vWorldPos.y, 0.0) * 0.18);
    float fogAmt = (uFogDensity > 0.0001) ? (1.0 - exp(-pow(max(dist * uFogDensity, 0.0001), 1.45))) : 0.0;
    fogAmt = (uFogDensity > 0.0001) ? clamp(fogAmt + heightFactor * (1.0 - exp(-dist * 0.008)) * 0.14, 0.0, 0.74) : 0.0;
    vec3 sunFog = mix(uFogColor, vec3(0.95, 0.76, 0.50), pow(max(dot(-V, L), 0.0001), 2.4) * 0.42);
    col = mix(col, sunFog, fogAmt);

    // Output LINEAR HDR radiance into sceneFB (tone-mapped in post-processing!)
    fragColor = vec4(max(col, vec3(0.0)), alpha);
  }`;

  const SHADOW_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  uniform mat4 uModel;
  uniform mat4 uLightVP;
  void main() {
    gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
  }`;

  const SHADOW_FS = `#version 300 es
  precision highp float;
  void main() {}`;

  const UNLIT_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 2) in vec2 aUV;
  uniform mat4 uModel;
  uniform mat4 uViewProj;
  out vec2 vUV;
  void main() {
    vUV = aUV;
    gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
  }`;

  const UNLIT_FS = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec2 vUV;
  uniform sampler2D uTex;
  uniform vec4 uColor;
  out vec4 fragColor;
  void main() {
    vec4 t = texture(uTex, vUV);
    fragColor = vec4(pow(max(t.rgb, vec3(0.0001)), vec3(2.2)) * uColor.rgb, t.a * uColor.a);
    if (fragColor.a < 0.005) discard;
  }`;

  const SKY_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aPos;
  out vec2 vNDC;
  void main() {
    vNDC = aPos;
    gl_Position = vec4(aPos, 0.9999, 1.0);
  }`;

  // Outputs linear HDR Lagos sunlight sky so sun glow feeds naturally into Bloom!
  const SKY_FS = `#version 300 es
  precision highp float;
  in vec2 vNDC;
  uniform mat4 uInvViewProj;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  out vec4 fragColor;
  void main() {
    vec4 farP = uInvViewProj * vec4(vNDC, 1.0, 1.0);
    vec3 dir = normalize(farP.xyz / farP.w - uCamPos);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 zenith = vec3(0.32, 0.48, 0.56);
    vec3 mid = vec3(0.62, 0.67, 0.62);
    vec3 horizon = vec3(0.96, 0.80, 0.58);
    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
    col = mix(col, zenith, smoothstep(0.22, 0.86, h));
    float sun = max(dot(dir, normalize(uSunDir)), 0.0001);
    col += vec3(1.45, 1.05, 0.58) * (pow(sun, 14.0) * 0.35 + pow(sun, 180.0) * 2.2);
    fragColor = vec4(col, 1.0);
  }`;

  const PARTICLE_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aQuad;
  uniform vec3 uCenter;
  uniform float uSize;
  uniform vec3 uRight;
  uniform vec3 uUp;
  uniform float uRot;
  uniform mat4 uViewProj;
  out vec2 vUV;
  void main() {
    float c = cos(uRot), s = sin(uRot);
    vec2 q = vec2(aQuad.x * c - aQuad.y * s, aQuad.x * s + aQuad.y * c) * uSize;
    vec3 wp = uCenter + uRight * q.x + uUp * q.y;
    vUV = aQuad + 0.5;
    gl_Position = uViewProj * vec4(wp, 1.0);
  }`;

  // ================= POST-PROCESSING SHADERS (SSAO + BLOOM + GRADE) =================
  const POST_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aPos;
  out vec2 vUV;
  void main() {
    vUV = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  // 12-Tap Depth-Buffer Screen-Space Ambient Occlusion (SSAO)
  const SSAO_FS = `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;

  in vec2 vUV;
  uniform sampler2D uDepthTex;
  uniform vec2 uTexel;
  uniform float uNear;
  uniform float uFar;
  out vec4 fragColor;

  float linearDepth(vec2 uv) {
    float z = texture(uDepthTex, uv).r * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);
  }

  void main() {
    float rawD = texture(uDepthTex, vUV).r;
    if (rawD >= 0.9998) {
      fragColor = vec4(1.0);
      return;
    }
    float dC = linearDepth(vUV);

    // Estimate local depth slope so flat roads/walls don't self-occlude!
    float dR = linearDepth(vUV + vec2(uTexel.x, 0.0)) - dC;
    float dL = dC - linearDepth(vUV - vec2(uTexel.x, 0.0));
    float dU = linearDepth(vUV + vec2(0.0, uTexel.y)) - dC;
    float dD = dC - linearDepth(vUV - vec2(0.0, uTexel.y));
    vec2 slope = vec2(
      abs(dR) < abs(dL) ? dR : dL,
      abs(dU) < abs(dD) ? dU : dD
    );

    float randAng = fract(sin(dot(vUV * 1024.0, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
    float screenRad = clamp(0.62 / max(dC, 0.6), 0.003, 0.036);
    float occ = 0.0;

    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 12.0) * screenRad;
      float theta = fi * 2.3999632 + randAng;
      vec2 off = vec2(cos(theta), sin(theta)) * r;
      vec2 pxOff = off / max(uTexel, vec2(0.00001));
      float expectedD = dC + dot(slope, pxOff);
      float sampleD = linearDepth(clamp(vUV + off, vec2(0.001), vec2(0.999)));
      float diff = expectedD - sampleD;
      // Only occlude true nearby crevices (0.025m .. 1.15m) with smooth range falloff
      float rangeCheck = smoothstep(0.0, 1.0, 0.95 / (abs(dC - sampleD) + 0.25));
      occ += (diff > 0.028 ? 1.0 : 0.0) * rangeCheck;
    }

    float ao = clamp(1.0 - (occ / 12.0) * 0.78, 0.24, 1.0);
    fragColor = vec4(ao, ao, ao, 1.0);
  }`;

  // HDR Bright-Pass Extraction for Bloom (muzzle flashes, fires, headlights, bright sun & red speculars)
  const BLOOM_EXTRACT_FS = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec2 vUV;
  uniform sampler2D uSceneTex;
  out vec4 fragColor;
  void main() {
    vec3 c = texture(uSceneTex, vUV).rgb;
    float lum = max(max(c.r, c.g), c.b);
    float knee = smoothstep(0.82, 1.85, lum);
    fragColor = vec4(c * knee * 0.68, 1.0);
  }`;

  // Separable 9-tap Gaussian Blur (used for smooth Bloom & SSAO softening)
  const BLUR_FS = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec2 vUV;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  out vec4 fragColor;
  void main() {
    vec3 s = texture(uTex, vUV).rgb * 0.227027;
    s += texture(uTex, vUV + uDir * 1.384615).rgb * 0.316216;
    s += texture(uTex, vUV - uDir * 1.384615).rgb * 0.316216;
    s += texture(uTex, vUV + uDir * 3.230769).rgb * 0.070270;
    s += texture(uTex, vUV - uDir * 3.230769).rgb * 0.070270;
    fragColor = vec4(s, 1.0);
  }`;

  // Final Composite: Scene HDR * Soft SSAO + HDR Bloom + Warm Lagos Sunlight Color Grade + ACES Filmic
  const COMPOSITE_FS = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec2 vUV;
  uniform sampler2D uSceneTex;
  uniform sampler2D uSSAOTex;
  uniform sampler2D uBloomTex;
  uniform vec2 uSSAOTexel;
  out vec4 fragColor;

  vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec3 hdr = texture(uSceneTex, vUV).rgb;

    // 5-tap cross blur on half-res SSAO removes stipple noise cleanly
    float ao = texture(uSSAOTex, vUV).r * 0.36;
    ao += texture(uSSAOTex, vUV + vec2(uSSAOTexel.x, 0.0)).r * 0.16;
    ao += texture(uSSAOTex, vUV - vec2(uSSAOTexel.x, 0.0)).r * 0.16;
    ao += texture(uSSAOTex, vUV + vec2(0.0, uSSAOTexel.y)).r * 0.16;
    ao += texture(uSSAOTex, vUV - vec2(0.0, uSSAOTexel.y)).r * 0.16;

    vec3 bloom = texture(uBloomTex, vUV).rgb;

    // Apply SSAO stronger in ambient/midtones while letting bright direct sun/emissives punch through
    float lumHdr = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
    float aoWeight = mix(1.0, 0.32, clamp(lumHdr * 0.55, 0.0, 1.0));
    vec3 col = hdr * mix(1.0, ao, aoWeight) + bloom * 0.78;

    // ACES Filmic Tone Mapping
    col = aces(col * 1.08);
    col = pow(max(col, vec3(0.0001)), vec3(1.0 / 2.2));

    // Warm Lagos Afternoon Sunlight Color Grading:
    // grounded cool-olive deep shadows -> warm golden Harmattan mid/highlights
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 shadowTint = col * vec3(0.95, 0.98, 1.01);
    vec3 sunTint = col * vec3(1.055, 1.012, 0.935);
    col = mix(shadowTint, sunTint, smoothstep(0.16, 0.76, lum));
    // Subtle saturation & S-curve micro-contrast boost
    col = mix(vec3(lum), col, 1.09);

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  function compileShader(gl, type, src, label = '') {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      console.error('Shader error (' + label + '):', log);
      window.__shaderErrors = window.__shaderErrors || [];
      window.__shaderErrors.push(label + ': ' + log);
    }
    return sh;
  }

  function createProgram(gl, vs, fs, label = '') {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs, label + ' VS'));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs, label + ' FS'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p);
      console.error('Link error (' + label + '):', log);
      window.__shaderErrors = window.__shaderErrors || [];
      window.__shaderErrors.push(label + ' LINK: ' + log);
    }
    return p;
  }

  function getUniforms(gl, prog, names) {
    const u = {};
    for (const n of names) u[n] = gl.getUniformLocation(prog, n);
    return u;
  }

  function buildBox() {
    const d = [
      -0.5,-0.5, 0.5,  0,0,1, 0,1,   0.5,-0.5, 0.5,  0,0,1, 1,1,   0.5, 0.5, 0.5,  0,0,1, 1,0,  -0.5, 0.5, 0.5,  0,0,1, 0,0,
       0.5,-0.5,-0.5,  0,0,-1, 0,1, -0.5,-0.5,-0.5,  0,0,-1, 1,1, -0.5, 0.5,-0.5,  0,0,-1, 1,0,   0.5, 0.5,-0.5,  0,0,-1, 0,0,
       0.5,-0.5, 0.5,  1,0,0, 0,1,   0.5,-0.5,-0.5,  1,0,0, 1,1,   0.5, 0.5,-0.5,  1,0,0, 1,0,   0.5, 0.5, 0.5,  1,0,0, 0,0,
      -0.5,-0.5,-0.5, -1,0,0, 0,1,  -0.5,-0.5, 0.5, -1,0,0, 1,1,  -0.5, 0.5, 0.5, -1,0,0, 1,0,  -0.5, 0.5,-0.5, -1,0,0, 0,0,
      -0.5, 0.5, 0.5,  0,1,0, 0,1,   0.5, 0.5, 0.5,  0,1,0, 1,1,   0.5, 0.5,-0.5,  0,1,0, 1,0,  -0.5, 0.5,-0.5,  0,1,0, 0,0,
      -0.5,-0.5,-0.5,  0,-1,0, 0,1,  0.5,-0.5,-0.5,  0,-1,0, 1,1,  0.5,-0.5, 0.5,  0,-1,0, 1,0, -0.5,-0.5, 0.5,  0,-1,0, 0,0,
    ];
    const idx = [];
    for (let i = 0; i < 6; i++) {
      const o = i * 4;
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return { verts: new Float32Array(d), idx: new Uint16Array(idx) };
  }

  function buildPlane() {
    const d = [
      -0.5, 0,  0.5,  0,1,0, 0,1,
       0.5, 0,  0.5,  0,1,0, 1,1,
       0.5, 0, -0.5,  0,1,0, 1,0,
      -0.5, 0, -0.5,  0,1,0, 0,0,
    ];
    return { verts: new Float32Array(d), idx: new Uint16Array([0,1,2, 0,2,3]) };
  }

  function buildQuad() {
    const d = [
      -0.5,-0.5, 0,  0,0,1, 0,1,
       0.5,-0.5, 0,  0,0,1, 1,1,
       0.5, 0.5, 0,  0,0,1, 1,0,
      -0.5, 0.5, 0,  0,0,1, 0,0,
    ];
    return { verts: new Float32Array(d), idx: new Uint16Array([0,1,2, 0,2,3]) };
  }

  function buildCylinder(segs = 14) {
    const verts = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(c * 0.5, -0.5, s * 0.5, c, 0, s, i / segs, 1);
      verts.push(c * 0.5,  0.5, s * 0.5, c, 0, s, i / segs, 0);
    }
    for (let i = 0; i < segs; i++) {
      const o = i * 2;
      idx.push(o, o + 3, o + 2, o, o + 1, o + 3);
    }
    const topCenter = verts.length / 8;
    verts.push(0, 0.5, 0, 0, 1, 0, 0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(c * 0.5, 0.5, s * 0.5, 0, 1, 0, c * 0.5 + 0.5, s * 0.5 + 0.5);
    }
    for (let i = 0; i < segs; i++) {
      idx.push(topCenter, topCenter + i + 2, topCenter + i + 1);
    }
    const botCenter = verts.length / 8;
    verts.push(0, -0.5, 0, 0, -1, 0, 0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(c * 0.5, -0.5, s * 0.5, 0, -1, 0, c * 0.5 + 0.5, s * 0.5 + 0.5);
    }
    for (let i = 0; i < segs; i++) {
      idx.push(botCenter, botCenter + i + 1, botCenter + i + 2);
    }
    return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
  }

  function buildSphere(lat = 10, lon = 12) {
    const verts = [];
    const idx = [];
    for (let y = 0; y <= lat; y++) {
      const v = y / lat;
      const theta = v * Math.PI;
      const st = Math.sin(theta), ct = Math.cos(theta);
      for (let x = 0; x <= lon; x++) {
        const u = x / lon;
        const phi = u * Math.PI * 2;
        const nx = st * Math.cos(phi);
        const ny = ct;
        const nz = st * Math.sin(phi);
        verts.push(nx * 0.5, ny * 0.5, nz * 0.5, nx, ny, nz, u, v);
      }
    }
    for (let y = 0; y < lat; y++) {
      for (let x = 0; x < lon; x++) {
        const a = y * (lon + 1) + x;
        const b = a + lon + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
      if (!gl) {
        throw new Error('WebGL2 is required to run Naija Ops.');
      }
      this.gl = gl;
      this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      this.floatExt = gl.getExtension('EXT_color_buffer_float');
      this.textures = {};
      this.meshes = {};

      // Compile core & post-processing programs
      this.litProg = createProgram(gl, LIT_VS, LIT_FS, 'LIT');
      this.litU = getUniforms(gl, this.litProg, [
        'uModel', 'uViewProj', 'uLightVP', 'uNormalMat', 'uTexScale', 'uTex', 'uShadowMap',
        'uColor', 'uEmissive', 'uRoughness', 'uMetalness', 'uBumpStrength', 'uAlpha',
        'uReceiveShadow', 'uGroundAO', 'uCamPos', 'uSunDir', 'uSunColor', 'uSkyColor',
        'uGroundColor', 'uFogColor', 'uFogDensity', 'uTime', 'uNumLights', 'uLightPos', 'uLightCol'
      ]);

      this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS, 'SHADOW');
      this.shadowU = getUniforms(gl, this.shadowProg, ['uModel', 'uLightVP']);

      this.unlitProg = createProgram(gl, UNLIT_VS, UNLIT_FS, 'UNLIT');
      this.unlitU = getUniforms(gl, this.unlitProg, ['uModel', 'uViewProj', 'uTex', 'uColor']);

      this.skyProg = createProgram(gl, SKY_VS, SKY_FS, 'SKY');
      this.skyU = getUniforms(gl, this.skyProg, ['uInvViewProj', 'uCamPos', 'uSunDir']);

      this.partProg = createProgram(gl, PARTICLE_VS, UNLIT_FS, 'PART');
      this.partU = getUniforms(gl, this.partProg, ['uCenter', 'uSize', 'uRight', 'uUp', 'uRot', 'uViewProj', 'uTex', 'uColor']);

      this.ssaoProg = createProgram(gl, POST_VS, SSAO_FS, 'SSAO');
      this.ssaoU = getUniforms(gl, this.ssaoProg, ['uDepthTex', 'uTexel', 'uNear', 'uFar']);

      this.bloomExtractProg = createProgram(gl, POST_VS, BLOOM_EXTRACT_FS, 'BLOOM_EXT');
      this.bloomExtractU = getUniforms(gl, this.bloomExtractProg, ['uSceneTex']);

      this.blurProg = createProgram(gl, POST_VS, BLUR_FS, 'BLUR');
      this.blurU = getUniforms(gl, this.blurProg, ['uTex', 'uDir']);

      this.compProg = createProgram(gl, POST_VS, COMPOSITE_FS, 'COMPOSITE');
      this.compU = getUniforms(gl, this.compProg, ['uSceneTex', 'uSSAOTex', 'uBloomTex', 'uSSAOTexel']);

      // Build geometry buffers
      this.meshes.box = this._uploadMesh(buildBox());
      this.meshes.plane = this._uploadMesh(buildPlane());
      this.meshes.quad = this._uploadMesh(buildQuad());
      this.meshes.cyl = this._uploadMesh(buildCylinder(14));
      this.meshes.cylLow = this._uploadMesh(buildCylinder(8));
      this.meshes.sphere = this._uploadMesh(buildSphere(10, 12));

      // Fullscreen quad VAO (shared by Sky, SSAO, Bloom, Composite)
      this.skyVAO = gl.createVertexArray();
      gl.bindVertexArray(this.skyVAO);
      const sb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // Particle quad VAO
      this.partVAO = gl.createVertexArray();
      gl.bindVertexArray(this.partVAO);
      const pb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5,-0.5, 0.5,-0.5, -0.5,0.5, 0.5,0.5]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // Shadow map framebuffer (2048x2048 DEPTH_COMPONENT24)
      this.shadowSize = 2048;
      this.shadowTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.shadowFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      // Upload procedural textures
      const raw = window.NO.createTextures();
      for (const k of Object.keys(raw)) {
        this.textures[k] = this._uploadTexture(raw[k].canvas, raw[k].repeat);
      }

      // Warm Lagos Mainland afternoon sunlight & sky lighting
      this.sunDir = new Float32Array([-0.38, 0.74, 0.55]);
      const sl = Math.hypot(this.sunDir[0], this.sunDir[1], this.sunDir[2]);
      this.sunDir[0] /= sl; this.sunDir[1] /= sl; this.sunDir[2] /= sl;
      this.sunColor = new Float32Array([2.45, 2.12, 1.66]);
      this.skyColor = new Float32Array([0.58, 0.67, 0.70]);
      this.groundColor = new Float32Array([0.38, 0.30, 0.21]);
      this.fogColor = new Float32Array([0.54, 0.53, 0.45]);
      this.fogDensity = 0.0080;

      // Scratch matrices & arrays
      this.viewMat = Mat4.create();
      this.projMat = Mat4.create();
      this.viewProj = Mat4.create();
      this.invViewProj = Mat4.create();
      this.lightView = Mat4.create();
      this.lightProj = Mat4.create();
      this.lightVP = Mat4.create();
      this.normalMat = new Float32Array(9);
      this.lightPosFlat = new Float32Array(8 * 4);
      this.lightColFlat = new Float32Array(8 * 4);
      this.tmpMat = Mat4.create();

      this.particles = [];
      this.tracers = [];
      this.lights = [];

      this.postReady = false;
      this.fbWidth = 0;
      this.fbHeight = 0;

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      this.resize();
    }

    _createColorTex(w, h, useFloat) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (useFloat && this.floatExt) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    _rebuildPostBuffers(w, h) {
      const gl = this.gl;
      if (this.sceneFB) {
        gl.deleteFramebuffer(this.sceneFB);
        gl.deleteTexture(this.sceneColorTex);
        gl.deleteTexture(this.sceneDepthTex);
        gl.deleteFramebuffer(this.ssaoFB);
        gl.deleteTexture(this.ssaoTex);
        gl.deleteFramebuffer(this.bloomFB1);
        gl.deleteTexture(this.bloomTex1);
        gl.deleteFramebuffer(this.bloomFB2);
        gl.deleteTexture(this.bloomTex2);
      }

      this.fbWidth = w;
      this.fbHeight = h;
      this.ssaoW = Math.max(2, Math.floor(w * 0.5));
      this.ssaoH = Math.max(2, Math.floor(h * 0.5));
      this.bloomW = Math.max(2, Math.floor(w * 0.25));
      this.bloomH = Math.max(2, Math.floor(h * 0.25));

      // 1. HDR Scene FBO + readable DEPTH_COMPONENT24 texture for SSAO
      this.sceneColorTex = this._createColorTex(w, h, true);
      this.sceneDepthTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.sceneFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneColorTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sceneDepthTex, 0);

      // Fallback to RGBA8 if half-float FBO isn't complete on a particular driver
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteTexture(this.sceneColorTex);
        this.sceneColorTex = this._createColorTex(w, h, false);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneColorTex, 0);
      }
      const sceneOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;

      // 2. Half-res SSAO FBO
      this.ssaoTex = this._createColorTex(this.ssaoW, this.ssaoH, false);
      this.ssaoFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ssaoTex, 0);
      const ssaoOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;

      // 3. Quarter-res Ping-Pong HDR Bloom FBOs
      const useFloatBloom = !!this.floatExt && sceneOk;
      this.bloomTex1 = this._createColorTex(this.bloomW, this.bloomH, useFloatBloom);
      this.bloomFB1 = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFB1);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTex1, 0);

      this.bloomTex2 = this._createColorTex(this.bloomW, this.bloomH, useFloatBloom);
      this.bloomFB2 = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFB2);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTex2, 0);
      const bloomOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.postReady = sceneOk && ssaoOk && bloomOk;
    }

    _uploadMesh(geo) {
      const gl = this.gl;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, geo.verts, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
      const stride = 8 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
      gl.bindVertexArray(null);
      return { vao, count: geo.idx.length };
    }

    _uploadTexture(canvas, repeat) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      if (this.aniso) {
        const max = gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
      }
      return tex;
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      const w = Math.max(2, Math.floor(window.innerWidth * dpr));
      const h = Math.max(2, Math.floor(window.innerHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.width = w;
      this.height = h;
      this.aspect = w / Math.max(1, h);
      if (w !== this.fbWidth || h !== this.fbHeight) {
        this._rebuildPostBuffers(w, h);
      }
    }

    spawnParticle(opts) {
      if (this.particles.length > 260) this.particles.shift();
      this.particles.push({
        x: opts.x, y: opts.y, z: opts.z,
        vx: opts.vx || 0, vy: opts.vy || 0, vz: opts.vz || 0,
        size: opts.size || 0.6,
        grow: opts.grow || 0,
        life: 0,
        maxLife: opts.life || 1.0,
        r: opts.r ?? 1, g: opts.g ?? 1, b: opts.b ?? 1, a: opts.a ?? 0.6,
        additive: !!opts.additive,
        gravity: opts.gravity || 0,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.2,
        tex: opts.tex || 'smoke'
      });
    }

    spawnTracer(sx, sy, sz, ex, ey, ez, r = 1.6, g = 1.15, b = 0.42, width = 0.045, life = 0.09) {
      this.tracers.push({ sx, sy, sz, ex, ey, ez, r, g, b, width, life: 0, maxLife: life });
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.size += p.grow * dt;
        p.rot += p.rotSpeed * dt;
      }
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        this.tracers[i].life += dt;
        if (this.tracers[i].life >= this.tracers[i].maxLife) {
          this.tracers.splice(i, 1);
        }
      }
    }

    _prepareLightVP(camX, camZ) {
      // Tight shadow frustum snapped in texel steps for crisp, zero-float grounded shadows
      const snap = 0.75;
      const cx = Math.round(camX / snap) * snap;
      const cz = Math.round((camZ - 14) / snap) * snap;
      const range = 28;
      Mat4.ortho(this.lightProj, -range, range, -range, range, 8, 94);
      Mat4.lookAt(
        this.lightView,
        cx + this.sunDir[0] * 48,
        this.sunDir[1] * 48,
        cz + this.sunDir[2] * 48,
        cx, 0, cz,
        0, 1, 0
      );
      Mat4.multiply(this.lightVP, this.lightProj, this.lightView);
    }

    _uploadLights(lights) {
      const gl = this.gl;
      const count = Math.min(8, lights.length);
      for (let i = 0; i < count; i++) {
        const l = lights[i];
        this.lightPosFlat[i * 4] = l.x;
        this.lightPosFlat[i * 4 + 1] = l.y;
        this.lightPosFlat[i * 4 + 2] = l.z;
        this.lightPosFlat[i * 4 + 3] = l.radius;
        this.lightColFlat[i * 4] = l.r;
        this.lightColFlat[i * 4 + 1] = l.g;
        this.lightColFlat[i * 4 + 2] = l.b;
        this.lightColFlat[i * 4 + 3] = l.intensity;
      }
      gl.uniform1i(this.litU.uNumLights, count);
      gl.uniform4fv(this.litU.uLightPos, this.lightPosFlat);
      gl.uniform4fv(this.litU.uLightCol, this.lightColFlat);
    }

    _drawLitItem(item, isViewModel = false) {
      const gl = this.gl;
      const mesh = item.customMesh || this.meshes[item.mesh || 'box'];
      gl.bindVertexArray(mesh.vao);
      gl.uniformMatrix4fv(this.litU.uModel, false, item.model);
      Mat4.normalFromMat4(this.normalMat, item.model);
      gl.uniformMatrix3fv(this.litU.uNormalMat, false, this.normalMat);
      gl.uniform2f(this.litU.uTexScale, item.uvX || 1, item.uvY || 1);

      const tex = item.customTex || this.textures[item.tex || 'white'] || this.textures.white;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);

      const c = item.color || [1, 1, 1];
      gl.uniform3f(this.litU.uColor, c[0], c[1], c[2]);
      const e = item.emissive || [0, 0, 0];
      gl.uniform3f(this.litU.uEmissive, e[0], e[1], e[2]);
      gl.uniform1f(this.litU.uRoughness, item.rough ?? 0.78);
      gl.uniform1f(this.litU.uMetalness, item.metal ?? 0.08);
      gl.uniform1f(this.litU.uBumpStrength, item.bump ?? 0.35);
      gl.uniform1f(this.litU.uAlpha, item.alpha ?? 1.0);
      gl.uniform1f(this.litU.uReceiveShadow, item.unlit ? -1.0 : (item.noShadowRecv ? 0.0 : 1.0));
      gl.uniform1f(this.litU.uGroundAO, isViewModel ? 0.0 : 1.0);

      if (item.doubleSided) gl.disable(gl.CULL_FACE);
      else gl.enable(gl.CULL_FACE);

      if (item.customMesh) {
        if (mesh.indexType) gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      } else {
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
    }

    render(scene) {
      const gl = this.gl;
      const { camPos, camYaw, camPitch, fov, staticItems, dynamicItems, decals, lightShafts, lights, weaponItems, weaponLight, time } = scene;

      const near = 0.14, far = 240.0;
      const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
      const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
      const fx = -sy * cp, fy = sp, fz = -cy * cp;
      const rx = cy, ry = 0, rz = -sy;
      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;

      Mat4.perspective(this.projMat, fov, this.aspect, near, far);
      Mat4.lookAt(this.viewMat, camPos[0], camPos[1], camPos[2], camPos[0] + fx, camPos[1] + fy, camPos[2] + fz, 0, 1, 0);
      Mat4.multiply(this.viewProj, this.projMat, this.viewMat);
      Mat4.invert(this.invViewProj, this.viewProj);

      // 1. DIRECTIONAL SUN SHADOW PASS (2048x2048 PCF)
      this._prepareLightVP(camPos[0], camPos[2]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(this.shadowProg);
      gl.uniformMatrix4fv(this.shadowU.uLightVP, false, this.lightVP);

      for (let i = 0; i < staticItems.length; i++) {
        const it = staticItems[i];
        if (it.castShadow === false) continue;
        const m = it.customMesh || this.meshes[it.mesh || 'box'];
        gl.bindVertexArray(m.vao);
        gl.uniformMatrix4fv(this.shadowU.uModel, false, it.model);
        if (it.customMesh) {
          if (m.indexType) gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
          else gl.drawArrays(gl.TRIANGLES, 0, m.count);
        } else {
          gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        }
      }
      for (let i = 0; i < dynamicItems.length; i++) {
        const it = dynamicItems[i];
        if (it.castShadow === false) continue;
        const m = it.customMesh || this.meshes[it.mesh || 'box'];
        gl.bindVertexArray(m.vao);
        gl.uniformMatrix4fv(this.shadowU.uModel, false, it.model);
        if (it.customMesh) {
          if (m.indexType) gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
          else gl.drawArrays(gl.TRIANGLES, 0, m.count);
        } else {
          gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 2. MAIN HDR SCENE PASS (into sceneFB if postReady)
      const targetFB = this.postReady ? this.sceneFB : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFB);
      gl.viewport(0, 0, this.width, this.height);
      gl.clearColor(0.25, 0.30, 0.32, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Sky Dome
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.skyProg);
      gl.uniformMatrix4fv(this.skyU.uInvViewProj, false, this.invViewProj);
      gl.uniform3f(this.skyU.uCamPos, camPos[0], camPos[1], camPos[2]);
      gl.uniform3fv(this.skyU.uSunDir, this.sunDir);
      gl.bindVertexArray(this.skyVAO);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Opaque World Lit Geometry
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.useProgram(this.litProg);
      gl.uniformMatrix4fv(this.litU.uViewProj, false, this.viewProj);
      gl.uniformMatrix4fv(this.litU.uLightVP, false, this.lightVP);
      gl.uniform3f(this.litU.uCamPos, camPos[0], camPos[1], camPos[2]);
      gl.uniform3fv(this.litU.uSunDir, this.sunDir);
      gl.uniform3fv(this.litU.uSunColor, this.sunColor);
      gl.uniform3fv(this.litU.uSkyColor, this.skyColor);
      gl.uniform3fv(this.litU.uGroundColor, this.groundColor);
      gl.uniform3fv(this.litU.uFogColor, this.fogColor);
      gl.uniform1f(this.litU.uFogDensity, this.fogDensity);
      gl.uniform1f(this.litU.uTime, time);
      gl.uniform1i(this.litU.uTex, 0);
      gl.uniform1i(this.litU.uShadowMap, 1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

      this._uploadLights(lights);

      const blendItems = [];
      for (let i = 0; i < staticItems.length; i++) {
        const it = staticItems[i];
        if (it.blend) blendItems.push(it); else this._drawLitItem(it, false);
      }
      for (let i = 0; i < dynamicItems.length; i++) {
        const it = dynamicItems[i];
        if (it.blend) blendItems.push(it); else this._drawLitItem(it, false);
      }

      // 3. SSAO PASS (evaluates clean opaque world depth BEFORE particles & viewmodel!)
      if (this.postReady && !scene.skipSSAO) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoFB);
        gl.viewport(0, 0, this.ssaoW, this.ssaoH);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.disable(gl.BLEND);
        gl.useProgram(this.ssaoProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTex);
        gl.uniform1i(this.ssaoU.uDepthTex, 0);
        gl.uniform2f(this.ssaoU.uTexel, 1.0 / this.width, 1.0 / this.height);
        gl.uniform1f(this.ssaoU.uNear, near);
        gl.uniform1f(this.ssaoU.uFar, far);
        gl.bindVertexArray(this.skyVAO);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // Return to sceneFB for decals, glass, shafts, particles & weapon viewmodel
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB);
        gl.viewport(0, 0, this.width, this.height);
        gl.enable(gl.DEPTH_TEST);
      } else if (this.postReady && scene.skipSSAO) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoFB);
        gl.clearColor(1, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB);
        gl.viewport(0, 0, this.width, this.height);
        gl.enable(gl.DEPTH_TEST);
      }

      // 4. TRANSLUCENT VEHICLE GLASS / CANOPIES
      if (blendItems.length) {
        gl.useProgram(this.litProg);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        for (let i = 0; i < blendItems.length; i++) this._drawLitItem(blendItems[i], false);
      }

      // 5. CONTACT SHADOW DECALS (deep grounding under every vehicle, container, barrel & soldier)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE);
      gl.useProgram(this.unlitProg);
      gl.uniformMatrix4fv(this.unlitU.uViewProj, false, this.viewProj);
      gl.uniform1i(this.unlitU.uTex, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.shadowBlob);
      gl.bindVertexArray(this.meshes.plane.vao);
      for (let i = 0; i < decals.length; i++) {
        const d = decals[i];
        gl.uniformMatrix4fv(this.unlitU.uModel, false, d.model);
        gl.uniform4f(this.unlitU.uColor, 1, 1, 1, Math.min(0.92, d.alpha * 1.18));
        gl.drawElements(gl.TRIANGLES, this.meshes.plane.count, gl.UNSIGNED_SHORT, 0);
      }

      // 6. VOLUMETRIC LIGHT SHAFTS
      gl.disable(gl.CULL_FACE);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.lightShaft);
      gl.bindVertexArray(this.meshes.quad.vao);
      for (let i = 0; i < lightShafts.length; i++) {
        const s = lightShafts[i];
        gl.uniformMatrix4fv(this.unlitU.uModel, false, s.model);
        gl.uniform4f(this.unlitU.uColor, s.r * 1.25, s.g * 1.2, s.b * 1.1, s.alpha);
        gl.drawElements(gl.TRIANGLES, this.meshes.quad.count, gl.UNSIGNED_SHORT, 0);
      }

      // 7. HDR BULLET TRACERS (feed into Bloom!)
      gl.bindTexture(gl.TEXTURE_2D, this.textures.white);
      gl.bindVertexArray(this.meshes.box.vao);
      for (let i = 0; i < this.tracers.length; i++) {
        const tr = this.tracers[i];
        const a = 1 - tr.life / tr.maxLife;
        const dx = tr.ex - tr.sx, dy = tr.ey - tr.sy, dz = tr.ez - tr.sz;
        const len = Math.max(0.05, Math.hypot(dx, dy, dz));
        const mx = (tr.sx + tr.ex) * 0.5, my = (tr.sy + tr.ey) * 0.5, mz = (tr.sz + tr.ez) * 0.5;
        const yaw = Math.atan2(dx, dz);
        const hlen = Math.hypot(dx, dz);
        const pitch = -Math.atan2(dy, hlen);
        Mat4.fromTRS(this.tmpMat, mx, my, mz, pitch, yaw, 0, tr.width, tr.width, len);
        gl.uniformMatrix4fv(this.unlitU.uModel, false, this.tmpMat);
        gl.uniform4f(this.unlitU.uColor, tr.r * 1.8, tr.g * 1.6, tr.b * 1.3, a * 0.92);
        gl.drawElements(gl.TRIANGLES, this.meshes.box.count, gl.UNSIGNED_SHORT, 0);
      }

      // 8. BILLBOARD PARTICLES (smoke, dust, fire, sparks)
      gl.useProgram(this.partProg);
      gl.uniformMatrix4fv(this.partU.uViewProj, false, this.viewProj);
      gl.uniform3f(this.partU.uRight, rx, ry, rz);
      gl.uniform3f(this.partU.uUp, ux, uy, uz);
      gl.uniform1i(this.partU.uTex, 0);
      gl.bindVertexArray(this.partVAO);

      for (let pass = 0; pass < 2; pass++) {
        const wantAdd = pass === 1;
        gl.blendFunc(gl.SRC_ALPHA, wantAdd ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
        const boost = wantAdd ? 1.85 : 1.0;
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          if (p.additive !== wantAdd) continue;
          const t = p.life / p.maxLife;
          const fade = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * (1 - t);
          gl.bindTexture(gl.TEXTURE_2D, this.textures[p.tex] || this.textures.smoke);
          gl.uniform3f(this.partU.uCenter, p.x, p.y, p.z);
          gl.uniform1f(this.partU.uSize, p.size);
          gl.uniform1f(this.partU.uRot, p.rot);
          gl.uniform4f(this.partU.uColor, p.r * boost, p.g * boost, p.b * boost, p.a * fade);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }

      // 9. FIRST-PERSON WEAPON + HANDS VIEWMODEL PASS (depth-cleared; gets HDR Bloom & Lagos Color Grade!)
      if (weaponItems && weaponItems.length > 0) {
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.disable(gl.BLEND);

        Mat4.perspective(this.projMat, scene.vmFov || 0.94, this.aspect, 0.03, 12);
        Mat4.identity(this.viewMat);
        Mat4.multiply(this.tmpMat, this.projMat, this.viewMat);

        gl.useProgram(this.litProg);
        gl.uniformMatrix4fv(this.litU.uViewProj, false, this.tmpMat);
        gl.uniformMatrix4fv(this.litU.uLightVP, false, this.lightVP);
        gl.uniform3f(this.litU.uCamPos, 0, 0, 0);
        gl.uniform3f(this.litU.uSunDir, -0.42, 0.74, 0.52);
        gl.uniform3f(this.litU.uSunColor, 2.3, 2.02, 1.66);
        gl.uniform3f(this.litU.uSkyColor, 0.62, 0.69, 0.72);
        gl.uniform3f(this.litU.uGroundColor, 0.36, 0.28, 0.20);
        gl.uniform1f(this.litU.uFogDensity, 0.0);
        gl.uniform1i(this.litU.uTex, 0);
        gl.uniform1i(this.litU.uShadowMap, 1);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

        const wLights = weaponLight ? [weaponLight] : [];
        this._uploadLights(wLights);

        const vmBlend = [];
        for (let i = 0; i < weaponItems.length; i++) {
          const it = weaponItems[i];
          if (it.blend) vmBlend.push(it);
          else this._drawLitItem({ ...it, noShadowRecv: true }, true);
        }
        // Render translucent holographic optic lens after opaque weapon & hands!
        if (vmBlend.length) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          for (let i = 0; i < vmBlend.length; i++) {
            this._drawLitItem({ ...vmBlend[i], noShadowRecv: true }, true);
          }
        }

        if (scene.muzzleFlash) {
          const mf = scene.muzzleFlash;
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.depthMask(false);
          gl.disable(gl.CULL_FACE);
          gl.useProgram(this.unlitProg);
          gl.uniformMatrix4fv(this.unlitU.uViewProj, false, this.tmpMat);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.textures.smoke);
          gl.bindVertexArray(this.meshes.quad.vao);
          gl.uniformMatrix4fv(this.unlitU.uModel, false, mf.model);
          // Bright HDR > 1.0 emission so Bloom produces a realistic fiery muzzle halo!
          gl.uniform4f(this.unlitU.uColor, 2.8, 1.85, 0.72, mf.alpha);
          gl.drawElements(gl.TRIANGLES, this.meshes.quad.count, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 10. POST-PROCESSING: HDR BLOOM + SSAO + WARM LAGOS SUNLIGHT COLOR GRADING
      if (this.postReady) {
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(this.skyVAO);

        // 10a. Extract HDR bright highlights -> bloomFB1
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFB1);
        gl.viewport(0, 0, this.bloomW, this.bloomH);
        gl.useProgram(this.bloomExtractProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
        gl.uniform1i(this.bloomExtractU.uSceneTex, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // 10b. Horizontal Gaussian Blur -> bloomFB2
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFB2);
        gl.useProgram(this.blurProg);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTex1);
        gl.uniform1i(this.blurU.uTex, 0);
        gl.uniform2f(this.blurU.uDir, 1.0 / this.bloomW, 0.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // 10c. Vertical Gaussian Blur -> bloomFB1
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFB1);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTex2);
        gl.uniform2f(this.blurU.uDir, 0.0, 1.0 / this.bloomH);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // 10d. Final Composite to Screen Backbuffer
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.width, this.height);
        gl.useProgram(this.compProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
        gl.uniform1i(this.compU.uSceneTex, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.ssaoTex);
        gl.uniform1i(this.compU.uSSAOTex, 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTex1);
        gl.uniform1i(this.compU.uBloomTex, 2);
        gl.uniform2f(this.compU.uSSAOTexel, 1.0 / this.ssaoW, 1.0 / this.ssaoH);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    }
  }

  window.NO = window.NO || {};
  window.NO.Renderer = Renderer;
})();
