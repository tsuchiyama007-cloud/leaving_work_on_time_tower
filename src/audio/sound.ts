import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { GameEvent } from '../game/types';
import type { SoundId } from './soundIds';

/**
 * 効果音（AudioManager）。仮の効果音（合成した WAV）を使っている。差し替えるときは assets/sounds/ のファイルを置き換える。
 * - サウンドのオン・オフは setSoundEnabled で切り替える（ホーム画面・一時停止画面のボタン）
 * - ゲームの出来事（GameEvent）から鳴らす音を決める
 */
const SOURCES: Record<SoundId, number> = {
  hit: require('../../assets/sounds/hit.wav'),
  defeat: require('../../assets/sounds/defeat.wav'),
  damage: require('../../assets/sounds/damage.wav'),
  shield: require('../../assets/sounds/shield.wav'),
  item: require('../../assets/sounds/item.wav'),
  ability: require('../../assets/sounds/ability.wav'),
  warning: require('../../assets/sounds/warning.wav'),
  clear: require('../../assets/sounds/clear.wav'),
  gameover: require('../../assets/sounds/gameover.wav'),
  boss: require('../../assets/sounds/boss.wav'),
  reaction: require('../../assets/sounds/reaction.wav'),
};

export type { SoundId };

const VOLUME: Partial<Record<SoundId, number>> = { hit: 0.35, item: 0.7, warning: 0.8, reaction: 0.9 };
/** 同じ音を続けて鳴らす最短間隔（秒）。連射で音が鳴りっぱなしにならないように。 */
const MIN_INTERVAL: Partial<Record<SoundId, number>> = { hit: 0.09, item: 0.06 };

let enabled = true;
let players: Partial<Record<SoundId, AudioPlayer>> = {};
const lastPlayed: Partial<Record<SoundId, number>> = {};
let initialized = false;

export function initSound(): void {
  if (initialized) return;
  initialized = true;
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  try {
    for (const id of Object.keys(SOURCES) as SoundId[]) {
      const p = createAudioPlayer(SOURCES[id]);
      p.volume = VOLUME[id] ?? 1;
      players[id] = p;
    }
  } catch {
    // 音が出せない環境でも、ゲームは続けられるようにする
    players = {};
  }
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

export function playSound(id: SoundId): void {
  if (!enabled) return;
  const p = players[id];
  if (!p) return;
  const now = Date.now() / 1000;
  const min = MIN_INTERVAL[id] ?? 0.03;
  if ((lastPlayed[id] ?? 0) + min > now) return;
  lastPlayed[id] = now;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // 再生に失敗しても無視する
  }
}

/** ゲームの出来事に合わせて鳴らす。 */
export function playForEvents(events: readonly GameEvent[]): void {
  for (const e of events) {
    switch (e.type) {
      case 'hitEnemy':
      case 'hitObstacle':
      case 'bossHit':
        playSound('hit');
        break;
      case 'enemyDefeated':
      case 'obstacleDestroyed':
        playSound('defeat');
        break;
      case 'playerDamaged':
        playSound('damage');
        break;
      case 'shielded':
        playSound('shield');
        break;
      case 'itemPicked':
      case 'routeChosen':
      case 'goalArrived':
        playSound('item');
        break;
      case 'ability':
        playSound('ability');
        break;
      case 'eventWarn':
      case 'overtimeStart':
      case 'warning':
        playSound('warning');
        break;
      case 'bossDefeated':
        playSound('boss');
        break;
      case 'cleared':
        playSound('clear');
        break;
      case 'gameOver':
        playSound('gameover');
        break;
      default:
        break;
    }
  }
}
