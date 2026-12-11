import type { ObstacleData } from './types';

/**
 * 障害物（GAME_SPEC 7.2）。
 * 「書類の山」は一部のみ破壊可能なので、小（壊せる）と大（壊せない）に分ける。
 * 「書類の雨」はイベント「突然の仕事」で降ってくる小さな書類。
 */
const base = {
  damaging: true,
  blocksBullets: true,
  destructible: false,
  hp: 0,
  extraFallSpeed: 0,
  sideSpeed: 0,
  warnTime: 0,
  score: 0,
} as const;

export const OBSTACLES: Record<string, ObstacleData> = {
  paperPileSmall: {
    ...base,
    id: 'paperPileSmall',
    name: '書類の山（小）',
    behavior: 'fall',
    destructible: true,
    hp: 3,
    size: { w: 46, h: 40 },
    hitbox: { w: 40, h: 32 },
    extraFallSpeed: 40,
    score: 20,
  },
  paperPileLarge: {
    ...base,
    id: 'paperPileLarge',
    name: '書類の山（大）',
    behavior: 'fall',
    size: { w: 92, h: 64 },
    hitbox: { w: 84, h: 54 },
    extraFallSpeed: 20,
  },
  paperRain: {
    ...base,
    id: 'paperRain',
    name: '書類の雨',
    behavior: 'fall',
    destructible: true,
    hp: 1,
    size: { w: 30, h: 26 },
    hitbox: { w: 24, h: 20 },
    extraFallSpeed: 110,
    warnTime: 0.6,
    score: 10,
  },
  flyingDesk: {
    ...base,
    id: 'flyingDesk',
    name: '飛んでくるデスク',
    behavior: 'crossSide',
    size: { w: 74, h: 40 },
    hitbox: { w: 66, h: 30 },
    sideSpeed: 130,
    warnTime: 0.9,
  },
  rollingChair: {
    ...base,
    id: 'rollingChair',
    name: '回転イス',
    behavior: 'crossSide',
    size: { w: 44, h: 44 },
    hitbox: { w: 34, h: 34 },
    sideSpeed: 105,
    warnTime: 0.8,
  },
  coffeePool: {
    ...base,
    id: 'coffeePool',
    name: 'コーヒーの池',
    behavior: 'zone',
    damaging: false,
    blocksBullets: false,
    size: { w: 120, h: 70 },
    hitbox: { w: 110, h: 60 },
    effect: 'slip',
  },
  electricLaser: {
    ...base,
    id: 'electricLaser',
    name: '電撃レーザー',
    behavior: 'laser',
    blocksBullets: false,
    // 横幅はステージの配置ごとに決める（w）。必ず隙間を残す
    size: { w: 240, h: 16 },
    hitbox: { w: 240, h: 12 },
    warnTime: 1.0,
  },
  overtimeClock: {
    ...base,
    id: 'overtimeClock',
    name: '残業時計',
    behavior: 'fall',
    destructible: true,
    hp: 3,
    size: { w: 40, h: 40 },
    hitbox: { w: 32, h: 32 },
    score: 60,
    effect: 'overtimeAura',
    auraRadius: 80,
  },
};
