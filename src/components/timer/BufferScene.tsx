// "Get ready" (Buffer) scene, design A2 "Dot travels":
// a glossy dot rides a dotted curve from the previous kid to the next kid over the whole Buffer,
// shifting color and leaving a filling trail. At 0:00 it lands in the next kid, who pops, and their
// color floods the screen. Progress `p` (0..1) and landing `f` (0..1) are shared values driven by the screen.
import React, { useMemo } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import Reanimated, { SharedValue, useAnimatedProps, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { SkyBackground, BText } from '../ui';
import { colors, textOn } from '../../constants/theme';
import type { Fold } from '../../hooks/useLayout';

export interface ScenePlayer {
  name: string;
  color: string;
}

interface Props {
  p: SharedValue<number>;
  f: SharedValue<number>;
  prev: ScenePlayer | null; // null on the first turn of a session
  next: ScenePlayer;
  countdownText: string;
  onSkip: () => void;
  exitButton?: React.ReactNode;
  interactive: boolean; // false while the landing plays over the running screen
  reduceMotion: boolean;
  width: number;
  height: number;
  insets: { top: number; bottom: number; left: number; right: number };
  split?: Fold | null; // half-open fold to keep words and buttons clear of
}

const INK = colors.ink;
const NEUTRAL = '#A9AEDD';
const SAMPLES = 120;

// ---- worklet helpers ----
function clamp(x: number, a = 0, b = 1) {
  'worklet';
  return Math.min(b, Math.max(a, x));
}
function sm(x: number) {
  'worklet';
  const y = clamp(x);
  return y * y * (3 - 2 * y);
}
function bounce(x: number) {
  'worklet';
  return 1 + 0.3 * Math.exp(-3.5 * x) * Math.sin(11 * x);
}
function mixRGB(a: number[], b: number[], t: number) {
  'worklet';
  const k = clamp(t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
function rgbStr(c: number[]) {
  'worklet';
  return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
}
const hexRGB = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ---- soft clouds ----
const CLOUDS = [
  // [left, top, width, opacity, drift amp, speed, shape] in the 402x874 design space
  [-60, 150, 260, 0.95, 16, 0.35, 0],
  [190, 330, 230, 0.55, 22, 0.22, 1],
  [-40, 600, 250, 0.6, 18, 0.3, 2],
  [230, 690, 190, 0.7, 12, 0.4, 1],
  [120, 60, 150, 0.45, 10, 0.5, 2],
];
const SHAPES = [
  [[50, 62, 26], [82, 46, 34], [118, 50, 31], [148, 62, 25], [100, 72, 27], [28, 72, 17], [170, 74, 15], [66, 76, 24], [132, 78, 22]],
  [[44, 66, 22], [72, 50, 28], [104, 56, 30], [134, 50, 24], [160, 68, 20], [86, 76, 24], [120, 78, 22], [24, 76, 14]],
  [[40, 64, 20], [66, 52, 26], [96, 44, 32], [130, 54, 28], [158, 66, 22], [108, 74, 26], [70, 76, 22], [180, 76, 12]],
];

function Cloud({ i, W, H, cs, t, still }: { i: number; W: number; H: number; cs: number; t: SharedValue<number>; still: boolean }) {
  const [l, tp, w, op, amp, sp, shape] = CLOUDS[i];
  const sh = SHAPES[shape];
  const widthPx = w * cs;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: still ? 0 : amp * cs * Math.sin(t.value * sp * 1.2 + i * 1.7) }],
  }));
  return (
    <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: (l / 402) * W, top: (tp / 874) * H, width: widthPx, height: widthPx / 2, opacity: op }, style]}>
      <Svg width={widthPx} height={widthPx / 2} viewBox="0 0 200 100">
        <Defs>
          <RadialGradient id={`cg${i}`} cx="50%" cy="45%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="0.6" stopColor="#F4F8FF" stopOpacity="0.88" />
            <Stop offset="1" stopColor="#FBE6F1" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {sh.map(([x, y, r], k) => (
          <Circle key={k} cx={x} cy={y} r={r * 1.18} fill={`url(#cg${i})`} />
        ))}
      </Svg>
    </Reanimated.View>
  );
}

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

// ---- geometry ----
function bez(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function buildLayout(W: number, H: number, insets: Props['insets'], split: Fold | null) {
  const land = W > H;
  const rail = insets.right - insets.left > 40;
  const u = land ? Math.min(W / 852, H / 393, 1.6) : Math.min(W / 402, H / 874, 1.5);
  const safeL = Math.max(insets.left, 0);
  const safeR = Math.max(insets.right, 0);
  const safeT = Math.max(insets.top, land ? 8 : 12);
  const safeB = Math.max(insets.bottom, 12);
  // Everything is placed on the clear width, so iPhone Duo's rail never covers a kid.
  const X = (f: number) => safeL + f * (W - safeL - safeR);
  const halfEnd = split?.axis === 'vertical' ? split.start : null; // words stay on the left half
  let A, B, C1, C2, card, skip, head;
  if (land) {
    const ax = Math.max(0.17 * W, safeL + 43 * u + 28);
    const bx = Math.min(0.83 * W, W - safeR - 43 * u - 28);
    A = { x: ax, y: 0.6 * H };
    B = { x: bx, y: 0.6 * H };
    C1 = { x: ax + (bx - ax) * 0.2, y: 0.18 * H };
    C2 = { x: ax + (bx - ax) * 0.8, y: 0.18 * H };
    const cw = 190 * u;
    const ch = 100 * u;
    const cardMid = halfEnd ? (ax + 43 * u + halfEnd) / 2 : rail ? X(0.5) : W / 2;
    const wordsMid = halfEnd ? (safeL + halfEnd) / 2 : rail ? X(0.5) : W / 2;
    card = { w: cw, h: ch, x: cardMid - cw / 2, y: 0.64 * H - ch / 2 };
    const sw = 220 * u;
    skip = { w: sw, h: 52 * u, x: wordsMid - sw / 2, bottom: safeB };
    head = { top: safeT + 4, size: 34 * u };
  } else {
    A = { x: X(84 / 402), y: (290 / 874) * H };
    B = { x: X(318 / 402), y: (500 / 874) * H };
    C1 = { x: X(262 / 402), y: (254 / 874) * H }; // tuned so the line leaves the start circle at its vertical center
    C2 = { x: X(140 / 402), y: (566 / 874) * H };
    const cw = 220 * u;
    const ch = 146 * u;
    card = { w: cw, h: ch, x: X(0.5) - cw / 2, y: (598 / 874) * H };
    const sw = Math.min(W - 40 - safeL - safeR, 480);
    skip = { w: sw, h: 64 * Math.min(u, 1.25), x: X(0.5) - sw / 2, bottom: Math.max(insets.bottom, 24) };
    head = { top: safeT + 70 * u, size: 40 * u };
  }
  const d = `M${A.x} ${A.y} C ${C1.x} ${C1.y}, ${C2.x} ${C2.y}, ${B.x} ${B.y}`;
  // Equal-arc-length samples of the curve so the dot moves at a steady pace.
  const raw: { x: number; y: number }[] = [];
  const fine = 600;
  for (let i = 0; i <= fine; i++) {
    const t = i / fine;
    raw.push({ x: bez(A.x, C1.x, C2.x, B.x, t), y: bez(A.y, C1.y, C2.y, B.y, t) });
  }
  const cum = [0];
  for (let i = 1; i <= fine; i++) cum.push(cum[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  const L = cum[fine];
  const xs: number[] = [];
  const ys: number[] = [];
  let j = 0;
  for (let k = 0; k <= SAMPLES; k++) {
    const target = (L * k) / SAMPLES;
    while (j < fine - 1 && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const q = (target - cum[j]) / seg;
    xs.push(raw[j].x + (raw[j + 1].x - raw[j].x) * q);
    ys.push(raw[j].y + (raw[j + 1].y - raw[j].y) * q);
  }
  return { land, rail, halfEnd, u, A, B, d, L, xs, ys, card, skip, head };
}

export default function BufferScene({ p, f, prev, next, countdownText, onSkip, exitButton, interactive, reduceMotion, width: W, height: H, insets, split = null }: Props) {
  const G = useMemo(() => buildLayout(W, H, insets, split), [W, H, split?.axis, split?.start, insets.top, insets.bottom, insets.left, insets.right]);
  const { u, A, B, L, xs, ys } = G;
  const first = !prev;
  const fromRGB = useMemo(() => hexRGB(prev ? prev.color : NEUTRAL), [prev]);
  const toRGB = useMemo(() => hexRGB(next.color), [next.color]);
  const R = 43 * u; // avatar radius incl. white ring
  const AV = R * 2;
  const clock = useSharedValue(0);
  useFrameCallback((info) => {
    // accumulate frame deltas so a re-render (every countdown tick) never restarts the drift
    if (!reduceMotion) clock.value += Math.min(info.timeSincePreviousFrame ?? 16, 100) / 1000;
  });
  const cs = Math.min(W / 402, 1.6) * (G.land ? 0.7 : 1);

  // ---- prev avatar ----
  const prevStyle = useAnimatedStyle(() => {
    const s = 0.5 * p.value + 0.5 * sm(p.value);
    const mf = 1 - clamp(f.value * 3);
    return { opacity: mf, transform: [{ scale: 1 - 0.3 * s }] }; // stays solid; only fades out with the color flood
  });
  const prevNameStyle = useAnimatedStyle(() => {
    const s = 0.5 * p.value + 0.5 * sm(p.value);
    const mf = 1 - clamp(f.value * 3);
    const sc = 1 - 0.3 * s;
    return { opacity: mf, transform: [{ translateY: (R * sc) - R }] };
  });
  // ---- next avatar ----
  const nextScale = (pv: number, fv: number) => {
    'worklet';
    const s = 0.5 * pv + 0.5 * sm(pv);
    const fb = Math.max(0, fv - 0.13);
    const m = fb > 0 ? bounce(fb * 1.1) : 1;
    return (0.72 + 0.58 * s) * m;
  };
  const nextStyle = useAnimatedStyle(() => ({ transform: [{ scale: nextScale(p.value, f.value) }] }));
  const haloStyle = useAnimatedStyle(() => {
    const s = 0.5 * p.value + 0.5 * sm(p.value);
    const fb = Math.max(0, f.value - 0.13);
    const gp = fb > 0 ? clamp(fb * 2.4) : 0;
    const r = 78 + gp * 40 * (1 - gp) * 2 + 6 * s;
    return { opacity: clamp(0.1 + 0.8 * s + (fb > 0 ? 0.1 * Math.exp(-6 * fb) : 0)), transform: [{ scale: r / 78 }] };
  });
  const nextNameStyle = useAnimatedStyle(() => ({ transform: [{ translateY: R * nextScale(p.value, f.value) - R }] }));

  // ---- dot + trail ----
  const dotPos = (pv: number, fv: number) => {
    'worklet';
    const s = 0.5 * pv + 0.5 * sm(pv);
    const land = sm(fv / 0.16);
    const pu = clamp(0.17 + 0.66 * s + 0.17 * land);
    const idx = pu * SAMPLES;
    const i0 = Math.min(SAMPLES - 1, Math.floor(idx));
    const q = idx - i0;
    return { pu, land, x: xs[i0] + (xs[i0 + 1] - xs[i0]) * q, y: ys[i0] + (ys[i0 + 1] - ys[i0]) * q };
  };
  const dotColor = (pv: number, fv: number) => {
    'worklet';
    return mixRGB(fromRGB, toRGB, Math.min(1, pv + fv));
  };
  const DOT = 68 * u;
  const dotStyle = useAnimatedStyle(() => {
    const d = dotPos(p.value, f.value);
    const sc = (1 + 0.08 * Math.sin(p.value * 40)) * (1 - 0.85 * d.land);
    return { opacity: f.value > 0.2 ? 0 : 1, transform: [{ translateX: d.x - DOT / 2 }, { translateY: d.y - DOT / 2 }, { scale: sc }] };
  });
  const glowStyle = useAnimatedStyle(() => ({ backgroundColor: rgbStr(dotColor(p.value, f.value)) }));
  const coreStyle = useAnimatedStyle(() => ({ backgroundColor: rgbStr(mixRGB(dotColor(p.value, f.value), [255, 255, 255], 0.25)) }));
  const trailProps = useAnimatedProps(() => {
    const d = dotPos(p.value, f.value);
    const fv = f.value;
    return {
      stroke: rgbStr(dotColor(p.value, fv)),
      strokeDashoffset: L * (1 - d.pu),
      opacity: fv > 0.2 ? Math.max(0, 1 - (fv - 0.2) * 3) * 0.85 : 0.85,
    };
  });

  // ---- flood ----
  const maxD = Math.max(Math.hypot(B.x, B.y), Math.hypot(W - B.x, B.y), Math.hypot(B.x, H - B.y), Math.hypot(W - B.x, H - B.y));
  const FL = maxD * 2 + 8;
  const floodStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: B.x - FL / 2 }, { translateY: B.y - FL / 2 }, { scale: Math.max(0.0001, sm((f.value - 0.12) / 0.7)) }],
  }));
  const sceneStyle = useAnimatedStyle(() => ({ opacity: f.value > 0.82 ? 1 - clamp((f.value - 0.82) / 0.14) : 1 }));

  const textInk = (c: string) => textOn(c);
  const letterSize = AV * 0.43;
  const nameFont = 24 * u;
  const nextFont = 26 * u;

  const avatar = (pl: ScenePlayer) => (
    <View style={{ width: AV, height: AV, borderRadius: R, backgroundColor: pl.color, borderWidth: 6 * u, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
      <BText weight="extrabold" style={{ fontSize: letterSize, lineHeight: letterSize * 1.2, textAlign: 'center', color: textInk(pl.color), transform: [{ translateY: letterSize * 0.23 }] }}>
        {(pl.name.trim()[0] || '?').toUpperCase()}
      </BText>
    </View>
  );

  const NAME_W = 240 * u;
  const HALO = 156 * u;

  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, sceneStyle]} pointerEvents={interactive ? 'auto' : 'none'} testID="timer-buffer-scene">
      <SkyBackground style={StyleSheet.absoluteFill} />
      {CLOUDS.map((_, i) => (
        <Cloud key={i} i={i} W={W} H={H} cs={cs} t={clock} still={reduceMotion} />
      ))}

      <BText
        weight="extrabold"
        testID="timer-buffer-title"
        style={{ position: 'absolute', left: (G.land ? 84 : 56) + Math.max(insets.left, 0), right: G.halfEnd ? W - G.halfEnd + 16 : (G.land ? 84 : 56) + Math.max(insets.right, 0), top: G.head.top, textAlign: 'center', fontSize: G.head.size, lineHeight: G.head.size * 1.15, letterSpacing: -0.2 }}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        numberOfLines={1}
      >
        {first ? `Get ready, ${next.name}!` : `${next.name}’s turn next`}
      </BText>

      <Svg style={StyleSheet.absoluteFill} width={W} height={H} pointerEvents="none">
        <Path d={G.d} fill="none" stroke={INK} strokeOpacity={0.28} strokeWidth={7 * u} strokeLinecap="round" strokeDasharray={[1, 15 * u]} />
        <AnimatedPath
          d={G.d}
          fill="none"
          strokeWidth={9 * u}
          strokeLinecap="round"
          strokeDasharray={[L, L * 2]}
          animatedProps={trailProps}
        />
      </Svg>

      {/* previous kid, or the dashed Start marker on the first turn */}
      <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: A.x - R, top: A.y - R, width: AV, height: AV }, prev ? prevStyle : null]}>
        {prev ? (
          avatar(prev)
        ) : (
          <View style={{ width: AV, height: AV, borderRadius: R, backgroundColor: '#FFFFFF', opacity: 1, borderWidth: 3 * u, borderColor: '#A9ACC8', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
            <BText weight="extrabold" style={{ fontSize: 21 * u, lineHeight: 26 * u, textAlign: 'center', transform: [{ translateY: 21 * u * 0.205 }] }}>
              Start
            </BText>
          </View>
        )}
      </Reanimated.View>
      {prev && (
        <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: A.x - NAME_W / 2, top: A.y + R + 6 * u, width: NAME_W, alignItems: 'center' }, prevNameStyle]}>
          <BText weight="extrabold" numberOfLines={1} style={{ fontSize: nameFont, lineHeight: nameFont * 1.25 }}>
            {prev.name}
          </BText>
        </Reanimated.View>
      )}

      {/* next kid */}
      <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: B.x - R, top: B.y - R, width: AV, height: AV, alignItems: 'center', justifyContent: 'center' }, nextStyle]}>
        <Reanimated.View style={[{ position: 'absolute', width: HALO, height: HALO }, haloStyle]}>
          <Svg width={HALO} height={HALO} viewBox="-78 -78 156 156">
            <Defs>
              <RadialGradient id="halo" cx="0" cy="0" r="78" gradientUnits="userSpaceOnUse">
                <Stop offset="0.35" stopColor={next.color} stopOpacity="0.85" />
                <Stop offset="1" stopColor={next.color} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="0" cy="0" r="78" fill="url(#halo)" />
          </Svg>
        </Reanimated.View>
        {avatar(next)}
      </Reanimated.View>
      <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: B.x - NAME_W / 2, top: B.y + R + 6 * u, width: NAME_W, alignItems: 'center' }, nextNameStyle]}>
        <BText weight="extrabold" numberOfLines={1} style={{ fontSize: nextFont, lineHeight: nextFont * 1.25 }}>
          {next.name}
        </BText>
      </Reanimated.View>

      {/* the dot */}
      <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' }, dotStyle]}>
        <Reanimated.View style={[{ position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, opacity: 0.18 }, glowStyle]} />
        <Reanimated.View style={[{ position: 'absolute', width: DOT * 0.66, height: DOT * 0.66, borderRadius: DOT, opacity: 0.22 }, glowStyle]} />
        <Reanimated.View style={[{ width: 26 * u, height: 26 * u, borderRadius: 13 * u, borderWidth: 2.5 * u, borderColor: '#fff', overflow: 'hidden' }, glowStyle]}>
          <Reanimated.View style={[{ position: 'absolute', left: 3 * u, top: 2 * u, width: 9 * u, height: 6 * u, borderRadius: 4 * u, opacity: 0.75, transform: [{ rotate: '-30deg' }] }, coreStyle]} />
        </Reanimated.View>
      </Reanimated.View>

      {/* countdown card */}
      <View
        pointerEvents="none"
        style={[styles.card, { left: G.card.x, top: G.card.y, width: G.card.w, height: G.card.h, borderRadius: 38 * u }]}
      >
        <BText
          weight="extrabold"
          testID="timer-buffer-countdown"
          numberOfLines={1}
          style={{ fontSize: (G.land ? 62 : 84) * u, lineHeight: (G.land ? 62 : 84) * u * 1.2, letterSpacing: -1, fontVariant: ['tabular-nums'], textAlign: 'center', includeFontPadding: false, transform: [{ translateY: (G.land ? 62 : 84) * u * 0.229 }] }}
        >
          {countdownText}
        </BText>
      </View>

      {/* Skip (words only) */}
      <TouchableOpacity
        testID="timer-buffer-skip"
        onPress={onSkip}
        disabled={!interactive}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Skip the wait and start the turn"
        style={[styles.skip, { left: G.skip.x, width: G.skip.w, height: G.skip.h, bottom: G.skip.bottom, borderRadius: G.skip.h / 2 }]}
      >
        <BText weight="extrabold" style={{ fontSize: 24 * Math.min(u, 1.25), lineHeight: 24 * Math.min(u, 1.25) * 1.2, textAlign: 'center', includeFontPadding: false, transform: [{ translateY: 5.5 * Math.min(u, 1.25) }] }}>
          Skip
        </BText>
      </TouchableOpacity>

      {exitButton ? (
        <View style={{ position: 'absolute', top: Math.max(insets.top, 12) + 4, ...(G.rail ? { left: 16 } : { right: Math.max(insets.right, 0) + 16 }) }}>{exitButton}</View>
      ) : null}

      {/* next kid's color floods out from their avatar */}
      <Reanimated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: 0, top: 0, width: FL, height: FL, borderRadius: FL / 2, backgroundColor: next.color }, floodStyle]}
      />
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2B2D5C',
    shadowOpacity: 0.12,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  skip: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2B2D5C',
    shadowOpacity: 0.16,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
});
