import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { cancelSos } from '../engine/sos';
import { engine } from '../engine/engine';
import { useLive } from '../state/live';
import { cmd } from '../stick/protocol';
import { colors, font, radius } from '../theme';
import { Dot, Press } from './ui';

/** Stick connection + battery pill. */
export const StatusPill = memo(function StatusPill({ onPress }: { onPress?: () => void }) {
  const link = useLive((s) => s.link);
  const name = useLive((s) => s.deviceName);
  const batt = useLive((s) => s.battery?.pct);
  const map = {
    connected: { c: colors.safe, t: name || 'Stick connected', pulse: false },
    sim: { c: colors.info, t: 'Simulated stick', pulse: false },
    scanning: { c: colors.warn, t: 'Searching…', pulse: true },
    connecting: { c: colors.warn, t: 'Connecting…', pulse: true },
    error: { c: colors.danger, t: 'Stick offline', pulse: false },
    off: { c: colors.textFaint, t: 'No stick', pulse: false },
  } as const;
  const m = map[link];
  const showBatt = (link === 'connected' || link === 'sim') && batt !== undefined;
  const battIcon = batt === undefined ? 'battery-dead' : batt > 60 ? 'battery-full' : batt > 25 ? 'battery-half' : 'battery-dead';
  return (
    <Press onPress={onPress} label={`${m.t}${showBatt ? `, battery ${batt} percent` : ''}`} style={styles.pill}>
      <Dot color={m.c} pulse={m.pulse} />
      <Text style={styles.pillText} numberOfLines={1}>
        {m.t}
      </Text>
      {showBatt ? (
        <View style={styles.batt}>
          <Ionicons name={battIcon} size={16} color={batt! < 20 ? colors.danger : colors.textDim} />
          <Text style={styles.battText}>{batt}%</Text>
        </View>
      ) : null}
    </Press>
  );
});

/** Three bars that bounce while the app is speaking or listening. */
export function VoiceBars({ active, color = colors.accent }: { active: boolean; color?: string }) {
  const a = useSharedValue(0.3), b = useSharedValue(0.3), c = useSharedValue(0.3);
  useEffect(() => {
    [a, b, c].forEach((v, i) => {
      cancelAnimation(v);
      v.value = active
        ? withDelay(i * 120, withRepeat(withSequence(withTiming(1, { duration: 260 }), withTiming(0.3, { duration: 260 })), -1))
        : withTiming(0.3);
    });
  }, [active, a, b, c]);
  const sa = useAnimatedStyle(() => ({ transform: [{ scaleY: a.value }] }));
  const sb = useAnimatedStyle(() => ({ transform: [{ scaleY: b.value }] }));
  const sc = useAnimatedStyle(() => ({ transform: [{ scaleY: c.value }] }));
  return (
    <View style={styles.bars}>
      {[sa, sb, sc].map((s, i) => (
        <Animated.View key={i} style={[styles.bar, { backgroundColor: color }, s]} />
      ))}
    </View>
  );
}

/** Full-screen SOS countdown (mounted at the root so it shows on any tab). */
export function SosOverlay() {
  const left = useLive((s) => s.sosCountdown);
  const reason = useLive((s) => s.sosReason);
  const pulse = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(pulse);
    if (left !== null) pulse.value = withRepeat(withSequence(withTiming(1.08, { duration: 500 }), withTiming(1, { duration: 500 })), -1);
  }, [left !== null, pulse]); // eslint-disable-line react-hooks/exhaustive-deps
  const ps = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Modal visible={left !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { cancelSos(); }}>
      <View style={styles.sos} accessibilityViewIsModal accessibilityLiveRegion="assertive">
        <Text style={styles.sosKicker}>{reason === 'fall' ? 'FALL DETECTED' : 'EMERGENCY'}</Text>
        <Animated.View style={[styles.sosRing, ps]}>
          <Text style={styles.sosNum} accessibilityLabel={`Sending SOS in ${left} seconds`}>
            {left}
          </Text>
        </Animated.View>
        <Text style={styles.sosText}>Sending SOS with your location to your emergency contacts</Text>
        <Press
          label="Cancel SOS"
          onPress={() => {
            cancelSos();
            void engine.link?.send(cmd.cancelFall());
          }}
          style={styles.sosCancel}
        >
          <Text style={styles.sosCancelText}>I'm OK — cancel</Text>
        </Press>
        <Text style={styles.sosHint}>Or press any button on the stick</Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.pill,
    paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, maxWidth: 240,
  },
  pillText: { fontFamily: font.semibold, fontSize: 13, color: colors.text, flexShrink: 1 },
  batt: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 2 },
  battText: { fontFamily: font.medium, fontSize: 12, color: colors.textDim },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 18 },
  bar: { width: 3.5, height: 18, borderRadius: 2 },
  sos: { flex: 1, backgroundColor: '#2A0A10F2', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 18 },
  sosKicker: { fontFamily: font.bold, fontSize: 14, letterSpacing: 3, color: colors.danger },
  sosRing: {
    width: 200, height: 200, borderRadius: 100, borderWidth: 4, borderColor: colors.danger, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.dangerSoft,
  },
  sosNum: { fontFamily: font.black, fontSize: 84, color: '#fff' },
  sosText: { fontFamily: font.medium, fontSize: 17, color: '#FFD9DD', textAlign: 'center', maxWidth: 320, lineHeight: 24 },
  sosCancel: { backgroundColor: '#fff', borderRadius: radius.pill, paddingVertical: 18, paddingHorizontal: 34, marginTop: 8 },
  sosCancelText: { fontFamily: font.bold, fontSize: 18, color: '#2A0A10' },
  sosHint: { fontFamily: font.regular, fontSize: 13, color: '#FFB3BB' },
});
