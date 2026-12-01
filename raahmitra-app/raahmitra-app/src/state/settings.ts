import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Lang = 'en-IN' | 'hi-IN' | 'kn-IN' | 'mr-IN';
export type Verbosity = 'quiet' | 'guide' | 'narrate';
export type Source = 'sim' | 'ble';
export type Contact = { name: string; phone: string };

export const LANGS: { id: Lang; label: string; native: string }[] = [
  { id: 'en-IN', label: 'English', native: 'English' },
  { id: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { id: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
  { id: 'mr-IN', label: 'Marathi', native: 'मराठी' },
];

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

type SettingsState = {
  language: Lang;
  verbosity: Verbosity;
  speechRate: number;
  keepEarbudsAwake: boolean;
  visionEnabled: boolean;
  source: Source;
  contacts: Contact[];
  stickLenCm: number;
  podPitch: number;
  aiModel: string;
  aiProxyUrl: string;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'en-IN',
      verbosity: 'guide',
      speechRate: 1.05,
      keepEarbudsAwake: true,
      visionEnabled: true,
      source: 'sim',
      contacts: [
        { name: '', phone: '' },
        { name: '', phone: '' },
      ],
      stickLenCm: 122,
      podPitch: 40,
      aiModel: DEFAULT_MODEL,
      aiProxyUrl: '',
      set: (patch) => set(patch),
    }),
    {
      name: 'raahmitra-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ set: _s, ...rest }) => rest,
    },
  ),
);

export const VERBOSITY_ORDER: Verbosity[] = ['quiet', 'guide', 'narrate'];

// ---------------------------------------------------------------- API key in secure storage
const KEY_NAME = 'raahmitra.gemini.key';
let cachedKey: string | null = null;

export async function loadApiKey(): Promise<string> {
  if (cachedKey !== null) return cachedKey;
  try {
    cachedKey = (await SecureStore.getItemAsync(KEY_NAME)) ?? '';
  } catch {
    cachedKey = '';
  }
  return cachedKey;
}

export async function saveApiKey(k: string) {
  cachedKey = k.trim();
  try {
    if (cachedKey) await SecureStore.setItemAsync(KEY_NAME, cachedKey);
    else await SecureStore.deleteItemAsync(KEY_NAME);
  } catch {
    /* secure store unavailable: keep in memory only */
  }
}
