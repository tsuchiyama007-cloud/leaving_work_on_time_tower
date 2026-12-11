/** 社長ボス（GAME_SPEC 11章）。数値はプレイテストで調整する。 */
export const PRESIDENT = {
  name: '巨大社長',
  hp: 70,
  size: { w: 120, h: 96 },
  hitbox: { w: 104, h: 80 },
  /** 画面上部で止まる位置。 */
  y: 130,
  /** 横移動の速さ。 */
  sideSpeed: 50,
  /** 攻撃前の予告時間（秒）。 */
  warnTime: 1.0,
  /** 攻撃後の反撃チャンス（攻撃しない時間）（秒）。 */
  recoverTime: 1.6,
  score: 2000,
  /** 書類の雨：落ちてくる書類の数と、必ず空ける隙間の数。 */
  rainCount: 9,
  rainGaps: 2,
  /** 説教ビームの本数と幅。 */
  beamCount: 2,
  beamWidth: 40,
  beamTime: 0.6,
  /** 机の突進の速さ。 */
  deskSpeed: 280,
} as const;
