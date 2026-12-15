/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { handle, RUNS_PER_2MIN, SIGNUPS_PER_IP_PER_DAY, type Db, type DbStatement, type Env } from '../server/src/app';
import { dailyKey, dailySeedData } from '../src/meta/daily';
import { submissionFromResult, type LeaderboardResponse, type RegisterResponse, type RunSubmission, type SubmitResponse } from '../src/online/types';
import { GameWorld } from '../src/game/world';
import { GENERATOR_VERSION, type StageSeedData } from '../src/stage/types';
import { playWithBot } from './bot';

/** D1 の代わりに、Node の SQLite（メモリ上）を使う。 */
function memoryDb(): Db {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(path.join(__dirname, '../server/migrations/0001_init.sql'), 'utf8'));
  const stmt = (sql: string, params: unknown[] = []): DbStatement => ({
    bind: (...v: unknown[]) => stmt(sql, v),
    first: async <T,>() => (db.prepare(sql).get(...params) ?? null) as T | null,
    all: async <T,>() => ({ results: db.prepare(sql).all(...params) as T[] }),
    run: async () => {
      const r = db.prepare(sql).run(...params);
      return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    },
  });
  return {
    prepare: (sql: string) => stmt(sql),
    batch: async (stmts: DbStatement[]) => {
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

const NOW = new Date('2026-12-14T03:00:00Z');

async function call(env: Env, method: string, url: string, body?: unknown, token?: string, now = NOW, ip = '203.0.113.1') {
  const headers: Record<string, string> = { 'CF-Connecting-IP': ip };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await handle(new Request(`https://api.test${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, now);
  return { status: res.status, body: res.status === 204 ? null : await res.json(), headers: res.headers };
}

function botRun(seedData: StageSeedData, id: string, dailyDate: string | null = null): RunSubmission {
  const w = new GameWorld({ viewWidth: 390, viewHeight: 844, seedData });
  playWithBot(w);
  return submissionFromResult(w.result!, id, '0.1.0', dailyDate);
}

const sd = (seed: number): StageSeedData => ({ seed, generatorVersion: GENERATOR_VERSION, goalId: 'timecard', mode: 'normal' });

describe('ランキングサーバー', () => {
  let env: Env;
  beforeEach(() => {
    env = { DB: memoryDb() };
  });

  test('匿名登録：ID・合言葉・自動生成の表示名が返り、合言葉はハッシュだけ保存される', async () => {
    const r = await call(env, 'POST', '/v1/players');
    expect(r.status).toBe(201);
    const me = r.body as RegisterResponse;
    expect(me.token.startsWith(`${me.playerId}.`)).toBe(true);
    expect(me.name).toMatch(/^.+#\d{4}$/);
    const row = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(me.playerId).first<Record<string, string>>();
    expect(JSON.stringify(row)).not.toContain(me.token.split('.')[1]);
    expect((await call(env, 'GET', '/v1/me', undefined, me.token)).body).toEqual({ playerId: me.playerId, name: me.name });
    expect((await call(env, 'GET', '/v1/me', undefined, `${me.playerId}.wrongwrongwrongwrong`)).status).toBe(401);
  });

  test('同じ IP からの登録は1日に上限まで', async () => {
    for (let i = 0; i < SIGNUPS_PER_IP_PER_DAY; i++) expect((await call(env, 'POST', '/v1/players')).status).toBe(201);
    expect((await call(env, 'POST', '/v1/players')).status).toBe(429);
    expect((await call(env, 'POST', '/v1/players', undefined, undefined, NOW, '198.51.100.9')).status).toBe(201);
    // 次の日はまた登録できる
    expect((await call(env, 'POST', '/v1/players', undefined, undefined, new Date(NOW.getTime() + 86400000))).status).toBe(201);
  });

  test('記録の送信 → ランキングに載り、順位が返る。再送しても二重にならない', async () => {
    const a = (await call(env, 'POST', '/v1/players')).body as RegisterResponse;
    const b = (await call(env, 'POST', '/v1/players', undefined, undefined, NOW, '198.51.100.2')).body as RegisterResponse;
    const runA = botRun(sd(101), 'a1');
    const runB = { ...botRun(sd(202), 'b1') };

    const ra = (await call(env, 'POST', '/v1/runs', runA, a.token)).body as SubmitResponse;
    expect(ra.verdict).toBe('ok');
    expect(ra.ranks.find((r) => r.board === 'fastest:all:timecard')).toEqual({ board: 'fastest:all:timecard', rank: 1, value: runA.time });
    const rb = (await call(env, 'POST', '/v1/runs', runB, b.token)).body as SubmitResponse;
    expect(rb.verdict).toBe('ok');

    // 再送：同じ判定が返り、行は増えない
    const again = (await call(env, 'POST', '/v1/runs', runA, a.token)).body as SubmitResponse;
    expect(again.verdict).toBe('ok');
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs').first<{ n: number }>();
    expect(n?.n).toBe(2);

    const lb = (await call(env, 'GET', '/v1/leaderboard?board=fastest:all:timecard', undefined, a.token)).body as LeaderboardResponse;
    expect(lb.total).toBe(2);
    expect(lb.entries.map((e) => e.name).sort()).toEqual([a.name, b.name].sort());
    const fastest = Math.min(runA.time, runB.time);
    expect(lb.entries[0].value).toBe(fastest);
    expect(lb.entries.find((e) => e.isMe)?.name).toBe(a.name);
    expect(lb.me?.rank).toBe(runA.time <= runB.time ? 1 : 2);
  });

  test('自己ベストより遅い記録では、ランキングの値は変わらない', async () => {
    const a = (await call(env, 'POST', '/v1/players')).body as RegisterResponse;
    const run = botRun(sd(303), 'x1');
    await call(env, 'POST', '/v1/runs', run, a.token);
    await call(env, 'POST', '/v1/runs', { ...run, clientRunId: 'x2', time: run.time + 5 }, a.token);
    const lb = (await call(env, 'GET', '/v1/leaderboard?board=fastest:all:timecard')).body as LeaderboardResponse;
    expect(lb.entries[0].value).toBe(run.time);
  });

  test('おかしな記録は保留（ランキングに載らない）、拒否は保存しない', async () => {
    const a = (await call(env, 'POST', '/v1/players')).body as RegisterResponse;
    const run = botRun(sd(404), 'h1');
    const held = (await call(env, 'POST', '/v1/runs', { ...run, time: run.time / 3 }, a.token)).body as SubmitResponse;
    expect(held.verdict).toBe('held');
    expect(held.reasons).toContain('too_fast');
    const rej = (await call(env, 'POST', '/v1/runs', { ...run, clientRunId: 'h2', generatorVersion: 'old' }, a.token)).body as SubmitResponse;
    expect(rej.verdict).toBe('rejected');
    const lb = (await call(env, 'GET', '/v1/leaderboard?board=fastest:all:timecard')).body as LeaderboardResponse;
    expect(lb.total).toBe(0);
    const rows = await env.DB.prepare('SELECT verdict, reasons FROM runs').all<{ verdict: string; reasons: string }>();
    expect(rows.results).toEqual([{ verdict: 'held', reasons: 'too_fast' }]);
  });

  test('短時間に送りすぎると保留', async () => {
    const a = (await call(env, 'POST', '/v1/players')).body as RegisterResponse;
    const run = botRun(sd(505), 'r0');
    const verdicts: string[] = [];
    for (let i = 0; i <= RUNS_PER_2MIN; i++) {
      verdicts.push(((await call(env, 'POST', '/v1/runs', { ...run, clientRunId: `r${i}` }, a.token)).body as SubmitResponse).verdict);
    }
    expect(verdicts.slice(0, RUNS_PER_2MIN).every((v) => v === 'ok')).toBe(true);
    expect(verdicts[RUNS_PER_2MIN]).toBe('held');
  });

  test('デイリー：今日のボードに載る。条件違反は拒否', async () => {
    const a = (await call(env, 'POST', '/v1/players')).body as RegisterResponse;
    const date = dailyKey(NOW);
    const daily = (await call(env, 'GET', '/v1/daily')).body as { date: string; seed: number; goalId: string };
    expect(daily).toMatchObject({ date, seed: dailySeedData(date).seed, goalId: dailySeedData(date).goalId });
    const run = botRun(dailySeedData(date), 'd1', date);
    expect(((await call(env, 'POST', '/v1/runs', run, a.token)).body as SubmitResponse).verdict).toBe('ok');
    const lb = (await call(env, 'GET', `/v1/leaderboard?board=daily:${date}`)).body as LeaderboardResponse;
    expect(lb.total).toBe(1);
    const bad = (await call(env, 'POST', '/v1/runs', { ...run, clientRunId: 'd2', characterId: 'legend' }, a.token)).body as SubmitResponse;
    expect(bad.verdict).toBe('rejected');
  });

  test('自分のデータの削除：表示名・記録・ランキングがすべて消え、合言葉も使えなくなる', async () => {
    const a = (await call(env, 'POST', '/v1/players')).body as RegisterResponse;
    await call(env, 'POST', '/v1/runs', botRun(sd(606), 'del1'), a.token);
    expect(((await call(env, 'GET', '/v1/leaderboard?board=score:all')).body as LeaderboardResponse).total).toBe(1);
    expect((await call(env, 'DELETE', '/v1/players/me')).status).toBe(401);
    const del = await call(env, 'DELETE', '/v1/players/me', undefined, a.token);
    expect(del.body).toEqual({ deleted: true });
    expect(((await call(env, 'GET', '/v1/leaderboard?board=score:all')).body as LeaderboardResponse).total).toBe(0);
    for (const t of ['players', 'runs', 'bests']) {
      expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())?.n).toBe(0);
    }
    expect((await call(env, 'GET', '/v1/me', undefined, a.token)).status).toBe(401);
  });

  test('認証なしの送信・不正なボード・知らない URL・CORS', async () => {
    expect((await call(env, 'POST', '/v1/runs', {})).status).toBe(401);
    expect((await call(env, 'GET', "/v1/leaderboard?board=score:all'--")).status).toBe(400);
    expect((await call(env, 'GET', '/v1/nothing')).status).toBe(404);
    const pre = await call(env, 'OPTIONS', '/v1/runs');
    expect(pre.status).toBe(204);
    expect(pre.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    expect((await call(env, 'GET', '/v1/health')).body).toEqual({ ok: true, generatorVersion: GENERATOR_VERSION });
  });
});
