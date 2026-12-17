import { ENEMIES } from './enemies';
import { GOALS } from './goals';
import { ITEMS } from './items';
import { OBSTACLES } from './obstacles';

/**
 * チュートリアルの各ページ。本文（操作方法・敵・アイテムなど）は短く、
 * 後ろではリアルでシュールな背景と人物が動き、ナレーターは関係のないことを壮大に語る（あまり頭に入ってこない）。
 * 画像は assets/art/ からの場所。ナレーションの台本は src/data/story.json。
 */
export interface TutorialRow {
  name: string;
  text: string;
  /** 一覧に出す顔（あれば）。 */
  image?: string;
}

export interface TutorialPage {
  /** story.json の tutorial の id と同じ（ナレーションの音声と字幕）。 */
  id: 'move' | 'attack' | 'enemies' | 'obstacles' | 'items' | 'goal';
  title: string;
  /** 本文の短い説明。 */
  lead: string;
  rows: TutorialRow[];
  /** 背景（ゆっくり拡大していく）。 */
  background: string;
  /** 後ろに大きく浮かぶ人物。 */
  looming: string;
  /** ときどき横から顔を出す人物。 */
  peeker?: string;
  /** 書類が舞う。 */
  papers?: boolean;
}

const B = 'Effects/Background/';
const C = 'Characters/';

export const TUTORIAL: TutorialPage[] = [
  {
    id: 'move',
    title: '移動',
    lead: '画面のどこでも、指でなぞった方へ左右に動く。指を止めれば止まる。',
    rows: [
      { name: 'ドラッグ', text: 'ボタン以外なら、どこを触ってもよい' },
      { name: 'パソコン', text: '← → か A・D で移動、スペースで書類投げ、Shift で特殊能力' },
    ],
    background: `${B}building_sky`,
    looming: `${C}President/president_stern`,
  },
  {
    id: 'attack',
    title: '書類投げ・特殊能力',
    lead: '右下の「書類投げ」を押している間、書類を連射する。移動しながら押せる。',
    rows: [
      { name: '書類投げ', text: '敵・壊せる障害物に当てて倒す' },
      { name: '特殊能力', text: '「書類投げ」の左のボタン。キャラクターごとに違う（有給休暇・書類整理・根回し・退社ダッシュ）' },
      { name: '一時停止', text: '右上のボタン' },
    ],
    background: `${B}office_papers`,
    looming: `${C}Boss/boss_angry`,
    papers: true,
  },
  {
    id: 'enemies',
    title: '敵',
    lead: '書類を当てれば倒せる。体当たりされるとダメージ。',
    rows: [
      { name: ENEMIES.salesman.name, text: 'まっすぐ降りてくる' },
      { name: ENEMIES.phone.name, text: '横から飛んでくる（画面端の「！」が予告）' },
      { name: ENEMIES.copier.name, text: 'こちらに向けて紙を撃つ' },
      { name: ENEMIES.oniBoss.name, text: '上に居座り、説教ビーム（赤い帯が予告）', image: `${C}Boss/boss_angry` },
      { name: ENEMIES.bucho.name, text: '書類の束を扇形に投げる。束の間をすり抜けろ', image: `${C}DepartmentManager/manager_shout` },
      { name: ENEMIES.lastTrainBoss.name, text: '触れると捕まって動けない。撃って振りほどけ', image: `${C}ExhaustedBoss/exhausted_boss_crying` },
    ],
    background: `${B}office_papers`,
    looming: `${C}Extra/chicken_costume`,
    peeker: `${C}Coworker/coworker_betrayal`,
  },
  {
    id: 'obstacles',
    title: '障害物',
    lead: '白い書類の山（小）と残業時計は壊せる。ほかは避けるしかない。',
    rows: [
      { name: `${OBSTACLES.paperPileSmall.name}・${OBSTACLES.overtimeClock.name}`, text: '壊せる' },
      { name: `${OBSTACLES.paperPileLarge.name}・${OBSTACLES.flyingDesk.name}・${OBSTACLES.rollingChair.name}`, text: '壊せない。避ける' },
      { name: `${OBSTACLES.coffeePool.name}・${OBSTACLES.electricLaser.name}`, text: '触れるとダメージ。レーザーは点滅のあとに出る' },
      { name: '予告', text: '「！」＝横から何か来る　赤い帯＝ビーム　影＝何か落ちてくる' },
    ],
    background: `${B}building_sky`,
    looming: `${C}Extra/executive_thinking`,
    papers: true,
  },
  {
    id: 'items',
    title: 'アイテム',
    lead: '通り過ぎるだけで拾える。',
    rows: [
      { name: ITEMS.coin.name, text: 'キャラクターやスキンの解放に使う' },
      { name: ITEMS.coffee.name, text: 'HP が 1 回復' },
      { name: ITEMS.shieldCard.name, text: '1 回だけダメージを防ぐ' },
      { name: ITEMS.powerPaper.name, text: 'しばらく書類が強くなる' },
      { name: ITEMS.paidTicket.name, text: '特殊能力がすぐ使える' },
      { name: ITEMS.permit.name, text: '残業ゲージが下がる' },
    ],
    background: `${B}office_papers`,
    looming: `${C}Extra/hr_thumbs_up`,
    peeker: `${C}Client/client_phone_smile`,
  },
  {
    id: 'goal',
    title: '定時退社（ゴール）',
    lead: 'ゴールは毎回4種類のどれか。HP（♥）が 0 になる前にたどり着け。',
    rows: [
      { name: GOALS.helicopter.name, text: 'ヘリポートに 1 秒乗る' },
      { name: GOALS.timecard.name, text: '端末に触れて打刻する' },
      { name: GOALS.president.name, text: '巨大社長を倒す' },
      { name: GOALS.window.name, text: 'パラシュートを拾って窓へ' },
      { name: '残業ゲージ', text: '100 になると「強制残業モード」で敵が増える' },
      { name: '分岐', text: '看板の下を通るとき、左右どちらにいるかでルートが決まる' },
    ],
    background: `${B}building_sky`,
    looming: `${C}Extra/headband_salesman`,
    peeker: `${C}President/president_shout`,
  },
];
