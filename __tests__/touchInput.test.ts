import { TouchInput } from '../src/input/TouchInput';

describe('TouchInput', () => {
  function make() {
    const input = new TouchInput();
    input.worldPerPixel = 0.5;
    input.sensitivity = 1;
    input.attackZone = { cx: 300, cy: 700, r: 60 };
    return input;
  }

  test('攻撃ボタンの外でのドラッグは移動になる', () => {
    const input = make();
    input.down(1, 100, 600);
    input.move(1, 140);
    const f = input.consume();
    expect(f.moveDx).toBe(20);
    expect(f.fire).toBe(false);
    expect(input.consume().moveDx).toBe(0);
  });

  test('移動しながら攻撃ボタンを押せる（マルチタッチ）', () => {
    const input = make();
    const changes: boolean[] = [];
    input.onFireChange = (v) => changes.push(v);
    input.down(1, 100, 600);
    input.down(2, 310, 690);
    input.move(1, 80);
    input.move(2, 200); // 攻撃の指を動かしても移動しない
    const f = input.consume();
    expect(f.fire).toBe(true);
    expect(f.moveDx).toBe(-10);
    input.up(2);
    expect(input.consume().fire).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  test('リセットで押しっぱなしが残らない', () => {
    const input = make();
    input.down(2, 300, 700);
    input.key('left', true);
    input.reset();
    const f = input.consume();
    expect(f.fire).toBe(false);
    expect(f.holdLeft).toBe(false);
  });
});
