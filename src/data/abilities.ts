import type { AbilityData, AbilityId } from './types';

/** 特殊能力（GAME_SPEC 5.1・6.2）。追加するときはここに足し、GameWorld に効果を書く。 */
export const ABILITIES: Record<AbilityId, AbilityData> = {
  paidLeave: {
    id: 'paidLeave',
    name: '有給休暇',
    effect: 'invincible',
    description: '2秒間、無敵になる',
    duration: 2.0,
    cooldown: 12,
  },
  paperSort: {
    id: 'paperSort',
    name: '書類整理',
    effect: 'magnet',
    description: '3秒間、画面内のコインを吸い寄せる',
    duration: 3.0,
    cooldown: 10,
  },
  nemawashi: {
    id: 'nemawashi',
    name: '根回し',
    effect: 'stun',
    description: '近くの敵を3秒間止める',
    duration: 3.0,
    cooldown: 13,
  },
  dash: {
    id: 'dash',
    name: '退社ダッシュ',
    effect: 'dash',
    description: '1.5秒間、速く動けて、ぶつかっても平気',
    duration: 1.5,
    cooldown: 11,
  },
};

/** 根回しが届く範囲（プレイヤーからの距離）。 */
export const STUN_RADIUS = 190;
/** 退社ダッシュ中の移動速度の倍率。 */
export const DASH_SPEED_SCALE = 1.8;
/** 書類整理でコインが飛んでくる速さ。 */
export const MAGNET_SPEED = 520;
