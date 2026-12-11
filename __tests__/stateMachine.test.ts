import { GameStateMachine } from '../src/game/stateMachine';

describe('GameStateMachine', () => {
  test('Ready → Playing → Cleared の後は GameOver にならない', () => {
    const fsm = new GameStateMachine();
    expect(fsm.state).toBe('Ready');
    expect(fsm.transition('Playing')).toBe(true);
    expect(fsm.transition('Cleared')).toBe(true);
    expect(fsm.transition('GameOver')).toBe(false);
    expect(fsm.state).toBe('Cleared');
    expect(fsm.pause()).toBe(false);
  });

  test('GameOver の後はクリアにならない', () => {
    const fsm = new GameStateMachine();
    fsm.transition('Playing');
    fsm.transition('GameOver');
    expect(fsm.transition('Cleared')).toBe(false);
    expect(fsm.state).toBe('GameOver');
  });

  test('一時停止から元の状態に戻る', () => {
    const fsm = new GameStateMachine();
    expect(fsm.pause()).toBe(true);
    expect(fsm.resume()).toBe(true);
    expect(fsm.state).toBe('Ready');
    fsm.transition('Playing');
    fsm.pause();
    expect(fsm.transition('Cleared')).toBe(false);
    expect(fsm.resume()).toBe(true);
    expect(fsm.state).toBe('Playing');
  });

  test('Ready から直接クリア・ゲームオーバーにはならない', () => {
    const fsm = new GameStateMachine();
    expect(fsm.transition('Cleared')).toBe(false);
    expect(fsm.transition('GameOver')).toBe(false);
  });
});
