// Personajes de la cinemática (arte PROVISIONAL dibujado por código, sin Phaser).
// Figuras de perfil con proporciones reales: cabeza pequeña, cuello, torso con ropa, brazos y piernas articulados,
// cara (ojo, ceja, nariz), pelo, zapatillas, sombreado automático y luz de borde (neón).
import { PixelCanvas, type Point, type Rgb } from '../../../core/pixelCanvas';

export const OUTLINE = 0x0a0612;

export type Pose = 'stand' | 'walk' | 'run' | 'sit' | 'offer';
export type HairStyle = 'short' | 'messy' | 'long' | 'bun' | 'bald';
export type Outfit = 'hoodie' | 'jacket' | 'tee' | 'uniform';

export interface PersonStyle {
  readonly x: number;
  /** Altura de los pies (suelo). */
  readonly footY: number;
  readonly height: number;
  /** 1 = mira a la derecha, -1 = a la izquierda. */
  readonly facing: 1 | -1;
  readonly pose: Pose;
  readonly skin?: Rgb;
  readonly hair?: Rgb;
  readonly hairStyle?: HairStyle;
  readonly top: Rgb;
  readonly topLight?: Rgb;
  readonly bottom: Rgb;
  readonly shoe?: Rgb;
  readonly outfit?: Outfit;
  /** Capucha puesta: cara en sombra con visor. */
  readonly hood?: boolean;
  readonly visor?: Rgb;
  /** Luz de borde (neón) en el lado contrario al que mira. */
  readonly rim?: Rgb;
  /** Altura de la cadera al sentarse, como fracción de la altura (0.26 = silla normal). */
  readonly seat?: number;
  /** Si existe, la mano se estira hasta este punto (coordenadas del lienzo). */
  readonly reachTo?: Point;
  /** De espaldas: sin cara. */
  readonly back?: boolean;
  /** Gafas de visor (como las de Adrián de adulto). */
  readonly glasses?: Rgb;
  /** Sin sombra en el suelo (si la escena ya la dibuja). */
  readonly noShadow?: boolean;
  /** Fase del ciclo de andar o correr (0 a 1). Sin ella se dibuja una postura fija. */
  readonly phase?: number;
  /** Inclinación extra del torso hacia delante, como fracción de la altura (sirve para estirarse sentado). */
  readonly lean?: number;
  /** Cuánto cae la cabeza hacia el pecho, como fracción de la altura (dormido o cansado). */
  readonly headDrop?: number;
  /** Sentado: 'upright' = recto con las dos piernas dobladas; 'relaxed' = en un taburete alto, con una pierna estirada y el otro pie en el travesaño. */
  readonly sitStyle?: 'upright' | 'relaxed';
  /** Camiseta que asoma bajo la chaqueta (cuello en V). */
  readonly tee?: Rgb;
}

/** Alturas de referencia (píxeles) para que cada personaje mida lo mismo en todas las escenas. */
export const SCALE = { kid: 58, teen: 62, adult: 68, tall: 72 } as const;

export interface RenderedPerson {
  readonly sprite: PixelCanvas;
  /** Posición del pie/centro dentro del sprite. */
  readonly ox: number;
  readonly foot: number;
  readonly hand: Point;
  readonly headY: number;
}

function mul(c: Rgb, k: number): Rgb {
  const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * k)));
  const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * k)));
  const b = Math.min(255, Math.max(0, Math.round((c & 255) * k)));
  return (r << 16) | (g << 8) | b;
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Tramo cónico: más grueso donde nace (muslo, hombro) que donde acaba (tobillo, muñeca). */
export function tube(c: PixelCanvas, a: Point, b: Point, r0: number, r1: number, color: Rgb): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    c.fillCircle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, Math.max(0.7, r0 + (r1 - r0) * t), color);
  }
}

/** Extremidad de dos tramos con articulación redonda y forma cónica (anchos en el arranque, la articulación y el extremo). */
function limb(c: PixelCanvas, a: Point, b: Point, d: Point, w0: number, w1: number, w2: number, color: Rgb): void {
  tube(c, a, b, w0 / 2, w1 / 2, color);
  tube(c, b, d, w1 / 2, w2 / 2, color);
}

interface Joint { readonly x: number; readonly y: number }
interface Gait {
  readonly legNear: { knee: Joint; foot: Joint };
  readonly legFar: { knee: Joint; foot: Joint };
  readonly armNear: { elbow: Joint; hand: Joint };
  readonly armFar: { elbow: Joint; hand: Joint };
  /** Distancia vertical de la cadera al pie más bajo (para que ese pie toque el suelo). */
  readonly reach: number;
  /** Cuánto se eleva el cuerpo en el aire (solo al correr). */
  readonly lift: number;
}

/**
 * Ciclo de andar/correr con articulaciones de verdad. `p` va de 0 a 1 (un ciclo = dos pasos).
 * Ejes: x hacia delante, y hacia abajo. p=0: la pierna cercana toca el suelo por delante; p=0.5: por detrás.
 */
export function computeGait(h: number, p: number, run: boolean): Gait {
  const L1 = h * 0.23;
  const L2 = h * 0.23;
  const U = h * 0.16;
  const F = h * 0.15;
  const TAU = Math.PI * 2;
  const leg = (q: number): { knee: Joint; foot: Joint } => {
    const swing = run ? 0.66 : 0.4;
    const theta = swing * Math.cos(TAU * q) - (run ? 0.04 : 0);
    const recovery = Math.max(0, Math.sin(TAU * (q - 0.5)));
    const bend = (run ? 0.14 : 0.05) + (run ? 1.5 : 0.75) * Math.pow(recovery, 1.1) + (run ? 0.12 : 0.05) * Math.max(0, Math.sin(TAU * q));
    const knee = { x: Math.sin(theta) * L1, y: Math.cos(theta) * L1 };
    const psi = theta - bend;
    return { knee, foot: { x: knee.x + Math.sin(psi) * L2, y: knee.y + Math.cos(psi) * L2 } };
  };
  const arm = (q: number): { elbow: Joint; hand: Joint } => {
    const swing = run ? 0.95 : 0.55;
    const alpha = -swing * Math.cos(TAU * q);
    const bend = run ? 1.45 : 0.3 + 0.35 * Math.max(0, Math.cos(TAU * q));
    const elbow = { x: Math.sin(alpha) * U, y: Math.cos(alpha) * U };
    const beta = alpha + bend;
    return { elbow, hand: { x: elbow.x + Math.sin(beta) * F, y: elbow.y + Math.cos(beta) * F } };
  };
  const near = leg(p);
  const far = leg(p + 0.5);
  const reach = Math.max(near.foot.y, far.foot.y);
  const lift = run ? h * 0.05 * Math.max(0, Math.cos(4 * Math.PI * (p + 0.04))) : 0;
  return { legNear: near, legFar: far, armNear: arm(p), armFar: arm(p + 0.5), reach, lift };
}

export function renderCharacter(s: PersonStyle): RenderedPerson {
  const h = s.height;
  const pad = Math.ceil(h * 0.7);
  const size = Math.ceil(h + pad * 2);
  const c = new PixelCanvas(size, size);
  const ox = Math.floor(size / 2);
  const foot = size - pad;
  const f = s.facing;
  const skin = s.skin ?? 0xe0a878;
  const skinShade = mul(skin, 0.78);
  const hairC = s.hair ?? 0x1a0f14;
  const top = s.top;
  const topShade = mul(top, 0.7);
  const topLight = s.topLight ?? mix(top, 0xffffff, 0.28);
  const bottom = s.bottom;
  const bottomShade = mul(bottom, 0.72);
  const shoe = s.shoe ?? 0xf0eaff;
  const outfit: Outfit = s.outfit ?? (s.hood ? 'hoodie' : 'hoodie');
  const seat = s.seat ?? 0.26;

  const headH = Math.max(6, Math.round(h * 0.165));
  const headW = Math.max(5, Math.round(headH * 0.84));
  const neck = Math.max(1, Math.round(h * 0.03));
  const torsoLen = h * 0.3;
  const legLen = h * 0.46;
  const armW = Math.max(2.6, h * 0.078);
  const legW = Math.max(3.2, h * 0.108);

  // ---- Esqueleto según la postura (coordenadas del sprite; el eje x se multiplica por f)
  const sit = s.pose === 'sit';
  const gait = s.phase !== undefined && (s.pose === 'run' || s.pose === 'walk') ? computeGait(h, s.phase, s.pose === 'run') : null;
  const hipY = sit ? foot - h * seat : gait ? foot - gait.reach - gait.lift : foot - legLen;
  const lean = (s.pose === 'run' ? h * 0.1 : s.pose === 'walk' ? h * 0.025 : sit ? h * 0.01 : 0) + (s.lean ?? 0) * h;
  const shY = hipY - torsoLen;
  const P = (x: number, y: number): Point => ({ x: ox + f * x, y });
  const hip = P(-0.01 * h, hipY);
  const shoulder = P(lean + 0.005 * h, shY + h * 0.035);

  let legNear: [Point, Point, Point];
  let legFar: [Point, Point, Point];
  let armNear: [Point, Point, Point];
  let armFar: [Point, Point, Point];
  let handNear: Point;

  if (gait) {
    const at = (v: { x: number; y: number }, o: Point): Point => P(o.x + v.x, o.y + v.y);
    const hp = { x: hip.x - ox, y: hip.y };
    const sh = { x: shoulder.x - ox, y: shoulder.y };
    legNear = [hip, at(gait.legNear.knee, { x: f * hp.x, y: hp.y }), at(gait.legNear.foot, { x: f * hp.x, y: hp.y })];
    legFar = [hip, at(gait.legFar.knee, { x: f * hp.x, y: hp.y }), at(gait.legFar.foot, { x: f * hp.x, y: hp.y })];
    armNear = [shoulder, at(gait.armNear.elbow, { x: f * sh.x, y: sh.y }), at(gait.armNear.hand, { x: f * sh.x, y: sh.y })];
    armFar = [shoulder, at(gait.armFar.elbow, { x: f * sh.x, y: sh.y }), at(gait.armFar.hand, { x: f * sh.x, y: sh.y })];
    handNear = armNear[2];
  } else if (s.pose === 'walk') {
    legNear = [hip, P(0.09 * h, hipY + legLen * 0.52), P(0.15 * h, foot - 1)];
    legFar = [hip, P(-0.05 * h, hipY + legLen * 0.54), P(-0.13 * h, foot - h * 0.03)];
    handNear = P(lean - 0.08 * h, shY + h * 0.27);
    armNear = [shoulder, P(lean - 0.04 * h, shY + h * 0.2), handNear];
    armFar = [shoulder, P(lean + 0.06 * h, shY + h * 0.2), P(lean + 0.1 * h, shY + h * 0.3)];
  } else if (s.pose === 'run') {
    legNear = [hip, P(0.17 * h, hipY + legLen * 0.1), P(0.1 * h, hipY + legLen * 0.62)];
    legFar = [hip, P(-0.07 * h, hipY + legLen * 0.5), P(-0.22 * h, foot - 1)];
    handNear = P(lean + 0.2 * h, shY + h * 0.1);
    armNear = [shoulder, P(lean + 0.1 * h, shY + h * 0.2), handNear];
    armFar = [shoulder, P(lean - 0.09 * h, shY + h * 0.17), P(lean - 0.15 * h, shY + h * 0.08)];
  } else if (sit) {
    const kneeX = 0.23 * h;
    if (s.sitStyle === 'relaxed') {
      // taburete alto: la pierna lejana se estira hacia delante y la cercana se dobla con el pie en el travesaño (nada de ángulos rectos)
      legNear = [hip, P(0.2 * h, hipY + h * 0.03), P(0.12 * h, foot - 0.13 * h)];
      legFar = [hip, P(0.14 * h, hipY + h * 0.2), P(0.265 * h, foot - 1)];
    } else {
      legNear = [hip, P(kneeX, hipY - h * 0.01), P(kneeX - 0.01 * h, foot - 1)];
      legFar = [hip, P(kneeX - 0.055 * h, hipY + h * 0.012), P(kneeX - 0.075 * h, foot - 1)];
    }
    const free = P(lean + 0.19 * h, hipY - h * 0.14);
    if (s.reachTo) handNear = { x: s.reachTo.x - (s.x - ox), y: s.reachTo.y - (s.footY - foot) };
    else handNear = free;
    const elbow = s.reachTo ? P(lean + (handNear.x - ox) * f * 0.5 + 0.02 * h, Math.max(shY + h * 0.2, (shoulder.y + handNear.y) / 2 + 3)) : P(lean + 0.07 * h, hipY - h * 0.1);
    armNear = [shoulder, elbow, handNear];
    armFar = [shoulder, P(lean + 0.05 * h, hipY - h * 0.1), P(lean + 0.12 * h, hipY - h * 0.1)];
  } else if (s.pose === 'offer') {
    legNear = [hip, P(0.01 * h, hipY + legLen * 0.5), P(0.03 * h, foot - 1)];
    legFar = [hip, P(-0.02 * h, hipY + legLen * 0.5), P(-0.05 * h, foot - 1)];
    handNear = P(lean + 0.4 * h, shY + h * 0.13);
    armNear = [shoulder, P(lean + 0.2 * h, shY + h * 0.14), handNear];
    armFar = [shoulder, P(lean - 0.01 * h, shY + h * 0.22), P(lean + 0.03 * h, shY + h * 0.31)];
  } else {
    legNear = [hip, P(0.012 * h, hipY + legLen * 0.5), P(0.035 * h, foot - 1)];
    legFar = [hip, P(-0.015 * h, hipY + legLen * 0.5), P(-0.05 * h, foot - 1)];
    handNear = P(lean + 0.035 * h, shY + h * 0.3);
    armNear = [shoulder, P(lean + 0.01 * h, shY + h * 0.19), handNear];
    armFar = [shoulder, P(lean - 0.03 * h, shY + h * 0.19), P(lean - 0.02 * h, shY + h * 0.3)];
  }

  const drawShoe = (p: Point, dark: boolean): void => {
    const len = Math.max(4, h * 0.15);
    const col = dark ? mul(shoe, 0.75) : shoe;
    // empeine que sube hacia el tobillo, puntera redondeada y suela
    c.fillPolygon([{ x: p.x - f * 2, y: p.y - h * 0.05 }, { x: p.x + f * len * 0.3, y: p.y - h * 0.055 }, { x: p.x + f * len * 0.62, y: p.y - h * 0.032 }, { x: p.x + f * len * 0.92, y: p.y - h * 0.016 }, { x: p.x + f * len, y: p.y - 0.4 }, { x: p.x + f * len, y: p.y + 0.5 }, { x: p.x - f * 2, y: p.y + 0.5 }], col);
    c.fillRect(Math.min(p.x - f * 2, p.x + f * len), p.y, len + 2, 1, mul(col, 0.42)); // suela
    c.fillRect(Math.min(p.x + f * len * 0.72, p.x + f * len), p.y - h * 0.03, 2, 1, mix(col, 0xffffff, 0.35)); // brillo de la puntera
    c.putPixel(p.x + f * len * 0.34, Math.round(p.y - h * 0.036), mul(col, 0.55), 1); // cordones
  };

  // ---- Capas: pierna lejana, brazo lejano, tronco, pierna cercana, brazo cercano, cabeza
  limb(c, legFar[0], legFar[1], legFar[2], legW * 1.02, legW * 0.84, legW * 0.62, bottomShade);
  drawShoe(legFar[2], true);
  limb(c, armFar[0], armFar[1], armFar[2], armW * 1.1, armW * 0.92, armW * 0.74, topShade);
  c.fillCircle(armFar[2].x, armFar[2].y, armW * 0.55, skinShade);

  // Torso (perfil: más ancho en el pecho que en la cintura)
  const T = (x: number, y: number): Point => ({ x: ox + f * (lean * (1 - (y - shY) / torsoLen) + x), y });
  // Contorno con curvas: hombros redondeados, pecho, cintura que se estrecha y bajo de la prenda que se abre un poco.
  const flare = outfit === 'jacket' || outfit === 'hoodie' ? 0.012 : 0;
  c.fillPolygon([
    T(-0.045 * h, shY - 0.006 * h), T(-0.088 * h, shY + 0.022 * h), T(-0.108 * h, shY + 0.075 * h), T(-0.104 * h, shY + 0.15 * h),
    T(-0.09 * h, shY + 0.225 * h), T(-0.097 * h - flare * h, hipY + 0.035 * h), T(0.092 * h + flare * h, hipY + 0.035 * h),
    T(0.084 * h, shY + 0.225 * h), T(0.094 * h, shY + 0.15 * h), T(0.1 * h, shY + 0.085 * h), T(0.068 * h, shY + 0.012 * h), T(0.034 * h, shY - 0.006 * h)
  ], top);
  // pantalón/cadera asomando bajo la chaqueta
  c.fillRect(Math.min(ox - f * 0.08 * h, ox + f * 0.07 * h), hipY + 0.01 * h, Math.abs(0.15 * h), Math.max(2, 0.04 * h), bottom);
  // sombra en la espalda y luz en el pecho
  c.thickLine(T(-0.085 * h, shY + 0.06 * h).x, shY + 0.06 * h, T(-0.07 * h, hipY).x, hipY, 1.1, topShade);
  c.thickLine(T(0.058 * h, shY + 0.03 * h).x, shY + 0.03 * h, T(0.082 * h, shY + 0.15 * h).x, shY + 0.15 * h, 0.8, topLight);
  // sombra bajo el pecho y pliegues de la tela en la cintura (el cuerpo deja de ser un bloque liso)
  c.thickLine(T(-0.03 * h, shY + 0.2 * h).x, shY + 0.2 * h, T(0.075 * h, shY + 0.215 * h).x, shY + 0.215 * h, 0.55, topShade, 0.85);
  if (sit) {
    c.line(T(0.015 * h, shY + 0.235 * h).x, shY + 0.235 * h, T(0.06 * h, shY + 0.262 * h).x, shY + 0.262 * h, topShade);
    c.line(T(-0.03 * h, shY + 0.24 * h).x, shY + 0.24 * h, T(0.01 * h, shY + 0.268 * h).x, shY + 0.268 * h, topShade, 0.8);
  }

  // Detalles de la ropa. IMPORTANTE: cada pieza se coloca con T(x, SU altura): el torso se inclina (lean) más arriba que abajo,
  // y si se usara otra altura la pieza se desplazaría y quedaría flotando fuera del cuerpo (cordones, bolsillos, cuellos...).
  /** Franja horizontal entre dos posiciones x del torso, a la altura `y`. */
  const band = (xa: number, xb: number, y: number, thick: number, color: Rgb, alpha = 1): void => {
    const ax = T(xa * h, y).x;
    const bx = T(xb * h, y).x;
    c.fillRect(Math.min(ax, bx), y, Math.abs(bx - ax) + 1, thick, color, alpha);
  };
  const hem = hipY + 0.02 * h;
  if (outfit === 'hoodie') {
    c.fillEllipse(T(-0.075 * h, shY + 0.005 * h).x, shY + 0.01 * h, Math.max(2, 0.05 * h), Math.max(1.5, 0.035 * h), topShade); // capucha doblada
    band(-0.005, 0.07, shY + 0.19 * h, Math.max(2, 0.07 * h), topShade, 0.9); // bolsillo
    const cordY = shY + 0.06 * h;
    c.fillRect(T(0.058 * h, cordY).x, cordY, 1, Math.max(2, 0.06 * h), 0xf4f0ff, 0.85); // cordón (dentro del pecho)
    band(-0.097, 0.092, hem, 2, mix(top, 0xffffff, 0.08)); // banda del bajo
  } else if (outfit === 'jacket') {
    c.line(T(0.062 * h, shY + 0.03 * h).x, shY + 0.03 * h, T(0.07 * h, hem).x, hem, mul(top, 0.5)); // cremallera
    band(-0.02, 0.06, shY - 1, 3, mul(top, 0.62)); // cuello alto
    band(-0.01, 0.05, shY - 1, 1, topLight, 0.8);
    if (s.tee !== undefined) {
      // camiseta que asoma por el cuello abierto, con solapas de la chaqueta
      c.fillPolygon([T(0.0 * h, shY - 0.004 * h), T(0.066 * h, shY - 0.004 * h), T(0.05 * h, shY + 0.06 * h), T(0.028 * h, shY + 0.1 * h), T(0.012 * h, shY + 0.05 * h)], s.tee);
      c.line(T(0.0 * h, shY).x, shY, T(0.028 * h, shY + 0.1 * h).x, shY + 0.1 * h, mul(top, 0.55));
      c.line(T(0.066 * h, shY).x, shY, T(0.05 * h, shY + 0.07 * h).x, shY + 0.07 * h, mul(top, 0.55));
    }
    band(-0.097, 0.092, hem, 2, mix(top, 0xffffff, 0.12)); // banda elástica del bajo
    band(0.0, 0.055, shY + 0.12 * h, 1, mul(top, 0.55), 0.9); // costura del pecho
  } else if (outfit === 'uniform') {
    band(0.0, 0.07, shY, 2, 0xf4f0ff, 0.9);
    c.fillRect(T(0.03 * h, shY + 0.1 * h).x, shY + 0.1 * h, 2 * f, 2, 0xffd36b); // identificador
    band(-0.085, 0.08, hipY - 1, 2, mul(top, 0.55)); // cinturón
  } else {
    band(0.0, 0.07, shY, 1, mul(top, 0.7)); // cuello camiseta
  }

  // Piernas cercanas
  limb(c, legNear[0], legNear[1], legNear[2], legW * 1.14, legW * 0.88, legW * 0.64, bottom);
  c.thickLine(legNear[0].x, legNear[0].y + 1, legNear[1].x, legNear[1].y, 0.5, mix(bottom, 0xffffff, 0.2)); // luz en el muslo
  c.thickLine(legNear[1].x, legNear[1].y + 1, legNear[2].x, legNear[2].y - 2, 0.4, mix(bottom, 0xffffff, 0.12), 0.8); // luz en la espinilla
  c.line(legNear[2].x - f * 2, legNear[2].y - 2, legNear[2].x + f * 2, legNear[2].y - 2, bottomShade); // dobladillo sobre el zapato
  c.fillRect(legNear[1].x - 1, legNear[1].y + 1, 2, 1, bottomShade); // pliegue de la rodilla
  drawShoe(legNear[2], false);
  if (s.pose === 'run' || s.pose === 'walk') {
    c.fillRect(legNear[2].x + f * 0.06 * h, legNear[2].y - h * 0.02, 1, 1, s.rim ?? 0xff7aa8); // detalle de la zapatilla
  }

  // Brazo cercano con manga y puño
  limb(c, armNear[0], armNear[1], armNear[2], armW * 1.2, armW * 0.98, armW * 0.78, top);
  c.fillRect(armNear[1].x - 1, armNear[1].y + 1, 2, 1, topShade); // pliegue del codo
  c.thickLine(armNear[0].x, armNear[0].y, armNear[1].x, armNear[1].y, 0.5, topLight);
  const cuff = mix(top, 0xffffff, 0.15);
  c.fillCircle(armNear[2].x - (armNear[2].x - armNear[1].x) * 0.18, armNear[2].y - (armNear[2].y - armNear[1].y) * 0.18, armW * 0.62, cuff);
  c.fillCircle(armNear[2].x, armNear[2].y, Math.max(1.3, armW * 0.55), skin);

  // Cuello y cabeza
  const drop = (s.headDrop ?? 0) * h;
  const hx = ox + f * (lean + 0.012 * h + drop * 0.7);
  const hy = shY - neck - headH / 2 + 1 + drop;
  c.fillRect(hx - f * 1, shY - neck, 2, neck + 2, skinShade);
  const rx = headW / 2;
  const ry = headH / 2;
  if (s.hood) {
    c.fillEllipse(hx - f * 0.6, hy, rx + 1.6, ry + 1.3, top);
    c.fillEllipse(hx - f * 1.8, hy + 0.5, rx + 0.8, ry + 0.8, topShade);
    c.fillEllipse(hx + f * 1.2, hy + 0.5, rx * 0.72, ry * 0.8, 0x0a0612);
    if (s.visor !== undefined) {
      c.fillRect(hx + f * 1.2 - 2, hy, 4, 1, s.visor);
      c.fillRect(hx + f * 1.2 - 2, hy - 1, 4, 1, s.visor, 0.3);
    }
    c.line(hx - f * 0.5, hy - ry, hx + f * 2.2, hy - ry + 1, topLight, 0.9);
  } else {
    // pelo detrás, cara, y pelo por delante
    const style: HairStyle = s.hairStyle ?? 'short';
    if (style === 'long') {
      c.fillEllipse(hx - f * 1.2, hy + 0.5, rx + 0.8, ry + 0.8, hairC);
      c.thickLine(hx - f * (rx * 0.6), hy, hx - f * (rx * 0.9 + 0.5), shY + h * 0.12, 1.9, hairC);
    }
    // Cráneo + perfil de la cara (frente, ceja, nariz, labios, barbilla, mandíbula). Coordenadas en unidades de cabeza: u hacia delante, v hacia abajo.
    const HU = headH;
    const FP = (u: number, v: number): Point => ({ x: hx + f * u * HU, y: hy + v * HU });
    c.fillEllipse(hx - f * 0.06 * HU, hy - 0.05 * HU, 0.47 * HU, 0.5 * HU, skin);
    c.fillPolygon([FP(0.18, -0.42), FP(0.34, -0.3), FP(0.405, -0.14), FP(0.4, -0.03), FP(0.36, 0.05), FP(0.5, 0.17), FP(0.4, 0.23), FP(0.435, 0.3), FP(0.395, 0.345), FP(0.42, 0.4), FP(0.39, 0.49), FP(0.29, 0.55), FP(0.06, 0.55), FP(-0.16, 0.46), FP(-0.24, 0.2), FP(-0.1, -0.32)].map((q) => q), skin);
    // sombra de la mandíbula y bajo el labio
    c.fillPolygon([FP(0.0, 0.34), FP(0.3, 0.38), FP(0.39, 0.49), FP(0.29, 0.55), FP(0.06, 0.55), FP(-0.16, 0.46)], skinShade, 0.45);
    c.putPixel(Math.round(hx + f * 0.3 * HU), Math.round(hy + 0.37 * HU), mix(skinShade, 0x8a4a3a, 0.5), 1); // línea de la boca
    if (style !== 'bald') {
      c.fillEllipse(hx - f * 0.6, hy - ry * 0.45, rx + 0.5, ry * 0.7, hairC);
      c.fillRect(hx - f * (rx + 0.5), hy - ry * 0.4, Math.max(1, 1.4), ry * 1.0, hairC); // nuca
      if (style === 'messy') for (const dx of [-0.9, -0.1, 0.8]) c.fillRect(hx + f * dx * rx - 0.5, hy - ry - 1, 1, 2, hairC);
      if (style === 'bun') c.fillCircle(hx - f * (rx * 0.8), hy - ry - 0.5, 2.1, hairC);
      c.fillEllipse(hx + f * rx * 0.45, hy + ry * 0.12, rx * 0.62, ry * 0.7, skin); // frente despejada
      c.fillRect(hx + f * (rx * 0.1), hy - ry * 0.12, Math.max(1, rx * 0.7), 1, mul(hairC, 1.3), 0.7); // flequillo
    }
    // oreja, ojo, ceja, nariz
    c.putPixel(hx - f * 0.6, Math.round(hy + 0.3), skinShade, 1);
    if (!s.back) {
      const ex = hx + f * (rx * 0.5);
      if (s.glasses !== undefined) {
        // visor envolvente: marco fino que va de la oreja al frente, con el cristal brillante delante
        const xf = Math.round(hx + f * (0.43 * HU));
        const y0 = Math.round(hy - 0.04 * HU - 0.6);
        c.fillRect(f > 0 ? xf - 7 : xf, y0, 7, 1, 0x0a0612); // aro superior y patilla hacia la oreja
        c.fillRect(f > 0 ? xf - 4 : xf, y0 + 1, 4, 1, 0x0a0612); // aro inferior, solo bajo el cristal
        c.fillRect(f > 0 ? xf - 3 : xf, y0, 3, 1, s.glasses);
        c.putPixel(f > 0 ? xf - 1 : xf + 1, y0, 0xffffff, 0.8); // destello
        c.putPixel(f > 0 ? xf - 4 : xf + 3, y0 + 1, s.glasses, 0.35); // reflejo en la mejilla
      } else {
        c.putPixel(ex, Math.round(hy - 0.2), 0x1a0f14, 1);
        c.putPixel(ex + f, Math.round(hy - 0.2), 0xffffff, 0.35);
      }
      c.fillRect(ex - (f < 0 ? 1 : 0), hy - 1.8, 2, 1, mul(hairC, 0.9));
      c.putPixel(hx + f * (rx + 0.4), Math.round(hy + ry * 0.2), mix(skin, 0xffffff, 0.15), 1);
    }
  }

  // ---- Sombreado automático de bordes: luz arriba, sombra debajo, luz de neón por detrás
  const mask: boolean[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) mask.push(c.alphaAt(x, y) > 0.5);
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < size && y < size && (mask[y * size + x] ?? false);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!at(x, y)) continue;
      const col = c.colorAt(x, y);
      if (!at(x, y - 1)) c.putPixel(x, y, mix(col, 0xffffff, 0.22), 1);
      else if (!at(x, y + 1)) c.putPixel(x, y, mul(col, 0.7), 1);
      if (s.rim !== undefined && !at(x - f, y) && y < hipY + h * 0.2 && y > hy - 1) {
        const fade = Math.min(1, Math.max(0, (y - (hy - 1)) / (hipY + h * 0.2 - (hy - 1))));
        c.putPixel(x, y, mix(col, s.rim, 0.6 - fade * 0.38), 1);
      }
    }
  }
  c.outline(OUTLINE);
  if (!s.noShadow) {
    for (let i = 0; i < 4; i++) c.fillEllipse(ox + f * h * 0.04, foot + 0.5 + i * 0.2, h * (0.3 - i * 0.04), 1.4 + i * 0.3, 0x05020d, 0.0);
  }
  return { sprite: c, ox, foot, hand: handNear, headY: hy };
}
