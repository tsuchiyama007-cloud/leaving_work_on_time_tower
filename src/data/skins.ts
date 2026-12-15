/**
 * スキン（見た目の色違い）。性能は変わらない（デイリーでも使える）。
 * 各キャラクターの最初のスキン（price 0）は最初から使える。
 */
export interface SkinData {
  id: string;
  characterId: string;
  name: string;
  price: number;
  colors: {
    suit: string;
    tie: string;
    shirt: string;
    hair: string;
    /** キャラクターの特徴（眼鏡・ヒゲ・サングラスなど）の色。 */
    accent: string;
  };
}

export const SKINS: SkinData[] = [
  { id: 'newbie-default', characterId: 'newbie', name: 'リクルートスーツ', price: 0, colors: { suit: '#24407a', tie: '#e2463b', shirt: '#ffffff', hair: '#3a2a20', accent: '#24407a' } },
  { id: 'newbie-gray', characterId: 'newbie', name: 'グレースーツ', price: 150, colors: { suit: '#4b5563', tie: '#3b82f6', shirt: '#ffffff', hair: '#3a2a20', accent: '#4b5563' } },
  { id: 'newbie-coolbiz', characterId: 'newbie', name: 'クールビズ', price: 250, colors: { suit: '#e0f2fe', tie: '#e0f2fe', shirt: '#e0f2fe', hair: '#3a2a20', accent: '#7dd3fc' } },
  { id: 'clerk-default', characterId: 'clerk', name: '事務服', price: 0, colors: { suit: '#7c3aed', tie: '#fbbf24', shirt: '#ffffff', hair: '#1f2937', accent: '#111827' } },
  { id: 'clerk-cardigan', characterId: 'clerk', name: 'カーディガン', price: 200, colors: { suit: '#d6b98c', tie: '#16a34a', shirt: '#ffffff', hair: '#5b3a29', accent: '#111827' } },
  { id: 'manager-default', characterId: 'manager', name: '管理職スーツ', price: 0, colors: { suit: '#374151', tie: '#b91c1c', shirt: '#f9fafb', hair: '#6b7280', accent: '#374151' } },
  { id: 'manager-golf', characterId: 'manager', name: '接待ゴルフ', price: 250, colors: { suit: '#15803d', tie: '#fde047', shirt: '#fef9c3', hair: '#6b7280', accent: '#15803d' } },
  { id: 'legend-default', characterId: 'legend', name: '伝説のスーツ', price: 0, colors: { suit: '#0f172a', tie: '#facc15', shirt: '#ffffff', hair: '#0f172a', accent: '#111827' } },
  { id: 'legend-white', characterId: 'legend', name: '白いスーツ', price: 400, colors: { suit: '#f8fafc', tie: '#ef4444', shirt: '#0f172a', hair: '#0f172a', accent: '#111827' } },
];

export function skinById(id: string): SkinData | undefined {
  return SKINS.find((s) => s.id === id);
}

export function defaultSkinFor(characterId: string): SkinData {
  return SKINS.find((s) => s.characterId === characterId && s.price === 0) ?? SKINS[0];
}
