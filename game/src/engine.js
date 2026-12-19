// ============================================================================ engine.js
// Gran Theft Banana renderer (WebGL2). Forward HDR shading into a 4x MSAA float target, then a post chain:
//   opaque + sky  ->  MSAA resolve (color + depth)  ->  water (refraction, absorption, foam)  ->  SSAO  ->
//   bloom (dual filter)  ->  sun shafts  ->  composite (ACES, grade, vignette, grain, chromatic aberration)
// Lighting: GGX sun with two shadow cascades, sky irradiance + sky-reflection specular (procedural env),
// height fog with sun in-scatter, night point lights. Instanced static meshes + GPU-skinned characters.
'use strict';

// ---------------------------------------------------------------- math (column-major 4x4, like WebGL)
const M4 = {
  ident() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
  mul(a, b, out) { out = out || new Float32Array(16);
    const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
    for (let c = 0; c < 4; c++) { const b0=b[c*4],b1=b[c*4+1],b2=b[c*4+2],b3=b[c*4+3];
      out[c*4]=a00*b0+a10*b1+a20*b2+a30*b3; out[c*4+1]=a01*b0+a11*b1+a21*b2+a31*b3; out[c*4+2]=a02*b0+a12*b1+a22*b2+a32*b3; out[c*4+3]=a03*b0+a13*b1+a23*b2+a33*b3; }
    return out; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,-2/(f-n),0, -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]); },
  lookAt(eye, at, up) { const z = V3.norm(V3.sub(eye, at)), x = V3.norm(V3.cross(up, z)), y = V3.cross(z, x);
    return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -V3.dot(x, eye), -V3.dot(y, eye), -V3.dot(z, eye), 1]); },
  trs(p, yaw, s, out) { // translate * rotY(yaw) * scale  (s: number or [sx,sy,sz])
    out = out || new Float32Array(16); const c = Math.cos(yaw), sn = Math.sin(yaw);
    const sx = typeof s === 'number' ? s : s[0], sy = typeof s === 'number' ? s : s[1], sz = typeof s === 'number' ? s : s[2];
    out[0] = c*sx; out[1] = 0; out[2] = -sn*sx; out[3] = 0; out[4] = 0; out[5] = sy; out[6] = 0; out[7] = 0;
    out[8] = sn*sz; out[9] = 0; out[10] = c*sz; out[11] = 0; out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1; return out; },
  rotXYZ(rx, ry, rz, out) { // R = Ry * Rx * Rz (yaw, pitch, roll)
    out = out || new Float32Array(16);
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    out[0] = cy*cz + sy*sx*sz; out[1] = cx*sz; out[2] = -sy*cz + cy*sx*sz; out[3] = 0;
    out[4] = -cy*sz + sy*sx*cz; out[5] = cx*cz; out[6] = sy*sz + cy*sx*cz; out[7] = 0;
    out[8] = sy*cx; out[9] = -sx; out[10] = cy*cx; out[11] = 0; out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1; return out; },
  invert(m, out) { out = out || new Float32Array(16);
    const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
    const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
    let det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; if (!det) return null; det=1/det;
    out[0]=(a11*b11-a12*b10+a13*b09)*det; out[1]=(a02*b10-a01*b11-a03*b09)*det; out[2]=(a31*b05-a32*b04+a33*b03)*det; out[3]=(a22*b04-a21*b05-a23*b03)*det;
    out[4]=(a12*b08-a10*b11-a13*b07)*det; out[5]=(a00*b11-a02*b08+a03*b07)*det; out[6]=(a32*b02-a30*b05-a33*b01)*det; out[7]=(a20*b05-a22*b02+a23*b01)*det;
    out[8]=(a10*b10-a11*b08+a13*b06)*det; out[9]=(a01*b08-a00*b10-a03*b06)*det; out[10]=(a30*b04-a31*b02+a33*b00)*det; out[11]=(a21*b02-a20*b04-a23*b00)*det;
    out[12]=(a11*b07-a10*b09-a12*b06)*det; out[13]=(a00*b09-a01*b07+a02*b06)*det; out[14]=(a31*b01-a30*b03-a32*b00)*det; out[15]=(a20*b03-a21*b01+a22*b00)*det; return out; },
  xformP(m, p, out) { out = out || [0,0,0]; const x=p[0],y=p[1],z=p[2];
    out[0]=m[0]*x+m[4]*y+m[8]*z+m[12]; out[1]=m[1]*x+m[5]*y+m[9]*z+m[13]; out[2]=m[2]*x+m[6]*y+m[10]*z+m[14]; return out; },
  xformV(m, v, out) { out = out || [0,0,0]; const x=v[0],y=v[1],z=v[2];
    out[0]=m[0]*x+m[4]*y+m[8]*z; out[1]=m[1]*x+m[5]*y+m[9]*z; out[2]=m[2]*x+m[6]*y+m[10]*z; return out; },
  copy(m, out) { out = out || new Float32Array(16); out.set(m); return out; },
  translate(x, y, z) { const m = M4.ident(); m[12] = x; m[13] = y; m[14] = z; return m; },
};
const V3 = {
  add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  scale: (a, s) => [a[0]*s, a[1]*s, a[2]*s], dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), dist: (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]),
  norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; },
  lerp: (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t],
  mix3: (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t],
};
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-k * dt));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hexrgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const srgb2lin = c => c.map(x => Math.pow(x, 2.2));
const TAU = Math.PI * 2;
function angleLerp(a, b, t) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; }
function wrapAngle(a) { a = a % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; }
function RNG(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- shared GLSL
const GLSL_SKY = `
const float PI = 3.14159265;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uGnd; uniform float uDay; uniform float uDusk; uniform float uTime;
uniform vec3 uMoonDir; uniform vec3 uMoonCol;
vec3 sane(vec3 c) { return vec3(c.r >= 0.0 && c.r < 6e4 ? c.r : 0.0, c.g >= 0.0 && c.g < 6e4 ? c.g : 0.0, c.b >= 0.0 && c.b < 6e4 ? c.b : 0.0); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm4(vec2 p) { float s = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = m * p; a *= 0.5; } return s; }
float fbm6(vec2 p) { float s = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { s += a * vnoise(p); p = m * p; a *= 0.5; } return s; }
// sky radiance along d (no sun disc, no clouds): used for the sky dome and for reflections
vec3 skyEnv(vec3 d) {
  float y = d.y;
  vec3 c = mix(uHor, uZen, pow(clamp(y, 0.0, 1.0), 0.42));
  vec2 sh = normalize(uSunDir.xz + vec2(1e-5)); vec2 dh = normalize(d.xz + vec2(1e-5));
  float az = max(dot(sh, dh), 0.0);
  float glowAmt = smoothstep(-0.25, 0.02, uSunDir.y);
  c += uSunCol * pow(az, 5.0) * exp(-max(y, 0.0) * 4.0) * (0.06 + 0.42 * uDusk) * glowAmt;
  float mu = max(dot(d, uSunDir), 0.0);
  c += uSunCol * (pow(mu, 6.0) * 0.12 + pow(mu, 48.0) * 0.45) * smoothstep(-0.12, 0.04, uSunDir.y);
  if (y < 0.0) c = mix(c, uGnd * 0.9, smoothstep(0.0, 0.18, -y));
  return c;
}
vec3 ambientIrr(vec3 n) {
  float up = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 sky = mix(uHor, uZen, 0.45); sky = mix(vec3(dot(sky, vec3(0.3333))), sky, 0.5);      // skylight, a little less blue than the sky
  vec3 c = mix(uGnd, sky, smoothstep(0.0, 1.0, up));
  c += uSunCol * 0.05 * max(dot(n, normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(1e-5))), 0.0) * smoothstep(-0.1, 0.1, uSunDir.y);
  return c;
}
`;

const SH_MAIN_VS = `
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aT;
#ifdef SKINNED
layout(location=10) in vec4 aBI; layout(location=11) in vec4 aBW;
uniform mat4 uBones[48];
uniform vec4 uTintA; uniform vec4 uTintB;
#else
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3;
layout(location=8) in vec4 aTA; layout(location=9) in vec4 aTB;
#endif
uniform mat4 uVP; uniform float uTime; uniform float uWind; uniform float uBend; uniform vec4 uBenders[8];
out vec3 vN; out vec4 vC; out vec2 vT; out vec3 vW; out vec4 vA; out vec4 vB;
#ifdef SHELL
uniform float uShellH; uniform float uFurLen; uniform vec3 uFurVel;
out float vFurL; out float vRestY;
#endif
void main() {
#ifdef SKINNED
  mat4 M = uBones[int(aBI.x)] * aBW.x + uBones[int(aBI.y)] * aBW.y + uBones[int(aBI.z)] * aBW.z + uBones[int(aBI.w)] * aBW.w;
  vA = uTintA; vB = uTintB;
#else
  mat4 M = mat4(i0, i1, i2, i3); vA = aTA; vB = aTB;
#endif
  vec3 lp = aP;
  if (uWind > 0.0) { float h = max(aP.y, 0.0); float ph = uTime * 1.5 + (M[3].x + M[3].z) * 0.3;
    lp.x += (sin(ph) + 0.4 * sin(ph * 2.7)) * uWind * h * h * 0.006; lp.z += cos(ph * 0.8) * uWind * h * h * 0.004; }
#ifdef SHELL
  lp += aN * (uShellH * uFurLen * aC.a);                                  // shell i of the coat, along the rest normal
#endif
  vec4 wp = M * vec4(lp, 1.0);
#ifndef SKINNED
  // grass and plants part around whatever walks or drives through them (uBenders: xyz = feet, w = radius); taller parts bend more
  if (uBend > 0.0) { float hh = max(aP.y, 0.0) * length(M[1].xyz); vec2 pd = vec2(0.0); float pf = 0.0;
    for (int i = 0; i < 8; i++) { vec4 b = uBenders[i]; if (b.w <= 0.0) continue; vec2 d = wp.xz - b.xz; float dist = length(d), dy = M[3].y - b.y;
      if (dist < b.w && dy < 1.2 && dy > -2.5) { float f = 1.0 - dist / b.w; f = f * f * (3.0 - 2.0 * f); pd += d / max(dist, 0.03) * f; pf = max(pf, f); } }
    float pl = length(pd); if (pl > 1e-4) { float k = min(hh, 1.4) * uBend; wp.xz += pd / pl * min(pl, 1.0) * k * 0.85; wp.y -= pf * k * 0.55; } }
#endif
#ifdef SHELL
  float fh = uShellH * uShellH * uFurLen * aC.a * (1.0 - 0.75 * smoothstep(0.84, 0.9, aP.y));   // strands droop under gravity and trail behind motion (not on the face)
  wp.xyz += vec3(0.0, -0.55, 0.0) * fh - uFurVel * fh * 0.06;
  vFurL = aC.a; vRestY = aP.y;
#endif
  vW = wp.xyz; vN = mat3(M) * aN; vC = aC; vT = aT;
  gl_Position = uVP * wp;
}`;

const SH_MAIN_FS = `
precision highp float; precision highp sampler2DShadow; precision highp sampler2DArray;
in vec3 vN; in vec4 vC; in vec2 vT; in vec3 vW; in vec4 vA; in vec4 vB;
` + GLSL_SKY + `
uniform vec3 uEye;
uniform mat4 uS0; uniform mat4 uS1; uniform sampler2DShadow uSM0; uniform sampler2DShadow uSM1; uniform float uShadowOn; uniform float uSMTexel0; uniform float uSMTexel1;
uniform sampler2D uAlb; uniform sampler2D uNrm; uniform sampler2D uEmi; uniform sampler2D uOrm;
uniform sampler2DArray uTerrA; uniform sampler2DArray uTerrN;
uniform int uHasA; uniform int uHasN; uniform int uHasE; uniform int uHasO; uniform int uUnlit; uniform int uKeepN; uniform int uSlot; uniform int uFlags;
uniform float uCut; uniform float uRough; uniform float uMetal; uniform vec4 uEM; uniform float uNStr; uniform float uWet;
uniform float uFogD; uniform float uFogB; uniform vec3 uFogCol; uniform float uAmb; uniform float uNight; uniform float uEmiMul;
uniform vec4 uPL[12]; uniform vec3 uPLC[12]; uniform int uNPL;
uniform vec3 uFill; uniform vec3 uFillDir;
layout(location=0) out vec4 oCol;
#ifdef SHELL
uniform float uShellH; uniform float uFurDen; uniform float uFurClip; uniform float uCovCut;
in float vFurL; in float vRestY;
#else
uniform float uFurDark;
#endif

vec3 unpackRGB(float v) { float r = floor(v / 65536.0); float g = floor((v - r * 65536.0) / 256.0); float b = v - r * 65536.0 - g * 256.0; return vec3(r, g, b) / 255.0; }
vec3 perturb(vec3 N, vec3 nm) {
  vec3 dp1 = dFdx(vW), dp2 = dFdy(vW); vec2 du1 = dFdx(vT), du2 = dFdy(vT);
  vec3 dp2p = cross(dp2, N), dp1p = cross(N, dp1);
  vec3 T = dp2p * du1.x + dp1p * du2.x, B = dp2p * du1.y + dp1p * du2.y;
  float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  nm.xy *= uNStr;
  vec3 r = mat3(T * im, -B * im, N) * nm;
  return dot(r, r) > 1e-12 ? normalize(r) : N;
}
float pcf(sampler2DShadow sm, vec3 c, float texel, float bias) {
  float s = 0.0;
  s += texture(sm, vec3(c.xy + vec2(-1.5, -0.5) * texel, c.z - bias));
  s += texture(sm, vec3(c.xy + vec2( 0.5, -1.5) * texel, c.z - bias));
  s += texture(sm, vec3(c.xy + vec2( 1.5,  0.5) * texel, c.z - bias));
  s += texture(sm, vec3(c.xy + vec2(-0.5,  1.5) * texel, c.z - bias));
  s += texture(sm, vec3(c.xy, c.z - bias)) * 2.0;
  return s / 6.0;
}
float shadowAt(vec3 wp, vec3 n) {
  if (uShadowOn < 0.5) return 1.0;
  vec4 s0 = uS0 * vec4(wp + n * 0.05, 1.0); vec3 c0 = s0.xyz / s0.w * 0.5 + 0.5;
  vec4 s1 = uS1 * vec4(wp + n * 0.22, 1.0); vec3 c1 = s1.xyz / s1.w * 0.5 + 0.5;
  float e0 = max(abs(c0.x * 2.0 - 1.0), abs(c0.y * 2.0 - 1.0));
  if (e0 < 0.97 && c0.z < 1.0) {
    float f0 = pcf(uSM0, c0, uSMTexel0, 0.0004);
    float blend = smoothstep(0.8, 0.97, e0);
    if (blend > 0.0) f0 = mix(f0, pcf(uSM1, c1, uSMTexel1, 0.0008), blend);
    return f0;
  }
  float e1 = max(abs(c1.x * 2.0 - 1.0), abs(c1.y * 2.0 - 1.0));
  if (e1 < 1.0 && c1.z < 1.0) return mix(pcf(uSM1, c1, uSMTexel1, 0.0008), 1.0, smoothstep(0.85, 1.0, e1));
  return 1.0;
}
vec3 applyFog(vec3 col, float dist, vec3 rd) {
  float b = uFogB;
  float eyeY = max(uEye.y, -5.0);
  float amt;
  if (abs(rd.y) > 1e-3) amt = (uFogD / b) * exp(-eyeY * b) * (1.0 - exp(-dist * rd.y * b)) / rd.y;
  else amt = uFogD * exp(-eyeY * b) * dist;
  amt = max(amt, 0.0) + dist * uFogD * 0.06;
  float f = 1.0 - exp(-amt);
  float sunAmt = pow(max(dot(rd, uSunDir), 0.0), 5.0) * smoothstep(-0.1, 0.05, uSunDir.y);
  vec3 fc = mix(uFogCol, uSunCol * 0.55 + uFogCol * 0.5, sunAmt * 0.55);
  return mix(col, fc, f);
}
void main() {
#ifdef SHELL
  // strands: jittered cells in atlas space; each strand has its own length and tapers to a point
  if (vFurL < 0.05 || vRestY > uFurClip) discard;
  vec2 gq = vT * uFurDen; vec2 cc = floor(gq), ff = fract(gq);
  float best = 9.0, bl = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), q = cc + o;
    vec2 hh = fract(sin(vec2(dot(q, vec2(127.1, 311.7)), dot(q, vec2(269.5, 183.3)))) * 43758.5453);
    float dd = length(o + 0.12 + 0.76 * hh - ff); if (dd < best) { best = dd; bl = fract(hh.x * 13.7 + hh.y * 7.31); } }
  float hs = uShellH / (0.55 + 0.45 * bl); if (hs >= 1.0) discard;
  float rad = 0.62 * (1.0 - hs);
  float fw = max(fwidth(best) * 0.8, 0.04);
  float cov = smoothstep(rad + fw, rad - fw, best);
  if (cov < uCovCut) discard;
  if (uCovCut > 0.3) cov = 1.0;                                          // no MSAA: hard-edged strands
#endif
  vec4 alb = vec4(1.0);
  vec2 uv = vT;
  bool terrain = (uFlags & 4) != 0;
  vec3 V = uEye - vW; float dist = length(V); V /= max(dist, 1e-4);
  vec3 Ng = dot(vN, vN) > 1e-12 ? normalize(vN) : V;
  if (!gl_FrontFacing && uKeepN == 0) Ng = -Ng;
  vec3 N = Ng;
  if (uKeepN == 1 && dot(N, V) < 0.0) N = normalize(N + V * (-dot(N, V)) * 1.2);
  vec3 base; float rough = uRough, metal = uMetal, ao = 1.0;
  if (terrain) {
    vec2 tuv = vW.xz;
    vec4 w = max(vC, vec4(0.0));
    float jit = (vnoise(vW.xz * 0.35) - 0.5) * 0.55 + (vnoise(vW.xz * 1.7) - 0.5) * 0.25;
    w = max(w + vec4(jit, -jit, jit * 0.5, -jit * 0.6) * step(0.02, w) * step(w, vec4(0.98)), 0.0);
    w /= max(w.x + w.y + w.z + w.w, 1e-3);
    vec2 u1 = tuv / 4.0, u2 = tuv / 17.0;
    vec3 a = vec3(0.0), nn = vec3(0.0);
    for (int i = 0; i < 4; i++) { float wi = w[i]; if (wi <= 0.001) continue;
      vec3 t1 = texture(uTerrA, vec3(u1, float(i))).rgb, t2 = texture(uTerrA, vec3(u2, float(i))).rgb;
      a += wi * mix(t1, t2, 0.35);
      nn += wi * (texture(uTerrN, vec3(u1, float(i))).xyz * 2.0 - 1.0); }
    float macro = fbm4(vW.xz * 0.012);
    base = a * mix(0.78, 1.18, macro);
    // grass that isn't one flat colour: drier yellow-green swathes, darker lush hollows, small worn patches
    float dry = smoothstep(0.42, 0.72, fbm4(vW.xz * 0.0065 + vec2(17.0, -3.0))), lush = smoothstep(0.5, 0.78, fbm4(vW.xz * 0.021 + vec2(-9.0, 4.0)));
    vec3 gr = base * mix(vec3(1.0), vec3(1.22, 1.08, 0.66), dry * 0.75) * mix(1.0, 0.78, lush * (1.0 - dry));
    float worn = smoothstep(0.66, 0.74, vnoise(vW.xz * 0.09 + 31.0)) * 0.35;
    gr = mix(gr, base * vec3(1.15, 0.95, 0.7), worn);
    base = mix(base, gr, w.x);
    if (uHasN == 1) N = perturb(N, normalize(nn + vec3(0.0, 0.0, 0.001)));
    rough = mix(0.95, 0.75, w.y);
  } else {
    if (uHasA == 1) alb = texture(uAlb, uv);
    if (uCut > 0.0 && alb.a < uCut) discard;
    base = pow(vC.rgb, vec3(2.2)) * alb.rgb;
    // the grass field's blades take the colour of the ground they grow from (the terrain's grass layer, dry and lush patches and all)
    if ((uFlags & 1024) != 0) { vec3 ga = mix(texture(uTerrA, vec3(vW.xz / 4.0, 0.0)).rgb, texture(uTerrA, vec3(vW.xz / 17.0, 0.0)).rgb, 0.35) * mix(0.78, 1.18, fbm4(vW.xz * 0.012));
      float gdry = smoothstep(0.42, 0.72, fbm4(vW.xz * 0.0065 + vec2(17.0, -3.0))), glush = smoothstep(0.5, 0.78, fbm4(vW.xz * 0.021 + vec2(-9.0, 4.0)));
      ga *= mix(vec3(1.0), vec3(1.22, 1.08, 0.66), gdry * 0.75) * mix(1.0, 0.78, glush * (1.0 - gdry));
      base = ga * vC.r * mix(vec3(1.0), vec3(1.08, 1.1, 0.72), vC.g); }
    if (uHasN == 1) N = perturb(N, texture(uNrm, uv).xyz * 2.0 - 1.0);
  }
#ifdef SHELL
  N = Ng;
#endif
  if (uHasO == 1) { vec3 o = texture(uOrm, uv).rgb; ao = o.r; rough *= o.g;
    if ((uFlags & 16) != 0) { float m = o.b; metal = 0.0;           // colour masks: 0 none, ~0.35 tint A (fur), ~0.55 tint B (belly)
      // a filtered edge between "no tint" (0) and tint B (0.55) passes through tint A's value: look a texel or two
      // either side, and if the neighbourhood spans none..B, blend those two instead of drawing a line of tint A
      if (m > 0.04 && m < 0.47) { vec2 tx = 1.5 / vec2(textureSize(uOrm, 0)); float mx = m, mn = m;
        for (int k = 0; k < 4; k++) { vec2 d = k == 0 ? vec2(tx.x, 0.0) : k == 1 ? vec2(-tx.x, 0.0) : k == 2 ? vec2(0.0, tx.y) : vec2(0.0, -tx.y);
          float q = texture(uOrm, uv + d).b; mx = max(mx, q); mn = min(mn, q); }
        if (mx > 0.5 && mn < 0.06) m = mix(0.0, 0.55, smoothstep(0.1, 0.45, m)); }
      vec3 t = mix(pow(vA.rgb, vec3(2.2)), pow(vB.rgb, vec3(2.2)), smoothstep(0.42, 0.5, m));
      t = mix(t, pow(unpackRGB(vB.a), vec3(2.2)), smoothstep(0.68, 0.8, m));                       // ~0.9: tint C (packed in B.a)
      base *= mix(vec3(1.0), t, smoothstep(0.06, 0.2, m)); }
    else metal *= o.b; }
  if (uSlot == 1) base *= pow(vA.rgb, vec3(2.2)); else if (uSlot == 2) base *= pow(vB.rgb, vec3(2.2)); else if (uSlot == 3) base *= pow(unpackRGB(vB.a), vec3(2.2));
  // curtain wall (tower glass): a grid of windows from world position, floors 3.4 m, bays 1.9 m; each window has its own tint,
  // blinds and (after dusk) its own lit room. Fades to the average colour where the grid is finer than a pixel.
  vec3 winEm = vec3(0.0);
  if ((uFlags & 256) != 0) {
    float hx = abs(Ng.x) > abs(Ng.z) ? vW.z : vW.x; if (abs(Ng.y) > 0.7) hx = vW.x + vW.z;
    vec2 g = vec2(hx / 1.9, vW.y / 3.4); vec2 cell = floor(g), f = fract(g); vec2 fw = max(fwidth(g), 1e-4);
    float bld = floor(vW.x / 23.0) * 7.0 + floor(vW.z / 23.0) * 13.0;
    float h1 = fract(sin(dot(cell + bld, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 91.7 + 0.31), h3 = fract(h1 * 37.3 + 0.67);
    float mull = (smoothstep(0.0, fw.x * 1.5, f.x - 0.06) * smoothstep(0.0, fw.x * 1.5, 0.94 - f.x));           // vertical mullions
    float band = smoothstep(0.0, fw.y * 1.5, f.y - 0.22) * smoothstep(0.0, fw.y * 1.5, 0.97 - f.y);            // floor slab / spandrel
    float glass = mull * band;
    float far = smoothstep(0.35, 0.9, max(fw.x, fw.y));                                                         // sub-pixel: use the average
    vec3 frameC = vec3(0.30, 0.32, 0.36), spandC = vec3(0.10, 0.12, 0.15);
    vec3 glassC = mix(vec3(0.035, 0.07, 0.10), vec3(0.06, 0.10, 0.12), h1) * mix(1.0, 1.6, step(0.82, h2));    // some panes paler
    float blinds = step(0.7, h3) * smoothstep(0.55, 0.6, f.y) * 0.5;                                          // half-drawn blinds
    glassC = mix(glassC, vec3(0.42, 0.40, 0.36), blinds * 0.6);
    vec3 wallC = mix(f.y < 0.22 ? spandC : frameC, glassC, glass);
    vec3 avgC = mix(frameC * 0.35 + spandC * 0.25, glassC, 0.55);
    base = mix(wallC, avgC, far) * mix(vec3(1.0), pow(vC.rgb, vec3(2.2)) * 1.4, 0.25);
    float isG = mix(glass, 0.55, far);
    rough = mix(0.55, 0.06, isG); metal = mix(0.2, 0.75, isG);
    float lit = step(0.52, fract(h1 * 7.13 + h3)) * mix(glass, 0.5, far);                                       // about half the rooms are lit at night
    vec3 roomC = mix(vec3(1.0, 0.78, 0.48), vec3(0.75, 0.88, 1.0), step(0.7, h2));
    winEm = roomC * lit * (0.55 + 0.45 * h3) * (1.0 - blinds * 0.6) * 1.4;
  }
  // punched windows (apartment and shop facades): above the shop level, floors 3.2 m, bays 2.6 m, each with a frame, a sill,
  // its own curtains and its own lit room after dusk
  if ((uFlags & 512) != 0 && vW.y > 4.3 && abs(Ng.y) < 0.5) {
    float hx = abs(Ng.x) > abs(Ng.z) ? vW.z : vW.x;
    vec2 g = vec2(hx / 2.6 + 0.5, (vW.y - 4.3) / 3.2); vec2 cell = floor(g), f = fract(g); vec2 fw = max(fwidth(g), 1e-4);
    float bld = floor(vW.x / 13.0) * 7.0 + floor(vW.z / 13.0) * 13.0;
    float h1 = fract(sin(dot(cell + bld, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 91.7 + 0.31), h3 = fract(h1 * 37.3 + 0.67);
    #define BOX(x0, x1, y0, y1) (smoothstep(-fw.x, fw.x, f.x - (x0)) * smoothstep(-fw.x, fw.x, (x1) - f.x) * smoothstep(-fw.y, fw.y, f.y - (y0)) * smoothstep(-fw.y, fw.y, (y1) - f.y))
    float win = BOX(0.28, 0.72, 0.24, 0.84), frame = max(BOX(0.25, 0.75, 0.2, 0.87) - win, 0.0), sill = BOX(0.23, 0.77, 0.15, 0.2);
    float bar = BOX(0.485, 0.515, 0.24, 0.84) * win;                                                            // the window's centre bar
    float far = smoothstep(0.3, 0.8, max(fw.x, fw.y));
    vec3 glassC = mix(vec3(0.03, 0.05, 0.07), vec3(0.08, 0.10, 0.11), h1);
    float curtain = step(0.55, h2) * (smoothstep(0.0, 0.03, abs(f.x - 0.5) - 0.12)) * 0.85;                      // curtains drawn to the sides
    vec3 curtC = mix(vec3(0.75, 0.62, 0.45), vec3(0.55, 0.62, 0.72), step(0.5, h3));
    vec3 wallC = base;
    vec3 c = mix(wallC, vec3(0.92, 0.9, 0.86), frame * 0.85);
    c = mix(c, wallC * 1.25 + 0.05, sill);
    c = mix(c, mix(glassC, curtC * 0.55, curtain), win); c = mix(c, vec3(0.85), bar);
    vec3 avgC = mix(wallC, glassC, 0.22) + vec3(0.03) * 0.2;
    base = mix(c, avgC, far);
    float isG = mix(win * (1.0 - bar), 0.2, far);
    rough = mix(rough, 0.05, isG); metal = mix(metal, 0.0, isG);
    float lit = step(0.48, fract(h1 * 5.31 + h3 * 2.0)) * mix(win * (1.0 - bar), 0.25, far);
    vec3 roomC = mix(vec3(1.0, 0.74, 0.42), vec3(0.95, 0.85, 0.7), h2);
    winEm = roomC * lit * (0.5 + 0.5 * h3) * mix(1.0, 0.65, curtain) * 1.3;
  }
#ifndef SHELL
  // rain: flat ground darkens and turns glossy, puddles most of all
  if (uWet > 0.002 && uUnlit == 0 && (uFlags & 3) == 0 && Ng.y > 0.55) {
    vec2 pq = vW.xz * 0.16; vec2 pi = floor(pq), pf = fract(pq); pf = pf * pf * (3.0 - 2.0 * pf);
    float h00 = fract(sin(dot(pi, vec2(127.1, 311.7))) * 43758.55), h10 = fract(sin(dot(pi + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.55), h01 = fract(sin(dot(pi + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.55), h11 = fract(sin(dot(pi + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.55);
    float pud = smoothstep(0.52, 0.72, mix(mix(h00, h10, pf.x), mix(h01, h11, pf.x), pf.y)), wk = uWet * smoothstep(0.55, 0.92, Ng.y) * (0.6 + 0.4 * pud);
    base *= mix(1.0, 0.6, wk); rough = mix(rough, mix(0.3, 0.05, pud), wk); }
#endif
#ifdef SHELL
  float longFur = smoothstep(0.2, 0.7, vFurL);
  base *= mix(mix(0.85, 0.42, longFur), 1.12, uShellH); ao *= mix(mix(0.9, 0.55, longFur), 1.0, uShellH);       // deep roots, sunlit tips (short fur at the edges stays light)
#else
  if ((uFlags & 128) != 0) base *= mix(1.0, mix(1.0, 0.4, smoothstep(0.3, 0.7, vC.a)), uFurDark);   // the skin under a thick coat
#endif
  vec3 col;
  if (uUnlit == 1) col = base;
  else {
    float NdotL = dot(N, uSunDir);
    bool fur = (uFlags & 1) != 0, foliage = (uFlags & 2) != 0;
    float wrap = foliage ? 0.5 : (fur ? 0.3 : 0.0);
    float sh = shadowAt(vW, Ng);
    float diff = clamp((NdotL + wrap) / (1.0 + wrap), 0.0, 1.0);
    float r = clamp(rough, 0.07, 1.0); float a = r * r, a2 = a * a;
    float NdotV = max(dot(N, V), 1e-3), NL = max(NdotL, 0.0);
    vec3 H = normalize(uSunDir + V); float NdotH = max(dot(N, H), 0.0);
    float dd = NdotH * NdotH * (a2 - 1.0) + 1.0; float D = a2 / (PI * dd * dd);
    float k = a * 0.5; float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NL / (NL * (1.0 - k) + k));
    vec3 F0 = mix(vec3(0.04), base, metal);
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    vec3 spec = min(D * G / (4.0 * NdotV * max(NL, 1e-3)), 40.0) * F * NL;
    vec3 sun = uSunCol * sh;
    col = base * (1.0 - metal) * diff * sun + spec * sun;
    vec3 irr = ambientIrr(N);
    vec3 Fr = F0 + (max(vec3(1.0 - r), F0) - F0) * pow(1.0 - NdotV, 5.0);
    vec3 R = reflect(-V, N);
    vec3 env = mix(skyEnv(R), irr, smoothstep(0.15, 0.85, r));
    float hor = clamp(1.0 + 1.3 * dot(R, Ng), 0.0, 1.0);
    float specOcc = mix(0.35, 1.0, sh) * ao;
    col += base * (1.0 - metal) * irr * ao * uAmb + env * Fr * hor * hor * specOcc * uAmb;
    col += base * uFill * max(dot(N, uFillDir), 0.0) * ao;
    if (fur) { float rim = pow(1.0 - NdotV, 2.5); col += base * rim * (irr * 0.7 + sun * 0.6 * clamp(dot(-V, uSunDir) + 0.6, 0.0, 1.0)) * 1.2; }
    if (foliage) { float tr = pow(max(dot(-V, uSunDir), 0.0), 3.0) * sh; col += base * uSunCol * tr * 0.55 * vec3(1.0, 1.05, 0.7); }
    for (int i = 0; i < 12; i++) { if (i >= uNPL) break; vec3 d = uPL[i].xyz - vW; float l = length(d); float att = clamp(1.0 - l / uPL[i].w, 0.0, 1.0); att *= att;
      vec3 Ld = d / max(l, 1e-3); vec3 Hp = normalize(Ld + V);
      col += uPLC[i] * att * (base * (max(dot(N, Ld), 0.0) * 0.85 + 0.15) + F0 * pow(max(dot(N, Hp), 0.0), mix(200.0, 8.0, r)) * 2.0); }
  }
  vec3 em = vec3(0.0);
  if (uHasE == 1) em = texture(uEmi, uv).rgb * uEM.a * 2.2;
  else if (uEM.a > 0.0) em = pow(uEM.rgb, vec3(2.2)) * uEM.a * 2.2;
  if ((uFlags & 32) != 0 && vB.a > 0.5) em *= pow(unpackRGB(vB.a), vec3(2.2)) * 1.6;     // neon tubes: per-building colour
  if ((uFlags & 768) != 0) em = winEm;
  if ((uFlags & 64) != 0) em *= smoothstep(0.03, 0.5, uNight) * 0.8;                      // lit windows only after dusk
  else em *= uEmiMul;
  em *= 1.0 + vA.a * 2.0;
  col += em;
  col = applyFog(col, dist, -V);
#ifdef SHELL
  oCol = vec4(sane(col), cov);
#else
  oCol = vec4(sane(col), 1.0);
#endif
}`;

const SH_SHADOW_VS = `
precision highp float;
layout(location=0) in vec3 aP; layout(location=3) in vec2 aT;
#ifdef SKINNED
layout(location=10) in vec4 aBI; layout(location=11) in vec4 aBW; uniform mat4 uBones[48];
#else
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3;
#endif
uniform mat4 uVP; out vec2 vT;
void main() {
#ifdef SKINNED
  mat4 M = uBones[int(aBI.x)] * aBW.x + uBones[int(aBI.y)] * aBW.y + uBones[int(aBI.z)] * aBW.z + uBones[int(aBI.w)] * aBW.w;
#else
  mat4 M = mat4(i0, i1, i2, i3);
#endif
  gl_Position = uVP * M * vec4(aP, 1.0); vT = aT; }`;
const SH_SHADOW_FS = `
precision highp float; in vec2 vT; uniform sampler2D uAlb; uniform int uHasA; uniform float uCut; out vec4 o;
void main() { if (uCut > 0.0 && uHasA == 1 && texture(uAlb, vT).a < uCut) discard; o = vec4(1.0); }`;

const SH_FULL_VS = `
precision highp float; layout(location=0) in vec2 aP; out vec2 vUV; void main() { vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const SH_SKY_VS = `
precision highp float; layout(location=0) in vec2 aP; out vec2 vUV; void main() { vUV = aP; gl_Position = vec4(aP, 1.0, 1.0); }`;
const SH_SKY_FS = `
precision highp float; in vec2 vUV;
` + GLSL_SKY + `
uniform mat4 uInvVP; uniform vec3 uEye; uniform float uCloud; uniform vec3 uFogCol;
layout(location=0) out vec4 o;
void main() {
  vec4 w = uInvVP * vec4(vUV, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w - uEye);
  vec3 c = skyEnv(d);
  float sunUp = smoothstep(-0.05, 0.03, uSunDir.y);
  float mu = dot(d, uSunDir);
  c += uSunCol * smoothstep(0.99955, 0.99975, mu) * 18.0 * sunUp;               // sun disc
  float night = 1.0 - smoothstep(-0.2, 0.05, uSunDir.y);
  if (night > 0.0 && d.y > 0.0) {                                                // stars + moon
    vec3 sd = d / max(d.y + 0.25, 0.1); vec2 cell = floor(sd.xz * 140.0); float h = hash12(cell);
    float st = step(0.992, h) * pow(max(0.0, 1.0 - length(fract(sd.xz * 140.0) - 0.5) * 2.4), 3.0) * (0.6 + 0.4 * sin(uTime * 3.0 + h * 50.0));
    c += vec3(0.8, 0.85, 1.0) * st * night * 2.5 * smoothstep(0.0, 0.25, d.y);
    float md = dot(d, uMoonDir); c += uMoonCol * (smoothstep(0.9993, 0.9996, md) * 6.0 + pow(max(md, 0.0), 300.0) * 0.6) * night;
  }
  if (d.y > 0.0) {                                                                // clouds on a plane, lit from the sun
    vec2 p = d.xz / (d.y + 0.08) * 1.6 + vec2(uTime * 0.008, uTime * 0.003);
    float n = fbm6(p * 0.9);
    float cov = mix(0.62, 0.48, uCloud);
    float dens = smoothstep(cov, cov + 0.28, n) * smoothstep(0.0, 0.18, d.y);
    float n2 = fbm4((p + uSunDir.xz * 0.25) * 0.9);
    float lit = clamp(0.55 + (n - n2) * 2.6, 0.15, 1.2);
    vec3 cLit = uSunCol * 0.45 * sunUp + uHor * 0.75 + uZen * 0.15;
    vec3 cShade = mix(uZen, uHor, 0.5) * 0.65 + uGnd * 0.15;
    vec3 cc = mix(cShade, cLit, lit);
    cc += uSunCol * pow(max(mu, 0.0), 12.0) * 0.8 * sunUp * dens;                   // silver lining toward the sun
    c = mix(c, cc, dens * 0.92);
  }
  c = mix(c, uFogCol, smoothstep(0.08, -0.02, d.y) * 0.85);
  o = vec4(sane(c), 0.0);
}`;

const SH_WATER_VS = `
precision highp float; layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vW; void main() { vW = aP; gl_Position = uVP * vec4(aP, 1.0); }`;
const SH_WATER_FS = `
precision highp float; in vec3 vW;
` + GLSL_SKY + `
uniform vec3 uEye; uniform sampler2D uSceneCol; uniform sampler2D uSceneDepth; uniform vec2 uRes; uniform vec2 uNF;
uniform vec3 uAbsorb; uniform vec3 uScatter; uniform float uFoamAmt; uniform float uWaveAmp; uniform float uFogD; uniform float uFogB; uniform vec3 uFogCol; uniform float uAmb;
layout(location=0) out vec4 o;
float linZ(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
vec2 waveGrad(vec2 q, float t) {
  vec2 g = vec2(0.0);
  vec2 dirs[5] = vec2[5](vec2(0.8, 0.6), vec2(-0.5, 0.86), vec2(0.97, -0.24), vec2(-0.2, -0.98), vec2(0.6, -0.8));
  float fr[5] = float[5](0.21, 0.37, 0.63, 1.1, 1.9); float am[5] = float[5](0.5, 0.32, 0.2, 0.12, 0.07); float sp[5] = float[5](1.1, 1.4, 1.9, 2.5, 3.3);
  for (int i = 0; i < 5; i++) { float ph = dot(q, dirs[i]) * fr[i] + t * sp[i]; g += dirs[i] * cos(ph) * fr[i] * am[i]; }
  vec2 e = vec2(0.6, 0.0);
  float n0 = vnoise(q * 1.3 + t * 0.6), nx = vnoise(q * 1.3 + e + t * 0.6), ny = vnoise(q * 1.3 + e.yx + t * 0.6);
  g += vec2(nx - n0, ny - n0) * 0.9;
  return g * uWaveAmp;
}
void main() {
  vec3 V = uEye - vW; float dist = length(V); V /= dist;
  vec2 g = waveGrad(vW.xz, uTime);
  float fade = exp(-dist * 0.004);
  vec3 N = normalize(vec3(-g.x * fade, 1.0, -g.y * fade));
  vec2 suv = gl_FragCoord.xy / uRes;
  float wz = linZ(gl_FragCoord.z);
  float sz = linZ(texture(uSceneDepth, suv).r);
  float thick = max(sz - wz, 0.0);
  vec2 off = N.xz * 0.045 * clamp(thick * 0.5, 0.0, 1.0) * fade;
  vec2 ruv = suv + off; float sz2 = linZ(texture(uSceneDepth, ruv).r);
  if (sz2 < wz) { ruv = suv; sz2 = sz; }
  float th2 = max(sz2 - wz, 0.0);
  vec3 refr = texture(uSceneCol, ruv).rgb;
  vec3 tr = exp(-uAbsorb * th2);
  vec3 sunC = uSunCol * smoothstep(-0.05, 0.05, uSunDir.y);
  vec3 scatter = uScatter * (ambientIrr(vec3(0.0, 1.0, 0.0)) * uAmb + sunC * 0.35 * max(uSunDir.y, 0.0));
  vec3 under = refr * tr + scatter * (1.0 - tr);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 refl = skyEnv(R);
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 col = mix(under, refl, F);
  vec3 H = normalize(uSunDir + V); float sp = pow(max(dot(N, H), 0.0), 600.0) * 40.0 + pow(max(dot(N, H), 0.0), 60.0) * 0.6;
  col += sunC * sp * smoothstep(0.0, 0.1, uSunDir.y + 0.05);
  float shore = 1.0 - smoothstep(0.0, 0.9, thick);
  float fn = vnoise(vW.xz * 2.2 + vec2(uTime * 0.5, -uTime * 0.3)) * 0.6 + vnoise(vW.xz * 6.0 - uTime * 0.8) * 0.4;
  float foam = smoothstep(0.35, 0.75, shore * (0.55 + fn * 0.9)) * uFoamAmt;
  float crest = smoothstep(0.82, 0.98, vnoise(vW.xz * 0.35 + uTime * 0.15) * 0.7 + fn * 0.3) * 0.25 * uFoamAmt * fade;
  vec3 foamCol = ambientIrr(vec3(0.0, 1.0, 0.0)) * uAmb * 0.9 + sunC * max(uSunDir.y, 0.0) * 0.9;
  col = mix(col, foamCol, clamp(foam + crest, 0.0, 1.0));
  float b = uFogB; float eyeY = max(uEye.y, 0.0); vec3 rd = -V; float amt;
  if (abs(rd.y) > 1e-3) amt = (uFogD / b) * exp(-eyeY * b) * (1.0 - exp(-dist * rd.y * b)) / rd.y; else amt = uFogD * exp(-eyeY * b) * dist;
  amt = max(amt, 0.0) + dist * uFogD * 0.06;
  float f = 1.0 - exp(-amt);
  float sunAmt = pow(max(dot(rd, uSunDir), 0.0), 5.0) * smoothstep(-0.1, 0.05, uSunDir.y);
  col = mix(col, mix(uFogCol, uSunCol * 0.55 + uFogCol * 0.5, sunAmt * 0.55), f);
  o = vec4(sane(col), 0.0);
}`;

const SH_SSAO_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uDepth; uniform mat4 uInvP; uniform mat4 uP; uniform vec2 uTexel; uniform float uRadius; out vec4 o;
vec3 vpos(vec2 uv) { float z = texture(uDepth, uv).r; vec4 p = uInvP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  float d0 = texture(uDepth, vUV).r; if (d0 >= 0.99999) { o = vec4(1.0); return; }
  vec3 P = vpos(vUV);
  vec3 px1 = vpos(vUV + vec2(uTexel.x, 0.0)), px0 = vpos(vUV - vec2(uTexel.x, 0.0));
  vec3 py1 = vpos(vUV + vec2(0.0, uTexel.y)), py0 = vpos(vUV - vec2(0.0, uTexel.y));
  vec3 dx = abs(px1.z - P.z) < abs(P.z - px0.z) ? px1 - P : P - px0;
  vec3 dy = abs(py1.z - P.z) < abs(P.z - py0.z) ? py1 - P : P - py0;
  vec3 N = normalize(cross(dx, dy));
  float ang = h12(gl_FragCoord.xy) * 6.2832;
  vec3 rv = vec3(cos(ang), sin(ang), 0.0);
  vec3 T = normalize(rv - N * dot(rv, N)); vec3 B = cross(N, T);
  float R = uRadius * clamp(-P.z / 8.0, 0.35, 2.5);
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i); float a = fi * 2.39996; float rr = (fi + 0.5) / 12.0; float h = fract(fi * 0.618 + 0.31);
    vec3 s = T * cos(a) * rr + B * sin(a) * rr + N * (0.15 + h * 0.85) * sqrt(1.0 - rr * rr);
    vec3 sp = P + s * R;
    vec4 c = uP * vec4(sp, 1.0); vec2 suv = c.xy / c.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float sz = vpos(suv).z;
    float rng = smoothstep(0.0, 1.0, R / max(abs(P.z - sz), 1e-3));
    occ += (sz >= sp.z + 0.03 * R ? 1.0 : 0.0) * rng;
  }
  float ao = 1.0 - occ / 12.0;
  o = vec4(vec3(pow(ao, 1.4)), 1.0);
}`;
const SH_BLUR_AO_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uAO; uniform sampler2D uDepth; uniform vec2 uTexel; uniform vec2 uNF; out vec4 o;
float linZ(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
void main() { float z0 = linZ(texture(uDepth, vUV).r); float s = 0.0, w = 0.0;
  for (int i = -2; i <= 1; i++) for (int j = -2; j <= 1; j++) { vec2 uv = vUV + (vec2(i, j) + 0.5) * uTexel; float z = linZ(texture(uDepth, uv).r);
    float wi = 1.0 / (1.0 + abs(z - z0) * 4.0 / max(z0 * 0.05, 0.05)); s += texture(uAO, uv).r * wi; w += wi; }
  o = vec4(vec3(s / max(w, 1e-4)), 1.0); }`;
const SH_BRIGHT_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uThresh; out vec4 o;
vec3 sane(vec3 c) { return vec3(c.r >= 0.0 && c.r < 6e4 ? c.r : 0.0, c.g >= 0.0 && c.g < 6e4 ? c.g : 0.0, c.b >= 0.0 && c.b < 6e4 ? c.b : 0.0); }
void main() { vec3 c = vec3(0.0);
  c += texture(uSrc, vUV + vec2(-1.0, -1.0) * uTexel).rgb; c += texture(uSrc, vUV + vec2(1.0, -1.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2(-1.0, 1.0) * uTexel).rgb; c += texture(uSrc, vUV + vec2(1.0, 1.0) * uTexel).rgb; c = sane(c * 0.25);
  float l = max(c.r, max(c.g, c.b)); float knee = uThresh * 0.5;
  float soft = clamp(l - uThresh + knee, 0.0, 2.0 * knee); soft = soft * soft / (4.0 * knee + 1e-4);
  float contrib = max(soft, l - uThresh) / max(l, 1e-4);
  c *= contrib; float m = max(c.r, max(c.g, c.b)); if (m > 40.0) c *= 40.0 / m;
  o = vec4(c, 1.0); }`;
const SH_DOWN_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uSrc; uniform vec2 uTexel; out vec4 o;
void main() { vec3 c = texture(uSrc, vUV).rgb * 4.0;
  c += texture(uSrc, vUV + vec2(-1.0, -1.0) * uTexel).rgb; c += texture(uSrc, vUV + vec2(1.0, -1.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2(-1.0, 1.0) * uTexel).rgb; c += texture(uSrc, vUV + vec2(1.0, 1.0) * uTexel).rgb;
  o = vec4(c / 8.0, 1.0); }`;
const SH_UP_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uWeight; out vec4 o;
void main() { vec3 c = vec3(0.0);
  c += texture(uSrc, vUV + vec2(-2.0, 0.0) * uTexel).rgb; c += texture(uSrc, vUV + vec2(2.0, 0.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2(0.0, -2.0) * uTexel).rgb; c += texture(uSrc, vUV + vec2(0.0, 2.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2(-1.0, -1.0) * uTexel).rgb * 2.0; c += texture(uSrc, vUV + vec2(1.0, -1.0) * uTexel).rgb * 2.0;
  c += texture(uSrc, vUV + vec2(-1.0, 1.0) * uTexel).rgb * 2.0; c += texture(uSrc, vUV + vec2(1.0, 1.0) * uTexel).rgb * 2.0;
  o = vec4(c / 12.0 * uWeight, 1.0); }`;
const SH_SHAFTS_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uDepth; uniform sampler2D uSrc; uniform vec2 uSunUV; uniform vec3 uSunCol; uniform float uStrength; out vec4 o;
void main() { vec2 d = (uSunUV - vUV); float L = length(d); vec2 st = d / 40.0; vec2 uv = vUV; float decay = 1.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < 40; i++) { uv += st; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sky = step(0.99999, texture(uDepth, uv).r); vec3 c = texture(uSrc, uv).rgb;
    acc += sky * min(c, vec3(4.0)) * decay; decay *= 0.965; }
  o = vec4(acc / 40.0 * uStrength * uSunCol * exp(-L * 1.6), 1.0); }`;
const SH_COMPOSITE_FS = `
precision highp float; in vec2 vUV;
uniform sampler2D uColor; uniform sampler2D uBloom; uniform sampler2D uAO; uniform sampler2D uShafts;
uniform float uExposure; uniform float uBloomStr; uniform float uAOStr; uniform float uVig; uniform float uGrain; uniform float uTime; uniform float uSat; uniform float uContrast;
uniform vec3 uShadowTint; uniform vec3 uHighTint; uniform float uCA; uniform vec2 uRes; uniform int uUseAO; uniform int uUseShafts; uniform int uFilter;
uniform float uRain; uniform float uRainSlant; uniform float uRainT;
uniform sampler2D uLum; uniform float uKey; uniform int uAdapt; uniform float uBlur;
out vec4 o;
vec3 aces(vec3 x) { const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// rain: thin falling streaks in a few depth layers (near = big and fast; far = fine), slanted by the wind
float rainLayer(vec2 q, float sc, float sp, float seed, float dens) {
  vec2 p = vec2(q.x * sc, q.y * sc * 0.16 + uRainT * sp); vec2 id = floor(p), f = fract(p);
  float r = h12(id + seed); float on = step(r, dens);
  float x = 0.15 + 0.7 * h12(id + seed + 7.13), w = 0.05 + 0.05 * h12(id + seed + 3.7);
  float len = 0.35 + 0.4 * h12(id + seed + 1.9), y0 = h12(id + seed + 5.3) * (1.0 - len);
  float a = smoothstep(w, 0.0, abs(f.x - x)) * smoothstep(y0, y0 + len * 0.3, f.y) * smoothstep(y0 + len, y0 + len * 0.6, f.y);
  return a * on; }
void main() {
  vec2 q = vUV - 0.5; float r2 = dot(q, q);
  vec2 ca = q * uCA * r2;
  vec4 s = texture(uColor, vUV);
  vec3 c = vec3(texture(uColor, vUV - ca).r, s.g, texture(uColor, vUV + ca).b);
  if (uBlur > 0.002) { vec2 dir = q * uBlur * 0.075; c = (c + texture(uColor, vUV - dir * 0.33).rgb + texture(uColor, vUV - dir * 0.66).rgb + texture(uColor, vUV - dir).rgb) * 0.25; }          // speed: the edges stream past
  if (uUseAO == 1) { float ao = texture(uAO, vUV).r; c *= mix(1.0, ao, s.a * uAOStr); }
  c += texture(uBloom, vUV).rgb * uBloomStr;
  if (uUseShafts == 1) c += texture(uShafts, vUV).rgb;
  c *= uExposure;
  if (uAdapt == 1) { float la = texture(uLum, vec2(0.5)).r * 24.0 - 12.0; c *= clamp(exp2((log2(uKey) - la) * 0.55), 0.5, 1.75); }          // eye adaptation
  c = aces(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  c = clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);
  c *= mix(uShadowTint, uHighTint, smoothstep(0.05, 0.8, l));
  if (uFilter == 1) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(g * 1.1, g * 0.95, g * 0.75), 0.75); }
  else if (uFilter == 2) { c = pow(c, vec3(0.9)); c = mix(vec3(dot(c, vec3(0.33))), c, 1.6); }
  else if (uFilter == 3) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = vec3(smoothstep(0.05, 0.95, g)); }
  else if (uFilter == 4) { c = c * vec3(1.05, 0.9, 1.1) + vec3(0.06, 0.0, 0.08) * (1.0 - l); }
  if (uRain > 0.001) { vec2 rq = vec2(vUV.x * uRes.x / uRes.y, vUV.y); rq.x += rq.y * uRainSlant;
    float st = rainLayer(rq, 34.0, 1.9, 1.0, 0.32) * 0.55 + rainLayer(rq + 0.37, 62.0, 2.6, 4.0, 0.38) * 0.42 + rainLayer(rq + 0.71, 110.0, 3.4, 9.0, 0.36) * 0.16;
    float lit = 0.12 + 0.88 * smoothstep(0.02, 0.75, l);
    c = mix(c, vec3(0.78, 0.83, 0.9) * lit, clamp(st * uRain, 0.0, 0.6));
    c = mix(c, c * vec3(0.93, 0.95, 1.0), uRain * 0.35); }
  c *= 1.0 - r2 * uVig;
  c += (h12(vUV * uRes + fract(uTime) * 100.0) - 0.5) * uGrain;
  o = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

// eye adaptation: the frame's average brightness (a geometric mean, weighted to the middle of the screen), eased over
// time into a 1x1 target. Stored as (log2 + 12) / 24 so it fits any texture format.
const SH_LUM_FS = `
precision highp float; in vec2 vUV; uniform sampler2D uColor; uniform sampler2D uPrev; uniform float uExposure; uniform float uRate; out vec4 o;
void main() { float acc = 0.0, ws = 0.0;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 12; i++) { vec2 uv = (vec2(float(i), float(j)) + 0.5) / vec2(12.0, 8.0);
    vec3 c = texture(uColor, uv).rgb * uExposure; float l = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4, 16.0);
    float w = 1.0 - 0.7 * smoothstep(0.0, 0.5, length((uv - 0.5) * vec2(1.0, 1.3))); acc += log2(l) * w; ws += w; }
  float cur = acc / ws, prev = texture(uPrev, vec2(0.5)).r * 24.0 - 12.0;
  float v = uRate >= 0.999 ? cur : mix(prev, cur, clamp(cur > prev ? uRate * 2.5 : uRate, 0.0, 1.0));
  o = vec4(clamp((v + 12.0) / 24.0, 0.0, 1.0), 0.0, 0.0, 1.0); }`;

// ---------------------------------------------------------------- renderer
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 is required');
    this.hdr = !!gl.getExtension('EXT_color_buffer_float');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.msaaWant = 4; this.samples = this.pickSamples(this.msaaWant);
    const P = (vs, fs, defs) => this.link(vs, fs, defs);
    this.prog = P(SH_MAIN_VS, SH_MAIN_FS, '');
    this.progSkin = P(SH_MAIN_VS, SH_MAIN_FS, '#define SKINNED\n');
    try { this.progShell = P(SH_MAIN_VS, SH_MAIN_FS, '#define SKINNED\n#define SHELL\n'); } catch (e) { console.warn('fur shells unavailable', e); this.progShell = null; }
    this.progS = P(SH_SHADOW_VS, SH_SHADOW_FS, '');
    this.progSSkin = P(SH_SHADOW_VS, SH_SHADOW_FS, '#define SKINNED\n');
    this.progSky = P(SH_SKY_VS, SH_SKY_FS, '');
    this.progW = P(SH_WATER_VS, SH_WATER_FS, '');
    this.progAO = P(SH_FULL_VS, SH_SSAO_FS, ''); this.progAOB = P(SH_FULL_VS, SH_BLUR_AO_FS, '');
    this.progBright = P(SH_FULL_VS, SH_BRIGHT_FS, ''); this.progDown = P(SH_FULL_VS, SH_DOWN_FS, ''); this.progUp = P(SH_FULL_VS, SH_UP_FS, '');
    this.progShafts = P(SH_FULL_VS, SH_SHAFTS_FS, ''); this.progComp = P(SH_FULL_VS, SH_COMPOSITE_FS, ''); try { this.progLum = P(SH_FULL_VS, SH_LUM_FS, ''); } catch (e) { this.progLum = null; }
    this.meshes = new Map(); this.skinMeshes = new Map(); this.skinDraws = [];
    this.textures = []; this.white = this.tex1x1([255, 255, 255, 255]); this.flatN = this.tex1x1([128, 128, 255, 255]); this.ormDef = this.tex1x1([255, 255, 255, 255]);
    this.terrA = null; this.terrN = null;
    this.shadow = [this.mkShadow(2048), this.mkShadow(2048)];
    this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.water = []; this.stats = { draws: 0, tris: 0, inst: 0 };
    this.light = { L: [0.4, 0.8, 0.3], KC: [3, 3, 3], ZEN: [0.2, 0.4, 0.9], HOR: [0.6, 0.7, 0.9], GND: [0.3, 0.28, 0.25], FOG: [0.6, 0.7, 0.9], fogD: 0.002, fogB: 0.02,
      amb: 1, day: 1, dusk: 0, nightMix: 0, moon: [0, 1, 0], moonCol: [0.5, 0.6, 0.8], fill: [0, 0, 0], fillDir: [0, 1, 0], exposure: 1, sat: 1.1, contrast: 1.05,
      shadowTint: [1, 1, 1], highTint: [1, 1, 1], bloom: 0.06, cloud: 0.5, emiMul: 1 };
    this.slotOf = { facade: 1, fur: 1, belly: 2, cloth: 3, cloth2: 3, paint: 1, carpaint: 1, accent: 2, shirt: 1, pants: 2, skin: 3, hull: 1, body: 1, plumage: 1, coat: 1, coat2: 2, stucco: 1, trimtint: 2, awningtint: 2, canopy: 1, neon: 2 };
    this.flagOf = { fur: 1, coat: 1, coat2: 1, plumage: 1, belly: 1, leaves: 2, foliage: 2, grass_card: 2, fronds: 2, frond: 2, neon: 32, windows: 64, windows2: 64, facade: 64, shop: 64, shopglass: 64 };
    this.scale = 1; this.W = 0; this.H = 0; this.shadowsOn = true; this.aoOn = true; this.shaftsOn = true; this.filter = 0;
    this.pointLights = []; this.frameNo = 0;
  }
  link(vs, fs, defs) { const gl = this.gl; const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + defs + s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n---\n' + s.split('\n').map((l, i) => (i + 2) + ': ' + l).join('\n')); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace('[0]', '')] = gl.getUniformLocation(p, inf.name); }
    return { p, u };
  }
  tex1x1(rgba) { const gl = this.gl; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba)); return t; }
  // textures: roles decide the format (albedo / emissive are sRGB, normal / ORM are linear)
  loadTextures(uris, roles, onDone) { const gl = this.gl; let left = uris.length; if (!left) { onDone && onDone(); return; }
    this.textures = uris.map((src, i) => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); const srgb = roles[i] === 'srgb';
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(roles[i] === 'normal' ? [128, 128, 255, 255] : [200, 200, 200, 255]));
      const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        if (--left === 0 && onDone) onDone(); };
      im.onerror = () => { if (--left === 0 && onDone) onDone(); }; im.src = src; return tx; }); }
  // terrain layers as two texture arrays (albedo sRGB + normals)
  loadTerrain(layers, normals, size) { const gl = this.gl; size = size || 512;
    const mk = (srgb) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, layers.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
    this.terrA = mk(true); this.terrN = mk(false);
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d', { willReadFrequently: true });
    const put = (tex, i, src) => { const im = new Image(); im.onload = () => { cx.clearRect(0, 0, size, size); cx.drawImage(im, 0, 0, size, size); const px = cx.getImageData(0, 0, size, size);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.data); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }; im.src = src; };
    layers.forEach((s, i) => put(this.terrA, i, s)); normals.forEach((s, i) => put(this.terrN, i, s)); }
  setShadowRes(res) { if (!this.shadow || this.shadow[0].res === res) return; const gl = this.gl; for (const s of this.shadow) { try { gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fb); } catch (e) { } }
    const old = this.shadow; this.shadow = [this.mkShadow(res), this.mkShadow(Math.max(1024, res))]; this.shadow.forEach((s, i) => { s.VP = old[i].VP; s.next = old[i].next; s.center = old[i].center; s.radius = old[i].radius; s.texel = 1 / s.res; }); this.shadowStale = true; }
  mkShadow(res) { const gl = this.gl; const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, res, res, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { tex, fb, res, VP: M4.ident(), texel: 1 / res }; }

  // ---------------------------------------------------------------- render targets
  colorTex(w, h, filter) { const gl = this.gl; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  depthTex(w, h) { const gl = this.gl; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  fbo(color, depth) { const gl = this.gl; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; }
  // the largest MSAA sample count <= want that the GPU supports for the scene's colour format (0 = none)
  pickSamples(want) { const gl = this.gl; if (want <= 1) return 0; let list = [];
    try { list = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, this.hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES) || []); } catch (e) { list = []; }
    const ok = list.filter(n => n <= want); return ok.length ? Math.max(...ok) : 0; }
  setMSAA(n) { this.msaaWant = n; const s = this.pickSamples(n); if (s !== this.samples) { this.samples = s; if (this.T) { const { w, h } = this.T; this.T.w = -1; this.ensureTargets(w, h); } } }
  ensureTargets(w, h) {
    if (this.T && this.T.w === w && this.T.h === h) return;
    for (let attempt = 0; attempt < 3; attempt++) {
      this.allocTargets(w, h);
      if (this.targetsComplete()) return;
      // fall back: no MSAA first, then 8-bit colour
      console.warn('render targets incomplete (samples ' + this.samples + ', hdr ' + this.hdr + '), falling back');
      if (this.samples > 0) this.samples = 0; else if (this.hdr) this.hdr = false; else return;
      this.T.w = -1;
    }
  }
  targetsComplete() { const gl = this.gl, T = this.T; let ok = true;
    for (const f of T.fbos) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { ok = false; break; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return ok; }
  allocTargets(w, h) {
    const gl = this.gl; const old = this.T;
    if (old) { for (const k of ['cA', 'cB', 'dA', 'dB', 'ao', 'ao2', 'shafts']) gl.deleteTexture(old[k]); for (const t of old.bloom) gl.deleteTexture(t.tex); for (const t of old.lum || []) gl.deleteTexture(t.tex); for (const f of old.fbos) gl.deleteFramebuffer(f); gl.deleteRenderbuffer(old.rbC); gl.deleteRenderbuffer(old.rbD); }
    const T = { w, h, fbos: [] };
    T.msaa = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.msaa);
    T.rbC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, T.rbC);
    const cf = this.hdr ? gl.RGBA16F : gl.RGBA8;
    if (this.samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, cf, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, cf, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, T.rbC);
    T.rbD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, T.rbD);
    if (this.samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.rbD);
    T.fbos.push(T.msaa);
    T.cA = this.colorTex(w, h); T.dA = this.depthTex(w, h); T.fA = this.fbo(T.cA, T.dA);
    T.cB = this.colorTex(w, h); T.dB = this.depthTex(w, h); T.fB = this.fbo(T.cB, T.dB);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    T.ao = this.colorTex(hw, hh); T.fAO = this.fbo(T.ao); T.ao2 = this.colorTex(hw, hh); T.fAO2 = this.fbo(T.ao2);
    T.shafts = this.colorTex(hw, hh); T.fSh = this.fbo(T.shafts);
    T.bloom = []; let bw = hw, bh = hh; for (let i = 0; i < 6; i++) { const tex = this.colorTex(bw, bh); T.bloom.push({ tex, fb: this.fbo(tex), w: bw, h: bh }); bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1); }
    T.lum = [0, 1].map(() => { const tex = this.colorTex(1, 1, gl.NEAREST); return { tex, fb: this.fbo(tex) }; }); this.lumI = 0; this.lumSnap = true;
    T.fbos.push(T.fA, T.fB, T.fAO, T.fAO2, T.fSh, ...T.bloom.map(b => b.fb), ...T.lum.map(b => b.fb)); this.T = T;
  }

  // ---------------------------------------------------------------- meshes
  static F16 = null;
  static b64(s, T) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
  static f16() { if (!Renderer.F16) { const F = Renderer.F16 = new Float32Array(65536); for (let h = 0; h < 65536; h++) { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023;
      F[h] = e === 0 ? s * f * Math.pow(2, -24) : e === 31 ? (f ? NaN : s * Infinity) : s * Math.pow(2, e - 15) * (1 + f / 1024); } } return Renderer.F16; }
  static unpackVB(m) { const F = Renderer.f16();
    const q = Renderer.b64(m.vq, Uint16Array), uv = Renderer.b64(m.vt, Float32Array), n = uv.length / 2, out = new Float32Array(n * 12), o = m.o;
    for (let i = 0; i < n; i++) { const a = i * 10, b = i * 12; out[b] = F[q[a]] + o[0]; out[b + 1] = F[q[a + 1]] + o[1]; out[b + 2] = F[q[a + 2]] + o[2];
      for (let k = 3; k < 10; k++) out[b + k] = F[q[a + k]]; out[b + 10] = uv[i * 2]; out[b + 11] = uv[i * 2 + 1]; } return out; }
  static unpackIB(m) { return m.i16 ? Uint32Array.from(Renderer.b64(m.ib, Uint16Array)) : Renderer.b64(m.ib, Uint32Array); }
  prepGroups(groups) { return groups.map(g => { const out = { ...g };
      out.slot = g.slot != null ? g.slot : (this.slotOf[g.mat] ?? (g.mat && g.mat.startsWith('tint') ? 1 : 0));
      let fl = g.flags || 0; if (this.flagOf[g.mat] && !g.noflag) fl |= this.flagOf[g.mat]; if (g.cut && (g.mat || '').match(/leaf|leaves|grass|frond|foliage|fern|card/)) fl |= 2; out.flags = fl; return out; }); }
  addMesh(id, m, opts) { return this.addMeshRaw(id, Renderer.unpackVB(m), Renderer.unpackIB(m), m, opts); }
  addMeshRaw(id, vb, ib, m, opts) { const gl = this.gl; opts = opts || {};
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([l, sz, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 48, off); });
    const ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
    const mb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mb);
    const icap = opts.icap || 16; gl.bufferData(gl.ARRAY_BUFFER, icap * 96, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 96, k * 16); gl.vertexAttribDivisor(4 + k, 1); }
    gl.bindVertexArray(null);
    const old = this.meshes.get(id); if (old && old.bufs) this.deleteMesh(id);          // regenerated meshes (interiors) free the old buffers
    const mesh = { id, vao, mb, bufs: [buf, ibuf, mb], icap, groups: this.prepGroups(m.groups), count: ib.length, tris: m.tris, bb: m.bb, n: 0, nMain: 0, shadowStart: 0, anchors: m.anchors, wind: opts.wind || 0,
      buckets: [[], [], [], [], []], data: new Float32Array(icap * 24), terrain: !!opts.terrain, noShadow: !!opts.noShadow,
      radius: m.bb ? Math.hypot(m.bb[1][0] - m.bb[0][0], m.bb[1][1] - m.bb[0][1], m.bb[1][2] - m.bb[0][2]) / 2 : 1,
      center: m.bb ? [(m.bb[0][0] + m.bb[1][0]) / 2, (m.bb[0][1] + m.bb[1][1]) / 2, (m.bb[0][2] + m.bb[1][2]) / 2] : [0, 0, 0] };
    this.meshes.set(id, mesh); return mesh; }
  deleteMesh(id) { const m = this.meshes.get(id); if (!m) return; const gl = this.gl; gl.deleteVertexArray(m.vao); for (const b of m.bufs || []) gl.deleteBuffer(b); this.meshes.delete(id); }
  // skinned mesh: vb (12 floats per vertex) + bone indices (4 per vertex) + weights (4 per vertex)
  addSkinMesh(id, vb, ib, bi, bw, groups) { const gl = this.gl;
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([l, sz, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 48, off); });
    const b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, bi, gl.STATIC_DRAW); gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 4, gl.UNSIGNED_BYTE, false, 0, 0);
    const b2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b2); gl.bufferData(gl.ARRAY_BUFFER, bw, gl.STATIC_DRAW); gl.enableVertexAttribArray(11); gl.vertexAttribPointer(11, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    const ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const sm = { id, vao, groups: this.prepGroups(groups), count: ib.length, tris: ib.length / 3 }; this.skinMeshes.set(id, sm); return sm; }
  // per frame
  begin() { for (const m of this.meshes.values()) { const B = m.buckets; B[0].length = B[1].length = B[2].length = B[3].length = B[4].length = 0; m.n = 0; } this.skinDraws.length = 0; this.stats.draws = 0; this.stats.tris = 0; this.stats.inst = 0; this.frameNo++; }
  // vis bits: 1 = main view, 2 = casts shadows, 8 = only into the far cascade (too far from the near one to matter).
  // Buckets are ordered so each pass reads one contiguous range: [main | main+far | main+both | both | far]
  push(mesh, M, tA, tB, vis) { if (!mesh) return; vis = vis || 3;
    const b = vis === 1 ? 0 : vis === 3 ? 2 : vis === 11 ? 1 : vis === 2 ? 3 : vis === 10 ? 4 : 2; mesh.buckets[b].push(M, tA || null, tB || null); }
  pushSkinned(sm, bones, nb, tA, tB, vis, fur) { if (sm) this.skinDraws.push({ sm, bones, nb, tA: tA || [1, 1, 1, 0], tB: tB || [1, 1, 1, 0], vis: vis || 3, fur: fur || null }); }
  upload() { const gl = this.gl;
    for (const m of this.meshes.values()) { const B = m.buckets, total = (B[0].length + B[1].length + B[2].length + B[3].length + B[4].length) / 3; if (!total) { m.n = 0; m.nMain = 0; m.shadowStart = 0; m.nearStart = 0; m.nearN = 0; continue; }          // nothing this frame: no stale ghosts from the last one
      if (total > m.icap) { let cap = m.icap; while (cap < total) cap *= 2; m.icap = cap; m.data = new Float32Array(cap * 24); gl.bindBuffer(gl.ARRAY_BUFFER, m.mb); gl.bufferData(gl.ARRAY_BUFFER, cap * 96, gl.DYNAMIC_DRAW); }
      const d = m.data; let n = 0;
      for (let bk = 0; bk < 5; bk++) { const B = m.buckets[bk]; for (let i = 0; i < B.length; i += 3) { const o = n * 24; d.set(B[i], o); const a = B[i + 1], b = B[i + 2];
          if (a) { d[o + 16] = a[0]; d[o + 17] = a[1]; d[o + 18] = a[2]; d[o + 19] = a[3] || 0; } else { d[o + 16] = d[o + 17] = d[o + 18] = 1; d[o + 19] = 0; }
          if (b) { d[o + 20] = b[0]; d[o + 21] = b[1]; d[o + 22] = b[2]; d[o + 23] = b[3] || 0; } else { d[o + 20] = d[o + 21] = d[o + 22] = 1; d[o + 23] = 0; } n++; } }
      m.n = n; m.nMain = (B[0].length + B[1].length + B[2].length) / 3; m.shadowStart = B[0].length / 3; m.nearStart = (B[0].length + B[1].length) / 3; m.nearN = (B[2].length + B[3].length) / 3;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.mb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 24); } }
  setInstanceOffset(m, first) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.mb); for (let k = 0; k < 6; k++) gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 96, first * 96 + k * 16); }

  // ---------------------------------------------------------------- frame
  setSkyUniforms(p) { const gl = this.gl, u = p.u, L = this.light;
    gl.uniform3fv(u.uSunDir, L.L); gl.uniform3fv(u.uSunCol, L.KC); gl.uniform3fv(u.uZen, L.ZEN); gl.uniform3fv(u.uHor, L.HOR); gl.uniform3fv(u.uGnd, L.GND);
    gl.uniform1f(u.uDay, L.day); gl.uniform1f(u.uDusk, L.dusk); gl.uniform1f(u.uTime, this.time || 0); if (u.uMoonDir) gl.uniform3fv(u.uMoonDir, L.moon); if (u.uMoonCol) gl.uniform3fv(u.uMoonCol, L.moonCol); }
  cascade(i, center, radius) { const s = this.shadow[i], L = this.light.L;
    const lz = V3.norm(L), up = Math.abs(lz[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]; const lx = V3.norm(V3.cross(up, lz)), ly = V3.cross(lz, lx);
    const tx = 2 * radius / s.res; let cx = V3.dot(center, lx), cy = V3.dot(center, ly); cx = Math.floor(cx / tx) * tx; cy = Math.floor(cy / tx) * tx;
    const cz = V3.dot(center, lz); const c = V3.add(V3.add(V3.scale(lx, cx), V3.scale(ly, cy)), V3.scale(lz, cz));
    const eye = V3.add(c, V3.scale(lz, radius * 3)); const V = M4.lookAt(eye, c, up); const P = M4.ortho(-radius, radius, -radius, radius, radius * 0.2, radius * 6);
    s.next = { VP: M4.mul(P, V), center: c, radius }; if (!s.VP) this.commitCascade(i); return s; }
  commitCascade(i) { const s = this.shadow[i]; if (!s.next) return; s.VP = s.next.VP; s.texel = 1 / s.res; s.center = s.next.center; s.radius = s.next.radius; }
  shadowPass(i) { const gl = this.gl, s = this.shadow[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, s.res, s.res); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3.0); gl.disable(gl.CULL_FACE);
    let p = this.progS; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, s.VP); gl.uniform1i(p.u.uAlb, 0);
    for (const m of this.meshes.values()) { const first = i === 0 ? m.nearStart : m.shadowStart, cnt = i === 0 ? m.nearN : m.n - m.shadowStart; if (cnt <= 0 || m.noShadow) continue; gl.bindVertexArray(m.vao); this.setInstanceOffset(m, first);
      for (const g of m.groups) { if (g.unlit) continue; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.cut && g.tex != null ? this.textures[g.tex] : this.white);
        gl.uniform1i(p.u.uHasA, g.cut && g.tex != null ? 1 : 0); gl.uniform1f(p.u.uCut, g.cut || 0); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, g.s * 4, cnt); } }
    p = this.progSSkin; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, s.VP); gl.uniform1i(p.u.uHasA, 0); gl.uniform1f(p.u.uCut, 0);
    for (const d of this.skinDraws) { if (!(d.vis & 2)) continue; gl.uniformMatrix4fv(p.u.uBones, false, d.bones, 0, d.nb * 16); gl.bindVertexArray(d.sm.vao); gl.drawElements(gl.TRIANGLES, d.sm.count, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); }
  setMainUniforms(p, VP, eye) { const gl = this.gl, u = p.u, L = this.light;
    gl.useProgram(p.p); this.setSkyUniforms(p);
    if (u.uBenders) gl.uniform4fv(u.uBenders, this.benders || (this.benders = new Float32Array(32)));
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, eye);
    gl.uniformMatrix4fv(u.uS0, false, this.shadow[0].VP); gl.uniformMatrix4fv(u.uS1, false, this.shadow[1].VP); gl.uniform1f(u.uSMTexel0, this.shadow[0].texel); gl.uniform1f(u.uSMTexel1, this.shadow[1].texel);
    gl.uniform1f(u.uShadowOn, this.shadowsOn ? 1 : 0); gl.uniform1f(u.uWet, this.wet || 0); gl.uniform1f(u.uFogD, L.fogD); gl.uniform1f(u.uFogB, L.fogB); gl.uniform3fv(u.uFogCol, L.FOG); gl.uniform1f(u.uAmb, L.amb);
    gl.uniform1f(u.uNight, L.nightMix); gl.uniform1f(u.uEmiMul, L.emiMul); gl.uniform3fv(u.uFill, L.fill); gl.uniform3fv(u.uFillDir, L.fillDir);
    gl.uniform1i(u.uAlb, 0); gl.uniform1i(u.uNrm, 1); gl.uniform1i(u.uEmi, 2); gl.uniform1i(u.uOrm, 3); gl.uniform1i(u.uSM0, 4); gl.uniform1i(u.uSM1, 5); gl.uniform1i(u.uTerrA, 6); gl.uniform1i(u.uTerrN, 7);
    const pl = this.pointLights; gl.uniform1i(u.uNPL, pl.length);
    if (pl.length) { const P = new Float32Array(48), C = new Float32Array(36); pl.forEach((l, i) => { P.set([l.x, l.y, l.z, l.r], i * 4); C.set(l.c, i * 3); }); gl.uniform4fv(u.uPL, P); gl.uniform3fv(u.uPLC, C); } }
  bindGroup(p, g) { const gl = this.gl, u = p.u;
    const bind = (unit, idx, fb) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, idx != null && idx >= 0 ? this.textures[idx] : fb); };
    bind(0, g.tex, this.white); bind(1, g.ntex, this.flatN); bind(2, g.etex, this.white); bind(3, g.otex, this.ormDef);
    gl.uniform1i(u.uHasA, g.tex != null ? 1 : 0); gl.uniform1i(u.uHasN, (g.ntex != null || (g.flags & 4)) ? 1 : 0); gl.uniform1i(u.uHasE, g.etex != null ? 1 : 0); gl.uniform1i(u.uHasO, g.otex != null ? 1 : 0);
    gl.uniform1f(u.uCut, g.cut || 0); gl.uniform1i(u.uUnlit, g.unlit ? 1 : 0); gl.uniform1i(u.uKeepN, g.keepn ? 1 : 0); gl.uniform1i(u.uFlags, g.flags || 0);
    gl.uniform4fv(u.uEM, g.em ? g.em : [0, 0, 0, 0]); gl.uniform1f(u.uRough, g.rough ?? 0.6); gl.uniform1f(u.uMetal, g.metal ?? 0); gl.uniform1i(u.uSlot, g.slot || 0); gl.uniform1f(u.uNStr, g.nstr || 1.0);
    if (g.cut || g.double) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); }
  mainPass(VP, eye) { const gl = this.gl; let p = this.prog;
    this.setMainUniforms(p, VP, eye);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.shadow[0].tex); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.shadow[1].tex);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.terrA); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.terrN);
    for (const m of this.meshes.values()) { if (!m.nMain) continue; gl.bindVertexArray(m.vao); this.setInstanceOffset(m, 0); gl.uniform1f(p.u.uWind, m.wind); if (p.u.uBend) gl.uniform1f(p.u.uBend, m.bend || 0);
      for (const g of m.groups) { this.bindGroup(p, g); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, g.s * 4, m.nMain); this.stats.draws++; this.stats.tris += g.n / 3 * m.nMain; }
      this.stats.inst += m.nMain; }
    if (this.skinDraws.length) { p = this.progSkin; this.setMainUniforms(p, VP, eye); gl.uniform1f(p.u.uWind, 0);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.shadow[0].tex); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.shadow[1].tex);
      for (const d of this.skinDraws) { if (!(d.vis & 1)) continue; d.shells = this.shellCount(d, eye); gl.uniform1f(p.u.uFurDark, d.shells ? 1 : 0); gl.uniformMatrix4fv(p.u.uBones, false, d.bones, 0, d.nb * 16); gl.uniform4fv(p.u.uTintA, d.tA); gl.uniform4fv(p.u.uTintB, d.tB); gl.bindVertexArray(d.sm.vao);
        for (const g of d.sm.groups) { this.bindGroup(p, g); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, g.s * 4); this.stats.draws++; this.stats.tris += g.n / 3; } }
      this.furPass(VP, eye); }
    gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); }
  // fur: the coat drawn as stacked shells over the skinned body (fewer shells further away), strands resolved per MSAA sample
  shellCount(d, eye) { if (!d.fur || !this.progShell || this.furOn === false) return 0;
    const b = d.bones, dist = Math.hypot(b[12] - eye[0], b[13] + 0.5 - eye[1], b[14] - eye[2]);
    const n = dist < 7 ? 16 : dist < 16 ? 12 : dist < 40 ? 7 : 0; return n ? Math.max(4, Math.round(n * (this.furQuality ?? 1))) : 0; }
  furPass(VP, eye) { const gl = this.gl, p = this.progShell; if (!p) return;
    let any = false; for (const d of this.skinDraws) if (d.shells && (d.vis & 1)) { any = true; break; } if (!any) return;
    this.setMainUniforms(p, VP, eye); gl.uniform1f(p.u.uWind, 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.shadow[0].tex); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.shadow[1].tex);
    const a2c = this.samples > 1; if (a2c) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(p.u.uCovCut, a2c ? 0.02 : 0.5);
    for (const d of this.skinDraws) { const n = d.shells; if (!n || !(d.vis & 1)) continue;
      gl.uniformMatrix4fv(p.u.uBones, false, d.bones, 0, d.nb * 16); gl.uniform4fv(p.u.uTintA, d.tA); gl.uniform4fv(p.u.uTintB, d.tB); gl.bindVertexArray(d.sm.vao);
      gl.uniform1f(p.u.uFurClip, d.fur.clip ?? 99); gl.uniform3fv(p.u.uFurVel, d.fur.vel || [0, 0, 0]);
      for (const g of d.sm.groups) { if (!g.fur) continue; this.bindGroup(p, g); gl.enable(gl.CULL_FACE);
        gl.uniform1f(p.u.uFurLen, g.fur[0] * (d.fur.len || 1)); gl.uniform1f(p.u.uFurDen, g.fur[1]);
        for (let i = 1; i <= n; i++) { gl.uniform1f(p.u.uShellH, i / n); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, g.s * 4); this.stats.draws++; this.stats.tris += g.n / 3; } } }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
  skyPass(invVP, eye) { const gl = this.gl, p = this.progSky, u = p.u, L = this.light; gl.useProgram(p.p); this.setSkyUniforms(p);
    gl.uniformMatrix4fv(u.uInvVP, false, invVP); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uCloud, L.cloud); gl.uniform3fv(u.uFogCol, L.FOG);
    gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); }
  // water bodies: [{kind, verts (Float32Array xyz tris)}]
  setWater(list) { const gl = this.gl; for (const w of this.water) gl.deleteVertexArray(w.vao); this.water = list.map(w => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(w.verts), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { kind: w.kind, vao, n: w.verts.length / 3 }; }); }
  waterPass(VP, eye, nf) { if (!this.water.length) return; const gl = this.gl, p = this.progW, u = p.u, L = this.light, T = this.T; gl.useProgram(p.p); this.setSkyUniforms(p);
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, eye); gl.uniform2f(u.uRes, T.w, T.h); gl.uniform2f(u.uNF, nf[0], nf[1]);
    gl.uniform1f(u.uFogD, L.fogD); gl.uniform1f(u.uFogB, L.fogB); gl.uniform3fv(u.uFogCol, L.FOG); gl.uniform1f(u.uAmb, L.amb);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.cB); gl.uniform1i(u.uSceneCol, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.dB); gl.uniform1i(u.uSceneDepth, 1);
    gl.disable(gl.CULL_FACE); gl.depthMask(false);
    const K = { sea: [[0.42, 0.075, 0.05], [0.02, 0.32, 0.36], 1.0, 1.0], swamp: [[0.55, 0.42, 0.6], [0.06, 0.07, 0.03], 0.25, 0.35], pool: [[0.35, 0.05, 0.03], [0.05, 0.42, 0.62], 0.0, 0.18], pond: [[0.5, 0.2, 0.16], [0.03, 0.16, 0.13], 0.02, 0.1] };
    for (const w of this.water) { const k = K[w.kind] || K.sea; gl.uniform3fv(u.uAbsorb, k[0]); gl.uniform3fv(u.uScatter, k[1]); gl.uniform1f(u.uFoamAmt, k[2]); gl.uniform1f(u.uWaveAmp, k[3]);
      gl.bindVertexArray(w.vao); gl.drawArrays(gl.TRIANGLES, 0, w.n); }
    gl.bindVertexArray(null); gl.depthMask(true); gl.enable(gl.CULL_FACE); }
  full(p) { const gl = this.gl; gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  // the whole frame: cam = {VP, V, P, eye, near, far}
  renderFrame(cam, outW, outH, sunUV) {
    const gl = this.gl, T = this.T, L = this.light; const w = T.w, h = T.h;
    // shadows
    if (this.shadowsOn && L.L[1] > -0.05) { this.commitCascade(0); this.shadowPass(0);
      if (this.shadowFar !== false && (this.frameNo % 2 === 0 || this.shadowStale)) { this.commitCascade(1); this.shadowPass(1); this.shadowStale = false; } }   // the far cascade: every other frame (settings can turn it off)
    else if ((this.shadowStale = true) && this.frameNo % 30 === 0) { for (const s of this.shadow) { gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, s.res, s.res); gl.clear(gl.DEPTH_BUFFER_BIT); } }
    // opaque + sky into MSAA
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.msaa); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.mainPass(cam.VP, cam.eye);
    this.skyPass(cam.invVP, cam.eye);
    // resolve -> A, copy -> B
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fA);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.fA); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fB);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    // water into A, reading B
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fA); gl.viewport(0, 0, w, h); this.waterPass(cam.VP, cam.eye, [cam.near, cam.far]);
    gl.disable(gl.DEPTH_TEST);
    const hw = T.bloom[0].w, hh = T.bloom[0].h;
    // SSAO from B depth (opaque only)
    if (this.aoOn) { let p = this.progAO; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fAO); gl.viewport(0, 0, hw, hh);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.dB); gl.uniform1i(p.u.uDepth, 0);
      gl.uniformMatrix4fv(p.u.uInvP, false, cam.invP); gl.uniformMatrix4fv(p.u.uP, false, cam.P); gl.uniform2f(p.u.uTexel, 1 / hw, 1 / hh); gl.uniform1f(p.u.uRadius, 0.55); this.full();
      p = this.progAOB; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fAO2);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.ao); gl.uniform1i(p.u.uAO, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.dB); gl.uniform1i(p.u.uDepth, 1);
      gl.uniform2f(p.u.uTexel, 1 / hw, 1 / hh); gl.uniform2f(p.u.uNF, cam.near, cam.far); this.full(); }
    // bloom: bright pass, down chain, up chain (additive)
    let p = this.progBright; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, T.bloom[0].fb); gl.viewport(0, 0, hw, hh);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.cA); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uTexel, 0.5 / w, 0.5 / h); gl.uniform1f(p.u.uThresh, L.bloomThresh || 1.6); this.full();
    p = this.progDown; gl.useProgram(p.p); gl.uniform1i(p.u.uSrc, 0);
    const bloomN = this.bloomOn === false ? 2 : T.bloom.length;          // bloom off: only the first step (sun rays read it)
    for (let i = 1; i < bloomN; i++) { const s = T.bloom[i - 1], d = T.bloom[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniform2f(p.u.uTexel, 1 / s.w, 1 / s.h); this.full(); }
    p = this.progUp; gl.useProgram(p.p); gl.uniform1i(p.u.uSrc, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (this.bloomOn !== false) for (let i = T.bloom.length - 1; i > 0; i--) { const s = T.bloom[i], d = T.bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniform2f(p.u.uTexel, 1 / s.w, 1 / s.h); gl.uniform1f(p.u.uWeight, 1.0); this.full(); }
    gl.disable(gl.BLEND);
    // sun shafts
    const shafts = this.shaftsOn && sunUV && L.L[1] > -0.02 && L.day > 0.05;
    if (shafts) { p = this.progShafts; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fSh); gl.viewport(0, 0, hw, hh);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.dB); gl.uniform1i(p.u.uDepth, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.bloom[1].tex); gl.uniform1i(p.u.uSrc, 1);
      gl.uniform2f(p.u.uSunUV, sunUV[0], sunUV[1]); gl.uniform3fv(p.u.uSunCol, [1, 0.9, 0.75]); gl.uniform1f(p.u.uStrength, (L.shafts || 0.35) * clamp(1 - Math.hypot(sunUV[0] - 0.5, sunUV[1] - 0.5) * 0.9, 0, 1)); this.full(); }
    // eye adaptation
    const adapt = this.adaptOn !== false && !!this.progLum && !!T.lum;
    if (adapt) { const now = this.time || 0, dtA = clamp(now - (this.lumLast ?? now), 0, 0.25); this.lumLast = now; const rate = this.lumSnap ? 1 : 1 - Math.exp(-dtA * 1.3); this.lumSnap = false;
      const src = T.lum[this.lumI], dst = T.lum[1 - this.lumI]; p = this.progLum; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, 1, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.cA); gl.uniform1i(p.u.uColor, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform1i(p.u.uPrev, 1);
      gl.uniform1f(p.u.uExposure, L.exposure); gl.uniform1f(p.u.uRate, rate); this.full(); this.lumI = 1 - this.lumI; }
    // composite to the canvas
    p = this.progComp; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, outW, outH);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.cA); gl.uniform1i(p.u.uColor, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.bloom[0].tex); gl.uniform1i(p.u.uBloom, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.ao2); gl.uniform1i(p.u.uAO, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.shafts); gl.uniform1i(p.u.uShafts, 3);
    gl.uniform1f(p.u.uExposure, L.exposure); gl.uniform1f(p.u.uBloomStr, this.bloomOn === false ? 0 : L.bloom); gl.uniform1f(p.u.uAOStr, 0.7); gl.uniform1f(p.u.uVig, 0.5); gl.uniform1f(p.u.uGrain, 0.012);
    gl.uniform1f(p.u.uTime, this.time || 0); gl.uniform1f(p.u.uSat, L.sat); gl.uniform1f(p.u.uContrast, L.contrast); gl.uniform3fv(p.u.uShadowTint, L.shadowTint); gl.uniform3fv(p.u.uHighTint, L.highTint);
    gl.uniform1f(p.u.uCA, 0.012); gl.uniform2f(p.u.uRes, outW, outH); gl.uniform1i(p.u.uUseAO, this.aoOn ? 1 : 0); gl.uniform1i(p.u.uUseShafts, shafts ? 1 : 0); gl.uniform1i(p.u.uFilter, this.filter || 0);
    gl.uniform1f(p.u.uRain, this.rain || 0); gl.uniform1f(p.u.uRainSlant, this.rainSlant || 0.1); gl.uniform1f(p.u.uRainT, this.rainT || 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, adapt ? T.lum[this.lumI].tex : this.white); gl.uniform1i(p.u.uLum, 4); gl.uniform1f(p.u.uKey, this.adaptKey || lerp(lerp(0.42, 0.15, L.dusk || 0), 0.1, L.nightMix || 0));          /* how bright a frame is meant to be at this time of day: the eye only corrects big departures from it */ gl.uniform1i(p.u.uAdapt, adapt ? 1 : 0); gl.uniform1f(p.u.uBlur, this.speedBlur || 0);
    this.full(); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  }
}

// ---------------------------------------------------------------- day/night lighting rig (linear HDR values)
// t: 0..1 time of day (0 = midnight, 0.25 sunrise over the ocean, 0.5 noon, 0.75 sunset behind the city)
function skyRig(t, out) {
  const sunA = (t - 0.25) * TAU;
  const sd = V3.norm([Math.cos(sunA) * 0.9, Math.sin(sunA), 0.42]);
  const el = sd[1];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const sc = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  // keyframes by sun elevation
  const K = [
    { el: -0.30, zen: [0.004, 0.007, 0.022], hor: [0.018, 0.024, 0.05], sun: [0, 0, 0], gnd: [0.006, 0.006, 0.01], fog: [0.02, 0.026, 0.05] },
    { el: -0.12, zen: [0.012, 0.016, 0.06], hor: [0.12, 0.06, 0.14], sun: [0.0, 0.0, 0.0], gnd: [0.015, 0.012, 0.02], fog: [0.09, 0.05, 0.12] },
    { el: -0.03, zen: [0.04, 0.05, 0.17], hor: [0.75, 0.3, 0.32], sun: [1.2, 0.35, 0.15], gnd: [0.05, 0.035, 0.04], fog: [0.5, 0.25, 0.3] },
    { el: 0.04, zen: [0.09, 0.14, 0.38], hor: [1.25, 0.62, 0.38], sun: [3.0, 1.35, 0.55], gnd: [0.14, 0.09, 0.07], fog: [0.95, 0.6, 0.45] },
    { el: 0.16, zen: [0.11, 0.25, 0.68], hor: [0.95, 0.82, 0.72], sun: [3.6, 2.6, 1.6], gnd: [0.22, 0.18, 0.13], fog: [0.78, 0.76, 0.75] },
    { el: 0.45, zen: [0.09, 0.27, 0.8], hor: [0.55, 0.72, 0.95], sun: [4.2, 3.9, 3.4], gnd: [0.26, 0.23, 0.18], fog: [0.55, 0.68, 0.86] },
    { el: 1.00, zen: [0.07, 0.24, 0.78], hor: [0.5, 0.68, 0.95], sun: [4.4, 4.2, 3.9], gnd: [0.27, 0.24, 0.19], fog: [0.5, 0.65, 0.86] },
  ];
  let i = 0; while (i < K.length - 2 && el > K[i + 1].el) i++;
  const a = K[i], b = K[i + 1]; const k = sstep(a.el, b.el, el);
  out.ZEN = mix(a.zen, b.zen, k); out.HOR = mix(a.hor, b.hor, k); out.KC = mix(a.sun, b.sun, k); out.GND = mix(a.gnd, b.gnd, k); out.FOG = mix(a.fog, b.fog, k);
  const day = sstep(-0.08, 0.12, el), dusk = Math.exp(-Math.pow((el - 0.02) / 0.1, 2));
  out.L = el > -0.06 ? sd : sd;      // sun direction (below the horizon it lights nothing)
  if (el < 0.0) out.KC = sc(out.KC, sstep(-0.06, 0.0, el));
  // moon (opposite side of the sky, high in the south)
  out.moon = V3.norm([-sd[0] * 0.6, Math.max(0.35, -sd[1]), 0.55]);
  out.moonCol = [0.55, 0.62, 0.8];
  const night = 1 - sstep(-0.18, 0.02, el);
  out.fill = sc([0.12, 0.15, 0.26], night); out.fillDir = out.moon;                 // moonlight fill
  out.day = day; out.dusk = dusk; out.nightMix = night;
  out.amb = lerp(1.25, 1.0, night);
  out.fogD = lerp(0.00105, 0.0024, night) + dusk * 0.0006; out.fogB = 0.016;
  out.exposure = lerp(0.62, 0.8, dusk) * (1 - night) + 2.6 * night;
  out.sat = lerp(1.12, 1.2, dusk); out.contrast = lerp(1.06, 1.08, night);
  out.shadowTint = mix(mix([0.97, 1.0, 1.04], [0.95, 0.96, 1.06], dusk), [0.9, 0.95, 1.12], night);
  out.highTint = mix(mix([1.03, 1.0, 0.96], [1.06, 0.98, 0.92], dusk), [1.05, 0.98, 1.05], night);
  out.bloom = lerp(0.05, 0.11, night); out.bloomThresh = lerp(2.4, 0.9, night);
  out.emiMul = lerp(0.18, 1.6, night);
  out.cloud = 0.5; out.shafts = lerp(0.18, 0.5, dusk);
  out.sunCol = out.KC;
  return out;
}
