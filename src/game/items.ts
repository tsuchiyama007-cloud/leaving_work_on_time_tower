import type { ItemData } from '../data/types';

/** アイテム（ItemPickup）。背景と一緒に下りてきて、触れると取得する。 */
export interface Item {
  data: ItemData;
  x: number;
  y: number;
  alive: boolean;
  age: number;
}

export function createItem(): Item {
  return { data: undefined as unknown as ItemData, x: 0, y: 0, alive: false, age: 0 };
}

export function initItem(it: Item, data: ItemData, x: number, y: number): void {
  it.data = data;
  it.x = x;
  it.y = y;
  it.alive = true;
  it.age = 0;
}

export function updateItem(it: Item, dt: number, scrollSpeed: number): void {
  it.age += dt;
  it.y += scrollSpeed * dt;
}
