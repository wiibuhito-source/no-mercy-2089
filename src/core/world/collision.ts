// Colisiones de un círculo (el cuerpo) contra los tiles sólidos, con deslizamiento por las paredes. Lógica pura.
import type { TileGrid } from './tilemap';

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Saca el círculo de dentro de los tiles sólidos que toca. Devuelve true si tuvo que empujarlo. */
export function pushOutOfSolids(grid: TileGrid, c: Circle): boolean {
  const ts = grid.tileSize;
  let moved = false;
  for (let iter = 0; iter < 3; iter++) {
    let any = false;
    const x0 = Math.floor((c.x - c.r) / ts);
    const x1 = Math.floor((c.x + c.r) / ts);
    const y0 = Math.floor((c.y - c.r) / ts);
    const y1 = Math.floor((c.y + c.r) / ts);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!grid.isSolid(tx, ty)) continue;
        const left = tx * ts;
        const top = ty * ts;
        const nx = Math.min(Math.max(c.x, left), left + ts);
        const ny = Math.min(Math.max(c.y, top), top + ts);
        const dx = c.x - nx;
        const dy = c.y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= c.r * c.r) continue;
        any = true;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          const push = c.r - d;
          c.x += (dx / d) * push;
          c.y += (dy / d) * push;
        } else {
          // el centro está dentro del tile: sale por el lado más cercano
          const toLeft = c.x - left;
          const toRight = left + ts - c.x;
          const toTop = c.y - top;
          const toBottom = top + ts - c.y;
          const m = Math.min(toLeft, toRight, toTop, toBottom);
          if (m === toLeft) c.x = left - c.r;
          else if (m === toRight) c.x = left + ts + c.r;
          else if (m === toTop) c.y = top - c.r;
          else c.y = top + ts + c.r;
        }
      }
    }
    if (!any) break;
    moved = true;
  }
  return moved;
}

/**
 * Mueve el círculo (dx, dy) en pasos pequeños (nunca más de un tercio de su radio por paso, así no atraviesa paredes ni a
 * mucha velocidad) y lo desliza por las paredes. Devuelve el movimiento real conseguido.
 */
export function moveCircle(grid: TileGrid, c: Circle, dx: number, dy: number): { x: number; y: number; hit: boolean } {
  const startX = c.x;
  const startY = c.y;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / (c.r / 3)));
  let hit = false;
  for (let i = 0; i < steps; i++) {
    c.x += dx / steps;
    c.y += dy / steps;
    if (pushOutOfSolids(grid, c)) hit = true;
  }
  return { x: c.x - startX, y: c.y - startY, hit };
}
