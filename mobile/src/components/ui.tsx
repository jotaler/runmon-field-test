import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

export const C = { bg: '#0B0820', panel: '#1A1433', line: '#2E2650', text: '#F4F1FF', mut: '#B6AED8', gold: '#FACC15', orange: '#FB923C', green: '#4ADE80', red: '#F87171' };

export function Btn({ title, onPress, kind = 'gold', style, disabled }: { title: string; onPress: () => void; kind?: 'gold' | 'ghost' | 'red'; style?: ViewStyle; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, kind === 'ghost' && s.ghost, kind === 'red' && s.red, (pressed || disabled) && { opacity: 0.6 }, style]}>
      <Text style={[s.bt, kind !== 'gold' && { color: C.text }]}>{title}</Text>
    </Pressable>
  );
}
export const Panel = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.panel, style]}>{children}</View>;
export const Mut = ({ children }: { children: ReactNode }) => <Text style={s.mut}>{children}</Text>;

const s = StyleSheet.create({
  btn: { backgroundColor: C.gold, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', borderWidth: 2, borderColor: '#000' },
  ghost: { backgroundColor: C.panel, borderColor: C.line },
  red: { backgroundColor: '#7F1D1D', borderColor: '#000' },
  bt: { fontWeight: '800', fontSize: 16, color: '#1A1300' },
  panel: { backgroundColor: C.panel, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.line },
  mut: { color: C.mut, fontSize: 13, lineHeight: 19 },
});
