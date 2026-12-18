// 좌표 계산: 필드 테스트 웹앱(app.js)의 판정 로직을 옮긴 것
export type LatLng = [number, number];
export type XY = [number, number];

const R0 = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function hav(a: LatLng, b: LatLng) {
  const dl = rad(b[0] - a[0]), dn = rad(b[1] - a[1]);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dn / 2) ** 2;
  return 2 * R0 * Math.asin(Math.sqrt(h));
}
export const proj = (o: LatLng) => {
  const k = Math.cos(rad(o[0]));
  return (p: LatLng): XY => [rad(p[1] - o[1]) * R0 * k, rad(p[0] - o[0]) * R0];
};
export const unproj = (o: LatLng) => {
  const k = Math.cos(rad(o[0]));
  return (xy: XY): LatLng => [o[0] + (xy[1] / R0) * (180 / Math.PI), o[1] + (xy[0] / (R0 * k)) * (180 / Math.PI)];
};

export type Geom = { P: (p: LatLng) => XY; xy: XY[]; cum: number[]; L: number; cps: { d: number; xy: XY }[] };

export function at(xy: XY[], cum: number[], d: number): XY {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return [xy[i - 1][0] + (xy[i][0] - xy[i - 1][0]) * t, xy[i - 1][1] + (xy[i][1] - xy[i - 1][1]) * t];
}

/** 누적 거리와 체크포인트(약 200m마다, 최소 8개) */
export function build(path: LatLng[]): Geom {
  const P = proj(path[0]), xy = path.map(P), cum = [0];
  for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
  const L = cum[cum.length - 1], n = Math.max(8, Math.round(L / 200)), cps = [];
  for (let k = 1; k <= n; k++) { const d = (L * k) / n; cps.push({ d, xy: at(xy, cum, d) }); }
  return { P, xy, cum, L, cps };
}

/** 코스에서 얼마나 벗어났는지, 코스 몇 m 지점인지 */
export function near(g: Geom, p: XY) {
  let best = 1e9, along = 0;
  for (let i = 1; i < g.xy.length; i++) {
    const a = g.xy[i - 1], b = g.xy[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
    let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
    if (d < best) { best = d; along = g.cum[i - 1] + Math.sqrt(l2) * t; }
  }
  return { off: best, along };
}

export function segD(p: XY, a: XY, b: XY) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
}

/** 코스 모양을 내 위치로 옮기고 km 길이로 줄인다 (내 동네 연습) */
export function localPath(path: LatLng[], here: LatLng, km: number): LatLng[] {
  const g = build(path), s = (km * 1000) / g.L, U = unproj(here);
  return g.xy.map((p) => U([p[0] * s, p[1] * s]));
}

export function bounds(path: LatLng[]): [number, number, number, number] {
  const la = path.map((p) => p[0]), ln = path.map((p) => p[1]);
  return [Math.min(...ln), Math.min(...la), Math.max(...ln), Math.max(...la)];
}

export const fmtT = (s: number) => {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
};
export const fmtP = (sec: number, m: number) => {
  if (m < 50) return '-';
  const p = sec / (m / 1000);
  return Math.floor(p / 60) + "'" + String(Math.round(p % 60)).padStart(2, '0') + '"';
};
