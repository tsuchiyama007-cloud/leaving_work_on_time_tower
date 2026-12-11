import type { Box } from './types';

/** 中心座標で表した2つの矩形が重なっているか。 */
export function overlaps(a: Box, b: Box): boolean {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
}
