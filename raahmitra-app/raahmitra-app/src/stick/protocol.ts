// BLE protocol shared with the stick firmware (RaahMitraStick.ino v1.2)

export const SVC_UUID = '7a1e0001-5aa1-4d1a-9c6e-52a4a3d10001';
export const CH_OBST = '7a1e0002-5aa1-4d1a-9c6e-52a4a3d10001';
export const CH_BATT = '7a1e0003-5aa1-4d1a-9c6e-52a4a3d10001';
export const CH_BTN = '7a1e0004-5aa1-4d1a-9c6e-52a4a3d10001';
export const CH_CTRL = '7a1e0005-5aa1-4d1a-9c6e-52a4a3d10001';
export const CH_INFO = '7a1e0006-5aa1-4d1a-9c6e-52a4a3d10001';

export const F_GROUND = 0x01;
export const F_DROP = 0x02;
export const F_FALL = 0x04;
export const F_WEAK = 0x08;
export const F_NOIMU = 0x10;

export type Obstacle = {
  cm: number; // 0 = clear
  level: number; // 0..4
  flags: number;
  elev: number; // beam elevation (deg)
  mode: number;
  t: number; // ms timestamp (phone clock)
};

export type Battery = { pct: number; mv: number };

export type ButtonId = 1 | 2; // A, B
export type PressType = 1 | 2 | 3; // single, double, long
export type ButtonEvent = { btn: ButtonId; type: PressType };

// ---------------------------------------------------------------- base64 (no deps)
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = (() => {
  const t = new Uint8Array(256);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

export function b64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const len = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(len);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = LOOKUP[clean.charCodeAt(i)], b = LOOKUP[clean.charCodeAt(i + 1)];
    const c = LOOKUP[clean.charCodeAt(i + 2)], d = LOOKUP[clean.charCodeAt(i + 3)];
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (p < len) out[p++] = (n >> 16) & 0xff;
    if (p < len) out[p++] = (n >> 8) & 0xff;
    if (p < len) out[p++] = n & 0xff;
  }
  return out;
}

export function bytesToB64(bytes: number[] | Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    s += b === undefined ? '=' : B64[(n >> 6) & 63];
    s += c === undefined ? '=' : B64[n & 63];
  }
  return s;
}

// ---------------------------------------------------------------- decoders
export function decodeObstacle(b: Uint8Array): Obstacle | null {
  if (b.length < 4) return null;
  const elev = b.length > 4 ? (b[4] > 127 ? b[4] - 256 : b[4]) : 0;
  return { cm: b[0] | (b[1] << 8), level: b[2], flags: b[3], elev, mode: b.length > 5 ? b[5] : 2, t: Date.now() };
}

export function decodeBattery(b: Uint8Array): Battery | null {
  if (b.length < 1) return null;
  return { pct: b[0], mv: b.length >= 3 ? b[1] | (b[2] << 8) : 0 };
}

export function decodeButton(b: Uint8Array): ButtonEvent | null {
  if (b.length < 2) return null;
  const btn = b[0] === 1 ? 1 : 2;
  const type = (b[1] >= 1 && b[1] <= 3 ? b[1] : 1) as PressType;
  return { btn, type };
}

// ---------------------------------------------------------------- control commands
export const cmd = {
  mode: (m: number) => [0x02, m],
  podPitch: (deg: number) => [0x03, Math.max(0, Math.min(80, Math.round(deg)))],
  length: (cm: number) => [0x04, cm & 0xff, (cm >> 8) & 0xff],
  levels: (cm: [number, number, number, number]) => [0x05, ...cm.map((v) => Math.round(v / 10))],
  findStick: () => [0x06],
  mute: (on: boolean) => [0x07, on ? 1 : 0],
  cancelFall: () => [0x08],
};

/** Same thresholds as the firmware (cm). */
export const LEVELS = [300, 200, 100, 50];
export function levelFor(cm: number): number {
  if (!cm) return 0;
  let l = 0;
  for (let i = 0; i < 4; i++) if (cm < LEVELS[i]) l = i + 1;
  return l;
}
