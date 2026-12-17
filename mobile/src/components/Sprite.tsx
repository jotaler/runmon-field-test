// 몬스터 도트: mon.png 한 장(96px 칸, 가로 3단계 × 세로 17종)에서 잘라 보여 준다
import { Image, View } from 'react-native';

const SHEET = require('../../assets/img/mon.png');
const ROWS = 17;

export function Sprite({ no, stage = 1, size = 96, locked = false }: { no: number; stage?: number; size?: number; locked?: boolean }) {
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }} accessibilityElementsHidden>
      <Image source={SHEET} fadeDuration={0}
        style={{ position: 'absolute', width: size * 3, height: size * ROWS, left: -(stage - 1) * size, top: -(no - 1) * size, tintColor: locked ? '#05030D' : undefined, opacity: locked ? 0.85 : 1 }} />
    </View>
  );
}
