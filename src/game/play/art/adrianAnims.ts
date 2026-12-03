// Animaciones de Adrián (vista cenital) como poses del esqueleto. Cada animación dice cuántos fotogramas tiene y qué pose
// tiene cada uno. Los golpes siguen las fases de `data/attacks.ts` (arranque, activo, recuperación), así lo que se VE
// coincide con lo que PASA: el puño está estirado exactamente mientras la caja de golpe existe.
import { ATTACKS, totalFrames, type AttackId } from '../../../data/attacks';
import { PLAYER } from '../../../data/player';
import { clamp01, easeInOut, easeOut, mixPose, pose, STANCE, type Pose } from './rig';

export type AnimId = 'idle' | 'walk' | 'run' | 'light1' | 'light2' | 'light3' | 'heavy' | 'guard' | 'parry' | 'dodge' | 'hurt';

export interface AnimDef {
  readonly frames: number;
  readonly sample: (i: number) => Pose;
}

const TAU = Math.PI * 2;

// ---- locomoción (bucles; la fase sale del suelo recorrido, así las piernas no patinan)

const idle = (i: number): Pose => {
  const b = Math.sin((i / 8) * TAU);
  return pose({ crouch: 0.03 + 0.03 * b, lean: 0.2 * b, lHand: { x: 6.8, y: -5.4 + 0.2 * b }, rHand: { x: 6.8, y: 5.4 - 0.2 * b } });
};

const walk = (i: number): Pose => {
  const s = Math.sin((i / 8) * TAU);
  const c = Math.cos((i / 8) * TAU);
  return pose({
    twist: 0.1 * s,
    lean: 0.6,
    crouch: 0.02 + 0.02 * Math.abs(c),
    lFoot: { x: 1 + 5.2 * s, y: -3.2 },
    rFoot: { x: 1 - 5.2 * s, y: 3.2 },
    lHand: { x: 6 - 2.6 * s, y: -5.6 },
    rHand: { x: 6 + 2.6 * s, y: 5.6 }
  });
};

const run = (i: number): Pose => {
  const s = Math.sin((i / 8) * TAU);
  const c = Math.cos((i / 8) * TAU);
  return pose({
    twist: 0.28 * s,
    lean: 2.4,
    crouch: 0.1 + 0.05 * Math.abs(c),
    headX: 2.2,
    lFoot: { x: 1.5 + 8 * s, y: -3 },
    rFoot: { x: 1.5 - 8 * s, y: 3 },
    lHand: { x: 5.2 - 4 * s, y: -4.6 },
    rHand: { x: 5.2 + 4 * s, y: 4.6 }
  });
};

// ---- golpes: cada uno se define con la pose de preparación, la del golpe y la de seguimiento

interface AttackPoses {
  /** Pose al final del arranque (la anticipación: se echa atrás para golpear). */
  windup: Pose;
  /** Pose con el puño estirado (durante los pasos activos). */
  strike: Pose;
  /** Pose tras el golpe (el cuerpo sigue el movimiento) y desde la que vuelve a la guardia. */
  follow: Pose;
}

const ATTACK_POSES: Readonly<Record<AttackId, AttackPoses>> = {
  // JAB con la izquierda: rápido y directo
  light1: {
    windup: pose({ twist: 0.2, lean: -0.6, crouch: 0.1, lHand: { x: 4.6, y: -6.4 }, rHand: { x: 6.4, y: 3.4 }, lFoot: { x: 4.2, y: -3.6 }, rFoot: { x: -4, y: 3.6 } }),
    strike: pose({ twist: -0.32, lean: 1.8, crouch: 0.12, headX: 2, lHand: { x: 13.4, y: -2.2 }, rHand: { x: 6, y: 3.2 }, lFoot: { x: 6.2, y: -3.6 }, rFoot: { x: -4.4, y: 3.8 } }),
    follow: pose({ twist: -0.2, lean: 1.2, crouch: 0.1, lHand: { x: 11.2, y: -3 }, rHand: { x: 6, y: 3.4 }, lFoot: { x: 5.4, y: -3.6 }, rFoot: { x: -4, y: 3.8 } })
  },
  // CRUZADO con la derecha: giro de cadera
  light2: {
    windup: pose({ twist: -0.55, lean: -0.8, crouch: 0.12, lHand: { x: 7.6, y: -3.6 }, rHand: { x: 3.4, y: 7.6 }, lFoot: { x: 4.4, y: -3.8 }, rFoot: { x: -4.4, y: 4 } }),
    strike: pose({ twist: 0.6, lean: 2.4, crouch: 0.14, headX: 2.2, lHand: { x: 6.2, y: -4.6 }, rHand: { x: 13.8, y: 1.4 }, lFoot: { x: 5, y: -3.6 }, rFoot: { x: -1.6, y: 3.2 } }),
    follow: pose({ twist: 0.4, lean: 1.6, crouch: 0.1, lHand: { x: 6.4, y: -4.8 }, rHand: { x: 11.6, y: 2.2 }, lFoot: { x: 4.6, y: -3.6 }, rFoot: { x: -2.4, y: 3.4 } })
  },
  // GANCHO con la izquierda: el puño dibuja un arco por fuera
  light3: {
    windup: pose({ twist: 0.55, lean: -1, crouch: 0.16, headX: 0.4, lHand: { x: 2.6, y: -10.4 }, rHand: { x: 6.4, y: 3.6 }, lFoot: { x: 4.6, y: -4.2 }, rFoot: { x: -4.4, y: 4.2 } }),
    strike: pose({ twist: -0.72, lean: 2.8, crouch: 0.18, headX: 2.4, lHand: { x: 11.6, y: -3 }, rHand: { x: 5.4, y: 3.8 }, lFoot: { x: 6.6, y: -3.8 }, rFoot: { x: -4.6, y: 4 } }),
    follow: pose({ twist: -0.5, lean: 2, crouch: 0.14, lHand: { x: 8.4, y: -2 }, rHand: { x: 5.4, y: 3.8 }, lFoot: { x: 6, y: -3.8 }, rFoot: { x: -4.2, y: 4 } })
  },
  // GOLPE FUERTE: sobremano derecha con todo el cuerpo
  heavy: {
    windup: pose({ twist: -0.85, lean: -2.2, crouch: 0.22, headX: 0.2, lHand: { x: 7.4, y: -3 }, rHand: { x: -2.6, y: 9 }, lFoot: { x: 6.4, y: -5.2 }, rFoot: { x: -6.2, y: 5.4 } }),
    strike: pose({ twist: 0.9, lean: 5, crouch: 0.2, headX: 2.8, lHand: { x: 4, y: -5.6 }, rHand: { x: 15.2, y: 0.8 }, lFoot: { x: 7.8, y: -3.8 }, rFoot: { x: -1.2, y: 3.4 }, glow: 0.2 }),
    follow: pose({ twist: 0.6, lean: 3.4, crouch: 0.2, lHand: { x: 5, y: -5 }, rHand: { x: 12.6, y: 2 }, lFoot: { x: 6.6, y: -3.8 }, rFoot: { x: -2, y: 3.6 } })
  }
};

function attackAnim(id: AttackId): AnimDef {
  const a = ATTACKS[id];
  const p = ATTACK_POSES[id];
  const total = totalFrames(a);
  return {
    frames: total,
    sample: (f) => {
      if (f < a.startup) {
        // anticipación: se echa atrás (los primeros pasos) y se tensa un instante antes de soltar
        const t = clamp01((f + 1) / Math.max(1, a.startup - 1));
        return mixPose(STANCE, p.windup, easeOut(t));
      }
      if (f < a.startup + a.active) {
        // el puño sale: primer paso activo a medio camino del seguimiento, para que se note el latigazo
        const k = (f - a.startup) / Math.max(1, a.active - 1);
        return mixPose(p.strike, p.follow, k * 0.35);
      }
      const r = (f - a.startup - a.active + 1) / a.recovery;
      return mixPose(p.follow, STANCE, easeInOut(clamp01(r)));
    }
  };
}

// ---- guardia, parry, esquiva y daño

const GUARD_POSE = pose({ lean: -0.9, crouch: 0.16, headX: 0.4, lHand: { x: 8.2, y: -2.9 }, rHand: { x: 8.2, y: 2.9 }, lFoot: { x: 4, y: -4 }, rFoot: { x: -3.6, y: 4 } });

const guard = (i: number): Pose => {
  if (i < 3) return mixPose(STANCE, GUARD_POSE, easeOut((i + 1) / 3));
  const wob = Math.sin(((i - 3) / 3) * TAU);
  return pose({ lHand: { x: GUARD_POSE.lHand.x + 0.2 * wob, y: GUARD_POSE.lHand.y }, rHand: { x: GUARD_POSE.rHand.x + 0.2 * wob, y: GUARD_POSE.rHand.y } }, GUARD_POSE);
};

const PARRY_SWAT = pose({ twist: 0.5, lean: 0.4, crouch: 0.14, lHand: { x: 6.2, y: -4.8 }, rHand: { x: 10.4, y: -6.2 }, openRHand: true, lFoot: { x: 4.4, y: -4 }, rFoot: { x: -3.4, y: 4 }, glow: 0.7 });
const PARRY_READY = pose({ twist: -0.35, lean: 0.8, crouch: 0.12, headX: 1.6, lHand: { x: 5, y: -5.8 }, rHand: { x: 6.4, y: 3.4 }, lFoot: { x: 4.6, y: -3.8 }, rFoot: { x: -3.6, y: 4 } });

const parry = (i: number): Pose => {
  if (i < 3) return mixPose(GUARD_POSE, PARRY_SWAT, easeOut((i + 1) / 3));
  if (i < 7) return pose({ glow: 0.7 * (1 - (i - 3) / 4) }, PARRY_SWAT);
  return mixPose(PARRY_SWAT, PARRY_READY, easeInOut(clamp01((i - 7) / (PLAYER.guard.parryAnim - 8))));
};

const DODGE_POSE = pose({ twist: 0.35, lean: 3.4, crouch: 0.4, headX: 2.4, lHand: { x: 4.6, y: -4.2 }, rHand: { x: 4.6, y: 4.2 }, lFoot: { x: 1.2, y: -2.6 }, rFoot: { x: -1.2, y: 2.6 } });

const dodge = (i: number): Pose => {
  const frames = PLAYER.dodge.frames;
  if (i < 3) return mixPose(STANCE, DODGE_POSE, easeOut((i + 1) / 3));
  if (i < frames - 5) return DODGE_POSE;
  return mixPose(DODGE_POSE, STANCE, easeInOut(clamp01((i - (frames - 5)) / 5)));
};

const HURT_POSE = pose({ twist: 0.55, lean: -3.2, crouch: 0.12, headX: -1.4, headY: 0.8, lHand: { x: 3.8, y: -9.4 }, rHand: { x: 3.4, y: 9 }, lFoot: { x: 2, y: -4.6 }, rFoot: { x: -5, y: 4.6 }, glow: 0.9 });

const hurt = (i: number): Pose => {
  if (i < 2) return mixPose(STANCE, HURT_POSE, (i + 1) / 2);
  return mixPose(HURT_POSE, STANCE, easeInOut(clamp01((i - 2) / 7)));
};

export const ANIMS: Readonly<Record<AnimId, AnimDef>> = {
  idle: { frames: 8, sample: idle },
  walk: { frames: 8, sample: walk },
  run: { frames: 8, sample: run },
  light1: attackAnim('light1'),
  light2: attackAnim('light2'),
  light3: attackAnim('light3'),
  heavy: attackAnim('heavy'),
  guard: { frames: 6, sample: guard },
  parry: { frames: PLAYER.guard.parryAnim, sample: parry },
  dodge: { frames: PLAYER.dodge.frames, sample: dodge },
  hurt: { frames: 10, sample: hurt }
};

export const ANIM_IDS = Object.keys(ANIMS) as AnimId[];
