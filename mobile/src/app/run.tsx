import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CourseMap } from '../components/CourseMap';
import { Btn, C, Mut } from '../components/ui';
import { byId } from '../lib/courses';
import { at, fmtP, fmtT, LatLng, unproj } from '../lib/geo';
import { Fix, Judge } from '../lib/judge';
import { setLastOutcome } from '../lib/last';
import { settle, useStore } from '../lib/store';
import { onFixes, savedFixes, stopTracking } from '../lib/tracker';

const SIM_X = 20; // 가상 달리기 배속

export default function RunScreen() {
  const S = useStore();
  const a = S.active;
  const c = a && byId(a.course);
  const J = useRef<Judge | null>(null);
  const [, tick] = useState(0);
  const [me, setMe] = useState<LatLng | null>(null);
  const [acc, setAcc] = useState<number | null>(null);
  const done = useRef(false);

  async function finish(ok: boolean) {
    if (done.current || !J.current || !c || !a) return;
    done.current = true;
    await stopTracking();
    const j = J.current;
    if (ok) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLastOutcome(settle(c, a.mode, ok, j.elapsed, j.dist, `${j.passed.size}/${j.g.cps.length}`));
    router.replace('/result');
  }

  useEffect(() => {
    if (!a) return;
    const j = (J.current = new Judge(a.path, a.mode));
    const take = (fx: Fix[]) => {
      if (done.current) return;
      const n0 = j.passed.size;
      fx.forEach((f) => j.feed(f));
      const f = fx[fx.length - 1];
      if (f) { setMe([f.lat, f.lng]); setAcc(f.acc); }
      if (j.passed.size > n0) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      tick((x) => x + 1);
      if (j.complete) finish(true);
    };
    let stop = () => {};
    if (a.mode === 'sim') {
      const U = unproj(a.path[0]);
      let d = -10, t = Date.now();
      const h = setInterval(() => {
        const fx: Fix[] = [];
        for (let k = 0; k < 4; k++) {
          t += (250 * SIM_X) / 4; d += (3.1 * 0.25 * SIM_X) / 4;
          const p = at(j.g.xy, j.g.cum, Math.min(Math.max(d, 0), j.g.L));
          const ll = U([p[0] + (Math.random() - 0.5) * 6, p[1] + (Math.random() - 0.5) * 6]);
          fx.push({ lat: ll[0], lng: ll[1], acc: 8, t });
        }
        take(fx);
        if (d > j.g.L + 60) finish(false);
      }, 250);
      stop = () => clearInterval(h);
    } else {
      // 앱이 꺼졌다 켜진 경우: 저장된 점부터 다시 계산
      savedFixes().then((fx) => take(fx));
      stop = onFixes(take);
    }
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    const clock = setInterval(() => tick((x) => x + 1), 1000);
    return () => { stop(); back.remove(); clearInterval(clock); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a?.startedAt]);

  if (!a || !c) return <View style={{ padding: 16 }}><Mut>달리는 중인 코스가 없어요.</Mut><Btn title="처음으로" onPress={() => router.replace('/')} /></View>;
  const j = J.current;
  const n = j?.g.cps.length ?? 0, k = j?.passed.size ?? 0;
  const live = j?.t0 != null ? (a.mode === 'sim' ? j.elapsed : (Date.now() - j.t0) / 1000) : 0;
  const offCourse = j && j.t0 != null && j.off > j.offLimit;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={st.h}>{c.name}{a.mode === 'local' ? ' · 내 동네' : a.mode === 'sim' ? ' · 가상' : ''}</Text>
        <Text style={{ color: C.mut }}>{a.mode === 'sim' ? `${SIM_X}배속` : acc == null ? 'GPS 대기' : acc <= 20 ? 'GPS 좋음' : acc <= 40 ? 'GPS 보통' : `GPS 약함 ${Math.round(acc)}m`}</Text>
      </View>
      {offCourse ? <Text style={st.warn}>코스에서 벗어났어요. 주황 선 쪽으로 돌아가 주세요.</Text> : null}
      <CourseMap path={a.path} trail={j?.trail} me={me} height={320} />
      <View style={st.stats}>
        <Stat v={fmtT(live)} l="시간" />
        <Stat v={((j?.dist ?? 0) / 1000).toFixed(2)} l="km" />
        <Stat v={j ? fmtP(j.elapsed, j.dist) : '-'} l="평균 페이스" />
      </View>
      <View style={st.bar}><View style={[st.fill, { width: `${n ? (k / n) * 100 : 0}%` }]} /></View>
      <Mut>{j?.waiting || `체크포인트 ${k}/${n} · ${j?.needCount ?? 0}개 이상 지나고 출발점으로 돌아오면 완주`}</Mut>
      <Btn title="그만 달리기" kind="red" onPress={() => Alert.alert('달리기를 끝낼까요?', '완주 전에 끝내면 몬스터를 얻지 못해요.', [{ text: '계속 달리기' }, { text: '끝내기', style: 'destructive', onPress: () => finish(false) }])} />
    </ScrollView>
  );
}
const Stat = ({ v, l }: { v: string; l: string }) => (
  <View style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: C.text, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{v}</Text><Text style={{ color: C.mut }}>{l}</Text></View>
);
const st = StyleSheet.create({
  h: { color: C.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  warn: { backgroundColor: '#7F1D1D', color: '#fff', padding: 10, borderRadius: 10, fontWeight: '700' },
  stats: { flexDirection: 'row', backgroundColor: C.panel, borderRadius: 14, paddingVertical: 12 },
  bar: { height: 12, backgroundColor: C.panel, borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  fill: { height: '100%', backgroundColor: C.green },
});
