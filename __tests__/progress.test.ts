import { CHARACTERS } from '../src/data/characters';
import type { RunResult } from '../src/game/result';
import { dailyKey, dailySeedData } from '../src/meta/daily';
import {
  applyRunResult,
  buySkin,
  CLEAR_COINS,
  expForLevel,
  levelForExp,
  rollDaily,
  selectCharacter,
  selectTitle,
  unlockCharacter,
} from '../src/meta/progress';
import { createDefaultSave } from '../src/save/saveData';
import { generateStage } from '../src/stage/generator';

function result(partial: Partial<RunResult> = {}, stats: Partial<RunResult['stats']> = {}): RunResult {
  return {
    cleared: true,
    time: 100,
    score: 1000,
    kills: 10,
    obstaclesDestroyed: 5,
    itemsCollected: 3,
    coins: 12,
    damageTaken: 1,
    characterId: 'newbie',
    goalType: 'timecard',
    route: 'safe',
    seed: 1,
    generatorVersion: 'gen-2.1',
    usedFallback: false,
    generatorAttempts: 1,
    mode: 'normal',
    upgrades: [],
    playedAt: '2026-12-14T00:00:00.000Z',
    ...partial,
    stats: {
      shotsFired: 100,
      hpLeft: 2,
      defeated: { salesman: 10 },
      destroyed: { paperPileSmall: 5 },
      abilityKills: 0,
      abilityUses: 1,
      encountered: ['enemy:salesman', 'obstacle:paperPileSmall', 'goal:timecard'],
      progress: 1,
      charEvents: {},
      ...stats,
    },
  };
}

describe('報酬・経験値', () => {
  test('クリア：拾ったコイン＋撃破＋クリア報酬が入り、経験値・図鑑・初クリア実績も付く', () => {
    const { save, reward } = applyRunResult(createDefaultSave(), result());
    expect(reward.coinsPicked).toBe(12);
    expect(reward.coinsFromKills).toBe(10);
    expect(reward.coinsFromClear).toBe(CLEAR_COINS);
    expect(reward.newAchievements).toContain('firstClear');
    expect(reward.newTitles).toContain('teiji');
    expect(reward.newCollection).toEqual(['enemy:salesman', 'obstacle:paperPileSmall', 'goal:timecard']);
    expect(save.coins).toBe(reward.totalCoins);
    expect(save.exp).toBe(reward.exp);
    expect(save.stats.plays).toBe(1);
    expect(save.goalsCleared).toEqual(['timecard']);
    expect(save.bestTimes.timecard).toBe(100);
    expect(save.runHistory).toHaveLength(1);
  });

  test('ゲームオーバーでも、取得済みコイン・経験値・図鑑・実績の進行は残る。クリア報酬は付かない', () => {
    const { save, reward } = applyRunResult(
      createDefaultSave(),
      result({ cleared: false, coins: 7, kills: 4 }, { progress: 0.5, defeated: { oniBoss: 2 }, encountered: ['enemy:oniBoss'] }),
    );
    expect(reward.coinsFromClear).toBe(0);
    expect(save.coins).toBe(7 + 4);
    expect(save.exp).toBeGreaterThan(0);
    expect(save.collection['enemy:oniBoss']).toBeDefined();
    expect(save.stats.oniDefeated).toBe(2);
    expect(save.goalsCleared).toEqual([]);
    expect(save.bestTimes.timecard).toBeUndefined();
    expect(reward.newAchievements).not.toContain('firstClear');
  });

  test('図鑑は一度登録したら二重に登録しない', () => {
    const first = applyRunResult(createDefaultSave(), result()).save;
    const { reward } = applyRunResult(first, result());
    expect(reward.newCollection).toEqual([]);
  });

  test('自己ベストはゴールごと。遅ければ更新しない', () => {
    let s = applyRunResult(createDefaultSave(), result({ time: 100 })).save;
    let r = applyRunResult(s, result({ time: 110 }));
    expect(r.reward.isNewBest).toBe(false);
    expect(r.reward.previousBest).toBe(100);
    s = r.save;
    r = applyRunResult(s, result({ time: 90 }));
    expect(r.reward.isNewBest).toBe(true);
    expect(r.save.bestTimes.timecard).toBe(90);
    r = applyRunResult(r.save, result({ time: 150, goalType: 'window' }));
    expect(r.reward.isNewBest).toBe(true);
  });

  test('社員レベル：経験値で上がり、上がるとコインがもらえる', () => {
    expect(levelForExp(0)).toBe(1);
    expect(levelForExp(99)).toBe(1);
    expect(levelForExp(100)).toBe(2);
    expect(levelForExp(expForLevel(10))).toBe(10);
    const s = createDefaultSave();
    s.exp = 90;
    const { reward } = applyRunResult(s, result());
    expect(reward.levelAfter).toBeGreaterThan(reward.levelBefore);
    expect(reward.coinsFromLevelUp).toBe((reward.levelAfter - reward.levelBefore) * 50);
  });
});

describe('実績（GAME_SPEC 13.3）', () => {
  const met = (r: RunResult, base = createDefaultSave()) => applyRunResult(base, r).reward.newAchievements;

  test('攻撃せずにクリア・ノーダメージ・HP1・アイテムなし', () => {
    expect(met(result({}, { shotsFired: 0 }))).toContain('noAttackClear');
    expect(met(result({ damageTaken: 0 }))).toContain('noDamageClear');
    expect(met(result({}, { hpLeft: 1 }))).toContain('oneHpClear');
    expect(met(result({ itemsCollected: 0 }))).toContain('noItemClear');
    // ゲームオーバーでは付かない
    expect(met(result({ cleared: false, damageTaken: 0 }, { shotsFired: 0 }))).toEqual([]);
  });

  test('累計で達成する実績（上司・書類・能力）', () => {
    let s = createDefaultSave();
    s = applyRunResult(s, result({ cleared: false }, { defeated: { oniBoss: 6 }, destroyed: { paperRain: 60 }, abilityKills: 12 })).save;
    const r = applyRunResult(s, result({ cleared: false }, { defeated: { oniBoss: 4 }, destroyed: { paperPileSmall: 40 }, abilityKills: 8 }));
    expect(r.reward.newAchievements).toEqual(expect.arrayContaining(['oniHunter', 'paperShredder', 'abilityMaster']));
  });

  test('すべてのゴール方式を達成すると「全ゴール制覇」→ 伝説の定時退社マンの条件を満たす', () => {
    let s = createDefaultSave();
    for (const g of ['helicopter', 'timecard', 'president']) s = applyRunResult(s, result({ goalType: g })).save;
    expect(s.achievements.allGoals).toBeUndefined();
    const r = applyRunResult(s, result({ goalType: 'window' }));
    expect(r.reward.newAchievements).toContain('allGoals');
    expect(r.save.titles.unlocked).toContain('escapeArtist');
  });

  test('実績は一度だけ（報酬も一度だけ）', () => {
    const s = applyRunResult(createDefaultSave(), result()).save;
    expect(applyRunResult(s, result()).reward.newAchievements).not.toContain('firstClear');
  });
});

describe('キャラクター・スキン・称号', () => {
  test('コインで解放でき、足りなければ解放できない', () => {
    const s = createDefaultSave();
    expect(unlockCharacter(s, 'clerk')).toEqual({ ok: false, reason: 'コインが足りません' });
    s.coins = CHARACTERS.clerk.price + 5;
    const r = unlockCharacter(s, 'clerk');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.save.coins).toBe(5);
      expect(r.save.characters.unlocked).toContain('clerk');
      expect(r.save.characters.selected).toBe('clerk');
      expect(unlockCharacter(r.save, 'clerk').ok).toBe(false);
    }
    // 元のデータは書き換えない
    expect(s.characters.unlocked).toEqual(['newbie']);
  });

  test('伝説の定時退社マンは、実績「全ゴール制覇」がないとコインがあっても解放できない', () => {
    const s = createDefaultSave();
    s.coins = 99999;
    expect(unlockCharacter(s, 'legend')).toEqual({ ok: false, reason: '解放の条件を満たしていません' });
    s.achievements.allGoals = '2026-12-14';
    expect(unlockCharacter(s, 'legend').ok).toBe(true);
  });

  test('解放していないキャラは選べない。スキンはキャラ解放後に買える', () => {
    const s = createDefaultSave();
    s.coins = 1000;
    expect(selectCharacter(s, 'manager').ok).toBe(false);
    expect(buySkin(s, 'manager-golf')).toEqual({ ok: false, reason: '先にキャラクターを解放してください' });
    const r = buySkin(s, 'newbie-gray');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.save.skins.selected.newbie).toBe('newbie-gray');
  });

  test('称号は解放したものだけ選べる', () => {
    const s = createDefaultSave();
    expect(selectTitle(s, 'teiji').ok).toBe(false);
    const after = applyRunResult(s, result()).save;
    expect(selectTitle(after, 'teiji').ok).toBe(true);
  });
});

describe('デイリーチャレンジ', () => {
  test('日本時間の日付で切り替わる', () => {
    expect(dailyKey(new Date('2026-12-14T14:59:59Z'))).toBe('2026-12-14');
    expect(dailyKey(new Date('2026-12-14T15:00:00Z'))).toBe('2026-12-15');
  });

  test('同じ日なら誰でも同じステージ・同じゴール。日が違えば変わる', () => {
    const a = dailySeedData('2026-12-14');
    expect(a).toEqual(dailySeedData('2026-12-14'));
    expect(a.mode).toBe('daily');
    expect(generateStage(a)).toEqual(generateStage(dailySeedData('2026-12-14')));
    const seeds = new Set(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'].map((d) => dailySeedData(d).seed));
    expect(seeds.size).toBe(4);
  });

  test('デイリーの記録は日ごと。日付が変わるとリセットされる', () => {
    let s = rollDaily(createDefaultSave(), '2026-12-14');
    const r = applyRunResult(s, result({ mode: 'daily', time: 95 }));
    expect(r.reward.newAchievements).toContain('dailyClear');
    expect(r.save.daily).toEqual({ date: '2026-12-14', bestTime: 95, plays: 1, cleared: true });
    // デイリーの記録は通常プレイの自己ベストに混ぜない
    expect(r.save.bestTimes.timecard).toBeUndefined();
    s = rollDaily(r.save, '2026-12-15');
    expect(s.daily).toEqual({ date: '2026-12-15', bestTime: null, plays: 0, cleared: false });
  });
});
