import { memo, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { colors, font, levelColor } from '../theme';

const ACircle = Animated.createAnimatedComponent(Circle);

type Props = { level: number; cm: number; drop: boolean; size: number; label: string; sub?: string };

/** Animated proximity indicator: rings pulse faster and redder as an obstacle gets closer. */
function ProximityOrbBase({ level, cm, drop, size, label, sub }: Props) {
  const color = levelColor(level, drop);
  const t = useSharedValue(0);
  const fill = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(t);
    t.value = 0;
    const duration = drop ? 700 : [3200, 2200, 1500, 950, 600][level] ?? 3200;
    t.value = withRepeat(withTiming(1, { duration, easing: Easing.out(Easing.quad) }), -1, false);
  }, [level, drop, t]);

  useEffect(() => {
    // core grows as the obstacle gets closer (0 = clear, 1 = touching)
    const closeness = cm > 0 ? Math.max(0, Math.min(1, 1 - cm / 320)) : drop ? 0.8 : 0;
    fill.value = withSpring(closeness, { damping: 16, stiffness: 120 });
  }, [cm, drop, fill]);

  const c = size / 2;
  const maxR = size / 2 - 4;
  const r1 = useAnimatedProps(() => {
    const p = t.value % 1;
    return { r: maxR * (0.62 + 0.38 * p), opacity: 0.6 * (1 - p), strokeWidth: 2.5 - 1.5 * p };
  });
  const r2 = useAnimatedProps(() => {
    const p = (t.value + 0.33) % 1;
    return { r: maxR * (0.62 + 0.38 * p), opacity: 0.6 * (1 - p), strokeWidth: 2.5 - 1.5 * p };
  });
  const r3 = useAnimatedProps(() => {
    const p = (t.value + 0.66) % 1;
    return { r: maxR * (0.62 + 0.38 * p), opacity: 0.6 * (1 - p), strokeWidth: 2.5 - 1.5 * p };
  });
  const core = useAnimatedProps(() => ({ r: maxR * (0.56 + 0.05 * fill.value) }));
  const textStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.04 * fill.value }] }));

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="text" accessibilityLabel={`${label}. ${sub ?? ''}`}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="g" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="0.65" stopColor={color} stopOpacity={0.12} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={c} cy={c} r={maxR} fill="url(#g)" opacity={0.35} />
        <Circle cx={c} cy={c} r={maxR} stroke={colors.border} strokeWidth={1} fill="none" />
        <Circle cx={c} cy={c} r={maxR * 0.8} stroke={colors.border} strokeWidth={1} fill="none" />
        <ACircle cx={c} cy={c} stroke={color} fill="none" animatedProps={r1} />
        <ACircle cx={c} cy={c} stroke={color} fill="none" animatedProps={r2} />
        <ACircle cx={c} cy={c} stroke={color} fill="none" animatedProps={r3} />
        <ACircle cx={c} cy={c} fill={colors.surface} stroke={color} strokeWidth={3} animatedProps={core} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, textStyle]} pointerEvents="none">
        <Text style={[styles.big, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
        {sub ? (
          <Text style={styles.sub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}

export const ProximityOrb = memo(ProximityOrbBase);

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: '24%' },
  big: { fontFamily: font.black, fontSize: 46, letterSpacing: -1 },
  sub: { fontFamily: font.medium, fontSize: 13.5, color: colors.textDim, marginTop: 2, letterSpacing: 0.2, textAlign: 'center' },
});
