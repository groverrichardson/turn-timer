import { useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoldContext, type Rect } from '../providers/FoldContext';

/** The fold as a band to keep clear: vertical (left and right halves) or horizontal (top and bottom). */
export type Fold = { axis: 'vertical' | 'horizontal'; start: number; end: number };

function toFold(frame: Rect | null, W: number, H: number): Fold | null {
  if (!frame) return null;
  const fold: Fold =
    frame.height > frame.width
      ? { axis: 'vertical', start: frame.x, end: frame.x + frame.width }
      : { axis: 'horizontal', start: frame.y, end: frame.y + frame.height };
  const size = fold.axis === 'vertical' ? W : H;
  // Ignore a stale or edge-hugging fold (mid-rotation, or the closed outer screen).
  return fold.start > size * 0.25 && fold.end < size * 0.75 ? fold : null;
}

/** One set of size rules for every screen, so they can't disagree about what counts as a tablet. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { status, frame } = useContext(FoldContext);
  const isTablet = Math.min(width, height) >= 600;
  // iPhone Duo keeps its clock and camera in a band down the right side only.
  const hasRail = insets.right - insets.left > 40;
  const fold = toFold(frame, width, height);
  const split = status === 'partiallyOpen' ? fold : null;
  return {
    width,
    height,
    insets,
    isTablet,
    hasRail,
    /** The fold while half open. Pop-ups stay on one side, turns split across it. */
    split,
    /** Two side-by-side halves, half open or flat. */
    halves: fold?.axis === 'vertical' ? fold : null,
  };
}

/** Padding that keeps a pop-up card off the rail, and on one side of the fold while half open. */
export function useModalArea() {
  const { width, height, insets, hasRail, split } = useLayout();
  const right = split?.axis === 'vertical' ? width - split.start : hasRail ? insets.right : 0;
  const bottom = split?.axis === 'horizontal' ? height - split.start : 0;
  return {
    padding: { paddingRight: right, paddingBottom: bottom },
    height: height - bottom,
    // With the fold across the middle the keyboard already sits on the other half.
    avoidKeyboard: split?.axis !== 'horizontal',
    compact: height < 720,
  };
}
