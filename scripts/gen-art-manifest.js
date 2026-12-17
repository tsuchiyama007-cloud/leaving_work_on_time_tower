#!/usr/bin/env node
/**
 * assets/art/ の PNG・JPEG を一覧にして src/generated/artManifest.ts を作る（素材を足したら `npm run art` を実行）。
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
    return /\.(png|jpe?g)$/i.test(e.name) ? [p] : [];
  });
}

function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.length >= 24 && b.toString('ascii', 12, 16) === 'IHDR') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  // JPEG：SOF（0xFFC0〜0xFFCF。0xFFC4・0xFFC8・0xFFCC を除く）から大きさを読む
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const m = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  throw new Error(`PNG・JPEG の大きさを読めません: ${file}`);
}

const files = walk(artDir).sort();
const lines = files.map((f) => {
  const rel = path.relative(artDir, f).split(path.sep).join('/');
  const key = rel.replace(/\.(png|jpe?g)$/i, '');
  const { w, h } = imageSize(f);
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
