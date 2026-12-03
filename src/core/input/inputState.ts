// Convierte teclas y mando en lo que necesita la lógica: dirección de movimiento + acciones mantenidas y recién pulsadas.
// Lógica pura (sin Phaser ni DOM): se prueba con tests. Las pulsaciones nuevas se "enganchan" hasta que un paso de
// lógica las consume, así una pulsación muy corta nunca se pierde aunque ocurra entre dos pasos.
import { ACTIONS, DEFAULT_BINDINGS, INPUT, type Action, type Bindings } from '../../data/controls';
import { length, type Vec2 } from '../math/vec2';

export interface PadSnapshot {
  readonly axes: readonly number[];
  readonly buttons: readonly boolean[];
}

export interface StepInput {
  /** Dirección deseada: longitud 0 (quieto) a 1 (a tope). En diagonal nunca pasa de 1. */
  readonly move: Vec2;
  readonly held: Readonly<Record<Action, boolean>>;
  /** Solo en el primer paso tras pulsar (flanco de subida). */
  readonly pressed: Readonly<Record<Action, boolean>>;
}

const blank = (): Record<Action, boolean> => Object.fromEntries(ACTIONS.map((a) => [a, false])) as Record<Action, boolean>;

/** Quita la zona muerta y reescala para que el borde de la zona muerta sea 0 y el tope sea 1. */
export function applyDeadzone(x: number, y: number, dead: number): Vec2 {
  const m = Math.hypot(x, y);
  if (m <= dead) return { x: 0, y: 0 };
  const k = Math.min(1, (m - dead) / (1 - dead)) / m;
  return { x: x * k, y: y * k };
}

export class InputState {
  private keys = new Set<string>();
  private pad: PadSnapshot | null = null;
  private prevHeld = blank();
  private latched = blank();
  private deliveredHeld = blank();

  constructor(private bindings: Bindings = DEFAULT_BINDINGS) {}

  setBindings(b: Bindings): void {
    this.bindings = b;
  }

  keyDown(code: string): void {
    this.keys.add(code);
    for (const a of ACTIONS) if (this.bindings[a].keys.includes(code)) this.latched[a] = true;
  }

  keyUp(code: string): void {
    this.keys.delete(code);
  }

  /** Al perder el foco (cambiar de pestaña) se sueltan todas las teclas: así el personaje no se queda corriendo solo. */
  releaseAll(): void {
    this.keys.clear();
    this.pad = null;
  }

  setPad(snapshot: PadSnapshot | null): void {
    this.pad = snapshot;
    if (!snapshot) return;
    for (const a of ACTIONS) {
      const down = this.bindings[a].pad.some((b) => snapshot.buttons[b] === true);
      if (down && !this.prevHeld[a]) this.latched[a] = true;
    }
  }

  private heldNow(a: Action): boolean {
    const b = this.bindings[a];
    return b.keys.some((k) => this.keys.has(k)) || (this.pad !== null && b.pad.some((i) => this.pad?.buttons[i] === true));
  }

  /** Estado para UN paso de lógica. Llamar una vez por paso. */
  consumeStep(): StepInput {
    const held = blank();
    const pressed = blank();
    for (const a of ACTIONS) {
      const now = this.heldNow(a);
      pressed[a] = this.latched[a] || (now && !this.prevHeld[a]);
      held[a] = now || this.latched[a];
      this.prevHeld[a] = now;
      this.latched[a] = false;
    }
    this.deliveredHeld = held;

    // dirección: teclas/cruceta (digital) o stick (analógico); gana la más fuerte
    let dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    let dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    const dm = Math.hypot(dx, dy);
    if (dm > 1) {
      dx /= dm;
      dy /= dm;
    }
    let move: Vec2 = { x: dx, y: dy };
    if (this.pad) {
      const [ax, ay] = INPUT.stickAxes;
      const stick = applyDeadzone(this.pad.axes[ax] ?? 0, this.pad.axes[ay] ?? 0, INPUT.stickDeadzone);
      if (length(stick) > length(move)) move = stick;
    }
    return { move, held, pressed };
  }

  /** Último estado entregado (para dibujar ayudas sin gastar pulsaciones). */
  get lastHeld(): Readonly<Record<Action, boolean>> {
    return this.deliveredHeld;
  }
}
