import { HEAD, SHADOW } from './glsl';
const GROUND = /* glsl */ `
uniform float uGreen;
vec3 season(vec3 c, float veg) { c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .72); return c * mix(vec3(.96, .95, .97), mix(vec3(.98, .90, .77), vec3(.70, .82, .64), uGreen), veg); }
vec3 lit(vec3 alb, vec3 n, float sh, float ao) { float nl = max(dot(n, uSun), 0.); vec3 up = uSunC * max(uSun.z, 0.) * vec3(.150, .124, .088) + uAmb * .20; return alb * (uSunC * nl * sh + mix(up, uAmb, .5 + .5 * n.z) * ao); }
`;
export const BASE = {
  v: /* glsl */ `in vec4 aV; uniform vec4 uF; uniform vec2 uAx; uniform float uEx; out vec3 vP; out vec2 vUv; out float vW;
void main() { vec2 q = aV.xy / 65534.; vec2 ay = vec2(-uAx.y, uAx.x); vP = vec3(uF.xy + uAx * q.x * uF.z + ay * q.y * uF.w, aV.z * .01 * uEx); vUv = vec2(q.x + .5, .5 - q.y); vW = aV.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + GROUND + /* glsl */ `
in vec3 vP; in vec2 vUv; in float vW; out vec4 o; uniform sampler2D tCol, tNor, tDat, tWave; uniform float uEx; uniform vec4 uCut, uFoc;
void main() {
  if (uCut.w > .5 && abs(vP.x - uCut.x) < uCut.z && abs(vP.y - uCut.y) < uCut.z) discard;
  vec4 s = texture(tNor, vUv); vec2 e = s.rg * 2. - 1.; vec2 g = sign(e) * max(abs(e) - .008, 0.) * max(abs(e) - .008, 0.) * 1.2 * uEx; vec3 n = normalize(vec3(-g, 1.)), d = texture(tDat, vUv).rgb, c = texture(tCol, vUv).rgb; float veg = s.b;
  if (vW > .5) { n = normalize(cross(dFdx(vP), dFdy(vP))); c = vec3(.62, .51, .33) * (.75 + .5 * hash(floor(vP.xy * .05))); veg = 0.; }
  float fine = texture(tWave, vP.xy / 610.).r - .5, near = exp(-length(vP - uEye) / 9000.); c *= 1. + fine * .5 * near;
  c = season(c, veg * .9); float sh = shade(vP, n), ao = mix(.62, 1.16, d.b); vec3 l = lit(c, n, sh, ao);
  l += vec3(1., .58, .25) * (d.g * d.g * 1.3 + d.g * .16) * uNight * mix(.55, .20, uFoc.w);
  float f = uFoc.w * smoothstep(uFoc.z, uFoc.z * 2.6, length(vP.xy - uFoc.xy)); vec3 a = air(l, vP); a = mix(a, mix(vec3(dot(a, vec3(.3, .55, .15))), horizon(normalize(vP - uEye)), .55), f * .55);
  o = vec4(film(a), 1.);
}`,
  d: /* glsl */ `in vec4 aV; uniform vec4 uF, uCut; uniform vec2 uAx; uniform float uEx; uniform mat4 uShM; void main() { vec2 q = aV.xy / 65534.; vec2 ay = vec2(-uAx.y, uAx.x), p = uF.xy + uAx * q.x * uF.z + ay * q.y * uF.w; float in_ = uCut.w * step(max(abs(p.x - uCut.x), abs(p.y - uCut.y)), uCut.z + 40.); gl_Position = uShM * vec4(p, aV.z * .01 * uEx - in_ * 60., 1.); gl_Position.z = max(gl_Position.z, -1.); }`,
};
export const SEA = {
  v: /* glsl */ `out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  f: HEAD + SHADOW + /* glsl */ `
in vec3 vP; out vec4 o; uniform sampler2D tCol, tDat, tWave, tCut; uniform vec4 uF, uCut; uniform vec2 uAx; uniform float uT;
vec2 wave(vec2 p, float s, float t) { return texture(tWave, p / s + vec2(t, t * .6)).rg - .5; }
void main() {
  vec2 q = vP.xy - uF.xy, uv = vec2(dot(q, uAx) / uF.z + .5, .5 - dot(q, vec2(-uAx.y, uAx.x)) / uF.w), k = clamp(uv, .004, .996); vec4 dd = texture(tDat, k); float dep = dd.r, out_ = length(max(abs(uv - .5) - .46, 0.) * vec2(3., 1.)); dep = mix(dep, 1., sat(out_ * 30.));
  vec3 bed = texture(tCol, k).rgb; vec3 to = uEye - vP; float l = length(to); vec3 v = to / l;
  if (uCut.w > .5) { vec2 c = (vP.xy - uCut.xy) / uCut.z; if (abs(c.x) < 1. && abs(c.y) < 1.) { float e = texture(tCut, vec2(c.x, -c.y) * .5 + .5).r; dep *= mix(.35, 1., e); } }
  float a1 = exp(-l / 1600.), a2 = exp(-l / 9000.), a3 = exp(-l / 60000.);
  vec2 w = wave(vP.xy, 15., uT * .1) * .36 * exp(-l / 520.) + wave(vP.yx, 41., uT * .05) * .26 * a1 + wave(vP.yx, 170., -uT * .02) * .09 * a2 + wave(vP.xy, 900., uT * .006) * .05 * a3; vec3 n = normalize(vec3(w, 1.));
  float patch_ = texture(tWave, vP.xy / 9300.).b * .6 + texture(tWave, vP.yx / 3100.).b * .4;
  float nv = max(dot(n, v), .02), fr = .02 + .98 * pow(1. - nv, 5.); vec3 r = reflect(-v, n); r.z = abs(r.z) + .02; vec3 up = uAmb + uSunC * max(uSun.z, 0.) * .85;
  vec3 deep = vec3(.004, .040, .098) * (1. + (patch_ - .5) * .4), mid = vec3(.010, .150, .200), sh = mix(vec3(dot(bed, vec3(.33))), vec3(.62, .54, .38), .7) * vec3(.24, .60, .57);
  vec3 b = mix(sh, mid, smoothstep(.0, .22, dep)); b = mix(b, deep, smoothstep(.12, .86, dep)); vec3 c = b * up * mix(.72, 1., smoothstep(0., .1, dep));
  float ro = mix(.10, .24, sat(l / 26000.)) * (.75 + patch_ * .5), a = ro * ro; vec3 h = normalize(v + uSun); vec3 nn = normalize(vec3(w * .5, 1.)); float nh = max(dot(nn, h), 0.), q2 = nh * nh * (a - 1.) + 1.; float D = a / (3.1416 * q2 * q2), F = .02 + .98 * pow(1. - max(dot(h, v), 0.), 5.);
  c = mix(c, sky(normalize(r)), fr * .9) + uSunC * min(D * F * .5, 9.) * smoothstep(-.01, .05, uSun.z) * (.55 + .9 * patch_);
  if (uCut.w > .5 && l < 9000.) c *= mix(.62, 1., shade(vec3(vP.xy, .2), vec3(0., 0., 1.)));
  c += vec3(1., .55, .22) * dd.g * uNight * .1 * (1. - sat(out_ * 60.)); o = vec4(film(air(c, vP)), 1.);
}`,
};
export const SKY = {
  v: /* glsl */ `out vec3 vD; uniform vec3 uX, uY, uZ; void main() { vD = uZ + uX * position.x + uY * position.y; gl_Position = vec4(position.xy, .99999, 1.); }`,
  f: HEAD + /* glsl */ `in vec3 vD; out vec4 o; void main() { vec3 d = normalize(vD); vec3 c = sky(d); if (d.z > 0.) c += uSunC * smoothstep(.99994, .99997, dot(d, uSun)) * 14.; float st = step(.9985, hash(floor(d.xy / max(d.z, .02) * 240.))) * uNight * sat(d.z * 4.) * .3; o = vec4(film(c + st), 1.); }`,
};
export const SOIL = {
  v: /* glsl */ `in vec4 aPos; in vec4 aN; uniform vec2 uC; uniform float uEx, uSide; out vec3 vP; out vec3 vN; out vec2 vUv; out float vW; void main() { vec3 p = aPos.xyz * .05; vP = vec3(p.xy + uC, p.z * uEx); vN = normalize(vec3(aN.xy * uEx, aN.z + 1e-4)); vUv = vec2(p.x / uSide + .5, .5 - p.y / uSide); vW = aPos.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + GROUND + /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vUv; in float vW; out vec4 o; uniform sampler2D tCol, tDat, tWave;
void main() {
  vec3 d = texture(tDat, vUv).rgb, c = texture(tCol, vUv).rgb, n = normalize(vN); float veg = d.g;
  if (vW > .5) { n = normalize(cross(dFdx(vP), dFdy(vP))); c = vec3(.60, .50, .33); veg = 0.; float r = texture(tWave, vec2(vP.x + vP.y, vP.z) / 23.).b; c *= .7 + .6 * r; d.r = .6; }
  float fine = texture(tWave, vP.xy / 34.).b - .5; c *= 1. + fine * mix(.16, .55, veg); c = season(c, veg);
  vec3 l = lit(c, n, shade(vP, n), d.r * d.r * .75 + d.r * .32); l += vec3(1., .58, .25) * (d.b * d.b * d.b * 1.25 + d.b * d.b * .25 + d.b * .05) * uNight * .5; o = vec4(film(air(l, vP)), 1.);
}`,
  d: /* glsl */ `in vec4 aPos; uniform vec2 uC; uniform float uEx; uniform mat4 uShM; void main() { gl_Position = uShM * vec4(aPos.xy * .05 + uC, aPos.z * .05 * uEx, 1.); gl_Position.z = max(gl_Position.z, -1.); }`,
};
export const HOUSE = {
  v: /* glsl */ `in vec4 aPos; in vec4 aN; in vec2 aUv; in vec4 aT; uniform vec2 uC; uniform float uUp, uSide, uEx; uniform sampler2D tDat; out vec3 vP, vN; out vec3 vUv; flat out vec4 vT; flat out float vId; out float vAo; out vec2 vG;
void main() { vec3 p = aPos.xyz * .05; { float e = uSide * .5 - max(abs(p.x), abs(p.y)), r = fract(aPos.w * .618); p.z -= (1. - uUp) * (24. + 46. * r) + (1. - smoothstep(0., 150. + 60. * r, e)) * 22.; } vP = vec3(p.xy + uC, p.z * uEx); vN = aN.xyz; float st = floor(aN.w * 127. + .5); vUv = vec3(aUv * .01, st); vT = aT; vId = aPos.w; vG = vec2(p.x / uSide + .5, .5 - p.y / uSide);
  float ao = textureLod(tDat, vec2((p.x + aN.x * 2.4) / uSide + .5, .5 - (p.y + aN.y * 2.4) / uSide), 1.).r; vAo = st > 13.5 ? (st > 14.5 ? ao : .95) : mix(ao * .8 + .04, 1., smoothstep(1., 17., aUv.y * .01)); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + GROUND + /* glsl */ `
in vec3 vP, vN; in vec3 vUv; flat in vec4 vT; flat in float vId; in float vAo; in vec2 vG; out vec4 o; uniform sampler2D tCol, tDat, tWave; uniform highp sampler2DArray tWall; uniform vec4 uHome, uSee; uniform vec2 uHov; uniform float uFrame;
const vec3 REF[8] = vec3[8](vec3(.72, .56, .29), vec3(.69, .53, .26), vec3(.76, .65, .45), vec3(.84, .77, .67), vec3(.81, .79, .74), vec3(.75, .75, .75), vec3(.72, .56, .29), vec3(.69, .57, .33));
void main() {
  if (uSee.w > .5 && abs(vId - uHome.x) > .5) { vec2 p = vP.xy - uSee.xy, e = normalize(uEye.xy - uSee.xy); float s = dot(p, e), k = abs(p.x * e.y - p.y * e.x); if (s > 2. && k < 13. + s * .24 && vP.z > uHome.y - 9. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))) + uFrame * .618034) > .13) discard; }
  vec3 n = normalize(vN), c, v = normalize(uEye - vP), tint = vT.rgb * vT.rgb, em = vec3(0.); float win = 0., st = vUv.z, sh = shade(vP, n), ao = vAo;
  if (st > 14.5) { c = texture(tCol, vG).rgb; float d = texture(tDat, vG).r; ao = d; c *= 1. + (texture(tWave, vP.xy / 17.).b - .5) * .22; }
  else if (st > 8.) { c = tint * (1. + (texture(tWave, vP.xy / 9.).b - .5) * .2); }
  else {
    vec4 s = texture(tWall, vec3(vUv.x / 12.8, -vUv.y / 13., st)); win = sat((1. - s.a) / .55); int k = int(st); c = s.rgb * mix(clamp(tint / REF[k], .45, 1.7), vec3(1.), win);
    vec2 cell = floor(vec2(vUv.x / 3.2, vUv.y / 3.25)); float h = hash(cell + vId * 1.37), h2 = hash(cell.yx + vId * 2.11); vec3 nn = normalize(n + vec3(h - .5, h2 - .5, (h + h2 - 1.) * .6) * .05), r = reflect(-v, nn); float fr = .06 + .94 * pow(1. - max(dot(n, v), 0.), 4.);
    c *= 1. - win * .45; em = win * (sky(vec3(r.xy, abs(r.z))) * fr * .8 * ao + uSunC * pow(max(dot(r, uSun), 0.), 700.) * 7. * sh); em += win * step(h, .27) * uNight * mix(vec3(1., .52, .19), vec3(1., .78, .50), h2) * (.16 + .62 * h2 * h2);
  }
  vec3 l = lit(c, n, sh, ao * .92 + .05) + em; float g = texture(tDat, vG).b; if (st < 14.5) l += c * vec3(1., .60, .27) * g * uNight * exp(-max(vUv.y, 0.) / 5.) * .8;
  if (abs(vId - uHome.x) < .5) { float in_ = step(uHome.y, vP.z) * step(vP.z, uHome.z) * step(st, 8.); vec3 w = lit(mix(vec3(.80, .84, .88), vec3(1., .72, .10), uHome.w) * mix(1., .55, win), n, max(sh, .3), 1.); l = mix(l * mix(.86, 1., in_), w + in_ * uHome.w * vec3(.5, .30, .02), in_ * .92); }
  if (abs(vId - uHov.x) < .5) l = mix(l, l * 1.25 + vec3(.05, .07, .09), uHov.y);
  o = vec4(film(air(l, vP)), 1.);
}`,
  d: /* glsl */ `in vec4 aPos; uniform vec2 uC; uniform float uUp, uEx, uSide; uniform mat4 uShM; void main() { vec3 p = aPos.xyz * .05; { float e = uSide * .5 - max(abs(p.x), abs(p.y)), r = fract(aPos.w * .618); p.z -= (1. - uUp) * (24. + 46. * r) + (1. - smoothstep(0., 150. + 60. * r, e)) * 22.; } gl_Position = uShM * vec4(p.xy + uC, p.z * uEx, 1.); gl_Position.z = max(gl_Position.z, -1.); }`,
};
const TREEP = /* glsl */ `in vec4 aI; uniform vec2 uC; uniform float uUp, uEx; vec3 at(out float s, out float k) { float r = floor(aI.w * .5) * .02; k = aI.w - floor(aI.w * .5) * 2.; s = r; float a = fract(aI.x * .137) * 6.283; vec3 q = position; q.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xy; return vec3(aI.xy * .05 + uC + q.xy * r, (aI.z * .05 + (q.z * .92 + .95) * r * uUp - .3) * uEx); }`;
export const TREE = {
  v: TREEP + /* glsl */ `out vec3 vP, vN; out float vK; void main() { float s, k; vP = at(s, k); vN = position; vK = fract(aI.x * .071 + aI.y * .013); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + GROUND + /* glsl */ `in vec3 vP, vN; in float vK; out vec4 o; uniform sampler2D tWave; void main() { vec3 n = normalize(vN); vec3 w = texture(tWave, vP.xy / 5.3 + vP.z * .13).rgb - .5; n = normalize(n + w.rgb * .8); vec3 c = mix(vec3(.045, .085, .025), vec3(.105, .135, .045), vK) * (1. + w.b * .9); o = vec4(film(air(lit(c, n, shade(vP, n) * .85 + .1 * step(0., dot(n, uSun)), .45 + .55 * sat(vN.z * .7 + .5)), vP)), 1.); }`,
  d: TREEP + /* glsl */ `uniform mat4 uShM; void main() { float s, k; gl_Position = uShM * vec4(at(s, k), 1.); gl_Position.z = max(gl_Position.z, -1.); }`,
};
export const BOAT = {
  v: /* glsl */ `in vec4 aI; in vec3 aC; uniform vec2 uC; out vec3 vP, vN, vC; void main() { float a = aI.z * .001, k = mod(aI.w, 4.), L = floor(aI.w * .25) * .05; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); vec3 q = position * vec3(L, L * mix(1., .85, step(1.5, k)), L); if (aC.z < -.5) q.z *= step(.5, k) * step(k, 1.5); vP = vec3(aI.xy * .05 + uC + m * q.xy, q.z + .05); vN = vec3(m * normal.xy, normal.z);
  float h = fract(aI.x * .217 + aI.y * .131); vec3 hull = k > 1.5 ? mix(vec3(.03, .20, .52), vec3(.02, .33, .35), step(.6, h)) : mix(vec3(.86, .87, .87), vec3(.05, .09, .19), step(.86, h)); vec3 band = k > 1.5 ? mix(vec3(.85, .55, .04), vec3(.62, .05, .04), step(.5, h)) : mix(vec3(.05, .13, .32), vec3(.55, .56, .57), step(.45, h)); vC = aC.z < -.5 ? vec3(.75) : aC.x < .5 ? hull : aC.x < 1.5 ? band : aC.x < 2.5 ? vec3(.52, .36, .19) : vec3(.88); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  f: HEAD + SHADOW + GROUND + /* glsl */ `in vec3 vP, vN, vC; out vec4 o; void main() { vec3 n = normalize(vN); o = vec4(film(air(lit(vC, n, shade(vP, n), .9), vP)), 1.); }`,
};
