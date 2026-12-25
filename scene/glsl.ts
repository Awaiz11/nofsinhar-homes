/* pieces every material shares */
export const HEAD = /* glsl */ `
uniform vec3 uSun, uSunC, uZen, uHor, uGlow, uAmb, uEye; uniform float uExp, uHaze, uNight;
#define sat(x) clamp(x, 0., 1.)
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 horizon(vec3 d) { vec2 h = normalize(d.xy + 1e-6), s = normalize(uSun.xy + 1e-6); float g = max(.5 + .5 * dot(h, s), 0.); return uHor + uGlow * (pow(g, 6.) * .55 + pow(g, 40.) * .5); }
vec3 sky(vec3 d) { float h = max(d.z, 0.), k = 1. - exp(-h * 3.6); vec3 c = mix(horizon(d), uZen, k); float s = max(dot(d, uSun), 0.); return c + (uSunC * .12 + uGlow * .4) * (pow(s, 24.) * .5 + pow(s, 220.)); }
vec3 air(vec3 c, vec3 p) { vec3 d = p - uEye; float l = length(d); return mix(c, horizon(d / l), 1. - exp(-pow(l / uHaze, 1.5))); }
vec3 film(vec3 c) { c *= uExp; float p = max(c.r, max(c.g, c.b)), k = .62; if (p > k) { float n = 1. - (1. - k) * (1. - k) / (p + 1. - 2. * k); c = mix(c * n / p, vec3(n), 1. - 1. / (.18 * (p - n) + 1.)); } return mix(c * 12.92, 1.055 * pow(max(c, vec3(0)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow uSh; uniform mat4 uShM; uniform vec4 uShK;
float shade(vec3 p, vec3 n) {
  float nl = dot(n, uSun); if (uShK.z < .02) return .5;
  vec4 q = uShM * vec4(p + n * uShK.y * (1.35 - sat(nl)), 1.); vec3 c = q.xyz * .5 + .5; if (c.x < .002 || c.y < .002 || c.x > .998 || c.y > .998) return 1.;
  float a = uShK.w, s = sin(a) * uShK.x, k = cos(a) * uShK.x; c.z = min(c.z, .9999);
  return (texture(uSh, c + vec3(k, s, 0.) * .5) + texture(uSh, c + vec3(-s, k, 0.) * .9) + texture(uSh, c - vec3(k, s, 0.) * 1.2) + texture(uSh, c - vec3(-s, k, 0.) * 1.5)) * .25 * uShK.z + .5 * (1. - uShK.z);
}`;
