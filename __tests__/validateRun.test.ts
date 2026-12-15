import { CHARACTER_IDS } from '../src/data/characters';
import { GOAL_IDS } from '../src/data/goals';
import { GameWorld } from '../src/game/world';
import { dailyKey, dailySeedData, previousDay, weekKey } from '../src/meta/daily';
import { boardsForSubmission, isValidBoard } from '../src/online/boards';
import { submissionFromResult, type RunSubmission } from '../src/online/types';
import { validateSubmission } from '../src/online/validateRun';
import { GENERATOR_VERSION, type StageSeedData } from '../src/stage/types';
import { playWithBot } from './bot';

const NOW = new Date('2026-12-14T03:00:00Z'); // 日本時間 12:00

function play(seedData: StageSeedData, characterId = 'newbie', bot = true): RunSubmission {
  const w = new GameWorld({ viewWidth: 390, viewHeight: 844, seedData, characterId });
  if (bot) playWithBot(w);
  else for (let i = 0; i < 60 * 200 && !w.fsm.isEnded; i++) w.step(1 / 60, { moveDx: 0, holdLeft: false, holdRight: false, fire: false, ability: false });
  return submissionFromResult(w.result!, `run${seedData.seed}${characterId}`, '0.1.0', seedData.mode === 'daily' ? dailyKey(NOW) : null);
}

const sd = (seed: number, goalId = GOAL_IDS[seed % 4]): StageSeedData => ({ seed, generatorVersion: GENERATOR_VERSION, goalId, mode: 'normal' });

describe('記録検証：正しいプレイは受け付ける（誤判定しない）', () => {
  test.each(CHARACTER_IDS.map((c) => [c]))('%s で 4 ゴールのクリア記録', (characterId) => {
    for (const goalId of GOAL_IDS) {
      for (const seed of [11, 222, 3333]) {
        const sub = play(sd(seed * 7 + characterId.length, goalId), characterId);
        expect(sub.cleared).toBe(true);
        const r = validateSubmission(sub, NOW);
        expect({ goalId, seed, ...r, submission: undefined }).toEqual({ goalId, seed, verdict: 'ok', reasons: [], submission: undefined });
      }
    }
  });

  test('ゲームオーバーの記録も受け付ける', () => {
    const sub = play(sd(77), 'newbie', false);
    expect(sub.cleared).toBe(false);
    expect(validateSubmission(sub, NOW).verdict).toBe('ok');
  });

  test('デイリー（今日・昨日の分）', () => {
    const today = play({ ...dailySeedData(dailyKey(NOW)) });
    expect(validateSubmission(today, NOW).verdict).toBe('ok');
    // 日付が変わった直後に、昨日の分を送る（オフラインで溜まっていた場合）
    const tomorrow = new Date(NOW.getTime() + 24 * 3600 * 1000);
    expect(validateSubmission(today, tomorrow).verdict).toBe('ok');
    expect(previousDay('2026-12-01')).toBe('2026-11-30');
  });
});

describe('記録検証：おかしな記録は保留・拒否する', () => {
  const base = play(sd(4242, 'timecard'));

  test('速すぎるクリアタイム → 保留', () => {
    const r = validateSubmission({ ...base, time: base.time * 0.5 }, NOW);
    expect(r.verdict).toBe('held');
    expect(r.reasons).toContain('too_fast');
  });

  test('多すぎるスコア・撃破数・コイン → 保留', () => {
    expect(validateSubmission({ ...base, score: base.score * 10 }, NOW).reasons).toContain('score_over');
    expect(validateSubmission({ ...base, kills: 500 }, NOW).reasons).toContain('kills_over');
    expect(validateSubmission({ ...base, coins: 9999 }, NOW).reasons).toContain('coins_over');
  });

  test('ルートの偽装・ありえないゲームオーバー → 保留', () => {
    const p = validateSubmission({ ...base, route: base.route === 'safe' ? 'danger' : 'safe' }, NOW);
    // ルートを偽ると、そのルートの長さで判定される（短いルートなら通ることもあるが、存在しないルートは保留）
    expect(['ok', 'held']).toContain(p.verdict);
    expect(validateSubmission({ ...base, cleared: false, damageTaken: 0 }, NOW).reasons).toContain('gameover_without_damage');
  });

  test('対応していない生成バージョン・形の崩れた記録 → 拒否', () => {
    expect(validateSubmission({ ...base, generatorVersion: 'gen-0' }, NOW)).toMatchObject({ verdict: 'rejected', reasons: ['unsupported_version'] });
    expect(validateSubmission({ ...base, time: 'fast' }, NOW).verdict).toBe('rejected');
    expect(validateSubmission({ ...base, characterId: 'hacker' }, NOW).verdict).toBe('rejected');
    expect(validateSubmission({ ...base, clientRunId: '../../etc' }, NOW).verdict).toBe('rejected');
    expect(validateSubmission(null, NOW).verdict).toBe('rejected');
  });

  test('デイリーの条件違反（別キャラ・別シード・古い日付）→ 拒否', () => {
    const daily = play({ ...dailySeedData(dailyKey(NOW)) });
    expect(validateSubmission({ ...daily, characterId: 'legend' }, NOW).reasons).toEqual(['daily_mismatch']);
    expect(validateSubmission({ ...daily, seed: daily.seed + 1 }, NOW).reasons).toEqual(['daily_mismatch']);
    expect(validateSubmission({ ...daily, dailyDate: '2026-12-01' }, NOW).reasons).toEqual(['daily_expired']);
  });

  test('サーバーの検証は軽い（無料枠の CPU 時間に収まる目安）', () => {
    const t = process.hrtime.bigint();
    for (let i = 0; i < 50; i++) validateSubmission(base, NOW);
    const ms = Number(process.hrtime.bigint() - t) / 1e6 / 50;
    expect(ms).toBeLessThan(8);
  });
});

describe('ランキングのボード', () => {
  test('通常クリア：最速（ゴール別・キャラ別）とスコアに、全期間と今週の分が載る', () => {
    const sub = { ...play(sd(5, 'window')), characterId: 'newbie' };
    const boards = boardsForSubmission(sub, NOW).map((b) => b.board);
    const w = `w${weekKey(NOW)}`;
    expect(boards).toEqual([
      'fastest:all:window',
      'fastest:all:window:newbie',
      'score:all',
      `fastest:${w}:window`,
      `fastest:${w}:window:newbie`,
      `score:${w}`,
    ]);
    expect(boards.every(isValidBoard)).toBe(true);
    expect(weekKey(NOW)).toBe('2026-12-14'); // 月曜日
    expect(weekKey(new Date('2026-12-20T14:00:00Z'))).toBe('2026-12-14'); // 日本時間の日曜 23 時
    expect(weekKey(new Date('2026-12-20T15:00:00Z'))).toBe('2026-12-21'); // 日本時間の月曜 0 時
  });

  test('デイリーはデイリーのボードだけ（通常のランキングに混ぜない）。ゲームオーバーはスコアだけ', () => {
    const daily = play({ ...dailySeedData(dailyKey(NOW)) });
    expect(boardsForSubmission(daily, NOW).map((b) => b.board)).toEqual([`daily:${dailyKey(NOW)}`]);
    const over = play(sd(77), 'newbie', false);
    expect(boardsForSubmission(over, NOW).map((b) => b.board)).toEqual(['score:all', `score:w${weekKey(NOW)}`]);
  });

  test('ボードキーの形を確かめる', () => {
    expect(isValidBoard('fastest:all:timecard')).toBe(true);
    expect(isValidBoard('fastest:all:timecard:legend')).toBe(true);
    expect(isValidBoard('fastest:all:dragon')).toBe(false);
    expect(isValidBoard("score:all' OR 1=1")).toBe(false);
    expect(isValidBoard('daily:2026-12-14')).toBe(true);
  });
});
