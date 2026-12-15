import { createDefaultSave, migrate, sanitize, SAVE_VERSION } from '../src/save/saveData';
import { BACKUP_KEY, CORRUPT_KEY, MemoryStorage, SAVE_KEY, SaveManager } from '../src/save/saveManager';

describe('セーブデータ', () => {
  test('初回は初期状態（新人社員・称号「期待の新人」・コイン 0）で始まる', async () => {
    const m = new SaveManager(new MemoryStorage());
    const { data, status } = await m.load();
    expect(status).toBe('new');
    expect(data.version).toBe(SAVE_VERSION);
    expect(data.coins).toBe(0);
    expect(data.characters).toEqual({ unlocked: ['newbie'], selected: 'newbie' });
    expect(data.titles.selected).toBe('newcomer');
  });

  test('保存して読み直すと同じ内容になる', async () => {
    const storage = new MemoryStorage();
    const m = new SaveManager(storage);
    const d = createDefaultSave();
    d.coins = 123;
    d.collection['enemy:salesman'] = '2026-12-14T00:00:00.000Z';
    await m.save(d);
    const { data, status } = await new SaveManager(storage).load();
    expect(status).toBe('loaded');
    expect(data).toEqual(d);
  });

  test('本体が壊れていたら、退避してから1つ前のバックアップで起動する', async () => {
    const storage = new MemoryStorage();
    const m = new SaveManager(storage);
    const a = createDefaultSave();
    a.coins = 10;
    await m.save(a);
    const b = { ...a, coins: 20 };
    await m.save(b); // この時点でバックアップは coins 10
    expect(JSON.parse(storage.map.get(BACKUP_KEY)!).coins).toBe(10);
    storage.map.set(SAVE_KEY, '{"coins": 3'); // 書き込み途中で壊れた
    const { data, status } = await new SaveManager(storage).load();
    expect(status).toBe('recovered');
    expect(data.coins).toBe(10);
    expect(storage.map.get(CORRUPT_KEY)).toBe('{"coins": 3');
  });

  test('本体もバックアップも壊れていても、起動できる（初期状態）', async () => {
    const storage = new MemoryStorage();
    storage.map.set(SAVE_KEY, 'こわれた');
    storage.map.set(BACKUP_KEY, '[1,2,3]');
    const { data, status } = await new SaveManager(storage).load();
    expect(status).toBe('reset');
    expect(data).toEqual(createDefaultSave());
  });

  test('保存先が例外を出しても、読み込み・保存で止まらない', async () => {
    const broken = {
      getItem: async () => {
        throw new Error('disk error');
      },
      setItem: async () => {
        throw new Error('disk error');
      },
      removeItem: async () => {},
    };
    const m = new SaveManager(broken);
    await expect(m.load()).resolves.toMatchObject({ status: 'new' });
    await expect(m.save(createDefaultSave())).resolves.toBeUndefined();
  });

  test('一部の項目だけおかしくても、ほかの進行は残す', () => {
    const d = sanitize({
      version: 1,
      coins: -5, // 負の数は不正 → 0
      exp: 250,
      characters: { unlocked: ['clerk', 'ghost'], selected: 'ghost' }, // 存在しないキャラは除く
      skins: { owned: ['clerk-cardigan'], selected: { clerk: 'clerk-cardigan', newbie: 'clerk-cardigan' } },
      titles: { unlocked: ['teiji'], selected: 'unknown' },
      collection: { 'enemy:salesman': '2026-12-01', 'enemy:dragon': '2026-12-01' },
      bestTimes: { timecard: 95.2, helicopter: 'fast' },
      stats: { plays: 'many', kills: 40 },
      daily: { date: 'yesterday', bestTime: 100 },
    });
    expect(d.coins).toBe(0);
    expect(d.exp).toBe(250);
    expect(d.characters.unlocked).toEqual(['newbie', 'clerk']);
    expect(d.characters.selected).toBe('newbie');
    expect(d.skins.selected).toEqual({ clerk: 'clerk-cardigan' });
    expect(d.titles.unlocked).toEqual(['newcomer', 'teiji']);
    expect(d.titles.selected).toBe('newcomer');
    expect(Object.keys(d.collection)).toEqual(['enemy:salesman']);
    expect(d.bestTimes).toEqual({ timecard: 95.2 });
    expect(d.stats.plays).toBe(0);
    expect(d.stats.kills).toBe(40);
    expect(d.daily.date).toBe('');
  });

  test('バージョン番号のない古いデータも読める（今の形に直す）', () => {
    const d = migrate({ coins: 50 });
    expect(d.version).toBe(SAVE_VERSION);
    expect(d.coins).toBe(50);
    expect(d.characters.selected).toBe('newbie');
  });
});
