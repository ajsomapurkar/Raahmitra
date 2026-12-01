import * as Brightness from 'expo-brightness';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLive } from '../src/state/live';
import { levelColor } from '../src/theme';

/**
 * Pocket mode: the screen goes black and dim but the app stays in the foreground, so the
 * camera, Bluetooth and voice keep running. Hold anywhere for 3 seconds to leave.
 */
export default function Pocket() {
  const level = useLive((s) => s.obstacle.level);
  const saved = useRef<number | null>(null);
  const hint = useSharedValue(1);

  useEffect(() => {
    void activateKeepAwakeAsync('pocket');
    void Brightness.getBrightnessAsync()
      .then((b) => {
        saved.current = b;
        return Brightness.setBrightnessAsync(0.02);
      })
      .catch(() => {});
    const t = setTimeout(() => {
      hint.value = withTiming(0.12, { duration: 1500 });
    }, 3000);
    return () => {
      clearTimeout(t);
      deactivateKeepAwake('pocket');
      if (saved.current !== null) Brightness.setBrightnessAsync(saved.current).catch(() => {});
      else Brightness.restoreSystemBrightnessAsync?.().catch(() => {});
    };
  }, [hint]);

  const hs = useAnimatedStyle(() => ({ opacity: hint.value }));

  return (
    <Pressable
      style={styles.root}
      delayLongPress={3000}
      onPressIn={() => {
        hint.value = withTiming(1, { duration: 200 });
      }}
      onPressOut={() => {
        hint.value = withTiming(0.12, { duration: 800 });
      }}
      onLongPress={() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        router.back();
      }}
      accessibilityRole="button"
      accessibilityLabel="Pocket mode is on. Press and hold for 3 seconds to exit."
    >
      <StatusBar hidden />
      <Animated.View style={[styles.center, hs]}>
        <View style={[styles.dot, { backgroundColor: levelColor(level) }]} />
        <Text style={styles.title}>Pocket mode</Text>
        <Text style={styles.sub}>Still sensing and talking. Hold anywhere for 3 seconds to exit.</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', gap: 10, paddingHorizontal: 40 },
  dot: { width: 12, height: 12, borderRadius: 6, marginBottom: 6 },
  title: { color: '#777', fontSize: 18, fontWeight: '700' },
  sub: { color: '#555', fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
