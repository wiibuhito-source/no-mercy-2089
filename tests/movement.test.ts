import { describe, expect, it } from 'vitest';
import { applyDeadzone, InputState } from '../src/core/input/inputState';
import { bindKey, bindPadButton, clearSlot, isReservedKey, keyLabel, padLabel, parseBindings, serializeBindings, unboundActions, unreachableActions, whoUsesKey } from '../src/core/input/bindings';
import { angleDiff, DIR_VECTORS, dirFromAngle, dirFromVector, dirWithHysteresis, length, normalize } from '../src/core/math/vec2';
import { approachVelocity, dodgeProfile } from '../src/core/player/movement';
import { PlayerSim } from '../src/core/player/playerSim';
import { FixedStepper, STEP_MS } from '../src/core/time/fixedStep';
import { moveCircle } from '../src/core/world/collision';
import { parseRoom, reachableTiles } from '../src/core/world/tilemap';
import { ACTIONS, DEFAULT_BINDINGS } from '../src/data/controls';
import { PLAYER } from '../src/data/player';
import { emptyGrid, IDLE, inp } from './play.helpers';

describe('tiempo fijo (60 pasos por segundo)', () => {
  it('da los mismos pasos por segundo vaya el monitor a 30, 60 o 144 FPS', () => {
    for (const fps of [30, 60, 144]) {
      const s = new FixedStepper();
      let steps = 0;
      for (let i = 0; i < fps * 10; i++) steps += s.advance(1000 / fps);
      expect(Math.abs(steps - 600)).toBeLessThanOrEqual(1);
    }
  });
  it('si la pestaña se duerme no intenta recuperar todo de golpe', () => {
    const s = new FixedStepper();
    expect(s.advance(5000)).toBeLessThanOrEqual(6);
    expect(s.advance(STEP_MS)).toBe(1);
  });
});

describe('8 direcciones', () => {
  it('cada ángulo cae en su dirección y los vectores salen unitarios', () => {
    expect(dirFromAngle(0)).toBe(0);
    expect(dirFromAngle(Math.PI / 2)).toBe(2);
    expect(dirFromAngle(-Math.PI / 2)).toBe(6);
    expect(dirFromAngle(Math.PI)).toBe(4);
    for (const v of DIR_VECTORS) expect(length(v)).toBeCloseTo(1, 5);
    expect(dirFromVector({ x: 1, y: -1 })).toBe(7);
    expect(dirFromVector({ x: 0, y: 0 }, 3)).toBe(3);
  });
  it('la histéresis evita parpadear entre dos direcciones en el borde', () => {
    const edge = { x: Math.cos(Math.PI / 8 + 0.02), y: Math.sin(Math.PI / 8 + 0.02) };
    expect(dirWithHysteresis(0, edge)).toBe(0);
    expect(dirWithHysteresis(1, edge)).toBe(1);
    expect(dirWithHysteresis(0, { x: 0, y: 1 })).toBe(2);
    expect(Math.abs(angleDiff(0.1, -0.1))).toBeCloseTo(0.2, 5);
  });
});

describe('controles', () => {
  it('WASD y flechas mueven; en diagonal no se va más rápido', () => {
    const i = new InputState();
    i.keyDown('KeyW');
    i.keyDown('KeyD');
    const s = i.consumeStep();
    expect(length(s.move)).toBeCloseTo(1, 5);
    expect(s.move.x).toBeGreaterThan(0);
    expect(s.move.y).toBeLessThan(0);
  });
  it('una pulsación muy corta (entre dos pasos) no se pierde, y el flanco se entrega una sola vez', () => {
    const i = new InputState();
    i.keyDown('Mouse0');
    i.keyUp('Mouse0');
    const a = i.consumeStep();
    expect(a.pressed.light).toBe(true);
    expect(a.held.light).toBe(true);
    const b = i.consumeStep();
    expect(b.pressed.light).toBe(false);
    expect(b.held.light).toBe(false);
  });
  it('mantener una tecla solo da "pressed" el primer paso', () => {
    const i = new InputState();
    i.keyDown('KeyF');
    expect(i.consumeStep().pressed.guard).toBe(true);
    const next = i.consumeStep();
    expect(next.pressed.guard).toBe(false);
    expect(next.held.guard).toBe(true);
  });
  it('al perder el foco se sueltan las teclas (no se queda corriendo solo)', () => {
    const i = new InputState();
    i.keyDown('KeyD');
    i.consumeStep();
    i.releaseAll();
    expect(length(i.consumeStep().move)).toBe(0);
  });
  it('el stick tiene zona muerta y se reescala; el mando también pulsa acciones', () => {
    expect(applyDeadzone(0.1, 0.1, 0.22)).toEqual({ x: 0, y: 0 });
    expect(length(applyDeadzone(1, 0, 0.22))).toBeCloseTo(1, 5);
    const i = new InputState();
    i.setPad({ axes: [0.6, 0], buttons: [] });
    expect(i.consumeStep().move.x).toBeGreaterThan(0.2);
    const buttons: boolean[] = [];
    buttons[2] = true;
    i.setPad({ axes: [0, 0], buttons });
    expect(i.consumeStep().pressed.light).toBe(true);
  });
  it('por defecto: clic izquierdo golpe normal, clic derecho golpe fuerte y F para bloquear/parry', () => {
    expect(DEFAULT_BINDINGS.light.keys).toEqual(['Mouse0']);
    expect(DEFAULT_BINDINGS.heavy.keys).toEqual(['Mouse2']);
    expect(DEFAULT_BINDINGS.guard.keys).toEqual(['KeyF']);
    expect(unboundActions(DEFAULT_BINDINGS)).toEqual([]);
  });
  it('el ratón entra como una tecla más: el clic izquierdo da golpe y el derecho golpe fuerte', () => {
    const i = new InputState();
    i.keyDown('Mouse0');
    expect(i.consumeStep().pressed.light).toBe(true);
    i.keyUp('Mouse0');
    i.keyDown('Mouse2');
    const s = i.consumeStep();
    expect(s.pressed.heavy).toBe(true);
    expect(s.pressed.light).toBe(false);
  });
  it('se puede reconfigurar: una tecla no puede hacer dos cosas (se intercambian) y ninguna acción se queda sin nada', () => {
    const b = bindKey(DEFAULT_BINDINGS, 'light', 'KeyF');
    expect(b.light.keys).toEqual(['KeyF']);
    expect(b.guard.keys).toEqual(['Mouse0']); // la parada se queda con lo que tenía el golpe: intercambio
    expect(unreachableActions(b)).toEqual([]);
    const p = bindPadButton(DEFAULT_BINDINGS, 'light', 0);
    expect(p.dodge.pad).toEqual([2]);
    expect(p.light.pad).toEqual([0]);
    expect(unboundActions(DEFAULT_BINDINGS)).toEqual([]);
    expect(keyLabel('KeyW')).toBe('W');
    expect(keyLabel('Space')).toBe('ESPACIO');
    expect(keyLabel('Mouse0')).toBe('CLIC IZQ');
    expect(keyLabel('Mouse2')).toBe('CLIC DER');
    expect(padLabel(6)).toBe('LT');
  });
  it('cada acción admite 2 teclas: el segundo hueco añade y no pisa el primero', () => {
    const b = bindKey(DEFAULT_BINDINGS, 'guard', 'KeyG', 1);
    expect(b.guard.keys).toEqual(['KeyF', 'KeyG']);
    const c = bindKey(b, 'guard', 'KeyH', 5); // un hueco que no existe cae en el último
    expect(c.guard.keys).toEqual(['KeyF', 'KeyH']);
    expect(bindKey(b, 'guard', 'KeyF', 0).guard.keys).toEqual(['KeyF', 'KeyG']); // misma tecla en el mismo hueco: nada cambia
    expect(bindKey(b, 'guard', 'KeyG', 0).guard.keys).toEqual(['KeyG', 'KeyF']); // mover entre huecos de la misma acción
  });
  it('vaciar un hueco, saber quién usa una tecla y teclas reservadas', () => {
    expect(clearSlot(DEFAULT_BINDINGS, 'guard', 'keys', 0).guard.keys).toEqual([]);
    expect(unboundActions(clearSlot(DEFAULT_BINDINGS, 'guard', 'keys', 0))).toEqual(['guard']);
    expect(unreachableActions(clearSlot(clearSlot(DEFAULT_BINDINGS, 'interact', 'keys', 0), 'interact', 'pad', 0))).toEqual(['interact']);
    expect(whoUsesKey(DEFAULT_BINDINGS, 'Mouse2')).toBe('heavy');
    expect(whoUsesKey(DEFAULT_BINDINGS, 'KeyQ')).toBeNull();
    expect(isReservedKey('Escape')).toBe(true);
    expect(isReservedKey('F1')).toBe(true);
    expect(isReservedKey('KeyF')).toBe(false);
  });
  it('los controles se guardan y se cargan igual, y un guardado roto o viejo nunca rompe nada', () => {
    const custom = bindPadButton(bindKey(DEFAULT_BINDINGS, 'dodge', 'KeyQ', 0), 'guard', 7, 0);
    expect(parseBindings(serializeBindings(custom))).toEqual(custom);
    expect(parseBindings(null)).toEqual(DEFAULT_BINDINGS);
    expect(parseBindings('esto no es json')).toEqual(DEFAULT_BINDINGS);
    expect(parseBindings('{"v":1}')).toEqual(DEFAULT_BINDINGS);
    expect(parseBindings('{"v":1,"bindings":{"light":{"keys":[5],"pad":"x"}}}').light).toEqual(DEFAULT_BINDINGS.light);
    // una tecla repetida entre acciones se la queda la primera; las reservadas se descartan
    const dup = JSON.stringify({ v: 1, bindings: { ...DEFAULT_BINDINGS, light: { keys: ['KeyQ'], pad: [2] }, heavy: { keys: ['KeyQ', 'F1'], pad: [3] } } });
    const parsed = parseBindings(dup);
    expect(parsed.light.keys).toEqual(['KeyQ']);
    expect(parsed.heavy.keys).toEqual([]);
    for (const a of ACTIONS) expect(parsed[a].keys.length).toBeLessThanOrEqual(2);
  });
});

describe('movimiento y colisiones', () => {
  it('acelera hasta la velocidad de andar y frena al soltar', () => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 30; i++) v = approachVelocity(v, { x: 1, y: 0 }, PLAYER.walkSpeed, 1 / 60);
    expect(v.x).toBeCloseTo(PLAYER.walkSpeed, 3);
    for (let i = 0; i < 12; i++) v = approachVelocity(v, { x: 0, y: 0 }, PLAYER.walkSpeed, 1 / 60);
    expect(v.x).toBe(0);
  });
  it('invertir el sentido es más ágil que arrancar', () => {
    const turn = approachVelocity({ x: 60, y: 0 }, { x: -1, y: 0 }, 60, 1 / 60);
    const start = approachVelocity({ x: 0, y: 0 }, { x: -1, y: 0 }, 60, 1 / 60);
    expect(Math.abs(turn.x - 60)).toBeGreaterThan(Math.abs(start.x));
  });
  it('andar y correr tienen velocidades distintas y la diagonal no es más rápida', () => {
    const run = (held: Array<'run'>, move: { x: number; y: number }): number => {
      const p = new PlayerSim(emptyGrid(60, 30), 100, 100);
      for (let i = 0; i < 60; i++) p.step(inp({ move, held }));
      return p.actualSpeed;
    };
    const walk = run([], { x: 1, y: 0 });
    const sprint = run(['run'], { x: 1, y: 0 });
    const diag = run(['run'], normalize({ x: 1, y: 1 }));
    expect(walk).toBeCloseTo(PLAYER.walkSpeed, 0);
    expect(sprint).toBeCloseTo(PLAYER.runSpeed, 0);
    expect(sprint).toBeGreaterThan(walk * 1.6);
    expect(diag).toBeCloseTo(PLAYER.runSpeed, 0);
  });
  it('mira hacia donde se mueve (8 direcciones) y la fase de pasos avanza con el suelo, no con el reloj', () => {
    const p = new PlayerSim(emptyGrid(60, 30), 100, 100);
    for (let i = 0; i < 20; i++) p.step(inp({ move: { x: 0, y: 1 } }));
    expect(p.facing).toBe(2);
    const phase = p.stridePhase;
    expect(phase).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) p.step(IDLE);
    const after = p.stridePhase;
    for (let i = 0; i < 20; i++) p.step(IDLE);
    expect(p.stridePhase).toBe(after);
  });
  it('las paredes bloquean y se desliza por ellas, también corriendo y esquivando (nunca las atraviesa)', () => {
    const g = emptyGrid(12, 8);
    const c = { x: 40, y: 40, r: PLAYER.radius };
    moveCircle(g, c, -100, 0);
    expect(c.x).toBeGreaterThanOrEqual(16 + PLAYER.radius - 0.001);
    const c2 = { x: 40, y: 60, r: PLAYER.radius };
    moveCircle(g, c2, -30, 30); // contra la esquina: avanza por un eje
    expect(c2.x).toBeGreaterThanOrEqual(16 + PLAYER.radius - 0.001);
    expect(c2.y).toBeGreaterThan(60);
    const fast = new PlayerSim(g, 100, 60);
    for (let i = 0; i < 200; i++) fast.step(inp({ move: { x: 1, y: 0 }, held: ['run'] }));
    expect(fast.x).toBeLessThanOrEqual((12 - 1) * 16 - PLAYER.radius + 0.001);
    const dodger = new PlayerSim(g, 160, 60);
    for (let i = 0; i < 40; i++) dodger.step(inp({ move: { x: 1, y: 0 }, pressed: i === 0 ? ['dodge'] : [] }));
    expect(dodger.x).toBeLessThanOrEqual((12 - 1) * 16 - PLAYER.radius + 0.001);
  });
  it('la esquiva recorre exactamente su distancia y arranca rápido', () => {
    const steps = dodgeProfile(16, 62);
    expect(steps.reduce((s, n) => s + n, 0)).toBeCloseTo(62, 6);
    expect(steps[0]).toBeGreaterThan(steps[15] ?? 0);
  });
});

describe('mapas', () => {
  it('lee un mapa de texto, marca sólidos y apariciones, y rechaza filas torcidas', () => {
    const r = parseRoom(['####', '#S.#', '####'], '#', 'S');
    expect(r.grid.isSolid(0, 0)).toBe(true);
    expect(r.grid.isSolid(1, 1)).toBe(false);
    expect(r.grid.isSolid(-1, 1)).toBe(true);
    expect(r.spawns['S']?.[0]).toEqual({ x: 24, y: 24 });
    expect(() => parseRoom(['###', '##'], '#', 'S')).toThrow();
    expect(reachableTiles(r.grid, 1, 1).size).toBe(2);
  });
});
