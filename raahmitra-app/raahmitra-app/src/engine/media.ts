import type { CameraView } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Camera and microphone live in React components (CameraFeed, VoiceHost). They
 * register themselves here so the engine can use them from anywhere.
 */

// ---------------------------------------------------------------- camera
let cameraRef: CameraView | null = null;
let cameraReady = false;
let capturing = false;

export function registerCamera(ref: CameraView | null) {
  cameraRef = ref;
  if (!ref) cameraReady = false;
}
export function setCameraReady(ready: boolean) {
  cameraReady = ready;
}
export const hasCamera = () => cameraRef !== null && cameraReady;

/** Grab one frame, shrink it to 768 px wide JPEG, return base64 (or null). */
export async function captureFrame(): Promise<string | null> {
  if (!cameraRef || !cameraReady || capturing) return null;
  capturing = true;
  try {
    const pic = await cameraRef.takePictureAsync({ quality: 0.5, shutterSound: false, skipProcessing: false });
    if (!pic?.uri) return null;
    const ctx = ImageManipulator.manipulate(pic.uri).resize({ width: 768 });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
    return out.base64 ?? null;
  } catch {
    return null;
  } finally {
    capturing = false;
  }
}

// ---------------------------------------------------------------- microphone
type Recorder = {
  start: () => Promise<boolean>;
  stop: () => Promise<{ base64: string; mime: string } | null>;
};
let recorder: Recorder | null = null;
export function registerRecorder(r: Recorder | null) {
  recorder = r;
}
export const startRecording = () => (recorder ? recorder.start() : Promise.resolve(false));
export const stopRecording = () => (recorder ? recorder.stop() : Promise.resolve(null));

/** Read a local file as base64 without extra native modules. */
export async function fileToBase64(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('read failed'));
    r.onloadend = () => {
      const s = String(r.result ?? '');
      resolve(s.includes(',') ? s.split(',')[1] : s);
    };
    r.readAsDataURL(blob);
  });
}
