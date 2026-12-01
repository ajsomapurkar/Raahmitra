import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sparkline } from '../../src/components/Sparkline';
import { Card, Press, SectionTitle } from '../../src/components/ui';
import { engine } from '../../src/engine/engine';
import { useLive } from '../../src/state/live';
import { useSettings } from '../../src/state/settings';
import { F_DROP, F_FALL, F_GROUND, F_NOIMU, F_WEAK, type ButtonEvent } from '../../src/stick/protocol';
import { colors, font, levelColor, radius, space } from '../../src/theme';

const LEVEL_NAME = ['Clear', 'Far', 'Near', 'Close', 'Stop'];

function Tile({ icon, label, value, tint = colors.text }: { icon: any; label: string; value: string; tint?: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Ionicons name={icon} size={18} color={colors.textFaint} />
      <Text style={[styles.tileVal, { color: tint }]}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function Flag({ on, label, color }: { on: boolean; label: string; color: string }) {
  return (
    <View style={[styles.flag, on && { backgroundColor: color + '26', borderColor: color }]}>
      <Text style={[styles.flagText, on && { color }]}>{label}</Text>
    </View>
  );
}

const SIM_BUTTONS: { e: ButtonEvent; label: string; sub: string }[] = [
  { e: { btn: 1, type: 1 }, label: 'A ×1', sub: 'Ask' },
  { e: { btn: 1, type: 2 }, label: 'A ×2', sub: 'Describe' },
  { e: { btn: 1, type: 3 }, label: 'A hold', sub: 'Talk level' },
  { e: { btn: 2, type: 1 }, label: 'B ×1', sub: 'Battery' },
  { e: { btn: 2, type: 2 }, label: 'B ×2', sub: 'Repeat' },
  { e: { btn: 2, type: 3 }, label: 'B hold', sub: 'SOS' },
];

export default function LiveScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const o = useLive((s) => s.obstacle);
  const batt = useLive((s) => s.battery);
  const pps = useLive((s) => s.packetsPerSec);
  const log = useLive((s) => s.log);
  const link = useLive((s) => s.link);
  const source = useSettings((s) => s.source);
  const pad = width >= 720 ? space(8) : space(5);
  const chartW = Math.min(width, 900) - pad * 2 - space(8);
  const color = levelColor(o.level, (o.flags & F_DROP) !== 0);
  const sim = engine.simulator;

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + space(3), paddingHorizontal: pad, paddingBottom: space(10), gap: space(4) }}>
      <Text style={styles.title} accessibilityRole="header">
        Live data
      </Text>

      <Card>
        <View style={styles.bigRow}>
          <View>
            <Text style={[styles.big, { color }]}>{o.cm ? `${(o.cm / 100).toFixed(2)} m` : '—'}</Text>
            <Text style={styles.bigSub}>
              Level {o.level} · {LEVEL_NAME[o.level]}
            </Text>
          </View>
          <View style={styles.levelBar} accessibilityLabel={`Alert level ${o.level} of 4`}>
            {[1, 2, 3, 4].map((l) => (
              <View key={l} style={[styles.levelSeg, { backgroundColor: o.level >= l ? levelColor(l) : colors.surface3 }]} />
            ))}
          </View>
        </View>
        <View style={{ marginTop: space(4) }}>
          <Sparkline width={chartW} height={150} />
        </View>
        <View style={styles.flags}>
          <Flag on={(o.flags & F_GROUND) !== 0} label="Ground filtered" color={colors.safe} />
          <Flag on={(o.flags & F_DROP) !== 0} label="Drop-off" color={colors.drop} />
          <Flag on={(o.flags & F_FALL) !== 0} label="Fall" color={colors.danger} />
          <Flag on={(o.flags & F_WEAK) !== 0} label="No return" color={colors.warn} />
          <Flag on={(o.flags & F_NOIMU) !== 0} label="No IMU" color={colors.warn} />
        </View>
      </Card>

      <View style={styles.tiles}>
        <Tile icon="speedometer-outline" label="Updates / s" value={String(pps)} tint={pps >= 8 ? colors.safe : colors.warn} />
        <Tile icon="trending-up-outline" label="Beam angle" value={`${o.elev}°`} />
        <Tile icon="battery-half-outline" label="Stick battery" value={batt ? `${batt.pct}%` : '—'} tint={batt && batt.pct < 20 ? colors.danger : colors.text} />
        <Tile icon="flash-outline" label="Cell voltage" value={batt?.mv ? `${(batt.mv / 1000).toFixed(2)} V` : '—'} />
      </View>

      {source === 'sim' && sim ? (
        <Animated.View entering={FadeInDown}>
          <SectionTitle>Simulator</SectionTitle>
          <Card style={{ gap: space(3) }}>
            <Text style={styles.simNote}>Test the app without the stick. Trigger events or press the stick buttons.</Text>
            <View style={styles.simRow}>
              <Press label="Obstacle approaching" onPress={() => sim.triggerObstacle()} style={[styles.simBtn, { borderColor: colors.warn }]}>
                <Ionicons name="cube-outline" size={18} color={colors.warn} />
                <Text style={styles.simBtnText}>Obstacle</Text>
              </Press>
              <Press label="Drop-off" onPress={() => sim.triggerDrop()} style={[styles.simBtn, { borderColor: colors.drop }]}>
                <Ionicons name="arrow-down-outline" size={18} color={colors.drop} />
                <Text style={styles.simBtnText}>Drop-off</Text>
              </Press>
              <Press label="Fall" onPress={() => sim.triggerFall()} style={[styles.simBtn, { borderColor: colors.danger }]}>
                <Ionicons name="body-outline" size={18} color={colors.danger} />
                <Text style={styles.simBtnText}>Fall</Text>
              </Press>
            </View>
            <View style={styles.btnGrid}>
              {SIM_BUTTONS.map((b) => (
                <Press key={b.label} label={`Stick button ${b.label}, ${b.sub}`} onPress={() => sim.press(b.e)} style={styles.stickBtn}>
                  <Text style={styles.stickBtnLabel}>{b.label}</Text>
                  <Text style={styles.stickBtnSub}>{b.sub}</Text>
                </Press>
              ))}
            </View>
          </Card>
        </Animated.View>
      ) : null}

      <SectionTitle right={<Text style={styles.linkTag}>{link === 'sim' ? 'SIMULATED' : link.toUpperCase()}</Text>}>Spoken messages</SectionTitle>
      <Card style={{ paddingVertical: space(2) }}>
        {log.length === 0 ? <Text style={styles.empty}>Nothing spoken yet.</Text> : null}
        {log.map((m) => (
          <Animated.View key={m.id} layout={LinearTransition} entering={FadeInDown.duration(220)} style={styles.logRow}>
            <View style={[styles.logDot, { backgroundColor: ['#6B7586', colors.info, colors.safe, colors.warn, colors.danger][m.prio] }]} />
            <Text style={styles.logText} numberOfLines={2}>
              {m.text}
            </Text>
            <Text style={styles.logTime}>{new Date(m.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</Text>
          </Animated.View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.black, fontSize: 28, color: colors.text, letterSpacing: -0.6 },
  bigRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  big: { fontFamily: font.black, fontSize: 40, letterSpacing: -1 },
  bigSub: { fontFamily: font.medium, fontSize: 14, color: colors.textDim },
  levelBar: { flexDirection: 'row', gap: 5, alignItems: 'flex-end' },
  levelSeg: { width: 10, height: 34, borderRadius: 3 },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space(3) },
  flag: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 10 },
  flagText: { fontFamily: font.semibold, fontSize: 12, color: colors.textFaint },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  tile: {
    flexGrow: 1, flexBasis: '45%', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: space(4), gap: 4,
  },
  tileVal: { fontFamily: font.bold, fontSize: 22, letterSpacing: -0.4 },
  tileLabel: { fontFamily: font.medium, fontSize: 12.5, color: colors.textFaint },
  simNote: { fontFamily: font.regular, fontSize: 13.5, color: colors.textDim, lineHeight: 19 },
  simRow: { flexDirection: 'row', gap: space(2) },
  simBtn: { flex: 1, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, backgroundColor: colors.surface2 },
  simBtnText: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text },
  btnGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  stickBtn: { flexBasis: '31%', flexGrow: 1, backgroundColor: colors.surface2, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  stickBtnLabel: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  stickBtnSub: { fontFamily: font.regular, fontSize: 12, color: colors.textFaint, marginTop: 2 },
  linkTag: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.textFaint },
  empty: { fontFamily: font.regular, fontSize: 14, color: colors.textFaint, paddingVertical: space(3) },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  logDot: { width: 7, height: 7, borderRadius: 4 },
  logText: { flex: 1, fontFamily: font.medium, fontSize: 14.5, color: colors.text },
  logTime: { fontFamily: font.regular, fontSize: 11.5, color: colors.textFaint },
});
