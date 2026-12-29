// Pure turn-flow state machine: running -> timesUp -> (buffer) -> next turn.
// All time is advanced by TICK actions (one per second), so it is easy to test.
import { AUTO_ADVANCE_RING_SECONDS } from '../constants/theme';

export type TurnPhase = 'running' | 'timesUp' | 'buffer';

export interface TurnFlowConfig {
  playerCount: number;
  turnDuration: number;
  autoAdvance: boolean;
  bufferSeconds: number; // 0 = Off
}

export interface TurnFlowState {
  phase: TurnPhase;
  playerIndex: number;
  remainingSeconds: number; // turn time left (never touched by the buffer)
  bufferRemaining: number; // buffer seconds left (only in 'buffer')
  timesUpElapsed: number; // seconds since the alarm started (only in 'timesUp')
  paused: boolean;
  pristine: boolean; // session just started, nothing has happened yet (lets late-loaded settings re-init)
  cfg: TurnFlowConfig;
}

export type TurnFlowAction =
  | { type: 'TICK' }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'RESET' }
  | { type: 'NEXT' }
  | { type: 'SKIP_BUFFER' }
  | { type: 'SET_CONFIG'; cfg: Partial<TurnFlowConfig> };

// The Buffer shows before EVERY turn, including the first, whenever it is on.
export function initTurnFlow(cfg: TurnFlowConfig): TurnFlowState {
  const buffered = cfg.bufferSeconds > 0;
  return {
    phase: buffered ? 'buffer' : 'running',
    playerIndex: 0,
    remainingSeconds: cfg.turnDuration,
    bufferRemaining: buffered ? cfg.bufferSeconds : 0,
    timesUpElapsed: 0,
    paused: false,
    pristine: true,
    cfg,
  };
}

function startTurn(s: TurnFlowState, playerIndex: number): TurnFlowState {
  return {
    ...s,
    phase: 'running',
    playerIndex,
    remainingSeconds: s.cfg.turnDuration,
    bufferRemaining: 0,
    timesUpElapsed: 0,
    paused: false,
    pristine: false,
  };
}

// Move to the next kid: through the Buffer if it is on, else straight into the turn.
function goNext(s: TurnFlowState): TurnFlowState {
  const next = (s.playerIndex + 1) % s.cfg.playerCount;
  if (s.cfg.bufferSeconds > 0) {
    return {
      ...s,
      phase: 'buffer',
      playerIndex: next,
      remainingSeconds: s.cfg.turnDuration,
      bufferRemaining: s.cfg.bufferSeconds,
      timesUpElapsed: 0,
      paused: false,
      pristine: false,
    };
  }
  return startTurn(s, next);
}

export function turnFlowReducer(s: TurnFlowState, a: TurnFlowAction): TurnFlowState {
  switch (a.type) {
    case 'SET_CONFIG': {
      const cfg = { ...s.cfg, ...a.cfg };
      // Settings load a moment after the screen mounts: if nothing has happened yet, start over with them.
      if (s.pristine) return initTurnFlow(cfg);
      return { ...s, cfg };
    }
    case 'TICK': {
      s = s.pristine ? { ...s, pristine: false } : s;
      if (s.phase === 'running') {
        if (s.paused) return s;
        const left = Math.max(0, s.remainingSeconds - 1);
        if (left === 0) return { ...s, remainingSeconds: 0, phase: 'timesUp', timesUpElapsed: 0 };
        return { ...s, remainingSeconds: left };
      }
      if (s.phase === 'timesUp') {
        if (!s.cfg.autoAdvance) return s; // alarm loops until Next
        const elapsed = s.timesUpElapsed + 1;
        if (elapsed >= AUTO_ADVANCE_RING_SECONDS) return goNext(s);
        return { ...s, timesUpElapsed: elapsed };
      }
      // buffer
      const b = s.bufferRemaining - 1;
      if (b <= 0) return startTurn(s, s.playerIndex);
      return { ...s, bufferRemaining: b };
    }
    case 'TOGGLE_PAUSE':
      return s.phase === 'running' ? { ...s, paused: !s.paused, pristine: false } : s;
    case 'RESET':
      if (s.phase === 'buffer') return s;
      return { ...s, phase: 'running', remainingSeconds: s.cfg.turnDuration, timesUpElapsed: 0, paused: false, pristine: false };
    case 'NEXT':
      if (s.phase === 'buffer') return startTurn(s, s.playerIndex);
      return goNext(s);
    case 'SKIP_BUFFER':
      return s.phase === 'buffer' ? startTurn(s, s.playerIndex) : s;
    default:
      return s;
  }
}
