import { describe, expect, it } from 'vitest';
import { DIR_ANGLES, DIR_COUNT } from '../src/core/math/vec2';
import { PlayerSim } from '../src/core/player/playerSim';
import { ATTACKS, totalFrames } from '../src/data/attacks';
import { PLAYER } from '../src/data/player';
import { ANIM_IDS, ANIMS } from '../src/game/play/art/adrianAnims';
import { AdrianAtlasBuilder } from '../src/game/play/art/adrianAtlas';
import { CENTER, renderAdrian, SPRITE } from '../src/game/play/art/adrianTopDown';
import { mixPose, STANCE } from '../src/game/play/art/rig';
import { animFor } from '../src/game/play/playerAnim';
import { emptyGrid, IDLE, inp } from './play.helpers';

const sig = (c: { data: ArrayLike<number> }): string => Array.from(c.data).join(',');
const opaque = (c: ReturnType<typeof renderAdrian>): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  for (let y = 0; y < SPRITE; y++) for (let x = 0; x < SPRITE; x++) if (c.alphaAt(x, y) > 200) out.push([x, y]);
  return out;
};

describe('Adrián visto desde arriba (arte)', () => {
  it('se dibuja igual cada vez y cada dirección es distinta', () => {
    expect(sig(renderAdrian(STANCE, 0))).toBe(sig(renderAdrian(STANCE, 0)));
    const sigs = new Set(Array.from({ length: DIR_COUNT }, (_, d) => sig(renderAdrian(STANCE, d))));
    expect(sigs.size).toBe(DIR_COUNT);
  });
  it('cabe en su cuadro (con margen) en todas las animaciones, fotogramas y direcciones', () => {
    for (const id of ANIM_IDS) {
      for (let i = 0; i < ANIMS[id].frames; i += 3) {
        for (let d = 0; d < DIR_COUNT; d += 3) {
          const px = opaque(renderAdrian(ANIMS[id].sample(i), d));
          expect(px.length, `${id} ${i} ${d}`).toBeGreaterThan(120);
          for (const [x, y] of px) {
            expect(x, `${id} ${i} ${d}`).toBeGreaterThanOrEqual(1);
            expect(y).toBeGreaterThanOrEqual(1);
            expect(x).toBeLessThanOrEqual(SPRITE - 2);
            expect(y).toBeLessThanOrEqual(SPRITE - 2);
          }
        }
      }
    }
  });
  it('mirando a cada dirección, el cuerpo se extiende hacia ese lado (la cabeza y las manos están delante)', () => {
    for (let d = 0; d < DIR_COUNT; d++) {
      const px = opaque(renderAdrian(ANIMS.light2.sample(ATTACKS.light2.startup), d));
      const a = DIR_ANGLES[d] ?? 0;
      const ahead = px.reduce((m, [x, y]) => Math.max(m, (x - CENTER) * Math.cos(a) + (y - CENTER) * Math.sin(a)), -99);
      const behind = px.reduce((m, [x, y]) => Math.max(m, -((x - CENTER) * Math.cos(a) + (y - CENTER) * Math.sin(a))), -99);
      expect(ahead, `dirección ${d}`).toBeGreaterThan(behind + 3);
    }
  });
  it('el puño llega más lejos en los pasos activos del golpe que en el arranque (lo que se ve coincide con la caja de golpe)', () => {
    const reach = (f: number): number => {
      const a = ATTACKS.light1;
      const px = opaque(renderAdrian(ANIMS.light1.sample(Math.min(f, totalFrames(a) - 1)), 0));
      return px.reduce((m, [x]) => Math.max(m, x), 0);
    };
    expect(reach(ATTACKS.light1.startup)).toBeGreaterThan(reach(0) + 2);
    expect(reach(ATTACKS.light1.startup)).toBeGreaterThan(reach(totalFrames(ATTACKS.light1) - 1) + 1);
  });
  it('cada golpe tiene tantos fotogramas como pasos de lógica, y la esquiva y el parry también', () => {
    for (const id of ['light1', 'light2', 'light3', 'heavy'] as const) expect(ANIMS[id].frames).toBe(totalFrames(ATTACKS[id]));
    expect(ANIMS.dodge.frames).toBe(PLAYER.dodge.frames);
    expect(ANIMS.parry.frames).toBe(PLAYER.guard.parryAnim);
  });
  it('mezclar poses es continuo', () => {
    const a = ANIMS.light1.sample(0);
    expect(mixPose(a, a, 0.5)).toEqual(a);
  });
  it('el atlas se pinta por trozos y cada fotograma queda en su sitio', () => {
    const b = new AdrianAtlasBuilder();
    let calls = 0;
    while (!b.step(2) && calls++ < 5000) {
      /* sigue */
    }
    expect(b.done).toBe(true);
    expect(b.progress).toBe(1);
    const { x, y } = b.frameXY('light1', 5, 3);
    expect(b.canvas.alphaAt(x + CENTER, y + CENTER)).toBeGreaterThan(0);
    expect(x % SPRITE).toBe(0);
  });
});

describe('qué fotograma se enseña según lo que hace el jugador', () => {
  const p = (): PlayerSim => new PlayerSim(emptyGrid(60, 30), 200, 200);
  it('parado respira, andando camina y corriendo corre', () => {
    const q = p();
    for (let i = 0; i < 10; i++) q.step(IDLE);
    expect(animFor(q).anim).toBe('idle');
    for (let i = 0; i < 30; i++) q.step(inp({ move: { x: 1, y: 0 } }));
    expect(animFor(q).anim).toBe('walk');
    for (let i = 0; i < 40; i++) q.step(inp({ move: { x: 1, y: 0 }, held: ['run'] }));
    expect(animFor(q).anim).toBe('run');
  });
  it('en un golpe el fotograma es el paso del ataque; en guardia, parry y esquiva también', () => {
    const q = p();
    q.step(inp({ pressed: ['light'] }));
    expect(animFor(q)).toEqual({ anim: 'light1', index: 0 });
    for (let i = 0; i < 5; i++) q.step(IDLE);
    expect(animFor(q)).toEqual({ anim: 'light1', index: 5 });
    const g = p();
    g.step(inp({ pressed: ['guard'] }));
    expect(animFor(g).anim).toBe('guard');
    const d = p();
    d.step(inp({ pressed: ['dodge'] }));
    expect(animFor(d).anim).toBe('dodge');
    const h = p();
    h.receiveAttack({ attackerId: 't', damage: 5, origin: { x: 260, y: 200 }, knockback: 100 });
    h.hitstop = 0;
    h.step(IDLE);
    expect(animFor(h).anim).toBe('hurt');
  });
});
