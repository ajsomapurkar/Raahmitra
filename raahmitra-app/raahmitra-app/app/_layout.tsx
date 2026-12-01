import {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts,
} from '@expo-google-fonts/inter';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost, VoiceHost } from '../src/components/hosts';
import { SosOverlay } from '../src/components/status';
import { engine } from '../src/engine/engine';
import { useSettings } from '../src/state/settings';
import { colors, font } from '../src/theme';

function startEngineWhenReady() {
  const go = () => void engine.start();
  if (useSettings.persist.hasHydrated()) go();
  else {
    const unsub = useSettings.persist.onFinishHydration(() => {
      unsub();
      go();
    });
  }
}

export default function RootLayout() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
    startEngineWhenReady(); // the stick link and voice start even before fonts load
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {loaded ? (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="pocket" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          </Stack>
        ) : (
          <View style={{ flex: 1, backgroundColor: colors.bg }} />
        )}
        <VoiceHost />
        {loaded ? <SosOverlay /> : null}
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.err}>
      <Text style={styles.errTitle}>Something went wrong</Text>
      <Text style={styles.errText}>{error.message}</Text>
      <Text style={styles.errText}>The stick keeps warning on its own by vibration.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.errBtn}>
        <Text style={styles.errBtnText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  err: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  errTitle: { color: colors.text, fontSize: 22, fontFamily: font.bold },
  errText: { color: colors.textDim, fontSize: 15, textAlign: 'center' },
  errBtn: { marginTop: 14, backgroundColor: colors.accent, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  errBtnText: { color: colors.bg, fontSize: 16, fontWeight: '700' },
});
