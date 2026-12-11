import type { WeaponData } from '../data/types';
import { Pool } from './pool';

export interface Projectile {
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  damage: number;
  /** 命中・画面外で false にし、ステップの最後に回収する。 */
  alive: boolean;
  /** 見た目用（回転など）。 */
  age: number;
}

/** 通常攻撃（PlayerAttack）。攻撃ボタンを押している間だけ一定間隔で発射する。 */
export class PlayerAttack {
  private cooldown = 0;
  readonly projectiles = new Pool<Projectile>(() => ({
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    vy: 0,
    damage: 0,
    alive: false,
    age: 0,
  }));

  constructor(
    private readonly weapon: WeaponData,
    /** 攻撃力の倍率（キャラクター性能 × パワー書類）。 */
    public attackMultiplier: number,
  ) {}

  /** 発射したら true。 */
  update(dt: number, fire: boolean, x: number, y: number): boolean {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (!fire || this.cooldown > 0) return false;
    this.cooldown = this.weapon.interval;
    const p = this.projectiles.spawn();
    p.x = x;
    p.y = y;
    p.w = this.weapon.hitbox.w;
    p.h = this.weapon.hitbox.h;
    p.vy = -this.weapon.speed;
    p.damage = this.weapon.damage * this.attackMultiplier;
    p.alive = true;
    p.age = 0;
    return true;
  }

  move(dt: number): void {
    for (const p of this.projectiles.items) {
      p.y += p.vy * dt;
      p.age += dt;
      if (p.y < -40) p.alive = false;
    }
  }

  collect(): void {
    this.projectiles.releaseWhere(isDead);
  }
}

function isDead(p: Projectile): boolean {
  return !p.alive;
}
