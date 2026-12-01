import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSequence,
  withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, font, radius, space } from '../theme';

type IconName = keyof typeof Ionicons.glyphMap;

export function Card({ children, style, glow }: { children: ReactNode; style?: StyleProp<ViewStyle>; glow?: string }) {
  return <View style={[styles.card, glow ? { borderColor: glow + '55' } : null, style]}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.section} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

/** Pressable with a spring "press" scale and light haptic. */
export function Press({
  children, onPress, onLongPress, style, containerStyle, label, hint, disabled, haptic = true,
}: {
  children: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label: string;
  hint?: string;
  disabled?: boolean;
  haptic?: boolean;
}) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={() => {
        s.value = withSpring(0.96, { damping: 18, stiffness: 400 });
      }}
      onPressOut={() => {
        s.value = withSpring(1, { damping: 14, stiffness: 300 });
      }}
      onPress={() => {
        if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.();
      }}
      onLongPress={onLongPress}
      hitSlop={6}
      style={containerStyle}
    >
      <Animated.View style={[style, a, disabled ? { opacity: 0.45 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}

export const ActionTile = memo(function ActionTile({
  icon, title, sub, onPress, active, tint = colors.accent, label,
}: {
  icon: IconName;
  title: string;
  sub: string;
  onPress: () => void;
  active?: boolean;
  tint?: string;
  label: string;
}) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = active ? withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0, { duration: 650 })), -1) : withTiming(0);
  }, [active, pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.25 + 0.6 * pulse.value, transform: [{ scale: 1 + 0.08 * pulse.value }] }));
  return (
    <Press onPress={onPress} label={label} containerStyle={{ flex: 1 }} style={[styles.tile, { flex: 1 }, active ? { borderColor: tint, backgroundColor: tint + '1A' } : null]}>
      <View style={styles.tileIconWrap}>
        <Animated.View style={[styles.tileIconRing, { borderColor: tint }, ring]} />
        <View style={[styles.tileIcon, { backgroundColor: tint + '22' }]}>
          <Ionicons name={icon} size={26} color={tint} />
        </View>
      </View>
      <Text style={styles.tileTitle}>{title}</Text>
      <Text style={styles.tileSub} numberOfLines={2}>
        {sub}
      </Text>
    </Press>
  );
});

const ACircle = Animated.createAnimatedComponent(Circle);

/** Press and hold to confirm (used for SOS). */
export function HoldButton({ onConfirm, label, sub, ms = 1200 }: { onConfirm: () => void; label: string; sub: string; ms?: number }) {
  const p = useSharedValue(0);
  const R = 30, C = 2 * Math.PI * R;
  const props = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.value) }));
  const fire = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    onConfirm();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. Press and hold`}
      onPressIn={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        p.value = withTiming(1, { duration: ms, easing: Easing.linear }, (done) => {
          if (done) {
            scheduleOnRN(fire);
            p.value = withTiming(0, { duration: 250 });
          }
        });
      }}
      onPressOut={() => {
        if (p.value < 1) p.value = withTiming(0, { duration: 200 });
      }}
      style={[styles.tile, styles.sosTile]}
    >
      <View style={styles.tileIconWrap}>
        <Svg width={72} height={72} style={StyleSheet.absoluteFill}>
          <Circle cx={36} cy={36} r={R} stroke={colors.danger + '33'} strokeWidth={4} fill="none" />
          <ACircle
            cx={36} cy={36} r={R} stroke={colors.danger} strokeWidth={4} fill="none" strokeLinecap="round"
            strokeDasharray={`${C} ${C}`} animatedProps={props} transform="rotate(-90 36 36)"
          />
        </Svg>
        <View style={[styles.tileIcon, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name="alert" size={28} color={colors.danger} />
        </View>
      </View>
      <Text style={[styles.tileTitle, { color: colors.danger }]}>{label}</Text>
      <Text style={styles.tileSub}>{sub}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: {
  options: { id: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(o.id);
            }}
            style={[styles.segItem, on && styles.segOn]}
          >
            {o.icon ? <Ionicons name={o.icon} size={16} color={on ? colors.bg : colors.textDim} /> : null}
            <Text style={[styles.segText, on && { color: colors.bg }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress, sub }: { label: string; on: boolean; onPress: () => void; sub?: string }) {
  return (
    <Press onPress={onPress} label={label} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: colors.bg }]}>{label}</Text>
      {sub ? <Text style={[styles.chipSub, on && { color: colors.bg + 'AA' }]}>{sub}</Text> : null}
    </Press>
  );
}

export function Dot({ color, pulse }: { color: string; pulse?: boolean }) {
  const v = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(v);
    v.value = pulse ? withRepeat(withSequence(withTiming(0.3, { duration: 700 }), withTiming(1, { duration: 700 })), -1) : 1;
  }, [pulse, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, a]} />;
}

export function Stepper({ value, onChange, step, min, max, unit }: { value: number; onChange: (v: number) => void; step: number; min: number; max: number; unit: string }) {
  const fmt = (v: number) => (Number.isInteger(step) ? String(v) : v.toFixed(2));
  return (
    <View style={styles.stepper}>
      <Press label={`Decrease, ${fmt(value)} ${unit}`} onPress={() => onChange(Math.max(min, +(value - step).toFixed(2)))} style={styles.stepBtn}>
        <Ionicons name="remove" size={20} color={colors.text} />
      </Press>
      <Text style={styles.stepVal}>
        {fmt(value)}
        <Text style={styles.stepUnit}> {unit}</Text>
      </Text>
      <Press label={`Increase, ${fmt(value)} ${unit}`} onPress={() => onChange(Math.min(max, +(value + step).toFixed(2)))} style={styles.stepBtn}>
        <Ionicons name="add" size={20} color={colors.text} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4) },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(2.5), marginTop: space(1) },
  section: { fontFamily: font.semibold, fontSize: 12.5, letterSpacing: 1.4, color: colors.textFaint, textTransform: 'uppercase' },
  tile: {
    flex: 1, minHeight: 148, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    padding: space(4), justifyContent: 'flex-end',
  },
  sosTile: { borderColor: colors.danger + '40', backgroundColor: '#1A0F13' },
  tileIconWrap: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', marginBottom: space(2), marginLeft: -space(2) },
  tileIconRing: { position: 'absolute', width: 60, height: 60, borderRadius: 30, borderWidth: 1.5 },
  tileIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontFamily: font.bold, fontSize: 19, color: colors.text, letterSpacing: -0.2 },
  tileSub: { fontFamily: font.regular, fontSize: 13, color: colors.textDim, marginTop: 2, lineHeight: 18 },
  seg: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.border },
  segItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.text },
  segText: { fontFamily: font.semibold, fontSize: 14, color: colors.textDim },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontFamily: font.semibold, fontSize: 14, color: colors.text },
  chipSub: { fontFamily: font.regular, fontSize: 11, color: colors.textFaint, marginTop: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  stepBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontFamily: font.bold, fontSize: 18, color: colors.text, minWidth: 74, textAlign: 'center' },
  stepUnit: { fontFamily: font.medium, fontSize: 13, color: colors.textDim },
});
