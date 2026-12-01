import { LANG_NAME } from '../speech/phrases';
import { loadApiKey, useSettings } from '../state/settings';

export type AiMode = 'ask' | 'describe' | 'narrate' | 'test';
export type AiInput = { mode: AiMode; imageB64?: string | null; audioB64?: string | null; audioMime?: string; context?: string };
export type AiResult = { ok: true; text: string } | { ok: false; reason: 'nokey' | 'offline' | 'timeout' | 'error'; detail?: string };

const SYSTEM = (lang: string) =>
  `You are Raah Mitra, a calm walking assistant for a blind pedestrian in India (Belagavi). ` +
  `Always reply in ${lang}, in plain spoken language, in at most two short sentences. ` +
  `Give distances in metres and directions as left, right, or straight ahead. ` +
  `Mention hazards first: vehicles, steps, holes, poles, animals, people in the path. ` +
  `Never say you are an AI and never describe image quality. If you are not sure, say so briefly.`;

const TASK: Record<AiMode, string> = {
  test: 'Say a short friendly sentence confirming that Raah Mitra voice assistant is ready.',
  ask: 'The user asked the question in the attached audio. The photo is what is in front of them right now. Answer the question.',
  describe: 'Describe what is in front of the user for safe walking, most important thing first.',
  narrate:
    'In one short sentence, mention only something new or important for walking safely. ' +
    'If nothing matters, reply with exactly: NOTHING',
};

export async function askAi(input: AiInput, timeoutMs = 14000): Promise<AiResult> {
  const s = useSettings.getState();
  const key = await loadApiKey();
  if (!key && !s.aiProxyUrl) return { ok: false, reason: 'nokey' };

  const parts: any[] = [{ text: TASK[input.mode] + (input.context ? `\nContext from the stick: ${input.context}` : '') }];
  if (input.imageB64) parts.push({ inline_data: { mime_type: 'image/jpeg', data: input.imageB64 } });
  if (input.audioB64) parts.push({ inline_data: { mime_type: input.audioMime ?? 'audio/aac', data: input.audioB64 } });

  const body = {
    system_instruction: { parts: [{ text: SYSTEM(LANG_NAME[s.language]) }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { maxOutputTokens: 160 },
  };

  const model = (s.aiModel || 'gemini-3.5-flash-lite').trim();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const url = s.aiProxyUrl
      ? s.aiProxyUrl
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (!s.aiProxyUrl) headers['x-goog-api-key'] = key;
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(s.aiProxyUrl ? { model, body } : body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      return { ok: false, reason: 'error', detail: `${res.status} ${t.slice(0, 160)}` };
    }
    const json = await res.json();
    const text: string = (json?.candidates?.[0]?.content?.parts ?? [])
      .map((p: any) => p?.text ?? '')
      .join(' ')
      .trim();
    if (!text) return { ok: false, reason: 'error', detail: 'empty answer' };
    return { ok: true, text };
  } catch (e: any) {
    if (e?.name === 'AbortError') return { ok: false, reason: 'timeout' };
    return { ok: false, reason: 'offline', detail: String(e?.message ?? e) };
  } finally {
    clearTimeout(timer);
  }
}
