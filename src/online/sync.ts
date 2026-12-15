import type { RunResult } from '../game/result';
import { PENDING_MAX, type SaveData } from '../save/saveData';
import { AuthError, OfflineError, type RankingApi } from './client';
import { submissionFromResult, type SubmitResponse } from './types';

/**
 * ランキングへの送信（オフライン対応）。
 * 1. プレイが終わったら、記録を「送信待ち」としてセーブデータに入れる（通信できなくても失わない）
 * 2. 送信待ちを古い順に送る。通信できなければそこで止めて、次の機会に送り直す
 * 3. 受け付けられた・保留・対象外のどれでも、返事をもらえたものは送信待ちから外す
 * セーブデータは書き換えず、新しいものを返す。
 */
export function enqueueRun(save: SaveData, r: RunResult, dailyDate: string | null, appVersion: string, idSeed: () => number = Math.random): {
  save: SaveData;
  clientRunId: string;
} {
  const clientRunId = `${Date.now().toString(36)}${Math.floor(idSeed() * 1e12).toString(36)}`;
  const sub = submissionFromResult(r, clientRunId, appVersion, dailyDate);
  const s = clone(save);
  s.online.pending = [...s.online.pending, sub].slice(-PENDING_MAX);
  return { save: s, clientRunId };
}

/** 匿名プレイヤーとして登録されていなければ登録する。通信できなければそのまま返す。 */
export async function ensureRegistered(save: SaveData, api: RankingApi): Promise<SaveData> {
  if (save.online.token) return save;
  try {
    const r = await api.register();
    const s = clone(save);
    s.online.playerId = r.playerId;
    s.online.token = r.token;
    s.online.name = r.name;
    return s;
  } catch {
    return save;
  }
}

export type SendOutcome = SubmitResponse | 'offline';

export async function flushPending(save: SaveData, api: RankingApi): Promise<{ save: SaveData; outcomes: Map<string, SendOutcome> }> {
  const outcomes = new Map<string, SendOutcome>();
  let s = await ensureRegistered(save, api);
  if (!s.online.token) {
    for (const p of s.online.pending) outcomes.set(p.clientRunId, 'offline');
    return { save: s, outcomes };
  }
  const remaining = [...s.online.pending];
  while (remaining.length > 0) {
    const sub = remaining[0];
    try {
      const res = await api.submit(s.online.token!, sub);
      outcomes.set(sub.clientRunId, res);
      remaining.shift();
    } catch (e) {
      if (e instanceof AuthError) {
        // 合言葉が無効：登録し直す（送信待ちは残す）
        s = clone(s);
        s.online.playerId = s.online.token = s.online.name = null;
      } else if (!(e instanceof OfflineError)) {
        // 想定外の応答（形の崩れた記録など）：送り続けても通らないので外す
        remaining.shift();
        continue;
      }
      for (const p of remaining) outcomes.set(p.clientRunId, 'offline');
      break;
    }
  }
  s = clone(s);
  s.online.pending = remaining;
  return { save: s, outcomes };
}

function clone(s: SaveData): SaveData {
  return JSON.parse(JSON.stringify(s)) as SaveData;
}
