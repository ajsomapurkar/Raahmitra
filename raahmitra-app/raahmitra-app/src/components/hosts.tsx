import { Ionicons } from '@expo/vector-icons';
import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fileToBase64, registerCamera, registerRecorder, setCameraReady } from '../engine/media';
import { setLive, useLive } from '../state/live';
import { colors, font, radius } from '../theme';
import { Press } from './ui';

// ---------------------------------------------------------------- microphone host (no UI)
const VOICE: RecordingOptions = {
  extension: '.aac',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { extension: '.aac', outputFormat: 'aac_adts', audioEncoder: 'aac', sampleRate: 16000 },
  ios: {
    extension: '.wav', outputFormat: IOSOutputFormat.LINEARPCM, audioQuality: AudioQuality.MEDIUM, sampleRate: 16000,
    linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};

export function VoiceHost() {
  const rec = useAudioRecorder(VOICE);
  useEffect(() => {
    registerRecorder({
      start: async () => {
        try {
          const perm = await requestRecordingPermissionsAsync();
          if (!perm.granted) return false;
          await rec.prepareToRecordAsync();
          rec.record();
          return true;
        } catch {
          return false;
        }
      },
      stop: async () => {
        try {
          await rec.stop();
          const uri = rec.uri;
          if (!uri) return null;
          const base64 = await fileToBase64(uri);
          return { base64, mime: Platform.OS === 'ios' ? 'audio/wav' : 'audio/aac' };
        } catch {
          return null;
        }
      },
    });
    return () => registerRecorder(null);
  }, [rec]);
  return null;
}

// ---------------------------------------------------------------- camera feed (small live preview)
export function CameraFeed({ enabled, height = 120 }: { enabled: boolean; height?: number }) {
  const [perm, request] = useCameraPermissions();
  const ref = useRef<CameraView>(null);

  useEffect(() => {
    if (enabled && perm && !perm.granted && perm.canAskAgain) void request();
  }, [enabled, perm, request]);

  useEffect(() => {
    return () => registerCamera(null);
  }, []);

  if (!enabled) {
    return (
      <View style={[styles.cam, styles.camOff, { height }]}>
        <Ionicons name="eye-off-outline" size={20} color={colors.textFaint} />
        <Text style={styles.camOffText}>Vision off</Text>
      </View>
    );
  }
  if (!perm?.granted) {
    return (
      <Press label="Allow camera" onPress={() => void request()} style={[styles.cam, styles.camOff, { height }]}>
        <Ionicons name="camera-outline" size={20} color={colors.accent} />
        <Text style={[styles.camOffText, { color: colors.accent }]}>Allow camera</Text>
      </Press>
    );
  }
  return (
    <View style={[styles.cam, { height }]}>
      <CameraView
        ref={(r) => {
          (ref as any).current = r;
          registerCamera(r);
        }}
        style={StyleSheet.absoluteFill}
        facing="back"
        animateShutter={false}
        onCameraReady={() => setCameraReady(true)}
        onMountError={() => setCameraReady(false)}
      />
      <View style={styles.camBadge}>
        <View style={styles.camDot} />
        <Text style={styles.camBadgeText}>VISION</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- toast host
export function ToastHost() {
  const t = useLive((s) => s.toast);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setLive({ toast: null }), 3200);
    return () => clearTimeout(id);
  }, [t]);
  if (!t) return null;
  const tint = t.tone === 'error' ? colors.danger : t.tone === 'warn' ? colors.warn : colors.info;
  return (
    <Animated.View
      key={t.id}
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutUp}
      style={[styles.toast, { top: insets.top + 8, borderColor: tint + '66' }]}
      accessibilityLiveRegion="polite"
    >
      <Ionicons name={t.tone === 'info' ? 'information-circle' : 'warning'} size={18} color={tint} />
      <Text style={styles.toastText} numberOfLines={3}>
        {t.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cam: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000', borderWidth: 1, borderColor: colors.border },
  camOff: { alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface },
  camOffText: { fontFamily: font.medium, fontSize: 13, color: colors.textFaint },
  camBadge: {
    position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill,
  },
  camDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
  camBadgeText: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.2, color: '#fff' },
  toast: {
    position: 'absolute', left: 16, right: 16, zIndex: 100, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface2, borderWidth: 1, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14,
  },
  toastText: { flex: 1, fontFamily: font.medium, fontSize: 14, color: colors.text },
});
