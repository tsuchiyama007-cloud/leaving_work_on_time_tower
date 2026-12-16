/** 効果音の種類（ファイルは assets/sounds/<id>.wav）。データ（演出など）から参照するので、音の再生処理とは分けておく。 */
export type SoundId = 'hit' | 'defeat' | 'damage' | 'shield' | 'item' | 'ability' | 'warning' | 'clear' | 'gameover' | 'boss' | 'reaction';
