import Phaser from 'phaser';
import { bindKey, bindPadButton, clearSlot, isReservedKey, keyLabel, padLabel, resetBindings, unreachableActions, whoUsesKey, whoUsesPad } from '../../core/input/bindings';
import { BASE_HEIGHT, BASE_WIDTH } from '../../core/version';
import { ACTIONS, ACTION_LABELS, type Action, type Bindings } from '../../data/controls';
import { PAL } from '../../data/menuPalette';
import { loadBindings, saveBindings } from '../bindingsStore';
import { createBackdrop } from '../menu/backdrop';
import { fadeToScene } from '../sceneTransition';
import { textImage } from '../play/textLabel';

// Ajustes > Controles: una tabla con todas las acciones. Cada acción tiene 2 huecos de teclado/ratón y 2 huecos de mando.
// Se hace clic (o INTRO) en un hueco, se pulsa lo que se quiera y queda guardado al instante. Lo que se asigna aquí lo usa la sala de pruebas.
// La lógica de asignar, intercambiar y guardar está en core/input/bindings.ts (con tests); esta escena solo dibuja y lee pulsaciones.

const PANEL = { x: 14, y: 8, w: 452, h: 254 };
const COLS = [
  { device: 'keys', slot: 0, x: 140 },
  { device: 'keys', slot: 1, x: 216 },
  { device: 'pad', slot: 0, x: 306 },
  { device: 'pad', slot: 1, x: 382 }
] as const;
const CELL = { w: 70, h: 13 };
const ROW0 = 58;
const ROW_H = 15;
const BUTTONS = [
  { id: 'reset', label: 'RESTAURAR', x: 122, w: 110 },
  { id: 'back', label: 'VOLVER', x: 248, w: 110 }
] as const;
const BTN = { y: 232, h: 18 };
/** Tras empezar a escuchar, se ignora lo que llegue en este tiempo (ms): así el propio clic/INTRO que abrió el hueco no se asigna. */
const ARM_MS = 150;
const ROWS = ACTIONS.length;

interface Capture {
  readonly action: Action;
  readonly device: 'keys' | 'pad';
  readonly slot: number;
  readonly armedAt: number;
}
interface Status {
  readonly text: string;
  readonly color: number;
}

export class ControlsScene extends Phaser.Scene {
  private bindings!: Bindings;
  /** Fila 0..ROWS-1 = acciones (col 0..3); fila ROWS = botones (col 0..1). */
  private sel = { row: 0, col: 0 };
  private capture: Capture | null = null;
  private message: Status | null = null;
  private busy = false;
  private readyAt = 0;
  private blinkOn = true;
  private padPrev: boolean[] = [];
  private gfx!: Phaser.GameObjects.Graphics;
  private dyn!: Phaser.GameObjects.Container;
  private cleanups: Array<() => void> = [];

  constructor() {
    super('ControlsScene');
  }

  create(): void {
    this.busy = false;
    this.capture = null;
    this.message = null;
    this.sel = { row: 0, col: 0 };
    this.padPrev = [];
    this.blinkOn = true;
    this.bindings = loadBindings();
    this.readyAt = performance.now() + 250;
    this.cameras.main.fadeIn(250, 0, 0, 0);
    createBackdrop(this);
    this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, 0x000000, 0.7).setOrigin(0, 0).setDepth(100);

    const panel = this.add.graphics().setDepth(101);
    panel.fillStyle(0x07030f, 0.9).fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    panel.lineStyle(1, PAL.cyan, 0.9).strokeRect(PANEL.x + 0.5, PANEL.y + 0.5, PANEL.w - 1, PANEL.h - 1);
    panel.fillStyle(PAL.cyan, 0.25).fillRect(24, 53, PANEL.w - 20, 1);
    textImage(this, 'CONTROLES', PAL.cyan, 2).setPosition(BASE_WIDTH / 2, 26).setDepth(102);
    textImage(this, 'ACCION', 0x8a8fb5).setOrigin(0, 0.5).setPosition(28, 45).setDepth(102);
    textImage(this, 'TECLADO / RATON', PAL.aqua).setPosition((140 + 216 + CELL.w) / 2, 45).setDepth(102);
    textImage(this, 'MANDO', PAL.pink).setPosition((306 + 382 + CELL.w) / 2, 45).setDepth(102);

    this.gfx = this.add.graphics().setDepth(102);
    this.dyn = this.add.container(0, 0).setDepth(103);
    this.buildHitZones();
    this.redraw();
    this.listen();
  }

  // ---------------------------------------------------------------- zonas del ratón

  private buildHitZones(): void {
    for (let r = 0; r < ROWS; r++) {
      COLS.forEach((c, ci) => {
        this.zone(c.x, this.rowY(r), CELL.w, CELL.h, (p) => {
          if (this.capture) return; // si ya se está escuchando, el clic lo recoge el oyente de ventana (se asigna)
          this.setSel(r, ci);
          if (p.rightButtonDown()) this.clearSelected();
          else if (p.leftButtonDown()) this.startCapture();
        }, () => {
          if (!this.capture) this.setSel(r, ci);
        });
      });
    }
    BUTTONS.forEach((b, bi) => {
      this.zone(b.x, BTN.y, b.w, BTN.h, (p) => {
        if (this.capture || !p.leftButtonDown()) return;
        this.setSel(ROWS, bi);
        this.pressButton(bi);
      }, () => {
        if (!this.capture) this.setSel(ROWS, bi);
      });
    });
  }

  private zone(x: number, y: number, w: number, h: number, down: (p: Phaser.Input.Pointer) => void, over: () => void): void {
    this.add
      .rectangle(x, y, w, h, 0x000000, 0.001)
      .setOrigin(0, 0)
      .setDepth(104)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', down)
      .on('pointerover', over);
  }

  // ---------------------------------------------------------------- teclado y ratón de ventana

  private listen(): void {
    const onKey = (e: KeyboardEvent): void => this.onKey(e);
    const onMouse = (e: MouseEvent): void => this.onMouse(e);
    const onMenu = (e: Event): void => e.preventDefault();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onMouse);
    window.addEventListener('contextmenu', onMenu);
    this.cleanups = [
      () => window.removeEventListener('keydown', onKey),
      () => window.removeEventListener('mousedown', onMouse),
      () => window.removeEventListener('contextmenu', onMenu)
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanups.forEach((fn) => fn()));
  }

  private onKey(e: KeyboardEvent): void {
    if (this.busy || performance.now() < this.readyAt) return;
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    if (this.capture) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.cancelCapture();
        return;
      }
      if (isReservedKey(e.code)) {
        this.say('ESA TECLA ES DEL JUEGO: ELIGE OTRA', 0xff7a96);
        return;
      }
      if (this.capture.device !== 'keys' || performance.now() - this.capture.armedAt < ARM_MS) return;
      e.preventDefault();
      this.commitKey(e.code);
      return;
    }
    switch (e.code) {
      case 'ArrowUp':
        this.moveSel(-1, 0);
        break;
      case 'ArrowDown':
        this.moveSel(1, 0);
        break;
      case 'ArrowLeft':
        this.moveSel(0, -1);
        break;
      case 'ArrowRight':
        this.moveSel(0, 1);
        break;
      case 'Enter':
      case 'Space':
        if (this.sel.row === ROWS) this.pressButton(this.sel.col);
        else this.startCapture();
        break;
      case 'Delete':
      case 'Backspace':
        this.clearSelected();
        break;
      case 'Escape':
        this.leave();
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  private onMouse(e: MouseEvent): void {
    const cap = this.capture;
    if (!cap || cap.device !== 'keys' || performance.now() - cap.armedAt < ARM_MS) return;
    e.preventDefault();
    this.commitKey(`Mouse${e.button}`);
  }

  // ---------------------------------------------------------------- selección y acciones

  private rowY(r: number): number {
    return ROW0 + r * ROW_H;
  }

  private setSel(row: number, col: number): void {
    if (row === this.sel.row && col === this.sel.col) return;
    this.sel = { row, col };
    this.redraw();
  }

  private moveSel(dr: number, dc: number): void {
    let { row, col } = this.sel;
    const lastRow = ROWS;
    row = Math.max(0, Math.min(lastRow, row + dr));
    const cols = row === ROWS ? BUTTONS.length : COLS.length;
    col = Math.max(0, Math.min(cols - 1, col + dc));
    this.message = null;
    this.setSel(row, col);
    this.redraw();
  }

  private selectedCell(): { action: Action; device: 'keys' | 'pad'; slot: number } | null {
    const action = ACTIONS[this.sel.row];
    const col = COLS[this.sel.col];
    if (!action || !col || this.sel.row >= ROWS) return null;
    return { action, device: col.device, slot: col.slot };
  }

  private startCapture(): void {
    const cell = this.selectedCell();
    if (!cell) return;
    this.capture = { ...cell, armedAt: performance.now() };
    this.padPrev = [];
    this.message = null;
    if (cell.device === 'pad' && !this.currentPad()) this.say('NO VEO NINGUN MANDO: CONECTALO Y PULSA UN BOTON', 0xffd36b);
    this.redraw();
  }

  private cancelCapture(): void {
    this.capture = null;
    this.say('CANCELADO', 0x8a8fb5);
  }

  private clearSelected(): void {
    const cell = this.selectedCell();
    if (!cell) return;
    const list = this.bindings[cell.action][cell.device];
    if (list[cell.slot] === undefined) return;
    this.bindings = clearSlot(this.bindings, cell.action, cell.device, cell.slot);
    this.persist(`${ACTION_LABELS[cell.action]}: HUECO VACIADO`, 0x9ad0ff);
  }

  private pressButton(i: number): void {
    const b = BUTTONS[i];
    if (!b) return;
    if (b.id === 'back') {
      this.leave();
      return;
    }
    this.bindings = resetBindings();
    this.persist('CONTROLES RESTAURADOS A LOS DE FABRICA', 0x4fffc0);
  }

  private commitKey(code: string): void {
    const cap = this.capture;
    if (!cap) return;
    const old = this.bindings[cap.action].keys[cap.slot];
    const other = whoUsesKey(this.bindings, code);
    this.bindings = bindKey(this.bindings, cap.action, code, cap.slot);
    this.capture = null;
    this.persist(this.describe(keyLabel(code), cap.action, other, old !== undefined), 0x4fffc0);
  }

  private commitPad(button: number): void {
    const cap = this.capture;
    if (!cap) return;
    const old = this.bindings[cap.action].pad[cap.slot];
    const other = whoUsesPad(this.bindings, button);
    this.bindings = bindPadButton(this.bindings, cap.action, button, cap.slot);
    this.capture = null;
    this.persist(this.describe(padLabel(button), cap.action, other, old !== undefined), 0x4fffc0);
  }

  /** Frase de lo que acaba de pasar (asignado, intercambiado o quitado a otra acción). */
  private describe(input: string, action: Action, other: Action | null, hadOld: boolean): string {
    if (other === null) return `${input} ASIGNADO A ${ACTION_LABELS[action]}`;
    if (other === action) return `${input} MOVIDO DE HUECO`;
    return hadOld ? `${input} ESTABA EN ${ACTION_LABELS[other]}: INTERCAMBIADOS` : `${input} ESTABA EN ${ACTION_LABELS[other]}: SE LO HE QUITADO`;
  }

  private persist(text: string, color: number): void {
    saveBindings(this.bindings);
    this.say(text, color);
  }

  private say(text: string, color: number): void {
    this.message = { text, color };
    this.redraw();
  }

  private leave(): void {
    if (this.busy) return;
    this.busy = true;
    fadeToScene(this, 'SettingsScene');
  }

  // ---------------------------------------------------------------- mando

  private currentPad(): Gamepad | undefined {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    return pads.find((p): p is Gamepad => p !== null && p.connected);
  }

  update(time: number): void {
    // parpadeo del hueco que está escuchando
    const on = Math.floor(time / 320) % 2 === 0;
    if (this.capture && on !== this.blinkOn) {
      this.blinkOn = on;
      this.redraw();
    }
    const cap = this.capture;
    const pad = this.currentPad();
    if (!pad) {
      this.padPrev = [];
      return;
    }
    const now = pad.buttons.map((b) => b.pressed);
    if (cap && cap.device === 'pad' && performance.now() - cap.armedAt >= ARM_MS) {
      const idx = now.findIndex((down, i) => down && !this.padPrev[i]);
      if (idx >= 0) this.commitPad(idx);
    }
    this.padPrev = now;
  }

  // ---------------------------------------------------------------- dibujo

  private cellLabel(action: Action, device: 'keys' | 'pad', slot: number): string | null {
    if (device === 'keys') {
      const code = this.bindings[action].keys[slot];
      return code === undefined ? null : keyLabel(code).slice(0, 11);
    }
    const button = this.bindings[action].pad[slot];
    return button === undefined ? null : padLabel(button);
  }

  private text(text: string, x: number, y: number, color: number, left = false): void {
    const img = textImage(this, text, color).setOrigin(left ? 0 : 0.5, 0.5).setPosition(x, y);
    this.dyn.add(img);
  }

  private redraw(): void {
    const g = this.gfx;
    g.clear();
    this.dyn.removeAll(true);
    const missing = unreachableActions(this.bindings);

    for (let r = 0; r < ROWS; r++) {
      const action = ACTIONS[r];
      if (!action) continue;
      const y = this.rowY(r);
      const rowSelected = this.sel.row === r;
      if (rowSelected) g.fillStyle(PAL.indigo, 0.55).fillRect(24, y - 1, PANEL.w - 20, CELL.h + 2);
      const lost = missing.includes(action);
      this.text(ACTION_LABELS[action], 28, y + CELL.h / 2, lost ? 0xff7a96 : rowSelected ? PAL.white : 0xcfc8f0, true);

      COLS.forEach((c, ci) => {
        const isSel = rowSelected && this.sel.col === ci;
        const listening = this.capture !== null && this.capture.action === action && this.capture.device === c.device && this.capture.slot === c.slot;
        const label = this.cellLabel(action, c.device, c.slot);
        g.fillStyle(listening ? PAL.amber : PAL.dusk, listening ? 0.35 : 0.9).fillRect(c.x, y, CELL.w, CELL.h);
        if (isSel || listening) g.lineStyle(1, listening ? PAL.amber : PAL.cyan, 1).strokeRect(c.x + 0.5, y + 0.5, CELL.w - 1, CELL.h - 1);
        const cy = y + CELL.h / 2;
        if (listening) {
          if (this.blinkOn) this.text('PULSA', c.x + CELL.w / 2, cy, PAL.sun);
        } else if (label === null) {
          this.text('-', c.x + CELL.w / 2, cy, lost ? 0xff7a96 : 0x6a6a9a);
        } else {
          this.text(label, c.x + CELL.w / 2, cy, c.device === 'keys' ? PAL.aqua : PAL.pink);
        }
      });
    }

    BUTTONS.forEach((b, bi) => {
      const on = this.sel.row === ROWS && this.sel.col === bi;
      g.fillStyle(PAL.magenta, on ? 0.55 : 0.22).fillRect(b.x, BTN.y, b.w, BTN.h);
      g.fillStyle(PAL.cyan, on ? 1 : 0.35).fillRect(b.x, BTN.y, 3, BTN.h);
      this.text(b.label, b.x + b.w / 2 + 1, BTN.y + BTN.h / 2, PAL.white);
    });

    const status = this.statusLine(missing);
    this.text(status.text, BASE_WIDTH / 2, 218, status.color);
  }

  private statusLine(missing: readonly Action[]): Status {
    const cap = this.capture;
    if (cap) {
      const what = ACTION_LABELS[cap.action];
      const base = cap.device === 'keys' ? `PULSA UNA TECLA O CLIC DEL RATON PARA ${what}` : `PULSA UN BOTON DEL MANDO PARA ${what}`;
      return { text: `${base}   ESC CANCELA`, color: PAL.sun };
    }
    if (this.message) return this.message;
    if (missing.length > 0) return { text: `OJO: SIN CONTROL ${missing.map((a) => ACTION_LABELS[a]).join(' Y ')}`, color: 0xff7a96 };
    return { text: 'CLIC O INTRO PARA CAMBIAR   SUPR O CLIC DER VACIA   ESC VUELVE', color: 0x8a8fb5 };
  }
}
