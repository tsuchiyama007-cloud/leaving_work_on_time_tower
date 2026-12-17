import { execFileSync } from 'child_process';
import path from 'path';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { COLLECTION } from '../src/data/collection';
import { PEOPLE } from '../src/data/people';
import { RARE_REACTIONS, REACTION_TIMING, REACTIONS, type ReactionDef } from '../src/data/reactions';
import type { GameEvent } from '../src/game/types';
import { ART } from '../src/generated/artManifest';
import { applyRunResult } from '../src/meta/progress';
import { ReactionDirector, reactionDuration } from '../src/reaction/director';
import { createDefaultSave, migrate } from '../src/save/saveData';
import { makeWorld, run, startPlaying } from './helpers';

/** 追加改修：リアクション演出の進行（重ねない・クールタイム・割り込み・素材がないとき）と、遭遇記録・図鑑。 */

const ev = (type: GameEvent['type'], id?: string): GameEvent => ({ type, x: 0, y: 0, id });
const ctx = { oniOnScreen: false };
const always = () => 0;

function def(partial: Partial<ReactionDef> & { id: string }): ReactionDef {
  return {
    person: null,
    on: 'enemyAppeared',
    chance: 1,
    image: null,
    lines: [{ text: partial.id }],
    duration: 0.5,
    pause: 0,
    priority: 1,
    cooldown: 5,
    shake: 0,
    sound: null,
    ...partial,
  };
}

describe('素材とデータ', () => {
  test('演出が使う画像は、すべて切り出し済みの素材にある', () => {
    const keys = new Set<string>();
    for (const r of REACTIONS) for (const k of [r.image, ...(r.images ?? []), r.overlay, r.background]) if (k) keys.add(k);
    for (const p of Object.values(PEOPLE)) keys.add(p.image);
    for (const r of RARE_REACTIONS) if (r.image) keys.add(r.image);
    const missing = [...keys].filter((k) => !ART[k]);
    expect(missing).toEqual([]);
  });

  test('素材の一覧（artManifest）は assets/art/ と合っている', () => {
    const out = execFileSync('node', [path.join(__dirname, '..', 'scripts', 'gen-art-manifest.js'), '--check'], { encoding: 'utf8' });
    expect(out).toMatch(/最新/);
  });

  test('中央に大きく出すのは 0.3〜0.8 秒。全体はセリフを読める長さで、長くても 2.6 秒。ゲームを止めるのは 0.8 秒以内', () => {
    for (const r of REACTIONS) {
      expect(r.duration).toBeGreaterThanOrEqual(0.3);
      expect(r.duration).toBeLessThanOrEqual(0.8);
      expect(r.pause).toBeLessThanOrEqual(0.8);
      expect(r.lines.length).toBeGreaterThan(0);
      for (const l of r.lines) {
        const d = reactionDuration(r.duration, l.text);
        // 1秒あたり 13 文字くらいで読める長さ以上（上限に当たる長いセリフを除く）
        expect(d).toBeGreaterThanOrEqual(Math.min(REACTION_TIMING.maxDuration, [...l.text].length / 13 + 0.6) - 1e-9);
        expect(d).toBeLessThanOrEqual(REACTION_TIMING.maxDuration);
      }
    }
    // 短いセリフでも 1 秒以上は出る（読む前に消えない）
    expect(reactionDuration(0.5, 'な、なにぃ！？')).toBeGreaterThanOrEqual(1.2);
  });

  test('レア演出・珍しいセリフは、すべて図鑑の「レア演出」に載っている', () => {
    const rare = new Set(RARE_REACTIONS.map((r) => r.id));
    for (const r of REACTIONS) {
      if (r.rareId) expect(rare.has(r.rareId)).toBe(true);
      for (const l of r.lines) if (l.rareId) expect(rare.has(l.rareId)).toBe(true);
    }
    for (const id of rare) expect(COLLECTION.some((c) => c.id === `rare:${id}`)).toBe(true);
    for (const p of Object.keys(PEOPLE)) expect(COLLECTION.some((c) => c.id === `person:${p}`)).toBe(true);
  });
});

describe('ReactionDirector', () => {
  test('表示中は、同じ優先度の演出を重ねない。終わってからも少し間を空ける', () => {
    const d = new ReactionDirector([def({ id: 'a', ids: ['x'] }), def({ id: 'b', ids: ['y'] })], always);
    expect(d.handle([ev('enemyAppeared', 'x')], ctx)?.def.id).toBe('a');
    expect(d.handle([ev('enemyAppeared', 'y')], ctx)).toBeNull();
    d.update(reactionDuration(0.5, 'a') + 0.01); // a が終わる
    expect(d.current).toBeNull();
    expect(d.handle([ev('enemyAppeared', 'y')], ctx)).toBeNull(); // 間隔のうち
    d.update(REACTION_TIMING.globalGap + 0.01);
    expect(d.handle([ev('enemyAppeared', 'y')], ctx)?.def.id).toBe('b');
  });

  test('同じ演出はクールタイムの間は出ない', () => {
    const d = new ReactionDirector([def({ id: 'a', cooldown: 5 })], always);
    expect(d.handle([ev('enemyAppeared')], ctx)).not.toBeNull();
    d.update(reactionDuration(0.5, 'a') + 0.01);
    d.update(REACTION_TIMING.globalGap);
    expect(d.handle([ev('enemyAppeared')], ctx)).toBeNull();
    d.update(5);
    expect(d.handle([ev('enemyAppeared')], ctx)).not.toBeNull();
  });

  test('優先度の高い演出は割り込める。優先度 3 は間隔・クールタイムを無視する', () => {
    const d = new ReactionDirector(
      [def({ id: 'low', ids: ['x'] }), def({ id: 'high', ids: ['y'], priority: 2 }), def({ id: 'must', on: 'bossDefeated', priority: 3, pause: 0.6 })],
      always,
    );
    d.handle([ev('enemyAppeared', 'x')], ctx);
    expect(d.handle([ev('enemyAppeared', 'y')], ctx)?.def.id).toBe('high');
    expect(d.handle([ev('bossDefeated')], ctx)?.def.id).toBe('must');
    expect(d.freezeLeft).toBeCloseTo(0.6);
    d.update(0.6);
    expect(d.freezeLeft).toBe(0);
  });

  test('確率で起きない演出・条件に合わない演出は出ない', () => {
    const d = new ReactionDirector([def({ id: 'a', chance: 0.3 }), def({ id: 'b', on: 'ability', when: 'oniOnScreen' })], () => 0.5);
    expect(d.handle([ev('enemyAppeared')], ctx)).toBeNull();
    expect(d.handle([ev('ability')], ctx)).toBeNull();
    expect(d.handle([ev('ability')], { oniOnScreen: true })?.def.id).toBe('b');
  });

  test('レア演出が当たったら、見た記録が残る。セリフの抽選は重みどおり', () => {
    const d = new ReactionDirector(
      [def({ id: 'rare', chance: 0.05, rareId: 'r1' }), def({ id: 'normal', lines: [{ text: 'よく出る', weight: 9 }, { text: 'まれ', weight: 1, rareId: 'r2' }] })],
      () => 0.01,
    );
    expect(d.handle([ev('enemyAppeared')], ctx)?.def.id).toBe('rare');
    expect([...d.seenRare]).toEqual(['r1']);
    let n = 0;
    const seq = [0.99, 0.5, 0.99]; // レアは外れ、通常は当たり、セリフは最後（まれ）
    const d2 = new ReactionDirector(
      [def({ id: 'rare', chance: 0.05, rareId: 'r1' }), def({ id: 'normal', lines: [{ text: 'よく出る', weight: 9 }, { text: 'まれ', weight: 1, rareId: 'r2' }] })],
      () => seq[n++] ?? 0,
    );
    expect(d2.handle([ev('enemyAppeared')], ctx)?.text).toBe('まれ');
    expect([...d2.seenRare]).toEqual(['r2']);
  });

  test('画像が素材にない演出でも、止まらずにセリフだけで出る', () => {
    const d = new ReactionDirector([def({ id: 'a', image: 'Characters/Nobody/missing' })], always);
    const r = d.handle([ev('enemyAppeared')], ctx);
    expect(r?.image).toBe('Characters/Nobody/missing');
    expect(ART[r!.image!]).toBeUndefined();
    expect(r?.text).toBe('a');
  });

  test('実際のゲームの出来事から演出が選ばれる（鬼上司の登場・撃破）', () => {
    const d = new ReactionDirector(REACTIONS, always);
    const w = makeWorld([{ at: 20, kind: 'enemy', id: 'oniBoss', x: 180 }], 3000);
    startPlaying(w);
    const shown: string[] = [];
    for (let i = 0; i < 60 * 12 && !w.fsm.isEnded; i++) {
      w.step(1 / 60, { moveDx: 0, holdLeft: false, holdRight: false, fire: true, ability: false });
      w.health.hp = w.health.maxHp;
      d.update(1 / 60);
      const r = d.handle(w.events, { oniOnScreen: true });
      if (r) shown.push(r.def.id);
    }
    expect(shown[0]).toBe('boss-angry');
    expect(shown).toContain('boss-crying');
  });
});

describe('遭遇記録・実績・図鑑', () => {
  test('プレイの記録が人物ごとに積み上がり、実績が解除される。レア演出は図鑑に登録される', () => {
    const w = makeWorld([], 300);
    startPlaying(w);
    run(w, 1);
    // 1プレイの結果を作る（記録は直接入れる）
    const base = { ...w, result: null };
    void base;
    let save = createDefaultSave();
    const result = {
      cleared: true,
      time: 100,
      score: 1000,
      kills: 1,
      obstaclesDestroyed: 0,
      itemsCollected: 0,
      coins: 0,
      damageTaken: 0,
      characterId: 'newbie',
      goalType: 'timecard',
      route: 'safe',
      seed: 1,
      generatorVersion: 'gen-3.0',
      usedFallback: false,
      generatorAttempts: 1,
      mode: 'normal' as const,
      upgrades: [],
      playedAt: '2026-12-16T00:00:00.000Z',
      reactionsSeen: ['rare-chicken'],
      stats: {
        shotsFired: 10,
        hpLeft: 3,
        defeated: { lastTrainBoss: 1 },
        destroyed: {},
        abilityKills: 0,
        abilityUses: 0,
        encountered: ['person:boss', 'person:exhaustedBoss', 'enemy:lastTrainBoss'],
        progress: 1,
        charEvents: { 'boss.yell': 6, 'coworker.betray': 1, 'exhaustedBoss.defeat': 1, 'manager.dodge': 1, 'unknown.key': 3 },
      },
    };
    let r = applyRunResult(save, result);
    save = r.save;
    expect(save.encounters['boss.yell']).toBe(6);
    expect(save.encounters['unknown.key']).toBeUndefined();
    expect(r.reward.newAchievements).toEqual(expect.arrayContaining(['coworkerBetrayed', 'lastTrainDown', 'managerDodge']));
    expect(r.reward.newAchievements).not.toContain('bossYelled10');
    expect(r.reward.newCollection).toEqual(expect.arrayContaining(['person:boss', 'person:exhaustedBoss', 'rare:rare-chicken']));
    r = applyRunResult(save, { ...result, reactionsSeen: [] });
    expect(r.save.encounters['boss.yell']).toBe(12);
    expect(r.reward.newAchievements).toContain('bossYelled10');
    // 保存して読み直しても残る
    const reloaded = migrate(JSON.parse(JSON.stringify(r.save)));
    expect(reloaded.encounters['boss.yell']).toBe(12);
    expect(reloaded.collection['rare:rare-chicken']).toBeTruthy();
    for (const id of ['bossYelled10', 'managerDodge', 'coworkerBetrayed', 'clientCalls10', 'lastTrainDown', 'presidentDown']) {
      expect(ACHIEVEMENTS.some((a) => a.id === id)).toBe(true);
    }
  });

  test('古いセーブデータ（遭遇記録なし）も読める', () => {
    const old = JSON.parse(JSON.stringify(createDefaultSave()));
    delete old.encounters;
    expect(migrate(old).encounters).toEqual({});
    expect(migrate({ ...old, encounters: { 'boss.yell': -3, 'client.call': 'x', 'manager.dodge': 2 } }).encounters).toEqual({ 'manager.dodge': 2 });
  });
});
