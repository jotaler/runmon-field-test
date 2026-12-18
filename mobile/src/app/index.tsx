// 런몬 앱 화면 = 웹 앱(jotaler.github.io/runmon-field-test)을 그대로 띄우고 GPS·음성·진동만 앱이 맡는다
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { BRIDGE_JS } from '../lib/bridge';
import type { Fix } from '../lib/judge';
import { askPermission, onFixes, startTracking, stopTracking } from '../lib/tracker';

// react-native-webview 14의 타입 선언이 RN 0.88 타입과 맞지 않아 컴포넌트만 느슨하게 쓴다
const WV = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebView> }>;
const APP_URL = 'https://jotaler.github.io/runmon-field-test/';

export default function Home() {
  const web = useRef<WebView>(null);
  const canBack = useRef(false);
  const watches = useRef(new Map<number, boolean>()); // id → 달리기용인지
  const plain = useRef<Location.LocationSubscription | null>(null);
  const running = useRef(false);
  const [failed, setFailed] = useState(false);

  const send = (fx: Fix[]) => web.current?.injectJavaScript(`window.__rmPos && window.__rmPos(${JSON.stringify(fx)}); true;`);
  const fail = (msg: string) => web.current?.injectJavaScript(`window.__rmErr && window.__rmErr(1, ${JSON.stringify(msg)}); true;`);

  // 켜져 있는 watch에 맞춰 위치 기록 방식을 고른다
  async function sync() {
    const ws = [...watches.current.values()];
    const wantRun = ws.some((r) => r), wantPlain = ws.length > 0 && !wantRun;
    if (wantRun && !running.current) {
      const err = await askPermission();
      if (err) return fail(err);
      running.current = true;
      try { await startTracking(); } catch (e) { running.current = false; return fail(String(e)); }
    } else if (!wantRun && running.current) { running.current = false; await stopTracking(); }
    if (wantPlain && !plain.current) {
      const err = await askPermission();
      if (err) return fail(err);
      plain.current = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 0 },
        (l) => send([{ lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy ?? 99, t: l.timestamp }]));
    } else if (!wantPlain && plain.current) { plain.current.remove(); plain.current = null; }
  }

  useEffect(() => {
    stopTracking(); // 지난번에 남은 기록 서비스 정리
    const off = onFixes((fx) => { if (running.current) send(fx); });
    const back = BackHandler.addEventListener('hardwareBackPress', () => { if (canBack.current) { web.current?.goBack(); return true; } return false; });
    const st = AppState.addEventListener('change', (s) => { if (s === 'active') web.current?.injectJavaScript('document.dispatchEvent(new Event("visibilitychange")); true;'); });
    return () => { off(); back.remove(); st.remove(); plain.current?.remove(); };
  }, []);

  function onMessage(e: WebViewMessageEvent) {
    let m: any; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.t === 'watch') { watches.current.set(m.id, !!m.run); sync(); }
    else if (m.t === 'clear') { watches.current.delete(m.id); sync(); }
    else if (m.t === 'say') { Speech.stop(); Speech.speak(String(m.text || ''), { language: 'ko-KR', rate: Number(m.rate) || 1 }); }
    else if (m.t === 'hush') Speech.stop();
    else if (m.t === 'buzz') Vibration.vibrate(Array.isArray(m.p) ? [0, ...m.p] : Number(m.p) || 50);
    else if (m.t === 'awake') m.on ? activateKeepAwakeAsync('run') : deactivateKeepAwake('run');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#07050F' }} edges={['top', 'bottom']}>
      {failed ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
          <Text style={{ color: '#F4F1FF', fontSize: 17, textAlign: 'center' }}>인터넷에 연결되지 않았어요.{'\n'}연결을 확인하고 다시 시도해 주세요.</Text>
          <Pressable accessibilityRole="button" onPress={() => { setFailed(false); web.current?.reload(); }} style={{ backgroundColor: '#FACC15', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 10 }}>
            <Text style={{ fontWeight: '800' }}>다시 시도</Text>
          </Pressable>
        </View>
      ) : null}
      <WV
        ref={web}
        source={{ uri: APP_URL }}
        style={{ flex: 1, backgroundColor: '#07050F', display: failed ? ('none' as const) : ('flex' as const) }}
        injectedJavaScriptBeforeContentLoaded={BRIDGE_JS}
        onMessage={onMessage}
        onNavigationStateChange={(n: { canGoBack: boolean }) => { canBack.current = n.canGoBack; }}
        onError={() => setFailed(true)}
        domStorageEnabled
        javaScriptEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        overScrollMode="never"
        textZoom={100}
        pullToRefreshEnabled={false}
      />
    </SafeAreaView>
  );
}
