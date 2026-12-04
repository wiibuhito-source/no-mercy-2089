// Ayudas para los tests de la sala de pruebas (no es un test).
import { ACTIONS, type Action } from '../src/data/controls';
import type { StepInput } from '../src/core/input/inputState';
import { TileGrid } from '../src/core/world/tilemap';

const none = (): Record<Action, boolean> => Object.fromEntries(ACTIONS.map((a) => [a, false])) as Record<Action, boolean>;

/** Un paso de entrada: `held` = acciones mantenidas, `pressed` = recién pulsadas, `move` = dirección. */
export function inp(opts: { move?: { x: number; y: number }; held?: Action[]; pressed?: Action[] } = {}): StepInput {
  const held = none();
  const pressed = none();
  for (const a of opts.held ?? []) held[a] = true;
  for (const a of opts.pressed ?? []) {
    pressed[a] = true;
    held[a] = true;
  }
  return { move: opts.move ?? { x: 0, y: 0 }, held, pressed };
}

export const IDLE = inp();

/** Habitación vacía de w x h tiles con paredes alrededor. */
export function emptyGrid(w = 20, h = 14): TileGrid {
  const solid: boolean[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) solid.push(x === 0 || y === 0 || x === w - 1 || y === h - 1);
  return new TileGrid(w, h, solid);
}
