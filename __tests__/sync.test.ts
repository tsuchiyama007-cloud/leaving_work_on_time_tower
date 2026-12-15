import { AuthError, OfflineError, type RankingApi } from '../src/online/client';
import { enqueueRun, flushPending } from '../src/online/sync';
import type { RunSubmission, SubmitResponse } from '../src/online/types';
import { GameWorld } from '../src/game/world';
import { createDefaultSave, migrate, PENDING_MAX } from '../src/save/saveData';
import { GENERATOR_VERSION } from '../src/stage/types';

const result = (() => {
  const w = new GameWorld({ viewWidth: 390, viewHeight: 844, seedData: { seed: 5, generatorVersion: GENERATOR_VERSION, goalId: 'timecard', mode: 'normal' } });
  for (let i = 0; i < 60 * 200 && !w.fsm.isEnded; i++) w.step(1 / 60, { moveDx: 0, holdLeft: false, holdRight: false, fire: false, ability: false });
  return w.result!;
})();

class FakeApi implements RankingApi {
  online = true;
  authOk = true;
  sent: RunSubmission[] = [];
  registered = 0;
  async register() {
    if (!this.online) throw new OfflineError('x');
    this.registered++;
    return { playerId: `player${this.registered}`, token: `player${this.registered}.secretsecretsecret`, name: '定時の新人#0001' };
  }
  async submit(_token: string, sub: RunSubmission): Promise<SubmitResponse> {
    if (!this.online) throw new OfflineError('x');
    if (!this.authOk) throw new AuthError('x');
    this.sent.push(sub);
    return { verdict: 'ok', reasons: [], ranks: [{ board: 'score:all', rank: 3, value: sub.score }] };
  }
  async deleteMe() {}
  async leaderboard() {
    return { board: 'score:all', entries: [], me: null, total: 0 };
  }
}

describe('ランキングへの送信（オフライン対応）', () => {
  test('オフラインなら送信待ちに残り、通信できたら送って外す', async () => {
    const api = new FakeApi();
    api.online = false;
    let s = enqueueRun(createDefaultSave(), result, null, '0.1.0').save;
    s = enqueueRun(s, result, null, '0.1.0').save;
    expect(s.online.pending).toHaveLength(2);
    let r = await flushPending(s, api);
    expect(r.save.online.pending).toHaveLength(2);
    expect([...r.outcomes.values()]).toEqual(['offline', 'offline']);
    expect(r.save.online.token).toBeNull();

    api.online = true;
    r = await flushPending(r.save, api);
    expect(r.save.online.token).toBe('player1.secretsecretsecret');
    expect(r.save.online.pending).toHaveLength(0);
    expect(api.sent).toHaveLength(2);
    expect([...r.outcomes.values()].every((o) => o !== 'offline' && o.verdict === 'ok')).toBe(true);
  });

  test('合言葉が無効になったら登録し直す（記録は失わない）', async () => {
    const api = new FakeApi();
    let s = (await flushPending(enqueueRun(createDefaultSave(), result, null, '0.1.0').save, api)).save;
    api.authOk = false;
    s = enqueueRun(s, result, null, '0.1.0').save;
    const r = await flushPending(s, api);
    expect(r.save.online.token).toBeNull();
    expect(r.save.online.pending).toHaveLength(1);
    api.authOk = true;
    const r2 = await flushPending(r.save, api);
    expect(api.registered).toBe(2);
    expect(r2.save.online.pending).toHaveLength(0);
  });

  test('送信待ちは最大件数まで（古いものから捨てる）', () => {
    let s = createDefaultSave();
    for (let i = 0; i < PENDING_MAX + 5; i++) s = enqueueRun(s, result, null, '0.1.0', () => i / 100).save;
    expect(s.online.pending).toHaveLength(PENDING_MAX);
  });

  test('送信待ちはセーブデータに保存され、読み直しても残る（壊れた項目は捨てる）', () => {
    const s = enqueueRun(createDefaultSave(), result, null, '0.1.0').save;
    const raw = JSON.parse(JSON.stringify(s));
    raw.online.pending.push({ clientRunId: 'bad', time: 'x' });
    const loaded = migrate(raw);
    expect(loaded.online.pending).toHaveLength(1);
    expect(loaded.online.pending[0].seed).toBe(5);
  });

  test('バージョン1のセーブデータは、進行を残したままバージョン2になる', () => {
    const v1 = { version: 1, coins: 321, characters: { unlocked: ['newbie', 'clerk'], selected: 'clerk' } };
    const d = migrate(v1);
    expect(d.version).toBe(2);
    expect(d.coins).toBe(321);
    expect(d.characters.selected).toBe('clerk');
    expect(d.online).toEqual({ playerId: null, token: null, name: null, pending: [] });
  });
});
