// Escena 11: 2089. Adrián en su taller, con su cafecito. Suena el móvil: número desconocido.
// Taller con tres planos (pared del fondo, banco y coche, y el taburete con el carrito delante), y una llamada
// proyectada como holograma sobre el móvil (pequeña, con haz de luz, anillos que laten y destellos de interferencia).
import { PixelCanvas } from '../../../core/pixelCanvas';
import { drawPixelText } from '../../../core/pixelText';
import { PAL } from '../../../data/menuPalette';
import { buildGlowDisc } from '../../menu/art/glow';
import { buildNeonSign } from '../../menu/art/neon';
import { ART_W, contactShadow, haze, layer, newArt, personActor, powerLine, sipActor, skyline, stars, swayActor, type ArtActor, type SceneArt } from './kit';
import { buildCatFrames, CAT_H } from './cat';
import { SCALE } from './characters';
import { poster, wallTexture } from './details';
import { benchItems, BENCH_TOP, car, cart, CART_TOP, concreteFloor, FLOOR, photoFrame, pegboard, radio, rollupDoor, shelf, stool, tireStack, toolChest, wallClock, WALL_FLOOR, workbench, workLamp } from './workshop';

/** Posición del taburete de Adrián (el pie del taburete). */
export const STOOL_X = 212;
/** Móvil sobre el carrito (esquina izquierda de su sprite). */
export const PHONE_X = 244;
/** Esquina del holograma de la llamada. */
export const HOLO_X = 240;
export const HOLO_Y = 26;
const LAMP_X = 200;
const HOLO_W = 84;
const HOLO_H = 92;

/** Móvil apoyado en su soporte. `ring` = suena (pantalla brillante con la llamada); `n` = fotograma de la animación. */
function phoneSprite(ring: boolean, n: number): PixelCanvas {
  const c = new PixelCanvas(14, 24);
  c.fillPolygon([{ x: 3, y: 23 }, { x: 10, y: 23 }, { x: 8, y: 19 }, { x: 5, y: 19 }], 0x2a2a42); // soporte
  c.fillRect(2, 2, 10, 19, 0x14121e);
  c.strokeRect(2, 2, 10, 19, 0x6a6a9a, 0.9);
  c.fillRect(3, 4, 8, 15, ring ? 0x2a0a3a : 0x0a1220);
  if (!ring) {
    c.fillRect(4, 8, 6, 1, 0x4a6a8a, 0.8); // hora en reposo
    c.fillRect(4, 11, 3, 1, 0x4a6a8a, 0.5);
  } else {
    c.fillRect(3, 4, 8, 15, PAL.magenta, 0.16 + 0.1 * (n % 2));
    c.fillCircle(7, 9, 2.6 + (n % 2) * 0.5, 0xffc8f0, 0.9);
    c.fillCircle(7, 8, 1.1, 0x2a0a3a);
    c.fillRect(5, 11, 4, 1, 0x2a0a3a);
    c.fillRect(4, 15, 2, 2, 0xff3b5c);
    c.fillRect(8, 15, 2, 2, 0x4fffc0);
    c.fillRect(6, 3, 2, 1, 0x05020d);
  }
  return c;
}

/** Ondas de la vibración alrededor del móvil (ondas sobre el carrito). */
function ringWaves(n: number): PixelCanvas {
  const c = new PixelCanvas(64, 64);
  for (let k = 0; k < 3; k++) {
    const r = 12 + ((n + k * 1.3) % 4) * 6;
    const a = 0.55 - ((n + k * 1.3) % 4) * 0.12;
    for (let t = 0; t < 40; t++) {
      const ang = -2.4 + t * 0.075;
      c.setPixel(32 + Math.cos(ang) * r, 34 + Math.sin(ang) * r * 0.9, PAL.pink, Math.max(0, a));
    }
  }
  return c;
}

/**
 * La llamada entrante como holograma: panel translúcido con esquinas luminosas, líneas de barrido, un avatar
 * desconocido con anillos que laten, el número, y los botones de colgar y coger. 6 fotogramas; en dos de ellos
 * se descoloca una franja (interferencia), y un barrido de luz recorre el panel.
 */
export function callFrames(): PixelCanvas[] {
  const W = HOLO_W;
  const H = HOLO_H;
  return [0, 1, 2, 3, 4, 5].map((n) => {
    const c = new PixelCanvas(W, H);
    // cuerpo translúcido con degradado y líneas de barrido
    c.fillGradientV(0, 0, W, H, [{ at: 0, color: 0x2a0a3e }, { at: 1, color: 0x0a0418 }], 14);
    for (let y = 0; y < H; y += 2) c.fillRect(0, y, W, 1, 0x000000, 0.12);
    const alphaMask = new PixelCanvas(W, H);
    alphaMask.fillRect(0, 0, W, H, 0xffffff, 1);
    // borde con luz y esquinas de color
    c.strokeRect(0, 0, W, H, PAL.magenta, 0.85);
    for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [W - 1, 0, -1, 1], [0, H - 1, 1, -1], [W - 1, H - 1, -1, -1]] as const) {
      c.fillRect(Math.min(cx, cx + sx * 6), cy, 7, 1, PAL.cyan);
      c.fillRect(cx, Math.min(cy, cy + sy * 6), 1, 7, PAL.cyan);
    }
    // cabecera: hora, cobertura y batería
    drawPixelText(c, '03:12', 5, 4, { color: 0xffffff });
    for (let i = 0; i < 4; i++) c.fillRect(W - 30 + i * 3, 9 - i, 2, 1 + i, 0xffffff, i < 3 ? 0.95 : 0.4);
    c.strokeRect(W - 16, 4, 10, 5, 0xffffff, 0.9);
    c.fillRect(W - 15, 5, 6, 3, 0x4fffc0);
    c.fillRect(W - 6, 5, 1, 3, 0xffffff);
    c.fillRect(4, 12, W - 8, 1, PAL.magenta, 0.4);
    const dots = '.'.repeat(1 + (n % 3));
    drawPixelText(c, `LLAMANDO${dots}`, 5, 15, { color: PAL.pink });
    // avatar desconocido con anillos que laten
    const cx = W / 2;
    const cy = 38;
    for (let k = 0; k < 3; k++) {
      const r = 14 + ((n + k * 2) % 6) * 2.3;
      const a = 0.55 - ((n + k * 2) % 6) * 0.09;
      for (let t = 0; t < 110; t++) c.setPixel(cx + Math.cos(t * 0.0571) * r, cy + Math.sin(t * 0.0571) * r, PAL.magenta, Math.max(0, a));
    }
    c.fillCircle(cx, cy, 12, 0x4a1a5a);
    c.fillCircle(cx, cy, 10.5, 0x2a0a3a);
    c.fillCircle(cx, cy - 3, 4, 0x9a6aaa);
    c.fillEllipse(cx, cy + 9, 8, 5, 0x9a6aaa);
    drawPixelText(c, '?', cx - 2, cy - 6, { color: 0xffffff });
    // interferencia: una franja del avatar se descoloca y se tiñe de cian
    if (n === 2 || n === 4) {
      const gy0 = cy - 8 + (n === 2 ? 2 : 8);
      for (let y = gy0; y < gy0 + 3; y++) {
        for (let x = 20; x < W - 20; x++) {
          const col = c.colorAt(x, y);
          c.setPixel(x + (n === 2 ? 2 : -2), y, col, c.alphaAt(x, y));
          c.setPixel(x - (n === 2 ? 1 : -1), y, PAL.cyan, 0.45);
        }
      }
    }
    // número y prefijo
    drawPixelText(c, 'NÚMERO', (W - 36) / 2, 49, { color: 0xffffff });
    drawPixelText(c, 'DESCONOCIDO', (W - 66) / 2, 60, { color: PAL.blush });
    drawPixelText(c, '+1 305 ...', (W - 60) / 2, 68, { color: PAL.sun });
    // botones: colgar (rojo), coger (verde con halo que late) y flechas de deslizar
    c.fillCircle(14, 84, 6, 0xc02a4a);
    c.line(11, 81, 17, 87, 0xffffff);
    c.line(17, 81, 11, 87, 0xffffff);
    c.fillCircle(W - 14, 84, 8 + (n % 2), 0x1ff3a0, 0.16);
    c.fillCircle(W - 14, 84, 6, 0x1fc070);
    c.thickLine(W - 17, 86, W - 11, 81, 1.1, 0xffffff);
    c.fillCircle(W - 17, 86, 1.5, 0xffffff);
    c.fillCircle(W - 11, 81, 1.5, 0xffffff);
    for (let i = 0; i < 3; i++) {
      const x = 28 + ((i + n) % 3) * 6;
      const a = 0.35 + 0.2 * ((i + n) % 3);
      c.line(x, 81, x + 3, 84, 0xffffff, a);
      c.line(x + 3, 84, x, 87, 0xffffff, a);
    }
    // barrido de luz que recorre el panel de arriba a abajo
    const sweep = Math.floor((n / 6) * (H + 14)) - 7;
    for (let y = sweep; y < sweep + 6; y++) if (y >= 1 && y < H - 1) c.fillRect(1, y, W - 2, 1, 0xffffff, 0.1 - Math.abs(y - sweep - 3) * 0.02);
    // el holograma es translúcido: se ve el taller a través
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = c.alphaAt(x, y);
      if (a <= 0) continue;
      const col = c.colorAt(x, y);
      const lum = ((col >> 16) & 255) * 0.3 + ((col >> 8) & 255) * 0.59 + (col & 255) * 0.11;
      c.putPixel(x, y, col, lum < 80 ? 0.74 : 1);
    }
    return c;
  });
}

export function buildPresentArt(): SceneArt {
  // --- La ciudad al otro lado del portón
  const back = newArt();
  back.fillGradientV(0, 0, ART_W, 200, [{ at: 0, color: PAL.ink }, { at: 0.7, color: 0x4a1f6a }, { at: 1, color: 0xa03a8a }], 14);
  stars(back, 5, 50, 100);
  back.fillCircle(440, 66, 9, 0xf6d4e6);
  back.fillCircle(437, 63, 2.5, 0xd9a8c8, 0.7);
  skyline(back, 13, 172, 24, 110, 0x241450, 0.34);
  skyline(back, 14, 190, 12, 50, 0x0d0722, 0.24);
  back.fillRect(0, 190, ART_W, 90, 0x0d0722);

  // --- La pared del fondo, el suelo y todo lo que está pegado a ella
  const c = newArt();
  c.fillGradientV(0, 0, ART_W, WALL_FLOOR, [{ at: 0, color: 0x0b0618 }, { at: 0.55, color: 0x170f38 }, { at: 1, color: 0x261a52 }], 12);
  wallTexture(c, 0, 0, 350, WALL_FLOOR, 51, 0.08, 0x05020d);
  concreteFloor(c, LAMP_X);
  rollupDoor(c, 352, 52, 140, 98);
  const sign = buildNeonSign('TALLER', PAL.cyan, 2);
  c.blit(sign.glow, 388 - sign.glowPad, 26 - sign.glowPad);
  c.blit(sign.on, 388, 26);
  pegboard(c, 8, 34, 86, 102);
  toolChest(c, 38, 54);
  radio(c, 110, 54);
  poster(c, 160, 50, 16, 22, 3);
  shelf(c, 104, 106, 86);
  photoFrame(c, 108, 89);
  wallClock(c, 337, 70);
  car(c, WALL_FLOOR + 2);
  workbench(c, 100, 326);
  benchItems(c);
  haze(c, WALL_FLOOR - 20, WALL_FLOOR + 2, 0x6a5ab0, 0.0, 0.08);
  workLamp(c, LAMP_X, FLOOR);
  // el plano cercano: neumáticos, y el carrito donde se apoya el móvil
  tireStack(c, 22, FLOOR);
  cart(c, 236, 270);
  haze(c, FLOOR - 28, FLOOR, 0x6a5ab0, 0.0, 0.1);

  // --- Gato (en el banco, bajo la luz de la lámpara) y móvil (sobre el carrito)
  const catFrames = buildCatFrames();
  const cat: ArtActor = { canvas: catFrames[0] ?? new PixelCanvas(1, 1), x: 118, y: BENCH_TOP + 1 - CAT_H, bobPx: 0, bobMs: 1000, phaseMs: 0, frames: catFrames, frameMs: 230 };
  const phoneY = CART_TOP - 23;
  const phoneIdle: ArtActor = { canvas: phoneSprite(false, 0), x: PHONE_X, y: phoneY, bobPx: 0, bobMs: 1000, phaseMs: 0 };

  // --- Adrián, adulto, en el taburete alto: da sorbos a su cafecito
  const stoolLayer = new PixelCanvas(ART_W, 280);
  stool(stoolLayer, STOOL_X, 26);
  const style = {
    x: STOOL_X, footY: FLOOR, height: SCALE.adult, facing: 1 as const, pose: 'sit' as const, seat: 26 / SCALE.adult, sitStyle: 'relaxed' as const, lean: 0.04,
    top: 0x3a4cc0, topLight: 0x7a8cff, bottom: 0x24407e, outfit: 'jacket' as const, tee: 0xe8e4f4, glasses: PAL.cyan, hairStyle: 'messy' as const, rim: PAL.magenta, shoe: 0xece6fa, noShadow: true
  };
  const idle = sipActor(style);
  // …y cuando suena, deja la taza sobre el carrito y se inclina a por el móvil
  const alert = personActor({ ...style, lean: 0.1, reachTo: { x: PHONE_X - 2, y: CART_TOP - 9 } }, 1, 1800);
  const cupDown = new PixelCanvas(ART_W, 280);
  cupDown.fillRect(262, CART_TOP - 5, 5, 5, 0xfff0d2);
  cupDown.fillRect(267, CART_TOP - 4, 2, 3, 0xfff0d2, 0.75);
  cupDown.fillRect(262, CART_TOP - 5, 3, 1, 0x7a4a2a);

  // --- El móvil suena: vibra, ondas y la llamada proyectada en holograma
  const phoneRing: ArtActor = {
    canvas: phoneSprite(true, 0), x: PHONE_X, y: phoneY, bobPx: 0, bobMs: 1000, phaseMs: 0, swayPx: 1, swayMs: 90,
    frames: [0, 1, 2, 3].map((n) => phoneSprite(true, n)), frameMs: 160
  };
  const waves: ArtActor = { canvas: ringWaves(0), x: PHONE_X + 7 - 32, y: phoneY + 12 - 34, bobPx: 0, bobMs: 1000, phaseMs: 0, frames: [0, 1, 2, 3].map(ringWaves), frameMs: 170 };
  const frames = callFrames();
  const holo: ArtActor = { canvas: frames[0] ?? new PixelCanvas(1, 1), x: HOLO_X, y: HOLO_Y, bobPx: 1, bobMs: 2200, phaseMs: 0, frames, frameMs: 150 };
  // haz de luz del móvil al holograma, con motitas que suben
  const beam = new PixelCanvas(ART_W, 280);
  const bx0 = PHONE_X + 7;
  const by0 = phoneY + 1;
  const by1 = HOLO_Y + HOLO_H;
  for (let y = by1; y < by0; y++) {
    const k = (by0 - y) / (by0 - by1);
    const half = 3 + k * 20;
    const cx = bx0 + k * 30;
    beam.fillRect(cx - half, y, half * 2, 1, PAL.magenta, 0.3 * (1 - k * 0.5));
    beam.fillRect(cx - half, y, 1, 1, PAL.cyan, 0.5);
    beam.fillRect(cx + half - 1, y, 1, 1, PAL.cyan, 0.5);
  }
  for (let i = 0; i < 14; i++) beam.setPixel(bx0 + i * 2.1 - 6, by0 - 4 - ((i * 7) % (by0 - by1 - 6)), 0xffffff, 0.45);
  beam.blit(buildGlowDisc(30, PAL.magenta, 4, 0.3), bx0 - 30, phoneY - 18);
  beam.blit(buildGlowDisc(56, PAL.magenta, 4, 0.12), HOLO_X + HOLO_W / 2 - 56, HOLO_Y + HOLO_H / 2 - 56);

  // --- Primer plano: cable colgando
  const front = new PixelCanvas(ART_W, 280);
  const cable = new PixelCanvas(120, 30);
  powerLine(cable, 0, 2, 118, 8, 18, 0x05020d, 0.95);
  contactShadow(front, 0, 0, 0, 0);

  return [
    layer(back, 0.3),
    layer(c, 1, { actors: [cat, phoneIdle] }),
    layer(stoolLayer, 1),
    layer(new PixelCanvas(ART_W, 280), 1, { actors: [idle.actor], hideAtLine: 2, fadeMs: 160 }),
    layer(cupDown, 1, { actors: [alert.actor], revealAtLine: 2, fadeMs: 160 }),
    layer(beam, 1, { revealAtLine: 2, actors: [phoneRing, waves, holo] }),
    layer(front, 1.25, { actors: [swayActor(cable, 330, 0, 1, 3200)] })
  ];
}
