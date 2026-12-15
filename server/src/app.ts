import { boardKind, boardsForSubmission, displayValue, isValidBoard } from '../../src/online/boards';
import type { BoardRank, LeaderboardEntry, LeaderboardResponse, RegisterResponse, SubmitResponse } from '../../src/online/types';
import { validateSubmission } from '../../src/online/validateRun';
import { dailyKey, dailySeedData } from '../../src/meta/daily';
import { GENERATOR_VERSION } from '../../src/stage/types';

/**
 * ランキングサーバー本体。D1 の使う部分だけを Db として受け取るので、テストではメモリ上の SQLite に差し替えられる。
 *
 * API（すべて JSON）
 *   POST /v1/players            匿名プレイヤーを作る → { playerId, token, name }
 *   GET  /v1/me                 自分の情報（要認証）
 *   DELETE /v1/players/me       自分のデータ（表示名・記録・ランキング）をすべて削除（要認証）
 *   POST /v1/runs               1プレイの記録を送る（要認証）→ { verdict, reasons, ranks }
 *   GET  /v1/leaderboard?board= ランキング（認証があれば自分の順位も）
 *   GET  /v1/daily              今日のデイリーの条件
 *   GET  /v1/health             動作確認
 * 認証は Authorization: Bearer {playerId}.{secret}
 */

export interface DbStatement {
  bind(...values: unknown[]): DbStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes?: number; last_row_id?: number } }>;
}

export interface Db {
  prepare(sql: string): DbStatement;
  batch(statements: DbStatement[]): Promise<unknown[]>;
}

export interface Env {
  DB: Db;
  /** 登録の回数制限で使うハッシュの鍵（任意。wrangler secret で設定）。 */
  IP_SALT?: string;
  ALLOWED_ORIGIN?: string;
}

/** 1つの IP から1日に作れるプレイヤー数。 */
export const SIGNUPS_PER_IP_PER_DAY = 20;
/** 2分間に送れる記録の数（超えた分は保留）。 */
export const RUNS_PER_2MIN = 5;
const MAX_BODY = 8 * 1024;
const LEADERBOARD_LIMIT = 50;

export async function handle(req: Request, env: Env, now: Date = new Date()): Promise<Response> {
  const cors = corsHeaders(env);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  try {
    const url = new URL(req.url);
    const route = `${req.method} ${url.pathname}`;
    switch (route) {
      case 'GET /v1/health':
        return json({ ok: true, generatorVersion: GENERATOR_VERSION }, 200, cors);
      case 'GET /v1/daily': {
        const date = dailyKey(now);
        return json({ date, ...dailySeedData(date) }, 200, cors);
      }
      case 'POST /v1/players':
        return await register(req, env, now, cors);
      case 'GET /v1/me': {
        const me = await authenticate(req, env);
        if (!me) return json({ error: 'unauthorized' }, 401, cors);
        return json({ playerId: me.id, name: me.name }, 200, cors);
      }
      case 'DELETE /v1/players/me': {
        const me = await authenticate(req, env);
        if (!me) return json({ error: 'unauthorized' }, 401, cors);
        await env.DB.batch([
          env.DB.prepare('DELETE FROM bests WHERE player_id = ?').bind(me.id),
          env.DB.prepare('DELETE FROM runs WHERE player_id = ?').bind(me.id),
          env.DB.prepare('DELETE FROM players WHERE id = ?').bind(me.id),
        ]);
        return json({ deleted: true }, 200, cors);
      }
      case 'POST /v1/runs':
        return await submitRun(req, env, now, cors);
      case 'GET /v1/leaderboard':
        return await leaderboard(req, env, url, cors);
      default:
        return json({ error: 'not_found' }, 404, cors);
    }
  } catch {
    // 内部の詳細は返さない
    return json({ error: 'server_error' }, 500, cors);
  }
}

// ---------------------------------------------------------------- 匿名登録

async function register(req: Request, env: Env, now: Date, cors: HeadersInit): Promise<Response> {
  const day = dailyKey(now);
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
  const key = await sha256Hex(`${env.IP_SALT ?? 'teiji-tower'}|${day}|${ip}`);
  const limit = await env.DB.prepare('SELECT count FROM signup_limits WHERE key = ?').bind(key).first<{ count: number }>();
  if (limit && limit.count >= SIGNUPS_PER_IP_PER_DAY) return json({ error: 'too_many_signups' }, 429, cors);

  const id = randomId(16);
  const secret = randomId(32);
  const name = randomName();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM signup_limits WHERE day < ?').bind(day),
    env.DB.prepare(
      'INSERT INTO signup_limits (key, day, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET count = count + 1',
    ).bind(key, day),
    env.DB.prepare('INSERT INTO players (id, token_hash, name, created_at) VALUES (?, ?, ?, ?)').bind(
      id,
      await sha256Hex(secret),
      name,
      now.getTime(),
    ),
  ]);
  const body: RegisterResponse = { playerId: id, token: `${id}.${secret}`, name };
  return json(body, 201, cors);
}

async function authenticate(req: Request, env: Env): Promise<{ id: string; name: string } | null> {
  const h = req.headers.get('Authorization') ?? '';
  const m = /^Bearer ([A-Za-z0-9_-]{8,64})\.([A-Za-z0-9_-]{16,128})$/.exec(h);
  if (!m) return null;
  const row = await env.DB.prepare('SELECT id, name, token_hash FROM players WHERE id = ?').bind(m[1]).first<{
    id: string;
    name: string;
    token_hash: string;
  }>();
  if (!row) return null;
  if (!timingSafeEqual(row.token_hash, await sha256Hex(m[2]))) return null;
  return { id: row.id, name: row.name };
}

// ---------------------------------------------------------------- 記録の送信

async function submitRun(req: Request, env: Env, now: Date, cors: HeadersInit): Promise<Response> {
  const me = await authenticate(req, env);
  if (!me) return json({ error: 'unauthorized' }, 401, cors);
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: 'too_large' }, 413, cors);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return json({ verdict: 'rejected', reasons: ['malformed'], ranks: [] } satisfies SubmitResponse, 200, cors);
  }

  // 同じ記録が二度届いたら（再送）、前の判定を返す
  const clientRunId = typeof (raw as { clientRunId?: unknown })?.clientRunId === 'string' ? (raw as { clientRunId: string }).clientRunId : '';
  const existing = clientRunId
    ? await env.DB.prepare('SELECT verdict, reasons, payload FROM runs WHERE player_id = ? AND client_run_id = ?')
        .bind(me.id, clientRunId)
        .first<{ verdict: 'ok' | 'held'; reasons: string; payload: string }>()
    : null;
  if (existing) {
    const ranks = existing.verdict === 'ok' ? await ranksFor(env, me.id, boardsForSubmission(JSON.parse(existing.payload), now).map((b) => b.board)) : [];
    const body: SubmitResponse = { verdict: existing.verdict, reasons: existing.reasons ? existing.reasons.split(',') : [], ranks };
    return json(body, 200, cors);
  }

  const v = validateSubmission(raw, now);
  if (v.verdict === 'rejected' || !v.submission) {
    return json({ verdict: 'rejected', reasons: v.reasons, ranks: [] } satisfies SubmitResponse, 200, cors);
  }
  const sub = v.submission;
  const reasons = [...v.reasons];
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs WHERE player_id = ? AND created_at > ?')
    .bind(me.id, now.getTime() - 120_000)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= RUNS_PER_2MIN) reasons.push('too_frequent');
  const verdict = reasons.length ? 'held' : 'ok';

  const ins = await env.DB.prepare(
    `INSERT INTO runs (player_id, client_run_id, verdict, reasons, mode, goal, character, cleared, time_ms, score, seed,
       generator_version, app_version, created_at, payload)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      me.id,
      sub.clientRunId,
      verdict,
      reasons.join(','),
      sub.mode,
      sub.goalId,
      sub.characterId,
      sub.cleared ? 1 : 0,
      Math.round(sub.time * 1000),
      sub.score,
      sub.seed,
      sub.generatorVersion,
      sub.appVersion,
      now.getTime(),
      JSON.stringify(sub),
    )
    .run();

  let ranks: BoardRank[] = [];
  if (verdict === 'ok') {
    const runId = ins.meta.last_row_id ?? 0;
    const boards = boardsForSubmission(sub, now);
    await env.DB.batch(
      boards.map((b) =>
        env.DB.prepare(
          `INSERT INTO bests (board, player_id, value, run_id, character, updated_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(board, player_id) DO UPDATE SET value = excluded.value, run_id = excluded.run_id,
             character = excluded.character, updated_at = excluded.updated_at
           WHERE excluded.value < bests.value`,
        ).bind(b.board, me.id, b.value, runId, sub.characterId, now.getTime()),
      ),
    );
    ranks = await ranksFor(env, me.id, boards.map((b) => b.board));
  }
  const body: SubmitResponse = { verdict, reasons, ranks };
  return json(body, 200, cors);
}

/** 自分の順位（同じ値は同じ順位）。 */
async function ranksFor(env: Env, playerId: string, boards: string[]): Promise<BoardRank[]> {
  const out: BoardRank[] = [];
  for (const board of boards) {
    const mine = await env.DB.prepare('SELECT value FROM bests WHERE board = ? AND player_id = ?').bind(board, playerId).first<{ value: number }>();
    if (!mine) continue;
    const better = await env.DB.prepare('SELECT COUNT(*) AS n FROM bests WHERE board = ? AND value < ?').bind(board, mine.value).first<{ n: number }>();
    const kind = boardKind(board)!;
    out.push({ board, rank: (better?.n ?? 0) + 1, value: displayValue(kind, mine.value) });
  }
  return out;
}

// ---------------------------------------------------------------- ランキングの取得

async function leaderboard(req: Request, env: Env, url: URL, cors: HeadersInit): Promise<Response> {
  const board = url.searchParams.get('board') ?? '';
  if (!isValidBoard(board)) return json({ error: 'bad_board' }, 400, cors);
  const kind = boardKind(board)!;
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit')) || LEADERBOARD_LIMIT));
  const me = req.headers.get('Authorization') ? await authenticate(req, env) : null;

  const rows = await env.DB.prepare(
    `SELECT b.player_id AS playerId, b.value AS value, b.character AS character, p.name AS name
     FROM bests b JOIN players p ON p.id = b.player_id
     WHERE b.board = ? ORDER BY b.value ASC, b.updated_at ASC LIMIT ?`,
  )
    .bind(board, limit)
    .all<{ playerId: string; value: number; character: string | null; name: string }>();

  const entries: LeaderboardEntry[] = [];
  let rank = 0;
  let prev: number | null = null;
  rows.results.forEach((r, i) => {
    if (r.value !== prev) rank = i + 1;
    prev = r.value;
    entries.push({ rank, name: r.name, value: displayValue(kind, r.value), characterId: r.character, isMe: me?.id === r.playerId });
  });
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM bests WHERE board = ?').bind(board).first<{ n: number }>();
  const mine = me ? (await ranksFor(env, me.id, [board]))[0] : undefined;
  const body: LeaderboardResponse = {
    board,
    entries,
    me: mine ? { rank: mine.rank, value: mine.value } : null,
    total: total?.n ?? 0,
  };
  return json(body, 200, cors);
}

// ---------------------------------------------------------------- 小物

function corsHeaders(env: Env): HeadersInit {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function json(body: unknown, status: number, cors: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function randomId(bytes: number): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const NAME_A = ['定時の', '爆速の', '伝説の', '有給の', '無敵の', '帰宅する', '残業しない', '颯爽たる', '早帰りの', '自由な', '静かな', '朝型の'];
const NAME_B = ['新人', '事務員', '係長', '課長', '部長', '平社員', '営業', '経理', '総務', 'インターン', '派遣社員', '主任'];

/** 自動生成の表示名（例：定時の新人#4821）。個人を特定できる情報を含まない。 */
export function randomName(): string {
  const a = new Uint32Array(3);
  crypto.getRandomValues(a);
  return `${NAME_A[a[0] % NAME_A.length]}${NAME_B[a[1] % NAME_B.length]}#${String(a[2] % 10000).padStart(4, '0')}`;
}
