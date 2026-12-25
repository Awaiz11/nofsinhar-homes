import * as T from 'three';
import { toward, type Sun } from '@/lib/sun';

/* What the sky does as the sun climbs. Every row: height of the sun, sunlight, sky overhead, sky at the horizon, glow around the sun, light in the shade, exposure */
type V = [number, number, number];
const K: [number, V, V, V, V, V, number][] = [
  [-18, [0, 0, 0], [0.004, 0.007, 0.017], [0.009, 0.014, 0.027], [0, 0, 0], [0.012, 0.018, 0.036], 3.0],
  [-9, [0, 0, 0], [0.009, 0.017, 0.043], [0.034, 0.042, 0.07], [0.07, 0.04, 0.03], [0.022, 0.032, 0.06], 2.7],
  [-4, [0, 0, 0], [0.032, 0.057, 0.13], [0.17, 0.15, 0.19], [0.42, 0.18, 0.08], [0.062, 0.08, 0.14], 2.0],
  [-1, [0.1, 0.03, 0.01], [0.07, 0.12, 0.24], [0.38, 0.31, 0.33], [0.95, 0.42, 0.16], [0.14, 0.155, 0.23], 1.5],
  [1.5, [1.25, 0.58, 0.24], [0.11, 0.19, 0.37], [0.53, 0.45, 0.45], [1.2, 0.62, 0.26], [0.2, 0.22, 0.31], 1.28],
  [5, [2.25, 1.42, 0.8], [0.14, 0.26, 0.5], [0.62, 0.59, 0.6], [1.0, 0.68, 0.38], [0.26, 0.31, 0.42], 1.1],
  [12, [2.9, 2.22, 1.56], [0.15, 0.31, 0.61], [0.66, 0.7, 0.76], [0.75, 0.64, 0.48], [0.31, 0.39, 0.54], 0.98],
  [25, [3.2, 2.76, 2.22], [0.14, 0.33, 0.69], [0.62, 0.74, 0.86], [0.55, 0.55, 0.48], [0.35, 0.46, 0.65], 0.82],
  [50, [3.35, 3.02, 2.6], [0.12, 0.31, 0.7], [0.58, 0.73, 0.88], [0.4, 0.45, 0.45], [0.37, 0.5, 0.71], 0.7],
];
export type Sky = { sun: T.Vector3; sunC: T.Vector3; zen: T.Vector3; hor: T.Vector3; glow: T.Vector3; amb: T.Vector3; exp: number; night: number };
export const newSky = (): Sky => ({ sun: new T.Vector3(0, 0, 1), sunC: new T.Vector3(), zen: new T.Vector3(), hor: new T.Vector3(), glow: new T.Vector3(), amb: new T.Vector3(), exp: 1, night: 0 });
export function setSky(o: Sky, s: Sun) {
  let i = 0; while (i < K.length - 2 && s.el > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], t = Math.min(1, Math.max(0, (s.el - a[0]) / (b[0] - a[0]))), m = (v: T.Vector3, k: 1 | 2 | 3 | 4 | 5) => v.set(a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t, a[k][2] + (b[k][2] - a[k][2]) * t);
  m(o.sunC, 1); m(o.zen, 2); m(o.hor, 3); m(o.glow, 4); m(o.amb, 5); o.exp = a[6] + (b[6] - a[6]) * t; o.sun.set(...toward(s)); o.night = 1 - Math.min(1, Math.max(0, (s.el + 5) / 5.5));
}
