import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Linking } from 'react-native';
import { phrasesFor } from '../speech/phrases';
import { PRIO, say } from '../speech/speaker';
import { setLive, toast, useLive } from '../state/live';
import { useSettings } from '../state/settings';

let timer: ReturnType<typeof setInterval> | null = null;

/** Start a spoken countdown; any stick button or the Cancel button stops it. */
export function startSos(seconds: number, reason: 'fall' | 'button' | 'screen') {
  if (useLive.getState().sosCountdown !== null) return;
  const p = phrasesFor(useSettings.getState().language);
  setLive({ sosCountdown: seconds, sosReason: reason });
  say(reason === 'fall' ? p.fall(seconds) : p.sosIn(seconds), PRIO.danger, 'sos', { force: true });
  timer = setInterval(() => {
    const left = (useLive.getState().sosCountdown ?? 0) - 1;
    if (left <= 0) {
      clearSos();
      void sendSos(reason);
    } else {
      setLive({ sosCountdown: left });
      if (left === 10 || left === 5) say(String(left), PRIO.danger, 'sos-tick', { force: true });
    }
  }, 1000);
}

export function cancelSos(): boolean {
  if (useLive.getState().sosCountdown === null) return false;
  clearSos();
  say(phrasesFor(useSettings.getState().language).sosCancel, PRIO.danger, 'sos', { force: true });
  return true;
}

function clearSos() {
  if (timer) clearInterval(timer);
  timer = null;
  setLive({ sosCountdown: null });
}

async function getLocationLink(): Promise<string> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return '';
    let pos = await Location.getLastKnownPositionAsync({ maxAge: 120000 });
    if (!pos) {
      pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((r) => setTimeout(() => r(null), 6000)),
      ]);
    }
    if (!pos) return '';
    const { latitude, longitude } = pos.coords;
    return `https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  } catch {
    return '';
  }
}

export async function sendSos(reason: string) {
  const s = useSettings.getState();
  const p = phrasesFor(s.language);
  const phones = s.contacts.map((c) => c.phone.trim()).filter(Boolean);
  if (phones.length === 0) {
    say(p.noContacts, PRIO.danger, 'sos', { force: true });
    toast('Add emergency contacts in Settings', 'warn');
    return;
  }
  say(p.sosSent, PRIO.danger, 'sos', { force: true });
  const link = await getLocationLink();
  const msg =
    `RAAH MITRA SOS: I need help${reason === 'fall' ? ' (fall detected)' : ''}.` +
    (link ? ` My location: ${link}` : ' Location unavailable.');
  try {
    if (await SMS.isAvailableAsync()) {
      await SMS.sendSMSAsync(phones, msg); // opens the SMS app pre-filled (Expo Go)
    }
  } catch {
    toast('Could not open SMS', 'error');
  }
  try {
    await Linking.openURL(`tel:${phones[0]}`);
  } catch {
    /* no dialer */
  }
}
