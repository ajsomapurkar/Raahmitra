# Raah Mitra firmware — PlatformIO (VS Code)

Two projects. Open each one as its own folder in VS Code.

1. **HardwareTest/**: flash this first, for the bench test.
2. **RaahMitraStick/**: the real firmware, for the Bluetooth test and the app.

## Steps
1. File > Open Folder > `HardwareTest`. Wait while PlatformIO downloads the ESP32 tools. It takes about 5–10 minutes the first time and needs internet.
2. Plug the board into the USB-C port next to the **CH343** chip. On Windows, if no COM port appears, install the CH343 driver.
3. Click the **check mark** (Build), then the **arrow** (Upload).
   If the upload won't start, hold **BOOT**, tap **RST**, then release BOOT.
4. Click the **plug icon** (Serial Monitor) at 115200 baud and follow the menu.
5. Repeat with the `RaahMitraStick` folder. Type `stat` in the monitor to see live readings.

Pins and settings are in `src/config.h`. Keep both copies the same.
To use the other USB-C port, set `-DARDUINO_USB_CDC_ON_BOOT=1` in `platformio.ini`.
