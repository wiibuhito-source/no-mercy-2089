// Hoja de fotogramas de Adrián: todas las animaciones en las 8 direcciones, pintadas una vez en un lienzo grande.
// Sin Phaser: la escena lo convierte en textura y recorta cada fotograma. Se pinta POR TROZOS (unos milisegundos por
// fotograma de pantalla) para que el juego no se congele al entrar en la sala, y queda guardado para las veces siguientes.
import { PixelCanvas } from '../../../core/pixelCanvas';
import { DIR_COUNT } from '../../../core/math/vec2';
import { ANIMS, ANIM_IDS, type AnimId } from './adrianAnims';
import { renderAdrian, SPRITE } from './adrianTopDown';

const COLS = 40;

interface Job {
  readonly anim: AnimId;
  readonly dir: number;
  readonly i: number;
}

export class AdrianAtlasBuilder {
  readonly canvas: PixelCanvas;
  readonly frameCount: number;
  private readonly jobs: Job[] = [];
  private readonly base = new Map<AnimId, number>();
  private next = 0;

  constructor() {
    for (const id of ANIM_IDS) {
      this.base.set(id, this.jobs.length);
      for (let dir = 0; dir < DIR_COUNT; dir++) for (let i = 0; i < ANIMS[id].frames; i++) this.jobs.push({ anim: id, dir, i });
    }
    this.frameCount = this.jobs.length;
    this.canvas = new PixelCanvas(COLS * SPRITE, Math.ceil(this.frameCount / COLS) * SPRITE);
  }

  get done(): boolean {
    return this.next >= this.jobs.length;
  }

  /** Avance 0..1 (para la barra de carga). */
  get progress(): number {
    return this.next / this.jobs.length;
  }

  /** Pinta fotogramas durante como mucho `budgetMs` milisegundos. Devuelve true cuando ya está todo. */
  step(budgetMs: number): boolean {
    const t0 = performance.now();
    while (this.next < this.jobs.length && performance.now() - t0 < budgetMs) {
      const j = this.jobs[this.next] as Job;
      this.canvas.blit(renderAdrian(ANIMS[j.anim].sample(j.i), j.dir), (this.next % COLS) * SPRITE, Math.floor(this.next / COLS) * SPRITE);
      this.next++;
    }
    return this.done;
  }

  /** Esquina superior izquierda del fotograma `index` de la animación `anim` mirando a `dir`. */
  frameXY(anim: AnimId, index: number, dir: number): { x: number; y: number } {
    const start = this.base.get(anim) ?? 0;
    const frames = ANIMS[anim].frames;
    const k = start + (((dir % DIR_COUNT) + DIR_COUNT) % DIR_COUNT) * frames + Math.max(0, Math.min(frames - 1, index));
    return { x: (k % COLS) * SPRITE, y: Math.floor(k / COLS) * SPRITE };
  }
}

/** Pinta todo de golpe (para tests y herramientas). */
export function buildAdrianAtlas(): AdrianAtlasBuilder {
  const b = new AdrianAtlasBuilder();
  while (!b.step(1000)) {
    /* sigue */
  }
  return b;
}
