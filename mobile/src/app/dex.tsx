import { router } from 'expo-router';
import { FlatList, Pressable, Text } from 'react-native';
import { Sprite } from '../components/Sprite';
import { C, Mut } from '../components/ui';
import { COURSES } from '../lib/courses';
import { levelOf, stageOf, useStore } from '../lib/store';

export default function Dex() {
  const S = useStore();
  return (
    <FlatList
      data={COURSES} numColumns={3} keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 12, gap: 8 }} columnWrapperStyle={{ gap: 8 }}
      ListHeaderComponent={<Mut>{Object.keys(S.mons).length}/{COURSES.length}종 · 같은 코스를 여러 번 달리면 레벨이 오르고 진화해요</Mut>}
      renderItem={({ item: c, index }) => {
        const m = S.mons[c.id];
        return (
          <Pressable accessibilityRole="button" accessibilityLabel={m ? c.mon : '미발견 몬스터'} onPress={() => router.push(`/course/${c.id}`)}
            style={{ flex: 1 / 3, alignItems: 'center', backgroundColor: C.panel, borderRadius: 12, padding: 8, borderWidth: 1, borderColor: m?.shiny ? C.gold : C.line }}>
            <Text style={{ color: C.mut, fontSize: 11, alignSelf: 'flex-start' }}>No.{String(index + 1).padStart(3, '0')}</Text>
            <Sprite no={c.no} stage={stageOf(m)} size={80} locked={!m} />
            <Text style={{ color: m ? C.text : C.mut, fontWeight: '700' }} numberOfLines={1}>{m ? c.mon : '???'}</Text>
            <Text style={{ color: C.mut, fontSize: 12 }}>{m ? `Lv.${levelOf(m.exp)}` : c.gu}</Text>
          </Pressable>
        );
      }}
    />
  );
}
