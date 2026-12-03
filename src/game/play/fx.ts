// Efectos visuales del juego: chispas de golpe, onda de parry, polvo, estela de golpe, imágenes fantasma de la esquiva y
// textos flotantes. Se crean con imágenes pequeñas que se animan y desaparecen solas.
import Phaser from 'phaser';
import type { Rgb } from '../../core/pixelCanvas';
import type { AttackId } from '../../data/attacks';
import { PAL } from '../../data/menuPalette';
import { ensureTexture } from '../menu/canvasTexture';
import { renderDust, renderParryRing, renderSlash, renderSpark } from './art/propsArt';
import { textImage } from './textLabel';

export type SparkKind = 'white' | 'counter' | 'block';
const SPARK_COLORS: Record<SparkKind, Rgb> = { white: 0xffe9a8, counter: 0xffa23a, block: PAL.cyan };
const SLASH_ARC: Record<AttackId, { radius: number; sweep: number }> = {
  light1: { radius: 14, sweep: 1.1 },
  light2: { radius: 15, sweep: 1.3 },
  light3: { radius: 14, sweep: 2.2 },
  heavy: { radius: 20, sweep: 2.6 }
};

const FX_DEPTH = 8000;

interface Fx {
  readonly img: Phaser.GameObjects.Image;
  age: number;
  readonly life: number;
  readonly update: (fx: Fx, k: number) => void;
}

export class FxLayer {
  private readonly list: Fx[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    for (const kind of Object.keys(SPARK_COLORS) as SparkKind[]) for (let i = 0; i < 6; i++) ensureTexture(scene, `fx-spark-${kind}-${i}`, () => renderSpark(i, SPARK_COLORS[kind]));
    for (let i = 0; i < 8; i++) ensureTexture(scene, `fx-ring-${i}`, () => renderParryRing(i));
    for (let i = 0; i < 4; i++) ensureTexture(scene, `fx-dust-${i}`, () => renderDust(i));
    for (const id of Object.keys(SLASH_ARC) as AttackId[]) ensureTexture(scene, `fx-slash-${id}`, () => renderSlash(SLASH_ARC[id].radius, SLASH_ARC[id].sweep));
  }

  private add(img: Phaser.GameObjects.Image, lifeMs: number, update: Fx['update']): void {
    img.setDepth(FX_DEPTH);
    this.list.push({ img, age: 0, life: lifeMs, update });
  }

  spark(x: number, y: number, kind: SparkKind): void {
    const img = this.scene.add.image(x, y, `fx-spark-${kind}-0`);
    this.add(img, 130, (fx, k) => fx.img.setTexture(`fx-spark-${kind}-${Math.min(5, Math.floor(k * 6))}`));
  }

  parryRing(x: number, y: number): void {
    const img = this.scene.add.image(x, y, 'fx-ring-0').setBlendMode(Phaser.BlendModes.ADD);
    this.add(img, 260, (fx, k) => fx.img.setTexture(`fx-ring-${Math.min(7, Math.floor(k * 8))}`));
  }

  dust(x: number, y: number): void {
    const img = this.scene.add.image(x, y, 'fx-dust-0').setAlpha(0.85);
    this.add(img, 300, (fx, k) => {
      fx.img.setTexture(`fx-dust-${Math.min(3, Math.floor(k * 4))}`);
      fx.img.y -= 0.12;
    });
  }

  slash(x: number, y: number, angle: number, id: AttackId): void {
    const img = this.scene.add.image(x, y, `fx-slash-${id}`).setRotation(angle).setBlendMode(Phaser.BlendModes.ADD);
    this.add(img, 110, (fx, k) => fx.img.setAlpha(1 - k));
  }

  /** Imagen fantasma de la esquiva (copia del fotograma actual que se desvanece). */
  ghost(x: number, y: number, texture: string, frame: string): void {
    const img = this.scene.add.image(x, y, texture, frame).setTint(PAL.cyan).setAlpha(0.5);
    this.add(img, 220, (fx, k) => fx.img.setAlpha(0.5 * (1 - k)));
  }

  /** Texto que sube y se desvanece. */
  popup(x: number, y: number, text: string, color: Rgb, scale = 1, lifeMs = 800): void {
    const img = textImage(this.scene, text, color, scale).setPosition(x, y);
    this.add(img, lifeMs, (fx, k) => {
      fx.img.y -= 0.22;
      fx.img.setAlpha(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
    });
  }

  update(dtMs: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const fx = this.list[i] as Fx;
      fx.age += dtMs;
      const k = fx.age / fx.life;
      if (k >= 1) {
        fx.img.destroy();
        this.list.splice(i, 1);
      } else {
        fx.update(fx, k);
      }
    }
  }

  clear(): void {
    for (const fx of this.list) fx.img.destroy();
    this.list.length = 0;
  }
}
