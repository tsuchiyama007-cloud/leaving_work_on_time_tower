import { GOAL_IDS } from '../src/data/goals';
import { GameWorld } from '../src/game/world';
import { GENERATOR_VERSION } from '../src/stage/types';
import { playWithBot } from './bot';

/**
 * 回避ボットで、多数のシード × 4種類のゴール × 画面の縦横比でクリアできることを確かめる。
 * （GAME_SPEC 18章 Phase 2 の完了条件「全ゴールがクリア可能」、19章「生成ステージに回避不能な配置がない」）
 * 1プレイの長さも、目標（90〜150秒、許容 60〜180秒）に収まるかを見る。
 */
const SCREENS: [number, number][] = [
  [390, 844], // 一般的なスマホ
  [320, 568], // 小さい画面
  [430, 932], // 大きい画面
];

describe.each(GOAL_IDS)('ゴール「%s」', (goalId) => {
  test.each(SCREENS)('画面 %i×%i：20 シードすべてクリアでき、時間も目安に収まる', (vw, vh) => {
    const failures: string[] = [];
    for (let i = 1; i <= 20; i++) {
      const seed = (i * 2246822519 + vw) >>> 0;
      const w = new GameWorld({
        viewWidth: vw,
        viewHeight: vh,
        seedData: { seed, generatorVersion: GENERATOR_VERSION, goalId, mode: 'normal' },
      });
      playWithBot(w);
      if (w.state !== 'Cleared') failures.push(`seed ${seed}: ${w.state} at ${w.elapsed.toFixed(1)}s (${w.goal.phase})`);
      else {
        expect(w.result!.time).toBeGreaterThan(60);
        expect(w.result!.time).toBeLessThan(180);
      }
    }
    expect(failures).toEqual([]);
  });
});
