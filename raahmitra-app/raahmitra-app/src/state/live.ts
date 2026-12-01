import { create } from 'zustand';
import type { Battery, Obstacle } from '../stick/protocol';

export type LinkStatus = 'off' | 'scanning' | 'connecting' | 'connected' | 'sim' | 'error';
export type AiState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type LogItem = { id: number; text: string; prio: number; t: number };

type LiveState = {
  link: LinkStatus;
  linkNote: string;
  deviceName: string;
  obstacle: Obstacle;
  battery: Battery | null;
  packetsPerSec: number;
  ai: AiState;
  sosCountdown: number | null;
  sosReason: string;
  lastMessage: LogItem | null;
  log: LogItem[];
  toast: { id: number; text: string; tone: 'info' | 'warn' | 'error' } | null;
  historyTick: number;
};

export const useLive = create<LiveState>()(() => ({
  link: 'off',
  linkNote: '',
  deviceName: '',
  obstacle: { cm: 0, level: 0, flags: 0, elev: 0, mode: 2, t: 0 },
  battery: null,
  packetsPerSec: 0,
  ai: 'idle',
  sosCountdown: null,
  sosReason: '',
  lastMessage: null,
  log: [],
  toast: null,
  historyTick: 0,
}));

export const setLive = useLive.setState;

// ---------------------------------------------------------------- distance history (kept outside React)
export const HISTORY_LEN = 120; // 12 s at 10 Hz
export const history = {
  cm: new Array<number>(HISTORY_LEN).fill(0),
  level: new Array<number>(HISTORY_LEN).fill(0),
  head: 0,
  push(cm: number, level: number) {
    this.cm[this.head] = cm;
    this.level[this.head] = level;
    this.head = (this.head + 1) % HISTORY_LEN;
  },
  /** oldest -> newest */
  ordered(): { cm: number[]; level: number[] } {
    const cm: number[] = [], level: number[] = [];
    for (let i = 0; i < HISTORY_LEN; i++) {
      const k = (this.head + i) % HISTORY_LEN;
      cm.push(this.cm[k]);
      level.push(this.level[k]);
    }
    return { cm, level };
  },
};

let toastId = 0;
export function toast(text: string, tone: 'info' | 'warn' | 'error' = 'info') {
  setLive({ toast: { id: ++toastId, text, tone } });
}
