import { createContext } from 'react';

export type Rect = { x: number; y: number; width: number; height: number };
export type FoldState = {
  status: 'none' | 'closed' | 'partiallyOpen' | 'fullyOpen';
  /** Where the fold crosses the window, in window points. Null when it doesn't. */
  frame: Rect | null;
};

export const FoldContext = createContext<FoldState>({ status: 'none', frame: null });
