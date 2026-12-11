import type { ObstacleData } from '../data/types';
import { WORLD_WIDTH } from './config';

export interface Obstacle {
  data: ObstacleData;
  x: number;
  y: number;
  vx: number;
  /** 当たり判定の大きさ（レーザーは配置ごとに幅が変わる）。 */
  hw: number;
  hh: number;
  /** 見た目の幅。 */
  vw: number;
  hp: number;
  alive: boolean;
  /** 予告の残り時間。予告中は当たり判定がない。 */
  warn: number;
  hitFlash: number;
  /** 見た目用の経過時間。 */
  age: number;
}

export function createObstacle(): Obstacle {
  return {
    data: undefined as unknown as ObstacleData,
    x: 0,
    y: 0,
    vx: 0,
    hw: 0,
    hh: 0,
    vw: 0,
    hp: 0,
    alive: false,
    warn: 0,
    hitFlash: 0,
    age: 0,
  };
}

export function initObstacle(o: Obstacle, data: ObstacleData, x: number, y: number, vx: number, width?: number): void {
  o.data = data;
  o.x = x;
  o.y = y;
  o.vx = vx;
  o.hw = width ? width : data.hitbox.w;
  o.hh = data.hitbox.h;
  o.vw = width ? width : data.size.w;
  o.hp = data.hp;
  o.alive = true;
  o.warn = data.warnTime;
  o.hitFlash = 0;
  o.age = 0;
}

/** 横から来る障害物の出現位置（画面の外側）。 */
export function sideSpawnX(width: number, speed: number, from: 'left' | 'right'): { x: number; vx: number } {
  const half = width / 2;
  return from === 'left' ? { x: -half - 4, vx: speed } : { x: WORLD_WIDTH + half + 4, vx: -speed };
}

/** 障害物の基本挙動（ObstacleController）。 */
export function updateObstacle(o: Obstacle, dt: number, scrollSpeed: number): void {
  o.hitFlash = Math.max(0, o.hitFlash - dt);
  o.age += dt;
  o.y += (scrollSpeed + o.data.extraFallSpeed) * dt;
  if (o.warn > 0) {
    o.warn = Math.max(0, o.warn - dt);
    // 横から来るものは予告中は画面外で待つ。落ちてくるもの・レーザーは予告しながら近づく
    return;
  }
  if (o.vx !== 0) {
    o.x += o.vx * dt;
    const half = o.vw / 2;
    if (o.vx > 0 && o.x - half > WORLD_WIDTH + 10) o.alive = false;
    if (o.vx < 0 && o.x + half < -10) o.alive = false;
  }
}

/** ぶつかるとダメージを受ける状態か（予告中・ダメージのない床は false）。 */
export function obstacleIsHazard(o: Obstacle): boolean {
  return o.alive && o.warn <= 0 && o.data.damaging;
}

/** 弾が当たる状態か。 */
export function obstacleCatchesBullets(o: Obstacle): boolean {
  return o.alive && o.warn <= 0 && (o.data.blocksBullets || o.data.destructible);
}

/** 弾が当たったときの処理。壊れたら true。壊せないものは何も起きない。 */
export function damageObstacle(o: Obstacle, amount: number): boolean {
  if (!o.data.destructible || !o.alive) return false;
  o.hp -= amount;
  o.hitFlash = 0.12;
  if (o.hp <= 0) {
    o.alive = false;
    return true;
  }
  return false;
}
