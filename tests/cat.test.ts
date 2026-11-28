import { describe, expect, it } from 'vitest';
import { buildCatFrames, CAT_FRAMES, CAT_H, CAT_HEADROOM, CAT_W } from '../src/game/cinematic/art/cat';
import { SCALE } from '../src/game/cinematic/art/characters';

describe('el gato blanco del taller', () => {
  const frames = buildCatFrames();
  const sig = (i: number): string => Array.from(frames[i]?.data ?? []).join(',');

  it('tiene dieciséis fotogramas del mismo tamaño y con dibujo', () => {
    expect(frames).toHaveLength(CAT_FRAMES);
    for (const f of frames) {
      expect(f.width).toBe(CAT_W);
      expect(f.height).toBe(CAT_H);
      expect(f.countOpaque()).toBeGreaterThan(450);
    }
  });

  it('es pequeño: el cuerpo ocupa como mucho 40x22 píxeles (Adrián mide 68) y no se sale del fotograma', () => {
    let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
    for (const f of frames) {
      for (let y = CAT_HEADROOM; y < f.height; y++) {
        for (let x = 0; x < f.width; x++) {
          if (f.alphaAt(x, y) > 128) { top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x); }
        }
      }
    }
    expect(right - left + 1).toBeLessThanOrEqual(40);
    expect(bottom - top + 1).toBeLessThanOrEqual(22);
    expect(bottom - top + 1).toBeLessThan(SCALE.adult / 3);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(CAT_W - 1);
  });

  it('está vivo: respira, mueve la cola, la oreja, los bigotes y una pata, abre un ojo y suelta "z" (los fotogramas no son iguales)', () => {
    expect(sig(0)).not.toBe(sig(4)); // respiración
    expect(sig(1)).not.toBe(sig(3)); // cola
    expect(sig(10)).not.toBe(sig(12)); // oreja
    expect(sig(12)).not.toBe(sig(14)); // ojo
    expect(new Set(frames.map((_, i) => sig(i))).size).toBeGreaterThanOrEqual(14);
  });

  it('se dibuja igual cada vez', () => {
    const again = buildCatFrames();
    frames.forEach((f, i) => expect(Array.from(f.data)).toEqual(Array.from(again[i]?.data ?? [])));
  });

  it('es blanco (pelaje casi blanco con sombras lavanda) y tiene la nariz y las orejas rosas', () => {
    const f = frames[0];
    if (!f) throw new Error('sin fotograma');
    let white = 0, pink = 0, opaque = 0;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
      if (f.alphaAt(x, y) < 128) continue;
      opaque++;
      const c = f.colorAt(x, y);
      const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
      if (r > 215 && g > 205 && b > 225) white++;
      if (r > 230 && g > 120 && g < 190 && b > 140) pink++;
    }
    expect(white / opaque).toBeGreaterThan(0.35);
    expect(pink).toBeGreaterThan(8);
  });

  it('nunca tiene ojos amarillos ni verdes (parecían de serpiente): en ningún fotograma', () => {
    for (const [i, f] of frames.entries()) {
      for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
        if (f.alphaAt(x, y) < 128) continue;
        const c = f.colorAt(x, y);
        const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
        const yellowish = r > 170 && g > 150 && b < 120;
        const greenish = g > r + 40 && g > b + 20;
        expect(yellowish || greenish, `fotograma ${i} (${x},${y})`).toBe(false);
      }
    }
  });
});
