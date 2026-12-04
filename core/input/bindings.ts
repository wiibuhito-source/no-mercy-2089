// Reconfigurar controles (GDD 17: mapa de acciones reconfigurable). Funciones puras: devuelven un mapa nuevo.
// Cada acción tiene hasta 2 teclas/botones de ratón y hasta 2 botones de mando (ver BINDING_SLOTS).
import { ACTIONS, BINDING_SLOTS, DEFAULT_BINDINGS, RESERVED_KEYS, type Action, type Bindings } from '../../data/controls';

type Lists<T> = Record<Action, T[]>;

/** Pone `value` en el hueco `slot` de `action`. Si otra acción ya lo usaba, se INTERCAMBIAN (la otra se queda con lo que había en ese hueco). */
function assign<T extends string | number>(lists: Lists<T>, action: Action, slot: number, value: T, maxSlots: number): void {
  const s = Math.max(0, Math.min(slot, maxSlots - 1));
  const old = lists[action][s];
  let holder: { a: Action; i: number } | null = null;
  for (const a of ACTIONS) {
    const i = lists[a].indexOf(value);
    if (i >= 0) {
      holder = { a, i };
      break;
    }
  }
  if (holder && holder.a === action && holder.i === s) return;
  if (holder) {
    if (old !== undefined) lists[holder.a][holder.i] = old;
    else lists[holder.a].splice(holder.i, 1);
  }
  if (s < lists[action].length) lists[action][s] = value;
  else lists[action].push(value);
}

function toLists(bindings: Bindings): { keys: Lists<string>; pad: Lists<number> } {
  const keys = {} as Lists<string>;
  const pad = {} as Lists<number>;
  for (const a of ACTIONS) {
    keys[a] = [...bindings[a].keys];
    pad[a] = [...bindings[a].pad];
  }
  return { keys, pad };
}

function fromLists(keys: Lists<string>, pad: Lists<number>): Bindings {
  const out = {} as Record<Action, { keys: readonly string[]; pad: readonly number[] }>;
  for (const a of ACTIONS) out[a] = { keys: keys[a], pad: pad[a] };
  return out;
}

/** Asigna una tecla o botón de ratón a un hueco de una acción. Una tecla no puede hacer dos cosas: si otra acción la tenía, se intercambian. */
export function bindKey(bindings: Bindings, action: Action, code: string, slot = 0): Bindings {
  const l = toLists(bindings);
  assign(l.keys, action, slot, code, BINDING_SLOTS.keys);
  return fromLists(l.keys, l.pad);
}

/** Asigna un botón del mando a un hueco de una acción (con el mismo intercambio). */
export function bindPadButton(bindings: Bindings, action: Action, button: number, slot = 0): Bindings {
  const l = toLists(bindings);
  assign(l.pad, action, slot, button, BINDING_SLOTS.pad);
  return fromLists(l.keys, l.pad);
}

/** Vacía un hueco (tecla/ratón o mando). */
export function clearSlot(bindings: Bindings, action: Action, device: 'keys' | 'pad', slot: number): Bindings {
  const l = toLists(bindings);
  (l[device][action] as unknown[]).splice(slot, 1);
  return fromLists(l.keys, l.pad);
}

/** ¿Qué OTRA acción (o la misma en otro hueco) usa ya esa tecla/botón? Sirve para avisar de un intercambio. */
export function whoUsesKey(bindings: Bindings, code: string): Action | null {
  return ACTIONS.find((a) => bindings[a].keys.includes(code)) ?? null;
}
export function whoUsesPad(bindings: Bindings, button: number): Action | null {
  return ACTIONS.find((a) => bindings[a].pad.includes(button)) ?? null;
}

export const resetBindings = (): Bindings => DEFAULT_BINDINGS;

/** Acciones sin ninguna tecla ni botón de ratón. */
export function unboundActions(bindings: Bindings): Action[] {
  return ACTIONS.filter((a) => bindings[a].keys.length === 0);
}

/** Acciones que no se pueden hacer de ninguna manera (ni teclado/ratón ni mando). */
export function unreachableActions(bindings: Bindings): Action[] {
  return ACTIONS.filter((a) => bindings[a].keys.length === 0 && bindings[a].pad.length === 0);
}

/** ¿Es una tecla que el juego se reserva? */
export const isReservedKey = (code: string): boolean => RESERVED_KEYS.includes(code);

/** ¿Es un botón del ratón (y no una tecla)? */
export const isMouseCode = (code: string): boolean => /^Mouse\d+$/.test(code);

/** Nombre corto de una tecla o botón de ratón para mostrar en pantalla. */
export function keyLabel(code: string): string {
  if (isMouseCode(code)) {
    const n = Number(code.slice(5));
    const names: Record<number, string> = { 0: 'CLIC IZQ', 1: 'CLIC RUEDA', 2: 'CLIC DER', 3: 'RATON ATRAS', 4: 'RATON ADEL' };
    return names[n] ?? `RATON ${n + 1}`;
  }
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6).toUpperCase()}`;
  const map: Record<string, string> = {
    Space: 'ESPACIO',
    ShiftLeft: 'SHIFT',
    ShiftRight: 'SHIFT DER',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Enter: 'INTRO',
    Escape: 'ESC',
    ControlLeft: 'CTRL',
    ControlRight: 'CTRL DER',
    AltLeft: 'ALT',
    AltRight: 'ALT GR',
    Tab: 'TAB',
    Backspace: 'RETROCESO',
    CapsLock: 'BLOQ MAYUS',
    Comma: ',',
    Period: '.',
    Minus: '-',
    Slash: '/'
  };
  return map[code] ?? code.toUpperCase();
}

/** Nombre de un botón del mando (mapa estándar de la Gamepad API). */
export function padLabel(button: number): string {
  const names: Record<number, string> = {
    0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'SELECT', 9: 'START', 10: 'L3', 11: 'R3',
    12: 'CRUZ ARR', 13: 'CRUZ ABA', 14: 'CRUZ IZQ', 15: 'CRUZ DER', 16: 'HOME'
  };
  return names[button] ?? `BOTON ${button}`;
}

// ---------------------------------------------------------------- guardar y cargar

/** Pasa los controles a texto para guardarlos. */
export function serializeBindings(bindings: Bindings): string {
  return JSON.stringify({ v: 1, bindings });
}

/**
 * Lee controles guardados. Es a prueba de datos rotos o viejos: lo que no sea válido vuelve al valor por defecto de esa acción,
 * y si una tecla aparece en dos acciones se la queda la primera. Nunca lanza error.
 */
export function parseBindings(raw: string | null): Bindings {
  if (!raw) return DEFAULT_BINDINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_BINDINGS;
  }
  const stored = (data as { bindings?: Record<string, { keys?: unknown; pad?: unknown }> } | null)?.bindings;
  if (!stored || typeof stored !== 'object') return DEFAULT_BINDINGS;
  const seenKeys = new Set<string>();
  const seenPad = new Set<number>();
  const keys = {} as Lists<string>;
  const pad = {} as Lists<number>;
  for (const a of ACTIONS) {
    const entry = stored[a];
    const validKeys = Array.isArray(entry?.keys) && (entry.keys as unknown[]).every((k) => typeof k === 'string' && k.length > 0 && k.length < 24);
    const validPad = Array.isArray(entry?.pad) && (entry.pad as unknown[]).every((b) => Number.isInteger(b) && (b as number) >= 0 && (b as number) < 32);
    const ks = validKeys ? (entry?.keys as string[]) : [...DEFAULT_BINDINGS[a].keys];
    const ps = validPad ? (entry?.pad as number[]) : [...DEFAULT_BINDINGS[a].pad];
    keys[a] = ks.filter((k) => !isReservedKey(k) && !seenKeys.has(k) && seenKeys.add(k)).slice(0, BINDING_SLOTS.keys);
    pad[a] = ps.filter((b) => !seenPad.has(b) && seenPad.add(b)).slice(0, BINDING_SLOTS.pad);
  }
  return fromLists(keys, pad);
}
