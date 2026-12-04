// Datos de los ataques del jugador (game feel): fases en pasos de 60 por segundo. SOLO datos; la lógica los lee de aquí.
// Fases: arranque (startup: aún no pega), activo (active: la caja de golpe existe) y recuperación (recovery: vulnerable).
export type AttackId = 'light1' | 'light2' | 'light3' | 'heavy';

export interface AttackData {
  readonly id: AttackId;
  readonly label: string;
  readonly startup: number;
  readonly active: number;
  readonly recovery: number;
  readonly damage: number;
  /** Caja de golpe: un círculo delante del jugador. `forward` = distancia del centro al jugador; `radius` = tamaño. */
  readonly hitbox: { readonly forward: number; readonly radius: number };
  /** Empujón (px/s) que recibe el objetivo. */
  readonly knockback: number;
  /** Pasos que se congela todo al conectar (da peso al golpe). */
  readonly hitstop: number;
  /** Cuánto avanza el jugador mientras golpea (px, repartido en arranque + activo). */
  readonly lunge: number;
  /** Desde qué paso (contado desde el inicio del ataque) se puede enlazar el siguiente golpe con una pulsación adelantada. */
  readonly cancelAt: number;
  /** Desde qué paso se puede cancelar con una esquiva. */
  readonly dodgeCancelAt: number;
  /** Siguiente golpe del combo rápido. */
  readonly next?: AttackId;
  /** ¿Puede enlazarse con el golpe fuerte como remate? */
  readonly heavyFollow: boolean;
  /** Intensidad del temblor de pantalla al conectar (0 = nada). */
  readonly shake: number;
}

export const ATTACKS: Readonly<Record<AttackId, AttackData>> = {
  light1: {
    id: 'light1', label: 'JAB',
    startup: 4, active: 3, recovery: 8,
    damage: 6, hitbox: { forward: 10, radius: 6 },
    knockback: 70, hitstop: 3, lunge: 5,
    cancelAt: 9, dodgeCancelAt: 7, next: 'light2', heavyFollow: true, shake: 0.4
  },
  light2: {
    id: 'light2', label: 'CRUZADO',
    startup: 5, active: 3, recovery: 9,
    damage: 7, hitbox: { forward: 11, radius: 6 },
    knockback: 90, hitstop: 3, lunge: 6,
    cancelAt: 11, dodgeCancelAt: 8, next: 'light3', heavyFollow: true, shake: 0.5
  },
  light3: {
    id: 'light3', label: 'GANCHO',
    startup: 7, active: 4, recovery: 16,
    damage: 10, hitbox: { forward: 8, radius: 9 },
    knockback: 170, hitstop: 5, lunge: 8,
    cancelAt: 99, dodgeCancelAt: 11, heavyFollow: false, shake: 1
  },
  heavy: {
    id: 'heavy', label: 'GOLPE FUERTE',
    startup: 16, active: 4, recovery: 24,
    damage: 20, hitbox: { forward: 12, radius: 9 },
    knockback: 260, hitstop: 8, lunge: 12,
    cancelAt: 99, dodgeCancelAt: 20, heavyFollow: false, shake: 2.2
  }
};

export const totalFrames = (a: AttackData): number => a.startup + a.active + a.recovery;
