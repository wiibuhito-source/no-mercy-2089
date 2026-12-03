import { describe, expect, it } from 'vitest';
import { PixelCanvas } from '../src/core/pixelCanvas';
import { renderCharacter, tube, type Pose, type PersonStyle } from '../src/game/cinematic/art/characters';

const BASE: PersonStyle = { x: 50, footY: 100, height: 48, facing: 1, pose: 'stand', top: 0x3b6fd0, bottom: 0x1f3068 };
const POSES: readonly Pose[] = ['stand', 'walk', 'run', 'sit', 'offer'];

/** Caja que ocupa lo dibujado (sin contar la sombra del suelo, que es muy transparente). */
function bounds(s: PersonStyle): { top: number; bottom: number; left: number; right: number; foot: number; ox: number } {
  const r = renderCharacter({ ...s, noShadow: true });
  let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
  for (let y = 0; y < r.sprite.height; y++) {
    for (let x = 0; x < r.sprite.width; x++) {
      if (r.sprite.alphaAt(x, y) > 0.5) {
        top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x);
      }
    }
  }
  return { top, bottom, left, right, foot: r.foot, ox: r.ox };
}

describe('personajes de la cinemática', () => {
  it('todas las posturas dibujan algo y la mano cae dentro del sprite', () => {
    for (const pose of POSES) {
      const r = renderCharacter({ ...BASE, pose });
      expect(r.sprite.countOpaque(), pose).toBeGreaterThan(200);
      expect(r.hand.x).toBeGreaterThan(0);
      expect(r.hand.x).toBeLessThan(r.sprite.width);
      expect(r.hand.y).toBeGreaterThan(0);
      expect(r.hand.y).toBeLessThan(r.sprite.height);
    }
  });
  it('de pie, andando, corriendo o sentado, los pies tocan el suelo (nadie flota ni se hunde)', () => {
    for (const pose of POSES) {
      const b = bounds({ ...BASE, pose });
      expect(Math.abs(b.bottom - b.foot), pose).toBeLessThanOrEqual(3);
    }
  });
  it('la altura pedida se respeta (de la coronilla a los pies)', () => {
    for (const h of [34, 48, 62]) {
      const b = bounds({ ...BASE, height: h });
      const tall = b.bottom - b.top + 1;
      expect(tall).toBeGreaterThanOrEqual(h - 2);
      expect(tall).toBeLessThanOrEqual(h + 6);
    }
  });
  it('sentado en un asiento más alto, la cabeza queda más arriba y los pies siguen en el suelo', () => {
    const low = bounds({ ...BASE, pose: 'sit', seat: 0.2 });
    const high = bounds({ ...BASE, pose: 'sit', seat: 0.4 });
    expect(high.top).toBeLessThan(low.top - 3); // más arriba en pantalla = y menor
    expect(Math.abs(high.bottom - low.bottom)).toBeLessThanOrEqual(1);
  });
  it('mira hacia donde dice: la mano que se adelanta queda de ese lado', () => {
    const right = renderCharacter({ ...BASE, pose: 'offer', facing: 1 });
    const left = renderCharacter({ ...BASE, pose: 'offer', facing: -1 });
    expect(right.hand.x).toBeGreaterThan(right.ox + 8);
    expect(left.hand.x).toBeLessThan(left.ox - 8);
  });
  it('si se le pide alcanzar un punto, la mano llega a ese punto', () => {
    const target = { x: 40, y: 85 };
    const r = renderCharacter({ ...BASE, pose: 'sit', facing: -1, reachTo: target });
    expect(r.hand.x + (BASE.x - r.ox)).toBeCloseTo(target.x, 0);
    expect(r.hand.y + (BASE.footY - r.foot)).toBeCloseTo(target.y, 0);
  });
  it('el adulto se distingue del chaval (la ropa y las gafas cambian el dibujo) y se dibuja igual cada vez', () => {
    const kid = renderCharacter({ ...BASE, hairStyle: 'messy' });
    const adult = renderCharacter({ ...BASE, outfit: 'jacket', glasses: 0x19f3ff });
    expect(Array.from(kid.sprite.data)).not.toEqual(Array.from(adult.sprite.data));
    expect(Array.from(renderCharacter({ ...BASE }).sprite.data)).toEqual(Array.from(renderCharacter({ ...BASE }).sprite.data));
  });
  it('con capucha y visor, o de espaldas, sigue habiendo figura completa', () => {
    expect(renderCharacter({ ...BASE, hood: true, visor: 0x19f3ff }).sprite.countOpaque()).toBeGreaterThan(200);
    expect(renderCharacter({ ...BASE, back: true }).sprite.countOpaque()).toBeGreaterThan(200);
  });
});

import { computeGait, SCALE } from '../src/game/cinematic/art/characters';
import { personFrames, sipActor } from '../src/game/cinematic/art/kit';

describe('ciclo de andar y correr', () => {
  it('las alturas de referencia van de menos a más y cada escena las comparte', () => {
    expect(SCALE.kid).toBeLessThan(SCALE.teen);
    expect(SCALE.teen).toBeLessThan(SCALE.adult);
    expect(SCALE.adult).toBeLessThan(SCALE.tall);
    expect(SCALE.kid).toBeGreaterThanOrEqual(54);
  });
  it('al correr las piernas se cruzan: cuando una está delante la otra está detrás', () => {
    const a = computeGait(60, 0, true);
    expect(a.legNear.foot.x).toBeGreaterThan(8);
    expect(a.legFar.foot.x).toBeLessThan(0);
    const b = computeGait(60, 0.5, true);
    expect(b.legNear.foot.x).toBeLessThan(0);
    expect(b.legFar.foot.x).toBeGreaterThan(8);
  });
  it('los brazos van al contrario que las piernas', () => {
    const g = computeGait(60, 0, true);
    expect(Math.sign(g.armNear.hand.x - g.armNear.elbow.x) !== 0).toBe(true);
    const g2 = computeGait(60, 0.5, true);
    expect(g.armNear.hand.x).not.toBeCloseTo(g2.armNear.hand.x, 0);
  });
  it('al recuperar la pierna la rodilla se flexiona mucho (no es una pierna rígida)', () => {
    const L = 60 * 0.23;
    const stance = computeGait(60, 0.25, true).legNear;
    const recover = computeGait(60, 0.75, true).legNear;
    const reach = (l: { knee: { x: number; y: number }; foot: { x: number; y: number } }): number => Math.hypot(l.foot.x, l.foot.y);
    expect(reach(stance)).toBeGreaterThan(reach(recover) + L * 0.3);
  });
  it('correr tiene fase de vuelo (el cuerpo se eleva) y andar no', () => {
    const lifts = Array.from({ length: 16 }, (_, i) => computeGait(60, i / 16, true).lift);
    expect(Math.max(...lifts)).toBeGreaterThan(1.5);
    expect(Math.min(...lifts)).toBe(0);
    for (let i = 0; i < 16; i++) expect(computeGait(60, i / 16, false).lift).toBe(0);
  });
  it('los 8 fotogramas del corredor miden lo mismo, son distintos entre sí y siempre hay un pie casi en el suelo', () => {
    const run = personFrames({ ...BASE, height: 62, pose: 'run', noShadow: true }, 8, 80);
    const frames = run.actor.frames ?? [];
    expect(frames).toHaveLength(8);
    for (const f of frames) {
      expect(f.width).toBe(frames[0]?.width);
      expect(f.height).toBe(frames[0]?.height);
    }
    const sigs = new Set(frames.map((f) => Array.from(f.data).join(',')));
    expect(sigs.size).toBe(8);
    const foot = (frames[0]?.height ?? 0) - Math.ceil(62 * 0.7);
    for (const f of frames) {
      let bottom = -1;
      for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (f.alphaAt(x, y) > 0.5) bottom = Math.max(bottom, y);
      expect(foot - bottom, 'el corredor no puede hundirse').toBeLessThanOrEqual(1);
      expect(bottom - foot, 'ni volar demasiado').toBeLessThanOrEqual(5);
    }
  });
  it('dibujar algo en la mano (la bolsa) se hace en cada fotograma y sigue al brazo', () => {
    const xs: number[] = [];
    personFrames({ ...BASE, pose: 'run', noShadow: true }, 6, 80, (_c, hand) => xs.push(hand.x));
    expect(xs).toHaveLength(6);
    expect(new Set(xs.map((x) => Math.round(x))).size).toBeGreaterThan(2);
  });
  it('el que bebe café alterna taza en el regazo y taza en la boca', () => {
    const sip = sipActor({ ...BASE, pose: 'sit', seat: 0.4 });
    const f = sip.actor.frames ?? [];
    expect(f.length).toBeGreaterThanOrEqual(6);
    expect(new Set(f.map((c) => Array.from(c.data).join(','))).size).toBe(2);
  });
});

describe('cuerpo de los personajes (nada de bloques cuadrados)', () => {
  const ADULT: PersonStyle = { x: 60, footY: 120, height: 68, facing: 1, pose: 'sit', seat: 0.26, top: 0x3a4cc0, bottom: 0x24407e, outfit: 'jacket', noShadow: true };

  /** Anchura de lo dibujado (píxeles opacos) en cada fila, de arriba abajo. */
  function rowWidths(s: PersonStyle): number[] {
    const r = renderCharacter(s);
    const out: number[] = [];
    for (let y = 0; y < r.sprite.height; y++) {
      let left = Infinity, right = -Infinity;
      for (let x = 0; x < r.sprite.width; x++) if (r.sprite.alphaAt(x, y) > 128) { left = Math.min(left, x); right = Math.max(right, x); }
      if (right >= left) out.push(right - left + 1);
    }
    return out;
  }

  it('el torso no es un rectángulo: la anchura cambia de fila en fila (hombros, pecho, cintura)', () => {
    for (const outfit of ['jacket', 'hoodie', 'tee'] as const) {
      const widths = rowWidths({ ...ADULT, pose: 'stand', outfit });
      const body = widths.slice(Math.floor(widths.length * 0.25), Math.floor(widths.length * 0.55));
      expect(new Set(body).size, outfit).toBeGreaterThanOrEqual(3);
    }
  });

  it('las extremidades son cónicas: más gruesas donde nacen (muslo, hombro) que donde acaban (tobillo, muñeca)', () => {
    const c = new PixelCanvas(60, 40);
    tube(c, { x: 4, y: 20 }, { x: 52, y: 20 }, 5, 2, 0xffffff);
    const colHeight = (x: number): number => {
      let n = 0;
      for (let y = 0; y < c.height; y++) if (c.alphaAt(x, y) > 128) n++;
      return n;
    };
    expect(colHeight(8)).toBeGreaterThan(colHeight(30));
    expect(colHeight(30)).toBeGreaterThan(colHeight(50));
    expect(colHeight(50)).toBeGreaterThanOrEqual(3);
  });

  it('la cabeza puede caer hacia el pecho (dormido): queda más abajo y más adelantada, sin cambiar de altura de los pies', () => {
    const up = renderCharacter({ ...ADULT, hood: true });
    const down = renderCharacter({ ...ADULT, hood: true, headDrop: 0.05 });
    expect(down.headY).toBeGreaterThan(up.headY + 2);
    expect(down.foot).toBe(up.foot);
  });

  it('los visores (gafas) dibujan un marco fino con el cristal del color pedido', () => {
    const r = renderCharacter({ ...ADULT, pose: 'stand', glasses: 0x19f3ff });
    let lens = 0;
    for (let y = 0; y < r.sprite.height; y++) for (let x = 0; x < r.sprite.width; x++) if (r.sprite.alphaAt(x, y) > 200 && r.sprite.colorAt(x, y) === 0x19f3ff) lens++;
    expect(lens).toBeGreaterThanOrEqual(2);
  });
});

describe('nada flota fuera del cuerpo (cordones, bolsillos, cuellos y cinturones pegados al cuerpo)', () => {
  /** Número de piezas sueltas (grupos de píxeles opacos no conectados, contando diagonales) del sprite. */
  function pieces(s: PersonStyle): number {
    const r = renderCharacter(s);
    const { width: w, height: h } = r.sprite;
    const seen = new Uint8Array(w * h);
    let count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (seen[y * w + x] || r.sprite.alphaAt(x, y) < 128) continue;
        count++;
        const stack: Array<[number, number]> = [[x, y]];
        seen[y * w + x] = 1;
        while (stack.length > 0) {
          const [cx, cy] = stack.pop() as [number, number];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || r.sprite.alphaAt(nx, ny) < 128) continue;
            seen[ny * w + nx] = 1;
            stack.push([nx, ny]);
          }
        }
      }
    }
    return count;
  }

  const base: PersonStyle = { x: 60, footY: 120, height: 62, facing: 1, pose: 'stand', top: 0x3b6fd0, topLight: 0x6ab0ff, bottom: 0x1f3068, hairStyle: 'messy', noShadow: true };

  it('en todas las posturas, ropas y peinados el personaje es una sola pieza', () => {
    for (const outfit of ['hoodie', 'jacket', 'uniform', 'tee'] as const) {
      for (const [pose, lean] of [['stand', 0], ['walk', 0.025], ['run', 0.1], ['sit', 0.04]] as const) {
        for (const phase of [0, 0.25, 0.5, 0.75]) {
          for (const facing of [1, -1] as const) {
            expect(pieces({ ...base, outfit, pose, lean, phase, facing, rim: 0xff2bd6, glasses: 0x19f3ff }), `${outfit} ${pose} fase ${phase} mirando ${facing}`).toBe(1);
          }
        }
      }
    }
  });

  it('también sentado a lo relajado, con la cabeza caída y de espaldas', () => {
    expect(pieces({ ...base, pose: 'sit', seat: 0.38, sitStyle: 'relaxed', outfit: 'jacket', tee: 0xe8e4f4, lean: 0.1 })).toBe(1);
    expect(pieces({ ...base, pose: 'sit', hood: true, lean: 0.035, headDrop: 0.05 })).toBe(1);
    expect(pieces({ ...base, pose: 'walk', back: true, phase: 0.3 })).toBe(1);
  });
});

describe('la ropa se pega al cuerpo en cualquier postura (el cordón de la sudadera queda dentro del pecho)', () => {
  const hoodie: PersonStyle = { x: 60, footY: 120, height: 62, facing: 1, pose: 'stand', top: 0x2a4aa0, topLight: 0x2a4aa0, bottom: 0x1f3068, outfit: 'hoodie', hairStyle: 'short', shoe: 0x6a6a8a, noShadow: true };

  /** Píxeles casi blancos (el cordón) en la zona del pecho, y a cuántos píxeles queda cada uno del borde delantero del cuerpo en su fila. */
  function cordDepths(s: PersonStyle): number[] {
    const r = renderCharacter(s);
    const out: number[] = [];
    const yTop = Math.round(r.foot - s.height * 0.78);
    const yBot = Math.round(r.foot - s.height * 0.6);
    for (let y = yTop; y <= yBot; y++) {
      let front = -Infinity;
      for (let x = 0; x < r.sprite.width; x++) if (r.sprite.alphaAt(x, y) > 128) front = Math.max(front, x);
      for (let x = 0; x < r.sprite.width; x++) {
        if (r.sprite.alphaAt(x, y) < 128) continue;
        const col = r.sprite.colorAt(x, y);
        if (((col >> 16) & 255) > 190 && ((col >> 8) & 255) > 190 && (col & 255) > 205) out.push(front - x);
      }
    }
    return out;
  }

  it('de pie, andando y corriendo el cordón se ve y nunca queda en el borde ni fuera del cuerpo', () => {
    for (const [pose, lean] of [['stand', 0], ['walk', 0.025], ['run', 0.1]] as const) {
      const all: number[] = [];
      for (const phase of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) all.push(...cordDepths({ ...hoodie, pose, lean, phase }));
      expect(all.length, `${pose}: se ve el cordón`).toBeGreaterThan(0);
      for (const depth of all) expect(depth, pose).toBeGreaterThanOrEqual(2);
    }
  });
});
