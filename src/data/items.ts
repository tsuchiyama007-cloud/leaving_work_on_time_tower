import type { ItemData } from './types';

/** アイテム（GAME_SPEC 6.3）。weight はランダム配置の重み。 */
const size = { w: 28, h: 28 };
const hitbox = { w: 40, h: 40 };

export const ITEMS: Record<string, ItemData> = {
  coffee: { id: 'coffee', name: '回復コーヒー', effect: 'heal', value: 1, size, hitbox, weight: 12 },
  permit: { id: 'permit', name: '定時退社許可証', effect: 'overtimeDown', value: 35, size, hitbox, weight: 10 },
  paidTicket: { id: 'paidTicket', name: '有給チケット', effect: 'abilityRecharge', value: 0, size, hitbox, weight: 9 },
  coin: { id: 'coin', name: '交通費精算コイン', effect: 'coin', value: 1, size: { w: 22, h: 22 }, hitbox, weight: 45 },
  powerPaper: { id: 'powerPaper', name: 'パワー書類', effect: 'power', value: 8, size, hitbox, weight: 10 },
  shieldCard: { id: 'shieldCard', name: 'シールド社員証', effect: 'shield', value: 1, size, hitbox, weight: 8 },
  // ゴール・イベント専用（ランダムには出ない）
  parachute: { id: 'parachute', name: 'パラシュート', effect: 'parachute', value: 0, size: { w: 34, h: 34 }, hitbox: { w: 46, h: 46 }, weight: 0 },
  chimeBonus: { id: 'chimeBonus', name: '定時チャイム', effect: 'chimeBonus', value: 10, size: { w: 70, h: 70 }, hitbox: { w: 70, h: 70 }, weight: 0 },
};

/** 回復コーヒーを HP 最大で取ったときに代わりにもらえるコイン（GAME_SPEC 6.3）。 */
export const COFFEE_TO_COINS = 5;
/** パワー書類の攻撃力倍率。 */
export const POWER_MULTIPLIER = 1.6;
