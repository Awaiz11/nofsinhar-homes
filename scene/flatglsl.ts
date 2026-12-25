import { HEAD, SHADOW } from './glsl';
const GI = /* glsl */ `
uniform highp sampler3D tA, tB; uniform sampler2D tL; uniform vec4 uTA, uTB; uniform vec2 uSA, uSB; uniform float uMix, uLS, uLamp, uGain, uFill;
vec3 calm(vec3 g, float k) { float y = dot(g, vec3(.3, .55, .15)); return mix(g, vec3(y) * vec3(1.03, 1., .96), k); }
vec3 gi(vec2 u) { vec3 a = textureLod(tA, vec3(u, uTA.x), 0.).rgb, b = textureLod(tA, vec3(u, uTA.y), 0.).rgb; vec3 g = mix(a * a * uSA.x, b * b * uSA.y, uTA.z);
  if (uMix > .001) { a = textureLod(tB, vec3(u, uTB.x), 0.).rgb; b = textureLod(tB, vec3(u, uTB.y), 0.).rgb; g = mix(g, mix(a * a * uSB.x, b * b * uSB.y, uTB.z), uMix); }
  a = textureLod(tL, u, 0.).rgb; a *= a * uLS; return calm(g, .4) * uGain + mix(calm(a, .86) * vec3(.98, 1., 1.03) * uFill, calm(a, .35) * 1.35, uLamp); }
`;
const COMMON = /* glsl */ `
uniform float uCut[12], uFrame, uIn, uSunUp, uOut; uniform highp sampler2DArray tMat;
` + GI;
const VERT = /* glsl */ `in vec4 aP; in vec4 aN; in vec2 aU; in vec2 aL; in vec4 aT; out vec3 vP, vN; out vec2 vU, vL; flat out float vG, vLay; out vec3 vT; flat out float vS, vE; out float vO;
void unpack() { vP = aP.xyz * .001; float w = aP.w; vLay = floor(w / 16.); vG = w - vLay * 16.; vN = aN.xyz; float s = aN.w * 127.; vE = step(s, -1.); vS = (s + vE * 128.) / 100.; vU = aU * .001; vL = aL; vT = aT.rgb * aT.rgb * (aT.rgb * .305 + .695); vO = aT.a; }`;
const LIT = /* glsl */ `
/* the pool: ripples, a mosaic floor seen through them, the net of light they throw on it, and the sky on top */
vec3 pool(vec3 v, vec3 g, vec3 S, float sh) {
  vec2 p = vP.xy, w = vec2(sin(p.x * 4.3 + 1.7 * sin(p.y * 2.1)) + .55 * sin(p.y * 8.7 + p.x * 3.3), cos(p.y * 3.9 + 1.8 * sin(p.x * 2.7)) + .55 * cos(p.x * 8.1 - p.y * 4.1)); vec3 n = normalize(vec3(w * .03, 1.)), t = refract(-v, n, .75);
  vec2 b = p + t.xy / max(-t.z, .3) * 1.2, m = b / .17, e = abs(fract(m) - .5); float px = length(vP - uEye) * .009, j = max(smoothstep(.44 - px, .44 + px, e.x), smoothstep(.44 - px, .44 + px, e.y)) * (1. - smoothstep(.2, .55, px)); vec3 c = mix(vec3(.34, .66, .68), vec3(.52, .80, .80), hash(floor(m)) * (1. - smoothstep(.2, .55, px))) * (1. - .20 * j);
  vec2 q = b * 2.6; q += vec2(cos(q.y * 1.3), sin(q.x * 1.1 + 1.7)) * .8; q += vec2(cos(q.y * 1.7 + 2.), sin(q.x * 1.5 + 4.)) * .5; float ca = pow(1. - min(abs(sin(q.x) + sin(q.y)) * .85, 1.), 3.);
  vec3 l = c * vec3(.36, .76, .80) * (g * .85 + S * max(uSun.z, 0.) * sh * (.60 + 1.15 * ca)) + vec3(.018, .175, .205) * uLamp * (.7 + .6 * ca);
  float f = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.); vec3 r = reflect(-v, n); r.z = abs(r.z) + .01; l = mix(l, sky(normalize(r)) * mix(1., uOut, vO), min(f, .7)); return l + S * sh * pow(max(dot(normalize(vec3(w * .06, 1.)), normalize(v + uSun)), 0.), 700.) * 5.; }
vec3 paint(vec3 g) {
  vec3 n = normalize(vN), v = normalize(uEye - vP), c = texture(tMat, vec3(vU, vLay)).rgb * vT; float sh = uSunUp > 0. ? shade(vP, n) * uSunUp : 0., nl = max(dot(n, uSun), 0.), k = mix(1., uOut, vO); g *= k; vec3 S = uSunC * mix(1., uOut * mix(.78, 1.15, uIn), vO);
  if (vS > .985 && vO > .5) return pool(v, g, S, sh);
  vec3 l = c * (g + S * nl * sh); float f = vS * (.045 + .955 * pow(1. - max(dot(n, v), 0.), 5.)); l += f * g * .8; vec3 h = normalize(v + uSun); float a = mix(.5, .07, vS), a2 = a * a, nh = max(dot(n, h), 0.), q = nh * nh * (a2 - 1.) + 1.; l += S * sh * nl * min(a2 / (3.1416 * q * q), 40.) * (.02 + .5 * vS * pow(1. - max(dot(v, h), 0.), 5.)) * vS;
  l += vE * vT * (uLamp * 1.5 + uFill * .10); return l; }
bool gone() { int g = int(vG + .5); if (g == 11) { float r = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))) + uFrame * .618034); return r > .24; } if (g == 0) return false; return vP.z > uCut[g]; }
`;
export const ROOM = {
  v: VERT + /* glsl */ `void main() { unpack(); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + COMMON + /* glsl */ `in vec3 vP, vN; in vec2 vU, vL; flat in float vG, vLay; in vec3 vT; flat in float vS, vE; in float vO; out vec4 o;` + LIT + /* glsl */ `void main() { if (gone()) discard; o = vec4(film(paint(gi(vL))), 1.); }`,
};
export const THING = {
  v: GI + `out vec3 vGI;
` + VERT + /* glsl */ `void main() { unpack(); vGI = gi(vL); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + COMMON + /* glsl */ `in vec3 vP, vN, vGI; in vec2 vU, vL; flat in float vG, vLay; in vec3 vT; flat in float vS, vE; in float vO; out vec4 o;` + LIT + /* glsl */ `void main() { if (gone()) discard; o = vec4(film(paint(vGI)), 1.); }`,
};
export const DEPTH = `in vec4 aP; uniform mat4 uShM; void main() { float g = aP.w - floor(aP.w / 16.) * 16.; gl_Position = uShM * vec4(aP.xyz * .001, 1.); gl_Position.z = max(gl_Position.z, -1.); if (g > 10.5) gl_Position = vec4(9., 9., 9., 1.); }`;
export const DEPTHH = `in vec4 aP; uniform mat4 uShM; void main() { gl_Position = uShM * vec4(aP.xyz * .01, 1.); gl_Position.z = max(gl_Position.z, -1.); }`;
export const CAP = {
  v: `in vec4 aP; in vec2 aQ; uniform float uCut[12], uHt; flat out float vK; void main() { float z0 = aP.z * .001, z1 = aP.w * .001, c = uCut[int(aQ.x + .5)], z = min(c, z1) + .003; bool on = z0 < c && (c < z1 - .001 || z1 > uHt - .01); vK = 1.; gl_Position = on ? projectionMatrix * viewMatrix * vec4(aP.xy * .001, z, 1.) : vec4(9., 9., 9., 1.); }`,
  f: `uniform vec3 uInk; flat in float vK; out vec4 o; void main() { o = vec4(uInk, 1.); }`,
};
/** the street outside, for looking out of a window: the real blocks around, dressed in the same house fronts as the map */
export const TOWN = {
  v: `in vec4 aP; out vec3 vP; flat out float vK; void main() { vP = aP.xyz * .01; vK = aP.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + `in vec3 vP; flat in float vK; out vec4 o; uniform highp sampler2DArray tWall; uniform float uGz, uOut; uniform sampler2D tLand; uniform vec4 uG1, uG2;
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
void main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(n, uEye - vP) < 0.) n = -n; vec3 c = vec3(.66, .58, .42), em = vec3(0.); float h = vP.z - uGz; if (n.z > .5) { vec2 q = vP.xy - uG2.xy, w = uG1.xy + uG1.zw * q.x + vec2(-uG1.w, uG1.z) * q.y; vec2 u = vec2(w.x / uG2.z + .5, .5 - w.y / uG2.z); c = vec3(.50, .455, .37) * (.86 + .16 * vn(vP.xy * .21) + .12 * vn(vP.xy * 1.3 + 7.)); if (abs(u.x - .5) < .499 && abs(u.y - .5) < .499) c = mix(c, texture(tLand, u).rgb, smoothstep(50., 170., length(vP - uEye))); }
  if (abs(n.z) < .5) { vec2 t = vec2(-n.y, n.x); float u = dot(vP.xy, t), k = vK, st = floor(hash(vec2(k, 3.)) * 4.); vec4 s = texture(tWall, vec3(u / 12.8, -h / 13., st)); float w = sat((1. - s.a) / .55); c = s.rgb * (.86 + .24 * hash(vec2(k, 9.))); vec2 cell = floor(vec2(u / 3.2, h / 3.25)); vec3 v = normalize(uEye - vP), r = reflect(-v, n); em = w * sky(vec3(r.xy, abs(r.z))) * .16; c *= 1. - w * .4; em += w * step(hash(cell + k), .34) * uNight * vec3(1., .62, .30) * .5; }
  vec3 l = c * (uSunC * max(dot(n, uSun), 0.) + mix(uSunC * max(uSun.z, 0.) * vec3(.16, .13, .09) + uAmb * .45, uAmb, .5 + .5 * n.z)) + em; l += c * vec3(1., .6, .3) * uNight * exp(-max(h, 0.) / 5.) * .25; o = vec4(film(air(l, vP) * uOut), 1.); }`,
};
export const LAND = {
  v: `in vec4 aP; out vec3 vP; void main() { vP = aP.xyz * .02; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + `in vec3 vP; out vec4 o; uniform float uOut; uniform sampler2D tLand; uniform vec4 uG1, uG2; void main() { vec2 q = vP.xy - uG2.xy, w = uG1.xy + uG1.zw * q.x + vec2(-uG1.w, uG1.z) * q.y; vec2 u = vec2(w.x / uG2.z + .5, .5 - w.y / uG2.z); vec3 c = texture(tLand, u).rgb; if (abs(u.x - .5) > .499 || abs(u.y - .5) > .499) c = vec3(.40, .36, .26); vec3 l = c * (uSunC * max(uSun.z, 0.) * .75 + uAmb * .9) + vec3(1., .6, .28) * uNight * .06; o = vec4(film(air(l, vP) * uOut), 1.); }`,
};
export const BACK = {
  v: `out vec3 vD; out vec2 vQ; uniform vec3 uX, uY, uZ; void main() { vQ = position.xy; vD = uZ + uX * position.x + uY * position.y; gl_Position = vec4(position.xy, .99999, 1.); }`,
  f: HEAD + `in vec3 vD; in vec2 vQ; out vec4 o; uniform float uIn, uSea, uOut; uniform vec3 uPaper; void main() { if (uIn > .5) { vec3 d = normalize(vD); vec3 c = d.z > 0. ? sky(d) : mix(horizon(d), mix(vec3(.40, .36, .27) * (uSunC * max(uSun.z, 0.) * .8 + uAmb), vec3(.012, .075, .14) * (uAmb + uSunC * max(uSun.z, 0.)) + horizon(d) * .10, uSea), sat(-d.z * 14.)); if (d.z > 0.) c += uSunC * smoothstep(.99990, .99996, dot(d, uSun)) * 14.; o = vec4(film(c * uOut), 1.); } else { o = vec4(uPaper, 1.); } }`,
};
/** a soft shadow the model rests on, the compass, and the way the sun goes */
export const FLOOR = {
  v: `out vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  f: `in vec2 vP; out vec4 o; uniform vec4 uBox; uniform vec3 uPaper, uInk; uniform float uR, uTurn, uDark; float bx(vec2 p, vec4 b, float s) { vec2 a = smoothstep(-s, s, p - b.xy) * (1. - smoothstep(-s, s, p - b.zw)); return a.x * a.y; }
void main() { vec2 c = (uBox.xy + uBox.zw) * .5, q = vP - c; float r = length(q), s = bx(vP, uBox, 1.6) * .5 + bx(vP, uBox, .35) * .5; vec3 k = uPaper * (1. - s * .30); float w = fwidth(r) * .8 + .012, ring = 1. - smoothstep(w, w * 2., abs(r - uR)); float a = atan(q.x, q.y) + uTurn, t = abs(fract(a / 6.2831853 * 24. + .5) - .5) / 24. * 6.2831853 * r, big = step(abs(fract(a / 6.2831853 * 4. + .5) - .5), .5 / 24.); float tick = (1. - smoothstep(w, w * 2., t)) * step(uR - .22 - big * .25, r) * step(r, uR); k = mix(k, uInk, max(ring, tick) * .55); float e = smoothstep(uR * 1.9, uR * 1.3, r); o = vec4(mix(uPaper, k, e), max(max(ring, tick), s * 1.2) * e > .002 ? 1. : 0.); if (o.a < .5) discard; }`,
};
export const PATH = {
  v: `in float aS; in float aE; uniform vec2 uPx; uniform float uW; out float vS; in vec3 aD; void main() { vec4 a = projectionMatrix * viewMatrix * vec4(position, 1.), b = projectionMatrix * viewMatrix * vec4(position + aD * .05, 1.); vec2 d = normalize((b.xy / b.w - a.xy / a.w) * uPx); a.xy += vec2(-d.y, d.x) / uPx * uW * aE * a.w; vS = aS; gl_Position = a; }`,
  f: `in float vS; out vec4 o; uniform vec3 uCol, uDim; uniform float uNow; void main() { o = vec4(vS < uNow ? uCol : uDim, 1.); }`,
};
export const DISC = {
  v: `uniform vec3 uAt; uniform vec2 uPx; uniform float uW; out vec2 q; void main() { vec4 a = projectionMatrix * viewMatrix * vec4(uAt, 1.); q = position.xy; a.xy += position.xy / uPx * uW * a.w; gl_Position = a; }`,
  f: `in vec2 q; out vec4 o; uniform vec3 uCol, uRim; void main() { float r = length(q); if (r > 1.) discard; o = vec4(r > .84 ? uRim : uCol, 1.); }`,
};
