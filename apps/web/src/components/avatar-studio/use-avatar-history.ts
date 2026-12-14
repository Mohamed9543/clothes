'use client';

import { useCallback, useReducer } from 'react';
import type { AvatarConfig } from '@libas/shared';

const MAX_HISTORY = 100;
// Consecutive updates of the same field within this window (e.g. dragging a
// slider) are merged into a single undo step.
const MERGE_WINDOW_MS = 700;

interface HistoryState {
  past: AvatarConfig[];
  present: AvatarConfig;
  future: AvatarConfig[];
  lastKey: string | null;
  lastAt: number;
}

type Action =
  | { type: 'set'; next: AvatarConfig; mergeKey?: string; at: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; config: AvatarConfig };

function reducer(state: HistoryState, action: Action): HistoryState {
  switch (action.type) {
    case 'set': {
      const canMerge =
        action.mergeKey !== undefined &&
        action.mergeKey === state.lastKey &&
        action.at - state.lastAt < MERGE_WINDOW_MS;
      if (canMerge) {
        return { ...state, present: action.next, future: [], lastAt: action.at };
      }
      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present: action.next,
        future: [],
        lastKey: action.mergeKey ?? null,
        lastAt: action.at,
      };
    }
    case 'undo': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        lastKey: null,
        lastAt: 0,
      };
    }
    case 'redo': {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return { past: [...state.past, state.present], present: next, future: rest, lastKey: null, lastAt: 0 };
    }
    case 'reset':
      return { past: [], present: action.config, future: [], lastKey: null, lastAt: 0 };
  }
}

export function useAvatarHistory(initial: AvatarConfig) {
  const [state, dispatch] = useReducer(reducer, {
    past: [],
    present: initial,
    future: [],
    lastKey: null,
    lastAt: 0,
  });

  const set = useCallback(
    (next: AvatarConfig, mergeKey?: string) => dispatch({ type: 'set', next, mergeKey, at: Date.now() }),
    [],
  );
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);
  const reset = useCallback((config: AvatarConfig) => dispatch({ type: 'reset', config }), []);

  return {
    config: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    set,
    undo,
    redo,
    reset,
  };
}
