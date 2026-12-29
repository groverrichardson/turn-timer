import React, { useEffect, useReducer, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
  Easing,
  AccessibilityInfo,
  LayoutChangeEvent,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useKeepAwake } from 'expo-keep-awake';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { SOUND_OPTIONS, DEFAULT_SOUND_ID } from '../constants/sounds';
import { useLayout } from '../hooks/useLayout';
import { useStorage } from '../hooks/useStorage';
import { initTurnFlow, turnFlowReducer } from '../hooks/useTurnFlow';
import { RootStackParamList } from '../navigation/AppNavigator';
import { SkyBackground, CloudCard, BText } from '../components/ui';
import { BellIcon } from '../components/icons';
import { LinearGradient } from 'expo-linear-gradient';
import Reanimated, {
  Easing as REasing,
  interpolateColor,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import BufferScene, { ScenePlayer } from '../components/timer/BufferScene';
import {
  RoundButton,
  PauseIcon,
  CrossIcon,
  GlyphIcon,
} from '../components/timer/TimerControls';
import { AUTO_ADVANCE_RING_SECONDS, colors, radius, shadow, textOn } from '../constants/theme';

// Soft top-to-bottom sheen so the full-screen color isn't flat (mockups 7-12).
function FillSheen() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(255,255,255,0.20)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.07)']}
      style={StyleSheet.absoluteFill}
    />
  );
}

type Props = NativeStackScreenProps<RootStackParamList, 'Timer'>;

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const MORPH_MS = 520;
const LAND_MS = 1500; // dot lands, avatar pops, color floods
const LAND_QUICK_MS = 700; // same, after Skip

const tap = () => {
  try {
    Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle?.Light);
  } catch {
    /* haptics unavailable */
  }
};

function Avatar({ name, color, size = 30 }: { name: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <BText style={{ fontSize: size * 0.5, lineHeight: size * 0.6, textAlign: 'center', color: textOn(color), transform: [{ translateY: size * 0.11 }] }}>
        {(name.trim()[0] || '?').toUpperCase()}
      </BText>
    </View>
  );
}

export default function TimerScreen({ route, navigation }: Props) {
  useKeepAwake();

  const { players, turnDuration, soundId } = route.params;
  const { width: W, height: H, insets, isTablet, hasRail, split } = useLayout();
  const { loadTurnSettings } = useStorage();
  const loadSettingsRef = useRef(loadTurnSettings);
  loadSettingsRef.current = loadTurnSettings;

  // Phones held sideways, and iPhone Duo open, keep their controls in a column on the right.
  const sideControls = W > H && H < 700;
  const k = isTablet ? (sideControls ? 1.3 : 1.5) : 1;

  const [state, dispatch] = useReducer(
    turnFlowReducer,
    { playerCount: players.length, turnDuration, autoAdvance: false, bufferSeconds: 0 },
    initTurnFlow
  );
  const { phase, paused, playerIndex, remainingSeconds, bufferRemaining, timesUpElapsed } = state;
  const { autoAdvance, bufferSeconds } = state.cfg;

  const currentPlayer = players[playerIndex];
  const nextPlayer = players[(playerIndex + 1) % players.length];
  const timerColor = currentPlayer.color;

  const [reduceMotion, setReduceMotion] = useState(false);
  const [settingsReady, setSettingsReady] = useState(false);
  // Pause morph: 0 = running (pause button in the bottom row), 1 = paused (huge play in the center).
  const pauseP = useSharedValue(0);
  const hintP = useSharedValue(0);
  type Box = { x: number; y: number; width: number; height: number };
  const [lay, setLay] = useState<{ slot?: Box; col?: Box; name?: Box; time?: Box }>({});
  const setBox = (key: 'slot' | 'col' | 'name' | 'time') => (e: LayoutChangeEvent) => {
    const b = e.nativeEvent.layout;
    setLay((prev) => {
      const o = prev[key];
      if (o && o.x === b.x && o.y === b.y && o.width === b.width && o.height === b.height) return prev;
      return { ...prev, [key]: b };
    });
  };
  const alarmRef = useRef<AudioPlayer | null>(null);
  const fillAnim = useRef(new Animated.Value(W)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0)).current;
  const prevW = useRef(W);
  const prevPhase = useRef(phase);
  // Get-ready scene: p = progress along the path, f = landing/flood after 0:00.
  const bufP = useSharedValue(0);
  const landF = useSharedValue(0);
  const ranTurn = useRef(false); // has any turn run yet this session (decides "Get ready" vs "next")
  const skipped = useRef(false);
  const [landing, setLanding] = useState<{ prev: ScenePlayer | null; next: ScenePlayer; hold: number } | null>(null);
  const lastScene = useRef<{ prev: ScenePlayer | null; next: ScenePlayer } | null>(null);
  const [renderedPhase, setRenderedPhase] = useState(phase);
  // Start the landing in the same render the Buffer ends, so the running screen never flashes in between.
  if (renderedPhase !== phase) {
    setRenderedPhase(phase);
    if (renderedPhase === 'buffer' && phase === 'running' && !reduceMotion && lastScene.current) {
      setLanding({ ...lastScene.current, hold: skipped.current ? LAND_QUICK_MS + 260 : LAND_MS });
    }
  }

  // Turn settings (Auto-advance, Buffer): on mount and whenever the screen regains focus.
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const s = await loadSettingsRef.current();
        if (alive && s) dispatch({ type: 'SET_CONFIG', cfg: { autoAdvance: s.autoAdvance, bufferSeconds: s.bufferSeconds } });
      } catch {
        /* keep defaults */
      }
      if (alive) setSettingsReady(true);
    };
    load();
    const unsub = navigation.addListener?.('focus', load);
    return () => {
      alive = false;
      if (typeof unsub === 'function') unsub();
    };
  }, [navigation]);

  useEffect(() => {
    AccessibilityInfo?.isReduceMotionEnabled?.()
      .then((v) => setReduceMotion(!!v))
      .catch(() => {});
  }, []);

  // Sounds
  useEffect(() => {
    let alarm: AudioPlayer | null = null;
    try {
      const opt = SOUND_OPTIONS.find((s) => s.id === soundId) || SOUND_OPTIONS.find((s) => s.id === DEFAULT_SOUND_ID);
      if (opt) {
        alarm = createAudioPlayer(opt.file);
        alarm.loop = true;
        alarmRef.current = alarm;
      }
    } catch (error) {
      if (__DEV__) console.error('Error loading sound:', error);
    }
    return () => {
      try {
        alarm?.pause?.();
        alarm?.remove?.();
      } catch {
        /* ignore */
      }
      alarmRef.current = null;
    };
  }, [soundId]);

  const playAlarm = async () => {
    try {
      const a = alarmRef.current;
      if (a) {
        a.loop = true;
        await a.seekTo?.(0);
        a.play();
      }
    } catch (error) {
      if (__DEV__) console.error('Error playing sound:', error);
    }
  };
  const stopAlarm = async () => {
    try {
      const a = alarmRef.current;
      if (a) {
        a.pause();
        await a.seekTo?.(0);
      }
    } catch (error) {
      if (__DEV__) console.error('Error stopping sound:', error);
    }
  };
  // Phase transitions: alarm and turn tracking
  useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = phase;
    if (phase === 'running' && !state.pristine) ranTurn.current = true;
    if (prev === phase) return;
    if (prev === 'buffer' && phase === 'running' && !reduceMotion) {
      const quick = skipped.current;
      cancelAnimation(bufP);
      landF.value = 0;
      if (quick) {
        bufP.value = withTiming(1, { duration: 260, easing: REasing.out(REasing.quad) });
        landF.value = withDelay(260, withTiming(1, { duration: LAND_QUICK_MS, easing: REasing.linear }));
      } else {
        bufP.value = 1;
        landF.value = withTiming(1, { duration: LAND_MS, easing: REasing.linear });
      }
    }
    skipped.current = false;
    if (phase === 'timesUp') {
      playAlarm();
      try {
        Haptics.notificationAsync?.(Haptics.NotificationFeedbackType?.Success);
      } catch {
        /* ignore */
      }
    } else {
      stopAlarm();
    }
    // No sound when a turn starts after the get-ready countdown.
  }, [phase]);

  useEffect(() => {
    if (!landing) return;
    const id = setTimeout(() => setLanding(null), landing.hold);
    return () => clearTimeout(id);
  }, [landing]);

  // Buffer progress: glide linearly through each second so the dot never steps.
  useEffect(() => {
    if (phase !== 'buffer') return;
    const total = Math.max(1, bufferSeconds);
    const elapsed = total - bufferRemaining;
    cancelAnimation(landF);
    landF.value = 0;
    if (reduceMotion) {
      bufP.value = elapsed / total;
      return;
    }
    if (elapsed <= 0) bufP.value = 0;
    bufP.value = withTiming((elapsed + 1) / total, { duration: 1000, easing: REasing.linear });
  }, [phase, bufferRemaining, bufferSeconds, reduceMotion]);

  // One-second clock; the reducer decides what a tick means in each phase.
  const clockActive =
    (phase === 'running' && !paused) || phase === 'buffer' || (phase === 'timesUp' && autoAdvance);
  useEffect(() => {
    if (!clockActive) return;
    const id = setInterval(() => dispatch({ type: 'TICK' }), 1000);
    return () => clearInterval(id);
  }, [clockActive, phase]);

  // Color fill: width shrinks toward the right edge, or to where iPhone Duo's rail starts,
  // so the last part of a turn is never hidden behind the clock.
  const fillEdge = hasRail ? insets.right : 0;
  useEffect(() => {
    const orientationChange = prevW.current !== W;
    prevW.current = W;
    let target: number;
    let fresh: boolean;
    if (phase === 'running') {
      target = fillEdge + (remainingSeconds / turnDuration) * (W - fillEdge);
      fresh = remainingSeconds === turnDuration;
    } else if (phase === 'buffer') {
      target = fillEdge + (bufferRemaining / Math.max(1, bufferSeconds)) * (W - fillEdge);
      fresh = bufferRemaining === bufferSeconds;
    } else {
      // Time's up: the finished kid's color is gone, sky shows.
      target = 0;
      fresh = false;
    }
    if (orientationChange || fresh || paused || reduceMotion || (phase === 'timesUp')) {
      if (phase === 'timesUp' && !orientationChange && !reduceMotion) {
        Animated.timing(fillAnim, { toValue: 0, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      } else {
        fillAnim.setValue(target);
      }
    } else {
      Animated.timing(fillAnim, { toValue: target, duration: 1000, easing: Easing.linear, useNativeDriver: false }).start();
    }
  }, [phase, remainingSeconds, bufferRemaining, paused, W, fillEdge, turnDuration, bufferSeconds, reduceMotion]);

  // Auto-advance: next kid's color slides in from the right; progress bar fills.
  const showAutoCard = phase === 'timesUp' && autoAdvance;
  useEffect(() => {
    if (!showAutoCard) {
      slideAnim.setValue(0);
      return;
    }
    const target = fillEdge + W * 0.32;
    if (reduceMotion) slideAnim.setValue(target);
    else Animated.timing(slideAnim, { toValue: target, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [showAutoCard, W, fillEdge, reduceMotion]);

  useEffect(() => {
    if (!showAutoCard) {
      barAnim.setValue(0);
      return;
    }
    const to = Math.min(1, (timesUpElapsed + 1) / AUTO_ADVANCE_RING_SECONDS);
    if (reduceMotion || timesUpElapsed === 0) barAnim.setValue(timesUpElapsed / AUTO_ADVANCE_RING_SECONDS);
    if (!reduceMotion) Animated.timing(barAnim, { toValue: to, duration: 1000, easing: Easing.linear, useNativeDriver: false }).start();
  }, [showAutoCard, timesUpElapsed, reduceMotion]);

  const handlePause = () => {
    tap();
    dispatch({ type: 'TOGGLE_PAUSE' });
  };
  const handleNext = () => {
    tap();
    dispatch({ type: 'NEXT' });
  };
  const handleReset = () => {
    tap();
    dispatch({ type: 'RESET' });
  };
  const handleSkip = () => {
    tap();
    skipped.current = true;
    dispatch({ type: 'SKIP_BUFFER' });
  };
  const handleExit = () => {
    Alert.alert('End Session?', 'Are you sure you want to end this session?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End', style: 'destructive', onPress: () => navigation.goBack() },
    ]);
  };

  // ---- Layout numbers ----
  const btn = isTablet ? (sideControls ? 76 : 96) : sideControls ? 62 : 72;
  const mainBtn = isTablet ? (sideControls ? 100 : 124) : sideControls ? 80 : 92;
  const colW = sideControls ? mainBtn + 40 + Math.max(insets.right, 20) : 0;
  const controlsH = H * 0.18;
  const hasChip = players.length > 1;
  // Split layouts (half open): the name and time stay on one half, the controls on the other.
  const splitX = split?.axis === 'vertical' ? split : null;
  const splitY = split?.axis === 'horizontal' ? split : null;
  const contentRight = splitX ? W - splitX.start : sideControls ? colW : Math.max(insets.right, 0);
  const railPortrait = hasRail && !sideControls;
  const reservedBottom = splitY ? H - splitY.start + 8 : sideControls
    ? Math.max(insets.bottom, 12) + (showAutoCard ? 100 : 0)
    : controlsH + (showAutoCard ? 110 : hasChip && phase !== 'buffer' ? 56 : 0);
  const topPad = Math.max(insets.top, 12) + 8;
  const nameSize = (sideControls ? 40 : 52) * k;
  const timeSize = (sideControls ? Math.min(120, H * 0.3) : 132) * k;
  const shadowText = { textShadowColor: 'rgba(255,255,255,0.6)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 };
  const left = Math.max(insets.left, 0);

  const nextChip = hasChip ? (
    <View style={styles.chip}>
      <Avatar name={nextPlayer.name} color={nextPlayer.color} />
      <BText style={styles.chipText}>Up next: {nextPlayer.name}</BText>
    </View>
  ) : null;

  const pill = (text: string, extra?: object) => (
    <View style={[styles.pill, extra]}>
      <BText style={[styles.pillText, { fontSize: 20 * (isTablet ? 1.3 : 1) }]}>{text}</BText>
    </View>
  );

  // ---- Controls ----
  const controlsStyle = sideControls
    ? [
        styles.controlsSide,
        { width: colW, paddingRight: Math.max(insets.right, 20), paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) },
      ]
    : [styles.controls, { height: controlsH, paddingBottom: Math.max(insets.bottom, 12), paddingLeft: Math.max(insets.left, 20), paddingRight: hasRail ? insets.right + 14 : Math.max(insets.right, 20), justifyContent: isTablet ? 'center' as const : 'space-between' as const, gap: isTablet ? 28 : 0 }];

  const mainIsNext = phase === 'timesUp';
  const exitBtn = (
    <RoundButton size={btn} onPress={handleExit} testID="timer-exit-button" label="End session">
      <CrossIcon size={btn * 0.38} />
    </RoundButton>
  );
  const resetBtn = (
    <RoundButton size={btn} onPress={handleReset} testID="timer-reset-button" label="Reset turn">
      <GlyphIcon glyph="↻" size={btn * 0.5} dy={0.06} />
    </RoundButton>
  );
  const pauseBtn = (
    <RoundButton
      size={mainIsNext ? btn : mainBtn}
      main={!mainIsNext}
      disabled={mainIsNext}
      onPress={handlePause}
      testID="timer-pause-button"
      label="Pause"
    >
      <PauseIcon size={(mainIsNext ? btn : mainBtn) * 0.36} color={mainIsNext ? colors.soft : colors.white} />
    </RoundButton>
  );
  const nextBtn = (
    <RoundButton
      size={mainIsNext ? mainBtn : btn}
      main={mainIsNext}
      glow={mainIsNext && !autoAdvance}
      onPress={handleNext}
      testID="timer-next-button"
      label="Next player"
    >
      <GlyphIcon glyph="→" size={(mainIsNext ? mainBtn : btn) * 0.5} color={mainIsNext ? colors.white : colors.ink} />
    </RoundButton>
  );

  // ---- Pause <-> play morph geometry (root-view coordinates) ----
  const areaL = splitX ? splitX.end : left;
  const areaR = W - (sideControls ? colW : Math.max(insets.right, 0));
  const cx = (areaL + areaR) / 2;
  const badgeBottom = topPad + 36;
  // Short screens (iPhone Duo closed) share the height out evenly, so nothing lands on the controls.
  const compact = !sideControls && !split && H < 720;
  const compactGap = (H - controlsH - badgeBottom - H * 0.36 - 86) / 4;
  const bigD = splitX
    ? Math.min(H * 0.5, areaR - areaL - 24)
    : splitY
      ? Math.min(W * 0.5, H - controlsH - splitY.end - 32)
      : compact
        ? H * 0.36
        : sideControls ? H * 0.58 : Math.min(W * 0.66, H * 0.5);
  const cy = splitY
    ? (splitY.end + H - controlsH) / 2
    : compact ? badgeBottom + compactGap * 2 + 56 + bigD / 2 : H / 2;
  const boxLeft = left + 16;
  const boxTop = topPad; // content box top while running (paused keeps the same layout)
  const slot = lay.slot
    ? sideControls
      ? { x: W - colW + lay.slot.x, y: lay.slot.y }
      : { x: lay.slot.x, y: H - controlsH + lay.slot.y }
    : null;
  const centerOf = (b?: Box) =>
    b && lay.col ? { x: boxLeft + lay.col.x + b.x + b.width / 2, y: boxTop + lay.col.y + b.y + b.height / 2 } : { x: cx, y: cy };
  const nameC = centerOf(lay.name);
  const timeC = centerOf(lay.time);
  const nameScale = split ? 1 : 20 / nameSize;
  const timeScale = split ? 1 : 28 / timeSize;
  const leftX = (areaL + 16 + (cx - bigD / 2)) / 2;
  // Paused (portrait): play button at the screen's vertical center. The name/time block sits halfway
  // between the Paused badge (top) and the button; "Tap to keep going" mirrors it below the button.
  const btnTop = cy - bigD / 2;
  const blockMid = (badgeBottom + btnTop) / 2;
  // Name and time go beside the button on a sideways phone, above it everywhere else.
  const beside = sideControls && !isTablet;
  const hintMid = splitY
    ? splitY.start - 34
    : compact
      ? cy + bigD / 2 + compactGap + 15
      : beside || splitX ? cy + bigD / 2 + 30 : cy + bigD / 2 + (btnTop - blockMid);
  const nameTo = split ? nameC : beside ? { x: leftX, y: cy - 20 } : { x: cx, y: blockMid - 17 };
  const timeTo = split ? timeC : beside ? { x: leftX, y: cy + 16 } : { x: cx, y: blockMid + 19 };

  useEffect(() => {
    const to = paused ? 1 : 0;
    if (reduceMotion) pauseP.value = to;
    else pauseP.value = withTiming(to, { duration: MORPH_MS, easing: REasing.bezier(0.22, 1, 0.36, 1) });
    // "Tap to keep going" only fades in after the button has landed; it leaves immediately on resume.
    if (!paused) hintP.value = withTiming(0, { duration: 120 });
    else if (reduceMotion) hintP.value = 1;
    else hintP.value = withDelay(MORPH_MS + 30, withTiming(1, { duration: 260 }));
  }, [paused, reduceMotion]);

  const nameAnim = useAnimatedStyle(() => {
    const t = pauseP.value;
    return {
      transform: [
        { translateX: (nameTo.x - nameC.x) * t },
        { translateY: (nameTo.y - nameC.y) * t },
        { scale: 1 + (nameScale - 1) * t },
      ],
    };
  }, [nameTo.x, nameTo.y, nameC.x, nameC.y, nameScale]);
  const timeAnim = useAnimatedStyle(() => {
    const t = pauseP.value;
    return {
      transform: [
        { translateX: (timeTo.x - timeC.x) * t },
        { translateY: (timeTo.y - timeC.y) * t },
        { scale: 1 + (timeScale - 1) * t },
      ],
    };
  }, [timeTo.x, timeTo.y, timeC.x, timeC.y, timeScale]);

  const sx = slot ? slot.x : 0;
  const sy = slot ? slot.y : 0;
  const mainSize = mainBtn;
  const pauseBtnAnim = useAnimatedStyle(() => {
    const t = pauseP.value;
    const size = mainSize + (bigD - mainSize) * t;
    return {
      opacity: slot ? 1 : 0,
      left: sx + (cx - bigD / 2 - sx) * t,
      top: sy + (cy - bigD / 2 - sy) * t,
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: interpolateColor(t, [0, 1], [colors.ink, colors.go]),
    };
  }, [sx, sy, cx, cy, bigD, mainSize, !!slot]);
  const pauseGlyphAnim = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - pauseP.value * 2.6),
  }));
  const playGlyphAnim = useAnimatedStyle(() => {
    const t = pauseP.value;
    const s = mainSize * 0.4 + (bigD * 0.4 - mainSize * 0.4) * t;
    return {
      opacity: Math.min(1, Math.max(0, (t - 0.3) * 2.4)),
      borderTopWidth: s * 0.38,
      borderBottomWidth: s * 0.38,
      borderLeftWidth: s * 0.62,
      transform: [{ translateX: (s * 0.62) / 6 }], // centroid of the triangle (w/3 from its left edge) onto the circle center
    };
  }, [mainSize, bigD]);
  const pausedFade = useAnimatedStyle(() => ({ opacity: pauseP.value }));
  const runningFade = useAnimatedStyle(() => ({ opacity: 1 - pauseP.value }));
  const hintFade = useAnimatedStyle(() => ({ opacity: hintP.value }));

  const contentBox = [
    styles.content,
    {
      top: topPad + (phase !== 'running' ? 44 : 0),
      bottom: reservedBottom,
      left: left + 16,
      right: contentRight + 16,
    },
  ];

  let body: React.ReactNode = null;
  if (phase === 'buffer') {
    body = null; // the get-ready scene below covers the whole screen
  } else {
    let main: React.ReactNode;
    if (phase === 'timesUp') {
      main = (
        <View testID="timer-timesup" style={styles.center}>
          <View style={sideControls ? { flexDirection: 'row', alignItems: 'center', gap: 10 } : styles.center}>
            <BellIcon size={(sideControls ? 40 : 64) * k} color="#FF5252" stroke={sideControls ? 3 : 4} />
            <BText
              weight="extrabold"
              style={[styles.headline, shadowText, sideControls ? { fontSize: 34 * k, lineHeight: 40 * k, paddingHorizontal: 0 } : { fontSize: 48 * k, lineHeight: 60 * k, marginTop: 2, marginBottom: -28 * k }, railPortrait && { paddingHorizontal: 8 }]}
              adjustsFontSizeToFit
              numberOfLines={sideControls || (railPortrait && currentPlayer.name.length <= 8) ? 1 : 2}
            >
              {autoAdvance ? `Great turn, ${currentPlayer.name}!` : `${currentPlayer.name}'s turn is over`}
            </BText>
          </View>
          <BText
            weight="extrabold"
            testID="timer-countdown"
            style={[styles.time, shadowText, { fontSize: (sideControls ? Math.min(100, H * 0.26) : 120) * k, marginBottom: -24 * k }]}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {formatTime(0)}
          </BText>
          {!autoAdvance && pill('The alarm rings until you tap Next', { marginTop: 10 })}
        </View>
      );
    } else {
      main = (
        <View style={styles.center} onLayout={setBox('col')}>
          <Reanimated.View style={nameAnim} onLayout={setBox('name')}>
            <BText weight="extrabold" testID="timer-player-name" style={[styles.name, shadowText, { fontSize: nameSize, marginBottom: -nameSize * 0.25 }]} numberOfLines={1} adjustsFontSizeToFit>
              {currentPlayer.name}
            </BText>
          </Reanimated.View>
          <Reanimated.View style={timeAnim} onLayout={setBox('time')}>
            <BText weight="extrabold" testID="timer-countdown" style={[styles.time, shadowText, { fontSize: timeSize, marginTop: -timeSize * 0.16, marginBottom: -timeSize * 0.2 }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatTime(remainingSeconds)}
            </BText>
          </Reanimated.View>
          {sideControls && nextChip && <View style={{ marginTop: 12 }}>{nextChip}</View>}
        </View>
      );
    }

    body = (
      <>
        {phase === 'timesUp' && (
          !sideControls && <View style={[styles.topBadge, { top: topPad, left, right: contentRight }]}>{pill("Time's up!")}</View>
        )}
        {phase === 'running' && (
          <Reanimated.View style={[styles.topBadge, { top: topPad, left, right: isTablet ? contentRight : Math.max(insets.right, 0) }, pausedFade]} pointerEvents="none">
            <View style={[styles.pill, { flexDirection: 'row', gap: 10 }]}>
              <PauseIcon size={16} color={colors.ink} />
              <BText style={styles.pillText}>Paused</BText>
            </View>
          </Reanimated.View>
        )}
        <View style={contentBox}>{main}</View>

        {!sideControls && hasChip && !showAutoCard && phase !== 'timesUp' && (
          <Reanimated.View style={[styles.chipRow, { bottom: splitY ? (H - splitY.end + controlsH) / 2 - 22 : controlsH + 8, left, right: Math.max(insets.right, 0) }, runningFade]} pointerEvents="none">{nextChip}</Reanimated.View>
        )}

        {showAutoCard && (
          <CloudCard
            style={[
              styles.autoCard,
              sideControls
                ? { bottom: Math.max(insets.bottom, 12) + 4, width: Math.min(400, W - contentRight - left - 48), left: Math.max(left + 24, (W - contentRight) / 2 - 200) }
                : { bottom: controlsH + 6, left: left + 20, right: Math.max(insets.right, 0) + 20 },
            ]}
          >
            <View style={styles.autoRow}>
              <Avatar name={nextPlayer.name} color={nextPlayer.color} size={34} />
              <BText weight="extrabold" style={{ fontSize: 22 * (isTablet ? 1.2 : 1) }}>
                {`Moving on to ${nextPlayer.name} in ${Math.max(0, AUTO_ADVANCE_RING_SECONDS - timesUpElapsed)}s`}
              </BText>
            </View>
            <View
              testID="timer-autoadvance-bar"
              style={styles.barTrack}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: AUTO_ADVANCE_RING_SECONDS, now: timesUpElapsed }}
            >
              <Animated.View
                style={[
                  styles.barFill,
                  {
                    backgroundColor: nextPlayer.color,
                    width: barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                  },
                ]}
              />
            </View>
          </CloudCard>
        )}

        <View style={controlsStyle as any} testID="controls-container">
          {exitBtn}
          {resetBtn}
          {phase === 'timesUp' ? pauseBtn : <View style={{ width: mainBtn, height: mainBtn }} onLayout={setBox('slot')} />}
          {nextBtn}
        </View>

        {phase === 'running' && (
          <>
            <Reanimated.View
              pointerEvents="none"
              style={[styles.tapHint, { top: hintMid - 15 * (isTablet ? 1.3 : 1), height: 30 * (isTablet ? 1.3 : 1), left: areaL, right: W - areaR }, hintFade]}
            >
              <BText weight="bold" style={[styles.hintText, { fontSize: 22 * (isTablet ? 1.3 : 1), lineHeight: 30 * (isTablet ? 1.3 : 1) }]}>Tap to keep going</BText>
            </Reanimated.View>
            <Reanimated.View style={[styles.pauseMorph, pauseBtnAnim]}>
              <TouchableOpacity
                testID="timer-pause-button"
                onPress={handlePause}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={paused ? 'Resume' : 'Pause'}
                style={styles.pauseMorphTouch}
              >
                <Reanimated.View style={[styles.glyph, pauseGlyphAnim]} pointerEvents="none">
                  <PauseIcon size={mainBtn * 0.36} color={colors.white} />
                </Reanimated.View>
                <Reanimated.View
                  pointerEvents="none"
                  style={[
                    styles.playTri,
                    { borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: colors.white },
                    playGlyphAnim,
                  ]}
                />
              </TouchableOpacity>
            </Reanimated.View>
          </>
        )}
      </>
    );
  }

  const n = players.length;
  const sceneData: { prev: ScenePlayer | null; next: ScenePlayer } | null =
    phase === 'buffer'
      ? { prev: ranTurn.current && n > 1 ? players[(playerIndex - 1 + n) % n] : null, next: currentPlayer }
      : landing;
  if (phase === 'buffer' && sceneData) lastScene.current = sceneData;
  const exitBtnSmall = (
    <RoundButton size={44} onPress={handleExit} testID="timer-exit-button" label="End session">
      <CrossIcon size={18} />
    </RoundButton>
  );

  // Hidden until the saved Buffer/Auto-advance settings load, so the first screen is the right one (no flash).
  return (
    <View style={[styles.container, !settingsReady && { opacity: 0 }]}>
      <SkyBackground style={StyleSheet.absoluteFill} />
      <Animated.View
        pointerEvents="none"
        style={[styles.fill, { backgroundColor: phase === 'buffer' ? currentPlayer.color : timerColor, width: fillAnim, opacity: paused ? 0.62 : 1 }]}
      >
        <FillSheen />
      </Animated.View>
      {showAutoCard && (
        <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: nextPlayer.color, width: slideAnim }]}>
          <FillSheen />
        </Animated.View>
      )}
      {body}
      {sceneData && (
        <BufferScene
          p={bufP}
          f={landF}
          prev={sceneData.prev}
          next={sceneData.next}
          countdownText={formatTime(phase === 'buffer' ? bufferRemaining : 0)}
          onSkip={handleSkip}
          exitButton={phase === 'buffer' ? exitBtnSmall : null}
          interactive={phase === 'buffer'}
          reduceMotion={reduceMotion}
          width={W}
          height={H}
          insets={insets}
          split={split}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: -4, height: 0 },
  },
  content: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center' },
  time: { textAlign: 'center' },
  headline: { textAlign: 'center', paddingHorizontal: 36 },
  topBadge: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    backgroundColor: colors.cloud,
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.row,
  },
  pillText: { fontSize: 20 },
  chipRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.cloud,
    paddingLeft: 8,
    paddingRight: 18,
    paddingVertical: 6,
    borderRadius: radius.pill,
    ...shadow.row,
  },
  chipText: { fontSize: 19 },
  controls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  controlsSide: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  pauseMorph: {
    position: 'absolute',
    shadowColor: colors.ink,
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  pauseMorphTouch: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  glyph: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  playTri: { position: 'absolute', width: 0, height: 0 },
  tapHint: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  hintText: { color: colors.ink, textAlign: 'center', ...({ textShadowColor: 'rgba(255,255,255,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }) },
  autoCard: { position: 'absolute', paddingHorizontal: 18, paddingVertical: 14, gap: 12 },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  barTrack: { height: 14, borderRadius: 7, backgroundColor: colors.field, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 7 },
  skipRow: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 14 },
  skip: {
    flex: 1,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 12,
    ...shadow.card,
  },
});
