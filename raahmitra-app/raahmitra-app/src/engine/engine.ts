import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { phrasesFor } from '../speech/phrases';
import { checkVoices, isSpeaking, PRIO, repeatLast, say, stopSpeaking } from '../speech/speaker';
import { history, setLive, toast, useLive } from '../state/live';
import { useSettings, VERBOSITY_ORDER, type Source } from '../state/settings';
import { BleStick } from '../stick/ble';
import type { LinkStatusEvent, StickHandlers, StickLink } from '../stick/link';
import { cmd, F_DROP, F_FALL, type Battery, type ButtonEvent, type Obstacle } from '../stick/protocol';
import { SimulatedStick } from '../stick/simulator';
import { askAi, type AiResult } from './ai';
import { captureFrame, hasCamera, startRecording, stopRecording } from './media';
import { cancelSos, startSos } from './sos';

const P = () => phrasesFor(useSettings.getState().language);
const haptic = (s: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  Haptics.impactAsync(s).catch(() => {});
};

class Engine {
  link: StickLink | null = null;
  private started = false;
  private prevLevel = 0;
  private prevDrop = false;
  private lastActivity = Date.now();
  private lastPath = 0;
  private lastNarrate = 0;
  private lastFall = 0;
  private lowBattWarned = false;
  private packets = 0;
  private askTimer: ReturnType<typeof setTimeout> | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private keepAlive: AudioPlayer | null = null;
  private lastOffline = 0;
  private lastUiObstacle: Obstacle | null = null;
  private wasConnected = false;
  private unsubSettings: (() => void) | null = null;

  private handlers: StickHandlers = {
    onObstacle: (o) => this.onObstacle(o),
    onBattery: (b) => this.onBattery(b),
    onButton: (e) => this.onButton(e),
    onStatus: (s) => this.onStatus(s),
  };

  async start() {
    if (this.started) return;
    this.started = true;
    await checkVoices();
    try {
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'mixWithOthers' });
    } catch {
      /* not fatal */
    }
    this.applyKeepAlive();
    await this.useSource(useSettings.getState().source);

    // 5 Hz UI tick for charts, 1 Hz housekeeping, 4 s narration check
    this.timers.push(setInterval(() => setLive({ historyTick: useLive.getState().historyTick + 1 }), 200));
    this.timers.push(
      setInterval(() => {
        setLive({ packetsPerSec: this.packets });
        this.packets = 0;
        this.pathUpdate();
      }, 1000),
    );
    this.timers.push(setInterval(() => void this.narrateTick(), 4000));

    // push stick settings when they change
    this.unsubSettings = useSettings.subscribe((s, prev) => {
      if (s.keepEarbudsAwake !== prev.keepEarbudsAwake) this.applyKeepAlive();
      if (s.podPitch !== prev.podPitch) void this.link?.send(cmd.podPitch(s.podPitch));
      if (s.stickLenCm !== prev.stickLenCm) void this.link?.send(cmd.length(s.stickLenCm));
    });
  }

  async useSource(source: Source) {
    try {
      await this.link?.stop();
    } catch {
      /* noop */
    }
    this.wasConnected = false;
    this.link = source === 'ble' ? new BleStick(this.handlers) : new SimulatedStick(this.handlers);
    await this.link.start();
  }

  get simulator(): SimulatedStick | null {
    return this.link instanceof SimulatedStick ? this.link : null;
  }

  // ---------------------------------------------------------------- stick events
  private onStatus(s: LinkStatusEvent) {
    setLive({ link: s.status, linkNote: s.note ?? '', deviceName: s.device ?? useLive.getState().deviceName });
    if (s.status === 'connected') {
      this.wasConnected = true;
      const b = useLive.getState().battery;
      say(b ? P().connected(b.pct) : P().linked, PRIO.object, 'link', { force: true });
      const st = useSettings.getState();
      void this.link?.send(cmd.podPitch(st.podPitch));
      void this.link?.send(cmd.length(st.stickLenCm));
    } else if (this.wasConnected && (s.status === 'scanning' || s.status === 'error')) {
      this.wasConnected = false;
      say(P().disconnected, PRIO.object, 'link', { force: true });
    } else if (s.status === 'error' && s.note) {
      toast(s.note, 'warn');
    }
  }

  private onBattery(b: Battery) {
    setLive({ battery: b });
    if (b.pct < 15 && !this.lowBattWarned) {
      this.lowBattWarned = true;
      say(P().lowBattery, PRIO.object, 'battery');
    } else if (b.pct > 20) this.lowBattWarned = false;
  }

  private onObstacle(o: Obstacle) {
    this.packets++;
    history.push(o.cm, o.level);
    // only touch React state when something visible changed
    const prev = this.lastUiObstacle;
    if (!prev || prev.level !== o.level || prev.flags !== o.flags || Math.abs(prev.cm - o.cm) >= 3 || o.t - prev.t > 500) {
      this.lastUiObstacle = o;
      setLive({ obstacle: o });
    }
    this.narrate(o);
  }

  private narrate(o: Obstacle) {
    const v = useSettings.getState().verbosity;
    const p = P();
    const drop = (o.flags & F_DROP) !== 0;
    const now = Date.now();
    if (o.level > 0 || drop) this.lastActivity = now;

    if (drop && !this.prevDrop) say(p.drop, PRIO.danger, 'drop');
    if (o.level === 4 && this.prevLevel < 4) say(p.stop, PRIO.danger, 'danger');
    else if (v !== 'quiet') {
      if (o.level >= 1 && this.prevLevel === 0) say(p.obstacle(p.metres(o.cm)), PRIO.object, 'object');
      else if (o.level === 3 && this.prevLevel < 3) say(p.obstacle(p.metres(o.cm)), PRIO.object, 'object');
    }
    if ((o.flags & F_FALL) !== 0 && now - this.lastFall > 60000 && useLive.getState().sosCountdown === null) {
      this.lastFall = now;
      startSos(30, 'fall');
    }
    this.prevLevel = o.level;
    this.prevDrop = drop;
  }

  private pathUpdate() {
    const v = useSettings.getState().verbosity;
    if (v === 'quiet') return;
    const now = Date.now();
    const { obstacle, ai, sosCountdown } = useLive.getState();
    if (obstacle.level !== 0 || sosCountdown !== null || ai !== 'idle' || isSpeaking()) return;
    if (now - this.lastActivity < 4000 || now - this.lastPath < 12000) return;
    if (useLive.getState().link !== 'connected' && useLive.getState().link !== 'sim') return;
    this.lastPath = now;
    say(P().clear, PRIO.path, 'path');
  }

  private async narrateTick() {
    const s = useSettings.getState();
    const live = useLive.getState();
    if (s.verbosity !== 'narrate' || !s.visionEnabled || !hasCamera()) return;
    if (live.ai !== 'idle' || live.sosCountdown !== null || isSpeaking()) return;
    if (Date.now() - this.lastNarrate < 20000) return;
    this.lastNarrate = Date.now();
    const img = await captureFrame();
    if (!img) return;
    const o = useLive.getState().obstacle;
    const ctx = o.cm ? `nearest obstacle ${(o.cm / 100).toFixed(1)} m straight ahead` : 'nothing within 3 m straight ahead';
    const r = await askAi({ mode: 'narrate', imageB64: img, context: ctx }, 10000);
    if (r.ok && !/^\s*NOTHING\b/i.test(r.text)) say(r.text, PRIO.scene, 'scene');
    else if (!r.ok) this.aiFailed(r, true);
  }

  // ---------------------------------------------------------------- buttons (stick or screen)
  onButton(e: ButtonEvent) {
    haptic();
    if (useLive.getState().sosCountdown !== null) {
      cancelSos();
      void this.link?.send(cmd.cancelFall());
      return;
    }
    if (e.btn === 1) {
      if (e.type === 1) void this.askToggle();
      else if (e.type === 2) void this.describe();
      else this.cycleVerbosity();
    } else {
      if (e.type === 1) this.speakBattery();
      else if (e.type === 2) {
        if (!repeatLast()) say(P().repeatNone, PRIO.status, 'repeat', { force: true });
      } else startSos(5, 'button');
    }
  }

  cycleVerbosity() {
    const s = useSettings.getState();
    const nextV = VERBOSITY_ORDER[(VERBOSITY_ORDER.indexOf(s.verbosity) + 1) % VERBOSITY_ORDER.length];
    this.setVerbosity(nextV);
  }

  setVerbosity(v: (typeof VERBOSITY_ORDER)[number]) {
    useSettings.getState().set({ verbosity: v });
    say(P().modes[v], PRIO.object, 'mode', { force: true });
  }

  speakBattery() {
    const b = useLive.getState().battery;
    if (b) say(P().battery(b.pct), PRIO.object, 'battery', { force: true });
  }

  // ---------------------------------------------------------------- AI: ask / describe
  async askToggle() {
    const live = useLive.getState();
    if (live.ai === 'listening') return this.finishAsk();
    if (live.ai === 'thinking') return;
    stopSpeaking();
    setLive({ ai: 'listening' });
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    say(P().listening, PRIO.danger, 'listen', { force: true });
    // start after the prompt so we do not record our own voice
    setTimeout(async () => {
      if (useLive.getState().ai !== 'listening') return;
      try {
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      } catch {
        /* noop */
      }
      this.keepAlive?.pause();
      const ok = await startRecording();
      if (!ok) {
        setLive({ ai: 'idle' });
        toast('Microphone permission needed', 'warn');
        return;
      }
      this.askTimer = setTimeout(() => void this.finishAsk(), 7000);
    }, 900);
  }

  private async finishAsk() {
    if (this.askTimer) clearTimeout(this.askTimer);
    this.askTimer = null;
    if (useLive.getState().ai !== 'listening') return;
    setLive({ ai: 'thinking' });
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    const audio = await stopRecording();
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      /* noop */
    }
    this.applyKeepAlive();
    if (!audio) {
      setLive({ ai: 'idle' });
      return;
    }
    const img = useSettings.getState().visionEnabled ? await captureFrame() : null;
    const r = await askAi({ mode: 'ask', audioB64: audio.base64, audioMime: audio.mime, imageB64: img });
    this.deliver(r);
  }

  async describe() {
    if (useLive.getState().ai !== 'idle' && useLive.getState().ai !== 'speaking') return;
    if (!useSettings.getState().visionEnabled || !hasCamera()) {
      say(P().camOff, PRIO.object, 'cam', { force: true });
      return;
    }
    stopSpeaking();
    setLive({ ai: 'thinking' });
    const img = await captureFrame();
    if (!img) {
      setLive({ ai: 'idle' });
      say(P().aiError, PRIO.object, 'ai', { force: true });
      return;
    }
    const r = await askAi({ mode: 'describe', imageB64: img });
    this.deliver(r);
  }

  private deliver(r: AiResult) {
    if (r.ok) {
      setLive({ ai: 'speaking' });
      say(r.text, PRIO.object, 'answer', { force: true });
    } else {
      setLive({ ai: 'idle' });
      this.aiFailed(r, false);
    }
  }

  private aiFailed(r: Exclude<AiResult, { ok: true }>, quiet: boolean) {
    const p = P();
    if (r.reason === 'nokey') {
      if (!quiet) say(p.noAI, PRIO.object, 'ai', { force: true });
    } else if (r.reason === 'offline') {
      if (Date.now() - this.lastOffline > 60000) {
        this.lastOffline = Date.now();
        say(p.offline, PRIO.object, 'ai', { force: true });
      }
    } else if (!quiet) {
      say(p.aiError, PRIO.object, 'ai', { force: true });
      if (r.detail) toast(`AI: ${r.detail}`, 'error');
    }
  }

  // ---------------------------------------------------------------- earbuds keep-alive
  private applyKeepAlive() {
    try {
      if (useSettings.getState().keepEarbudsAwake) {
        if (!this.keepAlive) {
          this.keepAlive = createAudioPlayer(require('../../assets/silence.wav'));
          this.keepAlive.loop = true;
          this.keepAlive.volume = 1;
        }
        this.keepAlive.play();
      } else {
        this.keepAlive?.pause();
      }
    } catch {
      /* audio not available */
    }
  }
}

export const engine = new Engine();
