import type { CharacterData } from '../data/types';
import { SIDE_MARGIN, WORLD_WIDTH } from './config';
import type { Box, InputFrame } from './types';

/** 被弾後の無敵時間（GAME_SPEC 5.3）。 */
export const INVINCIBLE_AFTER_HIT = 1.0;
/** ノックバックの大きさ（下方向、単位）と戻る速さ。 */
const KNOCKBACK = 14;
const KNOCKBACK_RECOVER = 70;
/** 目標位置への追従の強さ（大きいほどキビキビ動く）。 */
const FOLLOW = 18;
/** 滑りやすいとき（コーヒーの池）の、速度の変わりにくさ。小さいほどよく滑る。 */
const SLIP_GRIP = 2.6;

/** 左右移動（PlayerController）。ドラッグ量で目標位置を動かし、そこへ滑らかに追従する。 */
export class PlayerController {
  x: number;
  readonly baseY: number;
  /** 現在の速度（単位/秒）。 */
  vx = 0;
  private targetX: number;
  /** 本来の移動範囲。 */
  readonly homeMinX: number;
  readonly homeMaxX: number;
  /** 今の移動範囲（緊急会議で狭くなる）。 */
  minX: number;
  maxX: number;
  /** 滑りやすい床の上にいるか（ステップごとに設定する）。 */
  slippery = false;
  /** 横風（単位/秒）。ヘリ脱出の最終区間で使う。 */
  wind = 0;
  /** 移動できない（打刻中など）。 */
  locked = false;

  constructor(
    private readonly data: CharacterData,
    y: number,
  ) {
    this.homeMinX = SIDE_MARGIN + data.size.w / 2;
    this.homeMaxX = WORLD_WIDTH - SIDE_MARGIN - data.size.w / 2;
    this.minX = this.homeMinX;
    this.maxX = this.homeMaxX;
    this.x = WORLD_WIDTH / 2;
    this.targetX = this.x;
    this.baseY = y;
  }

  /** 今向かっている位置（ドラッグで決まる目標）。 */
  get target(): number {
    return this.targetX;
  }

  /** 移動範囲を変える（null で元に戻す）。範囲外にいたら押し戻す。 */
  setBounds(min: number | null, max: number | null): void {
    this.minX = Math.max(this.homeMinX, min ?? this.homeMinX);
    this.maxX = Math.min(this.homeMaxX, max ?? this.homeMaxX);
  }

  update(dt: number, input: InputFrame, speedScale = 1): void {
    const speed = this.data.moveSpeed * speedScale;
    if (this.locked) {
      this.vx = 0;
      this.targetX = this.x;
      return;
    }
    let target = this.targetX + input.moveDx;
    if (input.holdLeft !== input.holdRight) {
      // キーボード：押している間、目標を一定速度で動かす
      const dir = input.holdLeft ? -1 : 1;
      target = this.x + dir * speed * dt * 1.5;
    }
    this.targetX = clamp(target, this.minX, this.maxX);

    const desired = clamp((this.targetX - this.x) * FOLLOW, -speed, speed);
    if (this.slippery) {
      // 滑る：速度がすぐには変わらない
      this.vx += (desired - this.vx) * Math.min(1, SLIP_GRIP * dt);
    } else {
      this.vx = desired;
    }
    const before = this.x;
    this.x = clamp(this.x + (this.vx + this.wind) * dt, this.minX, this.maxX);
    // 目標のごく近くまで来たらぴったり合わせる（いつまでも微小に動き続けないように）
    if (!this.slippery && this.wind === 0 && Math.abs(this.targetX - this.x) < 0.05) this.x = this.targetX;
    if (this.wind !== 0) {
      // 風で流された分、目標も一緒に流れる（指を止めていると流される）
      this.targetX = clamp(this.targetX + this.wind * dt, this.minX, this.maxX);
    }
    if (dt > 0 && this.x === before) this.vx = this.slippery ? this.vx * 0.5 : 0;
  }
}

/** HP・被弾・無敵時間（PlayerHealth）。 */
export class PlayerHealth {
  hp: number;
  readonly maxHp: number;
  invincibleTime = 0;
  /** 特殊能力などによる無敵（点滅しない）。 */
  extraInvincible = false;
  /** シールド社員証：次のダメージを1回無効化。 */
  shield = false;
  knockback = 0;
  damageTaken = 0;

  constructor(maxHp: number) {
    this.maxHp = maxHp;
    this.hp = maxHp;
  }

  get isInvincible(): boolean {
    return this.invincibleTime > 0 || this.extraInvincible;
  }

  get isDead(): boolean {
    return this.hp <= 0;
  }

  /**
   * ダメージを受けたら 'damaged'、シールドで防いだら 'shielded'、受けなかったら 'none'。
   * 無敵中・HP 0 では受けない。HP は 0 を下回らない。
   */
  applyDamage(amount: number): 'damaged' | 'shielded' | 'none' {
    if (this.isInvincible || this.isDead || amount <= 0) return 'none';
    if (this.shield) {
      this.shield = false;
      this.invincibleTime = INVINCIBLE_AFTER_HIT;
      return 'shielded';
    }
    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken++;
    this.invincibleTime = INVINCIBLE_AFTER_HIT;
    this.knockback = KNOCKBACK;
    return 'damaged';
  }

  /** 回復したら true（HP 最大なら false）。 */
  heal(amount: number): boolean {
    if (this.hp >= this.maxHp) return false;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return true;
  }

  update(dt: number): void {
    this.invincibleTime = Math.max(0, this.invincibleTime - dt);
    this.knockback = Math.max(0, this.knockback - KNOCKBACK_RECOVER * dt);
  }
}

export function playerHitbox(data: CharacterData, x: number, y: number): Box {
  return { x, y, w: data.hitbox.w, h: data.hitbox.h };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
