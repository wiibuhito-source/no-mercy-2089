// Lee teclado y mando y se lo da a la lógica (InputState). Las teclas se leen con `KeyboardEvent.code` (posición física),
// así WASD funciona igual en cualquier distribución de teclado. Los autorepetidos de una tecla mantenida se ignoran.
// El ratón entra igual que una tecla ('Mouse0' = clic izquierdo, 'Mouse2' = clic derecho...), así cualquier acción puede ir en ratón.
import { InputState } from '../../core/input/inputState';
import { ACTIONS, DEFAULT_BINDINGS, type Bindings } from '../../data/controls';

export interface DebugKeys {
  onToggleDebug(): void;
  onReset(): void;
  onToggleTrainer(): void;
}

export class InputReader {
  readonly state: InputState;
  /** ¿Se mantiene ESC? (salir al menú al mantenerla un rato). */
  escHeld = false;
  /** Hay un mando conectado. */
  padConnected = false;
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;
  private readonly onMouseDown: (e: MouseEvent) => void;
  private readonly onMouseUp: (e: MouseEvent) => void;
  private readonly onContextMenu: (e: Event) => void;
  private bindings: Bindings;

  constructor(private readonly keys: DebugKeys, bindings: Bindings = DEFAULT_BINDINGS) {
    this.bindings = bindings;
    this.state = new InputState(bindings);
    this.onKeyDown = (e) => {
      if (this.isGameKey(e.code) || e.code === 'F1') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') this.escHeld = true;
      else if (e.code === 'F1') this.keys.onToggleDebug();
      else if (e.code === 'KeyR' && !this.isBound(e.code)) this.keys.onReset();
      else if (e.code === 'KeyT' && !this.isBound(e.code)) this.keys.onToggleTrainer();
      this.state.keyDown(e.code);
    };
    this.onKeyUp = (e) => {
      if (e.code === 'Escape') this.escHeld = false;
      this.state.keyUp(e.code);
    };
    this.onBlur = () => {
      this.escHeld = false;
      this.state.releaseAll();
    };
    this.onMouseDown = (e) => {
      const code = `Mouse${e.button}`;
      if (!this.isBound(code)) return;
      e.preventDefault(); // evita el desplazamiento automático del clic de rueda y el cambio de foco
      this.state.keyDown(code);
    };
    this.onMouseUp = (e) => this.state.keyUp(`Mouse${e.button}`);
    // el clic derecho no debe abrir el menú del navegador mientras se juega
    this.onContextMenu = (e) => e.preventDefault();
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private isBound(code: string): boolean {
    return ACTIONS.some((a) => this.bindings[a].keys.includes(code));
  }

  private isGameKey(code: string): boolean {
    return this.isBound(code) || code === 'Space';
  }

  /** Lee el mando (una vez por fotograma de pantalla). */
  poll(): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads).find((p): p is Gamepad => p !== null && p.connected);
    this.padConnected = pad !== undefined;
    this.state.setPad(pad ? { axes: pad.axes, buttons: pad.buttons.map((b) => b.pressed) } : null);
  }

  destroy(): void {
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
