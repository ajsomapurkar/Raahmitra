import Constants, { ExecutionEnvironment } from 'expo-constants';
import { PermissionsAndroid, Platform } from 'react-native';
import type { StickHandlers, StickLink } from './link';
import {
  b64ToBytes, bytesToB64, CH_BATT, CH_BTN, CH_CTRL, CH_OBST, decodeBattery, decodeButton, decodeObstacle, SVC_UUID,
} from './protocol';

/** True when running inside Expo Go (no custom native modules, so no Bluetooth). */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

type Sub = { remove: () => void };

/**
 * Real stick over BLE (react-native-ble-plx). Needs a development build:
 *   npx expo prebuild && npx expo run:android   or   eas build --profile development
 * In Expo Go this reports an error and the app stays on the simulator.
 */
export class BleStick implements StickLink {
  readonly kind = 'ble' as const;
  private manager: any = null;
  private deviceId: string | null = null;
  private subs: Sub[] = [];
  private stopped = true;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private h: StickHandlers) {}

  async start() {
    this.stopped = false;
    if (isExpoGo) {
      this.h.onStatus({ status: 'error', note: 'Bluetooth needs a development build. Expo Go cannot use it.' });
      return;
    }
    try {
      if (!this.manager) {
        // Lazy require so Expo Go never touches the native module.
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { BleManager } = require('react-native-ble-plx');
        this.manager = new BleManager();
      }
    } catch (e) {
      this.h.onStatus({ status: 'error', note: 'Bluetooth module not available in this build.' });
      return;
    }
    if (!(await this.requestPermissions())) {
      this.h.onStatus({ status: 'error', note: 'Bluetooth permission denied.' });
      return;
    }
    await this.waitPoweredOn();
    this.scan();
  }

  async stop() {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.clearSubs();
    try {
      this.manager?.stopDeviceScan();
      if (this.deviceId) await this.manager?.cancelDeviceConnection(this.deviceId);
    } catch {
      /* already gone */
    }
    this.deviceId = null;
    this.h.onStatus({ status: 'off' });
  }

  async send(bytes: number[]) {
    if (!this.manager || !this.deviceId) return;
    try {
      await this.manager.writeCharacteristicWithResponseForDevice(this.deviceId, SVC_UUID, CH_CTRL, bytesToB64(bytes));
    } catch {
      /* stick out of range: ignore, it will resync on reconnect */
    }
  }

  // ------------------------------------------------------------------
  private async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    const api = typeof Platform.Version === 'number' ? Platform.Version : 31;
    const perms =
      api >= 31
        ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
        : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
    const res = await PermissionsAndroid.requestMultiple(perms as any);
    return Object.values(res).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
  }

  private waitPoweredOn(): Promise<void> {
    return new Promise((resolve) => {
      const sub = this.manager.onStateChange((s: string) => {
        if (s === 'PoweredOn') {
          sub.remove();
          resolve();
        } else if (s === 'PoweredOff') {
          this.h.onStatus({ status: 'error', note: 'Turn on Bluetooth to connect the stick.' });
        }
      }, true);
    });
  }

  private scan() {
    if (this.stopped) return;
    this.h.onStatus({ status: 'scanning', note: 'Looking for RaahMitra stick…' });
    this.manager.startDeviceScan(null, { allowDuplicates: false }, (error: any, device: any) => {
      if (error) {
        this.h.onStatus({ status: 'error', note: error.message ?? 'Scan failed' });
        this.scheduleReconnect(4000);
        return;
      }
      const name: string = device?.name ?? device?.localName ?? '';
      const hasSvc = (device?.serviceUUIDs ?? []).some((u: string) => u.toLowerCase() === SVC_UUID);
      if (name.startsWith('RaahMitra') || hasSvc) {
        this.manager.stopDeviceScan();
        this.connect(device.id, name || 'RaahMitra');
      }
    });
  }

  private async connect(id: string, name: string) {
    this.h.onStatus({ status: 'connecting', device: name });
    try {
      const device = await this.manager.connectToDevice(id, { timeout: 10000 });
      try {
        await device.requestMTU(64);
      } catch {
        /* optional */
      }
      await device.discoverAllServicesAndCharacteristics();
      this.deviceId = id;
      this.clearSubs();
      this.subs.push(
        this.manager.monitorCharacteristicForDevice(id, SVC_UUID, CH_OBST, (_e: any, c: any) => {
          if (c?.value) {
            const o = decodeObstacle(b64ToBytes(c.value));
            if (o) this.h.onObstacle(o);
          }
        }),
        this.manager.monitorCharacteristicForDevice(id, SVC_UUID, CH_BATT, (_e: any, c: any) => {
          if (c?.value) {
            const b = decodeBattery(b64ToBytes(c.value));
            if (b) this.h.onBattery(b);
          }
        }),
        this.manager.monitorCharacteristicForDevice(id, SVC_UUID, CH_BTN, (_e: any, c: any) => {
          if (c?.value) {
            const e = decodeButton(b64ToBytes(c.value));
            if (e) this.h.onButton(e);
          }
        }),
        this.manager.onDeviceDisconnected(id, () => {
          this.deviceId = null;
          this.clearSubs();
          if (!this.stopped) {
            this.h.onStatus({ status: 'scanning', note: 'Stick disconnected. Reconnecting…' });
            this.scheduleReconnect(1500);
          }
        }),
      );
      try {
        const b = await this.manager.readCharacteristicForDevice(id, SVC_UUID, CH_BATT);
        const bat = b?.value ? decodeBattery(b64ToBytes(b.value)) : null;
        if (bat) this.h.onBattery(bat);
      } catch {
        /* battery arrives within 10 s anyway */
      }
      this.h.onStatus({ status: 'connected', device: name });
    } catch (e: any) {
      this.h.onStatus({ status: 'error', note: e?.message ?? 'Could not connect' });
      this.scheduleReconnect(3000);
    }
  }

  private scheduleReconnect(ms: number) {
    if (this.stopped) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.scan(), ms);
  }

  private clearSubs() {
    this.subs.forEach((s) => {
      try {
        s.remove();
      } catch {
        /* noop */
      }
    });
    this.subs = [];
  }
}
