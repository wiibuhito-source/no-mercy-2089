// Tiempo fijo: la lógica del juego avanza a 60 pasos por segundo, vaya el monitor a 30, 60 o 144 FPS (GDD sección 17).
export const STEPS_PER_SECOND = 60;
export const STEP_MS = 1000 / STEPS_PER_SECOND;
export const STEP_S = 1 / STEPS_PER_SECOND;

export class FixedStepper {
  private acc = 0;

  constructor(
    private readonly stepMs = STEP_MS,
    /** Máximo de pasos por fotograma: si la pestaña se queda dormida no se intenta recuperar todo de golpe. */
    private readonly maxStepsPerFrame = 6
  ) {}

  /** Suma el tiempo del fotograma y devuelve cuántos pasos de lógica toca ejecutar ahora. */
  advance(deltaMs: number): number {
    this.acc += Math.min(Math.max(0, deltaMs), 250);
    let steps = 0;
    while (this.acc >= this.stepMs && steps < this.maxStepsPerFrame) {
      this.acc -= this.stepMs;
      steps++;
    }
    if (steps === this.maxStepsPerFrame) this.acc = 0;
    return steps;
  }

  /** Fracción (0..1) del siguiente paso ya transcurrida: sirve para suavizar el dibujo entre dos pasos. */
  get alpha(): number {
    return this.acc / this.stepMs;
  }

  reset(): void {
    this.acc = 0;
  }
}
