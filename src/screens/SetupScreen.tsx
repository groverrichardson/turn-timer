import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TextInput,
  type TextInputInstance,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ScrollView,
  TouchableWithoutFeedback,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import DraggableFlatList, { RenderItemParams, ScaleDecorator } from 'react-native-draggable-flatlist';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Reanimated, { SharedValue } from 'react-native-reanimated';
import { Player } from '../types';
import { useStorage } from '../hooks/useStorage';
import { useLayout, useModalArea } from '../hooks/useLayout';
import { useReviewPrompt } from '../hooks/useReviewPrompt';
import { SkyBackground, CloudCard, CandyButton, BText, ScrimBackdrop } from '../components/ui';
import { GearIcon, BellIcon, PlayIcon, PlusIcon, GripIcon, CheckIcon } from '../components/icons';
import { colors, fonts, radius, shadow, textOn } from '../constants/theme';
import { PLAYER_COLORS } from '../constants/colors';
import { SOUND_OPTIONS, DEFAULT_SOUND_ID } from '../constants/sounds';
import { RootStackParamList } from '../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Setup'>;

export default function SetupScreen({ navigation }: Props) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [newName, setNewName] = useState('');
  const [rawDigits, setRawDigits] = useState('200');
  const [isFocused, setIsFocused] = useState(false);
  const [colorPickerVisible, setColorPickerVisible] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editFocused, setEditFocused] = useState(false);
  const [soundPickerVisible, setSoundPickerVisible] = useState(false);
  const [selectedSoundId, setSelectedSoundId] = useState(DEFAULT_SOUND_ID);
  const { loadPlayers, savePlayers, loadLastDuration, saveLastDuration, loadSoundPreference, saveSoundPreference } = useStorage();
  const { checkAndPromptReview, isLoaded: reviewLoaded } = useReviewPrompt();

  const { width, height, insets, isTablet, hasRail, split, halves } = useLayout();
  const area = useModalArea();
  const [nameFocused, setNameFocused] = useState(false);
  const isLandscape = width > height;
  const timerFontSize = isLandscape
    ? Math.min(height * 0.2, isTablet ? 130 : 84)
    : Math.min(height * 0.13, isTablet ? 150 : 104);

  useEffect(() => {
    if (reviewLoaded) {
      checkAndPromptReview();
    }
  }, [reviewLoaded]);

  const inputRef = useRef<TextInputInstance>(null);
  const colonOpacity = useRef(new Animated.Value(1)).current;
  const currentSoundRef = useRef<AudioPlayer | null>(null);
  const soundOperationRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (!soundPickerVisible) {
      // Chain cleanup to the sound operation queue
      soundOperationRef.current = soundOperationRef.current.then(async () => {
        if (currentSoundRef.current) {
          try {
            currentSoundRef.current.pause();
            currentSoundRef.current.remove();
          } catch {
            // Ignore errors from already-stopped sounds
          }
          currentSoundRef.current = null;
        }
      });
    }
  }, [soundPickerVisible]);

  const loadInitialData = async () => {
    try {
      const savedPlayers = await loadPlayers();
      const savedDuration = await loadLastDuration();
      const savedSound = await loadSoundPreference();

      if (savedPlayers.length > 0) {
        const migratedPlayers = savedPlayers.map((player, index) => ({
          ...player,
          color: player.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
        }));
        setPlayers(migratedPlayers);
        if (migratedPlayers.some((player, index) => player.color !== savedPlayers[index]?.color)) {
          savePlayers(migratedPlayers);
        }
      }

      if (savedDuration !== null) {
        // Convert seconds to MMSS format for rawDigits
        const minutes = Math.floor(savedDuration / 60);
        const seconds = savedDuration % 60;
        const formattedDigits = minutes > 0
          ? `${minutes}${seconds.toString().padStart(2, '0')}`
          : seconds.toString();
        setRawDigits(formattedDigits);
      }

      if (savedSound !== null) {
        setSelectedSoundId(savedSound);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load saved data');
    }
  };

  const handleAddName = async () => {
    if (newName.trim() === '') {
      Alert.alert('Error', 'Please enter a name');
      return;
    }

    // Smart color selection logic
    let selectedColor: string;

    if (players.length === 0) {
      // First player gets the first color
      selectedColor = PLAYER_COLORS[0];
    } else {
      // Get colors already used by existing players
      const usedColors = new Set(players.map(player => player.color));

      // Find colors that are NOT yet used
      const unusedColors = PLAYER_COLORS.filter(color => !usedColors.has(color));

      if (unusedColors.length > 0) {
        // If there are unused colors, pick the first one (in PLAYER_COLORS order)
        selectedColor = unusedColors[0];
      } else {
        // All colors are used, find the last player's color and pick the next one
        const lastPlayerColor = players[players.length - 1].color;
        const lastColorIndex = PLAYER_COLORS.indexOf(lastPlayerColor);

        if (lastColorIndex !== -1) {
          // Pick the next color in sequence (wrapping around)
          selectedColor = PLAYER_COLORS[(lastColorIndex + 1) % PLAYER_COLORS.length];
        } else {
          // Fallback if last player's color isn't in PLAYER_COLORS (shouldn't happen)
          selectedColor = PLAYER_COLORS[0];
        }
      }
    }

    const newPlayer: Player = {
      id: Date.now().toString(),
      name: newName.trim(),
      order: players.length,
      color: selectedColor,
    };

    const updatedPlayers = [...players, newPlayer];
    setPlayers(updatedPlayers);
    savePlayers(updatedPlayers);
    setNewName('');
    Keyboard.dismiss();
  };

  const handleRemovePlayer = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updatedPlayers = players
      .filter(player => player.id !== id)
      .map((player, index) => ({ ...player, order: index }));
    setPlayers(updatedPlayers);
    savePlayers(updatedPlayers);
  };

  const handleDragEnd = ({ data }: { data: Player[]; from: number; to: number }) => {
    const updatedPlayers = data.map((player, index) => ({ ...player, order: index }));
    setPlayers(updatedPlayers);
    savePlayers(updatedPlayers);
  };

  const handleOpenColorPicker = (playerId: string) => {
    const player = players.find((p) => p.id === playerId);
    setEditName(player ? player.name : '');
    setSelectedPlayerId(playerId);
    setColorPickerVisible(true);
  };

  const closeEditor = () => {
    setColorPickerVisible(false);
    setSelectedPlayerId(null);
  };

  // Saves the (trimmed) name and, optionally, a new color. An empty name keeps the old one.
  const commitEdit = (color?: string) => {
    if (selectedPlayerId) {
      const trimmed = editName.trim();
      const updatedPlayers = players.map(player =>
        player.id === selectedPlayerId
          ? { ...player, name: trimmed || player.name, color: color ?? player.color }
          : player
      );
      setPlayers(updatedPlayers);
      savePlayers(updatedPlayers);
    }
    closeEditor();
  };

  const handleSelectColor = (color: string) => commitEdit(color);

  const parseDigitsToSeconds = (digits: string): number => {
    if (!digits) return 0;
    const num = parseInt(digits);
    if (isNaN(num)) return 0;

    if (digits.length <= 2) {
      return num;
    } else {
      const minutes = parseInt(digits.slice(0, -2));
      const seconds = parseInt(digits.slice(-2));
      return minutes * 60 + seconds;
    }
  };

  const handleStartSession = async () => {
    if (players.length === 0) {
      Alert.alert('Error', 'Please add at least one name');
      return;
    }

    const totalSeconds = parseDigitsToSeconds(rawDigits);

    if (totalSeconds <= 0) {
      Alert.alert('Error', 'Please set a turn duration');
      return;
    }

    proceedWithStartSession(totalSeconds);
  };

  const proceedWithStartSession = async (totalSeconds: number) => {
    await saveLastDuration(totalSeconds);
    await saveSoundPreference(selectedSoundId);
    navigation.navigate('Timer', { players, turnDuration: totalSeconds, soundId: selectedSoundId });
  };

  const handleSelectSound = async (soundId: string) => {
    if (currentSoundRef.current) {
      try {
        currentSoundRef.current.pause();
        currentSoundRef.current.remove();
      } catch {
        // Ignore errors from already-released players
      }
      currentSoundRef.current = null;
    }
    setSelectedSoundId(soundId);
    setSoundPickerVisible(false);
  };

  const handlePreviewSound = (soundId: string) => {
    // Chain sound operations to prevent overlap
    soundOperationRef.current = soundOperationRef.current.then(async () => {
      try {
        // Stop any currently playing sound first
        if (currentSoundRef.current) {
          try {
            currentSoundRef.current.pause();
            currentSoundRef.current.remove();
          } catch {
            // Ignore errors from stopping already-stopped sounds
          }
          currentSoundRef.current = null;
        }

        const soundOption = SOUND_OPTIONS.find(s => s.id === soundId);
        if (soundOption) {
          const player = createAudioPlayer(soundOption.file);
          currentSoundRef.current = player;
          const sub = player.addListener('playbackStatusUpdate', (status) => {
            if (status.didJustFinish) {
              sub.remove();
              try {
                player.remove();
              } catch {
                // Ignore errors from already-released players
              }
              if (currentSoundRef.current === player) {
                currentSoundRef.current = null;
              }
            }
          });
          player.play();
        }
      } catch (error) {
        Alert.alert('Error', 'Failed to play sound preview');
      }
    });
  };

  const renderRightActions = (
    _progress: SharedValue<number>,
    _drag: SharedValue<number>,
    _player: Player
  ) => (
    <Reanimated.View style={styles.deleteAction}>
      <BText weight="extrabold" style={styles.deleteActionText}>Delete</BText>
    </Reanimated.View>
  );

  const renderPlayerItem = ({ item, drag, isActive }: RenderItemParams<Player>) => (
    <ScaleDecorator>
      <ReanimatedSwipeable
        renderRightActions={(progress, dragValue) => renderRightActions(progress, dragValue, item)}
        onSwipeableOpen={() => handleRemovePlayer(item.id)}
        overshootRight={true}
        overshootFriction={8}
        friction={2}
        containerStyle={styles.swipeContainer}
      >
        <View style={[styles.playerItem, isActive && styles.playerItemActive]}>
          <TouchableOpacity
            style={styles.playerNameContainer}
            onPress={() => handleOpenColorPicker(item.id)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, edit name and color`}
          >
            <View style={[styles.avatar, { backgroundColor: item.color }]}>
              <BText weight="extrabold" style={[styles.avatarText, { color: textOn(item.color) }]}>
                {item.name.trim().charAt(0).toUpperCase()}
              </BText>
            </View>
            <BText weight="extrabold" style={styles.playerName} numberOfLines={1}>{item.name}</BText>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.dragHandle}
            onLongPress={drag}
            delayLongPress={100}
            accessibilityLabel={`Reorder ${item.name}`}
          >
            <GripIcon />
          </TouchableOpacity>
        </View>
      </ReanimatedSwipeable>
    </ScaleDecorator>
  );

  const handleTimerChange = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '');
    if (digitsOnly.length <= 5) {
      setRawDigits(digitsOnly);
    }
  };

  const handleTimerFocus = () => {
    setIsFocused(true);
    setRawDigits('');
  };

  const handleTimerBlur = () => {
    setIsFocused(false);
    if (!rawDigits) {
      setRawDigits('200');
    }
  };

  const setPresetTime = (seconds: number) => {
    let formattedDigits: string;
    if (seconds < 60) {
      // Less than a minute, just use seconds
      formattedDigits = seconds.toString();
    } else {
      // Convert to MMSS format
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      formattedDigits = `${minutes}${remainingSeconds.toString().padStart(2, '0')}`;
    }
    setRawDigits(formattedDigits);
  };

  const focusTimerInput = () => {
    inputRef.current?.focus();
  };

  const getDisplayParts = () => {
    if (!rawDigits) {
      return { minutes: isFocused ? '' : '0', seconds: '00' };
    }

    if (rawDigits.length === 1) {
      return { minutes: isFocused ? '' : '0', seconds: '0' + rawDigits };
    }

    if (rawDigits.length === 2) {
      return { minutes: isFocused ? '' : '0', seconds: rawDigits };
    }

    const minutes = rawDigits.slice(0, -2);
    const seconds = rawDigits.slice(-2);
    return { minutes, seconds };
  };


  const display = getDisplayParts();
  const selectedPlayer = players.find((p) => p.id === selectedPlayerId);

  const header = (
    <View style={styles.titleRow}>
      <View style={styles.titleSpacer} />
      <BText weight="extrabold" style={styles.title} accessibilityRole="header">Turn Timer</BText>
      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => navigation.navigate('Settings')}
        accessibilityRole="button"
        accessibilityLabel="Settings"
        testID="settings-button"
      >
        <GearIcon size={24} color={colors.ink} />
      </TouchableOpacity>
    </View>
  );

  const timerCard = (
    <CloudCard style={styles.timerCard}>
      <BText weight="bold" style={styles.timerLabel}>Turn length (tap the numbers)</BText>
      <TouchableOpacity onPress={focusTimerInput} activeOpacity={1} testID="setup-timer-display">
        <View style={[styles.timerDisplay, { marginBottom: -timerFontSize * 0.32 }]}>
          <BText weight="extrabold" style={[styles.timerText, { fontSize: timerFontSize, lineHeight: timerFontSize * 1.2 }]}>{display.minutes}</BText>
          <Animated.View style={{ opacity: colonOpacity }}>
            <BText weight="extrabold" style={[styles.timerText, { fontSize: timerFontSize, lineHeight: timerFontSize * 1.2 }]}>:</BText>
          </Animated.View>
          <BText weight="extrabold" style={[styles.timerText, { fontSize: timerFontSize, lineHeight: timerFontSize * 1.2 }]}>{display.seconds}</BText>
        </View>
      </TouchableOpacity>
      <TextInput
        ref={inputRef}
        style={styles.hiddenInput}
        value={rawDigits}
        onChangeText={handleTimerChange}
        onFocus={handleTimerFocus}
        onBlur={handleTimerBlur}
        keyboardType="number-pad"
        maxLength={5}
        testID="setup-timer-input"
      />
      <TouchableOpacity
        onPress={() => setSoundPickerVisible(true)}
        style={styles.soundPill}
        accessibilityRole="button"
        accessibilityLabel="Alert Sound"
        testID="setup-sound-link"
      >
        <BellIcon size={24} color={colors.ink} />
      </TouchableOpacity>
      <View style={styles.presetRow}>
        {[
          { label: '30s', seconds: 30, id: 'setup-preset-30s' },
          { label: '1:00', seconds: 60, id: 'setup-preset-1m' },
          { label: '5:00', seconds: 300, id: 'setup-preset-5m' },
          { label: '10:00', seconds: 600, id: 'setup-preset-10m' },
        ].map((preset) => (
          <TouchableOpacity
            key={preset.id}
            style={styles.presetChip}
            onPress={() => setPresetTime(preset.seconds)}
            accessibilityRole="button"
            testID={preset.id}
          >
            <BText weight="bold" style={styles.presetText} maxFontSizeMultiplier={1.3}>{preset.label}</BText>
          </TouchableOpacity>
        ))}
      </View>
    </CloudCard>
  );

  const canAdd = !!newName.trim();
  const addRow = (
    <View style={styles.addNameSection}>
      <TextInput
        style={[styles.input, nameFocused && styles.inputFocused]}
        placeholder="Add a name"
        placeholderTextColor={colors.placeholder}
        value={newName}
        onChangeText={setNewName}
        onSubmitEditing={handleAddName}
        onFocus={() => setNameFocused(true)}
        onBlur={() => setNameFocused(false)}
        returnKeyType="done"
        maxLength={30}
        testID="setup-name-input"
      />
      <View style={styles.addWrap}>
        <TouchableOpacity
          onPress={handleAddName}
          disabled={!canAdd}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add name"
          style={styles.addTouch}
          testID="setup-add-button"
        >
          <LinearGradient
            colors={canAdd ? [colors.violetTop, colors.violetBottom] : ['#C9CFEA', '#B7BEDC']}
            style={styles.addButton}
          >
            <PlusIcon size={22} color={colors.white} stroke={4} />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );

  const list = (
    <View style={styles.namesListContainer}>
      {players.length > 0 ? (
        <DraggableFlatList
          data={players}
          keyExtractor={(item) => item.id}
          onDragEnd={handleDragEnd}
          renderItem={renderPlayerItem}
          dragItemOverflow={true}
          style={{ overflow: 'visible' }}
          animationConfig={{
            damping: 20,
            mass: 0.3,
            stiffness: 200,
            overshootClamping: true,
          }}
        />
      ) : (
        <CloudCard style={styles.emptyCard}>
          <View style={styles.emptyDots}>
            {PLAYER_COLORS.slice(0, 3).map((c) => (
              <View key={c} style={[styles.emptyDot, { backgroundColor: c }]} />
            ))}
          </View>
          <BText weight="extrabold" style={styles.emptyTitle}>No names added yet</BText>
          <BText weight="medium" style={styles.emptyText}>Type a name above, then tap +</BText>
        </CloudCard>
      )}
    </View>
  );

  const startButton = (
    <CandyButton onPress={handleStartSession} accessibilityRole="button" accessibilityLabel="Start Timer" testID="setup-start-button" style={styles.startButton}>
      <PlayIcon size={30} color={colors.ink} />
    </CandyButton>
  );

  const padding = {
    paddingTop: Math.max(insets.top, 12) + 4,
    paddingBottom: Math.max(insets.bottom, 12) + 4,
    paddingLeft: Math.max(insets.left, 0) + (hasRail ? 16 : 20),
    paddingRight: Math.max(insets.right, 0) + (hasRail ? 8 : 20),
  };
  // Split layouts: each column (or the top block) stops at the fold.
  const leftHalf = isLandscape && halves ? { flex: 0, width: halves.start - 12 - padding.paddingLeft } : null;
  const columnGap = isLandscape && halves ? halves.end - halves.start + 24 : 24;
  const topHalf = split?.axis === 'horizontal' ? { height: split.start - 12 - padding.paddingTop, marginBottom: split.end - split.start + 24 } : null;

  return (
    <SkyBackground>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={[styles.content, padding]}>
          {isLandscape ? (
            <View style={[styles.columns, { gap: columnGap }]}>
              <View style={[styles.column, leftHalf]}>
                {header}
                {timerCard}
              </View>
              <View style={styles.column}>
                {addRow}
                {list}
                {startButton}
              </View>
            </View>
          ) : (
            <View style={[styles.portraitColumn, isTablet && styles.tabletColumn]}>
              <View style={topHalf}>
                {header}
                {timerCard}
              </View>
              {addRow}
              {list}
              {startButton}
            </View>
          )}
        </View>
      </TouchableWithoutFeedback>

      <Modal
        visible={colorPickerVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={closeEditor}
      >
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} enabled={area.avoidKeyboard}>
          <TouchableOpacity style={[styles.modalOverlay, area.padding]} activeOpacity={1} onPress={closeEditor}>
            <ScrimBackdrop />
            <TouchableWithoutFeedback>
              <CloudCard style={[styles.pickerCard, area.compact && styles.pickerCardCompact]}>
                <BText weight="extrabold" style={styles.pickerTitle} numberOfLines={1}>Edit {selectedPlayer?.name ?? ''}</BText>
                <TextInput
                  style={[styles.input, styles.editInput, editFocused && styles.inputFocused]}
                  value={editName}
                  onChangeText={setEditName}
                  onFocus={() => setEditFocused(true)}
                  onBlur={() => setEditFocused(false)}
                  placeholder="Name"
                  placeholderTextColor={colors.placeholder}
                  returnKeyType="done"
                  onSubmitEditing={() => commitEdit()}
                  maxLength={30}
                  autoCorrect={false}
                  selectTextOnFocus
                  accessibilityLabel="Name"
                  testID="setup-edit-name-input"
                />
                <View style={styles.colorSwatches}>
                  {PLAYER_COLORS.map((color) => {
                    const chosen = selectedPlayer?.color === color;
                    return (
                      <TouchableOpacity
                        key={color}
                        style={[styles.swatchRing, area.compact && styles.swatchRingCompact, chosen && styles.swatchRingChosen]}
                        onPress={() => handleSelectColor(color)}
                        accessibilityRole="button"
                        accessibilityLabel={`Color ${color}`}
                        accessibilityState={{ selected: chosen }}
                      >
                        <View style={[styles.colorSwatch, area.compact && styles.colorSwatchCompact, { backgroundColor: color }]}>
                          {chosen && <CheckIcon size={22} color={textOn(color)} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <CandyButton
                  onPress={() => commitEdit()}
                  accessibilityRole="button"
                  accessibilityLabel="Save"
                  testID="setup-edit-name-save"
                  style={styles.editSave}
                >
                  <BText weight="extrabold" style={styles.editSaveText}>Save</BText>
                </CandyButton>
              </CloudCard>
            </TouchableWithoutFeedback>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={soundPickerVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSoundPickerVisible(false)}
      >
        <TouchableOpacity style={[styles.modalOverlay, area.padding]} activeOpacity={1} onPress={() => setSoundPickerVisible(false)}>
          <ScrimBackdrop />
          <TouchableWithoutFeedback>
            <CloudCard style={[styles.pickerCard, { maxHeight: area.height * 0.86 }]}>
              <BText weight="extrabold" style={styles.pickerTitle}>Select Jingle</BText>
              <ScrollView style={styles.soundScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.soundOptions}>
                  {SOUND_OPTIONS.map((sound) => {
                    const selected = selectedSoundId === sound.id;
                    return (
                      <TouchableOpacity
                        key={sound.id}
                        style={[styles.soundOption, selected && styles.soundOptionSelected]}
                        onPress={() => handleSelectSound(sound.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                      >
                        <BText weight="extrabold" style={styles.soundOptionText} numberOfLines={1}>{sound.name}</BText>
                        {selected && (
                          <View style={styles.selectedDot}>
                            <CheckIcon size={12} color={colors.white} />
                          </View>
                        )}
                        <TouchableOpacity
                          onPress={() => handlePreviewSound(sound.id)}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityLabel={`Preview ${sound.name}`}
                        >
                          <LinearGradient colors={[colors.goTop, colors.goBottom]} style={styles.soundPreviewButton}>
                            <PlayIcon size={14} color={colors.ink} />
                          </LinearGradient>
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </CloudCard>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </Modal>

    </SkyBackground>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  portraitColumn: { flex: 1, width: '100%' },
  tabletColumn: { maxWidth: 620, alignSelf: 'center' },
  columns: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: 1000, alignSelf: 'center' },
  column: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleSpacer: { width: 48 },
  settingsButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.row,
  },
  title: { fontSize: 32, lineHeight: 40, textAlign: 'center' },
  timerCard: { alignItems: 'center', paddingVertical: 14, paddingHorizontal: 14, marginBottom: 14 },
  timerLabel: { fontSize: 15, color: colors.soft },
  timerDisplay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  timerText: { textAlign: 'center' },
  hiddenInput: { position: 'absolute', opacity: 0, width: 0, height: 0 },
  soundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.field,
    marginTop: 4,
  },
  presetRow: { flexDirection: 'row', gap: 8, marginTop: 12, width: '100%' },
  presetChip: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: { fontSize: 17, color: colors.soft },
  addNameSection: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  input: {
    flex: 1,
    minHeight: 56,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: 'transparent',
    paddingHorizontal: 20,
    fontFamily: fonts.bold,
    fontSize: 19,
    color: colors.ink,
  },
  inputFocused: { borderColor: colors.violetTop },
  addWrap: { width: 56, height: 56 },
  addTouch: { width: 56, height: 56, borderRadius: 28 },
  addButton: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  namesListContainer: { flex: 1, marginBottom: 12, overflow: 'visible' },
  emptyCard: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, marginTop: 8 },
  emptyDots: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  emptyDot: { width: 30, height: 30, borderRadius: 15 },
  emptyTitle: { fontSize: 22 },
  emptyText: { fontSize: 17, color: colors.soft, textAlign: 'center' },
  swipeContainer: { marginBottom: 10 },
  playerItem: {
    backgroundColor: colors.white,
    borderRadius: radius.row + 6,
    minHeight: 64,
    paddingLeft: 12,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadow.row,
  },
  playerItemActive: { ...shadow.card },
  playerNameContainer: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Baloo 2 glyphs ride high in their line box; the nudge puts the cap height on the true center.
  avatarText: { fontSize: 20, lineHeight: 24, textAlign: 'center', transform: [{ translateY: 4.4 }] },
  // Baloo 2 rides high in its line box: nudge so cap-height whitespace above/below is equal in the row.
  playerName: { flex: 1, fontSize: 23, lineHeight: 30, includeFontPadding: false, transform: [{ translateY: 3.8 }] },
  dragHandle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  deleteAction: {
    backgroundColor: colors.deleteRed,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 22,
    paddingLeft: 24,
    width: 110,
    marginLeft: -24,
    borderRadius: radius.row + 6,
    height: '100%',
  },
  deleteActionText: { color: colors.white, fontSize: 18 },
  startButton: { marginTop: 4 },
  fill: { flex: 1 },
  editInput: { flex: 0, marginTop: 14, marginBottom: 4, backgroundColor: colors.white },
  editSave: { marginTop: 14 },
  editSaveText: { fontSize: 24, lineHeight: 30, color: colors.ink, transform: [{ translateY: 4.7 }] },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerCard: {
    backgroundColor: '#F4F2F7',
    padding: 20,
    width: '88%',
    maxWidth: 400,
  },
  pickerCardCompact: { paddingVertical: 14 },
  pickerTitle: { fontSize: 28, lineHeight: 34, textAlign: 'center' },
  pickerSubtitle: { fontSize: 17, color: colors.soft, textAlign: 'center', marginBottom: 8 },
  colorSwatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8, rowGap: 6, marginTop: 10 },
  swatchRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'transparent',
  },
  swatchRingCompact: { width: 58, height: 58, borderRadius: 29 },
  swatchRingChosen: { borderColor: colors.ink },
  colorSwatch: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatchCompact: { width: 46, height: 46, borderRadius: 23 },
  soundScroll: { marginTop: 12 },
  soundOptions: { gap: 8 },
  soundOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.field,
    borderRadius: radius.pill,
    minHeight: 56,
    paddingLeft: 20,
    paddingRight: 6,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  soundOptionSelected: { backgroundColor: colors.white, borderColor: colors.violetTop },
  soundOptionText: { flex: 1, fontSize: 19 },
  selectedDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.violetBottom,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundPreviewButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
