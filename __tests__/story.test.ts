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
