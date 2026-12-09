import { createContext, useContext } from 'react';
import type { Topic } from '../grammar/content';
import type { Mode } from '../grammar/exercises';

export type Screen =
  | { name: 'lesson'; unit: number }
  | { name: 'settings' | 'dictionary' | 'ripple' | 'xray' | 'rules' | 'sandbox' | 'mistakes' | 'dialogue' | 'story' | 'placement' | 'session' }
  | { name: 'word'; id: string }
  | { name: 'game'; mode: 'matching' | 'memory' };
export type Start = { unit?: number; stage?: number; topic?: Topic; mode?: Mode | 'review' | 'placement'; noun?: string; size?: number };
export const RouterContext = createContext({
  open: (_screen: Screen) => {},
  close: () => {},
  start: (_options: Start) => {},
});
export const useRouter = () => useContext(RouterContext);
