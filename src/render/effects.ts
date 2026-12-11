import type { GameEvent } from '../game/types';
import { CONFETTI } from './palette';
import type { Painter } from './painter';

/**
 * 見た目だけのエフェクト（紙吹雪・火花・被弾フラッシュ・画面の揺れ）。
 * ゲームの結果には影響しないので Math.random を使ってよい。
 */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  spin: number;
  rot: number;
}

const MAX_PARTICLES = 300;

export class Effects {
  private readonly particles: Particle[] = [];
  private readonly free: Particle[] = [];
  /** 被弾フラッシュの残り（0〜1）。 */
  damageFlash = 0;
  shake = 0;

  handle(events: readonly GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'enemyDefeated':
          this.burst(e.x, e.y, 26, CONFETTI, 180);
          break;
        case 'obstacleDestroyed':
          this.burst(e.x, e.y, 16, ['#ffffff', '#e5e7eb', '#cbd5e1'], 150);
          break;
        case 'hitEnemy':
        case 'hitObstacle':
          this.burst(e.x, e.y, 4, ['#ffffff'], 90);
          break;
        case 'blocked':
          this.burst(e.x, e.y, 3, ['#9ca3af'], 70);
          break;
        case 'playerDamaged':
          this.damageFlash = 1;
          this.shake = 6;
          this.burst(e.x, e.y, 10, ['#e2463b', '#ffffff'], 120);
          break;
        case 'shielded':
          this.burst(e.x, e.y, 14, ['#38bdf8', '#e0f2fe'], 150);
          this.shake = 3;
          break;
        case 'itemPicked':
          this.burst(e.x, e.y, 10, ['#facc15', '#ffffff'], 110);
          break;
        case 'ability':
          this.burst(e.x, e.y, 24, ['#86efac', '#22c55e', '#ffffff'], 170);
          break;
        case 'bossHit':
          this.burst(e.x, e.y, 3, ['#ffffff', '#facc15'], 90);
          break;
        case 'bossDefeated':
          this.burst(e.x, e.y, 80, CONFETTI, 320);
          this.shake = 10;
          break;
        case 'cleared':
          this.burst(e.x, e.y - 40, 60, CONFETTI, 260);
          break;
        case 'gameOver':
          this.burst(e.x, e.y, 30, ['#ffffff', '#cbd5e1', '#94a3b8'], 160);
          break;
        default:
          break;
      }
    }
  }

  update(dt: number): void {
    this.damageFlash = Math.max(0, this.damageFlash - dt * 3);
    this.shake = Math.max(0, this.shake - dt * 30);
    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.free.push(p);
        continue;
      }
      p.vy += 260 * dt;
      p.vx *= 1 - 1.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      this.particles[write++] = p;
    }
    this.particles.length = write;
  }

  draw(p: Painter): void {
    for (const q of this.particles) {
      const s = q.size * Math.min(1, q.life / (q.maxLife * 0.5));
      p.save();
      p.translate(q.x, q.y);
      p.rotate(q.rot);
      p.rect(-s / 2, -s / 3, s, (s * 2) / 3, q.color);
      p.restore();
    }
  }

  private burst(x: number, y: number, count: number, colors: readonly string[], speed: number): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const q = this.free.pop() ?? ({} as Particle);
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      q.x = x;
      q.y = y;
      q.vx = Math.cos(a) * v;
      q.vy = Math.sin(a) * v - speed * 0.4;
      q.maxLife = 0.5 + Math.random() * 0.4;
      q.life = q.maxLife;
      q.size = 4 + Math.random() * 5;
      q.color = colors[Math.floor(Math.random() * colors.length)];
      q.spin = (Math.random() - 0.5) * 20;
      q.rot = Math.random() * Math.PI;
      this.particles.push(q);
    }
  }
}
