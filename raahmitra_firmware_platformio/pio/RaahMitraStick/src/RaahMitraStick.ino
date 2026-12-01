// =====================================================================
//  Raah Mitra smart stick firmware  v1.0
//  ESP32-S3 + TF-Luna LiDAR + MPU6050 + buzzer + vibration + torch + BLE
//
//  The stick works fully on its own (no phone needed):
//    LiDAR + IMU -> ground filter -> 4 alert levels + drop-off warning
//  The phone app connects over BLE for voice, AI and SOS.
//
//  Arduino IDE: board "ESP32S3 Dev Module". USB CDC On Boot: Disabled on the CH343 port, Enabled on the native USB port.
//  Serial monitor 115200, type "help".
// =====================================================================
#include <Arduino.h>
#include <Wire.h>
#include <Preferences.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include "config.h"

#define FW_VERSION "1.2"

// ---------------------------------------------------------------- compat
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  #define TORCH_INIT()      ledcAttach(PIN_TORCH, 5000, 8)
  #define TORCH_WRITE(d)    ledcWrite(PIN_TORCH, (d))
  #define RGB(r, g, b)      rgbLedWrite(PIN_RGB, (r), (g), (b))
#else
  #define TORCH_INIT()      do { ledcSetup(0, 5000, 8); ledcAttachPin(PIN_TORCH, 0); } while (0)
  #define TORCH_WRITE(d)    ledcWrite(0, (d))
  #define RGB(r, g, b)      neopixelWrite(PIN_RGB, (r), (g), (b))
#endif

// ---------------------------------------------------------------- BLE UUIDs
#define SVC_UUID      "7a1e0001-5aa1-4d1a-9c6e-52a4a3d10001"
#define CH_OBST_UUID  "7a1e0002-5aa1-4d1a-9c6e-52a4a3d10001"
#define CH_BATT_UUID  "7a1e0003-5aa1-4d1a-9c6e-52a4a3d10001"
#define CH_BTN_UUID   "7a1e0004-5aa1-4d1a-9c6e-52a4a3d10001"
#define CH_CTRL_UUID  "7a1e0005-5aa1-4d1a-9c6e-52a4a3d10001"
#define CH_INFO_UUID  "7a1e0006-5aa1-4d1a-9c6e-52a4a3d10001"

// obstacle flags
#define F_GROUND   0x01
#define F_DROP     0x02
#define F_FALL     0x04
#define F_WEAK     0x08
#define F_NOIMU    0x10

// ---------------------------------------------------------------- settings
struct Settings {
  uint8_t podPitch = DEF_POD_PITCH_DEG;
  uint16_t stickLen = DEF_STICK_LEN_CM;
  uint8_t mode = DEF_MODE;                     // 0 sound, 1 silent, 2 both
  uint16_t lv[4] = {DEF_L1_CM, DEF_L2_CM, DEF_L3_CM, DEF_L4_CM};
} S;
Preferences prefs;

void saveSettings() {
  prefs.begin("rm", false);
  prefs.putUChar("pitch", S.podPitch);
  prefs.putUShort("len", S.stickLen);
  prefs.putUChar("mode", S.mode);
  prefs.putBytes("lv", S.lv, sizeof(S.lv));
  prefs.end();
}
void loadSettings() {
  prefs.begin("rm", true);
  S.podPitch = prefs.getUChar("pitch", DEF_POD_PITCH_DEG);
  S.stickLen = prefs.getUShort("len", DEF_STICK_LEN_CM);
  S.mode = prefs.getUChar("mode", DEF_MODE);
  if (prefs.getBytesLength("lv") == sizeof(S.lv)) prefs.getBytes("lv", S.lv, sizeof(S.lv));
  prefs.end();
  S.podPitch = constrain(S.podPitch, 0, 80);
  S.mode = S.mode > 2 ? 2 : S.mode;
}

// ================================================================= TF-Luna
HardwareSerial Luna(1);
uint16_t lunaRaw[5] = {0};
uint8_t lunaIdx = 0;
uint16_t lunaCm = 0, lunaStrength = 0;
bool lunaValid = false;
uint32_t lunaLastFrame = 0, lunaFrames = 0;

uint16_t median5(const uint16_t *a) {
  uint16_t b[5]; memcpy(b, a, sizeof(b));
  for (int i = 1; i < 5; i++) { uint16_t k = b[i]; int j = i - 1; while (j >= 0 && b[j] > k) { b[j + 1] = b[j]; j--; } b[j + 1] = k; }
  return b[2];
}

void lunaPoll() {
  static uint8_t buf[9]; static uint8_t n = 0;
  while (Luna.available()) {
    uint8_t c = Luna.read();
    if (n == 0 && c != 0x59) continue;
    if (n == 1 && c != 0x59) { n = 0; continue; }
    buf[n++] = c;
    if (n == 9) {
      n = 0;
      uint8_t sum = 0; for (int i = 0; i < 8; i++) sum += buf[i];
      if (sum != buf[8]) continue;
      uint16_t d = buf[2] | (buf[3] << 8);
      uint16_t amp = buf[4] | (buf[5] << 8);
      lunaStrength = amp;
      lunaLastFrame = millis(); lunaFrames++;
      bool ok = (amp >= LUNA_MIN_STRENGTH && amp != 65535 && d > 0);
      lunaRaw[lunaIdx] = ok ? d : 0;      // 0 = no return
      lunaIdx = (lunaIdx + 1) % 5;
      lunaCm = median5(lunaRaw);
      lunaValid = lunaCm > 0;
    }
  }
}

// ================================================================= MPU6050
const uint8_t MPU = 0x68;
bool imuOk = false;
float gyroBias[3] = {0, 0, 0};
float up[3] = {0, 0, 1};           // world-up expressed in STICK frame (x right, y front, z up)
float accMagG = 1.0f;

bool mpuWrite(uint8_t reg, uint8_t val) {
  Wire.beginTransmission(MPU); Wire.write(reg); Wire.write(val);
  return Wire.endTransmission() == 0;
}
bool mpuRead(int16_t *ax, int16_t *gx) {
  Wire.beginTransmission(MPU); Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, (uint8_t)14) != 14) return false;
  uint8_t r[14]; for (int i = 0; i < 14; i++) r[i] = Wire.read();
  for (int i = 0; i < 3; i++) ax[i] = (int16_t)((r[i * 2] << 8) | r[i * 2 + 1]);
  for (int i = 0; i < 3; i++) gx[i] = (int16_t)((r[8 + i * 2] << 8) | r[9 + i * 2]);
  return true;
}
float pickAxis(const float *v, int axis, int sign) { return sign * v[axis]; }
void toStick(const float *s, float *o) {
  o[0] = pickAxis(s, IMU_RIGHT_AXIS, IMU_RIGHT_SIGN);
  o[1] = pickAxis(s, IMU_FRONT_AXIS, IMU_FRONT_SIGN);
  o[2] = pickAxis(s, IMU_UP_AXIS, IMU_UP_SIGN);
}
void norm3(float *v) { float m = sqrtf(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); if (m > 1e-6f) { v[0] /= m; v[1] /= m; v[2] /= m; } }

void imuInit() {
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL, 400000);
  imuOk = mpuWrite(0x6B, 0x00) && mpuWrite(0x1A, 0x03) && mpuWrite(0x1B, 0x08) && mpuWrite(0x1C, 0x08);
  if (!imuOk) return;
  delay(50);
  // gyro bias: keep the stick still for ~1 s after switching on
  float sum[3] = {0, 0, 0}; int good = 0;
  for (int i = 0; i < 100; i++) {
    int16_t a[3], g[3];
    if (mpuRead(a, g)) { for (int k = 0; k < 3; k++) sum[k] += g[k] / 65.5f; good++; }
    delay(10);
  }
  if (good > 50) for (int k = 0; k < 3; k++) gyroBias[k] = sum[k] / good;
  int16_t a[3], g[3];
  if (mpuRead(a, g)) { float as[3] = {a[0] / 8192.f, a[1] / 8192.f, a[2] / 8192.f}; toStick(as, up); norm3(up); }
}

void imuUpdate(float dt) {
  if (!imuOk) return;
  int16_t a[3], g[3];
  if (!mpuRead(a, g)) return;
  float as[3] = {a[0] / 8192.f, a[1] / 8192.f, a[2] / 8192.f};
  float gs[3] = {(g[0] / 65.5f - gyroBias[0]) * DEG_TO_RAD, (g[1] / 65.5f - gyroBias[1]) * DEG_TO_RAD, (g[2] / 65.5f - gyroBias[2]) * DEG_TO_RAD};
  float acc[3], w[3]; toStick(as, acc); toStick(gs, w);
  accMagG = sqrtf(acc[0] * acc[0] + acc[1] * acc[1] + acc[2] * acc[2]);
  // rotate world-up by gyro: dv/dt = v x w
  float c[3] = {up[1] * w[2] - up[2] * w[1], up[2] * w[0] - up[0] * w[2], up[0] * w[1] - up[1] * w[0]};
  for (int k = 0; k < 3; k++) up[k] += c[k] * dt;
  // pull towards accelerometer when it is close to 1 g (not during swings)
  float k = (accMagG > 0.85f && accMagG < 1.15f) ? 0.03f : 0.0f;
  float an[3] = {acc[0], acc[1], acc[2]}; norm3(an);
  for (int i = 0; i < 3; i++) up[i] = (1 - k) * up[i] + k * an[i];
  norm3(up);
}

// beam direction in stick frame: front tipped down by pod pitch
float beamElevationDeg() {
  if (!imuOk) return 0.0f;
  float p = S.podPitch * DEG_TO_RAD;
  float d = cosf(p) * up[1] - sinf(p) * up[2];
  return asinf(constrain(d, -1.0f, 1.0f)) * RAD_TO_DEG;
}
float stickTiltDeg() { return acosf(constrain(up[2], -1.0f, 1.0f)) * RAD_TO_DEG; }   // from vertical

// ================================================================= classification
uint16_t obstacleCm = 0;      // 0 = clear
uint8_t level = 0, flags = 0;
float elevDeg = 0, groundCm = 0;
uint8_t dropVotes = 0;

void classify() {
  flags = 0;
  if (!imuOk) flags |= F_NOIMU;
  if (!lunaValid) flags |= F_WEAK;
  elevDeg = beamElevationDeg();
  float tilt = stickTiltDeg() * DEG_TO_RAD;
  float hCm = (S.stickLen - LIDAR_FROM_TOP_MM / 10.0f) * cosf(tilt);   // LiDAR height above ground
  groundCm = (elevDeg < LEVEL_BEAM_DEG) ? hCm / sinf(-elevDeg * DEG_TO_RAD) : 99999.0f;

  bool drop = false;
  obstacleCm = 0;
  if (lunaValid) {
    float d = lunaCm;
    if (imuOk && elevDeg < LEVEL_BEAM_DEG && fabsf(d - groundCm) < GROUND_TOL * groundCm) {
      flags |= F_GROUND;                                   // it's the ground: ignore
    } else if (imuOk && elevDeg < DROP_MIN_DEG && groundCm < 400 && d > DROP_FACTOR * groundCm) {
      drop = true;                                         // ground is further than it should be
    } else if (!imuOk || elevDeg >= LEVEL_BEAM_DEG || d < (1.0f - GROUND_TOL) * groundCm) {
      obstacleCm = (uint16_t)d;                            // real obstacle
    }
  } else if (imuOk && elevDeg < DROP_MIN_DEG && groundCm < 250) {
    drop = true;                                           // expected ground, got nothing back
  }
  // need ~8 of the last 10 samples (160 ms) before calling a drop-off
  dropVotes = drop ? min(10, dropVotes + 1) : (dropVotes > 0 ? dropVotes - 1 : 0);
  if (dropVotes >= 8) flags |= F_DROP;

  // alert level with hysteresis
  uint8_t target = 0;
  if (obstacleCm) for (int i = 0; i < 4; i++) if (obstacleCm < S.lv[i]) target = i + 1;
  if (target < level) {
    if (!(obstacleCm == 0 || obstacleCm > S.lv[level - 1] + HYST_CM)) target = level;
  }
  level = target;
}

// ================================================================= fall detection
bool fallPending = false;
uint32_t impactAt = 0, flatSince = 0;
void fallUpdate() {
  if (!imuOk) return;
  uint32_t now = millis();
  if (accMagG > FALL_G) impactAt = now;
  bool flat = fabsf(up[2]) < 0.35f;                       // stick lying down
  if (flat) { if (!flatSince) flatSince = now; } else flatSince = 0;
  if (!fallPending && impactAt && now - impactAt < 3000 && flatSince && now - flatSince > FALL_FLAT_MS) {
    fallPending = true; impactAt = 0;
  }
  if (fallPending && !flat) { /* user picked stick up; phone decides */ }
}

// ================================================================= outputs
bool torchOn = false; uint8_t torchPct = 100;
void setTorch(bool on) { if (!HAS_TORCH) on = false; torchOn = on; TORCH_WRITE(on ? map(torchPct, 0, 100, 0, 255) : 0); }

// one-shot cue sequences: pairs of on/off ms; target 1=buzz 2=vibe 3=both
struct Cue { uint16_t seq[16]; uint8_t len; uint8_t target; };
Cue cue; uint8_t cuePos = 0; uint32_t cueT = 0; bool cueActive = false;
void playCue(std::initializer_list<uint16_t> s, uint8_t target) {
  cue.len = 0; for (auto v : s) if (cue.len < 16) cue.seq[cue.len++] = v;
  cue.target = target; cuePos = 0; cueT = millis(); cueActive = true;
}
void beeps(uint8_t n, uint8_t target = 3) {
  n = constrain(n, 1, 6);
  Cue c; c.len = 0;
  for (int i = 0; i < n; i++) { c.seq[c.len++] = 90; c.seq[c.len++] = 140; }
  cue = c; cue.target = target; cuePos = 0; cueT = millis(); cueActive = true;
}
bool mute = false;

void driveOutputs() {
  uint32_t now = millis();
  bool b = false, v = false;
  bool snd = HAS_BUZZER && (S.mode == 0 || S.mode == 2) && !mute;
  bool vib = !HAS_BUZZER || (S.mode == 1 || S.mode == 2);
  if (cueActive) {
    uint32_t el = now - cueT; uint32_t acc = 0; bool on = false; bool done = true;
    for (uint8_t i = 0; i < cue.len; i++) { acc += cue.seq[i]; if (el < acc) { on = (i % 2 == 0); done = false; break; } }
    if (done) cueActive = false;
    b = on && (cue.target & 1); v = on && ((cue.target & 2) || !HAS_BUZZER);
    b = b && !mute && HAS_BUZZER;
  } else if (fallPending) {
    bool on = (now % 1000) < 500; b = on && !mute && HAS_BUZZER; v = on;
  } else if (flags & F_DROP) {
    uint32_t t = now % 1400; bool on = (t < 300) || (t >= 450 && t < 750);
    b = on && snd; v = on && vib;
  } else if (level > 0) {
    static const uint16_t period[5] = {0, 1000, 333, 166, 1};
    static const uint16_t onms[5] = {0, 70, 70, 60, 1};
    bool on = (level == 4) ? true : (now % period[level]) < onms[level];
    b = on && snd; v = on && vib;
  }
  digitalWrite(PIN_BUZZER, BUZZER_ACTIVE_LOW ? !b : b); digitalWrite(PIN_VIBE, v);
}

// ================================================================= battery
uint16_t battMv = 0; uint8_t battPct = 0;
void readBattery() {
  uint32_t s = 0; for (int i = 0; i < 8; i++) s += analogReadMilliVolts(PIN_BATT);
  battMv = (uint16_t)((s / 8) * BATT_DIVIDER);
  battPct = (uint8_t)constrain(map(battMv, BATT_EMPTY_MV, BATT_FULL_MV, 0, 100), 0, 100);
}

// ================================================================= BLE
BLEServer *srv; BLECharacteristic *chObst, *chBatt, *chBtn, *chCtrl, *chInfo;
bool bleConnected = false, bleWasConnected = false;
String devName;

void updateInfo() {
  String s = String("fw=") + FW_VERSION + ";pitch=" + S.podPitch + ";len=" + S.stickLen + ";mode=" + S.mode +
             ";lv=" + S.lv[0] + "," + S.lv[1] + "," + S.lv[2] + "," + S.lv[3] + ";imu=" + (imuOk ? 1 : 0);
  chInfo->setValue(s.c_str());
}
void sendButton(uint8_t btn, uint8_t type) {
  if (!bleConnected) return;
  uint8_t p[2] = {btn, type}; chBtn->setValue(p, 2); chBtn->notify();
}
void sendBattery() {
  uint8_t p[3] = {battPct, (uint8_t)(battMv & 0xFF), (uint8_t)(battMv >> 8)};
  chBatt->setValue(p, 3); if (bleConnected) chBatt->notify();
}
void sendObstacle() {
  if (!bleConnected) return;
  uint8_t f = flags | (fallPending ? F_FALL : 0);
  int8_t e = (int8_t)constrain(elevDeg, -90, 90);
  uint8_t p[6] = {(uint8_t)(obstacleCm & 0xFF), (uint8_t)(obstacleCm >> 8), level, f, (uint8_t)e, S.mode};
  chObst->setValue(p, 6); chObst->notify();
}

class SrvCB : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { bleConnected = true; }
  void onDisconnect(BLEServer *) override { bleConnected = false; }
};
class CtrlCB : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) override {
    auto v = c->getValue();
    if (v.length() < 1) return;
    uint8_t cmd = (uint8_t)v[0];
    switch (cmd) {
      case 0x01: if (v.length() >= 2) { torchPct = constrain((uint8_t)v[1], 0, 100); setTorch(torchPct > 0); } break;
      case 0x02: if (v.length() >= 2) { S.mode = constrain((uint8_t)v[1], 0, 2); saveSettings(); } break;
      case 0x03: if (v.length() >= 2) { S.podPitch = constrain((uint8_t)v[1], 0, 80); saveSettings(); } break;
      case 0x04: if (v.length() >= 3) { S.stickLen = constrain((uint8_t)v[1] | ((uint8_t)v[2] << 8), 80, 160); saveSettings(); } break;
      case 0x05: if (v.length() >= 5) { for (int i = 0; i < 4; i++) S.lv[i] = (uint8_t)v[1 + i] * 10; saveSettings(); } break;
      case 0x06: playCue({150, 100, 150, 100, 150, 100, 600}, 3); break;         // find my stick
      case 0x07: if (v.length() >= 2) mute = v[1] != 0; break;
      case 0x08: fallPending = false; break;                                     // fall cancelled in app
    }
    updateInfo();
  }
};

void bleInit() {
  uint64_t mac = ESP.getEfuseMac();
  char nm[20]; snprintf(nm, sizeof(nm), "RaahMitra-%04X", (uint16_t)(mac >> 32));
  devName = nm;
  BLEDevice::init(nm);
  srv = BLEDevice::createServer(); srv->setCallbacks(new SrvCB());
  BLEService *svc = srv->createService(BLEUUID(SVC_UUID), 20);
  chObst = svc->createCharacteristic(CH_OBST_UUID, BLECharacteristic::PROPERTY_NOTIFY | BLECharacteristic::PROPERTY_READ);
  chBatt = svc->createCharacteristic(CH_BATT_UUID, BLECharacteristic::PROPERTY_NOTIFY | BLECharacteristic::PROPERTY_READ);
  chBtn  = svc->createCharacteristic(CH_BTN_UUID,  BLECharacteristic::PROPERTY_NOTIFY);
  chCtrl = svc->createCharacteristic(CH_CTRL_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  chInfo = svc->createCharacteristic(CH_INFO_UUID, BLECharacteristic::PROPERTY_READ);
  chObst->addDescriptor(new BLE2902()); chBatt->addDescriptor(new BLE2902()); chBtn->addDescriptor(new BLE2902());
  chCtrl->setCallbacks(new CtrlCB());
  updateInfo();
  svc->start();
  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SVC_UUID); adv->setScanResponse(true);
  BLEDevice::startAdvertising();
}

// ================================================================= buttons
struct Btn {
  uint8_t pin, id; bool raw = false, stable = false; uint32_t chg = 0, downAt = 0, lastUp = 0;
  uint8_t clicks = 0; bool longFired = false;
};
Btn btnA{PIN_BTN_A, 1}, btnB{PIN_BTN_B, 2};

void onButton(uint8_t id, uint8_t type);

void pollButton(Btn &b) {
  uint32_t now = millis();
  bool r = digitalRead(b.pin) == LOW;
  if (r != b.raw) { b.raw = r; b.chg = now; }
  if (now - b.chg > 30 && b.stable != b.raw) {
    b.stable = b.raw;
    if (b.stable) { b.downAt = now; b.longFired = false; }
    else { if (!b.longFired) { b.clicks++; b.lastUp = now; } }
  }
  if (b.stable && !b.longFired && now - b.downAt > 1500) { b.longFired = true; b.clicks = 0; onButton(b.id, 3); }
  if (!b.stable && b.clicks && now - b.lastUp > 350) { onButton(b.id, b.clicks >= 2 ? 2 : 1); b.clicks = 0; }
}

void onButton(uint8_t id, uint8_t type) {
  if (fallPending) { fallPending = false; playCue({60, 60, 60}, 3); sendButton(id, type); return; }
  if (id == 1) {                                   // Button A
    if (type == 3) {
      if (HAS_BUZZER) { S.mode = (S.mode + 1) % 3; saveSettings(); updateInfo(); beeps(S.mode + 1, S.mode == 1 ? 2 : 3); }
      else playCue({60}, 2);                       // no buzzer: the app changes how much it talks
    }
    else if (!bleConnected) playCue({40, 80, 40, 80, 40}, 2);        // no phone: three short buzzes
  } else {                                         // Button B
    if (type == 1) { if (HAS_TORCH) setTorch(!torchOn); else beeps(1 + battPct / 25); }   // no torch: battery
    else if (type == 2) { if (HAS_TORCH) beeps(1 + battPct / 25); }   // no torch: phone repeats last message
    else if (type == 3) playCue({1000}, 3);        // SOS confirm (phone sends it)
  }
  sendButton(id, type);
  Serial.printf("[btn] %c %s\n", id == 1 ? 'A' : 'B', type == 1 ? "single" : type == 2 ? "double" : "long");
}

// ================================================================= serial setup console
bool liveStat = false;
void printHelp() {
  Serial.println(F("\nRaah Mitra stick - commands:\n"
                   "  stat          live readings on/off\n"
                   "  imu           raw accelerometer axes (for orientation check)\n"
                   "  pitch <deg>   pod angle set on the handle (e.g. pitch 40)\n"
                   "  len <cm>      stick length tip-to-grip (e.g. len 122)\n"
                   "  mode <0|1|2>  0 sound, 1 vibration only, 2 both\n"
                   "  levels a b c d   alert distances in cm (default 300 200 100 50)\n"
                   "  torch <0-100> torch brightness\n"
                   "  test          buzz, vibrate, torch once\n"
                   "  info          settings\n"
                   "  reset         restore defaults"));
}
void handleSerial() {
  static String line;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c != '\n') { line += c; if (line.length() < 64) continue; }
    line.trim(); String cmd = line; line = "";
    if (!cmd.length()) continue;
    int sp = cmd.indexOf(' '); String k = sp < 0 ? cmd : cmd.substring(0, sp); String a = sp < 0 ? "" : cmd.substring(sp + 1);
    if (k == "help") printHelp();
    else if (k == "stat") liveStat = !liveStat;
    else if (k == "imu") {
      int16_t ac[3], g[3];
      if (imuOk && mpuRead(ac, g)) Serial.printf("accel g  X=%.2f  Y=%.2f  Z=%.2f   (the axis near +1.00 points UP)\n", ac[0] / 8192.f, ac[1] / 8192.f, ac[2] / 8192.f);
      else Serial.println("MPU6050 not found - check SDA=8, SCL=9, VCC=3V3");
    }
    else if (k == "pitch") { S.podPitch = constrain(a.toInt(), 0, 80); saveSettings(); }
    else if (k == "len") { S.stickLen = constrain(a.toInt(), 80, 160); saveSettings(); }
    else if (k == "mode") { S.mode = constrain(a.toInt(), 0, 2); saveSettings(); }
    else if (k == "levels") { int v[4]; if (sscanf(a.c_str(), "%d %d %d %d", &v[0], &v[1], &v[2], &v[3]) == 4) { for (int i = 0; i < 4; i++) S.lv[i] = v[i]; saveSettings(); } }
    else if (k == "torch") { torchPct = constrain(a.toInt(), 0, 100); setTorch(torchPct > 0); }
    else if (k == "test") { playCue({300, 200, 300}, 1); delay(900); playCue({300, 200, 300}, 2); setTorch(true); delay(800); setTorch(false); }
    else if (k == "reset") { S = Settings(); saveSettings(); }
    else if (k == "info") {}
    else { Serial.println("? type help"); continue; }
    updateInfo();
    Serial.printf("pitch=%u len=%u mode=%u levels=%u/%u/%u/%u imu=%s lidar=%s ble=%s\n", S.podPitch, S.stickLen, S.mode,
                  S.lv[0], S.lv[1], S.lv[2], S.lv[3], imuOk ? "ok" : "MISSING",
                  (millis() - lunaLastFrame < 500) ? "ok" : "NO DATA", devName.c_str());
  }
}

// ================================================================= setup / loop
void setup() {
  Serial.begin(115200);
  pinMode(PIN_BUZZER, OUTPUT); pinMode(PIN_VIBE, OUTPUT);
  digitalWrite(PIN_BUZZER, BUZZER_ACTIVE_LOW ? HIGH : LOW); digitalWrite(PIN_VIBE, LOW);
  pinMode(PIN_BTN_A, INPUT_PULLUP); pinMode(PIN_BTN_B, INPUT_PULLUP);
  TORCH_INIT(); setTorch(false);
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_BATT, ADC_11db);
  RGB(0, 0, 20);
  loadSettings();
  Luna.begin(115200, SERIAL_8N1, PIN_LUNA_RX, PIN_LUNA_TX);
  imuInit();                      // keep the stick still for 1 s
  readBattery();
  bleInit();
  playCue({120}, 3);              // "I'm on"
  delay(300);
  Serial.printf("\nRaah Mitra fw %s  |  %s  |  IMU %s  |  battery %u%% (%u mV)\n", FW_VERSION, devName.c_str(),
                imuOk ? "ok" : "MISSING", battPct, battMv);
  printHelp();
}

void loop() {
  uint32_t now = millis();
  static uint32_t tImu = 0, tCls = 0, tBle = 0, tBat = 0, tStat = 0, tLed = 0, tLow = 0;
  lunaPoll();
  if (now - tImu >= 10) { float dt = (now - tImu) / 1000.0f; if (dt > 0.1f) dt = 0.01f; tImu = now; imuUpdate(dt); fallUpdate(); }
  if (now - tCls >= 20) { tCls = now; if (now - lunaLastFrame > 300) { lunaValid = false; } classify(); }
  pollButton(btnA); pollButton(btnB);
  driveOutputs();
  if (now - tBle >= 100) { tBle = now; sendObstacle(); }
  if (now - tBat >= 10000) {
    tBat = now; readBattery(); sendBattery();
    if (battPct < BATT_LOW_PCT && now - tLow > 300000) { tLow = now; playCue({80, 80, 80, 80, 80}, 3); }
  }
  // connection changes
  if (bleConnected && !bleWasConnected) { bleWasConnected = true; playCue({40, 60, 40}, 2); sendBattery(); }
  if (!bleConnected && bleWasConnected) { bleWasConnected = false; playCue({200, 100, 200}, 1); delay(50); BLEDevice::startAdvertising(); }
  // status LED (for sighted helpers)
  if (now - tLed >= 250) {
    tLed = now;
    if (battPct < BATT_LOW_PCT) RGB(30, 0, 0);
    else if (bleConnected) RGB(0, 20, 0);
    else RGB(0, 0, (now / 500) % 2 ? 20 : 0);
  }
  if (liveStat && now - tStat >= 200) {
    tStat = now;
    Serial.printf("lidar=%4ucm str=%5u | tilt=%5.1f beam=%6.1f ground=%5.0fcm | obst=%4u lvl=%u %s%s%s| batt=%u%%\n",
                  lunaCm, lunaStrength, stickTiltDeg(), elevDeg, groundCm > 9999 ? 0 : groundCm, obstacleCm, level,
                  (flags & F_GROUND) ? "GROUND " : "", (flags & F_DROP) ? "DROP " : "", fallPending ? "FALL " : "", battPct);
  }
  handleSerial();
}
