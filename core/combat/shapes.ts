// Formas de golpe y de cuerpo (círculos y cápsulas) y sus cruces. Lógica pura.
import { angleDiff, angleOf, type Vec2 } from '../math/vec2';

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export function circlesOverlap(a: Circle, b: Circle): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
}

/** Distancia del punto p al segmento a-b. */
export function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const l2 = abx * abx + aby * aby;
  const t = l2 < 1e-9 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/** Cápsula (segmento con grosor) contra círculo: un golpe "alargado" como el del brazo de entrenamiento. */
export function capsuleHitsCircle(a: Vec2, b: Vec2, radius: number, c: Circle): boolean {
  return distToSegment(c, a, b) < radius + c.r;
}

/** ¿`point` está dentro del arco de `facing` (radianes) abierto `arc` a cada lado, visto desde `origin`? */
export function withinArc(origin: Vec2, point: Vec2, facing: number, arc: number): boolean {
  return Math.abs(angleDiff(facing, angleOf({ x: point.x - origin.x, y: point.y - origin.y }))) <= arc;
}
