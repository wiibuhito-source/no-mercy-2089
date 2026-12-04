// Guarda el atlas de fotogramas de Adrián para todas las veces que se entra en la sala (se pinta una vez y por trozos).
import Phaser from 'phaser';
import { AdrianAtlasBuilder } from './art/adrianAtlas';
import { SPRITE } from './art/adrianTopDown';
import type { AnimId } from './art/adrianAnims';

let builder: AdrianAtlasBuilder | null = null;
const TEXTURE = 'adrian-atlas';

export function adrianBuilder(): AdrianAtlasBuilder {
  builder ??= new AdrianAtlasBuilder();
  return builder;
}

/** Pinta un poco más del atlas (lo llama el menú en sus ratos libres para que, al jugar, ya esté listo). */
export function warmAdrianAtlas(budgetMs: number): void {
  const b = adrianBuilder();
  if (!b.done) b.step(budgetMs);
}

/** Pasa el atlas terminado a textura de Phaser (una sola vez). */
export function ensureAtlasTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE)) return;
  const b = adrianBuilder();
  const tex = scene.textures.createCanvas(TEXTURE, b.canvas.width, b.canvas.height);
  if (!tex) return;
  const ctx = tex.getContext();
  const data = ctx.createImageData(b.canvas.width, b.canvas.height);
  data.data.set(b.canvas.data);
  ctx.putImageData(data, 0, 0);
  tex.refresh();
}

/** Nombre del fotograma (se crea el recorte la primera vez que se pide). */
export function adrianFrame(scene: Phaser.Scene, anim: AnimId, index: number, dir: number): string {
  const name = `adr:${anim}:${index}:${dir}`;
  const tex = scene.textures.get(TEXTURE);
  if (!tex.has(name)) {
    const { x, y } = adrianBuilder().frameXY(anim, index, dir);
    tex.add(name, 0, x, y, SPRITE, SPRITE);
  }
  return name;
}

export const ATLAS_TEXTURE = TEXTURE;
