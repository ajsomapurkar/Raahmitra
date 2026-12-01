# Raah Mitra app (Expo, SDK 58)

The phone half of the Raah Mitra smart stick. It listens to the stick, talks to the user in their earbud (English, Kannada, Hindi, Marathi), describes the scene with the phone camera, answers spoken questions with Gemini, and sends SOS with location.

Works **today in Expo Go** with a built-in **simulated stick**. The real stick needs Bluetooth, which needs a **development build** (see below). Everything else is the same code.

## 1. Run it in Expo Go (5 minutes)

```bash
npm install
npx expo start
```

1. Install **Expo Go** from the Play Store. It must support **SDK 58**; update it if it says the project is incompatible.
2. Scan the QR code with Expo Go. Keep the phone and laptop on the same Wi-Fi, or run `npx expo start --tunnel`.
3. The app opens on **Walk** with the simulated stick running. Within a few seconds you hear "Obstacle ahead, 3 metres" and see the orb change colour.
4. Open **Live** to trigger an obstacle, drop-off or fall, and to press the stick's buttons (A ×1, A ×2, A hold, B ×1, B ×2, B hold).

## 2. Turn on the AI (Ask, Describe, Narrate)

1. Get a free key at <https://aistudio.google.com/apikey>.
2. Open **Settings → AI assistant**, paste the key, then tap **Save key** and **Test AI**. You should hear a short reply.
3. The model defaults to `gemini-3.5-flash-lite` (fast and cheap). You can change it in the same section.
4. The key is kept in the phone's secure storage. Before anyone else uses the app, move the key behind a proxy, for example a Supabase Edge Function that forwards `{ model, body }` to Gemini, and paste its URL into **Proxy URL**.

## 3. Real stick over Bluetooth (development build)

Expo Go cannot load the Bluetooth module. Build your own "Expo Go" that includes it.

**EAS cloud build** (nothing heavy runs on your laptop):

```bash
npm i -g eas-cli
npx expo install expo-dev-client
eas login
eas build --profile development --platform android
```

1. Install the APK the build gives you.
2. Run `npx expo start` and open the project from that app instead of Expo Go.
3. In **Settings → Stick**, choose **Real stick**. The app scans for `RaahMitra-XXXX`, connects, and reconnects on its own if the link drops.

**Local build** (needs Android Studio): `npx expo install expo-dev-client && npx expo run:android`.

## 4. How the user drives it (no screen needed)

| Stick button | Single | Double | Hold |
|---|---|---|---|
| A | Ask (speak, then press again or wait 7 s) | Describe the scene | Change talk level: Quiet → Guide → Narrate |
| B | Battery level | Repeat last message | SOS, with a 5 s countdown |

- **Quiet:** danger warnings only (stop, drop-off).
- **Guide (default):** adds new obstacles with distance, and "path clear" about every 12 s.
- **Narrate:** adds an AI scene description about every 20 s from the camera.
- **Pocket mode:** turns the screen black and dim. The camera, Bluetooth and voice keep running. Hold anywhere for 3 s to exit.
- **Fall:** if the stick reports a fall, a 30 s spoken countdown starts. Any button cancels. Otherwise the SMS app opens pre-filled with the location, then the first contact is called. Expo Go can't send an SMS silently, so the user still taps Send.

## 5. Kannada, Hindi and Marathi voices

Speech uses the phone's own text-to-speech. If a language shows "no voice" in Settings, install it under **Android Settings → System → Languages → Text-to-speech → Google → Install voice data**. Until then the app falls back to English.

**Have a native speaker check the phrases** in `src/speech/phrases.ts` before user trials.

## 6. Code map

```
app/
  _layout.tsx         root: fonts, engine start, SOS overlay, toasts, mic host
  (tabs)/index.tsx    Walk: proximity orb, last message, talk level, Ask / Describe / SOS / Pocket, camera
  (tabs)/live.tsx     Live data: distance chart, flags, stats, simulator controls, spoken log
  (tabs)/settings.tsx stick source, length, pod angle, language, voice, contacts, AI key
  pocket.tsx          black-screen pocket mode
src/
  engine/engine.ts    the brain: stick events -> what to say; buttons; ask/describe/narrate
  engine/ai.ts        Gemini generateContent (audio + photo in, short answer out)
  engine/sos.ts       countdown, location, SMS, call
  engine/media.ts     camera capture (768 px JPEG) and mic recording bridge
  speech/speaker.ts   single voice queue with priorities, cooldowns, danger interrupts
  speech/phrases.ts   all spoken text in 4 languages
  stick/protocol.ts   BLE UUIDs and byte formats (matches firmware v1.2)
  stick/ble.ts        real stick (react-native-ble-plx), auto-reconnect
  stick/simulator.ts  fake stick for Expo Go and demos
  state/              zustand stores (settings saved on device, live data)
```

## 7. Keeping it smooth

- **Stick data:** comes in 10 times per second but only updates the screen when something visible changes. The chart redraws 5 times per second from a buffer kept outside React.
- **Animations:** the orb rings, buttons and voice bars run on the UI thread (Reanimated), so they don't stutter while the app is busy.
- **AI calls:** time out after 14 s and never block warnings. Stick alerts don't depend on the internet.
- **Photos:** shrunk to 768 px before upload (about 60–90 KB), so answers come back faster.
- **Speech queue:** has a watchdog, so it can't get stuck if a speech callback is lost.

## 8. Checks that passed

- `npx tsc --noEmit` is clean.
- `npx expo export --platform android` bundles without errors.
- A web build was rendered at phone size in a headless browser and screenshot-checked (Walk, Live, Settings).

**Not yet tested on a real phone:** BLE with the real stick, and how each phone's text-to-speech sounds.
