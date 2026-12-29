// Round candy/cloud controls for the Timer screen (end, reset, pause/play, next) + icons.
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, StyleProp, ViewStyle } from 'react-native';
import { colors, shadow } from '../../constants/theme';

export function PauseIcon({ size = 30, color = colors.white }: { size?: number; color?: string }) {
  const bar = { width: size * 0.2, height: size * 0.75, borderRadius: size * 0.1, backgroundColor: color };
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.2, alignItems: 'center', justifyContent: 'center' }}>
      <View style={bar} />
      <View style={bar} />
    </View>
  );
}

export function PlayIcon({ size = 60, color = colors.white }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          transform: [{ translateX: (size * 0.62) / 6 }],
          borderTopWidth: size * 0.38,
          borderBottomWidth: size * 0.38,
          borderLeftWidth: size * 0.62,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
          borderRadius: 4,
        }}
      />
    </View>
  );
}

export function CrossIcon({ size = 28, color = colors.ink }: { size?: number; color?: string }) {
  const bar = {
    position: 'absolute' as const,
    width: size,
    height: size * 0.14,
    borderRadius: size * 0.07,
    backgroundColor: color,
  };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

export function GlyphIcon({ glyph, size = 34, color = colors.ink, dy = 0 }: { glyph: string; size?: number; color?: string; dy?: number }) {
  return (
    <Text allowFontScaling={false} style={{ fontSize: size, color, fontWeight: '800', lineHeight: size * 1.15, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center', transform: [{ translateY: size * dy }] }}>
      {glyph}
    </Text>
  );
}

interface RoundButtonProps {
  size: number;
  main?: boolean;
  glow?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  testID?: string;
  label: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function RoundButton({ size, main, glow, disabled, onPress, testID, label, style, children }: RoundButtonProps) {
  const hit = Math.max(size, 44);
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      {glow && (
        <View
          pointerEvents="none"
          style={[styles.halo, { width: size + 22, height: size + 22, borderRadius: (size + 22) / 2 }]}
        />
      )}
      <TouchableOpacity
        testID={testID}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        style={[
          styles.btn,
          { width: hit, height: hit, borderRadius: hit / 2 },
          main ? styles.main : styles.cloud,
          disabled && { opacity: 0.4 },
        ]}
      >
        {children}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center' },
  cloud: { backgroundColor: 'rgba(255,255,255,0.9)', ...shadow.card },
  main: { backgroundColor: colors.ink, ...shadow.card, shadowOpacity: 0.3 },
  halo: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.55)' },
});
