// Dibujo de los objetos de la sala que se mueven o cambian: saco, maniquí, brazo de entrenamiento y efectos (chispas, ondas de
// parry, polvo, estela de golpe). Sin Phaser. Arte PROVISIONAL.
import { PixelCanvas, type Rgb } from '../../../core/pixelCanvas';
import { TRAINER } from '../../../data/trainer';
import type { TrainerState } from '../../../core/combat/trainerArm';
import { PAL } from '../../../data/menuPalette';

const INK = 0x05020d;

const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const m = (sa: number, sb: number): number => Math.round(sa + (sb - sa) * t);
  return (m((a >> 16) & 255, (b >> 16) & 255) << 16) | (m((a >> 8) & 255, (b >> 8) & 255) << 8) | m(a & 255, b & 255);
};

export const BAG_SIZE = 24;
export const MANNEQUIN_SIZE = 28;
export const ARM_SIZE = 120;
export const ARM_CENTER = 60;

/** Saco de boxeo visto desde arriba (colgado de una cadena): disco de cuero con costuras. */
export function renderBag(): PixelCanvas {
  const c = new PixelCanvas(BAG_SIZE, BAG_SIZE);
  const m = BAG_SIZE / 2;
  c.fillCircle(m, m, 8.4, 0x4a1a1a);
  c.fillCircle(m, m, 7.4, 0x8a2e2e);
  c.fillCircle(m - 0.5, m - 0.5, 5.6, 0xa83e38);
  c.fillCircle(m - 2, m - 2, 2.6, 0xd0705a, 0.8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.setPixel(m + Math.cos(a) * 6.4, m + Math.sin(a) * 6.4, 0xd8b890, 0.7);
  }
  c.fillCircle(m, m, 1.9, 0xb8c0d8);
  c.fillCircle(m, m, 0.9, 0x4a5070);
  c.outline(INK);
  return c;
}

/** Maniquí de entrenamiento visto desde arriba: hombros naranjas, brazos caídos y cabeza con una diana. */
export function renderMannequin(): PixelCanvas {
  const c = new PixelCanvas(MANNEQUIN_SIZE, MANNEQUIN_SIZE);
  const m = MANNEQUIN_SIZE / 2;
  c.fillEllipse(m, m, 4.6, 8, 0xc8672a);
  c.fillEllipse(m - 0.6, m - 0.6, 3.4, 6.2, 0xe08a3a);
  for (const side of [-1, 1] as const) {
    c.fillCircle(m, m + side * 7.6, 2.4, 0xa04e1e);
    c.fillCircle(m + 0.4, m + side * 8.6, 1.6, 0xe8b27a);
  }
  c.fillCircle(m + 0.6, m, 3.9, 0xe8b27a);
  c.fillCircle(m + 0.6, m, 2.8, 0xc8372a);
  c.fillCircle(m + 0.6, m, 1.6, 0xf4f0ff);
  c.fillCircle(m + 0.6, m, 0.7, 0xc8372a);
  c.outline(INK);
  return c;
}

export interface ArmView {
  readonly state: TrainerState;
  /** Hacia dónde apunta (radianes). */
  readonly aim: number;
  /** Progreso (0..1) del aviso. */
  readonly progress: number;
  /** Pasos en el estado actual. */
  readonly timer: number;
  readonly flash: number;
  readonly enabled: boolean;
  readonly activation: number;
}

/** Extensión del brazo (0..1) según su estado: se encoge al avisar, se estira al golpear y vuelve poco a poco. */
export function armExtension(v: ArmView): number {
  const cur = TRAINER.pattern[0];
  void cur;
  switch (v.state) {
    case 'telegraph':
      return 0.34 - 0.26 * Math.min(1, v.progress * 1.4);
    case 'strike':
      return 1;
    case 'recover':
      return Math.max(0.34, 1 - v.timer / 22);
    case 'stunned':
      return 0.22;
    default:
      return 0.34;
  }
}

/** Pinta el brazo de entrenamiento (y la zona de peligro que avisa del golpe) en un lienzo de ARM_SIZE x ARM_SIZE. */
export function renderTrainerArm(c: PixelCanvas, v: ArmView): void {
  c.clear();
  const cx = ARM_CENTER;
  const cy = ARM_CENTER;
  const dirX = Math.cos(v.aim);
  const dirY = Math.sin(v.aim);
  const perpX = -dirY;
  const perpY = dirX;
  const ext = armExtension(v);
  const reach = TRAINER.reach;

  // radio de activación (solo se nota un poco: marca hasta dónde "ve" al jugador)
  if (v.enabled && v.state === 'dormant') {
    for (let a = 0; a < 72; a += 2) {
      const ang = (a / 72) * Math.PI * 2;
      c.setPixel(cx + Math.cos(ang) * Math.min(v.activation, ARM_CENTER - 2), cy + Math.sin(ang) * Math.min(v.activation, ARM_CENTER - 2), 0x4fffc0, 0.14);
    }
  }

  // zona de peligro: una cápsula roja que se va llenando mientras avisa y parpadea justo antes de pegar
  if (v.state === 'telegraph' || v.state === 'strike') {
    const w = TRAINER.strikeRadius + 1;
    const len = reach + TRAINER.strikeRadius;
    const blink = v.state === 'telegraph' && v.progress > 0.78 && Math.floor(v.timer / 2) % 2 === 0;
    const a = v.state === 'strike' ? 0.55 : 0.1 + 0.28 * v.progress + (blink ? 0.18 : 0);
    const pts = [
      { x: cx + perpX * w, y: cy + perpY * w },
      { x: cx + dirX * len + perpX * w, y: cy + dirY * len + perpY * w },
      { x: cx + dirX * len - perpX * w, y: cy + dirY * len - perpY * w },
      { x: cx - perpX * w, y: cy - perpY * w }
    ];
    c.fillPolygon(pts, 0xff3b5c, a);
    c.line(pts[0]?.x ?? 0, pts[0]?.y ?? 0, pts[1]?.x ?? 0, pts[1]?.y ?? 0, 0xff8aa0, Math.min(1, a + 0.3));
    c.line(pts[3]?.x ?? 0, pts[3]?.y ?? 0, pts[2]?.x ?? 0, pts[2]?.y ?? 0, 0xff8aa0, Math.min(1, a + 0.3));
  }

  // base
  c.fillCircle(cx + 1, cy + 1.5, 9, INK, 0.35);
  c.fillCircle(cx, cy, 8.4, 0x2a2a44);
  c.fillCircle(cx, cy, 7, 0x4a4e70);
  c.fillCircle(cx, cy, 5.4, 0x2a2a44);

  // brazo: una barra con tramo de peligro amarillo y negro y un puño/martillo en la punta
  const sag = v.state === 'stunned' ? 0.7 : 0;
  const ang = v.aim + sag;
  const ax = Math.cos(ang);
  const ay = Math.sin(ang);
  const tip = 8 + ext * (reach - 8);
  const tx = cx + ax * tip;
  const ty = cy + ay * tip;
  c.thickLine(cx, cy, tx, ty, 3.2, 0x1a1a30);
  c.thickLine(cx, cy, tx, ty, 2.4, 0x8a94b0);
  c.thickLine(cx - ay * 0.6, cy + ax * 0.6, tx - ay * 0.6, ty + ax * 0.6, 0.6, 0xd8e0f0, 0.7);
  for (let i = 0; i < 4; i++) {
    const d0 = 8 + i * 4.5;
    if (d0 + 2.2 > tip - 4) break;
    c.thickLine(cx + ax * d0, cy + ay * d0, cx + ax * (d0 + 2.2), cy + ay * (d0 + 2.2), 1.9, i % 2 === 0 ? 0xd8b030 : 0x1a1226);
  }
  const hot = v.state === 'telegraph' || v.state === 'strike';
  const pad = hot ? mix(0xc02a4a, 0xff8a9a, v.state === 'strike' ? 1 : v.progress) : v.state === 'stunned' ? 0x5a5a7a : 0x6a6a9a;
  c.fillCircle(tx, ty, 6.4, INK);
  c.fillCircle(tx, ty, 5.4, pad);
  c.fillCircle(tx - 1.4, ty - 1.4, 2, 0xffffff, 0.45);

  // luz de la base: verde en reposo, ámbar al avisar, roja al golpear, intermitente aturdida
  const led: Rgb = !v.enabled ? 0x5a5a7a : v.state === 'dormant' ? 0x4fffc0 : v.state === 'telegraph' ? 0xffd36b : v.state === 'strike' ? 0xff3b5c : Math.floor(v.timer / 4) % 2 === 0 ? 0xffd36b : 0x5a5a7a;
  c.fillCircle(cx, cy, 2.2, led);
  c.fillCircle(cx - 0.6, cy - 0.6, 0.8, 0xffffff, 0.8);

  // aturdida: chispas alrededor
  if (v.state === 'stunned') {
    for (let i = 0; i < 4; i++) {
      const a = v.timer * 0.35 + i * 1.57;
      c.setPixel(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 0xffe9a8, 1);
      c.setPixel(cx + Math.cos(a + 0.2) * 13, cy + Math.sin(a + 0.2) * 13, PAL.cyan, 0.8);
    }
  }
  if (v.flash > 0) {
    c.fillCircle(cx, cy, 9, 0xffffff, 0.3);
    c.fillCircle(tx, ty, 6.4, 0xffffff, 0.5);
  }
}

// ---- efectos ---------------------------------------------------------------

/** Chispas de un golpe (6 fotogramas): estallido blanco y de color que se abre y se apaga. */
export function renderSpark(frame: number, color: Rgb): PixelCanvas {
  const S = 28;
  const c = new PixelCanvas(S, S);
  const m = S / 2;
  const t = frame / 5;
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + 0.3;
    const r0 = 2 + t * 6;
    const r1 = 5 + t * 8 + (i % 2) * 2;
    c.thickLine(m + Math.cos(a) * r0, m + Math.sin(a) * r0, m + Math.cos(a) * r1, m + Math.sin(a) * r1, Math.max(0.4, 1.2 - t), i % 2 ? 0xffffff : color, 1 - t * 0.7);
  }
  if (frame < 2) c.fillCircle(m, m, 4 - frame * 1.2, 0xffffff, 0.9);
  return c;
}

/** Onda del parry perfecto (8 fotogramas): anillo cian que se expande con un destello. */
export function renderParryRing(frame: number): PixelCanvas {
  const S = 56;
  const c = new PixelCanvas(S, S);
  const m = S / 2;
  const t = frame / 7;
  const r = 4 + t * 22;
  for (let a = 0; a < 90; a++) {
    const ang = (a / 90) * Math.PI * 2;
    c.setPixel(m + Math.cos(ang) * r, m + Math.sin(ang) * r, 0xffffff, 1 - t);
    c.setPixel(m + Math.cos(ang) * (r - 1.5), m + Math.sin(ang) * (r - 1.5), PAL.cyan, (1 - t) * 0.9);
    c.setPixel(m + Math.cos(ang) * (r + 1.5), m + Math.sin(ang) * (r + 1.5), PAL.cyan, (1 - t) * 0.5);
  }
  if (frame < 3) c.fillCircle(m, m, 7 - frame * 2, 0xffffff, 0.8 - frame * 0.2);
  return c;
}

/** Polvo al correr o esquivar (4 fotogramas). */
export function renderDust(frame: number): PixelCanvas {
  const c = new PixelCanvas(12, 12);
  const t = frame / 3;
  c.fillCircle(6, 6, 2 + t * 3, 0xb8b0d8, 0.5 * (1 - t));
  c.fillCircle(4.5, 6.5, 1 + t * 2, 0xe8e4f4, 0.35 * (1 - t));
  return c;
}

/** Estela de un golpe: un arco claro que se dibuja hacia +x (se gira con la dirección del golpe). */
export function renderSlash(radius: number, sweep: number): PixelCanvas {
  const S = Math.ceil(radius * 2 + 6);
  const c = new PixelCanvas(S, S);
  const m = S / 2;
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const a = (-sweep / 2) + (i / steps) * sweep;
    const k = 1 - Math.abs(i / steps - 0.5) * 1.2;
    c.setPixel(m + Math.cos(a) * radius, m + Math.sin(a) * radius, 0xffffff, Math.max(0.2, k));
    c.setPixel(m + Math.cos(a) * (radius - 1), m + Math.sin(a) * (radius - 1), 0xcfe8ff, Math.max(0.1, k * 0.7));
  }
  return c;
}
