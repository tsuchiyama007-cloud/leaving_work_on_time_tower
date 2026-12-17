import type { SoundId } from '../audio/soundIds';
import type { GameEventType } from '../game/types';
import type { PersonId } from './people';

/**
 * リアクション演出（追加改修：リアクション素材・キャラクターイベント）。
 * ゲームの出来事（GameEvent）が起きた瞬間に、リアル調の人物画像を画面中央に大きく出し、セリフを表示する。
 *
 * 1件ずつのデータを足す・書き換えるだけで、演出を増やしたり変えたりできる（README「リアクション演出の追加」）。
 * - 画像は assets/art/ からの場所（拡張子なし）。ファイルがなくてもエラーにはならず、画像なしで続ける。
 * - 演出は見た目だけ（ゲームの結果には影響しない）。セリフ・レア演出の抽選はシードと関係なく毎回変わる。
 */
export interface ReactionLine {
  text: string;
  /** 抽選の重み（省略時 1）。 */
  weight?: number;
  /** 珍しいセリフのとき、その id（図鑑の「レア演出」に登録される）。 */
  rareId?: string;
}

export interface ReactionDef {
  id: string;
  /** どの人物の演出か（なければ人物以外：小物・スタンプ）。 */
  person: PersonId | null;
  /** きっかけになる出来事。 */
  on: GameEventType;
  /** 出来事の id（敵の id・イベントの id など）がこのどれかのときだけ。省略時は id を問わない。 */
  ids?: string[];
  /** 追加の条件（画面に鬼上司がいるとき、など）。 */
  when?: ReactionCondition;
  /** 起きる確率（0〜1）。 */
  chance: number;
  /** 人物の画像。 */
  image: string | null;
  /** 人物の画像を何枚かから選ぶとき（image の代わり）。 */
  images?: string[];
  /** 人物の手前に重ねる小物（スタンプなど）。 */
  overlay?: string;
  /** 後ろに敷く背景画像。 */
  background?: string;
  lines: ReactionLine[];
  /**
   * 画面中央に大きく出す時間（秒。0.3〜0.8 が目安）。そのあと小さくなって画面の上の方に移り、
   * セリフを読み終えられるまで残る（全体の長さは REACTION_TIMING の読む速さから決まる）。
   */
  duration: number;
  /** ゲームを止める時間（秒）。0 なら止めずに進める。 */
  pause: number;
  /** 優先度。表示中の演出より高いときだけ割り込める。3 はクールタイムも無視する。 */
  priority: 1 | 2 | 3;
  /** 同じ演出をもう一度出すまでの間隔（秒）。 */
  cooldown: number;
  /** 画面の揺れの強さ（0〜12 くらい）。 */
  shake: number;
  sound: SoundId | null;
  /** 演出そのものが珍しい（図鑑の「レア演出」に登録される）とき、その id。 */
  rareId?: string;
}

export type ReactionCondition = 'oniOnScreen';

/** 演出全体の調整値。 */
export const REACTION_TIMING = {
  /** すべての表示時間に掛ける倍率（短くしたいときは 0.8 など）。 */
  durationScale: 1,
  /** セリフを読むのにかかる時間：基本の秒数 ＋ 1文字あたりの秒数。 */
  readBase: 0.8,
  readPerChar: 0.075,
  /** 1つの演出の長さの上限（秒）。 */
  maxDuration: 2.6,
  /** 中央に大きく出したあと、画面の上の方に移るときの大きさ（中央のときに対する割合）。 */
  settleScale: 0.5,
  /** 演出が終わってから、次の演出（優先度 1）を出せるまでの間隔（秒）。 */
  globalGap: 1.0,
  /** 人物画像の高さ（画面の高さに対する割合の上限）。 */
  maxImageHeight: 0.46,
  /** 人物画像の幅（画面の幅に対する割合の上限）。 */
  maxImageWidth: 0.78,
};

/** レア演出（図鑑の「レア演出」）。 */
export interface RareReactionData {
  id: string;
  name: string;
  text: string;
  /** 図鑑に出す画像。 */
  image?: string;
}

const B = 'Characters/Boss/';
const P = 'Characters/President/';
const M = 'Characters/DepartmentManager/';
const C = 'Characters/Coworker/';
const K = 'Characters/Client/';
const E = 'Characters/ExhaustedBoss/';
const X = 'Characters/Extra/';

const base = { pause: 0, priority: 1 as const, cooldown: 8, shake: 6, sound: 'reaction' as SoundId };

export const REACTIONS: ReactionDef[] = [
  // ---------------- 上司（課長クラス）
  {
    ...base,
    id: 'boss-angry',
    person: 'boss',
    on: 'enemyAppeared',
    ids: ['oniBoss'],
    chance: 1,
    image: `${B}boss_angry`,
    lines: [
      { text: 'おい！まだ帰るな！', weight: 4 },
      { text: '定時？ 聞いたことないな！', weight: 2 },
      { text: 'ちょっといいかな？（3時間）', weight: 2 },
      { text: 'おい！まだ帰るな！……俺も帰りたい', weight: 0.15, rareId: 'line-boss-tired' },
    ],
    duration: 0.75,
    shake: 8,
  },
  {
    ...base,
    id: 'boss-shocked',
    person: 'boss',
    on: 'ability',
    when: 'oniOnScreen',
    chance: 0.7,
    image: `${B}boss_shocked`,
    lines: [{ text: 'な、なにぃ！？' }, { text: 'そんな手があったとは！？' }],
    duration: 0.55,
    cooldown: 10,
  },
  {
    ...base,
    id: 'boss-smile',
    person: 'boss',
    on: 'playerDamaged',
    ids: ['oniBoss'],
    chance: 0.8,
    image: `${B}boss_smile`,
    lines: [{ text: '計画通り……', weight: 3 }, { text: 'フッ……逃がさんよ', weight: 1 }],
    duration: 0.6,
    cooldown: 6,
    shake: 4,
  },
  {
    ...base,
    id: 'boss-crying',
    person: 'boss',
    on: 'enemyDefeated',
    ids: ['oniBoss'],
    chance: 1,
    image: `${B}boss_crying`,
    lines: [
      { text: '帰るなと言ったのにぃぃ！', weight: 4 },
      { text: '覚えてろよぉぉ！', weight: 2 },
      { text: 'ママーッ！！', weight: 0.15, rareId: 'line-boss-mama' },
    ],
    duration: 0.7,
    priority: 2,
    shake: 7,
  },

  // ---------------- 社長
  {
    ...base,
    id: 'president-enter',
    person: 'president',
    on: 'enemyAppeared',
    ids: ['president'],
    chance: 1,
    image: `${P}president_stern`,
    lines: [{ text: 'この会社からは逃がさん！' }],
    duration: 0.8,
    pause: 0.6,
    priority: 3,
    shake: 10,
  },
  {
    ...base,
    id: 'president-attack',
    person: 'president',
    on: 'bossAttack',
    chance: 0.35,
    image: `${P}president_stern`,
    lines: [
      { text: '社員は会社の財産だ！', weight: 3 },
      { text: 'わが社は家族だ！', weight: 2 },
      { text: '有給？ 何それ？', weight: 2 },
    ],
    duration: 0.5,
    cooldown: 9,
    shake: 5,
  },
  {
    ...base,
    id: 'president-damage',
    person: 'president',
    on: 'bossHalf',
    chance: 1,
    image: `${P}president_shout`,
    lines: [{ text: '私の経営計画がぁ！' }],
    duration: 0.7,
    priority: 2,
    shake: 9,
  },
  {
    ...base,
    id: 'president-defeat',
    person: 'president',
    on: 'bossDefeated',
    chance: 1,
    image: `${P}president_shout`,
    lines: [
      { text: '明日から有給を……取っていいぞ……', weight: 5 },
      { text: '……今の、経費で落ちるかね……？', weight: 0.2, rareId: 'line-president-expense' },
    ],
    duration: 0.8,
    pause: 0.8,
    priority: 3,
    shake: 12,
  },

  // ---------------- 部長
  {
    ...base,
    id: 'manager-enter',
    person: 'manager',
    on: 'enemyAppeared',
    ids: ['bucho'],
    chance: 1,
    image: `${M}manager_shout`,
    lines: [{ text: 'この資料、今日中に頼む！', weight: 3 }, { text: 'まだ終わってないぞ！', weight: 2 }],
    duration: 0.7,
    shake: 7,
  },
  {
    ...base,
    id: 'manager-throw',
    person: 'manager',
    on: 'bundleThrown',
    chance: 0.45,
    image: `${M}manager_paper_attack`,
    lines: [
      { text: '追加で3件だ！', weight: 3 },
      { text: 'これも今日中で！', weight: 2 },
      { text: 'まだ終わってないぞ！', weight: 2 },
      { text: 'これ、先月の分だ！', weight: 0.15, rareId: 'line-manager-lastmonth' },
    ],
    duration: 0.45,
    cooldown: 7,
    shake: 5,
  },
  {
    ...base,
    id: 'manager-defeat',
    person: 'manager',
    on: 'enemyDefeated',
    ids: ['bucho'],
    chance: 1,
    image: `${M}manager_shout`,
    lines: [{ text: '書類がぁぁ！' }, { text: '明日の朝イチで頼むぞ……！' }],
    duration: 0.6,
    priority: 2,
  },

  // ---------------- 同僚
  {
    ...base,
    id: 'coworker-help',
    person: 'coworker',
    on: 'coworker',
    ids: ['help'],
    chance: 1,
    image: `${C}coworker_gasp`,
    lines: [{ text: '今のうちに逃げてください！' }, { text: 'ここは私が食い止めます！' }],
    duration: 0.75,
    priority: 2,
    cooldown: 0,
    shake: 3,
  },
  {
    ...base,
    id: 'coworker-betray',
    person: 'coworker',
    on: 'coworker',
    ids: ['betray'],
    chance: 1,
    image: `${C}coworker_betrayal`,
    lines: [{ text: 'すみません！上司に報告しました！', weight: 3 }, { text: '僕だけ帰るわけにはいかないので！', weight: 2 }],
    duration: 0.75,
    priority: 2,
    cooldown: 0,
    shake: 8,
  },
  {
    ...base,
    id: 'coworker-fake',
    person: 'coworker',
    on: 'coworker',
    ids: ['fake'],
    chance: 1,
    image: `${C}coworker_gasp`,
    lines: [{ text: 'こっちです！……' }],
    duration: 0.6,
    priority: 2,
    cooldown: 0,
    shake: 2,
  },
  {
    ...base,
    id: 'coworker-fake-reveal',
    person: 'coworker',
    on: 'coworker',
    ids: ['fakeReveal'],
    chance: 1,
    image: `${C}coworker_betrayal`,
    lines: [{ text: '……なんちゃって！' }],
    duration: 0.7,
    priority: 3,
    cooldown: 0,
    shake: 9,
  },

  // ---------------- 取引先（電話魔）
  {
    ...base,
    id: 'client-call',
    person: 'client',
    on: 'eventBegin',
    ids: ['clientCall'],
    chance: 1,
    image: null,
    images: [`${K}client_phone_attack`, `${K}client_phone_smile`],
    lines: [
      { text: '今すぐ確認できますか？', weight: 2 },
      { text: 'あと1点だけお願いします！', weight: 2 },
      { text: '担当者を出してください！', weight: 2 },
      { text: '……あ、間違い電話でした！', weight: 0.15, rareId: 'line-client-wrong' },
    ],
    duration: 0.75,
    priority: 2,
    shake: 6,
  },
  {
    ...base,
    id: 'client-phone-hit',
    person: 'client',
    on: 'playerDamaged',
    ids: ['phone'],
    chance: 0.35,
    image: `${K}client_phone_attack`,
    lines: [{ text: '今すぐ確認できますか？' }, { text: 'お電話いただけますか？ 今すぐ！' }],
    duration: 0.5,
    cooldown: 12,
  },

  // ---------------- 終電を逃した上司
  {
    ...base,
    id: 'exhausted-enter',
    person: 'exhaustedBoss',
    on: 'enemyAppeared',
    ids: ['lastTrainBoss'],
    chance: 1,
    image: `${E}exhausted_boss_crying`,
    lines: [{ text: '終電が……終電がぁ！', weight: 3 }, { text: '頼む！一緒に会社に戻ってくれ！', weight: 2 }],
    duration: 0.7,
    shake: 5,
  },
  {
    ...base,
    id: 'exhausted-grab',
    person: 'exhaustedBoss',
    on: 'grabbed',
    chance: 1,
    image: `${E}exhausted_boss_despair`,
    lines: [{ text: '頼む！一緒に会社に戻ってくれ！' }, { text: '離さないぞぉぉ……！' }],
    duration: 0.7,
    priority: 2,
    cooldown: 0,
    shake: 8,
  },
  {
    ...base,
    id: 'exhausted-defeat',
    person: 'exhaustedBoss',
    on: 'enemyDefeated',
    ids: ['lastTrainBoss'],
    chance: 1,
    image: `${E}exhausted_boss_crying`,
    lines: [{ text: 'タクシー代を出してくれ！' }, { text: '始発まで……あと5時間……' }],
    duration: 0.65,
    priority: 2,
  },

  // ---------------- 人物以外（小物・スタンプ）
  {
    ...base,
    id: 'chime-clock',
    person: null,
    on: 'eventBegin',
    ids: ['chime'],
    chance: 1,
    image: 'UI/Items/alarm_clock',
    lines: [{ text: 'キーンコーンカーンコーン♪' }],
    duration: 0.6,
    shake: 2,
    sound: null,
  },
  {
    ...base,
    id: 'sudden-work-papers',
    person: null,
    on: 'eventBegin',
    ids: ['suddenWork'],
    chance: 1,
    image: 'UI/Items/overtime_papers',
    background: 'Effects/Background/office_papers',
    lines: [{ text: 'これ、今日中で！' }],
    duration: 0.6,
    shake: 5,
  },
  {
    ...base,
    id: 'game-over',
    person: 'boss',
    on: 'gameOver',
    chance: 1,
    image: `${B}boss_smile`,
    overlay: 'UI/Stamps/no_leave_stamp',
    lines: [{ text: '計画通り……' }],
    duration: 0.8,
    priority: 3,
    cooldown: 0,
    shake: 10,
  },

  // ---------------- レア演出（低い確率で出る。見たら図鑑に登録）
  {
    ...base,
    id: 'rare-executive',
    person: null,
    on: 'enemyAppeared',
    ids: ['salesman'],
    chance: 0.02,
    image: `${X}executive_thinking`,
    lines: [{ text: 'ふむ……君、来期から営業部ね。' }],
    duration: 0.8,
    cooldown: 30,
    shake: 3,
    rareId: 'rare-executive',
  },
  {
    ...base,
    id: 'rare-hr',
    person: null,
    on: 'cleared',
    chance: 0.12,
    image: `${X}hr_thumbs_up`,
    background: 'Effects/Background/building_sky',
    lines: [{ text: '定時退社、いいね！（評価には響きます）' }],
    duration: 0.8,
    priority: 2,
    cooldown: 0,
    shake: 3,
    rareId: 'rare-hr',
  },
  {
    ...base,
    id: 'rare-headband',
    person: null,
    on: 'overtimeStart',
    chance: 0.25,
    image: `${X}headband_salesman`,
    background: 'Effects/Background/office_papers',
    lines: [{ text: '残業は青春だ！！' }],
    duration: 0.8,
    priority: 2,
    cooldown: 30,
    shake: 8,
    rareId: 'rare-headband',
  },
  {
    ...base,
    id: 'rare-chicken',
    person: null,
    on: 'enemyDefeated',
    ids: ['salesman', 'copier'],
    chance: 0.012,
    image: `${X}chicken_costume`,
    lines: [{ text: '忘年会の出し物、決まってないの君だけだよ！' }],
    duration: 0.8,
    cooldown: 60,
    shake: 6,
    rareId: 'rare-chicken',
  },
];

/** 図鑑の「レア演出」。演出そのものが珍しいものと、珍しいセリフ。 */
export const RARE_REACTIONS: RareReactionData[] = [
  { id: 'rare-executive', name: '謎の専務', text: '営業マンの陰から、たまに現れる。人事の話をして去っていく。', image: `${X}executive_thinking` },
  { id: 'rare-hr', name: '人事部長のいいね', text: 'たまに定時退社を褒めてくれる。評価に響くかは不明。', image: `${X}hr_thumbs_up` },
  { id: 'rare-headband', name: '熱血残業マン', text: '強制残業が始まると、たまに現れて青春を語る。', image: `${X}headband_salesman` },
  { id: 'rare-chicken', name: '忘年会の幹事', text: 'ごくまれに現れる。出し物の締め切りは昨日だった。', image: `${X}chicken_costume` },
  { id: 'line-boss-tired', name: '上司の本音', text: '「俺も帰りたい」。上司も人間だった。' },
  { id: 'line-boss-mama', name: '上司の叫び', text: '撃退された上司が、ごくまれに叫ぶ。' },
  { id: 'line-president-expense', name: '社長の最後の一言', text: '倒されても経費のことを考えている。' },
  { id: 'line-manager-lastmonth', name: '先月の書類', text: '部長の束に、たまに先月の書類が混ざっている。' },
  { id: 'line-client-wrong', name: '間違い電話', text: '取引先の電話が、たまに間違い電話。' },
];
