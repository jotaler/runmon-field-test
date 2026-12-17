// 화면이 꺼져도 GPS를 기록하는 백그라운드 작업 (안드로이드 포그라운드 서비스 알림이 떠 있는 동안 동작)
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { Fix } from './judge';

export const TASK = 'runmon-gps';
const PTS = 'runmon.pts.v1';
const subs = new Set<(f: Fix[]) => void>();
let chain: Promise<unknown> = Promise.resolve();

// 저장은 한 번에 하나씩 (동시에 쓰면 점이 사라질 수 있다)
const append = (fx: Fix[]) =>
  (chain = chain.then(async () => {
    const cur: Fix[] = JSON.parse((await AsyncStorage.getItem(PTS)) || '[]');
    await AsyncStorage.setItem(PTS, JSON.stringify(cur.concat(fx)));
  }).catch(() => {}));

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data) return;
  const fx = data.locations
    .map((l) => ({ lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy ?? 99, t: l.timestamp }))
    .sort((a, b) => a.t - b.t);
  await append(fx);
  subs.forEach((f) => f(fx));
});

export const onFixes = (f: (fx: Fix[]) => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const savedFixes = async (): Promise<Fix[]> => { await chain; return JSON.parse((await AsyncStorage.getItem(PTS)) || '[]'); };

export async function askPermission() {
  if (!(await Location.hasServicesEnabledAsync())) return '휴대폰 위치(GPS)가 꺼져 있어요. 설정에서 켜 주세요.';
  const p = await Location.requestForegroundPermissionsAsync();
  return p.granted ? null : '위치 권한이 필요해요. 설정 > 앱 > 런몬 > 권한에서 위치를 허용해 주세요.';
}

export async function startTracking() {
  await AsyncStorage.removeItem(PTS);
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 1000,
    distanceInterval: 0,
    activityType: Location.ActivityType.Fitness,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: '런몬 달리는 중',
      notificationBody: '코스를 따라 기록하고 있어요. 앱을 닫아도 계속 기록돼요.',
      notificationColor: '#FACC15',
      killServiceOnDestroy: false,
    },
  });
}

export async function stopTracking() {
  try { if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK); } catch {}
}
export const isTracking = () => Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);
