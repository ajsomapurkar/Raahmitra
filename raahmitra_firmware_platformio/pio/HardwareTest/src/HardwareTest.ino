// =====================================================================
//  Raah Mitra - hardware test (flash this FIRST, before the main firmware)
//  Tests each module on its own. Serial monitor 115200, type a number.
// =====================================================================
#include <Arduino.h>
#include <Wire.h>
#include "config.h"

#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  #define TORCH_INIT()   ledcAttach(PIN_TORCH, 5000, 8)
  #define TORCH_WRITE(d) ledcWrite(PIN_TORCH, (d))
  #define RGB(r, g, b)   rgbLedWrite(PIN_RGB, (r), (g), (b))
#else
  #define TORCH_INIT()   do { ledcSetup(0, 5000, 8); ledcAttachPin(PIN_TORCH, 0); } while (0)
  #define TORCH_WRITE(d) ledcWrite(0, (d))
  #define RGB(r, g, b)   neopixelWrite(PIN_RGB, (r), (g), (b))
#endif

HardwareSerial Luna(1);
int mode = 0;

void menu() {
  Serial.println(F("\n=== Raah Mitra hardware test ===\n"
                   " 1  TF-Luna LiDAR distance stream\n"
                   " 2  I2C scan (MPU6050 should be 0x68)\n"
                   " 3  MPU6050 accelerometer stream\n"
                   " 4  Buzzer (3 beeps)\n"
                   " 5  Vibration motor (3 buzzes)\n"
                   " 6  Torch fade up/down\n"
                   " 7  Buttons (press A and B)\n"
                   " 8  Battery voltage\n"
                   " 9  RGB status LED\n"
                   " 0  stop stream / show menu"));
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  pinMode(PIN_BUZZER, OUTPUT); pinMode(PIN_VIBE, OUTPUT);
  digitalWrite(PIN_BUZZER, BUZZER_ACTIVE_LOW ? HIGH : LOW);
  pinMode(PIN_BTN_A, INPUT_PULLUP); pinMode(PIN_BTN_B, INPUT_PULLUP);
  TORCH_INIT(); TORCH_WRITE(0);
  analogReadResolution(12); analogSetPinAttenuation(PIN_BATT, ADC_11db);
  Luna.begin(115200, SERIAL_8N1, PIN_LUNA_RX, PIN_LUNA_TX);
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL, 400000);
  Wire.beginTransmission(0x68); Wire.write(0x6B); Wire.write(0); Wire.endTransmission();   // wake MPU
  Wire.beginTransmission(0x68); Wire.write(0x1C); Wire.write(0x08); Wire.endTransmission(); // +-4 g
  menu();
}

void pulse(int pin, int n) {
  bool inv = (pin == PIN_BUZZER) && BUZZER_ACTIVE_LOW;
  for (int i = 0; i < n; i++) { digitalWrite(pin, inv ? LOW : HIGH); delay(200); digitalWrite(pin, inv ? HIGH : LOW); delay(250); }
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c < '0' || c > '9') return;
    mode = c - '0';
    switch (mode) {
      case 0: menu(); break;
      case 2: {
        Serial.println("I2C scan:"); int found = 0;
        for (uint8_t a = 1; a < 127; a++) { Wire.beginTransmission(a); if (Wire.endTransmission() == 0) { Serial.printf("  device at 0x%02X\n", a); found++; } }
        if (!found) Serial.println("  nothing found - check SDA=GPIO8, SCL=GPIO9, VCC=3V3, GND");
        mode = 0; break;
      }
      case 4: if (HAS_BUZZER) { Serial.println("Buzzer..."); pulse(PIN_BUZZER, 3); } else Serial.println("No buzzer fitted (HAS_BUZZER 0)"); mode = 0; break;
      case 5: Serial.println("Vibration..."); pulse(PIN_VIBE, 3); mode = 0; break;
      case 6: if (!HAS_TORCH) { Serial.println("No torch fitted (HAS_TORCH 0)"); mode = 0; break; }
        Serial.println("Torch fade...");
        for (int d = 0; d <= 255; d += 5) { TORCH_WRITE(d); delay(15); }
        for (int d = 255; d >= 0; d -= 5) { TORCH_WRITE(d); delay(15); }
        mode = 0; break;
      case 8: {
        uint32_t s = 0; for (int i = 0; i < 16; i++) s += analogReadMilliVolts(PIN_BATT);
        float mv = (s / 16) * BATT_DIVIDER;
        Serial.printf("Battery: %.0f mV (expect 3300-4200). If ~0, check the 100k/100k divider on GPIO%d\n", mv, PIN_BATT);
        mode = 0; break;
      }
      case 9: Serial.println("RGB: red, green, blue");
        RGB(30, 0, 0); delay(500); RGB(0, 30, 0); delay(500); RGB(0, 0, 30); delay(500); RGB(0, 0, 0);
        mode = 0; break;
      case 1: Serial.println("LiDAR stream (0 to stop). Point at a wall and move closer/further."); break;
      case 3: Serial.println("Accel stream (0 to stop). Hold the stick upright: one axis should read about +1.00"); break;
      case 7: Serial.println("Press buttons (0 to stop)"); break;
    }
  }

  static uint32_t t = 0;
  if (mode == 1) {
    static uint8_t b[9]; static uint8_t n = 0; static uint32_t frames = 0, last = 0;
    while (Luna.available()) {
      uint8_t c = Luna.read();
      if (n == 0 && c != 0x59) continue;
      if (n == 1 && c != 0x59) { n = 0; continue; }
      b[n++] = c;
      if (n == 9) {
        n = 0; uint8_t sum = 0; for (int i = 0; i < 8; i++) sum += b[i];
        if (sum == b[8]) { frames++; last = millis();
          if (millis() - t > 200) { t = millis();
            Serial.printf("dist=%4u cm  strength=%5u  temp=%.1f C\n", b[2] | (b[3] << 8), b[4] | (b[5] << 8), (b[6] | (b[7] << 8)) / 8.0 - 256); } }
      }
    }
    if (millis() - last > 1500 && millis() - t > 1500) { t = millis();
      Serial.println("No LiDAR frames: check 5V, GND, ESP TX17->Luna pin2 RXD, ESP RX18<-Luna pin3 TXD, pin5 left unconnected"); }
  } else if (mode == 3 && millis() - t > 200) {
    t = millis();
    Wire.beginTransmission(0x68); Wire.write(0x3B);
    if (Wire.endTransmission(false) == 0 && Wire.requestFrom((uint8_t)0x68, (uint8_t)6) == 6) {
      int16_t x = (Wire.read() << 8) | Wire.read(), y = (Wire.read() << 8) | Wire.read(), z = (Wire.read() << 8) | Wire.read();
      Serial.printf("X=%+.2f  Y=%+.2f  Z=%+.2f g\n", x / 8192.0, y / 8192.0, z / 8192.0);
    } else Serial.println("MPU6050 not responding");
  } else if (mode == 7) {
    static bool la = false, lb = false;
    bool a = digitalRead(PIN_BTN_A) == LOW, bb = digitalRead(PIN_BTN_B) == LOW;
    if (a != la) { la = a; Serial.printf("Button A %s\n", a ? "PRESSED" : "released"); }
    if (bb != lb) { lb = bb; Serial.printf("Button B %s\n", bb ? "PRESSED" : "released"); }
    delay(20);
  }
}
