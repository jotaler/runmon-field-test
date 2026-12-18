# 런몬 안드로이드 앱 (Expo)

화면은 웹 앱(https://jotaler.github.io/runmon-field-test/, 이 저장소 main 루트)을 앱 안에서 그대로 띄워요.
그래서 도트 폰트, 색, 화면 구성, 몬스터, 완주 연출, 채팅이 웹 앱과 똑같고, 웹 앱을 고치면 앱에도 바로 반영돼요.

앱(네이티브)이 맡는 일은 브라우저가 못 하는 것만이에요 (`src/lib/bridge.ts`, `src/app/index.tsx`).
- 위치: 달리기 중에는 안드로이드 포그라운드 서비스로 화면이 꺼지거나 앱을 닫아도 기록 (백그라운드 위치 권한은 쓰지 않음). 코스 화면의 '출발점까지 거리'는 일반 위치 사용
- 음성 안내(expo-speech), 진동, 달리는 동안 화면 켜 두기
- 웹 앱 쪽에서는 `window.__RUNMON_APP` 으로 앱 안인지 알 수 있어요

`src/lib/judge.ts`, `geo.ts` 는 나중에 서버에서 완주를 다시 확인할 때 쓰려고 남겨 둔 판정 로직이에요.

## 빌드
맥미니: `cd ~/claude-rc/runmon-field-test/mobile && npx eas-cli@latest build -p android --profile preview`
(Expo 계정 jotaler, 프로젝트 @jotaler/runmon, 서명 키는 EAS 보관)

## 출시 전에 바꿀 것
- 인터넷이 없으면 화면이 안 떠요 → 웹 앱 파일을 앱 안에 넣는 오프라인 모드
- 지도 타일·보행로 경로 서비스(OSM 공용 서버)를 앱 서비스용 제공처로 교체
