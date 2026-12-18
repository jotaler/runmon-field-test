// 달리기 판정: GPS 점을 하나씩 넣으면 진행 상황을 계산한다
import { build, near, segD, Geom, LatLng, XY } from './geo';

export type Mode = 'seoul' | 'local' | 'sim';
export type Fix = { lat: number; lng: number; acc: number; t: number };

export class Judge {
  g: Geom;
  t0: number | null = null;
  last: { xy: XY; t: number } | null = null;
  sm: XY | null = null; // 거리 계산용으로 흔들림을 줄인 위치
  dist = 0;
  passed = new Set<number>();
  off = 0;
  along = 0;
  complete = false;
  trail: LatLng[] = [];
  waiting = '';
  readonly rad: number;
  readonly need: number;

  constructor(public path: LatLng[], public mode: Mode) {
    this.g = build(path);
    this.rad = mode === 'local' ? 45 : 32;
    this.need = mode === 'local' ? 0.75 : 0.85;
  }

  get needCount() { return Math.ceil(this.g.cps.length * this.need); }
  get offLimit() { return this.mode === 'local' ? 90 : 60; }

  feed(f: Fix) {
    if (this.complete || f.acc > 50) return;
    const ll: LatLng = [f.lat, f.lng], xy = this.g.P(ll);
    if (this.t0 == null) {
      // 출발점 근처에 와야 기록 시작
      if (this.mode !== 'sim' && Math.hypot(xy[0], xy[1]) > Math.max(60, this.rad * 1.5)) {
        this.waiting = '출발점으로 가면 기록이 시작돼요';
        return;
      }
      this.waiting = '';
      this.t0 = f.t; this.last = { xy, t: f.t }; this.sm = xy; this.trail.push(ll);
      return;
    }
    const pv = this.last!.xy, dd = Math.hypot(xy[0] - pv[0], xy[1] - pv[1]), dt = (f.t - this.last!.t) / 1000;
    if (dt > 0 && dd / dt > 9) return; // 순간 튐
    if (dd < 3 && dt < 10) return;
    // GPS 흔들림이 거리로 쌓이지 않게 위치를 부드럽게 한 뒤 거리를 잰다
    const sm = this.sm!, k = f.acc <= 10 ? 0.6 : 0.4, nx: XY = [sm[0] + (xy[0] - sm[0]) * k, sm[1] + (xy[1] - sm[1]) * k];
    this.dist += Math.hypot(nx[0] - sm[0], nx[1] - sm[1]); this.sm = nx;
    this.last = { xy, t: f.t }; this.trail.push(ll);
    const { off, along } = near(this.g, xy);
    this.off = off; this.along = along;
    const rr = Math.max(this.rad, Math.min(50, f.acc));
    this.g.cps.forEach((cp, i) => { if (!this.passed.has(i) && segD(cp.xy, pv, xy) < rr) this.passed.add(i); });
    if (this.passed.size >= this.needCount && Math.hypot(xy[0], xy[1]) < Math.max(40, this.rad) && this.dist > this.g.L * 0.6) this.complete = true;
  }

  get elapsed() { return this.t0 != null && this.last ? (this.last.t - this.t0) / 1000 : 0; }
}
