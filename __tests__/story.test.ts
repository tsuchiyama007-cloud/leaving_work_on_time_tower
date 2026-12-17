import fs from 'fs';
import path from 'path';
import SCRIPT from '../src/data/story.json';
import { TUTORIAL } from '../src/data/tutorial';
import TIMELINE from '../src/generated/storyTimeline.json';
import { ART } from '../src/generated/artManifest';

/** あらすじ＆チュートリアル：台本・音声・時刻表・素材がそろっているか。 */
const root = path.join(__dirname, '..');

test('あらすじは 30 秒前後で、台本の順に場面が並び、すき間なく続く', () => {
  expect(TIMELINE.storyDuration).toBeGreaterThan(25);
  expect(TIMELINE.storyDuration).toBeLessThan(38);
  expect(TIMELINE.story.map((s) => s.id)).toEqual(SCRIPT.story.map((s) => s.id));
  TIMELINE.story.forEach((s, i) => {
    expect(s.text).toBe(SCRIPT.story[i].text);
    expect(s.end).toBeGreaterThan(s.start + 1);
    if (i > 0) expect(s.start).toBeCloseTo(TIMELINE.story[i - 1].end, 5);
  });
});

test('音声ファイルがそろっている（あらすじ・チュートリアルの BGM・各ページのナレーション）', () => {
  const files = ['story.mp3', 'tutorial_bgm.mp3', ...TUTORIAL.map((p) => `tutorial_${p.id}.mp3`)];
  for (const f of files) expect(fs.statSync(path.join(root, 'assets', 'story', f)).size).toBeGreaterThan(10_000);
});

test('チュートリアルの各ページに、ナレーションと素材がある', () => {
  expect(TUTORIAL.map((p) => p.id)).toEqual(SCRIPT.tutorial.map((p) => p.id));
  for (const p of TUTORIAL) {
    expect(TIMELINE.tutorial.find((n) => n.id === p.id)?.text).toBe(SCRIPT.tutorial.find((n) => n.id === p.id)?.text);
    for (const img of [p.background, p.looming, p.peeker, ...p.rows.map((r) => r.image)]) if (img) expect(ART[img]).toBeDefined();
    expect(p.rows.length).toBeGreaterThan(0);
    for (const r of p.rows) expect(r.name).toBeTruthy();
  }
});

test('敵・障害物・アイテムの説明には、プレイ中の見た目が添えてあり、どれも実在するデータを指している', () => {
  const { ENEMIES } = require('../src/data/enemies');
  const { OBSTACLES } = require('../src/data/obstacles');
  const { ITEMS } = require('../src/data/items');
  const { drawPreview, previewSize } = require('../src/render/draw');
  const table: Record<string, Record<string, unknown>> = { enemy: ENEMIES, obstacle: OBSTACLES, item: ITEMS };
  for (const id of ['enemies', 'obstacles', 'items'] as const) {
    const page = TUTORIAL.find((p) => p.id === id)!;
    const rows = page.rows.filter((r) => r.name !== '予告');
    expect(rows.every((r) => r.sprite)).toBe(true);
  }
  // 見本を描くと、範囲の中に何かしら描かれる（エラーにならない）
  for (const p of TUTORIAL) {
    for (const r of p.rows) {
      if (!r.sprite) continue;
      expect(table[r.sprite.kind][r.sprite.id]).toBeDefined();
      const { w, h } = previewSize(r.sprite);
      let n = 0;
      let outside = 0;
      // 平行移動だけ追いかける（回転は無視。余裕を持たせて確かめる）
      let ox = 0;
      let oy = 0;
      const stack: [number, number][] = [];
      const mark = (x: number, y: number) => {
        n++;
        if (x + ox < -30 || y + oy < -30 || x + ox > w + 30 || y + oy > h + 30) outside++;
      };
      const painter = {
        rect: (x: number, y: number) => mark(x, y),
        roundRect: (x: number, y: number) => mark(x, y),
        circle: (x: number, y: number) => mark(x, y),
        save: () => stack.push([ox, oy]),
        restore: () => ([ox, oy] = stack.pop() ?? [0, 0]),
        translate: (x: number, y: number) => {
          ox += x;
          oy += y;
        },
        rotate() {},
      };
      drawPreview(painter, r.sprite, 0.5);
      expect(n).toBeGreaterThan(0);
      expect(outside).toBe(0);
    }
  }
});
