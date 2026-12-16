/**
 * リアクション演出に出てくる人物（追加改修：リアクション素材・キャラクターイベント）。
 * 図鑑の「人物」と、人物ごとの遭遇記録に使う。image は assets/art/ からの場所（拡張子なし）。
 */
export type PersonId = 'boss' | 'president' | 'manager' | 'coworker' | 'client' | 'exhaustedBoss';

export interface PersonData {
  id: PersonId;
  name: string;
  /** ゲームでの役割。 */
  role: string;
  /** 図鑑の紹介文。 */
  text: string;
  /** 図鑑に出す顔。 */
  image: string;
  /** 図鑑に出す遭遇記録（charEvents のキーと表示名）。 */
  records: { key: string; label: string }[];
}

export const PEOPLE: Record<PersonId, PersonData> = {
  boss: {
    id: 'boss',
    name: '上司（課長クラス）',
    role: '通常の妨害キャラクター（鬼上司）',
    text: '定時の5分前に「ちょっといいかな」と言いに来る。ちょっとで済んだことはない。',
    image: 'Characters/Boss/boss_angry',
    records: [
      { key: 'boss.appear', label: '出会った' },
      { key: 'boss.yell', label: '怒鳴られた' },
      { key: 'boss.defeat', label: '撃退した' },
    ],
  },
  president: {
    id: 'president',
    name: '社長',
    role: 'ボス・最終フロア担当',
    text: '株式会社ブラックの頂点。社員は会社の財産なので、なかなか手放さない。',
    image: 'Characters/President/president_stern',
    records: [
      { key: 'president.appear', label: '対決した' },
      { key: 'president.defeat', label: '撃破した' },
    ],
  },
  manager: {
    id: 'manager',
    name: '部長',
    role: '書類攻撃・進路妨害',
    text: '書類の束を投げてくる。「今日中」の書類は、なぜか毎日届く。',
    image: 'Characters/DepartmentManager/manager_paper_attack',
    records: [
      { key: 'manager.appear', label: '出会った' },
      { key: 'manager.throw', label: '書類を投げられた' },
      { key: 'manager.dodge', label: '書類攻撃を回避した' },
      { key: 'manager.defeat', label: '撃退した' },
    ],
  },
  coworker: {
    id: 'coworker',
    name: '同僚',
    role: 'ランダムな裏切り・協力イベント',
    text: '味方のときもあれば、そうでないときもある。どちらなのかは本人にも分からない。',
    image: 'Characters/Coworker/coworker_betrayal',
    records: [
      { key: 'coworker.help', label: '助けてもらった' },
      { key: 'coworker.betray', label: '裏切られた' },
      { key: 'coworker.fake', label: 'だまされた' },
    ],
  },
  client: {
    id: 'client',
    name: '取引先（電話魔）',
    role: '電話による妨害',
    text: '「あと1点だけ」が10点ある。電話中はなぜか足が重くなる。',
    image: 'Characters/Client/client_phone_attack',
    records: [{ key: 'client.call', label: '電話攻撃を受けた' }],
  },
  exhaustedBoss: {
    id: 'exhaustedBoss',
    name: '終電を逃した上司',
    role: '特殊なギャグイベント',
    text: '同情を誘いながら近づいてくる。うっかり近づくと、すがりつかれて離してくれない。',
    image: 'Characters/ExhaustedBoss/exhausted_boss_crying',
    records: [
      { key: 'exhaustedBoss.appear', label: '出会った' },
      { key: 'exhaustedBoss.grab', label: '捕まった' },
      { key: 'exhaustedBoss.defeat', label: '撃破した' },
    ],
  },
};

export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
