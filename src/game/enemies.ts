import type { EnemyData } from '../data/types';
import { WORLD_WIDTH } from './config';
import type { EnemyShots } from './enemyShots';

export interface Enemy {
  data: EnemyData;
  x: number;
  y: number;
  /** 直前のステップの速度（表示・予測用）。 */
  vx: number;
  vy: number;
  /** dasher の突進速度。 */
  dashVx: number;
  hp: number;
  alive: boolean;
  /** 横移動の目標。 */
  targetX: number;
  /** 行動（進路ふさぎ・射撃・ビーム）までの時間。 */
  timer: number;
  /** 予告の残り（dasher：突進前）。予告中は当たり判定がない。 */
  warn: number;
  /** chaser：enter（登場）→ stay（追跡）→ leave（退場）。 */
  phase: 'enter' | 'stay' | 'leave';
  stayLeft: number;
  /** 被弾したときの点滅用（秒）。 */
  hitFlash: number;
  /** 根回しで止まっている残り時間（秒）。止まっている間は動かず、攻撃もしない。 */
  stun: number;
  /** thrower：投げる前の構え（表示用。0 より大きい間は腕を振り上げている）。 */
  windup: number;
  /** thrower：投げた回数。 */
  thrown: number;
  age: number;
}

export interface EnemyContext {
  scrollSpeed: number;
  playerX: number;
  playerY: number;
  shots: EnemyShots;
  /** 鬼上司が留まる高さ。 */
  hoverY: number;
  /** 鬼上司が説教ビームを撃った・部長が書類の束を投げたとき。 */
  onAttack?: (e: Enemy) => void;
}

/** 部長の書類の束：3つを扇形に投げる（間は必ず通れるだけ空く）。 */
export const BUNDLE_SPREAD = 80;
export const BUNDLE_SPEED = 165;
/** 終電上司が横に寄ってくるのをやめる距離（プレイヤーの手前でいきなり寄ってこないように）。 */
const GRABBER_STOP_STEERING = 150;

export function createEnemy(): Enemy {
  return {
    data: undefined as unknown as EnemyData,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    dashVx: 0,
    hp: 0,
    alive: false,
    targetX: 0,
    timer: 0,
    warn: 0,
    phase: 'enter',
    stayLeft: 0,
    hitFlash: 0,
    stun: 0,
    windup: 0,
    thrown: 0,
    age: 0,
  };
}

export function initEnemy(e: Enemy, data: EnemyData, x: number, y: number, vx = 0): void {
  e.data = data;
  e.x = x;
  e.y = y;
  e.vx = 0;
  e.vy = 0;
  e.dashVx = vx;
  e.hp = data.hp;
  e.alive = true;
  e.targetX = x;
  e.timer = data.behavior === 'chaser' || data.behavior === 'thrower' ? 1.2 : data.interval * 0.5;
  e.warn = data.behavior === 'dasher' ? data.warnTime : 0;
  e.phase = 'enter';
  e.stayLeft = data.stayTime;
  e.hitFlash = 0;
  e.stun = 0;
  e.windup = 0;
  e.thrown = 0;
  e.age = 0;
}

/** 当たり判定があるか（予告中・退場中は無効）。 */
export function enemyIsSolid(e: Enemy): boolean {
  return e.alive && e.warn <= 0 && e.phase !== 'leave';
}

/** 敵の基本挙動（EnemyController）。 */
export function updateEnemy(e: Enemy, dt: number, ctx: EnemyContext): void {
  const d = e.data;
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.age += dt;
  if (e.stun > 0) {
    e.stun = Math.max(0, e.stun - dt);
    e.vx = 0;
    e.vy = 0;
    return;
  }
  const x0 = e.x;
  const y0 = e.y;

  switch (d.behavior) {
    case 'blocker': {
      e.y += (ctx.scrollSpeed + d.extraFallSpeed) * dt;
      // 一定間隔で、プレイヤーの進路をふさぐ方向へ横に詰める（最大 70 単位ずつ）。
      // プレイヤーに近づいたら向きを変えない（直前で詰めてくる理不尽を防ぐ）
      e.timer -= dt;
      if (e.timer <= 0 && e.y < ctx.playerY - 170) {
        e.timer = d.interval;
        const diff = Math.max(-70, Math.min(70, ctx.playerX - e.x));
        e.targetX = clampX(e.x + diff, d.size.w / 2);
      }
      moveToward(e, d.sideSpeed * dt);
      break;
    }
    case 'chaser': {
      if (e.phase === 'enter') {
        e.y += (ctx.scrollSpeed + d.extraFallSpeed) * dt;
        if (e.y >= ctx.hoverY) {
          e.y = ctx.hoverY;
          e.phase = 'stay';
        }
      } else if (e.phase === 'stay') {
        e.targetX = clampX(ctx.playerX, d.size.w / 2);
        moveToward(e, d.sideSpeed * dt);
        e.timer -= dt;
        if (e.timer <= 0) {
          e.timer = d.interval;
          // 説教ビーム：予告してから、上司の真下に縦一直線
          ctx.shots.spawnBeam(e.x, e.y + d.size.h / 2, 30, d.warnTime, 0.5, d.id);
          ctx.onAttack?.(e);
        }
        e.stayLeft -= dt;
        if (e.stayLeft <= 0) e.phase = 'leave';
      } else {
        e.y -= 220 * dt;
        if (e.y < -d.size.h) e.alive = false;
      }
      break;
    }
    case 'dasher': {
      e.y += ctx.scrollSpeed * dt;
      if (e.warn > 0) {
        e.warn = Math.max(0, e.warn - dt);
      } else {
        e.x += e.dashVx * dt;
        const half = d.size.w / 2;
        if ((e.dashVx > 0 && e.x - half > WORLD_WIDTH + 10) || (e.dashVx < 0 && e.x + half < -10)) e.alive = false;
      }
      break;
    }
    case 'turret': {
      e.y += (ctx.scrollSpeed + d.extraFallSpeed) * dt;
      e.timer -= dt;
      // 近すぎる距離からは撃たない（反応できない弾を防ぐ）
      if (e.timer <= 0 && e.y > 30 && e.y < ctx.playerY - 190) {
        e.timer = d.interval;
        const vy = 190;
        const t = (ctx.playerY - e.y) / vy;
        const vx = Math.max(-80, Math.min(80, (ctx.playerX - e.x) / t));
        ctx.shots.spawnPaper(e.x, e.y + d.size.h / 2, vx, vy, d.id);
      }
      break;
    }
    case 'thrower': {
      if (e.phase === 'enter') {
        e.y += (ctx.scrollSpeed + d.extraFallSpeed) * dt;
        if (e.y >= ctx.hoverY - 20) {
          e.y = ctx.hoverY - 20;
          e.phase = 'stay';
        }
      } else if (e.phase === 'stay') {
        e.targetX = clampX(ctx.playerX, d.size.w / 2);
        moveToward(e, d.sideSpeed * dt);
        e.timer -= dt;
        e.windup = e.timer <= d.warnTime ? d.warnTime - Math.max(0, e.timer) : 0;
        if (e.timer <= 0) {
          e.timer = d.interval;
          e.windup = 0;
          e.thrown++;
          // 真ん中の束はプレイヤーの方へ少し寄せる。左右の束との間は BUNDLE_SPREAD × 時間だけ空く
          const t = Math.max(0.5, (ctx.playerY - e.y) / BUNDLE_SPEED);
          const aim = Math.max(-50, Math.min(50, (ctx.playerX - e.x) / t));
          for (const k of [-1, 0, 1]) ctx.shots.spawnBundle(e.x, e.y + d.size.h / 2, aim + k * BUNDLE_SPREAD, BUNDLE_SPEED, 0, d.id);
          ctx.onAttack?.(e);
        }
        e.stayLeft -= dt;
        if (e.stayLeft <= 0) e.phase = 'leave';
      } else {
        e.windup = 0;
        e.y -= 220 * dt;
        if (e.y < -d.size.h) e.alive = false;
      }
      break;
    }
    case 'grabber': {
      // とぼとぼ近づいてくる。プレイヤーの近くでは横に寄らない（避けられるように）
      e.y += (ctx.scrollSpeed + d.extraFallSpeed) * dt;
      if (e.y < ctx.playerY - GRABBER_STOP_STEERING) {
        e.targetX = clampX(ctx.playerX, d.size.w / 2);
        moveToward(e, d.sideSpeed * dt);
      }
      break;
    }
  }
  if (dt > 0) {
    e.vx = (e.x - x0) / dt;
    e.vy = (e.y - y0) / dt;
  }
}

/** ダメージを与え、倒したら true。 */
export function damageEnemy(e: Enemy, amount: number): boolean {
  if (!enemyIsSolid(e)) return false;
  e.hp -= amount;
  e.hitFlash = 0.12;
  if (e.hp <= 0) {
    e.alive = false;
    return true;
  }
  return false;
}

function moveToward(e: Enemy, step: number): void {
  const dx = e.targetX - e.x;
  e.x += Math.abs(dx) <= step ? dx : Math.sign(dx) * step;
}

function clampX(x: number, half: number): number {
  return Math.max(half, Math.min(WORLD_WIDTH - half, x));
}
