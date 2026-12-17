import type { Outcome } from './store';
// 결과 화면으로 넘길 마지막 달리기 결과 (화면 간 전달용)
export let lastOutcome: Outcome | null = null;
export const setLastOutcome = (o: Outcome) => { lastOutcome = o; };
