import React from 'react';
import { renderHook } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import { useLayout, useModalArea } from '../../hooks/useLayout';
import { FoldContext, type FoldState } from '../../providers/FoldContext';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
let mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }));

const run = <T,>(hook: () => T, w: number, h: number, right: number, fold: FoldState) => {
  mockInsets = { top: 0, bottom: 0, left: 0, right };
  (useWindowDimensions as jest.Mock).mockReturnValue({ width: w, height: h });
  return renderHook(hook, {
    wrapper: ({ children }: any) => <FoldContext.Provider value={fold}>{children}</FoldContext.Provider>,
  }).result.current;
};
const none: FoldState = { status: 'none', frame: null };
const middle = { x: 465, y: 0, width: 20, height: 669 };

describe('useLayout', () => {
  it('treats iPhone Duo closed as a phone with a rail, and open as a tablet', () => {
    expect(run(useLayout, 466, 678, 84, none)).toMatchObject({ isTablet: false, hasRail: true });
    expect(run(useLayout, 951, 669, 84, none)).toMatchObject({ isTablet: true, hasRail: true });
  });

  it('sees no rail on a sideways iPhone, whose insets match on both sides', () => {
    mockInsets = { top: 0, bottom: 21, left: 59, right: 59 };
    (useWindowDimensions as jest.Mock).mockReturnValue({ width: 874, height: 402 });
    expect(renderHook(() => useLayout()).result.current.hasRail).toBe(false);
  });

  it('keeps pop-ups off the rail', () => {
    expect(run(useModalArea, 466, 678, 84, none).padding).toEqual({ paddingRight: 84, paddingBottom: 0 });
  });

  it('keeps pop-ups on one side of the fold only while half open', () => {
    expect(run(useModalArea, 951, 669, 84, { status: 'partiallyOpen', frame: middle }).padding.paddingRight).toBe(486);
    expect(run(useModalArea, 951, 669, 84, { status: 'fullyOpen', frame: middle }).padding.paddingRight).toBe(84);
    const across = { x: 0, y: 465, width: 669, height: 20 };
    expect(run(useModalArea, 669, 951, 0, { status: 'partiallyOpen', frame: across })).toMatchObject({
      padding: { paddingRight: 0, paddingBottom: 486 },
      avoidKeyboard: false,
    });
  });

  it('splits a turn only while half open, but lines Setup up with the fold when flat too', () => {
    expect(run(useLayout, 951, 669, 84, { status: 'partiallyOpen', frame: middle })).toMatchObject({ split: { start: 465 }, halves: { end: 485 } });
    expect(run(useLayout, 951, 669, 84, { status: 'fullyOpen', frame: middle })).toMatchObject({ split: null, halves: { start: 465 } });
  });

  it('ignores a fold at the edge of the window', () => {
    const edge = { x: 0, y: 0, width: 4, height: 678 };
    expect(run(useLayout, 466, 678, 84, { status: 'partiallyOpen', frame: edge }).split).toBeNull();
  });
});
