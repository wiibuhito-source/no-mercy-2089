import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../../core/version';
import { PAL } from '../../data/menuPalette';
import { createBackdrop } from '../menu/backdrop';
import { fadeToScene } from '../sceneTransition';
import { textImage } from '../play/textLabel';

const PANEL = { x: 130, y: 62, w: 220, h: 146 };
const BTN = { w: 150, h: 24, gap: 8, firstY: 112 };

/** Opciones de la pantalla de Ajustes (a medida que haya más ajustes, se añaden aquí). */
const ITEMS = [
  { label: 'CONTROLES', go: 'ControlsScene' },
  { label: 'VOLVER', go: 'MenuScene' }
] as const;

/** Ajustes: de momento solo CONTROLES (reconfigurar teclado, ratón y mando) y VOLVER. */
export class SettingsScene extends Phaser.Scene {
  private busy = false;
  private selected = 0;
  private gfx!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('SettingsScene');
  }

  create(): void {
    this.busy = false;
    this.selected = 0;
    this.labels = [];
    this.cameras.main.fadeIn(250, 0, 0, 0);
    createBackdrop(this);
    this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, 0x000000, 0.6).setOrigin(0, 0).setDepth(100);

    const panel = this.add.graphics().setDepth(101);
    panel.fillStyle(0x07030f, 0.85).fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    panel.lineStyle(1, PAL.cyan, 0.9).strokeRect(PANEL.x + 0.5, PANEL.y + 0.5, PANEL.w - 1, PANEL.h - 1);
    textImage(this, 'AJUSTES', PAL.cyan, 2).setPosition(BASE_WIDTH / 2, PANEL.y + 22).setDepth(102);

    this.gfx = this.add.graphics().setDepth(102);
    ITEMS.forEach((item, i) => {
      const { x, y } = this.buttonPos(i);
      this.labels.push(textImage(this, item.label, PAL.white).setOrigin(0, 0.5).setPosition(x + 16, y + BTN.h / 2).setDepth(103));
      this.add
        .rectangle(x, y, BTN.w, BTN.h, 0x000000, 0.001)
        .setOrigin(0, 0)
        .setDepth(104)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => {
          this.select(i);
          this.activate();
        });
    });
    textImage(this, 'FLECHAS Y INTRO O RATON   ESC VUELVE', 0x8a8fb5)
      .setPosition(BASE_WIDTH / 2, PANEL.y + PANEL.h - 12)
      .setDepth(102);
    this.redraw();

    // Pequeña espera para que la pulsación de ENTER del menú no active esta pantalla al instante
    this.time.delayedCall(250, () => {
      const kb = this.input.keyboard;
      if (!kb) return;
      kb.on('keydown-ESC', () => this.leave('MenuScene'));
      kb.on('keydown-BACKSPACE', () => this.leave('MenuScene'));
      kb.on('keydown-UP', () => this.select(this.selected - 1));
      kb.on('keydown-W', () => this.select(this.selected - 1));
      kb.on('keydown-DOWN', () => this.select(this.selected + 1));
      kb.on('keydown-S', () => this.select(this.selected + 1));
      kb.on('keydown-ENTER', () => this.activate());
      kb.on('keydown-SPACE', () => this.activate());
    });
  }

  private buttonPos(i: number): { x: number; y: number } {
    return { x: Math.round((BASE_WIDTH - BTN.w) / 2), y: BTN.firstY + i * (BTN.h + BTN.gap) };
  }

  private select(i: number): void {
    const next = (i + ITEMS.length) % ITEMS.length;
    if (next === this.selected) return;
    this.selected = next;
    this.redraw();
  }

  private redraw(): void {
    this.gfx.clear();
    ITEMS.forEach((_, i) => {
      const { x, y } = this.buttonPos(i);
      const on = i === this.selected;
      this.gfx.fillStyle(PAL.magenta, on ? 0.55 : 0.2).fillRect(x, y, BTN.w, BTN.h);
      this.gfx.fillStyle(PAL.cyan, on ? 1 : 0.35).fillRect(x, y, 3, BTN.h);
    });
  }

  private activate(): void {
    const item = ITEMS[this.selected];
    if (item) this.leave(item.go);
  }

  private leave(scene: string): void {
    if (this.busy) return;
    this.busy = true;
    fadeToScene(this, scene);
  }
}
