#!/usr/bin/env node
/**
 * assets/art/ の PNG を一覧にして src/generated/artManifest.ts を作る（素材を足したら `npm run art` を実行）。
 * React Native は require() するファイルがないとビルドできないため、実在するファイルだけを一覧に入れる。
 * 演出データ（src/data/reactions.ts）が一覧にない素材を指していても、その画像を出さずに続ける（エラーで止まらない）。
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const artDir = path.join(root, 'assets', 'art');
const out = path.join(root, 'src', 'generated', 'artManifest.ts');

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.png$/i.test(e.name) ? [p] : [];
  });
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.length < 24 || b.toString('ascii', 12, 16) !== 'IHDR') throw new Error(`PNG ではありません: ${file}`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const files = walk(artDir).sort();
const lines = files.map((f) => {
  const rel = path.relative(artDir, f).split(path.sep).join('/');
  const key = rel.replace(/\.png$/i, '');
  const { w, h } = pngSize(f);
  return `  '${key}': { source: require('../../assets/art/${rel}'), w: ${w}, h: ${h} },`;
});
const body = `// このファイルは scripts/gen-art-manifest.js が作ります。手で書き換えないでください（npm run art）。
/* eslint-disable */
export interface ArtAsset {
  source: number;
  w: number;
  h: number;
}

export const ART: Record<string, ArtAsset> = {
${lines.join('\n')}
};
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
const before = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
if (process.argv.includes('--check')) {
  if (before !== body) {
    console.error('src/generated/artManifest.ts が素材と合っていません。npm run art を実行してください。');
    process.exit(1);
  }
  console.log(`artManifest: ${files.length} 件（最新）`);
} else {
  fs.writeFileSync(out, body);
  console.log(`artManifest: ${files.length} 件を書き出しました`);
}
