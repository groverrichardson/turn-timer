export interface Player {
  id: string;
  name: string;
  order: number;
  color: string; // hex color
}

// Backwards compatibility alias
export type Kid = Player;

export interface Session {
  players: Player[];
  turnDuration: number; // seconds
  currentPlayerIndex: number;
  isActive: boolean;
}

export interface Settings {
  timerColor: string; // hex color, default red
  soundEnabled: boolean;
}
