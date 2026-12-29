// Bubble Sky design tokens.

export const colors = {
  ink: '#2B2D5C',
  soft: '#565A8C',
  cloud: 'rgba(255,255,255,0.88)',
  field: '#EEF4FF',
  go: '#3DD68C',
  goTop: '#55E6A0',
  goBottom: '#22C278',
  violetTop: '#8E7BFF',
  violetBottom: '#6B55F0',
  danger: '#C62839',
  deleteRed: '#D92D45',
  gold: '#FFE27A',
  goldDeep: '#FFB36B',
  white: '#FFFFFF',
  scrim: 'rgba(43,45,92,0.4)',
  toggleOff: '#B7BEDC',
  placeholder: '#5C6090',
};

// Sky-to-pink background, top-left to bottom-right (170deg in the mockup).
export const skyGradient = {
  colors: ['#9FDBFF', '#C9E9FF', '#FFE0EE'] as const,
  locations: [0, 0.38, 1] as const,
  start: { x: 0.1, y: 0 },
  end: { x: 0.9, y: 1 },
};

export const fonts = {
  medium: 'Baloo2_500Medium',
  semibold: 'Baloo2_600SemiBold',
  bold: 'Baloo2_700Bold',
  extrabold: 'Baloo2_800ExtraBold',
};

export const radius = {
  card: 30,
  row: 22,
  pill: 999,
  input: 22,
};

export const shadow = {
  card: {
    shadowColor: '#2B2D5C',
    shadowOpacity: 0.12,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  row: {
    shadowColor: '#2B2D5C',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
};

// Pick white or ink text for a colored avatar, whichever has more contrast.
export function textOn(hex: string): string {
  const lum = (h: string) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const L = lum(hex);
  const vsWhite = 1.05 / (L + 0.05);
  const vsInk = (L + 0.05) / (lum(colors.ink) + 0.05);
  return vsWhite >= vsInk ? colors.white : colors.ink;
}

// Turn settings.
export const BUFFER_OPTIONS = [0, 30, 60, 90, 120] as const; // seconds; 0 = Off
export type BufferSeconds = (typeof BUFFER_OPTIONS)[number];
export const AUTO_ADVANCE_RING_SECONDS = 5;

export function formatBuffer(sec: number): string {
  if (sec === 0) return 'Off';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
