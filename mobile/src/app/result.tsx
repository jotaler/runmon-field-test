// 결과: 완주하면 실루엣이 빛나며 도감에 흡수되는 연출 + 효과음
import { useAudioPlayer } from 'expo-audio';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sprite } from '../components/Sprite';
import { Btn, C, Mut, Panel } from '../components/ui';
import { byId } from '../lib/courses';
import { fmtP, fmtT } from '../lib/geo';
import { lastOutcome } from '../lib/last';
import { levelOf, STAGE, stageOf, useStore } from '../lib/store';

export default function Result() {
  const o = lastOutcome;
  const S = useStore();
  const c = o && byId(o.run.course);
  const player = useAudioPlayer(require('../../assets/sfx/capture.wav'));
  const scale = useRef(new Animated.Value(0.2)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const [revealed, setRevealed] = useState(!o?.ok);

  useEffect(() => {
    if (!o?.ok) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.15, duration: 900, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
      Animated.timing(flash, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start(() => {
      setRevealed(true);
      player.seekTo(0); player.play();
      Animated.parallel([
        Animated.timing(flash, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!o || !c) return <View style={{ padding: 16 }}><Btn title="처음으로" onPress={() => router.replace('/')} /></View>;
  const m = S.mons[c.id];
  const r = o.run;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Panel style={{ alignItems: 'center', gap: 8, paddingVertical: 24, backgroundColor: '#120C2A' }}>
        <Text style={st.big}>{o.ok ? (o.first ? `${c.mon} 획득!` : `${c.mon} 레벨업!`) : '완주하지 못했어요'}</Text>
        <Animated.View style={{ transform: [{ scale }] }}>
          <Sprite no={c.no} stage={stageOf(m)} size={192} locked={!revealed || !m} />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFBEB', opacity: flash, borderRadius: 96 }]} />
        </Animated.View>
        {o.ok && m ? <Mut>Lv.{levelOf(m.exp)} {STAGE[stageOf(m) - 1]}{o.shiny ? ' · 별빛 개체!' : ''}{o.evo ? ' · 진화했어요!' : ''}</Mut> : <Mut>체크포인트 {r.cps} · 다시 도전해 보세요</Mut>}
      </Panel>
      <Panel style={{ flexDirection: 'row' }}>
        <Cell v={fmtT(r.dur)} l="시간" /><Cell v={(r.dist / 1000).toFixed(2)} l="km" /><Cell v={fmtP(r.dur, r.dist)} l="페이스" />
      </Panel>
      {o.ok ? (
        <Panel style={{ gap: 4 }}>
          <Text style={st.h}>경험치 +{o.gain}</Text>
          <Mut>{o.why?.join(' · ')}</Mut>
          {o.items?.length ? <Mut>받은 아이템: {o.items.join(', ')}</Mut> : null}
        </Panel>
      ) : null}
      <Btn title="코스 목록으로" onPress={() => router.replace('/')} />
      <Btn title="도감 보기" kind="ghost" onPress={() => router.replace('/dex')} />
    </ScrollView>
  );
}
const Cell = ({ v, l }: { v: string; l: string }) => <View style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{v}</Text><Mut>{l}</Mut></View>;
const st = StyleSheet.create({ big: { color: C.gold, fontSize: 24, fontWeight: '900' }, h: { color: C.text, fontSize: 17, fontWeight: '800' } });
