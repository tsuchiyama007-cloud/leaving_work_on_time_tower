/**
 * オンライン機能の設定。
 * サーバーの URL はビルド時の環境変数 EXPO_PUBLIC_API_URL で渡す（GitHub Actions ではリポジトリの Variables「API_URL」）。
 * 空のときはオンライン機能を使わない（通常プレイ・リザルト・保存はそのまま動く）。
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const appJson = require('../../app.json') as { expo: { version: string } };

export const API_URL: string = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
export const APP_VERSION: string = appJson.expo.version;
export const ONLINE_ENABLED = API_URL.length > 0;
