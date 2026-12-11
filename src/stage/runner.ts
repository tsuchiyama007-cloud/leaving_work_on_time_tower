import type { RouteType } from '../data/types';
import { WORLD_WIDTH } from '../game/config';
import type { PlanEntry, PlanSegment, StagePlan } from './types';

/**
 * 生成済みのステージ（StagePlan）を、スクロール距離に合わせて出現させる。
 * 生成（StageGenerator）と実際のスポーン（GameWorld）の間をつなぐ役割で、乱数は使わない。
 *
 * 分岐：分岐区間に入る少し前に看板を出し、看板がプレイヤーの高さに来た瞬間に
 * プレイヤーが左右どちらにいるかで、通るルートを決める。
 */
export interface RunnerHooks {
  spawn(entry: PlanEntry): void;
  showBranchSign(left: RouteType, right: RouteType): void;
  routeChosen(route: RouteType, side: 'left' | 'right'): void;
  finalReached(): void;
}

export class StageRunner {
  private segments: (PlanSegment | 'branch')[];
  private index = 0;
  private segStart = 0;
  private entryIndex = 0;
  private signShown = false;
  chosenRoute: RouteType | null = null;
  finished = false;

  constructor(
    readonly plan: StagePlan,
    private readonly hooks: RunnerHooks,
    /** 看板が出てからプレイヤーの高さに来るまでの距離。 */
    private readonly signLead: number,
  ) {
    this.segments = [...plan.before, 'branch', ...plan.after, plan.final];
  }

  /** 進行度の計算用：全体の長さ（ルート決定前は2つの平均）。 */
  get totalLength(): number {
    const route = this.chosenSegment ?? null;
    const routeLen = route ? route.length : (this.plan.branch[0].length + this.plan.branch[1].length) / 2;
    return (
      this.plan.before.reduce((a, s) => a + s.length, 0) +
      routeLen +
      this.plan.after.reduce((a, s) => a + s.length, 0) +
      this.plan.final.length
    );
  }

  private chosenSegment: PlanSegment | null = null;

  /** 現在の区間名（表示用）。 */
  get currentName(): string {
    const s = this.segments[this.index];
    return s === 'branch' ? 'route' : (s?.name ?? 'final');
  }

  update(distance: number, playerX: number): void {
    if (this.finished) return;
    for (let guard = 0; guard < 8; guard++) {
      const seg = this.segments[this.index];
      if (seg === undefined) return;

      if (seg === 'branch') {
        // 分岐の看板がプレイヤーの高さに来た瞬間に、左右で決める
        const side: 'left' | 'right' = playerX < WORLD_WIDTH / 2 ? 'left' : 'right';
        const chosen = this.plan.branch[side === 'left' ? 0 : 1];
        this.chosenSegment = chosen;
        this.chosenRoute = chosen.route ?? null;
        this.segments[this.index] = chosen;
        this.hooks.routeChosen(chosen.route ?? 'safe', side);
        continue;
      }

      // 分岐の手前：看板を出す
      const nextIsBranch = this.segments[this.index + 1] === 'branch';
      if (nextIsBranch && !this.signShown && distance >= this.segStart + seg.length - this.signLead) {
        this.signShown = true;
        this.hooks.showBranchSign(this.plan.branch[0].route ?? 'safe', this.plan.branch[1].route ?? 'safe');
      }

      const local = distance - this.segStart;
      while (this.entryIndex < seg.entries.length && seg.entries[this.entryIndex].at <= local) {
        this.hooks.spawn(seg.entries[this.entryIndex]);
        this.entryIndex++;
      }
      if (local < seg.length) return;

      if (seg.name === 'final') {
        this.finished = true;
        this.hooks.finalReached();
        return;
      }
      this.segStart += seg.length;
      this.index++;
      this.entryIndex = 0;
    }
  }
}
