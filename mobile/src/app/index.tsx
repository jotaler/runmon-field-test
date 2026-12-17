import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Sprite } from '../components/Sprite';
import { Btn, C, Mut, Panel } from '../components/ui';
import { COURSES, byId } from '../lib/courses';
import { levelOf, stageOf, useStore } from '../lib/store';

export default function Home() {
  const S = useStore();
  const got = Object.keys(S.mons).length;
  const act = S.active && byId(S.active.course);
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={COURSES}
      keyExtractor={(c) => c.id}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          {act ? (
            <Panel style={{ borderColor: C.gold }}>
              <Text style={st.h}>달리던 기록이 있어요</Text>
              <Mut>{act.name} · 이어서 기록하거나 끝낼 수 있어요</Mut>
              <Btn title="이어 달리기" onPress={() => router.push('/run')} style={{ marginTop: 10 }} />
            </Panel>
          ) : null}
          <Panel style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={st.h}>도감 {got}/{COURSES.length}</Text>
              <Mut>코스를 완주하면 몬스터를 잡아요</Mut>
            </View>
            <Btn title="도감 보기" kind="ghost" onPress={() => router.push('/dex')} />
          </Panel>
          <Text style={[st.h, { marginTop: 6 }]}>서울 코스</Text>
        </View>
      }
      renderItem={({ item: c }) => {
        const m = S.mons[c.id];
        return (
          <Pressable accessibilityRole="button" accessibilityLabel={`${c.name} ${c.km}킬로미터`} onPress={() => router.push(`/course/${c.id}`)}
            style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
            <Sprite no={c.no} stage={stageOf(m)} size={64} locked={!m} />
            <View style={{ flex: 1 }}>
              <Text style={st.name}>{c.name}</Text>
              <Mut>{c.area} · {c.km.toFixed(1)}km · {c.diff}</Mut>
              <Text style={{ color: m ? C.green : C.mut, fontSize: 13, marginTop: 2 }}>{m ? `${c.mon} Lv.${levelOf(m.exp)} · 완주 ${m.comp}번` : '??? 아직 못 만났어요'}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
const st = StyleSheet.create({
  h: { color: C.text, fontSize: 18, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.panel, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: C.line },
  name: { color: C.text, fontSize: 16, fontWeight: '700' },
});
