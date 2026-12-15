import type { GoalId, RouteType } from '../data/types';
import type { RunResult } from '../game/result';

/**
 * サーバーへ送る1プレイの記録（クライアント・サーバー共通）。
 * サーバーは中身を信用せず、seed からステージを作り直して整合性を確かめる（src/online/validateRun.ts）。
 */
export interface RunSubmission {
  /** 端末で作るランダムな ID（同じ記録を二重に登録しないため）。 */
  clientRunId: string;
  appVersion: string;
  generatorVersion: string;
  generatorAttempts: number;
  usedFallback: boolean;
  seed: number;
  goalId: GoalId;
  mode: 'normal' | 'daily';
  /** デイリーのとき：どの日のデイリーか（日本時間 'YYYY-MM-DD'）。 */
  dailyDate: string | null;
  characterId: string;
  cleared: boolean;
  /** 秒。 */
  time: number;
  score: number;
  kills: number;
  coins: number;
  itemsCollected: number;
  damageTaken: number;
  route: RouteType | null;
  playedAt: string;
}

export type Verdict = 'ok' | 'held' | 'rejected';

/** 送信結果の、ボードごとの順位。 */
export interface BoardRank {
  board: string;
  rank: number;
  value: number;
}

export interface SubmitResponse {
  verdict: Verdict;
  reasons: string[];
  ranks: BoardRank[];
}

export interface RegisterResponse {
  playerId: string;
  token: string;
  name: string;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  /** 最速・デイリーは秒、スコアは点。 */
  value: number;
  characterId: string | null;
  isMe: boolean;
}

export interface LeaderboardResponse {
  board: string;
  entries: LeaderboardEntry[];
  me: { rank: number; value: number } | null;
  total: number;
}

export function submissionFromResult(r: RunResult, clientRunId: string, appVersion: string, dailyDate: string | null): RunSubmission {
  return {
    clientRunId,
    appVersion,
    generatorVersion: r.generatorVersion,
    generatorAttempts: r.generatorAttempts,
    usedFallback: r.usedFallback,
    seed: r.seed,
    goalId: r.goalType as GoalId,
    mode: r.mode,
    dailyDate: r.mode === 'daily' ? dailyDate : null,
    characterId: r.characterId,
    cleared: r.cleared,
    time: Math.round(r.time * 1000) / 1000,
    score: r.score,
    kills: r.kills,
    coins: r.coins,
    itemsCollected: r.itemsCollected,
    damageTaken: r.damageTaken,
    route: (r.route as RouteType | null) ?? null,
    playedAt: r.playedAt,
  };
}
