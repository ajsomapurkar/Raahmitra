import type { StickHandlers, StickLink } from './link';
import { F_DROP, F_FALL, F_GROUND, levelFor, type ButtonEvent } from './protocol';

/**
 * Fake stick for Expo Go and demos. Produces the same 10 Hz obstacle stream as the
 * real firmware: a walking scenario with obstacles that approach and pass, the odd
 * drop-off, and a slowly draining battery. Manual triggers come from the Live tab.
 */
export class SimulatedStick implements StickLink {
  readonly kind = 'sim' as const;
  private timer: ReturnType<typeof setInterval> | null = null;
  private battTimer: ReturnType<typeof setInterval> | null = null;
  private cm = 0;
  private approachSpeed = 0; // cm per tick
  private nextObstacleAt = 0;
  private dropUntil = 0;
  private fallUntil = 0;
  private battery = 82;
  private mode = 2;

  constructor(private h: StickHandlers) {}

  async start() {
    this.stopTimers();
    this.h.onStatus({ status: 'sim', device: 'Simulated stick' });
    this.nextObstacleAt = Date.now() + 4000;
    this.timer = setInterval(() => this.tick(), 100);
    this.battTimer = setInterval(() => {
      this.battery = Math.max(5, this.battery - 1);
      this.h.onBattery({ pct: this.battery, mv: Math.round(3300 + this.battery * 8.5) });
    }, 60000);
    this.h.onBattery({ pct: this.battery, mv: Math.round(3300 + this.battery * 8.5) });
  }

  async stop() {
    this.stopTimers();
    this.h.onStatus({ status: 'off' });
  }

  async send(bytes: number[]) {
    if (bytes[0] === 0x02) this.mode = bytes[1];
  }

  // ---- manual triggers (Live tab)
  triggerObstacle(cm = 260) {
    this.cm = cm;
    this.approachSpeed = 9 + Math.random() * 6;
  }
  triggerDrop() {
    this.dropUntil = Date.now() + 1800;
  }
  triggerFall() {
    this.fallUntil = Date.now() + 2500;
  }
  press(e: ButtonEvent) {
    this.h.onButton(e);
  }

  private stopTimers() {
    if (this.timer) clearInterval(this.timer);
    if (this.battTimer) clearInterval(this.battTimer);
    this.timer = this.battTimer = null;
  }

  private tick() {
    const now = Date.now();
    // spawn an obstacle every 7-14 s
    if (this.cm === 0 && now > this.nextObstacleAt) {
      this.triggerObstacle(300 + Math.random() * 20);
      this.nextObstacleAt = now + 7000 + Math.random() * 7000;
    }
    // occasionally a drop-off
    if (this.cm === 0 && now > this.dropUntil + 25000 && Math.random() < 0.0015) this.triggerDrop();

    if (this.cm > 0) {
      this.cm = Math.max(0, this.cm - this.approachSpeed + (Math.random() - 0.5) * 4);
      if (this.cm < 38) this.cm = 0; // user steps around it
    }
    let flags = 0;
    if (this.cm === 0) flags |= F_GROUND;
    if (now < this.dropUntil) flags |= F_DROP;
    if (now < this.fallUntil) flags |= F_FALL;
    const cm = Math.round(this.cm);
    this.h.onObstacle({ cm, level: levelFor(cm), flags, elev: 1, mode: this.mode, t: now });
  }
}
