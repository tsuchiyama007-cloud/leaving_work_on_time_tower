import { Pool } from './pool';

/**
 * 敵の攻撃（紙弾・説教ビーム・社長の書類の雨・机の突進・窓の外の飛来物）。
 * どれも warn（予告）中は当たり判定がなく、予告の表示だけ出る。
 */
export type ShotKind = 'paper' | 'beam' | 'rain' | 'desk' | 'bird' | 'bundle';

export interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  /** 予告の残り（秒）。 */
  warn: number;
  /** ビームなど、作動している残り時間（秒）。0 以下なら時間制限なし。 */
  life: number;
  alive: boolean;
  age: number;
  /** 撃った敵の id（'oniBoss'・'bucho'・'president' など。表示と記録に使う）。 */
  owner: string;
}

export class EnemyShots {
  readonly pool = new Pool<Shot>(() => ({
    kind: 'paper',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    w: 0,
    h: 0,
    warn: 0,
    life: 0,
    alive: false,
    age: 0,
    owner: '',
  }));

  /** ワールドの高さ（ビームの長さに使う）。 */
  constructor(private readonly worldHeight: number) {}

  get items(): Shot[] {
    return this.pool.items;
  }

  private spawn(kind: ShotKind, x: number, y: number, vx: number, vy: number, w: number, h: number, warn: number, life: number): Shot {
    const s = this.pool.spawn();
    s.kind = kind;
    s.x = x;
    s.y = y;
    s.vx = vx;
    s.vy = vy;
    s.w = w;
    s.h = h;
    s.warn = warn;
    s.life = life;
    s.alive = true;
    s.age = 0;
    s.owner = '';
    return s;
  }

  spawnPaper(x: number, y: number, vx: number, vy: number, owner = ''): Shot {
    const s = this.spawn('paper', x, y, vx, vy, 14, 14, 0, 0);
    s.owner = owner;
    return s;
  }

  /** 部長の書類の束（紙弾より大きく、予告の間は当たらない）。 */
  spawnBundle(x: number, y: number, vx: number, vy: number, warn: number, owner: string): Shot {
    const s = this.spawn('bundle', x, y, vx, vy, 22, 18, warn, 0);
    s.owner = owner;
    return s;
  }

  /** 縦一直線のビーム。top から画面下端まで。 */
  spawnBeam(x: number, top: number, w: number, warn: number, life: number, owner = ''): Shot {
    const h = this.worldHeight - top + 20;
    const s = this.spawn('beam', x, top + h / 2, 0, 0, w, h, warn, life);
    s.owner = owner;
    return s;
  }

  /** 上から落ちてくる書類（予告の位置表示つき）。 */
  spawnRain(x: number, vy: number, warn: number): Shot {
    return this.spawn('rain', x, -16, 0, vy, 26, 22, warn, 0);
  }

  spawnDesk(x: number, y: number, vy: number, warn: number): Shot {
    return this.spawn('desk', x, y, 0, vy, 66, 32, warn, 0);
  }

  /** 横から飛んでくるもの（窓の外での回避イベント）。 */
  spawnBird(fromLeft: boolean, y: number, speed: number, warn: number): Shot {
    const x = fromLeft ? -24 : 384;
    return this.spawn('bird', x, y, fromLeft ? speed : -speed, 0, 34, 20, warn, 0);
  }

  update(dt: number): void {
    for (const s of this.pool.items) {
      s.age += dt;
      if (s.warn > 0) {
        s.warn = Math.max(0, s.warn - dt);
        continue;
      }
      if (s.kind === 'beam') {
        s.life -= dt;
        if (s.life <= 0) s.alive = false;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y - s.h > this.worldHeight + 40 || s.y < -200 || s.x < -80 || s.x > 440) s.alive = false;
    }
    this.pool.releaseWhere((s) => !s.alive);
  }

  clear(): void {
    for (const s of this.pool.items) s.alive = false;
    this.pool.releaseWhere((s) => !s.alive);
  }
}

export function shotIsActive(s: Shot): boolean {
  return s.alive && s.warn <= 0;
}
