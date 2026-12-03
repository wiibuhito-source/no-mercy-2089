// La sala de pruebas vista desde arriba, dibujada por código (arte PROVISIONAL, sin Phaser): suelo de hormigón, paredes de
// ladrillo, muebles, marcas de entrenamiento en el suelo y detalles. Se pinta una vez en un lienzo del tamaño del mapa.
import { PixelCanvas, type Rgb } from '../../../core/pixelCanvas';
import { drawPixelText, textSize } from '../../../core/pixelText';
import { createRng } from '../../../core/rng';
import { PAL } from '../../../data/menuPalette';
import { ROOM_SIGN } from '../../../data/testRoom';
import { TILE_SIZE } from '../../../data/world';
import type { ParsedRoom } from '../../../core/world/tilemap';

const T = TILE_SIZE;
const INK = 0x05020d;

const mul = (c: Rgb, k: number): Rgb => {
  const m = (v: number): number => Math.min(255, Math.max(0, Math.round(v * k)));
  return (m((c >> 16) & 255) << 16) | (m((c >> 8) & 255) << 8) | m(c & 255);
};

/** Sombra suave bajo un objeto (hacia abajo y a la derecha, la luz viene de arriba a la izquierda). */
function dropShadow(c: PixelCanvas, x: number, y: number, w: number, h: number, alpha = 0.35): void {
  c.fillRect(x + 2, y + 2, w, h, INK, alpha);
}

function floorTile(c: PixelCanvas, tx: number, ty: number, rnd: () => number): void {
  const x = tx * T;
  const y = ty * T;
  const tint = [0x2b2543, 0x28223f, 0x2e2848, 0x2a2442][Math.floor(rnd() * 4)] ?? 0x2b2543;
  c.fillRect(x, y, T, T, tint);
  for (let i = 0; i < 5; i++) c.setPixel(x + Math.floor(rnd() * T), y + Math.floor(rnd() * T), rnd() < 0.5 ? 0x3a3358 : 0x1f1a33, 0.8);
  // juntas de las losas (cada 2 tiles)
  if (tx % 2 === 0) c.fillRect(x, y, 1, T, 0x1a152c, 0.9);
  if (ty % 2 === 0) c.fillRect(x, y, T, 1, 0x1a152c, 0.9);
}

function wallTile(c: PixelCanvas, room: ParsedRoom, tx: number, ty: number, rnd: () => number): void {
  const x = tx * T;
  const y = ty * T;
  c.fillRect(x, y, T, T, 0x181230);
  // ladrillos
  for (let row = 0; row < 4; row++) {
    const off = (row + ty) % 2 === 0 ? 0 : 4;
    for (let bx = -off; bx < T; bx += 8) {
      const col = [0x201a3c, 0x1c1634, 0x241e42][Math.floor(rnd() * 3)] ?? 0x201a3c;
      c.fillRect(x + Math.max(0, bx), y + row * 4, Math.min(7, T - Math.max(0, bx), 7 + Math.min(0, bx)), 3, col);
    }
    c.fillRect(x, y + row * 4 + 3, T, 1, 0x0e0a20);
  }
  // borde iluminado por el lado que da al suelo
  const open = (dx: number, dy: number): boolean => {
    const r = room.rows[ty + dy]?.[tx + dx];
    return r !== undefined && !'#D'.includes(r);
  };
  if (open(0, 1)) c.fillRect(x, y + T - 2, T, 2, 0x4a3f8a);
  if (open(0, -1)) c.fillRect(x, y, T, 2, 0x4a3f8a);
  if (open(1, 0)) c.fillRect(x + T - 2, y, 2, T, 0x3a3170);
  if (open(-1, 0)) c.fillRect(x, y, 2, T, 0x3a3170);
}

/** Oscurece el suelo cerca de paredes y muebles (oclusión ambiental): da profundidad a poca costa. */
function ambientOcclusion(c: PixelCanvas, room: ParsedRoom): void {
  const g = room.grid;
  for (let ty = 0; ty < g.height; ty++) {
    for (let tx = 0; tx < g.width; tx++) {
      if (g.isSolid(tx, ty)) continue;
      const x = tx * T;
      const y = ty * T;
      const shade = (side: 'n' | 's' | 'w' | 'e'): void => {
        for (let d = 0; d < 4; d++) {
          const a = 0.28 - d * 0.07;
          if (side === 'n') c.fillRect(x, y + d, T, 1, INK, a);
          if (side === 's') c.fillRect(x, y + T - 1 - d, T, 1, INK, a * 0.7);
          if (side === 'w') c.fillRect(x + d, y, 1, T, INK, a);
          if (side === 'e') c.fillRect(x + T - 1 - d, y, 1, T, INK, a * 0.7);
        }
      };
      if (g.isSolid(tx, ty - 1)) shade('n');
      if (g.isSolid(tx, ty + 1)) shade('s');
      if (g.isSolid(tx - 1, ty)) shade('w');
      if (g.isSolid(tx + 1, ty)) shade('e');
    }
  }
}

function rug(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.fillRect(x, y, w, h, 0x5a1e3a);
  c.fillRect(x + 2, y + 2, w - 4, h - 4, 0x7a2a4e);
  c.strokeRect(x + 4, y + 4, w - 8, h - 8, 0xd8a85a, 0.9);
  c.strokeRect(x + 6, y + 6, w - 12, h - 12, 0x3a1228, 0.9);
  for (let i = 10; i < w - 10; i += 6) c.fillRect(x + i, y + h / 2 - 1, 3, 3, 0xd8a85a, 0.7);
  for (let i = 0; i < h; i += 2) {
    c.setPixel(x - 1, y + i, 0xd8c8a0, 0.7);
    c.setPixel(x + w, y + i, 0xd8c8a0, 0.7);
  }
}

function crateProp(c: PixelCanvas, x: number, y: number): void {
  dropShadow(c, x, y, T, T);
  c.fillRect(x, y, T, T, 0x8a5a34);
  c.fillRect(x + 1, y + 1, T - 2, T - 2, 0xa06c3e);
  for (let i = 4; i < T - 1; i += 4) c.fillRect(x + 1, y + i, T - 2, 1, 0x7a4a2a);
  c.line(x + 2, y + 2, x + T - 3, y + T - 3, 0x6a3e22, 0.7);
  c.line(x + T - 3, y + 2, x + 2, y + T - 3, 0x6a3e22, 0.7);
  c.strokeRect(x, y, T, T, 0x5a3418);
  for (const [nx, ny] of [[2, 2], [T - 3, 2], [2, T - 3], [T - 3, T - 3]] as const) c.setPixel(x + nx, y + ny, 0xd8c8a0);
  c.fillRect(x + 1, y + 1, T - 2, 1, 0xc8905a, 0.7);
}

function lockerProp(c: PixelCanvas, x: number, y: number): void {
  c.fillRect(x, y, T, T, 0x3a4a6a);
  c.fillRect(x + 1, y + 1, T - 2, T - 2, 0x4a5e84);
  for (let i = 3; i < 7; i += 2) c.fillRect(x + 3, y + i, T - 6, 1, 0x2a3650);
  c.fillRect(x + T - 5, y + 9, 2, 4, 0xd8dce8);
  c.fillRect(x + 1, y + 1, T - 2, 1, 0x7a8eb4, 0.8);
  c.strokeRect(x, y, T, T, 0x1a2236);
  c.setPixel(x + 3, y + 12, PAL.cyan, 0.9);
}

function barrelProp(c: PixelCanvas, x: number, y: number): void {
  c.fillCircle(x + T / 2 + 2, y + T / 2 + 2, 7, INK, 0.35);
  c.fillCircle(x + T / 2, y + T / 2, 7.2, 0x1a3a5a);
  c.fillCircle(x + T / 2, y + T / 2, 6, 0x2a5a8a);
  c.fillCircle(x + T / 2, y + T / 2, 4, 0x3a74aa);
  c.fillCircle(x + T / 2 - 1, y + T / 2 - 1, 2, 0x6ab0e8, 0.7);
  c.fillCircle(x + T / 2 + 2, y + T / 2 + 2, 1, 0x1a3a5a);
}

function pillarProp(c: PixelCanvas, x: number, y: number): void {
  dropShadow(c, x, y, T, T, 0.4);
  c.fillRect(x, y, T, T, 0x4a4468);
  c.fillRect(x + 2, y + 2, T - 4, T - 4, 0x5e5882);
  c.fillRect(x + 2, y + 2, T - 4, 2, 0x8a84b0, 0.7);
  c.fillRect(x, y + T - 2, T, 2, 0x2a2644);
  c.strokeRect(x, y, T, T, INK, 0.8);
  c.fillRect(x + 6, y + 6, 4, 4, 0x3e3860);
}

function tireProp(c: PixelCanvas, x: number, y: number): void {
  c.fillCircle(x + T / 2 + 2, y + T / 2 + 2, 7, INK, 0.35);
  c.fillCircle(x + T / 2, y + T / 2, 7.2, 0x0a0a14);
  c.fillCircle(x + T / 2, y + T / 2, 5.6, 0x1a1a2a);
  c.fillCircle(x + T / 2, y + T / 2, 3.2, 0x4a4a68);
  c.fillCircle(x + T / 2, y + T / 2, 1.6, 0x8a8ab0);
  c.fillCircle(x + T / 2 - 2, y + T / 2 - 2, 1.2, 0x5a5a7a, 0.6);
}

function tableProp(c: PixelCanvas, x: number, y: number, w: number): void {
  dropShadow(c, x, y, w, T, 0.4);
  c.fillRect(x, y, w, T, 0x6a4a34);
  c.fillRect(x + 1, y + 1, w - 2, T - 2, 0x8a6446);
  c.fillRect(x + 1, y + 1, w - 2, 2, 0xb08660, 0.8);
  c.strokeRect(x, y, w, T, 0x3e2a1a);
  // herramientas y cosas encima
  c.fillRect(x + 6, y + 5, 12, 2, 0xb8c8dc); // llave inglesa
  c.fillCircle(x + 19, y + 6, 2.2, 0xb8c8dc);
  c.fillRect(x + 28, y + 4, 7, 7, 0xe8dcc0); // tazón
  c.fillRect(x + 36, y + 6, 2, 3, 0xe8dcc0, 0.8);
  c.fillRect(x + 44, y + 4, 10, 8, 0x2a2a42); // portátil
  c.fillRect(x + 45, y + 5, 8, 6, 0x0a1a24);
  c.fillRect(x + 46, y + 7, 5, 1, 0x4fffc0);
  c.fillRect(x + 46, y + 9, 3, 1, PAL.cyan, 0.7);
}

/** Placa de acero donde se atornilla el brazo de entrenamiento. */
function basePlate(c: PixelCanvas, x: number, y: number): void {
  dropShadow(c, x, y, T, T, 0.4);
  c.fillRect(x, y, T, T, 0x2a2a44);
  c.fillRect(x + 1, y + 1, T - 2, T - 2, 0x4a4e70);
  c.strokeRect(x, y, T, T, INK);
  for (const [nx, ny] of [[2, 2], [T - 3, 2], [2, T - 3], [T - 3, T - 3]] as const) c.setPixel(x + nx, y + ny, 0xb8c0d8);
  c.fillCircle(x + T / 2, y + T / 2, 5, 0x20203a);
}

function doorProp(c: PixelCanvas, x: number, y: number): void {
  c.fillRect(x, y, T * 2, T, 0x2a2a44);
  c.fillRect(x + 1, y + 1, T - 2, T - 2, 0x4a5a7a);
  c.fillRect(x + T + 1, y + 1, T - 2, T - 2, 0x4a5a7a);
  c.fillRect(x + T - 1, y, 2, T, INK);
  c.fillRect(x + 4, y + 3, 8, 4, 0xffd36b, 0.9);
  c.fillRect(x + T + 4, y + 3, 8, 4, 0xffd36b, 0.9);
  for (let i = 0; i < T * 2; i += 4) {
    c.fillRect(x + i, y + T - 3, 2, 2, 0xffd36b, 0.9);
    c.fillRect(x + i + 2, y + T - 3, 2, 2, INK, 0.9);
  }
  c.strokeRect(x, y, T * 2, T, INK);
}

/** Marcas de entrenamiento en el suelo: rayas amarillas y negras donde hay 'w'. */
function trainingMarks(c: PixelCanvas, room: ParsedRoom): void {
  const w = (tx: number, ty: number): boolean => room.rows[ty]?.[tx] === 'w';
  for (let ty = 0; ty < room.grid.height; ty++) {
    for (let tx = 0; tx < room.grid.width; tx++) {
      if (!w(tx, ty)) continue;
      const x = tx * T;
      const y = ty * T;
      const horiz = w(tx - 1, ty) || w(tx + 1, ty);
      const vert = w(tx, ty - 1) || w(tx, ty + 1);
      const band = (bx: number, by: number, bw: number, bh: number): void => {
        for (let i = 0; i < Math.max(bw, bh); i += 4) {
          const col = (i / 4) % 2 === 0 ? 0xd8b030 : 0x1a1226;
          if (bw >= bh) c.fillRect(bx + i, by, Math.min(4, bw - i), bh, col, 0.85);
          else c.fillRect(bx, by + i, bw, Math.min(4, bh - i), col, 0.85);
        }
      };
      if (horiz) band(x, y + 6, T, 4);
      if (vert) band(x + 6, y, 4, T);
    }
  }
}

function floorDecals(c: PixelCanvas, room: ParsedRoom, rnd: () => number): void {
  // mancha de aceite, desagüe y arañazos donde se entrena
  c.fillEllipse(20 * T, 14 * T, 14, 6, INK, 0.35);
  c.fillEllipse(20 * T + 2, 14 * T + 1, 7, 3, 0x120c22, 0.5);
  const dx = 25 * T + 8;
  const dy = 12 * T + 8;
  c.fillRect(dx - 6, dy - 6, 12, 12, 0x1a1530);
  for (let i = -4; i <= 4; i += 2) c.fillRect(dx - 5, dy + i, 10, 1, 0x3a3358);
  c.strokeRect(dx - 6, dy - 6, 12, 12, 0x4a4468, 0.8);
  // marca de salida del jugador: círculo con cruz
  const s = room.spawns['S']?.[0];
  if (s) {
    for (let a = 0; a < 40; a++) {
      if (a % 2) continue;
      const ang = (a / 40) * Math.PI * 2;
      c.setPixel(s.x + Math.cos(ang) * 14, s.y + Math.sin(ang) * 14, 0x19f3ff, 0.45);
    }
    c.line(s.x - 3, s.y, s.x + 3, s.y, 0x19f3ff, 0.35);
    c.line(s.x, s.y - 3, s.x, s.y + 3, 0x19f3ff, 0.35);
  }
  for (let i = 0; i < 40; i++) {
    const x = (10 + rnd() * 11) * T;
    const y = (8 + rnd() * 4) * T;
    const a = rnd() * Math.PI;
    c.line(x, y, x + Math.cos(a) * (2 + rnd() * 4), y + Math.sin(a) * (2 + rnd() * 3), 0x1a1530, 0.5);
  }
  // cable que cruza el suelo
  for (let x = 2 * T; x < 12 * T; x += 2) c.setPixel(x, 17 * T + 4 + Math.round(Math.sin(x / 9) * 2), 0x0a0a14, 0.9);
}

function neonSign(c: PixelCanvas, room: ParsedRoom): void {
  const size = textSize(ROOM_SIGN, 1, false);
  const x = 6 * T;
  const y = 4;
  c.fillRect(x - 5, y - 3, size.width + 10, size.height + 6, 0x0a0618);
  c.strokeRect(x - 5, y - 3, size.width + 10, size.height + 6, 0x4a3f8a);
  drawPixelText(c, ROOM_SIGN, x, y, { color: PAL.cyan });
  // tubo de luz alrededor del cartel
  c.strokeRect(x - 3, y - 1, size.width + 6, size.height + 2, PAL.cyan, 0.35);
  void room;
}

/** Pinta toda la sala en un lienzo del tamaño del mapa. */
export function buildRoomCanvas(room: ParsedRoom): PixelCanvas {
  const g = room.grid;
  const c = new PixelCanvas(g.pixelWidth, g.pixelHeight);
  const rnd = createRng(2089);
  // suelo y paredes
  for (let ty = 0; ty < g.height; ty++) {
    for (let tx = 0; tx < g.width; tx++) {
      const ch = room.rows[ty]?.[tx] ?? '#';
      if (ch === '#' || ch === 'D') wallTile(c, room, tx, ty, rnd);
      else floorTile(c, tx, ty, rnd);
    }
  }
  ambientOcclusion(c, room);
  // alfombra (una sola pieza a partir de las 'r')
  const rs = { x0: 99, y0: 99, x1: -1, y1: -1 };
  room.rows.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      if (row[tx] !== 'r') continue;
      rs.x0 = Math.min(rs.x0, tx);
      rs.y0 = Math.min(rs.y0, ty);
      rs.x1 = Math.max(rs.x1, tx);
      rs.y1 = Math.max(rs.y1, ty);
    }
  });
  if (rs.x1 >= 0) rug(c, rs.x0 * T, rs.y0 * T, (rs.x1 - rs.x0 + 1) * T, (rs.y1 - rs.y0 + 1) * T);
  trainingMarks(c, room);
  floorDecals(c, room, rnd);
  // muebles y objetos
  room.rows.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      const x = tx * T;
      const y = ty * T;
      switch (row[tx]) {
        case 'c':
          crateProp(c, x, y);
          break;
        case 'L':
          lockerProp(c, x, y);
          break;
        case 'b':
          barrelProp(c, x, y);
          break;
        case 'P':
          pillarProp(c, x, y);
          break;
        case 'n':
          tireProp(c, x, y);
          break;
        case 'T':
          if (row[tx - 1] !== 'T') {
            let w = 0;
            while (row[tx + w] === 'T') w++;
            tableProp(c, x, y, w * T);
          }
          break;
        case 'D':
          if (row[tx - 1] !== 'D') doorProp(c, x, y);
          break;
        case 'A':
          basePlate(c, x, y);
          break;
        case 'B':
          c.fillCircle(x + T / 2, y + T / 2, 9, 0x1a1530, 0.8);
          c.strokeRect(x + 1, y + 1, T - 2, T - 2, 0x3a3358, 0.0);
          c.fillCircle(x + T / 2, y + T / 2, 3, 0x4a4468);
          break;
        case 'M':
          c.fillCircle(x + T / 2, y + T / 2, 9.5, 0x120e24, 0.85);
          c.fillCircle(x + T / 2, y + T / 2, 8, 0x3a3a5a);
          c.fillCircle(x + T / 2, y + T / 2, 6.5, 0x2a2a44);
          break;
      }
    }
  });
  neonSign(c, room);
  void mul;
  return c;
}
