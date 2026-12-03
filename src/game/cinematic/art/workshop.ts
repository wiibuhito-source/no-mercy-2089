// Piezas del taller de Adrián (escena final, 2089), dibujadas por código (arte PROVISIONAL, sin Phaser).
// Cada función dibuja una cosa en un lienzo. `gy` = altura del suelo donde se apoya.
// El taller tiene tres planos: la pared del fondo (herramientas, estantería, portón), el banco y el coche pegados a ella
// (su suelo está en WALL_FLOOR) y, más cerca, el taburete y el carrito (su suelo es FLOOR). Así hay profundidad.
import { PixelCanvas, type Rgb } from '../../../core/pixelCanvas';
import { createRng } from '../../../core/rng';
import { PAL } from '../../../data/menuPalette';
import { buildGlowDisc, buildGlowEllipse } from '../../menu/art/glow';
import { contactShadow, eraseRect } from './kit';

/** Suelo del plano cercano (taburete, carrito): donde apoya Adrián. */
export const FLOOR = 190;
/** Suelo del plano del fondo (banco, coche, cajonera): donde la pared se junta con el suelo. */
export const WALL_FLOOR = 174;
/** Altura de la tapa del banco del fondo. */
export const BENCH_TOP = WALL_FLOOR - 36;
/** Altura de la tapa del carrito de delante. */
export const CART_TOP = FLOOR - 36;

const METAL = 0x9ab0c8;
const METAL_DARK = 0x5a6a8a;
const INK = 0x05020d;
const WOOD = 0x8a5a34;

/** Panel de herramientas con agujeros, herramientas colgadas y su sombra sobre el panel. */
export function pegboard(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.fillRect(x - 1, y - 1, w + 2, h + 2, 0x0a0618);
  c.fillRect(x, y, w, h, 0x1d1340);
  for (let yy = y + 3; yy < y + h - 2; yy += 5) for (let xx = x + 3; xx < x + w - 2; xx += 5) c.setPixel(xx, yy, 0x0a0618, 0.9);
  c.fillRect(x, y, w, 1, 0x4a3a90, 0.7);
  // sombra de cada herramienta (a la derecha y abajo) y la herramienta
  const tool = (draw: (dx: number, dy: number, col: Rgb, alpha: number, shadow: boolean) => void): void => {
    draw(2, 2, INK, 0.5, true);
    draw(0, 0, 0, 1, false);
  };
  // llaves fijas, de mayor a menor
  [[10, 30], [16, 38], [22, 34], [28, 26]].forEach(([dx, len], i) => {
    const col = [0x9ab0c8, 0xb8c8dc, 0x9ab0c8, 0xff7a6a][i] ?? METAL;
    tool((ox, oy, sc, a, sh) => {
      c.fillRect(x + (dx ?? 0) + ox, y + 8 + oy, 3, len ?? 20, sh ? sc : col, a);
      c.fillRect(x + (dx ?? 0) + ox - 1, y + 6 + oy, 5, 4, sh ? sc : col, a);
      if (!sh) {
        c.fillRect(x + (dx ?? 0) + 1, y + 11, 1, 8, 0xffffff, 0.35);
        c.fillRect(x + (dx ?? 0), y + 7, 3, 1, 0x1d1340);
      }
    });
  });
  // martillo
  tool((ox, oy, sc, a, sh) => {
    c.fillRect(x + 42 + ox, y + 12 + oy, 3, 34, sh ? sc : WOOD, a);
    c.fillRect(x + 37 + ox, y + 8 + oy, 13, 6, sh ? sc : 0x6a7088, a);
    if (!sh) {
      c.fillRect(x + 37, y + 8, 13, 1, 0xc8d0e0, 0.7);
      c.fillRect(x + 43, y + 16, 1, 26, 0xc89a64, 0.5);
    }
  });
  // alicates
  tool((ox, oy, sc, a, sh) => {
    c.line(x + 58 + ox, y + 10 + oy, x + 60 + ox, y + 30 + oy, sh ? sc : METAL, a);
    c.line(x + 62 + ox, y + 10 + oy, x + 60 + ox, y + 30 + oy, sh ? sc : METAL, a);
    c.fillRect(x + 57 + ox, y + 30 + oy, 2, 12, sh ? sc : 0xc8344a, a);
    c.fillRect(x + 61 + ox, y + 30 + oy, 2, 12, sh ? sc : 0xc8344a, a);
  });
  // destornilladores
  [[70, 0xffd36b], [76, 0xc8344a], [82, 0x4aa8ff]].forEach(([dx, col]) => {
    tool((ox, oy, sc, a, sh) => {
      c.fillRect(x + (dx ?? 0) + ox, y + 14 + oy, 3, 12, sh ? sc : (col ?? METAL), a);
      c.fillRect(x + (dx ?? 0) + 1 + ox, y + 26 + oy, 1, 14, sh ? sc : METAL, a);
    });
  });
  // sierra de mano
  tool((ox, oy, sc, a, sh) => {
    c.fillPolygon([{ x: x + 8 + ox, y: y + 60 + oy }, { x: x + 44 + ox, y: y + 58 + oy }, { x: x + 44 + ox, y: y + 66 + oy }, { x: x + 8 + ox, y: y + 68 + oy }], sh ? sc : 0xb8c8dc, a);
    c.fillRect(x + 44 + ox, y + 56 + oy, 8, 12, sh ? sc : 0xc8344a, a);
  });
  // rollo de cable y cinta métrica
  c.fillCircle(x + 64, y + 66, 8, 0x1a1030);
  c.fillCircle(x + 64, y + 66, 6, 0xff7a2a);
  c.fillCircle(x + 64, y + 66, 3, 0x1d1340);
  c.fillCircle(x + 78, y + 84, 6, 0x3a3a5a);
  c.fillRect(x + 75, y + 82, 6, 4, 0xffd36b);
  // llaves de vaso colgadas en fila abajo
  for (let i = 0; i < 6; i++) {
    c.fillRect(x + 8 + i * 5 + 1, y + 92, 4, 7 + (i % 3), INK, 0.5);
    c.fillRect(x + 8 + i * 5, y + 91, 4, 7 + (i % 3), i % 2 ? METAL : METAL_DARK);
  }
}

/** Foto enmarcada de su madre, con un tono cálido. */
export function photoFrame(c: PixelCanvas, x: number, y: number): void {
  c.fillRect(x, y, 14, 17, 0x5a3a2a);
  c.fillRect(x + 1, y + 1, 12, 15, 0x2a1a24);
  c.fillRect(x + 2, y + 2, 10, 13, 0xe8b27a);
  c.fillRect(x + 2, y + 9, 10, 6, 0x9a5a4a);
  c.fillCircle(x + 5, y + 7, 2, 0x4a2a24); // ella
  c.fillCircle(x + 5, y + 8, 1.4, 0xc98b5e);
  c.fillRect(x + 4, y + 10, 3, 5, 0x2a9a9a);
  c.fillCircle(x + 9, y + 10, 1.5, 0xc98b5e); // él, pequeño
  c.fillRect(x + 8, y + 12, 3, 3, 0x3b6fd0);
  c.fillRect(x + 2, y + 2, 10, 1, 0xffffff, 0.25);
  c.blit(buildGlowDisc(14, 0xffcf6b, 3, 0.18), x - 8, y - 6);
}

/** Radio con el dial encendido y antena. */
export function radio(c: PixelCanvas, x: number, y: number): void {
  c.fillRect(x, y, 32, 18, 0x4a3a62);
  c.strokeRect(x, y, 32, 18, 0x9a8ac2);
  c.fillRect(x + 4, y + 4, 15, 8, 0x1a0f2a);
  c.fillRect(x + 6, y + 7, 11, 1, PAL.sun, 0.95);
  c.fillRect(x + 10, y + 5, 1, 5, PAL.sun, 0.7);
  c.fillCircle(x + 25, y + 8, 3, 0x2a1a4a);
  c.fillCircle(x + 25, y + 8, 1, 0x9a8ac2);
  c.line(x + 29, y, x + 38, y - 16, 0x9a8ac2);
  c.blit(buildGlowDisc(16, PAL.sun, 3, 0.28), x + 2, y - 6);
}

/** Reloj de pared. */
export function wallClock(c: PixelCanvas, cx: number, cy: number): void {
  c.fillCircle(cx, cy, 11, 0x0a0a1e);
  c.fillCircle(cx, cy, 9, 0xcfc8e8);
  c.fillCircle(cx, cy, 8, 0x1a1030);
  for (let i = 0; i < 12; i++) c.setPixel(cx + Math.cos(i * 0.5236) * 7, cy + Math.sin(i * 0.5236) * 7, 0xcfc8e8, 0.9);
  c.line(cx, cy, cx, cy - 6, PAL.sun);
  c.line(cx, cy, cx + 4, cy + 2, PAL.sun);
  c.setPixel(cx, cy, 0xff3b5c);
}

/** Estante de pared con tablón, escuadras y sus cosas (latas de aceite, cajas, planta). */
export function shelf(c: PixelCanvas, x: number, y: number, w: number): void {
  c.fillRect(x, y, w, 3, 0x7a6aaa);
  c.fillRect(x, y, w, 1, 0xc8b8e8, 0.8);
  c.fillRect(x, y + 3, w, 1, INK, 0.5);
  for (const bx of [x + 6, x + w - 8]) c.fillPolygon([{ x: bx, y: y + 3 }, { x: bx + 3, y: y + 3 }, { x: bx, y: y + 11 }], 0x3a3a5a);
  // latas de aceite
  for (let i = 0; i < 3; i++) {
    const cx = x + 22 + i * 8;
    c.fillRect(cx, y - 11, 6, 11, [0xc8344a, 0xffd36b, 0x4aa8ff][i] ?? 0xc8344a);
    c.fillRect(cx, y - 11, 6, 1, 0xffffff, 0.4);
    c.fillRect(cx + 1, y - 7, 4, 2, 0xf4f0ff, 0.8);
  }
  // caja de piezas con etiqueta
  c.fillRect(x + 50, y - 12, 14, 12, 0x6a4a2a);
  c.fillRect(x + 50, y - 12, 14, 2, 0x8a6a42);
  c.fillRect(x + 53, y - 7, 8, 3, 0xe8dcc0);
  // planta en maceta
  c.fillRect(x + w - 14, y - 6, 7, 6, 0xa04a3a);
  c.fillCircle(x + w - 10, y - 10, 3.5, 0x2a8a4a);
  c.fillCircle(x + w - 13, y - 8, 2.4, 0x3aaa5a);
  c.fillCircle(x + w - 7, y - 8, 2.4, 0x3aaa5a);
}

/** Lámpara de taller colgada: cable, pantalla, bombilla y su cono de luz. */
export function workLamp(c: PixelCanvas, x: number, gy: number): void {
  c.fillRect(x, 0, 1, 62, 0x3a3a5a);
  c.fillPolygon([{ x: x - 4, y: 62 }, { x: x + 5, y: 62 }, { x: x + 12, y: 74 }, { x: x - 11, y: 74 }], 0x4a4a6a);
  c.fillRect(x - 11, 74, 23, 1, 0x8a8ab0);
  c.fillRect(x - 5, 75, 11, 3, PAL.window);
  c.fillRect(x - 3, 75, 7, 1, 0xffffff, 0.8);
  c.blit(buildGlowDisc(72, 0xffcf6b, 5, 0.3), x - 72, 78 - 72);
  // cono de luz hacia abajo, ancho
  for (let i = 0; i < gy - 78; i++) {
    const k = i / (gy - 78);
    c.fillRect(x - 6 - k * 52, 78 + i, 13 + k * 104, 1, 0xffcf6b, 0.12 * (1 - k * 0.55));
  }
}

/** Banco de trabajo contra la pared: tapa, frente con cajones y patas. */
export function workbench(c: PixelCanvas, x0: number, x1: number): void {
  const w = x1 - x0;
  c.fillRect(x0 + 2, BENCH_TOP + 5, w - 4, WALL_FLOOR - BENCH_TOP - 5, 0x241a40);
  c.fillRect(x0, BENCH_TOP, w, 5, 0x6a5a8a);
  c.fillRect(x0, BENCH_TOP, w, 1, 0xd8c8f4);
  c.fillRect(x0, BENCH_TOP + 5, w, 1, INK, 0.6);
  // patas
  c.fillRect(x0 + 2, BENCH_TOP + 5, 4, WALL_FLOOR - BENCH_TOP - 5, 0x161030);
  c.fillRect(x1 - 6, BENCH_TOP + 5, 4, WALL_FLOOR - BENCH_TOP - 5, 0x161030);
  // cajones
  const dw = Math.floor((w - 20) / 3);
  for (let i = 0; i < 3; i++) {
    const dx = x0 + 9 + i * (dw + 1);
    c.fillRect(dx, BENCH_TOP + 9, dw - 2, 14, 0x2e2250);
    c.strokeRect(dx, BENCH_TOP + 9, dw - 2, 14, 0x4a3f7a, 0.9);
    c.fillRect(dx + dw / 2 - 6, BENCH_TOP + 15, 10, 2, 0x9a90c0);
    c.fillRect(dx + dw / 2 - 6, BENCH_TOP + 15, 10, 1, 0xffffff, 0.3);
  }
  // estante inferior con bidones y cajas
  c.fillRect(x0 + 6, WALL_FLOOR - 7, w - 12, 2, 0x3a2e60);
  for (let i = 0; i < 5; i++) c.fillRect(x0 + 14 + i * 36, WALL_FLOOR - 15, 18, 8, [0x2a3a5a, 0x4a2a3a, 0x2a4a3a][i % 3] ?? 0x2a3a5a);
  contactShadow(c, (x0 + x1) / 2, WALL_FLOOR + 1, w, 0.55);
}

/** Cosas sobre el banco: portátil con diagnóstico, discos de freno, soldador con lupa y cafetera cubana. */
export function benchItems(c: PixelCanvas): void {
  const t = BENCH_TOP;
  // portátil abierto, con líneas de diagnóstico
  c.fillRect(178, t - 15, 22, 15, 0x24304a);
  c.strokeRect(178, t - 15, 22, 15, 0x6a8ab0);
  c.fillRect(180, t - 13, 18, 11, 0x05140f);
  c.fillRect(181, t - 11, 11, 1, 0x4fffc0);
  c.fillRect(181, t - 9, 14, 1, 0x4fffc0, 0.6);
  c.fillRect(181, t - 7, 8, 1, 0x4fffc0, 0.45);
  c.fillRect(181, t - 5, 12, 1, PAL.cyan, 0.5);
  c.fillRect(176, t - 1, 26, 1, 0x4a5a7a);
  c.blit(buildGlowDisc(20, 0x4fffc0, 3, 0.16), 179 - 8, t - 24);
  // discos de freno apoyados en la pared (a la izquierda del portátil, lejos de Adrián y del móvil)
  c.fillCircle(160, t - 8, 8, 0x1a1a2a);
  c.fillCircle(160, t - 8, 7, 0x8a94a8);
  c.fillCircle(160, t - 8, 2.4, 0x2a2a3a);
  for (let i = 0; i < 6; i++) c.setPixel(160 + Math.cos(i * 1.047) * 4.5, t - 8 + Math.sin(i * 1.047) * 4.5, 0x2a2a3a);
  c.fillRect(153, t - 15, 14, 1, 0xffffff, 0.2);
  c.fillCircle(172, t - 5, 5, 0x1a1a2a);
  c.fillCircle(172, t - 5, 4, 0x6a748a);
  c.fillCircle(172, t - 5, 1.4, 0x2a2a3a);
  // bandeja de destornilladores
  c.fillRect(252, t - 4, 24, 4, 0x1a1030);
  for (let i = 0; i < 4; i++) c.fillRect(254 + i * 5, t - 9, 3, 5, [0xffd36b, 0xc8344a, 0x4aa8ff, 0xffd36b][i] ?? METAL);
  // cafetera cubana (moka) y tacita
  c.fillPolygon([{ x: 282, y: t }, { x: 292, y: t }, { x: 291, y: t - 7 }, { x: 283, y: t - 7 }], 0xb8c0d0);
  c.fillPolygon([{ x: 283, y: t - 7 }, { x: 291, y: t - 7 }, { x: 289, y: t - 15 }, { x: 285, y: t - 15 }], 0x9aa2b4);
  c.fillRect(287, t - 16, 2, 2, 0x1a1a2a);
  c.fillRect(292, t - 13, 3, 6, 0x1a1a2a);
  c.fillRect(283, t - 7, 1, 7, 0xffffff, 0.4);
  c.fillRect(298, t - 5, 5, 5, 0xfff0d2);
  c.fillRect(303, t - 4, 2, 3, 0xfff0d2, 0.75);
  // soldador con lupa articulada y su luz
  c.fillRect(306, t - 6, 14, 6, 0x2a2a42);
  c.fillRect(306, t - 6, 14, 1, 0x5a5a82);
  c.fillRect(309, t - 4, 2, 2, 0xff3b5c);
  c.line(320, t - 4, 325, t - 7, 0xb8c8dc);
  c.fillRect(325, t - 8, 2, 2, 0xff7a2a);
  c.line(312, t - 6, 312, t - 26, METAL_DARK);
  c.line(312, t - 26, 322, t - 33, METAL_DARK);
  c.fillCircle(325, t - 35, 6, 0x1a1a2a);
  c.fillCircle(325, t - 35, 4.6, 0x8ab8d8, 0.5);
  c.blit(buildGlowDisc(14, PAL.cyan, 3, 0.14), 325 - 14, t - 35 - 14);
}

/** El coche, de lado, con el capó abierto y una lámpara de trabajo en el motor. Mira a la izquierda. */
export function car(c: PixelCanvas, gy: number): void {
  const BODY = 0x1a2a6a;
  const BODY_DK = 0x0e1640;
  const BODY_HI = 0x4a6aff;
  const gl = buildGlowEllipse(88, 8, PAL.cyan, 4, 0.3);
  c.blit(gl, 410 - 88, gy - 8);
  c.fillRect(336, gy - 7, 146, 4, BODY_DK); // faldones
  // carrocería baja y cabina
  c.fillPolygon([{ x: 336, y: gy - 5 }, { x: 336, y: gy - 21 }, { x: 342, y: gy - 25 }, { x: 386, y: gy - 26 }, { x: 482, y: gy - 26 }, { x: 482, y: gy - 5 }], BODY);
  c.fillPolygon([{ x: 386, y: gy - 26 }, { x: 399, y: gy - 48 }, { x: 453, y: gy - 50 }, { x: 472, y: gy - 27 }], BODY);
  c.line(399, gy - 48, 453, gy - 50, BODY_HI, 0.9); // luz en el techo
  // ventanas con reflejos
  const win = (pts: { x: number; y: number }[]): void => {
    c.fillPolygon(pts, 0x0a0a1e);
    c.fillPolygon(pts.map((p) => ({ x: p.x + (p.x < 420 ? 1 : 0), y: p.y })), 0x161a3a, 0.8);
  };
  win([{ x: 390, y: gy - 28 }, { x: 401, y: gy - 45 }, { x: 416, y: gy - 45 }, { x: 416, y: gy - 28 }]);
  win([{ x: 420, y: gy - 28 }, { x: 420, y: gy - 45 }, { x: 446, y: gy - 46 }, { x: 446, y: gy - 28 }]);
  win([{ x: 450, y: gy - 28 }, { x: 450, y: gy - 46 }, { x: 453, y: gy - 46 }, { x: 466, y: gy - 28 }]);
  c.line(403, gy - 44, 398, gy - 32, 0x4a6aff, 0.35);
  c.line(425, gy - 44, 421, gy - 32, 0x4a6aff, 0.3);
  // líneas de la carrocería y franja de neón
  c.fillRect(336, gy - 18, 146, 1, BODY_HI, 0.75);
  c.fillRect(340, gy - 11, 138, 1, PAL.cyan, 0.7);
  c.fillRect(336, gy - 20, 146, 1, BODY_DK, 0.7);
  c.fillRect(419, gy - 26, 1, 20, BODY_DK, 0.8);
  c.fillRect(448, gy - 26, 1, 20, BODY_DK, 0.8);
  c.fillRect(424, gy - 19, 7, 1, 0x9ab0e8, 0.7); // tirador
  // faro apagado y piloto trasero
  c.fillRect(336, gy - 16, 4, 5, 0xffd36b, 0.55);
  c.fillRect(480, gy - 19, 2, 6, 0xff3b5c, 0.85);
  // motor asomando con el capó levantado, y la lámpara de trabajo
  c.fillRect(348, gy - 33, 32, 8, 0x1a1a2a);
  c.fillRect(352, gy - 35, 14, 4, 0x2a3a5a);
  c.fillRect(352, gy - 35, 14, 1, 0x6a8ab0, 0.8);
  c.fillRect(368, gy - 34, 8, 3, 0x4a2a2a);
  c.fillRect(372, gy - 31, 2, 2, PAL.cyan);
  c.line(364, gy - 31, 360, gy - 26, 0x6a748a);
  c.fillRect(342, gy - 30, 5, 5, 0x3a3a5a); // batería
  c.fillRect(343, gy - 31, 1, 1, 0xff3b5c);
  c.fillRect(345, gy - 31, 1, 1, 0x1a1a2a);
  c.fillPolygon([{ x: 388, y: gy - 26 }, { x: 384, y: gy - 26 }, { x: 364, y: gy - 66 }, { x: 369, y: gy - 68 }], BODY_DK);
  c.fillPolygon([{ x: 388, y: gy - 26 }, { x: 386, y: gy - 26 }, { x: 367, y: gy - 66 }, { x: 369, y: gy - 68 }], BODY, 0.95);
  c.line(369, gy - 68, 388, gy - 27, BODY_HI, 0.8);
  c.line(372, gy - 62, 372, gy - 52, 0x6a748a);
  c.fillRect(369, gy - 52, 7, 4, 0x3a3a5a);
  c.fillRect(370, gy - 51, 5, 2, 0xffe9a8);
  c.blit(buildGlowDisc(26, 0xffcf6b, 4, 0.34), 372 - 26, gy - 48 - 26);
  // llave inglesa olvidada sobre el guardabarros
  c.fillRect(392, gy - 27, 12, 2, METAL);
  c.fillRect(392, gy - 28, 3, 4, METAL);
  // ruedas con pasos de rueda y llantas
  for (const wx of [366, 448]) {
    c.fillCircle(wx, gy - 11, 14, INK);
    c.fillCircle(wx, gy - 11, 11, 0x14121e);
    c.fillCircle(wx, gy - 11, 6.5, 0x4a5a8a);
    c.fillCircle(wx, gy - 11, 5, 0x2a3a5a);
    for (let i = 0; i < 5; i++) c.line(wx, gy - 11, wx + Math.cos(i * 1.2566 - 0.6) * 5.5, gy - 11 + Math.sin(i * 1.2566 - 0.6) * 5.5, 0x9ab0c8, 0.85);
    c.fillCircle(wx, gy - 11, 1.4, 0xd8e0f0);
    c.fillRect(wx - 9, gy - 22, 8, 1, 0x6a8ab0, 0.4);
  }
}

/** Carrito de taller con ruedas: tapa, bandeja de abajo y cosas. Es del plano cercano. */
export function cart(c: PixelCanvas, x0: number, x1: number): void {
  const w = x1 - x0;
  c.fillRect(x0, CART_TOP, w, 4, 0x7a6aaa);
  c.fillRect(x0, CART_TOP, w, 1, 0xe8d8ff);
  c.fillRect(x0 + 2, CART_TOP + 4, w - 4, 3, 0x2a1f48);
  c.fillRect(x0 + 2, CART_TOP + 7, 2, FLOOR - CART_TOP - 10, 0x4a4a6a);
  c.fillRect(x1 - 4, CART_TOP + 7, 2, FLOOR - CART_TOP - 10, 0x4a4a6a);
  c.fillRect(x0 + 2, FLOOR - 15, w - 4, 3, 0x6a5a9a);
  // caja de herramientas roja y bote en la bandeja
  c.fillRect(x0 + 6, FLOOR - 25, 17, 10, 0xa02a3a);
  c.fillRect(x0 + 6, FLOOR - 25, 17, 2, 0xd8445a);
  c.fillRect(x0 + 13, FLOOR - 27, 4, 2, 0x1a1a2a);
  c.fillRect(x0 + 26, FLOOR - 22, 5, 7, 0xffd36b);
  // ruedas
  for (const wx of [x0 + 4, x1 - 5]) {
    c.fillCircle(wx, FLOOR - 3, 3, INK);
    c.fillCircle(wx, FLOOR - 3, 1.2, 0x6a6a9a);
  }
  contactShadow(c, (x0 + x1) / 2, FLOOR, w + 6, 0.5);
}

/** Taburete alto de bar con travesaño donde apoya el pie. */
export function stool(c: PixelCanvas, x: number, seatH: number): void {
  const sy = FLOOR - seatH;
  c.fillEllipse(x, sy + 1, 11, 2.6, 0x7a6aaa);
  c.fillRect(x - 10, sy, 20, 1, 0xe8d8ff, 0.5);
  c.fillRect(x - 10, sy + 2, 20, 2, 0x2a1f48);
  c.line(x - 7, sy + 4, x - 10, FLOOR, 0x4a4a6a);
  c.line(x + 7, sy + 4, x + 10, FLOOR, 0x4a4a6a);
  c.line(x - 7, sy + 4, x - 10, FLOOR, 0x4a4a6a);
  c.fillRect(x - 9, FLOOR - 9, 18, 2, 0x6a6a9a); // travesaño
  c.fillRect(x - 9, FLOOR - 9, 18, 1, 0xffffff, 0.3);
  contactShadow(c, x, FLOOR, 30, 0.6);
}

/** Portón enrollable abierto: se ve la ciudad. Borra el hueco para ver la capa de detrás. */
export function rollupDoor(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  eraseRect(c, x, y, w, h);
  for (let yy = y; yy < y + 12; yy += 4) {
    c.fillRect(x, yy, w, 3, 0x2e2268);
    c.fillRect(x, yy, w, 1, 0x4a3a90, 0.9);
  }
  c.fillRect(x - 3, y - 3, 3, h + 6, 0x4a3a90);
  c.fillRect(x + w, y - 3, 3, h + 6, 0x4a3a90);
  c.fillRect(x - 3, y - 3, w + 6, 3, 0x6a5aa8);
  c.fillRect(x - 3, y + h, w + 6, 2, 0x1a1030);
}

/** Cajonera roja de herramientas contra la pared. */
export function toolChest(c: PixelCanvas, x: number, w: number): void {
  const top = WALL_FLOOR - 44;
  c.fillRect(x, top, w, 44, 0x8a2236);
  c.fillRect(x, top, w, 4, 0xd8445a);
  c.fillRect(x, top, w, 1, 0xff8a9a, 0.7);
  for (let i = 0; i < 4; i++) {
    const dy = top + 6 + i * 9;
    c.fillRect(x + 3, dy, w - 6, 7, 0xa02a3e);
    c.strokeRect(x + 3, dy, w - 6, 7, 0x5a1424, 0.9);
    c.fillRect(x + w / 2 - 6, dy + 3, 12, 1, 0xd8dce8);
  }
  c.fillRect(x, top, 1, 44, 0xff8a9a, 0.25);
  // taza vieja y trapo encima
  c.fillRect(x + 8, top - 6, 6, 6, 0x4a5a7a);
  c.fillRect(x + 22, top - 3, 14, 3, 0xe8b24a, 0.9);
  contactShadow(c, x + w / 2, WALL_FLOOR + 1, w + 4, 0.55);
}

/** Pila de neumáticos: cada uno con flancos redondeados, brillo arriba y dibujo de la banda de rodadura. `gy` = suelo. */
export function tireStack(c: PixelCanvas, x: number, gy: number, count = 3): void {
  for (let i = 0; i < count; i++) {
    const y = gy - (i + 1) * 12;
    c.fillRect(x - 12, y + 1, 24, 10, 0x12121e);
    c.fillRect(x - 13, y + 3, 26, 6, 0x12121e);
    c.fillRect(x - 11, y, 22, 1, 0x3a3a52);
    for (let k = -11; k <= 11; k += 3) c.fillRect(x + k, y + 3, 1, 6, 0x07070f, 0.85);
    c.fillRect(x - 13, y + 3, 1, 6, 0x4a4a68, 0.7);
    c.fillRect(x - 12, y + 10, 24, 1, INK);
    c.fillRect(x - 8, y + 1, 5, 1, 0x7a7a9a, 0.5);
  }
  contactShadow(c, x, gy, 30, 0.55);
}

/** Barril azul. */
export function barrel(c: PixelCanvas, x: number, gy: number): void {
  c.fillRect(x, gy - 36, 22, 36, 0x2a5a8a);
  c.fillRect(x, gy - 36, 22, 3, 0x4a8aca);
  for (const dy of [10, 26]) c.fillRect(x, gy - dy, 22, 2, 0x1a3a5a);
  c.fillRect(x + 3, gy - 34, 2, 32, 0xffffff, 0.15);
  contactShadow(c, x + 11, gy, 26, 0.5);
}

/** Suelo de hormigón: degradado, charcos de luz, manchas de aceite, línea de seguridad y grietas. */
export function concreteFloor(c: PixelCanvas, lampX: number): void {
  c.fillGradientV(0, WALL_FLOOR, c.width, c.height - WALL_FLOOR, [{ at: 0, color: 0x241a4a }, { at: 0.3, color: 0x120c2c }, { at: 1, color: 0x07040f }], 12);
  c.fillRect(0, WALL_FLOOR, c.width, 1, 0x4a3a90, 0.8);
  const rnd = createRng(33);
  for (let i = 0; i < 90; i++) c.setPixel(rnd() * c.width, WALL_FLOOR + 2 + rnd() * 70, rnd() < 0.5 ? 0xffffff : 0x000000, 0.05 + rnd() * 0.08);
  c.fillEllipse(410, WALL_FLOOR + 12, 52, 4, 0x07040f, 0.8); // mancha de aceite bajo el coche
  c.fillEllipse(150, WALL_FLOOR + 22, 26, 3, 0x07040f, 0.6);
  // línea de seguridad amarilla y negra delante del coche
  for (let x = 330; x < 490; x += 8) {
    c.fillRect(x, WALL_FLOOR + 9, 4, 2, 0xffd36b, 0.5);
    c.fillRect(x + 4, WALL_FLOOR + 9, 4, 2, INK, 0.5);
  }
  // charco de luz de la lámpara
  c.blit(buildGlowEllipse(56, 6, 0xffcf6b, 4, 0.22), lampX - 56, FLOOR - 4);
  // grietas
  c.line(60, FLOOR + 6, 88, FLOOR + 3, INK, 0.5);
  c.line(88, FLOOR + 3, 96, FLOOR + 9, INK, 0.5);
}
