import { initTurnFlow, turnFlowReducer, TurnFlowAction, TurnFlowConfig, TurnFlowState } from '../../hooks/useTurnFlow';
import { AUTO_ADVANCE_RING_SECONDS } from '../../constants/theme';

const base: TurnFlowConfig = { playerCount: 3, turnDuration: 10, autoAdvance: false, bufferSeconds: 0 };
const run = (s: TurnFlowState, ...a: TurnFlowAction[]) => a.reduce(turnFlowReducer, s);
// A session already past its opening buffer (the first Get ready skipped).
const inTurn = (cfg: TurnFlowConfig) => run(initTurnFlow(cfg), { type: 'SKIP_BUFFER' });
const ticks = (s: TurnFlowState, n: number) => {
  for (let i = 0; i < n; i++) s = turnFlowReducer(s, { type: 'TICK' });
  return s;
};

describe('turn flow', () => {
  it('counts down and reaches Time\'s up at 0', () => {
    const s = ticks(initTurnFlow(base), 10);
    expect(s.phase).toBe('timesUp');
    expect(s.remainingSeconds).toBe(0);
  });

  it('pause stops the clock', () => {
    const s = ticks(run(initTurnFlow(base), { type: 'TOGGLE_PAUSE' }), 5);
    expect(s.remainingSeconds).toBe(10);
    expect(ticks(run(s, { type: 'TOGGLE_PAUSE' }), 1).remainingSeconds).toBe(9);
  });

  it('auto-advance off waits for Next, no matter how long', () => {
    const s = ticks(initTurnFlow(base), 10 + 60);
    expect(s.phase).toBe('timesUp');
    expect(s.playerIndex).toBe(0);
    const n = run(s, { type: 'NEXT' });
    expect(n.phase).toBe('running');
    expect(n.playerIndex).toBe(1);
    expect(n.remainingSeconds).toBe(10);
  });

  it('auto-advance on moves on after the ring seconds', () => {
    const cfg = { ...base, autoAdvance: true };
    let s = ticks(initTurnFlow(cfg), 10);
    s = ticks(s, AUTO_ADVANCE_RING_SECONDS - 1);
    expect(s.phase).toBe('timesUp');
    s = ticks(s, 1);
    expect(s.phase).toBe('running');
    expect(s.playerIndex).toBe(1);
  });

  it('Next skips the auto-advance wait', () => {
    const s = run(ticks(initTurnFlow({ ...base, autoAdvance: true }), 11), { type: 'NEXT' });
    expect(s.phase).toBe('running');
    expect(s.playerIndex).toBe(1);
  });

  it('buffer off skips the Get ready screen', () => {
    const s = run(initTurnFlow(base), { type: 'NEXT' });
    expect(s.phase).toBe('running');
  });

  it('Next goes through the buffer, which never subtracts from turn time', () => {
    let s = run(inTurn({ ...base, bufferSeconds: 30 }), { type: 'NEXT' });
    expect(s.phase).toBe('buffer');
    expect(s.playerIndex).toBe(1);
    s = ticks(s, 29);
    expect(s.phase).toBe('buffer');
    expect(s.remainingSeconds).toBe(10);
    s = ticks(s, 1);
    expect(s.phase).toBe('running');
    expect(s.remainingSeconds).toBe(10);
    expect(s.playerIndex).toBe(1);
  });

  it('auto-advance on + buffer: Time\'s up -> buffer -> turn', () => {
    const cfg = { ...base, autoAdvance: true, bufferSeconds: 60 };
    let s = ticks(inTurn(cfg), 10 + AUTO_ADVANCE_RING_SECONDS);
    expect(s.phase).toBe('buffer');
    expect(s.bufferRemaining).toBe(60);
    s = ticks(s, 60);
    expect(s.phase).toBe('running');
    expect(s.remainingSeconds).toBe(10);
  });

  it('Skip ends the buffer and starts the turn', () => {
    let s = run(inTurn({ ...base, bufferSeconds: 90 }), { type: 'NEXT' }, { type: 'SKIP_BUFFER' });
    expect(s.phase).toBe('running');
    expect(s.playerIndex).toBe(1);
    expect(s.remainingSeconds).toBe(10);
  });

  it('wraps around to the first player', () => {
    const s = run(initTurnFlow({ ...base, playerCount: 2 }), { type: 'NEXT' }, { type: 'NEXT' });
    expect(s.playerIndex).toBe(0);
  });

  it('reset restores the full turn', () => {
    const s = run(ticks(initTurnFlow(base), 4), { type: 'RESET' });
    expect(s.remainingSeconds).toBe(10);
  });

  it('buffer on: the session starts in Get ready for the first kid', () => {
    const s = initTurnFlow({ ...base, bufferSeconds: 5 });
    expect(s.phase).toBe('buffer');
    expect(s.playerIndex).toBe(0);
    expect(s.bufferRemaining).toBe(5);
    expect(s.remainingSeconds).toBe(10);
    const after = ticks(s, 5);
    expect(after.phase).toBe('running');
    expect(after.playerIndex).toBe(0);
    expect(after.remainingSeconds).toBe(10);
  });

  it('buffer off: the session starts running immediately', () => {
    expect(initTurnFlow(base).phase).toBe('running');
  });

  it('settings that load late re-init a fresh session into the buffer, but not a started one', () => {
    const fresh = turnFlowReducer(initTurnFlow(base), { type: 'SET_CONFIG', cfg: { bufferSeconds: 3 } });
    expect(fresh.phase).toBe('buffer');
    expect(fresh.bufferRemaining).toBe(3);
    const started = ticks(initTurnFlow(base), 2);
    const later = turnFlowReducer(started, { type: 'SET_CONFIG', cfg: { bufferSeconds: 3 } });
    expect(later.phase).toBe('running');
    expect(later.remainingSeconds).toBe(8);
  });
});
