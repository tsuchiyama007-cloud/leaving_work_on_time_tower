/**
 * データ定義の型（Unity の ScriptableObject に相当）。
 * 敵・障害物・アイテム・キャラクター・ステージの部品を増やすときは、src/data/ の各ファイルに1件足す。
 */
import type { Size } from '../game/types';

export type AbilityId = 'paidLeave' | 'paperSort' | 'nemawashi' | 'dash';

export interface CharacterData {
  id: string;
  name: string;
  /** 役割（バランス型など）。 */
  role: string;
  /** 紹介文。 */
  description: string;
  /** 解放に必要なコイン（0 なら最初から使える）。 */
  price: number;
  /** 解放に必要な実績（なければ条件なし）。 */
  requiresAchievement?: string;
  maxHp: number;
  /** 攻撃力の倍率（GAME_SPEC 5.1）。 */
  attackMultiplier: number;
  /** 左右移動の最高速度（単位/秒）。 */
  moveSpeed: number;
  /** 見た目と当たり判定は別に持つ（MASTER_PROMPT 9章）。 */
  size: Size;
  hitbox: Size;
  weaponId: string;
  abilityId: AbilityId;
}

/**
 * 特殊能力の効果の種類。
 * - invincible：無敵（有給休暇）
 * - magnet    ：画面内のコインを吸い寄せる（書類整理）
 * - stun      ：近くの敵を止める（根回し）
 * - dash      ：速く動けて、ぶつかっても平気（退社ダッシュ）
 */
export type AbilityEffect = 'invincible' | 'magnet' | 'stun' | 'dash';

export interface AbilityData {
  id: AbilityId;
  name: string;
  effect: AbilityEffect;
  description: string;
  /** 効果時間（秒）。 */
  duration: number;
  /** クールダウン（秒）。 */
  cooldown: number;
}

export interface WeaponData {
  id: string;
  name: string;
  /** 発射間隔（秒）。 */
  interval: number;
  /** 弾速（単位/秒、上向き）。 */
  speed: number;
  damage: number;
  hitbox: Size;
}

/**
 * 敵の動き方。
 * - blocker：下りながら、一定間隔でプレイヤーの進路をふさぐ方向へ横に詰める（迷惑営業マン）
 * - chaser ：画面上部に留まってプレイヤーを追い、予告してから説教ビームを撃つ。時間が来たら上へ帰る（鬼上司）
 * - dasher ：画面端で予告してから、横から突進する（飛び交う電話）
 * - turret ：下りながら、プレイヤーの方へ紙弾を撃つ（暴走コピー機）
 * - thrower：画面上部に留まり、扇形に広がる書類の束を投げる。時間が来たら上へ帰る（部長）
 * - grabber：ゆっくり近づいてくる。触れるとダメージはないが、しばらく捕まって動けなくなる（終電を逃した上司）
 */
export type EnemyBehavior = 'blocker' | 'chaser' | 'dasher' | 'turret' | 'thrower' | 'grabber';

export interface EnemyData {
  id: string;
  name: string;
  hp: number;
  behavior: EnemyBehavior;
  size: Size;
  hitbox: Size;
  /** 背景より速く下りてくる分（単位/秒）。 */
  extraFallSpeed: number;
  /** 横移動の速さ（単位/秒）。 */
  sideSpeed: number;
  /** 行動の間隔（進路ふさぎ・射撃・ビーム）（秒）。 */
  interval: number;
  /** 予告時間（dasher の突進前、chaser のビーム前）（秒）。 */
  warnTime: number;
  /** chaser が画面に留まる時間（秒）。 */
  stayTime: number;
  /** 撃破時のスコア。 */
  score: number;
  /** 触れたときの残業ゲージ追加量（GAME_SPEC 8.2）。 */
  overtimeOnHit: number;
  /** grabber：捕まって動けない時間（秒）。 */
  grabTime?: number;
}

/**
 * 障害物の動き方。
 * - fall     ：背景と一緒に（少し速く）下りてくる
 * - crossSide：画面端で予告してから、横から横切る
 * - zone     ：床の上の範囲。触れてもダメージはなく、効果だけある（コーヒーの池）
 * - laser    ：予告のあと、横一直線に通行不能になる（隙間は必ず残す）
 */
export type ObstacleBehavior = 'fall' | 'crossSide' | 'zone' | 'laser';

export interface ObstacleData {
  id: string;
  name: string;
  behavior: ObstacleBehavior;
  /** 触れるとダメージを受けるか。 */
  damaging: boolean;
  /** 弾を止めるか（壊せない障害物は止める）。 */
  blocksBullets: boolean;
  /** 攻撃で壊せるか。 */
  destructible: boolean;
  /** 壊せるときの耐久値。 */
  hp: number;
  size: Size;
  hitbox: Size;
  /** 背景より速く下りてくる分（単位/秒）。 */
  extraFallSpeed: number;
  /** 横から来るものの速さ（単位/秒）。 */
  sideSpeed: number;
  /** 現れる前・作動する前の予告時間（秒）。0 なら予告なし。 */
  warnTime: number;
  score: number;
  /** 特殊効果。slip：滑りやすくなる／overtimeAura：範囲内で残業ゲージが増える。 */
  effect?: 'slip' | 'overtimeAura';
  /** overtimeAura の半径。 */
  auraRadius?: number;
  /** 触れたときの残業ゲージ追加量。 */
  overtimeOnHit?: number;
}

export type ItemEffect = 'heal' | 'overtimeDown' | 'abilityRecharge' | 'coin' | 'power' | 'shield' | 'parachute' | 'chimeBonus';

export interface ItemData {
  id: string;
  name: string;
  effect: ItemEffect;
  /** 効果の量（回復量・ゲージ減少量・コイン枚数・効果時間など）。 */
  value: number;
  size: Size;
  /** 取得判定（少し大きめにして取りやすくする）。 */
  hitbox: Size;
  /** ランダム配置の重み（0 ならランダムには出ない）。 */
  weight: number;
}

export type EventId = 'meeting' | 'phoneCall' | 'suddenWork' | 'bossCall' | 'paidLeaveDenied' | 'chime' | 'coworker' | 'clientCall';

export interface EventData {
  id: EventId;
  name: string;
  /** 予告の説明（バナーに出す）。 */
  description: string;
  /** 予告してから効果が始まるまで（秒）。 */
  warnTime: number;
  /** 効果の時間（秒）。 */
  duration: number;
}

export type GoalId = 'helicopter' | 'timecard' | 'president' | 'window';

export interface GoalData {
  id: GoalId;
  name: string;
  /** 開始時のひとこと。 */
  intro: string;
  /** 抽選の重み。 */
  weight: number;
  /** クリア時の追加スコア。 */
  clearBonus: number;
  /** ゴール目標（ヘリポート・端末・窓）の大きさ。 */
  targetSize: Size;
}

export type RouteType = 'safe' | 'danger' | 'reward';

export interface RouteData {
  type: RouteType;
  name: string;
  /** 区間の長さの倍率（安全は長く、危険は短い）。 */
  lengthScale: number;
  /** 障害物の詰め具合（大きいほど間隔が狭い）。 */
  density: number;
  /** アイテムの数。 */
  items: number;
  /** コインの出やすさの倍率。 */
  coinBias: number;
  /** 選べるテンプレートの最大難度。 */
  maxDifficulty: number;
}

/** ステージの部品（セクションテンプレート）の中身。at はテンプレート内の距離。 */
export type TemplateEntry =
  | { at: number; kind: 'enemy'; id: string; x: number }
  | { at: number; kind: 'enemy'; id: string; from: 'left' | 'right' }
  | { at: number; kind: 'obstacle'; id: string; x: number; w?: number }
  | { at: number; kind: 'obstacle'; id: string; from: 'left' | 'right' }
  | { at: number; kind: 'item'; id: string; x: number };

export type SectionPhase = 'intro' | 'mid' | 'late' | 'event' | 'final';

export interface StageSectionData {
  id: string;
  phase: SectionPhase;
  /** 難度 1〜3。ルートや区間で使える範囲が変わる。 */
  difficulty: number;
  /** テンプレートの長さ（距離）。 */
  length: number;
  /** 抽選の重み。 */
  weight: number;
  /** event のとき：発生するイベント。 */
  event?: EventId;
  /** final のとき：対応するゴール。 */
  goal?: GoalId;
  entries: TemplateEntry[];
}
