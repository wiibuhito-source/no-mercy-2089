// Valores del jugador (game feel): SOLO datos. Se ajustan aquí, no en la lógica. Unidades: px, segundos y pasos de 60 por segundo.
export const PLAYER = {
  /** Radio del cuerpo para chocar con paredes y muebles. */
  radius: 6,
  /** Radio donde le pueden dar. */
  hurtRadius: 7,

  walkSpeed: 62,
  runSpeed: 118,
  /** Aceleración al arrancar (px/s por segundo): llega a andar en ~6 pasos. */
  accel: 1000,
  /** Frenada al soltar: para en ~4 pasos (control preciso). */
  decel: 1700,
  /** Al invertir la dirección se acelera más fuerte (giro ágil, no patinar). */
  turnBoost: 1.8,
  /** Velocidad (px/s) por debajo de la cual se considera parado (animación de reposo). */
  idleBelow: 5,
  /** Por encima de esta velocidad se usa la animación de correr. */
  runAbove: 92,
  /** Distancia que recorre en un ciclo completo de pasos (dos pies): sincroniza las piernas con el suelo. */
  strideWalk: 34,
  strideRun: 46,

  /** Velocidad de movimiento mientras se bloquea (fracción de la de andar). */
  guardMoveMult: 0.45,

  dodge: {
    /** Pasos totales de la esquiva. */
    frames: 16,
    /** Pasos iniciales sin invulnerabilidad (preparar el impulso). */
    startup: 2,
    /** Pasos con invulnerabilidad total. */
    invulnerable: 10,
    /** Distancia recorrida (px). Pequeño reposicionamiento, no un salto largo. */
    distance: 34,
    /** Espera (pasos de 60 por segundo) desde que empieza la esquiva hasta poder esquivar otra vez: 300 = 5 segundos. */
    cooldown: 300
  },

  heavy: {
    /** Espera (pasos de 60 por segundo) desde que empieza el golpe fuerte hasta poder lanzar otro: 180 = 3 segundos. */
    cooldown: 180
  },

  guard: {
    /** Pasos para subir los brazos: aún no protege. */
    raise: 2,
    /** Pasos siguientes en los que un golpe se PARA de forma perfecta (parry). */
    parryWindow: 10,
    /** Tras soltar la guardia hay que esperar estos pasos para volver a subirla (evita aporrear el botón). */
    cooldown: 6,
    /** Ángulo (en radianes, a cada lado de hacia donde mira) en que la guardia cubre. */
    arc: 1.25,
    /** Empujón (px/s) que sufre al bloquear un golpe. */
    blockKnockback: 90,
    /** Pasos que dura la animación de parry perfecto (puede actuar antes, ver `counterWindow`). */
    parryAnim: 14,
    /** Pasos tras un parry perfecto en los que el golpe rápido es un CONTRAATAQUE más fuerte. */
    counterWindow: 36,
    counterMult: 2
  },

  hurt: {
    /** Pasos aturdido al recibir un golpe. */
    frames: 18,
    /** Pasos de invulnerabilidad tras recibir un golpe (no encadenar golpes sin control). */
    invulnerable: 28
  },

  /** Pasos que se recuerda una pulsación adelantada (buffer): hace los combos cómodos. */
  inputBuffer: 9,
  /** Tras acabar un golpe, pasos en que el siguiente golpe rápido sigue el combo en vez de empezar de nuevo. */
  comboGrace: 14
} as const;
