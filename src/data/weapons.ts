import type { WeaponData } from './types';

export const WEAPONS: Record<string, WeaponData> = {
  paperThrow: {
    id: 'paperThrow',
    name: '書類投げ',
    interval: 0.16,
    speed: 560,
    damage: 1,
    hitbox: { w: 12, h: 18 },
  },
};
