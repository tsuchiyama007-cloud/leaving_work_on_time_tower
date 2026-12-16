import { PRESIDENT } from '../data/boss';
import { WORLD_WIDTH } from './config';
import type { EnemyShots } from './enemyShots';
import type { Rng } from './rng';

export type BossAttack = 'rain' | 'beam' | 'desk';

/**
 * 社長ボス（GoalPresident の本体。GAME_SPEC 11章）。
 * 登場 →（予告 → 攻撃 → 反撃チャンス）を繰り返す。攻撃は必ず予告し、画面全体は覆わない。
 */
export class PresidentBoss {
  readonly maxHp: number = PRESIDENT.hp;
  hp: number = PRESIDENT.hp;
  x = WORLD_WIDTH / 2;
  y = -PRESIDENT.size.h;
  phase: 'enter' | 'warn' | 'attack' | 'recover' | 'defeated' = 'enter';
  attack: BossAttack = 'rain';
  timer = 0;
  hitFlash = 0;
  private targetX = WORLD_WIDTH / 2;
  private lastAttack: BossAttack | null = null;
  /** 予告の表示に使う位置（ビーム・机の列）。 */
  readonly marks: number[] = [];

  constructor(
    private readonly shots: EnemyShots,
    private readonly rng: Rng,
  ) {}

  get alive(): boolean {
    return this.phase !== 'defeated';
  }

  get canBeHit(): boolean {
    return this.phase !== 'enter' && this.phase !== 'defeated';
  }

  /** ダメージを与え、倒したら true。 */
  damage(amount: number): boolean {
    if (!this.canBeHit) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.1;
    if (this.hp <= 0) {
      this.phase = 'defeated';
      this.shots.clear();
      return true;
    }
    return false;
  }

  update(dt: number, playerX: number): void {
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.phase === 'defeated') return;
    if (this.phase === 'enter') {
      this.y += 90 * dt;
      if (this.y >= PRESIDENT.y) {
        this.y = PRESIDENT.y;
        this.startWarn(playerX);
      }
      return;
    }
    // ゆっくり左右に動く
    const dx = this.targetX - this.x;
    const step = PRESIDENT.sideSpeed * dt;
    this.x += Math.abs(dx) <= step ? dx : Math.sign(dx) * step;

    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.phase === 'warn') {
      this.phase = 'attack';
      this.timer = 0.9;
    } else if (this.phase === 'attack') {
      this.phase = 'recover';
      this.timer = PRESIDENT.recoverTime;
      this.marks.length = 0;
      this.targetX = this.rng.range(110, WORLD_WIDTH - 110);
    } else {
      this.startWarn(playerX);
    }
  }

  private startWarn(playerX: number): void {
    const options: BossAttack[] = ['rain', 'beam', 'desk'].filter((a) => a !== this.lastAttack) as BossAttack[];
    this.attack = this.rng.pick(options);
    this.lastAttack = this.attack;
    this.phase = 'warn';
    this.timer = PRESIDENT.warnTime;
    this.marks.length = 0;
    const warn = PRESIDENT.warnTime;
    if (this.attack === 'rain') {
      // 書類の雨：36 幅の列のうち、隣り合う2列ずつの隙間を必ず rainGaps か所空ける
      const lanes = 10;
      const laneW = WORLD_WIDTH / lanes;
      const free = new Set<number>();
      while (free.size < PRESIDENT.rainGaps * 2) {
        const g = this.rng.int(0, lanes - 1);
        if (free.has(g) || free.has(g + 1)) continue;
        free.add(g);
        free.add(g + 1);
      }
      for (let i = 0; i < lanes; i++) {
        if (free.has(i)) continue;
        this.shots.spawnRain(laneW * (i + 0.5), 260, warn).owner = 'president';
        this.marks.push(laneW * (i + 0.5));
      }
    } else if (this.attack === 'beam') {
      // 説教ビーム：1本はプレイヤーの位置、もう1本は離れた位置。隙間は十分に残る
      const xs = [clampX(playerX)];
      let other = this.rng.range(40, WORLD_WIDTH - 40);
      if (Math.abs(other - xs[0]) < 110) other = xs[0] < WORLD_WIDTH / 2 ? xs[0] + 150 : xs[0] - 150;
      xs.push(clampX(other));
      for (const x of xs.slice(0, PRESIDENT.beamCount)) {
        this.shots.spawnBeam(x, this.y + 30, PRESIDENT.beamWidth, warn, PRESIDENT.beamTime, 'president');
        this.marks.push(x);
      }
    } else {
      // 机の突進：プレイヤーの位置めがけて、机が落ちてくる
      const x = clampX(playerX);
      this.shots.spawnDesk(x, this.y + 40, PRESIDENT.deskSpeed, warn).owner = 'president';
      this.marks.push(x);
    }
  }
}

function clampX(x: number): number {
  return Math.max(40, Math.min(WORLD_WIDTH - 40, x));
}
