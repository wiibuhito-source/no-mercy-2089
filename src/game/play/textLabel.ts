import Phaser from 'phaser';
import { PixelCanvas, type Rgb } from '../../core/pixelCanvas';
import { drawPixelText } from '../../core/pixelText';
import { ensureTexture } from '../menu/canvasTexture';
import { renderText, safeText } from '../../core/pixelText';

export interface LabelLine {
  readonly text: string;
  readonly color: Rgb;
}

/** Texto de píxeles que cambia mientras se juega (contadores, estado): se vuelve a pintar solo cuando el texto cambia. */
export class PixelLabel {
  readonly image: Phaser.GameObjects.Image;
  private readonly tex: Phaser.Textures.CanvasTexture;
  private last = '';

  constructor(
    scene: Phaser.Scene,
    key: string,
    private readonly width: number,
    private readonly height: number,
    private readonly background: { color: Rgb; alpha: number } | null = null,
    private readonly lineHeight = 9
  ) {
    this.tex = scene.textures.createCanvas(key, width, height) as Phaser.Textures.CanvasTexture;
    this.image = scene.add.image(0, 0, key).setOrigin(0, 0);
  }

  setLines(lines: readonly LabelLine[]): void {
    const sig = lines.map((l) => `${l.color}:${l.text}`).join('|');
    if (sig === this.last) return;
    this.last = sig;
    const c = new PixelCanvas(this.width, this.height);
    if (this.background) c.fillRect(0, 0, this.width, this.height, this.background.color, this.background.alpha);
    lines.forEach((l, i) => drawPixelText(c, safeText(l.text), 3, 3 + i * this.lineHeight, { color: l.color, shadow: 0x05020d }));
    const ctx = this.tex.getContext();
    ctx.clearRect(0, 0, this.width, this.height);
    const data = ctx.createImageData(this.width, this.height);
    data.data.set(c.data);
    ctx.putImageData(data, 0, 0);
    this.tex.refresh();
  }
}

/** Imagen de un texto fijo (se crea la textura una sola vez por texto y color). */
export function textImage(scene: Phaser.Scene, rawText: string, color: Rgb, scale = 1): Phaser.GameObjects.Image {
  const text = safeText(rawText);
  const key = `txt:${scale}:${color}:${text}`;
  ensureTexture(scene, key, () => renderText(text, { color, shadow: 0x05020d, scale }));
  return scene.add.image(0, 0, key);
}
