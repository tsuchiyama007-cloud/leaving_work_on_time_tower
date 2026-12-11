import { GOALS, HELI_STAY_TIME, STAMP_TIME, WINDOW_ESCAPE_TIME } from '../data/goals';
import type { GoalData, GoalId } from '../data/types';
import { WORLD_WIDTH } from './config';

/**
 * ゴール方式の共通制御（GoalController。GAME_SPEC 10章）。
 * 最終区間が終わると、ゴール目標（ヘリポート・端末・窓）が上から下りてきて、プレイヤーの高さで止まる
 * （スクロールが止まる）。プレイヤーが左右に動いて目標に触れ、ゴールごとの条件を満たすとクリア。
 * 社長撃破だけは目標の代わりにボスが出る。
 */
export type GoalPhase =
  | 'approach' //   最終区間の途中
  | 'target' //     目標が下りてきている
  | 'arrived' //    目標がプレイヤーの高さで止まった
  | 'finishing' //  ヘリに滞在中・打刻中・窓の外で回避中
  | 'boss' //       社長と戦闘中
  | 'done';

export interface GoalTarget {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class GoalController {
  readonly data: GoalData;
  phase: GoalPhase = 'approach';
  target: GoalTarget | null = null;
  /** ヘリ：滞在時間／打刻・窓：演出の残り時間。 */
  progress = 0;
  /** 窓：パラシュートを持っているか。 */
  hasParachute = false;
  /** ヘリ：風の状態。 */
  windDir = 0;
  windWarn = 0;
  windTimer = 0;

  constructor(readonly id: GoalId) {
    this.data = GOALS[id];
  }

  /** 最終区間が終わった。目標を出す（社長ならボス戦へ）。 */
  begin(targetX: number): void {
    if (this.phase !== 'approach') return;
    if (this.id === 'president') {
      this.phase = 'boss';
      return;
    }
    const { w, h } = this.data.targetSize;
    const half = w / 2 + 20;
    this.target = { x: Math.max(half, Math.min(WORLD_WIDTH - half, targetX)), y: -h, w, h };
    this.phase = 'target';
  }

  /** 目標が止まるまでの残り距離に応じたスクロール速度。 */
  scrollSpeedFor(base: number, playerY: number): number {
    if (this.phase === 'boss') return base * 0.35;
    if (this.phase !== 'target' || !this.target) return this.phase === 'approach' ? base : 0;
    const remaining = playerY - this.target.y;
    if (remaining <= 0.5) return 0;
    return Math.max(30, Math.min(base, remaining * 1.6));
  }

  /** 目標の位置を進める。止まったら true。 */
  moveTarget(dy: number, playerY: number): boolean {
    if (this.phase !== 'target' || !this.target) return false;
    this.target.y = Math.min(playerY, this.target.y + dy);
    if (this.target.y >= playerY - 0.5) {
      this.target.y = playerY;
      this.phase = 'arrived';
      return true;
    }
    return false;
  }

  /** プレイヤーが目標に触れているか。 */
  touching(playerX: number, playerHalfW: number): boolean {
    if (!this.target) return false;
    return Math.abs(playerX - this.target.x) < this.target.w / 2 + playerHalfW - 6;
  }

  /** ヘリポートの上にいるか（中に収まっている）。 */
  onPad(playerX: number): boolean {
    if (!this.target) return false;
    return Math.abs(playerX - this.target.x) < this.target.w / 2 - 10;
  }

  startFinishing(): void {
    this.phase = 'finishing';
    this.progress = this.id === 'timecard' ? STAMP_TIME : this.id === 'window' ? WINDOW_ESCAPE_TIME : 0;
  }

  get stayRequired(): number {
    return HELI_STAY_TIME;
  }
}
