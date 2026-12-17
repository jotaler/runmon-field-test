import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CourseMap } from '../../components/CourseMap';
import { Sprite } from '../../components/Sprite';
import { Btn, C, Mut, Panel } from '../../components/ui';
import { byId } from '../../lib/courses';
import { hav, LatLng, localPath } from '../../lib/geo';
import type { Mode } from '../../lib/judge';
import { levelOf, lvFrac, STAGE, stageOf, update, useStore } from '../../lib/store';
import { askPermission, startTracking } from '../../lib/tracker';

export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = byId(id)!;
  const S = useStore();
  const m = S.mons[c.id];
  const [km, setKm] = useState(2);
  const [busy, setBusy] = useState(false);

  async function go(mode: Mode) {
    if (S.active) return Alert.alert('이미 달리는 중이에요', '먼저 지금 달리기를 끝내 주세요.');
    let path: LatLng[] = c.path;
    if (mode !== 'sim') {
      setBusy(true);
      try {
        const err = await askPermission();
        if (err) return Alert.alert('위치를 쓸 수 없어요', err);
        const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const here: LatLng = [p.coords.latitude, p.coords.longitude];
        if (mode === 'local') path = localPath(c.path, here, km);
        else if (hav(here, c.path[0]) > 300) return Alert.alert('출발점에서 멀어요', `지금 출발점에서 ${(hav(here, c.path[0]) / 1000).toFixed(1)}km 떨어져 있어요. 출발점(초록 점)으로 가거나 '내 동네에서 달리기'를 써 주세요.`);
        await startTracking();
      } catch (e) {
        return Alert.alert('GPS를 시작하지 못했어요', String(e));
      } finally { setBusy(false); }
    }
    update((s) => { s.active = { course: c.id, mode, path, startedAt: Date.now() }; });
    router.replace('/run');
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Stack.Screen options={{ title: c.name }} />
      <CourseMap path={c.path} />
      <Panel style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Sprite no={c.no} stage={stageOf(m)} size={96} locked={!m} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={st.h}>{m ? c.mon : '???'}</Text>
          <Mut>{c.type} 타입 · {c.km.toFixed(1)}km · {c.diff}</Mut>
          {m ? <Mut>Lv.{levelOf(m.exp)} {STAGE[stageOf(m) - 1]} · 다음 레벨까지 {Math.round((1 - lvFrac(m.exp)) * 100)}%</Mut> : <Mut>완주하면 정체가 밝혀져요</Mut>}
        </View>
      </Panel>
      {m ? <Mut>{c.lore}</Mut> : null}
      <Panel style={{ gap: 10 }}>
        <Text style={st.h}>서울에서 달리기</Text>
        <Mut>출발점(초록 점) 근처에서 시작하세요. 화면을 꺼도 알림이 떠 있는 동안 계속 기록돼요.</Mut>
        <Btn title={busy ? '위치 찾는 중…' : '출발하기'} disabled={busy} onPress={() => go('seoul')} />
      </Panel>
      <Panel style={{ gap: 10 }}>
        <Text style={st.h}>내 동네에서 달리기</Text>
        <Mut>코스 모양을 지금 내 위치로 옮겨서 줄여요. 경험치는 절반이에요. 길이 아닌 곳을 지나면 근처 길로 돌아 주세요.</Mut>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[1, 2, 3].map((k) => <Btn key={k} title={`${k}km`} kind={km === k ? 'gold' : 'ghost'} style={{ flex: 1 }} onPress={() => setKm(k)} />)}
        </View>
        <Btn title="내 동네에서 출발" kind="ghost" disabled={busy} onPress={() => go('local')} />
      </Panel>
      <Btn title="가상 달리기 (테스트용)" kind="ghost" onPress={() => go('sim')} />
    </ScrollView>
  );
}
const st = StyleSheet.create({ h: { color: C.text, fontSize: 18, fontWeight: '800' } });
