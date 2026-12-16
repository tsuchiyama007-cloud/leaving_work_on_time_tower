/** ゲーム全体で使う基本の型。座標はすべて「ワールド座標」（横幅 360 の論理単位）。 */

export interface Size {
  w: number;
  h: number;
}

/** 当たり判定用の矩形（中心座標＋幅・高さ）。見た目の大きさとは別に持つ。 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 1プレイの状態。遷移は GameStateMachine だけが行う。 */
export type GameState = 'Ready' | 'Playing' | 'Paused' | 'Cleared' | 'GameOver';

/** 1ステップ分の入力。入力の取り方（タッチ・キーボード）はここに変換してから渡す。 */
export interface InputFrame {
  /** 前のステップからのドラッグ量（ワールド座標）。 */
  moveDx: number;
  /** キーボードなどの左右押しっぱなし。 */
  holdLeft: boolean;
  holdRight: boolean;
  /** 攻撃ボタンを押しているか。 */
  fire: boolean;
  /** 特殊能力ボタンを押した（押した瞬間だけ true）。 */
  ability: boolean;
}

export const EMPTY_INPUT: InputFrame = { moveDx: 0, holdLeft: false, holdRight: false, fire: false, ability: false };

/** 表示側（エフェクト・効果音）に伝える出来事。ロジックは結果を待たない。 */
export type GameEventType =
  | 'shoot'
  | 'hitEnemy'
  | 'hitObstacle'
  | 'blocked'
  | 'enemyDefeated'
  | 'obstacleDestroyed'
  | 'playerDamaged'
  | 'cleared'
  | 'gameOver'
  | 'shielded'
  | 'itemPicked'
  | 'ability'
  | 'overtimeStart'
  | 'overtimeEnd'
  | 'eventWarn'
  | 'eventBegin'
  | 'routeChosen'
  | 'goalArrived'
  | 'bossHit'
  | 'bossDefeated'
  | 'warning'
  /** 敵が現れた（id：敵の id）。 */
  | 'enemyAppeared'
  /** 社長が攻撃の予告を始めた（id：攻撃の種類）。 */
  | 'bossAttack'
  /** 社長の HP が半分を切った。 */
  | 'bossHalf'
  /** 部長が書類の束を投げた。 */
  | 'bundleThrown'
  /** 終電を逃した上司に捕まった。 */
  | 'grabbed'
  /** 同僚イベントの結果（id：help／betray／fake／fakeReveal）。 */
  | 'coworker';

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  /**
   * 補足（何が起きたか）。enemyAppeared・enemyDefeated：敵の id、playerDamaged：当たったものの id、
   * eventBegin：イベントの id、bossAttack：攻撃の種類、coworker：結果。表示（リアクション演出）に使う。
   */
  id?: string;
}
