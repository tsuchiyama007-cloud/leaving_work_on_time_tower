/** 称号（GAME_SPEC 13.2）。実績や社員レベルで解放され、ホーム・リザルトに表示される。 */
export interface TitleData {
  id: string;
  name: string;
  howTo: string;
}

export const TITLES: TitleData[] = [
  { id: 'newcomer', name: '期待の新人', howTo: '最初から' },
  { id: 'teiji', name: '定時の人', howTo: '実績「初めての定時退社」' },
  { id: 'pacifist', name: '平和主義者', howTo: '実績「平和主義者」' },
  { id: 'flawless', name: '無傷の帰宅者', howTo: '実績「無傷の帰宅」' },
  { id: 'survivor', name: '崖っぷち社員', howTo: '実績「ギリギリセーフ」' },
  { id: 'oniHunter', name: '上司キラー', howTo: '実績「上司キラー」' },
  { id: 'shredder', name: '人間シュレッダー', howTo: '実績「シュレッダー」' },
  { id: 'minimalist', name: 'ミニマリスト', howTo: '実績「手ぶらで帰る」' },
  { id: 'skilled', name: '能力者', howTo: '実績「能力者」' },
  { id: 'escapeArtist', name: '脱出の達人', howTo: '実績「全ゴール制覇」' },
  { id: 'accountant', name: '経理の鬼', howTo: '実績「交通費の鬼」' },
  { id: 'diligent', name: '皆勤賞', howTo: '実績「皆勤賞」' },
  { id: 'chief', name: '係長', howTo: '社員レベル 5' },
  { id: 'director', name: '部長', howTo: '社員レベル 10' },
  { id: 'executive', name: '定時取締役', howTo: '社員レベル 20' },
];

/** 社員レベルで解放される称号。 */
export const LEVEL_TITLES: { level: number; title: string }[] = [
  { level: 5, title: 'chief' },
  { level: 10, title: 'director' },
  { level: 20, title: 'executive' },
];

export function titleById(id: string): TitleData | undefined {
  return TITLES.find((t) => t.id === id);
}
