import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { C } from '../components/ui';
import { loadState } from '../lib/store';

export default function Layout() {
  useEffect(() => { loadState(); }, []);
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.text, contentStyle: { backgroundColor: C.bg }, headerTitleStyle: { fontWeight: '800' } }}>
        <Stack.Screen name="index" options={{ title: '런몬' }} />
        <Stack.Screen name="course/[id]" options={{ title: '코스' }} />
        <Stack.Screen name="run" options={{ title: '달리는 중', headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="result" options={{ title: '결과', headerBackVisible: false }} />
        <Stack.Screen name="dex" options={{ title: '도감' }} />
      </Stack>
    </>
  );
}
