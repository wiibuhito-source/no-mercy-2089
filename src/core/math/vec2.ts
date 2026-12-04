// Vectores 2D y las 8 direcciones del juego (GDD: movimiento en ocho direcciones). Lógica pura, sin Phaser.
export interface Vec2 {
  x: number;
  y: number;
}

export const v2 = (x = 0, y = 0): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const length = (a: Vec2): number => Math.hypot(a.x, a.y);
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Mismo vector con longitud 1 (o cero si es cero). */
export function normalize(a: Vec2): Vec2 {
  const l = length(a);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l };
}

/** Mismo vector pero con longitud máxima `max`. */
export function limit(a: Vec2, max: number): Vec2 {
  const l = length(a);
  return l > max ? scale(a, max / l) : { ...a };
}

export const fromAngle = (angle: number): Vec2 => ({ x: Math.cos(angle), y: Math.sin(angle) });
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x);

/** Diferencia entre dos ángulos, en (-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Las 8 direcciones, en sentido horario en pantalla (el eje y baja):
 * 0 = Este, 1 = Sureste, 2 = Sur, 3 = Suroeste, 4 = Oeste, 5 = Noroeste, 6 = Norte, 7 = Noreste.
 */
export const DIR_COUNT = 8;
export const DIR_NAMES = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'] as const;
export const DIR_ANGLES: readonly number[] = Array.from({ length: DIR_COUNT }, (_, i) => (i * Math.PI) / 4);
export const DIR_VECTORS: readonly Vec2[] = DIR_ANGLES.map((a) => ({ x: Math.round(Math.cos(a) * 1e6) / 1e6, y: Math.round(Math.sin(a) * 1e6) / 1e6 }));

/** La dirección (0..7) más cercana a un ángulo. */
export function dirFromAngle(angle: number): number {
  const t = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.round(t / (Math.PI / 4)) % DIR_COUNT;
}

/** La dirección (0..7) más cercana a un vector (si es cero, devuelve `fallback`). */
export function dirFromVector(v: Vec2, fallback = 0): number {
  return length(v) < 1e-9 ? fallback : dirFromAngle(angleOf(v));
}

/**
 * Cambia de dirección solo cuando el vector se aleja lo bastante de la actual: evita parpadeos entre dos direcciones
 * cuando el mando queda justo en el borde. `margin` en radianes (de 0 a PI/8).
 */
export function dirWithHysteresis(current: number, v: Vec2, margin = 0.2): number {
  if (length(v) < 1e-9) return current;
  const a = angleOf(v);
  const off = Math.abs(angleDiff(DIR_ANGLES[current] ?? 0, a));
  return off <= Math.PI / 8 + margin ? current : dirFromAngle(a);
}
