import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusPill } from '../../src/components/status';
import { Card, Chip, Press, SectionTitle, Segmented, Stepper } from '../../src/components/ui';
import { askAi } from '../../src/engine/ai';
import { engine } from '../../src/engine/engine';
import { phrasesFor } from '../../src/speech/phrases';
import { checkVoices, PRIO, say, voiceAvailable } from '../../src/speech/speaker';
import { toast, useLive } from '../../src/state/live';
import { DEFAULT_MODEL, LANGS, loadApiKey, saveApiKey, useSettings, type Source, type Verbosity } from '../../src/state/settings';
import { isExpoGo } from '../../src/stick/ble';
import { cmd } from '../../src/stick/protocol';
import { colors, font, radius, space } from '../../src/theme';

function Row({ title, sub, right }: { title: string; sub?: string; right: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, paddingRight: space(3) }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor={colors.textFaint} style={[styles.input, style]} accessibilityLabel={label} {...rest} />
    </View>
  );
}

const SW = (p: { value: boolean; onValueChange: (v: boolean) => void; label: string }) => (
  <Switch value={p.value} onValueChange={p.onValueChange} trackColor={{ true: colors.accent, false: colors.surface3 }} thumbColor="#fff" accessibilityLabel={p.label} />
);

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const s = useSettings();
  const link = useLive((x) => x.link);
  const note = useLive((x) => x.linkNote);
  const [key, setKey] = useState('');
  const [keySaved, setKeySaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [, setVoicesTick] = useState(0);
  const pad = width >= 720 ? space(8) : space(5);

  useEffect(() => {
    void loadApiKey().then((k) => {
      setKey(k);
      setKeySaved(!!k);
    });
    void checkVoices().then(() => setVoicesTick((t) => t + 1));
  }, []);

  const changeSource = async (src: Source) => {
    s.set({ source: src });
    await engine.useSource(src);
  };

  const testAi = async () => {
    setTesting(true);
    await saveApiKey(key);
    setKeySaved(!!key);
    const r = await askAi({ mode: 'test' }, 12000);
    setTesting(false);
    if (r.ok) {
      say(r.text, PRIO.object, 'answer', { force: true });
      toast('AI is working', 'info');
    } else {
      toast(r.reason === 'nokey' ? 'Add an API key or proxy URL first' : `AI failed: ${r.detail ?? r.reason}`, 'error');
    }
  };

  const setContact = (i: number, patch: Partial<{ name: string; phone: string }>) => {
    const c = s.contacts.map((x, j) => (j === i ? { ...x, ...patch } : x));
    s.set({ contacts: c });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingHorizontal: pad, paddingBottom: space(12), gap: space(3) }}
      >
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Settings
          </Text>
          <StatusPill />
        </View>

        {/* ---------------- stick */}
        <SectionTitle>Stick</SectionTitle>
        <Card style={{ gap: space(4) }}>
          <Segmented
            options={[
              { id: 'sim' as Source, label: 'Simulated', icon: 'flask-outline' },
              { id: 'ble' as Source, label: 'Real stick', icon: 'bluetooth' },
            ]}
            value={s.source}
            onChange={(v) => void changeSource(v)}
          />
          {s.source === 'ble' && isExpoGo ? (
            <View style={styles.notice}>
              <Ionicons name="information-circle" size={18} color={colors.warn} />
              <Text style={styles.noticeText}>
                Expo Go cannot use Bluetooth. Make a development build (see README) to connect the real stick. Until then, use Simulated.
              </Text>
            </View>
          ) : null}
          {note ? <Text style={styles.rowSub}>{note}</Text> : null}
          {s.source === 'ble' && !isExpoGo ? (
            <View style={styles.btnRow}>
              <Press label="Reconnect" onPress={() => void changeSource('ble')} style={styles.btn}>
                <Ionicons name="refresh" size={16} color={colors.text} />
                <Text style={styles.btnText}>Reconnect</Text>
              </Press>
              <Press label="Find my stick" disabled={link !== 'connected'} onPress={() => void engine.link?.send(cmd.findStick())} style={styles.btn}>
                <Ionicons name="locate" size={16} color={colors.text} />
                <Text style={styles.btnText}>Find my stick</Text>
              </Press>
            </View>
          ) : null}
          <Row title="Stick length" sub="Tip to top of the grip" right={<Stepper value={s.stickLenCm} onChange={(v) => s.set({ stickLenCm: v })} step={1} min={80} max={160} unit="cm" />} />
          <Row title="Pod angle" sub="Read it off the marks on the handle" right={<Stepper value={s.podPitch} onChange={(v) => s.set({ podPitch: v })} step={5} min={20} max={60} unit="°" />} />
        </Card>

        {/* ---------------- voice */}
        <SectionTitle>Voice</SectionTitle>
        <Card style={{ gap: space(4) }}>
          <Text style={styles.fieldLabel}>Language</Text>
          <View style={styles.chips}>
            {LANGS.map((l) => (
              <Chip
                key={l.id}
                label={l.native}
                sub={voiceAvailable(l.id) ? l.label : `${l.label} · no voice`}
                on={s.language === l.id}
                onPress={() => {
                  s.set({ language: l.id });
                  setTimeout(() => say(phrasesFor(l.id).clear, PRIO.object, 'test', { force: true, lang: l.id }), 50);
                }}
              />
            ))}
          </View>
          {!voiceAvailable(s.language) ? (
            <View style={styles.notice}>
              <Ionicons name="warning" size={18} color={colors.warn} />
              <Text style={styles.noticeText}>
                This phone has no voice for this language yet, so English is used. Install it in Android Settings → Text-to-speech → Google → Install voice data.
              </Text>
            </View>
          ) : null}
          <Text style={styles.fieldLabel}>How much it talks</Text>
          <Segmented
            options={[
              { id: 'quiet' as Verbosity, label: 'Quiet' },
              { id: 'guide' as Verbosity, label: 'Guide' },
              { id: 'narrate' as Verbosity, label: 'Narrate' },
            ]}
            value={s.verbosity}
            onChange={(v) => engine.setVerbosity(v)}
          />
          <Row title="Speaking speed" right={<Stepper value={s.speechRate} onChange={(v) => s.set({ speechRate: v })} step={0.05} min={0.7} max={1.6} unit="×" />} />
          <Row title="Keep earbuds awake" sub="Stops the first word getting cut off" right={<SW label="Keep earbuds awake" value={s.keepEarbudsAwake} onValueChange={(v) => s.set({ keepEarbudsAwake: v })} />} />
          <Row title="Vision" sub="Use the phone camera" right={<SW label="Vision" value={s.visionEnabled} onValueChange={(v) => s.set({ visionEnabled: v })} />} />
        </Card>

        {/* ---------------- SOS */}
        <SectionTitle>Emergency contacts</SectionTitle>
        <Card style={{ gap: space(4) }}>
          {s.contacts.map((c, i) => (
            <View key={i} style={styles.contactRow}>
              <Field label={`Contact ${i + 1} name`} value={c.name} onChangeText={(t) => setContact(i, { name: t })} placeholder="Name" />
              <Field label="Phone" value={c.phone} onChangeText={(t) => setContact(i, { phone: t })} placeholder="+91…" keyboardType="phone-pad" />
            </View>
          ))}
          <Text style={styles.rowSub}>SOS opens an SMS with your live location to both, then calls the first contact.</Text>
        </Card>

        {/* ---------------- AI */}
        <SectionTitle>AI assistant</SectionTitle>
        <Card style={{ gap: space(4) }}>
          <Field
            label="Gemini API key"
            value={key}
            onChangeText={(t) => {
              setKey(t);
              setKeySaved(false);
            }}
            placeholder="Paste key from Google AI Studio"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.contactRow}>
            <Field label="Model" value={s.aiModel} onChangeText={(t) => s.set({ aiModel: t })} placeholder={DEFAULT_MODEL} autoCapitalize="none" />
          </View>
          <Field
            label="Proxy URL (optional)"
            value={s.aiProxyUrl}
            onChangeText={(t) => s.set({ aiProxyUrl: t.trim() })}
            placeholder="https://…/functions/v1/ai"
            autoCapitalize="none"
            keyboardType="url"
          />
          <View style={styles.btnRow}>
            <Press
              label="Save key"
              onPress={async () => {
                await saveApiKey(key);
                setKeySaved(!!key);
                toast(key ? 'Key saved on this phone' : 'Key removed');
              }}
              style={[styles.btn, keySaved && { borderColor: colors.safe }]}
            >
              <Ionicons name={keySaved ? 'checkmark-circle' : 'save-outline'} size={16} color={keySaved ? colors.safe : colors.text} />
              <Text style={styles.btnText}>{keySaved ? 'Saved' : 'Save key'}</Text>
            </Press>
            <Press label="Test AI" disabled={testing} onPress={() => void testAi()} style={[styles.btn, styles.btnAccent]}>
              <Ionicons name="sparkles" size={16} color={colors.bg} />
              <Text style={[styles.btnText, { color: colors.bg }]}>{testing ? 'Testing…' : 'Test AI'}</Text>
            </Press>
          </View>
          <Text style={styles.rowSub}>The key is stored in the phone's secure storage. For anything beyond a demo, use a proxy so the key never ships in the app.</Text>
        </Card>

        <Text style={styles.about}>Raah Mitra · app 1.0 · works with stick firmware 1.2</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.black, fontSize: 28, color: colors.text, letterSpacing: -0.6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { fontFamily: font.semibold, fontSize: 15.5, color: colors.text },
  rowSub: { fontFamily: font.regular, fontSize: 13, color: colors.textDim, marginTop: 2, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  fieldLabel: { fontFamily: font.semibold, fontSize: 12.5, color: colors.textFaint, letterSpacing: 0.4 },
  input: {
    backgroundColor: colors.surface2, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, color: colors.text,
    fontFamily: font.medium, fontSize: 15, paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 13 : 10,
  },
  contactRow: { flexDirection: 'row', gap: space(3) },
  notice: { flexDirection: 'row', gap: 10, backgroundColor: colors.warn + '14', borderColor: colors.warn + '40', borderWidth: 1, borderRadius: radius.md, padding: 12 },
  noticeText: { flex: 1, fontFamily: font.regular, fontSize: 13, color: colors.text, lineHeight: 18 },
  btnRow: { flexDirection: 'row', gap: space(3) },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  btnAccent: { backgroundColor: colors.accent, borderColor: colors.accent },
  btnText: { fontFamily: font.semibold, fontSize: 14, color: colors.text },
  about: { fontFamily: font.regular, fontSize: 12, color: colors.textFaint, textAlign: 'center', marginTop: space(4) },
});
