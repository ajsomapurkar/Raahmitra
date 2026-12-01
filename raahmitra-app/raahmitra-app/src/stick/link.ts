import type { Battery, ButtonEvent, Obstacle } from './protocol';

export type LinkStatusEvent = { status: 'off' | 'scanning' | 'connecting' | 'connected' | 'sim' | 'error'; note?: string; device?: string };

export type StickHandlers = {
  onObstacle: (o: Obstacle) => void;
  onBattery: (b: Battery) => void;
  onButton: (e: ButtonEvent) => void;
  onStatus: (s: LinkStatusEvent) => void;
};

export interface StickLink {
  readonly kind: 'sim' | 'ble';
  start(): Promise<void>;
  stop(): Promise<void>;
  send(bytes: number[]): Promise<void>;
}
