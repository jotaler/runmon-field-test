// 내 도감·기록 저장 (기기 안). 서버 동기화는 다음 단계에서 Supabase로 붙인다
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { MULT, Course } from './courses';
import type { LatLng } from './geo';
import type { Mode } from './judge';

export type Mon = { exp: number; comp: number; best: number | null; first: string; shiny: boolean };
export type Run = { id: number; course: string; mode: Mode; date: string; dur: number; dist: number; complete: boolean; cps: string; gain?: number };
export type Active = { course: string; mode: Mode; path: LatLng[]; startedAt: number };
export type State = { mons: Record<string, Mon>; runs: Run[]; items: Record<string, number>; active: Active | null };

const KEY = 'runmon.state.v1';
let S: State = { mons: {}, runs: [], items: {}, active: null };
let ready = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const loadState = async () => {
  try { const t = await AsyncStorage.getItem(KEY); if (t) S = { ...S, ...JSON.parse(t) }; } catch {}
  ready = true; emit();
};
const persist = () => AsyncStorage.setItem(KEY, JSON.stringify(S)).catch(() => {});
export const update = (f: (s: State) => void) => { S = structuredClone(S); f(S); persist(); emit(); };
export const getState = () => S;
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => S);
export const isReady = () => ready;

export const levelOf = (exp: number) => 1 + Math.floor(Math.sqrt(exp / 40));
export const lvFrac = (exp: number) => { const l = levelOf(exp), a = 40 * (l - 1) ** 2, b = 40 * l ** 2; return (exp - a) / (b - a); };
export const stageOf = (m?: Mon) => (!m ? 1 : m.comp >= 10 || levelOf(m.exp) >= 12 ? 3 : m.comp >= 3 || levelOf(m.exp) >= 5 ? 2 : 1);
export const STAGE = ['아기', '성장', '완전체'];
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

export type Outcome = { ok: boolean; first?: boolean; pb?: boolean; gain?: number; why?: string[]; lvUp?: boolean; evo?: boolean; shiny?: boolean; items?: string[]; run: Run };

/** 달리기 끝: 완주면 몬스터 획득·경험치, 아니면 기록만 */
export function settle(c: Course, mode: Mode, ok: boolean, dur: number, dist: number, cps: string): Outcome {
  const run: Run = { id: Date.now(), course: c.id, mode, date: today(), dur: Math.round(dur), dist: Math.round(dist), complete: ok, cps };
  let out: Outcome = { ok, run };
  update((s) => {
    s.active = null;
    if (ok) {
      const m = s.mons[c.id] || (s.mons[c.id] = { exp: 0, comp: 0, best: null, first: today(), shiny: false });
      const first = m.comp === 0, pb = !first && m.best != null && dur < m.best, st0 = stageOf(m), lv0 = levelOf(m.exp);
      let gain = Math.round(100 * (MULT[c.diff] || 1));
      const why = [`완주 +${gain}`];
      if (pb) { gain += 20; why.push('최고 기록 +20'); }
      if (mode !== 'seoul') { gain = Math.round(gain / 2); why.push(mode === 'sim' ? '가상 ½' : '내 동네 ½'); }
      m.exp += gain; m.comp++;
      if (m.best == null || dur < m.best) m.best = Math.round(dur);
      const shiny = !m.shiny && Math.random() < (first ? 0.02 : pb ? 0.1 : 0);
      if (shiny) m.shiny = true;
      const items = mode === 'sim' ? [] : c.items.slice(0, first ? 3 : 1);
      items.forEach((k) => (s.items[k] = (s.items[k] || 0) + 1));
      run.gain = gain;
      out = { ok, run, first, pb, gain, why, lvUp: levelOf(m.exp) > lv0, evo: stageOf(m) > st0, shiny, items };
    }
    s.runs.unshift(run);
    if (s.runs.length > 300) s.runs.length = 300;
  });
  return out;
}
