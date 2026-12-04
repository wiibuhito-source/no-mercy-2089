// Controles por defecto (datos, no código). El mapa de acciones es reconfigurable (GDD 17): aquí solo van los valores por defecto.
// Teclas: `KeyboardEvent.code` (posición física de la tecla: WASD funciona igual en teclado español, inglés, etc.).
// Ratón: se guarda como 'Mouse0' (clic izquierdo), 'Mouse1' (rueda pulsada), 'Mouse2' (clic derecho), 'Mouse3'/'Mouse4' (laterales);
// van en la misma lista que las teclas, así cualquier acción puede ir en teclado o en ratón.
// Mando: índices del mapa estándar de la Gamepad API (0=A 1=B 2=X 3=Y 4=LB 5=RB 6=LT 7=RT 10=L3 12-15=cruceta).
export const ACTIONS = ['up', 'down', 'left', 'right', 'run', 'light', 'heavy', 'guard', 'dodge', 'interact'] as const;
export type Action = (typeof ACTIONS)[number];

export interface ActionBinding {
  readonly keys: readonly string[];
  readonly pad: readonly number[];
}

export type Bindings = Readonly<Record<Action, ActionBinding>>;

export const DEFAULT_BINDINGS: Bindings = {
  up: { keys: ['KeyW', 'ArrowUp'], pad: [12] },
  down: { keys: ['KeyS', 'ArrowDown'], pad: [13] },
  left: { keys: ['KeyA', 'ArrowLeft'], pad: [14] },
  right: { keys: ['KeyD', 'ArrowRight'], pad: [15] },
  run: { keys: ['ShiftLeft', 'ShiftRight'], pad: [5, 10] },
  light: { keys: ['Mouse0'], pad: [2] },
  heavy: { keys: ['Mouse2'], pad: [3] },
  guard: { keys: ['KeyF'], pad: [4, 6] },
  dodge: { keys: ['Space'], pad: [0] },
  interact: { keys: ['KeyE'], pad: [1] }
};

/** Nombre de cada acción para mostrar en pantalla. */
export const ACTION_LABELS: Readonly<Record<Action, string>> = {
  up: 'ARRIBA',
  down: 'ABAJO',
  left: 'IZQUIERDA',
  right: 'DERECHA',
  run: 'CORRER',
  light: 'GOLPE NORMAL',
  heavy: 'GOLPE FUERTE',
  guard: 'BLOQUEAR / PARRY',
  dodge: 'ESQUIVAR',
  interact: 'INTERACTUAR'
};

/** Cuántas teclas/botones de ratón y cuántos botones de mando puede tener cada acción a la vez. */
export const BINDING_SLOTS = { keys: 2, pad: 2 } as const;

/** Teclas que el juego se reserva (no se pueden asignar): ESC cancela/sale y las F son atajos de depuración. */
export const RESERVED_KEYS: readonly string[] = ['Escape', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'];

/** Donde se guardan los controles personalizados (navegador: localStorage). */
export const BINDINGS_STORAGE_KEY = 'nm2089.controls.v1';

export const INPUT = {
  /** Zona muerta del stick: por debajo de esto no se mueve (los sticks nunca quedan en 0 exacto). */
  stickDeadzone: 0.22,
  /** Eje horizontal y vertical del stick izquierdo en el mapa estándar. */
  stickAxes: [0, 1] as const
} as const;
