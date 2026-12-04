// Adrián visto desde ARRIBA, dibujado por código (arte PROVISIONAL, sin Phaser): se pinta a partir de una pose del esqueleto
// y una de las 8 direcciones. Todo son formas vectoriales que se giran ANTES de pintarse, así el píxel art sale nítido
// en las ocho direcciones (girar una imagen ya pintada daría bordes sucios).
//
// Cómo se ve (diseño del protagonista en juego): chaqueta azul de mecánico con la espalda marcada por una línea de neón magenta,
// hombros anchos y redondeados, pelo negro revuelto con mechones, visor cian sobre los ojos, un auricular magenta, vendas grises
// en los puños y zapatillas blancas. Contorno oscuro de 1 px y luz desde arriba a la izquierda, como el resto del juego.
import { PixelCanvas, type Rgb } from '../../../core/pixelCanvas';
import { DIR_ANGLES, normalize, type Vec2 } from '../../../core/math/vec2';
import { PAL } from '../../../data/menuPalette';
import type { Pose } from './rig';

/** Lado del cuadro de cada fotograma (px). El centro del cuerpo está en (CENTER, CENTER). */
export const SPRITE = 40;
export const CENTER = 20;

export const COLORS = {
  skin: 0xe0a878,
  skinShade: 0xb07e58,
  hair: 0x2a1c34,
  hairHi: 0x6a5a88,
  jacket: 0x3a4cc0,
  jacketLight: 0x7a8cff,
  jacketDark: 0x2a3698,
  sleeve: 0x4a5ee0,
  pants: 0x24407e,
  shoe: 0xece6fa,
  shoeSole: 0x8a84a8,
  tape: 0xd6dcec,
  visor: 0x0a0612,
  outline: 0x05020d
} as const;

const mulColor = (c: Rgb, k: number): Rgb => {
  const m = (v: number): number => Math.min(255, Math.max(0, Math.round(v * k)));
  return (m((c >> 16) & 255) << 16) | (m((c >> 8) & 255) << 8) | m(c & 255);
};
const mixColor = (a: Rgb, b: Rgb, t: number): Rgb => {
  const m = (sa: number, sb: number): number => Math.round(sa + (sb - sa) * t);
  return (m((a >> 16) & 255, (b >> 16) & 255) << 16) | (m((a >> 8) & 255, (b >> 8) & 255) << 8) | m(a & 255, b & 255);
};

type Xf = (x: number, y: number) => Vec2;

/** Del esqueleto (x hacia delante, y hacia la derecha) a píxeles del cuadro, girado según la dirección. */
function makeXf(angle: number): Xf {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (x, y) => ({ x: CENTER + x * c - y * s, y: CENTER + x * s + y * c });
}

const rot = (p: Vec2, a: number): Vec2 => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

function ellipsePts(cx: number, cy: number, rx: number, ry: number, n = 14): Vec2[] {
  return Array.from({ length: n }, (_, i) => ({ x: cx + Math.cos((i / n) * Math.PI * 2) * rx, y: cy + Math.sin((i / n) * Math.PI * 2) * ry }));
}

function fillLocal(c: PixelCanvas, xf: Xf, pts: Vec2[], color: Rgb, alpha = 1): void {
  c.fillPolygon(pts.map((p) => xf(p.x, p.y)), color, alpha);
}

/** Calcula el codo de un brazo de dos tramos para que la mano llegue a `hand` (el codo sale hacia fuera del cuerpo). */
function elbowFor(shoulder: Vec2, hand: Vec2, side: 1 | -1, upper = 5.4, fore = 5.4): { elbow: Vec2; hand: Vec2 } {
  let dx = hand.x - shoulder.x;
  let dy = hand.y - shoulder.y;
  let d = Math.hypot(dx, dy);
  const max = upper + fore - 0.3;
  let h = hand;
  if (d > max) {
    dx = (dx / d) * max;
    dy = (dy / d) * max;
    h = { x: shoulder.x + dx, y: shoulder.y + dy };
    d = max;
  }
  const mid = { x: shoulder.x + dx / 2, y: shoulder.y + dy / 2 };
  const off = Math.sqrt(Math.max(0, upper * upper - (d / 2) * (d / 2)));
  let perp = normalize({ x: -dy, y: dx });
  if (perp.y * side < 0) perp = { x: -perp.x, y: -perp.y };
  return { elbow: { x: mid.x + perp.x * off, y: mid.y + perp.y * off }, hand: h };
}

/** Pinta a Adrián con una pose y una dirección (0..7). El resultado es un cuadro de SPRITE x SPRITE con fondo transparente. */
export function renderAdrian(p: Pose, dir: number): PixelCanvas {
  const angle = DIR_ANGLES[((dir % 8) + 8) % 8] ?? 0;
  const xf = makeXf(angle);
  const fig = new PixelCanvas(SPRITE, SPRITE);
  const squash = 1 - p.crouch * 0.12;
  const twistRot = -p.twist; // pose.twist positivo = hombro derecho hacia delante
  const torso: Vec2 = { x: p.lean * 0.55, y: 0 };

  // --- piernas y zapatillas (debajo de todo)
  const hipX = -1.2 + p.lean * 0.3;
  for (const [foot, side] of [[p.lFoot, -1], [p.rFoot, 1]] as const) {
    const f = { x: foot.x, y: foot.y * (1 - p.crouch * 0.15) };
    const hip = xf(hipX, side * 2.7);
    const ankle = xf(f.x, f.y);
    fig.thickLine(hip.x, hip.y, ankle.x, ankle.y, 2.2, COLORS.pants);
    fillLocal(fig, xf, ellipsePts(f.x + 1.1, f.y, 3.3, 2.1), COLORS.shoe);
    fillLocal(fig, xf, ellipsePts(f.x - 0.9, f.y, 1.5, 1.7), COLORS.shoeSole, 0.9);
    const toe = xf(f.x + 3.2, f.y);
    fig.setPixel(toe.x, toe.y, 0xffffff, 0.9);
  }

  // --- torso: óvalo ancho (hombros) girado por la cintura, con hombreras redondas en los extremos
  const bodyOval = ellipsePts(0, 0, 4.7 * (1 + p.crouch * 0.1), 7.3 * squash, 18).map((q) => {
    const r = rot(q, twistRot);
    return { x: r.x + torso.x, y: r.y + torso.y };
  });
  fillLocal(fig, xf, bodyOval, COLORS.jacket);
  for (const side of [-1, 1] as const) {
    const r = rot({ x: 0.2, y: side * 6.3 * squash }, twistRot);
    const cap = xf(r.x + torso.x, r.y + torso.y);
    fig.fillCircle(cap.x, cap.y, 2.6, COLORS.sleeve);
  }
  // espalda: yugo más claro y línea de neón en la columna
  const yoke = ellipsePts(-1.5, 0, 1.6, 5 * squash, 12).map((q) => {
    const r = rot(q, twistRot);
    return { x: r.x + torso.x, y: r.y + torso.y };
  });
  fillLocal(fig, xf, yoke, COLORS.jacketLight, 0.5);
  const spineA = rot({ x: -3.4, y: 0 }, twistRot);
  const spineB = rot({ x: 0.6, y: 0 }, twistRot);
  const sa = xf(spineA.x + torso.x, spineA.y + torso.y);
  const sb = xf(spineB.x + torso.x, spineB.y + torso.y);
  fig.line(sa.x, sa.y, sb.x, sb.y, PAL.magenta, 0.95);

  // --- brazos (hombro -> codo -> mano), con vendas en las muñecas
  const shoulderOf = (side: 1 | -1): Vec2 => {
    const r = rot({ x: 0.3, y: side * 6.6 * squash }, twistRot);
    return { x: r.x + torso.x, y: r.y + torso.y };
  };
  for (const side of [-1, 1] as const) {
    const sh = shoulderOf(side);
    const target = side === -1 ? p.lHand : p.rHand;
    const { elbow, hand } = elbowFor(sh, target, side);
    const S = xf(sh.x, sh.y);
    const E = xf(elbow.x, elbow.y);
    const H = xf(hand.x, hand.y);
    fig.thickLine(S.x, S.y, E.x, E.y, 1.7, COLORS.sleeve);
    fig.thickLine(E.x, E.y, H.x, H.y, 1.45, COLORS.jacketDark);
    const wd = normalize({ x: H.x - E.x, y: H.y - E.y });
    fig.fillCircle(H.x - wd.x * 1.6, H.y - wd.y * 1.6, 1.35, COLORS.tape);
    const open = side === 1 && p.openRHand;
    fig.fillCircle(H.x, H.y, open ? 2.6 : 1.95, COLORS.skin);
    if (open) {
      const f2 = xf(hand.x + 2.4, hand.y);
      fig.thickLine(H.x, H.y, f2.x, f2.y, 1.1, COLORS.skin);
    } else {
      const k = xf(hand.x + 1.2, hand.y);
      fig.setPixel(k.x, k.y, COLORS.skinShade, 0.8);
    }
  }

  // --- cabeza: cuello, cara (solo asoma al frente y en las sienes), pelo revuelto, visor y auricular
  const hx = torso.x + p.headX + p.lean * 0.45;
  const hy = p.headY;
  fillLocal(fig, xf, ellipsePts(hx - 1.4, hy, 3.4, 4.9), COLORS.jacketDark);
  const head = xf(hx, hy);
  fig.fillCircle(head.x, head.y, 3.6, COLORS.skin);
  const hairC = xf(hx - 0.8, hy);
  fig.fillCircle(hairC.x, hairC.y, 3.4, COLORS.hair);
  // mechones: cuatro puntas cortas hacia atrás y a los lados, para que el pelo se vea revuelto
  for (const a of [2.15, 2.85, -2.85, -2.15]) {
    const base = xf(hx - 0.8 + Math.cos(a) * 2.7, hy + Math.sin(a) * 2.7);
    const tip = xf(hx - 0.8 + Math.cos(a) * 4.6, hy + Math.sin(a) * 4.6);
    fig.thickLine(base.x, base.y, tip.x, tip.y, 0.8, COLORS.hair);
  }
  // reflejos del pelo: mechas claras en arco
  for (const [u, v] of [[-2.2, -1.7], [-1.2, -2.3], [0, -2.4], [-2.4, 1.5], [-1.4, 2.2], [-0.4, 0.2]] as const) {
    const q = xf(hx + u, hy + v);
    fig.setPixel(q.x, q.y, COLORS.hairHi, 0.95);
  }
  // visor: aro oscuro sobre los ojos con el cristal cian y un destello
  const v0 = xf(hx + 2.7, hy - 2.4);
  const v1 = xf(hx + 2.7, hy + 2.4);
  fig.thickLine(v0.x, v0.y, v1.x, v1.y, 0.95, COLORS.visor);
  const l0 = xf(hx + 3.05, hy - 1.5);
  const l1 = xf(hx + 3.05, hy + 1.5);
  fig.thickLine(l0.x, l0.y, l1.x, l1.y, 0.55, PAL.cyan);
  const gl = xf(hx + 3.1, hy + 0.8);
  fig.setPixel(gl.x, gl.y, 0xffffff, 0.95);
  // auricular magenta en la oreja izquierda
  const ear = xf(hx - 0.4, hy - 3.5);
  fig.setPixel(ear.x, ear.y, PAL.magenta, 1);
  fig.setPixel(ear.x, ear.y + 1, PAL.magenta, 0.7);

  // --- luz desde arriba a la izquierda: borde claro arriba/izquierda, oscuro abajo/derecha
  const snapshot = new PixelCanvas(SPRITE, SPRITE);
  snapshot.blit(fig, 0, 0);
  const opaque = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SPRITE && y < SPRITE && snapshot.alphaAt(x, y) > 128;
  for (let y = 0; y < SPRITE; y++) {
    for (let x = 0; x < SPRITE; x++) {
      if (!opaque(x, y)) continue;
      const col = snapshot.colorAt(x, y);
      if (!opaque(x - 1, y) || !opaque(x, y - 1)) fig.putPixel(x, y, mixColor(col, 0xffffff, 0.16), 1);
      else if (!opaque(x + 1, y) || !opaque(x, y + 1)) fig.putPixel(x, y, mulColor(col, 0.78), 1);
    }
  }
  if (p.glow > 0) {
    for (let y = 0; y < SPRITE; y++) for (let x = 0; x < SPRITE; x++) if (fig.alphaAt(x, y) > 128) fig.putPixel(x, y, mixColor(fig.colorAt(x, y), 0xffffff, p.glow * 0.55), 1);
  }
  fig.outline(COLORS.outline);

  // --- sombra suave en el suelo, detrás de la figura
  const out = new PixelCanvas(SPRITE, SPRITE);
  out.fillEllipse(CENTER + 1.2, CENTER + 3, 9 - p.crouch * 1.5, 6.4, COLORS.outline, 0.3);
  out.blit(fig, 0, 0);
  return out;
}
