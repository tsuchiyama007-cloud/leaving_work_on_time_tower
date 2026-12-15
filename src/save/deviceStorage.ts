import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StorageAdapter } from './saveManager';

/** 端末の保存先（スマホは AsyncStorage、ブラウザは localStorage）。 */
export const deviceStorage: StorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};
