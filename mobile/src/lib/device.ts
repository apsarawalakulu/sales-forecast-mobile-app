import * as Device from 'expo-device';
import { Platform } from 'react-native';

/** A readable name for the device-token list in Profile. */
export function defaultDeviceName(): string {
  const model = Device.modelName ?? Device.deviceName ?? 'Device';
  return `${model} (${Platform.OS})`.slice(0, 80);
}
