import { ENEMIES } from './enemies';
import { EVENTS } from './events';
import { GOALS } from './goals';
import { ITEMS } from './items';
import { OBSTACLES } from './obstacles';
import { PEOPLE } from './people';
import { RARE_REACTIONS } from './reactions';

/**
 * 図鑑（GAME_SPEC 13.2）。プレイ中に初めて出会うと登録される（ゲームオーバーでも登録は残る）。
 * id は 'enemy:salesman' のように「分類:データの id」。
 */
export type CollectionCategory = 'person' | 'enemy' | 'obstacle' | 'item' | 'event' | 'goal' | 'rare';

export interface CollectionEntry {
  id: string;
  category: CollectionCategory;
  name: string;
  text: string;
  /** 図鑑に出す画像（assets/art/ からの場所）。 */
  image?: string;
}

const TEXT: Record<string, string> = {
  'enemy:salesman': 'アポなしで現れ、行く手をふさぐ。名刺を渡すまで帰らない。',
  'enemy:oniBoss': '「ちょっといいかな」から始まる説教ビームは、ちょっとでは終わらない。',
  'enemy:phone': '鳴りやまない電話。出たら最後、定時が遠のく。',
  'enemy:copier': '紙詰まりの怒りで紙を撃ちまくる。止めるには叩くしかない。',
  'enemy:president': '株式会社ブラックの頂点。口癖は「わが社は家族だ」。',
  'enemy:bucho': '扇形に書類の束を投げてくる。束と束の間をすり抜けよう。',
  'enemy:lastTrainBoss': 'ダメージはないが、触れるとすがりつかれて動けなくなる。撃って振りほどけ。',
  'event:coworker': '同僚が駆けつける。助けてくれるか、上司を呼ぶかは運しだい。',
  'event:clientCall': '取引先から電話。話している間は足が重くなる。',
  'obstacle:paperPileSmall': '今日中の書類。壊せば今日中ではなくなる。',
  'obstacle:paperPileLarge': '誰も手をつけない書類の山。もはや地層。',
  'obstacle:paperRain': '突然降ってくる仕事。天気予報には出ない。',
  'obstacle:flyingDesk': '席替えのたびに飛んでくる。理由は誰も知らない。',
  'obstacle:rollingChair': '持ち主不明の回転イス。よく回る。',
  'obstacle:coffeePool': '誰かがこぼしたコーヒー。すべって転ぶと始末書。',
  'obstacle:electricLaser': 'セキュリティ強化の名のもとに設置された。退社する人だけを狙う。',
  'obstacle:overtimeClock': '近くにいるだけで残業したくなる、呪いの時計。',
  'item:coffee': '眠気も疲れも吹き飛ぶ一杯。HP が 1 回復する。',
  'item:permit': '幻の書類。残業ゲージが下がる。',
  'item:paidTicket': '有給を取ってもいい、という許し。特殊能力がすぐ使える。',
  'item:coin': '立て替えた交通費。やっと戻ってきた。',
  'item:powerPaper': '重要書類。投げるとよく効く。しばらく攻撃力アップ。',
  'item:shieldCard': '社員証の裏に隠された力。次のダメージを1回防ぐ。',
  'item:parachute': '窓から帰るための必需品。総務に申請済み。',
  'item:chimeBonus': '定時を告げる鐘の音。光る場所を通るとボーナス。',
  'event:meeting': '急に招集される会議。逃げ道がなくなる。',
  'event:phoneCall': '一斉にかかってくる電話。全部取る必要はない。',
  'event:suddenWork': '帰り際に降ってくる「これ今日中で」。',
  'event:bossCall': '「ちょっと来て」。鬼上司が追ってくる。',
  'event:paidLeaveDenied': '有給申請、却下。特殊能力がしばらく使えない。',
  'event:chime': '定時のチャイム。光る場所を通ればボーナス。',
  'goal:helicopter': '屋上のヘリで華麗に帰宅。風に負けるな。',
  'goal:timecard': '王道の脱出。打刻した者が勝つ。',
  'goal:president': '社長を倒せば、会社のルールも消える。',
  'goal:window': '窓から飛び出せば、そこは自由の空。',
};

function build(): CollectionEntry[] {
  const list: CollectionEntry[] = [];
  const add = (category: CollectionCategory, id: string, name: string) => {
    const key = `${category}:${id}`;
    list.push({ id: key, category, name, text: TEXT[key] ?? '' });
  };
  for (const p of Object.values(PEOPLE)) list.push({ id: `person:${p.id}`, category: 'person', name: p.name, text: `${p.role}。${p.text}`, image: p.image });
  for (const e of Object.values(ENEMIES)) add('enemy', e.id, e.name);
  add('enemy', 'president', '巨大社長');
  for (const o of Object.values(OBSTACLES)) add('obstacle', o.id, o.name);
  for (const i of Object.values(ITEMS)) add('item', i.id, i.name);
  for (const ev of Object.values(EVENTS)) add('event', ev.id, ev.name);
  for (const g of Object.values(GOALS)) add('goal', g.id, g.name);
  for (const r of RARE_REACTIONS) list.push({ id: `rare:${r.id}`, category: 'rare', name: r.name, text: r.text, image: r.image });
  return list;
}

export const COLLECTION: CollectionEntry[] = build();

export const CATEGORY_NAMES: Record<CollectionCategory, string> = {
  person: '人物',
  enemy: '敵',
  obstacle: '障害物',
  item: 'アイテム',
  event: '社内イベント',
  goal: 'ゴール',
  rare: 'レア演出',
};
