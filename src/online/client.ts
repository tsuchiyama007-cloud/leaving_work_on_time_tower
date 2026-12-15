import type { LeaderboardResponse, RegisterResponse, RunSubmission, SubmitResponse } from './types';

/** 通信できなかった（オフライン・タイムアウト・サーバー停止）。 */
export class OfflineError extends Error {}
/** 合言葉が通らなかった（登録し直す）。 */
export class AuthError extends Error {}

export interface RankingApi {
  register(): Promise<RegisterResponse>;
  submit(token: string, sub: RunSubmission): Promise<SubmitResponse>;
  leaderboard(board: string, token?: string | null): Promise<LeaderboardResponse>;
  deleteMe(token: string): Promise<void>;
}

/** ランキングサーバーとの通信。失敗しても例外の種類で分かるようにし、ゲームは止めない。 */
export class OnlineClient implements RankingApi {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = 8000,
  ) {}

  register(): Promise<RegisterResponse> {
    return this.request<RegisterResponse>('POST', '/v1/players');
  }

  submit(token: string, sub: RunSubmission): Promise<SubmitResponse> {
    return this.request<SubmitResponse>('POST', '/v1/runs', sub, token);
  }

  leaderboard(board: string, token?: string | null): Promise<LeaderboardResponse> {
    return this.request<LeaderboardResponse>('GET', `/v1/leaderboard?board=${encodeURIComponent(board)}`, undefined, token ?? undefined);
  }

  async deleteMe(token: string): Promise<void> {
    await this.request<{ deleted: boolean }>('DELETE', '/v1/players/me', undefined, token);
  }

  private async request<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let res: Response;
    try {
      const headers: Record<string, string> = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;
      res = await fetch(this.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new OfflineError('network');
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 401) throw new AuthError('unauthorized');
    if (res.status >= 500 || res.status === 429) throw new OfflineError(`status ${res.status}`);
    if (!res.ok) throw new Error(`status ${res.status}`);
    return (await res.json()) as T;
  }
}
