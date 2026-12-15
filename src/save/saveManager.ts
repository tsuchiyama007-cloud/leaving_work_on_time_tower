import { createDefaultSave, migrate, type SaveData } from './saveData';

/** 保存先（端末では AsyncStorage、テストではメモリ）。 */
export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type LoadStatus =
  | 'new' //       初めての起動
  | 'loaded' //    正常に読み込めた
  | 'recovered' // 本体が壊れていたので、1つ前のバックアップから戻した
  | 'reset'; //    本体もバックアップも読めなかったので、初期状態から始める

export const SAVE_KEY = 'teiji-tower/save';
export const BACKUP_KEY = 'teiji-tower/save.backup';
export const CORRUPT_KEY = 'teiji-tower/save.corrupt';

/**
 * ローカル保存（SaveManager）。
 * - 書き込む前に、今の正常なデータをバックアップに写す（書き込み途中で落ちても1つ前に戻れる）。
 * - 読めないデータは消さずに CORRUPT_KEY に退避してから、バックアップか初期状態で起動する。
 * - 書き込みは順番に行う（同時に呼ばれても前後しない）。
 */
export class SaveManager {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly storage: StorageAdapter) {}

  async load(): Promise<{ data: SaveData; status: LoadStatus }> {
    const main = await this.safeGet(SAVE_KEY);
    if (main === null) {
      const backup = await this.safeGet(BACKUP_KEY);
      const fromBackup = backup !== null ? tryParse(backup) : null;
      if (fromBackup) return { data: fromBackup, status: 'recovered' };
      return { data: createDefaultSave(), status: 'new' };
    }
    const parsed = tryParse(main);
    if (parsed) return { data: parsed, status: 'loaded' };

    // 本体が壊れている：退避してから、バックアップを試す
    await this.safeSet(CORRUPT_KEY, main);
    const backup = await this.safeGet(BACKUP_KEY);
    const fromBackup = backup !== null ? tryParse(backup) : null;
    if (fromBackup) {
      await this.safeSet(SAVE_KEY, JSON.stringify(fromBackup));
      return { data: fromBackup, status: 'recovered' };
    }
    const fresh = createDefaultSave();
    await this.safeSet(SAVE_KEY, JSON.stringify(fresh));
    return { data: fresh, status: 'reset' };
  }

  save(data: SaveData): Promise<void> {
    const json = JSON.stringify(data);
    this.queue = this.queue.then(async () => {
      const current = await this.safeGet(SAVE_KEY);
      if (current !== null && tryParse(current)) await this.safeSet(BACKUP_KEY, current);
      await this.safeSet(SAVE_KEY, json);
    });
    return this.queue;
  }

  /** すべての進行を消す（テスト・将来の「データ削除」用）。 */
  async clear(): Promise<void> {
    await this.queue;
    await this.storage.removeItem(SAVE_KEY).catch(() => {});
    await this.storage.removeItem(BACKUP_KEY).catch(() => {});
  }

  private async safeGet(key: string): Promise<string | null> {
    try {
      return await this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  private async safeSet(key: string, value: string): Promise<void> {
    try {
      await this.storage.setItem(key, value);
    } catch {
      // 保存できなくてもゲームは続ける（次の保存で再度試す）
    }
  }
}

function tryParse(json: string): SaveData | null {
  try {
    const raw = JSON.parse(json);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    return migrate(raw);
  } catch {
    return null;
  }
}

/** テスト用：メモリに保存する。 */
export class MemoryStorage implements StorageAdapter {
  readonly map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.map.delete(key);
  }
}
