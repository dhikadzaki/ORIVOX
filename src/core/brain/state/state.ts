import { BrainState } from '../brain.types.js';

export interface State {
  getState(): BrainState;
  setState(state: BrainState): void;
  getHistory(): BrainState[];
}

export interface StateOptions {
  maxHistory?: number;
}

export const createState = (options: StateOptions = {}): State => {
  let currentState: BrainState = 'Idle';
  const history: BrainState[] = ['Idle'];
  const maxHistory =
    Number.isSafeInteger(options.maxHistory) && (options.maxHistory ?? 0) > 0
      ? (options.maxHistory as number)
      : 100;

  return {
    getState: (): BrainState => currentState,
    setState: (state: BrainState): void => {
      currentState = state;
      history.push(state);
      if (history.length > maxHistory) history.splice(0, history.length - maxHistory);
    },
    getHistory: (): BrainState[] => [...history],
  };
};
