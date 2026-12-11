import type { GoalId, RouteType } from '../src/data/types';
import { FIXED_DT } from '../src/game/config';
import { EMPTY_INPUT, type InputFrame } from '../src/game/types';
import { GameWorld } from '../src/game/world';
import type { PlanEntry, PlanSegment, StagePlan } from '../src/stage/types';

/** テスト用の簡単なステージ（区間1つ＋最終区間）。 */
export function makePlan(entries: PlanEntry[] = [], length = 2000, goalId: GoalId = 'timecard', finalEntries: PlanEntry[] = []): StagePlan {
  const seg = (name: PlanSegment['name'], len: number, es: PlanEntry[] = [], route?: RouteType): PlanSegment => ({
    name,
    length: len,
    entries: es,
    sections: [],
    route,
  });
  return {
    seedData: { seed: 1, generatorVersion: 'test', goalId, mode: 'normal' },
    before: [seg('intro', length, entries)],
    branch: [seg('route', 0, [], 'safe'), seg('route', 0, [], 'reward')],
    after: [],
    final: seg('final', 100, finalEntries),
    usedFallback: false,
    attempts: 1,
  };
}

export function makeWorld(entries: PlanEntry[] = [], length = 2000, goalId: GoalId = 'timecard', finalEntries: PlanEntry[] = []): GameWorld {
  return new GameWorld({ viewWidth: 390, viewHeight: 844, plan: makePlan(entries, length, goalId, finalEntries) });
}

export function input(partial: Partial<InputFrame> = {}): InputFrame {
  return { ...EMPTY_INPUT, ...partial };
}

export function run(world: GameWorld, seconds: number, partial: Partial<InputFrame> = {}): void {
  const frame = input(partial);
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) world.step(FIXED_DT, frame);
}

/** 条件を満たすまで進める（最大 seconds 秒）。満たしたら true。 */
export function runUntil(world: GameWorld, cond: () => boolean, seconds: number, frame: (w: GameWorld) => InputFrame = () => input()): boolean {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    if (cond()) return true;
    world.step(FIXED_DT, frame(world));
  }
  return cond();
}

/** イントロを飛ばして Playing にする。 */
export function startPlaying(world: GameWorld): void {
  run(world, 1.3);
  expect(world.state).toBe('Playing');
}

/** プレイヤーを x へ動かす入力。 */
export function moveTo(world: GameWorld, x: number, extra: Partial<InputFrame> = {}): InputFrame {
  return input({ moveDx: (x - world.player.x) * 0.5, ...extra });
}
