// Brazo de entrenamiento: una máquina con un patrón fijo de golpes avisados para PROBAR bloqueo, parry y esquiva.
// No es un enemigo y no tiene IA: apunta al jugador y repite el patrón de `data/trainer.ts`. Lógica pura.
import { TRAINER, type StrikeData } from '../../data/trainer';
import { angleOf, dist, fromAngle, type Vec2 } from '../math/vec2';
import { capsuleHitsCircle, type Circle } from './shapes';
import type { PlayerHit } from './dummy';

export type TrainerState = 'dormant' | 'telegraph' | 'strike' | 'recover' | 'stunned';

export class TrainerArm {
  readonly id = 'trainer';
  state: TrainerState = 'dormant';
  /** Pasos transcurridos en el estado actual. */
  timer = 0;
  /** Hacia dónde apunta (radianes). */
  aim = 0;
  patternIndex = 0;
  enabled = true;
  /** Destello al recibir un golpe del jugador. */
  flash = 0;
  /** Cuántos golpes ha lanzado / le han parado. */
  strikes = 0;
  parried = 0;
  hitsTaken = 0;
  /** ¿Ya golpeó en este golpe? Cada golpe pega como mucho una vez. */
  private struck = false;

  constructor(readonly post: Vec2) {}

  get current(): StrikeData {
    return TRAINER.pattern[this.patternIndex % TRAINER.pattern.length] as StrikeData;
  }

  /** Progreso (0..1) del aviso: sirve para dibujar la advertencia. */
  get telegraphProgress(): number {
    return this.state === 'telegraph' ? Math.min(1, this.timer / this.current.telegraph) : 0;
  }

  hurtbox(): Circle {
    return { x: this.post.x, y: this.post.y, r: TRAINER.hurtRadius };
  }

  /** Cápsula del golpe mientras esté activo; si no, null. */
  strikeShape(): { a: Vec2; b: Vec2; r: number } | null {
    if (this.state !== 'strike') return null;
    const d = fromAngle(this.aim);
    return { a: this.post, b: { x: this.post.x + d.x * TRAINER.reach, y: this.post.y + d.y * TRAINER.reach }, r: TRAINER.strikeRadius };
  }

  /** ¿Este golpe alcanza al círculo? (solo una vez por golpe). */
  strikeHits(target: Circle): boolean {
    const s = this.strikeShape();
    if (!s || this.struck) return false;
    return capsuleHitsCircle(s.a, s.b, s.r, target);
  }

  markStruck(): void {
    this.struck = true;
  }

  /** El jugador paró el golpe a la perfección: la máquina se queda aturdida. */
  stun(): void {
    this.state = 'stunned';
    this.timer = 0;
    this.parried++;
  }

  receiveHit(_h: PlayerHit): void {
    this.flash = 6;
    this.hitsTaken++;
  }

  reset(): void {
    this.state = 'dormant';
    this.timer = 0;
    this.patternIndex = 0;
    this.flash = 0;
    this.strikes = 0;
    this.parried = 0;
    this.hitsTaken = 0;
    this.struck = false;
  }

  step(player: Vec2): void {
    if (this.flash > 0) this.flash--;
    this.timer++;
    const near = this.enabled && dist(player, this.post) <= TRAINER.activationRadius;
    switch (this.state) {
      case 'dormant':
        if (near && this.timer >= TRAINER.restFrames) this.begin(player);
        break;
      case 'telegraph': {
        if (!near) {
          this.state = 'dormant';
          this.timer = 0;
          break;
        }
        if (this.timer < this.current.telegraph - TRAINER.lockAimBefore) this.aim = angleOf({ x: player.x - this.post.x, y: player.y - this.post.y });
        if (this.timer >= this.current.telegraph) {
          this.state = 'strike';
          this.timer = 0;
          this.struck = false;
          this.strikes++;
        }
        break;
      }
      case 'strike':
        if (this.timer >= this.current.active) {
          this.state = 'recover';
          this.timer = 0;
        }
        break;
      case 'recover':
        if (this.timer >= this.current.recover) {
          this.patternIndex++;
          if (this.patternIndex % TRAINER.pattern.length === 0) {
            this.state = 'dormant';
            this.timer = 0;
          } else if (near) {
            this.begin(player);
          } else {
            this.state = 'dormant';
            this.timer = 0;
          }
        }
        break;
      case 'stunned':
        if (this.timer >= TRAINER.stunFrames) {
          this.state = 'dormant';
          this.timer = 0;
          this.patternIndex = 0;
        }
        break;
    }
  }

  private begin(player: Vec2): void {
    this.state = 'telegraph';
    this.timer = 0;
    this.aim = angleOf({ x: player.x - this.post.x, y: player.y - this.post.y });
  }
}
