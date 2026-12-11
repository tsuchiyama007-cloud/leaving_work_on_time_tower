import type { GameState } from './types';

/**
 * 1プレイの状態遷移を一元管理する（MASTER_PROMPT 7章）。
 * - Ready → Playing
 * - Ready / Playing → Paused → 元の状態
 * - Playing → Cleared / GameOver（終了状態。以後は遷移しない）
 * 許されない遷移は無視して false を返すので、クリアとゲームオーバーが同時に起きない。
 */
const ALLOWED: Record<GameState, GameState[]> = {
  Ready: ['Playing', 'Paused'],
  Playing: ['Paused', 'Cleared', 'GameOver'],
  Paused: ['Ready', 'Playing'],
  Cleared: [],
  GameOver: [],
};

export class GameStateMachine {
  private current: GameState = 'Ready';
  private beforePause: GameState = 'Ready';

  get state(): GameState {
    return this.current;
  }

  get isEnded(): boolean {
    return this.current === 'Cleared' || this.current === 'GameOver';
  }

  transition(next: GameState): boolean {
    if (!ALLOWED[this.current].includes(next)) return false;
    if (this.current === 'Paused' && next !== this.beforePause) return false;
    if (next === 'Paused') this.beforePause = this.current;
    this.current = next;
    return true;
  }

  pause(): boolean {
    return this.transition('Paused');
  }

  resume(): boolean {
    if (this.current !== 'Paused') return false;
    return this.transition(this.beforePause);
  }
}
