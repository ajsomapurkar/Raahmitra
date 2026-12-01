import * as Speech from 'expo-speech';
import { setLive, useLive, type LogItem } from '../state/live';
import { useSettings, type Lang } from '../state/settings';

/**
 * One voice for the whole app. Messages carry a priority:
 *   4 danger (interrupts anything)   3 new obstacle   2 path update
 *   1 scene / AI narration           0 status
 * Each message has a key with a cooldown, so the same thing is never repeated
 * within a few seconds, and the queue never holds more than a few items.
 */
export const PRIO = { danger: 4, object: 3, path: 2, scene: 1, status: 0 } as const;

type Item = { text: string; prio: number; key: string; lang: Lang };

const queue: Item[] = [];
const lastByKey = new Map<string, number>();
let speaking: Item | null = null;
let logId = 0;
let voiceCheck: Partial<Record<Lang, boolean>> = {};
let lastSpokenText = '';

const COOLDOWN: Record<string, number> = { danger: 2500, drop: 3500, object: 3500, path: 12000, scene: 15000, status: 4000 };

export function say(text: string, prio: number, key = 'status', opts?: { lang?: Lang; force?: boolean }) {
  if (!text) return;
  const now = Date.now();
  const cd = COOLDOWN[key] ?? 3000;
  if (!opts?.force && now - (lastByKey.get(key) ?? 0) < cd) return;
  lastByKey.set(key, now);
  const item: Item = { text, prio, key, lang: opts?.lang ?? useSettings.getState().language };

  // drop queued items that this one makes stale
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].key === key || queue[i].prio < prio - 1) queue.splice(i, 1);

  if (prio >= PRIO.danger && speaking && speaking.prio < PRIO.danger) {
    queue.unshift(item);
    Speech.stop(); // onStopped -> next()
    return;
  }
  queue.push(item);
  queue.sort((a, b) => b.prio - a.prio);
  if (queue.length > 4) queue.length = 4;
  if (!speaking) next();
}

export function stopSpeaking() {
  queue.length = 0;
  Speech.stop();
  speaking = null;
}

export function repeatLast(): boolean {
  if (!lastSpokenText) return false;
  say(lastSpokenText, PRIO.status, 'repeat', { force: true });
  return true;
}

export function isSpeaking() {
  return speaking !== null;
}

function next() {
  const item = queue.shift();
  if (!item) {
    speaking = null;
    if (useLive.getState().ai === 'speaking') setLive({ ai: 'idle' });
    return;
  }
  speaking = item;
  if (item.key !== 'repeat') lastSpokenText = item.text;
  const entry: LogItem = { id: ++logId, text: item.text, prio: item.prio, t: Date.now() };
  const log = [entry, ...useLive.getState().log].slice(0, 30);
  setLive({ lastMessage: entry, log });

  const lang = voiceCheck[item.lang] === false ? 'en-IN' : item.lang;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    speaking = null;
    // tiny gap so messages do not run together
    setTimeout(next, 120);
  };
  // safety net: never let the queue hang if a callback is lost
  const guard = setTimeout(finish, Math.min(15000, 1500 + item.text.length * 110));
  Speech.speak(item.text, {
    language: lang,
    rate: useSettings.getState().speechRate,
    pitch: 1.0,
    onDone: () => {
      clearTimeout(guard);
      finish();
    },
    onStopped: () => {
      clearTimeout(guard);
      finish();
    },
    onError: () => {
      clearTimeout(guard);
      finish();
    },
  });
}

/** Check which languages have a voice installed; fall back to English where missing. */
export async function checkVoices(): Promise<Partial<Record<Lang, boolean>>> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const has = (code: string) =>
      voices.some((v) => v.language?.toLowerCase().replace('_', '-').startsWith(code.toLowerCase()));
    voiceCheck = {
      'en-IN': true,
      'hi-IN': has('hi'),
      'kn-IN': has('kn'),
      'mr-IN': has('mr'),
    };
    // getAvailableVoicesAsync can return an empty list on some Android builds; then assume yes
    if (voices.length === 0) voiceCheck = { 'en-IN': true, 'hi-IN': true, 'kn-IN': true, 'mr-IN': true };
  } catch {
    voiceCheck = { 'en-IN': true, 'hi-IN': true, 'kn-IN': true, 'mr-IN': true };
  }
  return voiceCheck;
}

export const voiceAvailable = (l: Lang) => voiceCheck[l] !== false;
