// Maniquí y saco de entrenamiento: reciben golpes, se bambolean con un muelle y cuentan el daño. Lógica pura.
import type { DummyData } from '../../data/trainer';
import { STEP_S } from '../time/fixedStep';
import { normalize, type Vec2 } from '../math/vec2';
import type { Circle } from './shapes';

export interface PlayerHit {
  readonly damage: number;
  /** Posición de quien golpea (para empujar hacia el lado contrario). */
  readonly from: Vec2;
  readonly knockback: number;
  readonly counter: boolean;
}

export class Dummy {
  readonly id: string;
  /** Desplazamiento actual respecto a su sitio. */
  ox = 0;
  oy = 0;
  private vx = 0;
  private vy = 0;
  /** Pasos de destello blanco tras un golpe. */
  flash = 0;
  /** Última dirección de golpe (para inclinar el dibujo). */
  hits = 0;
  totalDamage = 0;
  lastDamage = 0;

  constructor(
    id: string,
    readonly home: Vec2,
    readonly data: DummyData
  ) {
    this.id = id;
  }

  get x(): number {
    return this.home.x + this.ox;
  }

  get y(): number {
    return this.home.y + this.oy;
  }

  /** Dónde pueden pegarle. */
  hurtbox(): Circle {
    return { x: this.x, y: this.y, r: this.data.radius };
  }

  /** Cuerpo sólido (no se puede atravesar): usa el sitio fijo, no el bamboleo. */
  solid(): Circle {
    return { x: this.home.x, y: this.home.y, r: this.data.radius };
  }

  receiveHit(h: PlayerHit): void {
    const away = normalize({ x: this.x - h.from.x, y: this.y - h.from.y });
    const push = h.knockback * this.data.pushFactor;
    this.vx += away.x * push;
    this.vy += away.y * push;
    this.flash = 6;
    this.hits++;
    this.totalDamage += h.damage;
    this.lastDamage = h.damage;
  }

  step(): void {
    const { stiffness: k, damping: c, maxDisp } = this.data;
    this.vx += (-k * this.ox - c * this.vx) * STEP_S;
    this.vy += (-k * this.oy - c * this.vy) * STEP_S;
    this.ox += this.vx * STEP_S;
    this.oy += this.vy * STEP_S;
    const d = Math.hypot(this.ox, this.oy);
    if (d > maxDisp) {
      this.ox *= maxDisp / d;
      this.oy *= maxDisp / d;
    }
    if (this.flash > 0) this.flash--;
  }

  reset(): void {
    this.ox = this.oy = this.vx = this.vy = 0;
    this.flash = 0;
    this.hits = 0;
    this.totalDamage = 0;
    this.lastDamage = 0;
  }
}
