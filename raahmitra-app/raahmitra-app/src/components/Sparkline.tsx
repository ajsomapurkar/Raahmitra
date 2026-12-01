import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { history, HISTORY_LEN, useLive } from '../state/live';
import { LEVELS } from '../stick/protocol';
import { colors, font, levelColor } from '../theme';

const MAX_CM = 350;

/** Last 12 s of LiDAR distance, redrawn 5x per second. */
function SparklineBase({ width, height }: { width: number; height: number }) {
  useLive((s) => s.historyTick); // subscribe to the 5 Hz tick
  const { cm, level } = history.ordered();
  const padL = 34, padB = 16;
  const w = width - padL, h = height - padB;
  const x = (i: number) => padL + (i / (HISTORY_LEN - 1)) * w;
  const y = (v: number) => (v <= 0 ? 0 : h - (Math.min(v, MAX_CM) / MAX_CM) * h);

  // break the line where the path was clear (cm = 0)
  let d = '';
  let pen = false;
  for (let i = 0; i < cm.length; i++) {
    if (cm[i] > 0) {
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(cm[i]).toFixed(1)}`;
      pen = true;
    } else pen = false;
  }
  const last = cm[cm.length - 1];
  const lastLvl = level[level.length - 1];

  return (
    <View accessible accessibilityLabel={last ? `Distance ${Math.round(last)} centimetres` : 'Path clear'}>
      <Svg width={width} height={height}>
        {LEVELS.map((l, i) => (
          <Rect key={l} x={padL} y={y(l)} width={w} height={h - y(l)} fill={levelColor(i + 1)} opacity={0.035} />
        ))}
        {LEVELS.map((l) => (
          <Line key={'l' + l} x1={padL} x2={width} y1={y(l)} y2={y(l)} stroke={colors.border} strokeDasharray="3 5" />
        ))}
        <Path d={d} stroke={levelColor(lastLvl)} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
      {LEVELS.map((l) => (
        <Text key={'t' + l} style={[styles.axis, { top: y(l) - 7 }]}>
          {l / 100}m
        </Text>
      ))}
      <Text style={[styles.axis, styles.foot, { top: h + 2, left: padL }]}>12 s ago</Text>
      <Text style={[styles.axis, styles.foot, { top: h + 2, right: 0 }]}>now</Text>
    </View>
  );
}

export const Sparkline = memo(SparklineBase);

const styles = StyleSheet.create({
  axis: { position: 'absolute', left: 0, fontFamily: font.medium, fontSize: 10, color: colors.textFaint },
  foot: { fontSize: 10 },
});
