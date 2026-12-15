/**
 * PWA（ブラウザ版）を dist/ に書き出す。
 *  1. expo export --platform web
 *  2. public/ の PWA 用ファイル（manifest・Service Worker・アイコン）を dist/ にコピー
 *  3. Service Worker のキャッシュ名にビルドの識別子を入れる（更新を確実に反映させるため）
 * 使い方：npm run build:pwa   （GitHub Pages 用は EXPO_BASE_URL=/リポジトリ名 を付ける。Actions が自動で付ける）
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const pub = path.join(root, 'public');

fs.rmSync(dist, { recursive: true, force: true });
execSync('npx expo export --platform web', { cwd: root, stdio: 'inherit', env: { ...process.env, CI: '1' } });

for (const entry of fs.readdirSync(pub, { withFileTypes: true })) {
  if (entry.name === 'index.html') continue; // ひな形は expo export が使う
  fs.cpSync(path.join(pub, entry.name), path.join(dist, entry.name), { recursive: true });
}

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const buildId = crypto.createHash('sha256').update(html).digest('hex').slice(0, 10);
const swPath = path.join(dist, 'sw.js');
fs.writeFileSync(
  swPath,
  fs.readFileSync(swPath, 'utf8').replace("const CACHE = 'teiji-tower-dev';", `const CACHE = 'teiji-tower-${buildId}';`),
);
// プライバシーポリシーの Web ページ（ストアに登録する URL：https://<ユーザー名>.github.io/<リポジトリ名>/privacy.html）
const policy = require('../src/data/privacy-policy.json');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sections = policy.sections
  .map((sec) => `<h2>${esc(sec.heading)}</h2>\n<p>${esc(sec.body).replace(/\n/g, '<br>')}</p>`)
  .join('\n');
fs.writeFileSync(
  path.join(dist, 'privacy.html'),
  `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(policy.title)}</title>
<style>body{font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;max-width:720px;margin:0 auto;padding:24px 16px 64px;line-height:1.8;color:#1f2937}h1{font-size:1.4rem}h2{font-size:1.05rem;margin-top:1.6em}.updated{color:#6b7280}</style>
</head><body><h1>${esc(policy.title)}</h1><p class="updated">最終更新日：${esc(policy.updated)}</p>\n${sections}\n</body></html>\n`,
);

// GitHub Pages で「_」から始まるフォルダ（_expo）を配信させるため
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`PWA を dist/ に書き出しました（キャッシュ: teiji-tower-${buildId}）`);
