// Tiny View-drawn icons (no icon font / svg dependency).
import React from 'react';
import { View } from 'react-native';

type IconProps = { size?: number; color?: string };

export function GearIcon({ size = 24, color = '#2B2D5C' }: IconProps) {
  const tooth = size * 0.2;
  const ring = size * 0.6;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 45, 90, 135].map((deg) => (
        <View
          key={deg}
          style={{
            position: 'absolute',
            width: tooth,
            height: size,
            borderRadius: tooth / 2,
            backgroundColor: color,
            transform: [{ rotate: `${deg}deg` }],
          }}
        />
      ))}
      <View
        style={{
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: ring * 0.45, height: ring * 0.45, borderRadius: ring, backgroundColor: '#FFFFFF' }} />
      </View>
    </View>
  );
}

export function BellIcon({ size = 20, color = '#2B2D5C', stroke = 2 }: IconProps & { stroke?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.7,
          height: size * 0.72,
          borderTopLeftRadius: size * 0.35,
          borderTopRightRadius: size * 0.35,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <View style={{ width: size * 0.9, height: stroke, backgroundColor: color, marginTop: -1 }} />
      <View style={{ width: size * 0.25, height: size * 0.15, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: color }} />
    </View>
  );
}

export function PlayIcon({ size = 16, color = '#2B2D5C' }: IconProps) {
  // Fixed square box so the icon centers exactly; the triangle is nudged right by
  // part of its centroid offset so it reads as optically centered.
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          transform: [{ translateX: (size * 0.85) / 6 }], // centroid (w/3 from left) lands on the box center
          borderTopWidth: size * 0.5,
          borderBottomWidth: size * 0.5,
          borderLeftWidth: size * 0.85,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
        }}
      />
    </View>
  );
}

export function PlusIcon({ size = 22, color = '#FFFFFF', stroke = 4 }: IconProps & { stroke?: number }) {
  const bar = { position: 'absolute' as const, backgroundColor: color, borderRadius: stroke / 2 };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { width: size, height: stroke }]} />
      <View style={[bar, { width: stroke, height: size }]} />
    </View>
  );
}

export function GripIcon({ size = 22, color = '#8A8FB8' }: IconProps) {
  return (
    <View style={{ width: size, gap: 4 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ height: 3, borderRadius: 2, backgroundColor: color }} />
      ))}
    </View>
  );
}

export function CheckIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <View
      style={{
        width: size * 0.55,
        height: size * 0.95,
        borderRightWidth: 3,
        borderBottomWidth: 3,
        borderColor: color,
        transform: [{ rotate: '45deg' }, { translateY: -size * 0.1 }],
      }}
    />
  );
}

export function CloseIcon({ size = 18, color = '#2B2D5C' }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[45, -45].map((deg) => (
        <View
          key={deg}
          style={{ position: 'absolute', width: size, height: 3, borderRadius: 2, backgroundColor: color, transform: [{ rotate: `${deg}deg` }] }}
        />
      ))}
    </View>
  );
}
