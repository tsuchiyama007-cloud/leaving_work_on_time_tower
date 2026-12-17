import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

/**
 * あらすじ・チュートリアルの音（BGM とナレーション）。音声は scripts/make-story-audio.py で作る。
 * 音が出せない環境でも画面は進む（字幕で読める）。
 */
export const STORY_AUDIO = require('../../assets/story/story.mp3');
export const TUTORIAL_BGM = require('../../assets/story/tutorial_bgm.mp3');
export const TUTORIAL_VOICE: Record<string, number> = {
  move: require('../../assets/story/tutorial_move.mp3'),
  attack: require('../../assets/story/tutorial_attack.mp3'),
  enemies: require('../../assets/story/tutorial_enemies.mp3'),
  obstacles: require('../../assets/story/tutorial_obstacles.mp3'),
  items: require('../../assets/story/tutorial_items.mp3'),
  goal: require('../../assets/story/tutorial_goal.mp3'),
};

export function startTrack(source: number, opts: { loop?: boolean; volume?: number } = {}): AudioPlayer | null {
  try {
    const p = createAudioPlayer(source);
    p.loop = !!opts.loop;
    p.volume = opts.volume ?? 1;
    p.play();
    return p;
  } catch {
    return null;
  }
}

export function stopTrack(p: AudioPlayer | null): void {
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    // 止められなくても続ける
  }
}

/** 再生位置（秒）。取れなければ null。 */
export function trackTime(p: AudioPlayer | null): number | null {
  if (!p) return null;
  try {
    return p.playing || p.currentTime > 0 ? p.currentTime : null;
  } catch {
    return null;
  }
}
