// Física del movimiento del jugador: acelera, frena y gira con agilidad; nunca más rápido en diagonal. Lógica pura.
import { PLAYER } from '../../data/player';
import { dot, length, type Vec2 } from '../math/vec2';

/**
 * Acerca la velocidad actual a la deseada (`wish` de longitud 0..1 por `maxSpeed`). Acelera al arrancar, frena al soltar
 * y acelera más al invertir el sentido (giro ágil).
 */
export function approachVelocity(v: Vec2, wish: Vec2, maxSpeed: number, dt: number, params: Pick<typeof PLAYER, 'accel' | 'decel' | 'turnBoost'> = PLAYER): Vec2 {
  const target = { x: wish.x * maxSpeed, y: wish.y * maxSpeed };
  const dx = target.x - v.x;
  const dy = target.y - v.y;
  const dl = Math.hypot(dx, dy);
  if (dl < 1e-6) return { ...v };
  const wishing = length(target) > 1e-6;
  let a = wishing ? params.accel : params.decel;
  if (wishing && length(v) > 1e-6 && dot(v, target) < 0) a *= params.turnBoost;
  const step = Math.min(dl, a * dt);
  return { x: v.x + (dx / dl) * step, y: v.y + (dy / dl) * step };
}

/** Desplazamiento por paso de una esquiva: arranca rápido y frena (suma exactamente la distancia). */
export function dodgeProfile(frames: number, distance: number): number[] {
  const raw = Array.from({ length: frames }, (_, i) => Math.pow(1 - i / frames, 1.6));
  const total = raw.reduce((s, n) => s + n, 0);
  return raw.map((n) => (n / total) * distance);
}
