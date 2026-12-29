import AsyncStorage from '@react-native-async-storage/async-storage';
import { Player, Settings } from '../types';

function isValidPlayer(obj: unknown): obj is Player {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof (obj as any).id === 'string' &&
    typeof (obj as any).name === 'string' &&
    typeof (obj as any).order === 'number' &&
    typeof (obj as any).color === 'string'
  );
}

// Keep original storage key for backwards compatibility
const PLAYERS_STORAGE_KEY = '@turn_timer_kids';
const SETTINGS_STORAGE_KEY = '@turn_timer_settings';
const LAST_DURATION_STORAGE_KEY = '@turn_timer_last_duration';
const SOUND_PREFERENCE_STORAGE_KEY = '@turn_timer_sound_preference';
const TURN_SETTINGS_STORAGE_KEY = '@turn_timer_turn_settings';

export interface TurnSettings {
  autoAdvance: boolean;
  bufferSeconds: number; // 0 = Off
}

export const DEFAULT_TURN_SETTINGS: TurnSettings = { autoAdvance: false, bufferSeconds: 0 };

export const useStorage = () => {
  const saveTurnSettings = async (settings: TurnSettings): Promise<void> => {
    try {
      await AsyncStorage.setItem(TURN_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      throw new Error('Failed to save turn settings');
    }
  };

  const loadTurnSettings = async (): Promise<TurnSettings> => {
    try {
      const json = await AsyncStorage.getItem(TURN_SETTINGS_STORAGE_KEY);
      if (!json) return DEFAULT_TURN_SETTINGS;
      const parsed = JSON.parse(json);
      return {
        autoAdvance: typeof parsed?.autoAdvance === 'boolean' ? parsed.autoAdvance : DEFAULT_TURN_SETTINGS.autoAdvance,
        bufferSeconds:
          typeof parsed?.bufferSeconds === 'number' && parsed.bufferSeconds >= 0
            ? parsed.bufferSeconds
            : DEFAULT_TURN_SETTINGS.bufferSeconds,
      };
    } catch (error) {
      return DEFAULT_TURN_SETTINGS;
    }
  };

  const savePlayers = async (players: Player[]): Promise<void> => {
    try {
      await AsyncStorage.setItem(PLAYERS_STORAGE_KEY, JSON.stringify(players));
    } catch (error) {
      throw new Error('Failed to save names list');
    }
  };

  const loadPlayers = async (): Promise<Player[]> => {
    try {
      const playersJson = await AsyncStorage.getItem(PLAYERS_STORAGE_KEY);
      if (!playersJson) return [];
      const parsed = JSON.parse(playersJson);
      return Array.isArray(parsed) ? parsed.filter(isValidPlayer) : [];
    } catch (error) {
      throw new Error('Failed to load names list');
    }
  };

  // Backwards compatibility exports
  const saveKids = savePlayers;
  const loadKids = loadPlayers;

  const saveSettings = async (settings: Settings): Promise<void> => {
    try {
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      throw new Error('Failed to save settings');
    }
  };

  const loadSettings = async (): Promise<Settings | null> => {
    try {
      const settingsJson = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!settingsJson) return null;
      const parsed = JSON.parse(settingsJson);
      if (parsed && typeof parsed.timerColor === 'string' && typeof parsed.soundEnabled === 'boolean') {
        return parsed as Settings;
      }
      return null;
    } catch (error) {
      throw new Error('Failed to load settings');
    }
  };

  const saveLastDuration = async (duration: number): Promise<void> => {
    try {
      await AsyncStorage.setItem(LAST_DURATION_STORAGE_KEY, duration.toString());
    } catch (error) {
      throw new Error('Failed to save last duration');
    }
  };

  const loadLastDuration = async (): Promise<number | null> => {
    try {
      const duration = await AsyncStorage.getItem(LAST_DURATION_STORAGE_KEY);
      if (!duration) return null;
      const parsed = parseInt(duration, 10);
      return Number.isNaN(parsed) || parsed < 0 ? null : parsed;
    } catch (error) {
      throw new Error('Failed to load last duration');
    }
  };

  const saveSoundPreference = async (soundId: string): Promise<void> => {
    try {
      await AsyncStorage.setItem(SOUND_PREFERENCE_STORAGE_KEY, soundId);
    } catch (error) {
      throw new Error('Failed to save sound preference');
    }
  };

  const loadSoundPreference = async (): Promise<string | null> => {
    try {
      const soundId = await AsyncStorage.getItem(SOUND_PREFERENCE_STORAGE_KEY);
      return soundId;
    } catch (error) {
      throw new Error('Failed to load sound preference');
    }
  };

  return {
    savePlayers,
    loadPlayers,
    saveKids,
    loadKids,
    saveSettings,
    loadSettings,
    saveLastDuration,
    loadLastDuration,
    saveSoundPreference,
    loadSoundPreference,
    saveTurnSettings,
    loadTurnSettings,
  };
};
