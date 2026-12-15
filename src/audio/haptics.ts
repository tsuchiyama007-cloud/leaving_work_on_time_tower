import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { GameEvent } from '../game/types';

/**
 * 振動（GAME_SPEC 4.2「設定で振動を変更できる」）。被弾・クリアなど、大事な出来事だけで短く振動する。
 * ブラウザ版では何もしない。
 */
let enabled = true;
let last = 0;

export function setVibrationEnabled(on: boolean): void {
  enabled = on;
}

export function vibrateForEvents(events: readonly GameEvent[]): void {
  if (!enabled || Platform.OS === 'web') return;
  for (const e of events) {
    const now = Date.now();
    if (now - last < 120) return;
    try {
      switch (e.type) {
        case 'playerDamaged':
          last = now;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
          break;
        case 'shielded':
        case 'ability':
          last = now;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          break;
        case 'cleared':
          last = now;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          break;
        case 'gameOver':
          last = now;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          break;
        default:
          break;
      }
    } catch {
      // 振動に対応していない端末では何もしない
    }
  }
}
