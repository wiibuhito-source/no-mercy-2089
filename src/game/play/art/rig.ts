// Esqueleto de Adrián visto desde ARRIBA (cenital pura, GDD): una pose describe dónde están torso, cabeza, manos y pies.
// Coordenadas locales en píxeles: x = hacia donde mira, y = hacia su derecha (en pantalla, mirando al Este, la derecha es el Sur).
// Lógica pura (sin Phaser): el pintado vive en adrianTopDown.ts y las animaciones en adrianAnims.ts.
import { lerp, type Vec2 } from '../../../core/math/vec2';

export interface Pose {
  /** Giro de los hombros respecto a las caderas (radianes). Positivo = hombro DERECHO hacia delante. */
  twist: number;
  /** Cuánto se adelanta (o echa atrás) el torso y la cabeza (px). */
  lean: number;
  /** 0 = de pie, 1 = muy agachado (el torso se encoge). */
  crouch: number;
  /** Desplazamiento de la cabeza respecto al torso. */
  headX: number;
  headY: number;
  /** Posición objetivo de cada mano (el codo se calcula solo). */
  lHand: Vec2;
  rHand: Vec2;
  lFoot: Vec2;
  rFoot: Vec2;
  /** Mano abierta (para desviar un golpe) en lugar de puño. */
  openRHand: boolean;
  /** Brillo blanco del cuerpo (golpe recibido, parry): 0..1. */
  glow: number;
}

export const STANCE: Pose = {
  twist: 0,
  lean: 0,
  crouch: 0,
  headX: 1.2,
  headY: 0,
  lHand: { x: 6.8, y: -5.4 },
  rHand: { x: 6.8, y: 5.4 },
  lFoot: { x: 3.2, y: -3.3 },
  rFoot: { x: -3.2, y: 3.3 },
  openRHand: false,
  glow: 0
};

const mix2 = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

/** Mezcla dos poses (t = 0 -> a, t = 1 -> b). */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    twist: lerp(a.twist, b.twist, t),
    lean: lerp(a.lean, b.lean, t),
    crouch: lerp(a.crouch, b.crouch, t),
    headX: lerp(a.headX, b.headX, t),
    headY: lerp(a.headY, b.headY, t),
    lHand: mix2(a.lHand, b.lHand, t),
    rHand: mix2(a.rHand, b.rHand, t),
    lFoot: mix2(a.lFoot, b.lFoot, t),
    rFoot: mix2(a.rFoot, b.rFoot, t),
    openRHand: t < 0.5 ? a.openRHand : b.openRHand,
    glow: lerp(a.glow, b.glow, t)
  };
}

/** Crea una pose a partir de la base cambiando solo lo indicado. */
export function pose(over: Partial<Pose>, base: Pose = STANCE): Pose {
  return { ...base, ...over };
}

export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
