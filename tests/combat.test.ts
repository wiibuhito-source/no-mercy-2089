import { describe, expect, it } from 'vitest';
import { ATTACKS, totalFrames } from '../src/data/attacks';
import { PLAYER } from '../src/data/player';
import { TRAINER } from '../src/data/trainer';
import { SOLID_CHARS, SPAWN_CHARS, TEST_ROOM } from '../src/data/testRoom';
import { Dummy } from '../src/core/combat/dummy';
import { capsuleHitsCircle, circlesOverlap, withinArc } from '../src/core/combat/shapes';
import { TrainerArm } from '../src/core/combat/trainerArm';
import { PlaySim } from '../src/core/play/playSim';
import { PlayerSim } from '../src/core/player/playerSim';
import { parseRoom, reachableTiles } from '../src/core/world/tilemap';
import { DUMMIES } from '../src/data/trainer';
import { emptyGrid, IDLE, inp } from './play.helpers';

const fresh = (): PlayerSim => new PlayerSim(emptyGrid(40, 30), 200, 200, 0);
const run = (p: PlayerSim, n: number, i = IDLE): void => {
  for (let k = 0; k < n; k++) p.step(i);
};

describe('formas de golpe', () => {
  it('círculos, cápsulas y arcos', () => {
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 9, y: 0, r: 5 })).toBe(true);
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 11, y: 0, r: 5 })).toBe(false);
    expect(capsuleHitsCircle({ x: 0, y: 0 }, { x: 40, y: 0 }, 7, { x: 30, y: 10, r: 4 })).toBe(true);
    expect(capsuleHitsCircle({ x: 0, y: 0 }, { x: 40, y: 0 }, 7, { x: 30, y: 20, r: 4 })).toBe(false);
    expect(withinArc({ x: 0, y: 0 }, { x: 10, y: 0 }, 0, 1)).toBe(true);
    expect(withinArc({ x: 0, y: 0 }, { x: -10, y: 0 }, 0, 1)).toBe(false);
  });
});

describe('ataques: arranque, activo y recuperación', () => {
  it('la caja de golpe solo existe en los pasos activos, delante del jugador', () => {
    const p = fresh();
    p.step(inp({ pressed: ['light'] }));
    const a = ATTACKS.light1;
    const active: number[] = [];
    for (let f = 0; f < totalFrames(a) + 2; f++) {
      if (p.activeHitbox()) active.push(p.attackFrame);
      p.step(IDLE);
    }
    expect(active).toEqual(Array.from({ length: a.active }, (_, i) => a.startup + i));
    expect(p.mode).toBe('free');
  });
  it('el golpe sale en el mismo paso en que se pulsa (sin retraso) y apunta hacia donde mira', () => {
    const p = fresh();
    p.step(inp({ pressed: ['light'] }));
    expect(p.mode).toBe('attack');
    expect(p.attackFrame).toBe(0);
    for (let i = 0; i < ATTACKS.light1.startup; i++) p.step(IDLE);
    const hb = p.activeHitbox();
    expect(hb).not.toBeNull();
    expect((hb?.x ?? 0) > p.x).toBe(true);
  });
  it('no se puede andar mientras se golpea: solo avanza lo que avanza el puño, hacia donde apuntaba el mando', () => {
    const p = fresh();
    p.step(inp({ pressed: ['light'], move: { x: 0, y: 1 } }));
    expect(p.facing).toBe(2); // el golpe sale hacia donde se empujaba el mando
    for (let i = 0; i < 10; i++) p.step(inp({ move: { x: 1, y: 0 } })); // dentro de los 15 pasos del jab
    expect(Math.abs(p.x - 200)).toBeLessThan(0.5); // seguir empujando a un lado no le mueve mientras golpea
    expect(p.y - 200).toBeLessThanOrEqual(ATTACKS.light1.lunge + 0.5);
  });
  it('el combo de tres golpes se encadena con pulsaciones adelantadas: jab, cruzado, gancho', () => {
    const p = fresh();
    const seen: string[] = [];
    p.step(inp({ pressed: ['light'] }));
    for (let f = 0; f < 70; f++) {
      const press = p.attack === 'light1' && p.attackFrame === 5 ? ['light' as const] : p.attack === 'light2' && p.attackFrame === 6 ? ['light' as const] : [];
      p.step(inp({ pressed: press }));
      if (p.attack && seen[seen.length - 1] !== p.attack) seen.push(p.attack);
    }
    expect(seen).toEqual(['light1', 'light2', 'light3']);
  });
  it('si no se pulsa a tiempo el combo vuelve a empezar por el jab', () => {
    const p = fresh();
    p.step(inp({ pressed: ['light'] }));
    run(p, totalFrames(ATTACKS.light1) + PLAYER.comboGrace + 5);
    expect(p.mode).toBe('free');
    p.step(inp({ pressed: ['light'] }));
    expect(p.attack).toBe('light1');
  });
  it('pulsar justo después de acabar dentro de la gracia sigue el combo', () => {
    const p = fresh();
    p.step(inp({ pressed: ['light'] }));
    run(p, totalFrames(ATTACKS.light1) - 1);
    expect(p.mode).toBe('free');
    p.step(inp({ pressed: ['light'] }));
    expect(p.attack).toBe('light2');
  });
  it('el golpe fuerte es más lento y pega más; se puede enlazar como remate del combo', () => {
    expect(ATTACKS.heavy.startup).toBeGreaterThan(ATTACKS.light3.startup);
    expect(ATTACKS.heavy.damage).toBeGreaterThan(ATTACKS.light3.damage);
    const p = fresh();
    p.step(inp({ pressed: ['light'] }));
    run(p, ATTACKS.light1.cancelAt - 1);
    p.step(inp({ pressed: ['heavy'] }));
    expect(p.attack).toBe('heavy');
  });
  it('un golpe pega una sola vez a cada objetivo y congela (hitstop) para dar peso', () => {
    const sim = new PlaySim(parseRoom(TEST_ROOM, SOLID_CHARS, SPAWN_CHARS));
    const dummy = sim.dummies[0];
    expect(dummy).toBeDefined();
    if (!dummy) return;
    sim.player.teleport(dummy.home.x - 16, dummy.home.y, 0);
    sim.step(inp({ pressed: ['light'] }));
    let hits = 0;
    for (let i = 0; i < 40; i++) {
      sim.step(IDLE);
      hits = sim.events.filter((e) => e.type === 'hit').length;
    }
    expect(hits).toBe(1);
    expect(sim.player.stats.hits).toBe(1);
    expect(dummy.totalDamage).toBe(ATTACKS.light1.damage);
  });
});

describe('guardia y parry', () => {
  const incoming = { attackerId: 't', damage: 10, origin: { x: 260, y: 200 }, knockback: 200 };
  it('un golpe en los primeros pasos (subiendo los brazos) todavía le da', () => {
    const p = fresh();
    p.step(inp({ pressed: ['guard'] }));
    expect(p.receiveAttack(incoming)).toBe('hit');
  });
  it('en la ventana de parry el golpe se PARA a la perfección y se abre el contraataque', () => {
    const p = fresh();
    p.step(inp({ pressed: ['guard'] }));
    for (let i = 0; i < PLAYER.guard.raise + 2; i++) p.step(inp({ held: ['guard'] }));
    expect(p.inParryWindow).toBe(true);
    expect(p.receiveAttack(incoming)).toBe('parried');
    expect(p.mode).toBe('parry');
    expect(p.counterTimer).toBe(PLAYER.guard.counterWindow);
    expect(p.stats.parries).toBe(1);
  });
  it('pasada la ventana solo bloquea: aguanta pero sin parry, y empuja un poco', () => {
    const p = fresh();
    p.step(inp({ pressed: ['guard'] }));
    for (let i = 0; i < PLAYER.guard.raise + PLAYER.guard.parryWindow + 3; i++) p.step(inp({ held: ['guard'] }));
    expect(p.inParryWindow).toBe(false);
    const x0 = p.x;
    expect(p.receiveAttack(incoming)).toBe('blocked');
    run(p, 6, inp({ held: ['guard'] }));
    expect(p.x).toBeLessThan(x0);
  });
  it('mantener el botón desde antes no da parry (hay que acertar el momento con una pulsación nueva)', () => {
    const p = fresh();
    for (let i = 0; i < 4; i++) p.step(inp({ held: ['guard'] }));
    expect(p.mode).toBe('guard');
    expect(p.inParryWindow).toBe(false);
    expect(p.receiveAttack(incoming)).toBe('blocked');
  });
  it('la guardia solo cubre por delante: por la espalda le dan', () => {
    const p = fresh();
    p.step(inp({ pressed: ['guard'] }));
    for (let i = 0; i < PLAYER.guard.raise + PLAYER.guard.parryWindow + 2; i++) p.step(inp({ held: ['guard'] }));
    expect(p.receiveAttack({ ...incoming, origin: { x: 140, y: 200 } })).toBe('hit');
  });
  it('tras soltar la guardia hay que esperar un poco para volver a subirla (no vale aporrear el botón)', () => {
    const p = fresh();
    p.step(inp({ pressed: ['guard'] }));
    p.step(inp({ held: ['guard'] }));
    p.step(IDLE);
    expect(p.guardCooldown).toBeGreaterThan(0);
    p.step(inp({ pressed: ['guard'] }));
    expect(p.mode).toBe('free');
    run(p, PLAYER.guard.cooldown + 1);
    p.step(inp({ pressed: ['guard'] }));
    expect(p.mode).toBe('guard');
  });
  it('tras un parry, el golpe rápido es un CONTRAATAQUE más fuerte', () => {
    const sim = new PlaySim(parseRoom(TEST_ROOM, SOLID_CHARS, SPAWN_CHARS));
    const dummy = sim.dummies[0];
    if (!dummy) throw new Error('sin maniquí');
    sim.player.teleport(dummy.home.x - 16, dummy.home.y, 0);
    sim.player.counterTimer = PLAYER.guard.counterWindow;
    sim.step(inp({ pressed: ['light'] }));
    expect(sim.player.isCounter).toBe(true);
    for (let i = 0; i < 20; i++) sim.step(IDLE);
    expect(dummy.totalDamage).toBe(ATTACKS.light1.damage * PLAYER.guard.counterMult);
  });
  it('mientras se mueve en guardia va más despacio', () => {
    const slow = fresh();
    slow.step(inp({ pressed: ['guard'], move: { x: 0, y: 1 } }));
    for (let i = 0; i < 30; i++) slow.step(inp({ held: ['guard'], move: { x: 0, y: 1 } }));
    expect(slow.actualSpeed).toBeLessThan(PLAYER.walkSpeed * 0.6);
  });
});

describe('esquiva', () => {
  const incoming = { attackerId: 't', damage: 10, origin: { x: 240, y: 200 }, knockback: 200 };
  it('es invulnerable solo en su ventana: antes y después le dan', () => {
    const p = fresh();
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    expect(p.mode).toBe('dodge');
    expect(p.invulnerable).toBe(false); // arranque
    p.step(inp({ move: { x: 0, y: 1 } }));
    p.step(inp({ move: { x: 0, y: 1 } }));
    expect(p.invulnerable).toBe(true);
    expect(p.receiveAttack(incoming)).toBe('dodged');
    expect(p.stats.dodges).toBe(1);
    run(p, PLAYER.dodge.startup + PLAYER.dodge.invulnerable + 1);
    expect(p.mode === 'dodge' ? p.invulnerable : false).toBe(false);
  });
  it('dura sus pasos, recorre su distancia hacia donde se empuja y tiene enfriamiento', () => {
    const p = fresh();
    const y0 = p.y;
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    for (let i = 1; i < PLAYER.dodge.frames; i++) p.step(inp({ move: { x: 0, y: 1 } }));
    expect(p.mode).toBe('free');
    expect(p.y - y0).toBeCloseTo(PLAYER.dodge.distance, 0);
    p.step(inp({ pressed: ['dodge'] }));
    expect(p.mode).toBe('free'); // enfriamiento: la pulsación se recuerda pero aún no se puede
    run(p, PLAYER.dodge.cooldown);
    expect(p.mode === 'dodge' || p.mode === 'free').toBe(true);
  });
  it('sin dirección da un paso atrás (de espaldas a donde mira)', () => {
    const p = fresh();
    p.step(inp({ pressed: ['dodge'] }));
    run(p, 20);
    expect(p.x).toBeLessThan(200);
  });
  it('cancela la recuperación de un golpe, pero no el arranque', () => {
    const p = fresh();
    p.step(inp({ pressed: ['light'] }));
    p.step(inp({ pressed: ['dodge'] }));
    expect(p.mode).toBe('attack');
    const q = fresh();
    q.step(inp({ pressed: ['light'] }));
    run(q, ATTACKS.light1.dodgeCancelAt - 1);
    q.step(inp({ pressed: ['dodge'] }));
    expect(q.mode).toBe('dodge');
  });
});

describe('esperas (cooldowns): esquiva 5 s y golpe fuerte 3 s', () => {
  it('los valores son los pedidos: 5 s la esquiva y 3 s el golpe fuerte, y la esquiva empuja poco', () => {
    expect(PLAYER.dodge.cooldown).toBe(5 * 60);
    expect(PLAYER.heavy.cooldown).toBe(3 * 60);
    expect(PLAYER.dodge.distance).toBeLessThanOrEqual(40);
  });
  it('tras esquivar hay que esperar exactamente 5 s (300 pasos) desde que se empezó a poder esquivar otra vez', () => {
    const p = fresh();
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    const starts = (): number => p.events.filter((e) => e.type === 'dodge-start').length;
    expect(starts()).toBe(1);
    // se aporrea el botón todos los pasos: solo sale cuando acaba la espera
    let steps = 1;
    for (; steps < 400 && starts() < 2; steps++) p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    expect(starts()).toBe(2);
    expect(steps - 1).toBe(PLAYER.dodge.cooldown);
  });
  it('pulsar esquivar en mitad de la espera no se queda guardado: no sale sola al acabar', () => {
    const p = fresh();
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    run(p, PLAYER.dodge.frames);
    expect(p.mode).toBe('free');
    run(p, 100);
    p.step(inp({ pressed: ['dodge'] }));
    run(p, 30);
    expect(p.mode).toBe('free');
    expect(p.dodgeCooldown).toBeGreaterThan(0);
    run(p, p.dodgeCooldown);
    expect(p.dodgeCooldown).toBe(0);
    expect(p.mode).toBe('free');
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    expect(p.mode).toBe('dodge');
  });
  it('si se pulsa justo antes de que acabe la espera, el botón adelantado se aprovecha (no hay que clavar el paso exacto)', () => {
    const p = fresh();
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    run(p, PLAYER.dodge.cooldown - 5);
    expect(p.dodgeCooldown).toBe(5);
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    run(p, 5, inp({ move: { x: 0, y: 1 } }));
    expect(p.mode).toBe('dodge');
  });
  it('avisa (evento) cuando se pulsa esquivar o golpe fuerte en plena espera', () => {
    const p = fresh();
    p.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    p.events.length = 0;
    run(p, 40);
    p.step(inp({ pressed: ['dodge'] }));
    const ev = p.events.find((e) => e.type === 'cooldown-denied');
    expect(ev && ev.type === 'cooldown-denied' ? ev.action : null).toBe('dodge');
    p.step(inp({ pressed: ['heavy'] }));
    expect(p.mode).toBe('attack'); // el golpe fuerte aún no se había usado: sale
    run(p, 70);
    p.events.length = 0;
    p.step(inp({ pressed: ['heavy'] }));
    const ev2 = p.events.find((e) => e.type === 'cooldown-denied');
    expect(ev2 && ev2.type === 'cooldown-denied' ? ev2.action : null).toBe('heavy');
  });
  it('el golpe fuerte vuelve a estar listo exactamente 3 s (180 pasos) después de lanzarlo', () => {
    const p = fresh();
    p.step(inp({ pressed: ['heavy'] }));
    const starts = (): number => p.events.filter((e) => e.type === 'attack-start' && e.attack === 'heavy').length;
    expect(starts()).toBe(1);
    let steps = 1;
    for (; steps < 300 && starts() < 2; steps++) p.step(inp({ pressed: ['heavy'] }));
    expect(starts()).toBe(2);
    expect(steps - 1).toBe(PLAYER.heavy.cooldown);
  });
  it('golpe fuerte: tras lanzarlo hay que esperar 3 s; el golpe normal sigue disponible mientras tanto', () => {
    const p = fresh();
    p.step(inp({ pressed: ['heavy'] }));
    expect(p.attack).toBe('heavy');
    expect(p.heavyCooldown).toBe(PLAYER.heavy.cooldown);
    run(p, totalFrames(ATTACKS.heavy));
    expect(p.mode).toBe('free');
    // otro fuerte ahora: no sale
    p.step(inp({ pressed: ['heavy'] }));
    run(p, 3);
    expect(p.mode).toBe('free');
    // pero el golpe normal sí
    p.step(inp({ pressed: ['light'] }));
    expect(p.attack).toBe('light1');
    run(p, totalFrames(ATTACKS.light1) + 2);
    // pasados los 3 s desde el primero, vuelve a salir
    run(p, p.heavyCooldown + 1);
    expect(p.heavyReady).toBe(true);
    p.step(inp({ pressed: ['heavy'] }));
    expect(p.attack).toBe('heavy');
  });
  it('un golpe fuerte en espera no rompe el combo ni suelta la guardia', () => {
    const p = fresh();
    p.step(inp({ pressed: ['heavy'] }));
    run(p, totalFrames(ATTACKS.heavy) + 2);
    // combo normal enlazado con un fuerte pulsado en espera: el combo sigue con normales
    p.step(inp({ pressed: ['light'] }));
    run(p, ATTACKS.light1.cancelAt);
    p.step(inp({ pressed: ['heavy'] }));
    expect(p.attack).toBe('light1'); // no se cambió a fuerte
    // guardia: pulsar fuerte en espera no la suelta
    const q = fresh();
    q.step(inp({ pressed: ['heavy'] }));
    run(q, totalFrames(ATTACKS.heavy) + 2);
    q.step(inp({ pressed: ['guard'] }));
    run(q, 3, inp({ held: ['guard'] }));
    expect(q.mode).toBe('guard');
    q.step(inp({ pressed: ['heavy'], held: ['guard'] }));
    expect(q.mode).toBe('guard');
  });
  it('reiniciar la sala deja las dos esperas a cero', () => {
    const sim = new PlaySim(parseRoom(TEST_ROOM, SOLID_CHARS, SPAWN_CHARS));
    sim.step(inp({ pressed: ['heavy'] }));
    sim.step(inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }));
    sim.reset();
    expect(sim.player.heavyCooldown).toBe(0);
    expect(sim.player.dodgeCooldown).toBe(0);
  });
});

describe('recibir golpes', () => {
  it('un golpe aturde, empuja y da invulnerabilidad breve (no se encadenan golpes sin parar)', () => {
    const p = fresh();
    const x0 = p.x;
    expect(p.receiveAttack({ attackerId: 't', damage: 12, origin: { x: 240, y: 200 }, knockback: 230 })).toBe('hit');
    expect(p.mode).toBe('hurt');
    expect(p.stats.damageTaken).toBe(12);
    p.hitstop = 0;
    run(p, 10);
    expect(p.x).toBeLessThan(x0);
    expect(p.receiveAttack({ attackerId: 't', damage: 12, origin: { x: 240, y: 200 }, knockback: 230 })).toBe('ignored');
    run(p, PLAYER.hurt.frames + 5);
    expect(p.mode).toBe('free');
  });
});

describe('maniquí y saco', () => {
  it('se bambolean al recibir un golpe, vuelven a su sitio y cuentan el daño', () => {
    const d = new Dummy('m', { x: 100, y: 100 }, DUMMIES.mannequin);
    d.receiveHit({ damage: 7, from: { x: 80, y: 100 }, knockback: 200, counter: false });
    for (let i = 0; i < 6; i++) d.step();
    expect(d.ox).toBeGreaterThan(1);
    expect(Math.hypot(d.ox, d.oy)).toBeLessThanOrEqual(DUMMIES.mannequin.maxDisp + 1e-6);
    for (let i = 0; i < 240; i++) d.step();
    expect(Math.hypot(d.ox, d.oy)).toBeLessThan(0.05);
    expect(d.totalDamage).toBe(7);
    expect(d.hits).toBe(1);
  });
  it('el saco pesado se mueve menos que el maniquí', () => {
    const peak = (data: typeof DUMMIES.bag): number => {
      const d = new Dummy('x', { x: 0, y: 0 }, data);
      d.receiveHit({ damage: 1, from: { x: -10, y: 0 }, knockback: 120, counter: false });
      let m = 0;
      for (let i = 0; i < 60; i++) {
        d.step();
        m = Math.max(m, d.ox);
      }
      return m;
    };
    expect(peak(DUMMIES.bag)).toBeLessThan(peak(DUMMIES.mannequin));
  });
});

describe('brazo de entrenamiento', () => {
  const post = { x: 100, y: 100 };
  const near = { x: 140, y: 100 };
  it('está dormido si el jugador está lejos y despierta al acercarse', () => {
    const t = new TrainerArm(post);
    for (let i = 0; i < 200; i++) t.step({ x: 400, y: 400 });
    expect(t.state).toBe('dormant');
    for (let i = 0; i < TRAINER.restFrames + 2; i++) t.step(near);
    expect(t.state).toBe('telegraph');
  });
  it('avisa antes de pegar (el aviso dura lo que dicen los datos) y golpea en los pasos activos', () => {
    const t = new TrainerArm(post);
    let frames = 0;
    while (t.state !== 'telegraph' && frames++ < 500) t.step(near);
    const first = TRAINER.pattern[0];
    if (!first) throw new Error('sin patrón');
    let telegraph = 0;
    while (t.state === 'telegraph') {
      t.step(near);
      telegraph++;
    }
    expect(telegraph).toBe(first.telegraph);
    expect(t.state).toBe('strike');
    expect(t.strikeShape()).not.toBeNull();
    let active = 0;
    while (t.state === 'strike') {
      t.step(near);
      active++;
    }
    expect(active).toBe(first.active);
  });
  it('apunta al jugador y en los últimos pasos del aviso deja de seguirle (se puede esquivar de lado)', () => {
    const t = new TrainerArm(post);
    let guard = 0;
    while (t.state !== 'telegraph' && guard++ < 500) t.step(near);
    for (let i = 0; i < 10; i++) t.step(near);
    expect(Math.abs(t.aim)).toBeLessThan(0.01);
    const up = { x: 100, y: 60 };
    while (t.timer < (t.current.telegraph - TRAINER.lockAimBefore) + 2) t.step(up);
    const locked = t.aim;
    for (let i = 0; i < 6; i++) t.step({ x: 60, y: 100 });
    expect(t.aim).toBe(locked);
  });
  it('un parry perfecto la aturda; un golpe suyo pega una sola vez', () => {
    const t = new TrainerArm(post);
    t.state = 'strike';
    t.timer = 0;
    t.aim = 0;
    expect(t.strikeHits({ x: 130, y: 100, r: 7 })).toBe(true);
    t.markStruck();
    expect(t.strikeHits({ x: 130, y: 100, r: 7 })).toBe(false);
    t.stun();
    expect(t.state).toBe('stunned');
    expect(t.parried).toBe(1);
    for (let i = 0; i < TRAINER.stunFrames + 1; i++) t.step(near);
    expect(t.state).not.toBe('stunned');
  });
});

describe('la sala completa (simulación)', () => {
  const room = parseRoom(TEST_ROOM, SOLID_CHARS, SPAWN_CHARS);
  it('el mapa es válido: marcas necesarias, y todo es alcanzable desde donde aparece el jugador', () => {
    expect(room.spawns['S']).toHaveLength(1);
    expect(room.spawns['A']).toHaveLength(1);
    expect((room.spawns['B'] ?? []).length + (room.spawns['M'] ?? []).length).toBeGreaterThanOrEqual(2);
    const s = room.spawns['S']?.[0];
    if (!s) throw new Error('sin aparición');
    const reach = reachableTiles(room.grid, Math.floor(s.x / 16), Math.floor(s.y / 16));
    let free = 0;
    for (let y = 0; y < room.grid.height; y++) for (let x = 0; x < room.grid.width; x++) if (!room.grid.isSolid(x, y)) free++;
    expect(reach.size).toBe(free);
    for (const key of ['B', 'M', 'A'] as const) {
      for (const p of room.spawns[key] ?? []) {
        const t = [Math.floor(p.x / 16) + 1, Math.floor(p.y / 16)] as const;
        const near = [t, [t[0] - 2, t[1]], [t[0] - 1, t[1] + 1], [t[0] - 1, t[1] - 1]].some(([x, y]) => reach.has((y ?? 0) * room.grid.width + (x ?? 0)));
        expect(near, `se puede llegar hasta ${key}`).toBe(true);
      }
    }
    expect(room.grid.pixelWidth).toBeGreaterThan(480);
    expect(room.grid.pixelHeight).toBeGreaterThan(270);
  });
  it('no se puede atravesar a un maniquí', () => {
    const sim = new PlaySim(room);
    const d = sim.dummies[0];
    if (!d) throw new Error('sin maniquí');
    sim.player.teleport(d.home.x - 30, d.home.y, 0);
    for (let i = 0; i < 90; i++) sim.step(inp({ move: { x: 1, y: 0 } }));
    expect(sim.player.x).toBeLessThan(d.home.x);
  });
  it('probar el brazo de entrenamiento de punta a punta: sin hacer nada te pega; con un parry a tiempo lo aturdes', () => {
    const sim = new PlaySim(room);
    const t = sim.trainer;
    if (!t) throw new Error('sin brazo');
    sim.player.teleport(t.post.x - 28, t.post.y, 0);
    let hurt = false;
    for (let i = 0; i < 400 && !hurt; i++) {
      sim.step(IDLE);
      hurt = sim.player.stats.hurts > 0;
    }
    expect(hurt).toBe(true);

    const sim2 = new PlaySim(room);
    const t2 = sim2.trainer;
    if (!t2) throw new Error('sin brazo');
    sim2.player.teleport(t2.post.x - 28, t2.post.y, 0);
    let guard = 0;
    while (sim2.player.stats.parries === 0 && guard++ < 500) {
      // sube la guardia justo para que la ventana de parry cubra el golpe
      const timeToStrike = t2.state === 'telegraph' ? t2.current.telegraph - t2.timer : 999;
      sim2.step(timeToStrike <= PLAYER.guard.raise + 4 ? inp({ pressed: sim2.player.mode === 'guard' ? [] : ['guard'], held: ['guard'] }) : IDLE);
    }
    for (let i = 0; i < 12; i++) sim2.step(inp({ held: ['guard'] }));
    expect(sim2.player.stats.parries).toBe(1);
    expect(t2.state).toBe('stunned');
    expect(sim2.player.stats.hurts).toBe(0);
  });
  it('esquivar de lado el golpe del brazo funciona', () => {
    const sim = new PlaySim(room);
    const t = sim.trainer;
    if (!t) throw new Error('sin brazo');
    sim.player.teleport(t.post.x - 28, t.post.y, 0);
    let guard = 0;
    while (t.state !== 'strike' && guard++ < 600) {
      const timeToStrike = t.state === 'telegraph' ? t.current.telegraph - t.timer : 999;
      sim.step(timeToStrike === 8 ? inp({ pressed: ['dodge'], move: { x: 0, y: 1 } }) : IDLE);
    }
    for (let i = 0; i < 20; i++) sim.step(inp({ move: { x: 0, y: 1 } }));
    expect(sim.player.stats.hurts).toBe(0);
  });
  it('reiniciar la sala lo deja todo a cero', () => {
    const sim = new PlaySim(room);
    sim.player.stats.hits = 5;
    sim.dummies[0]?.receiveHit({ damage: 5, from: { x: 0, y: 0 }, knockback: 100, counter: false });
    sim.reset();
    expect(sim.player.stats.hits).toBe(0);
    expect(sim.dummies[0]?.hits).toBe(0);
    expect(sim.player.mode).toBe('free');
  });
});
