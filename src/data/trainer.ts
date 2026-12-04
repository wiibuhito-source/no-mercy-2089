// Valores de las herramientas de prueba de la sala (maniquí, saco y brazo de entrenamiento): SOLO datos.
// OJO: el brazo de entrenamiento NO es un enemigo ni tiene IA: es una máquina con un patrón fijo para probar bloqueo, parry y
// esquiva. Desaparecerá cuando lleguen los enemigos reales (Prototipos 0.2/0.3).
export interface DummyData {
  readonly label: string;
  readonly radius: number;
  /** Cuánto se desplaza como máximo al recibir golpes (px). */
  readonly maxDisp: number;
  /** Rigidez del muelle que lo devuelve a su sitio (más = vuelve antes). */
  readonly stiffness: number;
  /** Amortiguación (más = menos bamboleo). */
  readonly damping: number;
  /** Cuánto empuje del golpe recibe (el saco pesado se mueve menos que el maniquí). */
  readonly pushFactor: number;
}

export const DUMMIES: Readonly<Record<'bag' | 'mannequin', DummyData>> = {
  bag: { label: 'SACO', radius: 8, maxDisp: 11, stiffness: 150, damping: 7, pushFactor: 0.55 },
  mannequin: { label: 'MANIQUI', radius: 7, maxDisp: 14, stiffness: 190, damping: 11, pushFactor: 0.8 }
};

export interface StrikeData {
  readonly label: string;
  /** Pasos de aviso antes de pegar (la máquina se echa atrás y se marca el arco en rojo). */
  readonly telegraph: number;
  /** Pasos en que el golpe existe. */
  readonly active: number;
  /** Pasos de espera tras el golpe antes del siguiente. */
  readonly recover: number;
  readonly damage: number;
  readonly knockback: number;
}

export const TRAINER = {
  label: 'BRAZO DE ENTRENAMIENTO',
  /** Solo actúa si el jugador está más cerca que esto (px): lejos de él, la sala está tranquila. */
  activationRadius: 72,
  /** Longitud del golpe desde el eje (px) y grosor. */
  reach: 46,
  strikeRadius: 7,
  /** Radio donde se le puede pegar. */
  hurtRadius: 10,
  /** En los últimos pasos del aviso deja de seguir al jugador: da tiempo a esquivar de lado. */
  lockAimBefore: 12,
  /** Pasos aturdido tras un parry perfecto (ventana para castigarle). */
  stunFrames: 90,
  /** Pasos de pausa entre secuencias. */
  restFrames: 50,
  /** Patrón que repite: lento, rápido, lento y un doble. */
  pattern: [
    { label: 'LENTO', telegraph: 54, active: 6, recover: 30, damage: 12, knockback: 230 },
    { label: 'RAPIDO', telegraph: 26, active: 5, recover: 36, damage: 10, knockback: 200 },
    { label: 'LENTO', telegraph: 54, active: 6, recover: 30, damage: 12, knockback: 230 },
    { label: 'DOBLE', telegraph: 32, active: 5, recover: 10, damage: 8, knockback: 150 },
    { label: 'DOBLE', telegraph: 20, active: 5, recover: 40, damage: 8, knockback: 150 }
  ] as readonly StrikeData[]
} as const;
