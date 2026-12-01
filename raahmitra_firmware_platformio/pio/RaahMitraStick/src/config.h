// =====================================================================
//  Raah Mitra stick - hardware configuration
//  Board: ESP32-S3-DevKitC-1 (N8R2 / N16R8)
// =====================================================================
#pragma once

// ---------------- Pins (match the design doc, Section 5) -------------
#define PIN_LUNA_TX      17   // ESP TX1  -> TF-Luna pin 2 (RXD)
#define PIN_LUNA_RX      18   // ESP RX1  <- TF-Luna pin 3 (TXD)
#define PIN_I2C_SDA       8   // MPU6050 SDA
#define PIN_I2C_SCL       9   // MPU6050 SCL
#define PIN_BUZZER        4   // buzzer module I/O pin (or BC547 base via 1k for a bare buzzer)
#define HAS_TORCH         0   // 0 = no torch fitted: Button B single press buzzes the battery level (1-5)
#define HAS_BUZZER        0   // 0 = no buzzer fitted: all alerts on the vibration motor
#define BUZZER_ACTIVE_LOW 0   // 1 if your 3-pin buzzer module beeps when I/O is LOW (common with PNP modules)
#define PIN_VIBE          5   // BC547 base via 1k  -> coin motor
#define PIN_TORCH         6   // AO3400 gate via 100R (100k pull-down)
#define PIN_BTN_A         7   // Button A to GND (Ask / Mode)
#define PIN_BTN_B        15   // Button B to GND (Torch / SOS)
#define PIN_BATT          1   // 100k/100k divider from cell +
#define PIN_RGB          48   // on-board RGB LED (some boards: 38)

// ---------------- MPU6050 mounting ----------------------------------
// How the MPU6050 breakout sits on the perfboard.
// Default: board screwed flat on the perfboard (chip facing the inside
// of the handle), silkscreen X arrow pointing UP the stick.
// Each STICK axis = (sign) * (sensor axis 0=X 1=Y 2=Z)
// If "stat" shows wrong angles, fix these (see the guide, step 8).
#define IMU_UP_AXIS       0
#define IMU_UP_SIGN      +1
#define IMU_FRONT_AXIS    2
#define IMU_FRONT_SIGN   -1
#define IMU_RIGHT_AXIS    1
#define IMU_RIGHT_SIGN   -1

// ---------------- Defaults (changeable over Serial / BLE, saved) ------
#define DEF_POD_PITCH_DEG   40     // pod angle set on the handle (20..60)
#define DEF_STICK_LEN_CM   122     // tip to top of grip
#define LIDAR_FROM_TOP_MM  150     // LiDAR window distance below grip top
#define DEF_MODE             2     // 0 = sound, 1 = silent (vibration), 2 = both (ignored when HAS_BUZZER is 0)

// ---------------- Alert distances (cm) -------------------------------
#define DEF_L1_CM  300   // level 1 below this
#define DEF_L2_CM  200
#define DEF_L3_CM  100
#define DEF_L4_CM   50
#define HYST_CM     10

// ---------------- Ground filter -------------------------------------
#define GROUND_TOL        0.15f   // +-15% of expected ground distance = ground
#define LEVEL_BEAM_DEG   -3.0f    // beam above this elevation: everything is an obstacle
#define DROP_MIN_DEG     -8.0f    // only check drop-offs when beam points down this much
#define DROP_FACTOR       1.35f   // reading > 1.35 x expected ground = drop-off
#define LUNA_MIN_STRENGTH 100     // weaker returns are ignored

// ---------------- Battery -------------------------------------------
#define BATT_DIVIDER      2.0f
#define BATT_FULL_MV      4150
#define BATT_EMPTY_MV     3300
#define BATT_LOW_PCT      15

// ---------------- Fall detection ------------------------------------
#define FALL_G            2.5f    // impact threshold
#define FALL_FLAT_MS      2000    // then lying flat this long
#define FALL_CANCEL_MS    30000   // phone countdown; stick just reports
