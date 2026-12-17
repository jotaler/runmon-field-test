import raw from '../data/courses.json';
import type { LatLng } from './geo';

export type Course = {
  id: string; name: string; area: string; gu: string; mon: string; type: string;
  km: number; diff: string; items: string[]; no: number; rar: number; lore: string;
  path: LatLng[]; pen: number[] | null;
};
export const COURSES = raw as unknown as Course[];
export const byId = (id: string) => COURSES.find((c) => c.id === id);
export const MULT: Record<string, number> = { 입문: 1, 쉬움: 1, 보통: 1.15, 어려움: 1.3 };
