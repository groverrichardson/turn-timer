export interface SoundOption {
  id: string;
  name: string;
  file: number;
}

export const SOUND_OPTIONS: SoundOption[] = [
  { id: 'victory-8bit', name: 'Victory 8-Bit', file: require('../../assets/sounds/victory-8bit.mp3') },
  { id: 'victory-fanfare', name: 'Victory Fanfare', file: require('../../assets/sounds/victory-fanfare.mp3') },
  { id: 'triumphant', name: 'Triumphant', file: require('../../assets/sounds/triumphant.mp3') },
  { id: 'level-complete', name: 'Level Complete', file: require('../../assets/sounds/level-complete.mp3') },
  { id: 'fanfare', name: 'Fanfare', file: require('../../assets/sounds/fanfare.mp3') },
  { id: 'racing-result', name: 'Racing Victory', file: require('../../assets/sounds/racing-result-best.mp3') },
  { id: 'monkeys-spinning', name: 'Monkeys Spinning', file: require('../../assets/sounds/monkeys-spinning.mp3') },
  { id: 'merry-go', name: 'Merry Go Round', file: require('../../assets/sounds/merry-go.mp3') },
  { id: 'silly-fun', name: 'Silly Fun', file: require('../../assets/sounds/silly-fun.mp3') },
];

export const DEFAULT_SOUND_ID = 'victory-8bit';
