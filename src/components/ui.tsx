// Shared Bubble Sky building blocks. Keep screen-specific styling in the screens.
import React from 'react';
import { StyleSheet, Text, TextProps, TouchableOpacity, TouchableOpacityProps, View, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { colors, fonts, radius, shadow, skyGradient } from '../constants/theme';

export function SkyBackground({ style, children, ...rest }: ViewProps) {
  return (
    <LinearGradient
      colors={skyGradient.colors as unknown as [string, string, ...string[]]}
      locations={skyGradient.locations as unknown as [number, number, ...number[]]}
      start={skyGradient.start}
      end={skyGradient.end}
      style={[styles.fill, style]}
      {...rest}
    >
      {children}
    </LinearGradient>
  );
}

/** Blurred, tinted backdrop for modals; render as the first child of the overlay. */
export function ScrimBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <BlurView intensity={35} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.scrimTint]} />
    </View>
  );
}

export function CloudCard({ style, ...rest }: ViewProps) {
  return <View style={[styles.card, style]} {...rest} />;
}

type CandyVariant = 'go' | 'violet';
const candyColors: Record<CandyVariant, [string, string]> = {
  go: [colors.goTop, colors.goBottom],
  violet: [colors.violetTop, colors.violetBottom],
};

export function CandyButton({
  variant = 'go',
  style,
  children,
  ...rest
}: TouchableOpacityProps & { variant?: CandyVariant }) {
  return (
    <TouchableOpacity activeOpacity={0.85} style={[styles.candyWrap, style]} {...rest}>
      <LinearGradient colors={candyColors[variant]} style={styles.candy}>
        {children}
      </LinearGradient>
    </TouchableOpacity>
  );
}

export function BText({ style, weight = 'bold', ...rest }: TextProps & { weight?: keyof typeof fonts }) {
  return <Text style={[{ fontFamily: fonts[weight], color: colors.ink, includeFontPadding: false, textAlignVertical: 'center' }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrimTint: { backgroundColor: 'rgba(43,45,92,0.28)' },
  card: {
    backgroundColor: colors.cloud,
    borderRadius: radius.card,
    ...shadow.card,
  },
  candyWrap: {
    borderRadius: radius.pill,
    shadowColor: colors.goBottom,
    shadowOpacity: 0.45,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 6 },
  },
  candy: {
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 24,
  },
});
