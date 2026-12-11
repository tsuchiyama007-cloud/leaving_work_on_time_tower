/**
 * オブジェクトプール。弾・敵・障害物を使い回し、毎回の生成・破棄（ガベージ）を減らす。
 * active な要素だけを items に詰めて持つ（順番は保証しない）。
 */
export class Pool<T> {
  readonly items: T[] = [];
  private readonly free: T[] = [];

  constructor(private readonly create: () => T) {}

  spawn(): T {
    const item = this.free.pop() ?? this.create();
    this.items.push(item);
    return item;
  }

  /** 条件に合う要素を回収する。毎フレーム呼んでもメモリを確保しない。 */
  releaseWhere(shouldRelease: (item: T) => boolean): void {
    let write = 0;
    for (let read = 0; read < this.items.length; read++) {
      const item = this.items[read];
      if (shouldRelease(item)) this.free.push(item);
      else this.items[write++] = item;
    }
    this.items.length = write;
  }

  get count(): number {
    return this.items.length;
  }
}
