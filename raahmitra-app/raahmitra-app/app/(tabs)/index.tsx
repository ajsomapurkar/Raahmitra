import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraFeed } from '../../src/components/hosts';
import { ProximityOrb } from '../../src/components/ProximityOrb';
import { StatusPill, VoiceBars } from '../../src/components/status';
import { ActionTile, Card, HoldButton, Press, Segmented } from '../../src/components/ui';
import { engine } from '../../src/engine/engine';
import { startSos } from '../../src/engine/sos';
import { repeatLast } from '../../src/speech/speaker';
import { useLive } from '../../src/state/live';
import { useSettings, type Verbosity } from '../../src/state/settings';
import { F_DROP } from '../../src/stick/protocol';
import { colors, font, levelColor, radius, space } from '../../src/theme';

const VERB: { id: Verbosity; label: string; icon: any }[] = [
  { id: 'quiet', label: 'Quiet', icon: 'volume-mute-outline' },
  { id: 'guide', label: 'Guide', icon: 'navigate-outline' },
  { id: 'narrate', label: 'Narrate', icon: 'chatbubbles-outline' },
];

function OrbSection({ size }: { size: number }) {
  const o = useLive((s) => s.obstacle);
  const link = useLive((s) => s.link);
  const drop = (o.flags & F_DROP) !== 0;
  const online = link === 'connected' || link === 'sim';
  let label = 'Clear', sub = 'Path ahead is clear';
  if (!online) {
    label = 'No stick';
    sub = link === 'scanning' || link === 'connecting' ? 'Searching for the stick' : 'Connect in Settings';
  } else if (drop) {
    label = 'Drop-off';
    sub = 'Step down or hole ahead';
  } else if (o.level > 0) {
    label = `${(o.cm / 100).toFixed(1)} m`;
    sub = ['', 'Obstacle ahead', 'Getting close', 'Very close', 'Stop'][o.level];
  }
  return <ProximityOrb size={size} level={online ? o.level : 0} cm={online ? o.cm : 0} drop={online && drop} label={label} sub={sub} />;
}

function MessageCard() {
  const msg = useLive((s) => s.lastMessage);
  const ai = useLive((s) => s.ai);
  const speakingish = ai === 'listening' || ai === 'thinking' || ai === 'speaking';
  const label = ai === 'listening' ? 'Listening…' : ai === 'thinking' ? 'Thinking…' : 'Last message';
  return (
    <Press label={msg ? `Repeat: ${msg.text}` : 'No messages yet'} onPress={() => repeatLast()} style={styles.msg}>
      <View style={styles.msgHead}>
        <VoiceBars active={speakingish} color={ai === 'listening' ? colors.danger : colors.accent} />
        <Text style={styles.msgLabel}>{label}</Text>
        <View style={{ flex: 1 }} />
        <Ionicons name="repeat" size={16} color={colors.textFaint} />
      </View>
      <Animated.Text key={msg?.id ?? 0} entering={FadeIn.duration(250)} style={styles.msgText} numberOfLines={3}>
        {msg?.text ?? 'Messages you hear in your earbud appear here. Tap to repeat.'}
      </Animated.Text>
    </Press>
  );
}

export default function WalkScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const verbosity = useSettings((s) => s.verbosity);
  const vision = useSettings((s) => s.visionEnabled);
  const setS = useSettings((s) => s.set);
  const ai = useLive((s) => s.ai);
  const level = useLive((s) => s.obstacle.level);

  const wide = width >= 720;
  const pad = wide ? space(8) : space(5);
  const orbSize = useMemo(
    () => Math.round(Math.min(wide ? (width - pad * 3) / 2 : width - pad * 2, height * (wide ? 0.6 : 0.38), 360)),
    [width, height, wide, pad],
  );

  const controls = (
    <View style={{ gap: space(4) }}>
      <MessageCard />
      <Segmented options={VERB} value={verbosity} onChange={(v) => engine.setVerbosity(v)} />
      <View style={styles.grid}>
        <ActionTile
          icon={ai === 'listening' ? 'stop' : 'mic'}
          title={ai === 'listening' ? 'Stop' : 'Ask'}
          sub={ai === 'listening' ? 'Tap when done' : ai === 'thinking' ? 'Thinking…' : 'Ask anything aloud'}
          active={ai === 'listening'}
          tint={ai === 'listening' ? colors.danger : colors.accent}
          onPress={() => void engine.askToggle()}
          label={ai === 'listening' ? 'Stop listening' : 'Ask a question'}
        />
        <ActionTile
          icon="eye"
          title="Describe"
          sub="What's in front of me"
          tint={colors.info}
          active={ai === 'thinking'}
          onPress={() => void engine.describe()}
          label="Describe the scene"
        />
      </View>
      <View style={styles.grid}>
        <HoldButton label="SOS" sub="Hold to alert contacts" onConfirm={() => startSos(5, 'screen')} />
        <ActionTile
          icon="moon"
          title="Pocket"
          sub="Black screen, keeps sensing"
          tint={colors.drop}
          onPress={() => router.push('/pocket')}
          label="Pocket mode"
        />
      </View>
      <Card style={styles.visionCard}>
        <View style={styles.visionHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.visionTitle}>Vision</Text>
            <Text style={styles.visionSub}>Phone camera for Describe and Narrate</Text>
          </View>
          <Switch
            value={vision}
            onValueChange={(v) => setS({ visionEnabled: v })}
            trackColor={{ true: colors.accent, false: colors.surface3 }}
            thumbColor="#fff"
            accessibilityLabel="Vision"
          />
        </View>
        <CameraFeed enabled={vision} height={wide ? 180 : 132} />
      </Card>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View pointerEvents="none" style={[styles.glow, { backgroundColor: levelColor(level), opacity: level ? 0.07 : 0.035 }]} />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingHorizontal: pad, paddingBottom: space(8) }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brand} accessibilityRole="header">
              Raah<Text style={{ color: colors.accent }}> Mitra</Text>
            </Text>
            <Text style={styles.tag}>Your walking companion</Text>
          </View>
          <StatusPill onPress={() => router.push('/settings')} />
        </View>

        {wide ? (
          <View style={styles.wideRow}>
            <Animated.View entering={FadeInDown.duration(400)} style={styles.orbWrap}>
              <OrbSection size={orbSize} />
            </Animated.View>
            <View style={{ flex: 1 }}>{controls}</View>
          </View>
        ) : (
          <>
            <Animated.View entering={FadeInDown.duration(400)} style={[styles.orbWrap, { marginVertical: space(3) }]}>
              <OrbSection size={orbSize} />
            </Animated.View>
            {controls}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: -220, left: -120, right: -120, height: 520, borderRadius: 400 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { fontFamily: font.black, fontSize: 26, color: colors.text, letterSpacing: -0.6 },
  tag: { fontFamily: font.medium, fontSize: 13, color: colors.textFaint, marginTop: 1 },
  wideRow: { flexDirection: 'row', gap: space(8), alignItems: 'flex-start', marginTop: space(6) },
  orbWrap: { alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', gap: space(3) },
  msg: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), gap: space(2) },
  msgHead: { flexDirection: 'row', alignItems: 'center', gap: space(2.5) },
  msgLabel: { fontFamily: font.semibold, fontSize: 12.5, letterSpacing: 1.1, textTransform: 'uppercase', color: colors.textFaint },
  msgText: { fontFamily: font.semibold, fontSize: 19, lineHeight: 26, color: colors.text },
  visionCard: { gap: space(3) },
  visionHead: { flexDirection: 'row', alignItems: 'center' },
  visionTitle: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  visionSub: { fontFamily: font.regular, fontSize: 13, color: colors.textDim, marginTop: 2 },
});
