// Reconfigurar controles (GDD 17: mapa de acciones reconfigurable). Funciones puras: devuelven un mapa nuevo.
import { ACTIONS, DEFAULT_BINDINGS, type Action, type Bindings } from '../../data/controls';

/** Asigna una tecla a una acción. Si otra acción la usaba, se la quita (una tecla no puede hacer dos cosas). */
export function bindKey(bindings: Bindings, action: Action, code: string, slot = 0): Bindings {
  const next = {} as Record<Action, { keys: readonly string[]; pad: readonly number[] }>;
  for (const a of ACTIONS) {
    const keys = bindings[a].keys.filter((k) => k !== code);
    next[a] = { keys, pad: bindings[a].pad };
  }
  const keys = [...next[action].keys];
  keys.splice(Math.min(slot, keys.length), keys[slot] !== undefined ? 1 : 0, code);
  next[action] = { keys, pad: next[action].pad };
  return next;
}

/** Asigna un botón del mando a una acción (quitándoselo a las demás). */
export function bindPadButton(bindings: Bindings, action: Action, button: number): Bindings {
  const next = {} as Record<Action, { keys: readonly string[]; pad: readonly number[] }>;
  for (const a of ACTIONS) next[a] = { keys: bindings[a].keys, pad: bindings[a].pad.filter((b) => b !== button) };
  next[action] = { keys: next[action].keys, pad: [button, ...next[action].pad.slice(1)] };
  return next;
}

export const resetBindings = (): Bindings => DEFAULT_BINDINGS;

/** Acciones sin ninguna tecla (la persona no podría hacerlas con teclado). */
export function unboundActions(bindings: Bindings): Action[] {
  return ACTIONS.filter((a) => bindings[a].keys.length === 0);
}

/** Nombre corto de una tecla para mostrar en pantalla. */
export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = { Space: 'ESPACIO', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'INTRO', Escape: 'ESC', ControlLeft: 'CTRL', AltLeft: 'ALT', Tab: 'TAB' };
  return map[code] ?? code.toUpperCase();
}
