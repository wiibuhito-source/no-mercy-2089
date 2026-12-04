// El jugador: cuerpo, movimiento y combate cuerpo a cuerpo como máquina de estados a 60 pasos por segundo.
// Lógica pura (sin Phaser): todo lo que se siente (velocidades, ventanas de parry, esquiva...) sale de `data/`.
//
// Estados: free (libre: andar/correr), attack (arranque -> activo -> recuperación), guard (bloqueo; los primeros pasos
// tras subir la guardia son la ventana de PARRY perfecto), parry (tras parar un golpe, listo para contraatacar),
// dodge (esquiva con invulnerabilidad) y hurt (aturdido tras un golpe).
import { ATTACKS, totalFrames, type AttackData, type AttackId } from '../../data/attacks';
import { PLAYER } from '../../data/player';
import type { StepInput } from '../input/inputState';
import { angleOf, DIR_ANGLES, DIR_VECTORS, dirWithHysteresis, fromAngle, length, normalize, type Vec2 } from '../math/vec2';
import { STEP_S } from '../time/fixedStep';
import { moveCircle } from '../world/collision';
import type { TileGrid } from '../world/tilemap';
import { withinArc, type Circle } from '../combat/shapes';
import { approachVelocity, dodgeProfile } from './movement';

export type PlayerMode = 'free' | 'attack' | 'guard' | 'parry' | 'dodge' | 'hurt';
export type BufferedAction = 'light' | 'heavy' | 'dodge';

/** Un ataque que viene hacia el jugador (del brazo de entrenamiento, y en el futuro de enemigos). */
export interface IncomingAttack {
  readonly attackerId: string;
  readonly damage: number;
  /** De dónde viene el golpe (para el arco de la guardia y el empujón). */
  readonly origin: Vec2;
  readonly knockback: number;
}
export type IncomingOutcome = 'dodged' | 'parried' | 'blocked' | 'hit' | 'ignored';

export type PlayerEvent =
  | { type: 'attack-start'; attack: AttackId; counter: boolean }
  | { type: 'guard-start' }
  | { type: 'guard-end' }
  | { type: 'dodge-start'; dir: Vec2 }
  /** Se pulsó esquivar o golpe fuerte pero aún está en espera (para avisar en pantalla). */
  | { type: 'cooldown-denied'; action: 'dodge' | 'heavy'; remaining: number }
  | { type: 'incoming'; outcome: IncomingOutcome; attackerId: string; damage: number; pos: Vec2 };

export interface PlayerStats {
  hits: number;
  parries: number;
  blocks: number;
  dodges: number;
  hurts: number;
  damageDealt: number;
  damageTaken: number;
  maxCombo: number;
}

export class PlayerSim {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx = 0;
  vy = 0;
  /** Velocidad real conseguida en el último paso (px/s): 0 si está empujando contra una pared. */
  actualSpeed = 0;
  /** Dirección (0..7) hacia la que mira. */
  facing = 0;
  mode: PlayerMode = 'free';

  attack: AttackId | null = null;
  attackFrame = 0;
  isCounter = false;
  /** Cuántos golpes rápidos lleva el combo actual (0 = ninguno). */
  comboIndex = 0;
  comboTimer = 0;
  /** Golpes seguidos que ha conectado (para la pantalla); se pierde si pasa un rato sin pegar. */
  hitCombo = 0;
  hitComboTimer = 0;

  guardFrame = 0;
  private guardFresh = false;
  parryFrame = 0;
  counterTimer = 0;
  dodgeFrame = 0;
  dodgeDir: Vec2 = { x: 1, y: 0 };
  private dodgeSteps: number[] = dodgeProfile(PLAYER.dodge.frames, PLAYER.dodge.distance);
  /** Pasos que faltan para poder esquivar otra vez (cuenta desde que empieza la esquiva). */
  dodgeCooldown = 0;
  /** Pasos que faltan para poder lanzar otro golpe fuerte (cuenta desde que empieza el golpe). */
  heavyCooldown = 0;
  guardCooldown = 0;
  hurtFrame = 0;
  private hurtInvuln = 0;
  private kvx = 0;
  private kvy = 0;
  /** Pasos que el cuerpo está congelado por un golpe que ha conectado. */
  hitstop = 0;

  buffered: BufferedAction | null = null;
  private bufferAge = 0;
  /** Fase del ciclo de pasos (0..1): las piernas siguen al suelo, no al reloj. */
  stridePhase = 0;
  /** Segundos acumulados parado (para respirar). */
  idleTime = 0;

  readonly events: PlayerEvent[] = [];
  readonly stats: PlayerStats = { hits: 0, parries: 0, blocks: 0, dodges: 0, hurts: 0, damageDealt: 0, damageTaken: 0, maxCombo: 0 };
  private readonly hitIds = new Set<string>();

  constructor(
    private readonly grid: TileGrid,
    x: number,
    y: number,
    facing = 0
  ) {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.facing = facing;
  }

  get facingAngle(): number {
    return DIR_ANGLES[this.facing] ?? 0;
  }

  get facingVec(): Vec2 {
    return DIR_VECTORS[this.facing] ?? { x: 1, y: 0 };
  }

  get speed(): number {
    return this.actualSpeed;
  }

  /** ¿Invulnerable ahora mismo? (esquiva con invulnerabilidad o tras recibir un golpe). */
  get invulnerable(): boolean {
    if (this.hurtInvuln > 0) return true;
    const d = PLAYER.dodge;
    return this.mode === 'dodge' && this.dodgeFrame >= d.startup && this.dodgeFrame < d.startup + d.invulnerable;
  }

  /** ¿Está en la ventana de parry perfecto? Solo si subió la guardia con una pulsación nueva. */
  get inParryWindow(): boolean {
    if (this.mode !== 'guard' || !this.guardFresh) return false;
    return this.guardFrame >= PLAYER.guard.raise && this.guardFrame < PLAYER.guard.raise + PLAYER.guard.parryWindow;
  }

  get heavyReady(): boolean {
    return this.heavyCooldown === 0;
  }

  get guardUp(): boolean {
    return (this.mode === 'guard' && this.guardFrame >= PLAYER.guard.raise) || this.mode === 'parry';
  }

  /** Cuerpo para chocar con paredes. */
  get body(): Circle {
    return { x: this.x, y: this.y, r: PLAYER.radius };
  }

  /** Dónde pueden golpearle. */
  get hurtbox(): Circle {
    return { x: this.x, y: this.y, r: PLAYER.hurtRadius };
  }

  /** Caja de golpe activa de este paso (o null si no está pegando). */
  activeHitbox(): (Circle & { attack: AttackData; counter: boolean }) | null {
    if (this.mode !== 'attack' || !this.attack) return null;
    const a = ATTACKS[this.attack];
    if (this.attackFrame < a.startup || this.attackFrame >= a.startup + a.active) return null;
    const f = this.facingVec;
    return { x: this.x + f.x * a.hitbox.forward, y: this.y + f.y * a.hitbox.forward, r: a.hitbox.radius, attack: a, counter: this.isCounter };
  }

  /** ¿Este objetivo ya recibió el golpe actual? Un golpe solo pega una vez a cada objetivo. */
  alreadyHit(id: string): boolean {
    return this.hitIds.has(id);
  }

  /** Lo llama la simulación cuando el golpe conecta: congela y cuenta el combo. */
  confirmHit(targetId: string, damage: number): void {
    if (!this.attack) return;
    this.hitIds.add(targetId);
    const a = ATTACKS[this.attack];
    this.hitstop = a.hitstop + (this.isCounter ? 4 : 0);
    this.stats.hits++;
    this.stats.damageDealt += damage;
    this.hitCombo++;
    this.hitComboTimer = 70;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.hitCombo);
  }

  /** Durante la congelación del golpe solo se anotan las pulsaciones (para que el combo no pierda botones). */
  bufferOnly(input: StepInput): void {
    this.recordBuffer(input);
    this.ageBuffer();
  }

  // ---------------------------------------------------------------- paso de lógica

  step(input: StepInput): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.recordBuffer(input);
    this.tickTimers();

    switch (this.mode) {
      case 'free':
        this.stepFree(input);
        break;
      case 'attack':
        this.stepAttack(input);
        break;
      case 'guard':
        this.stepGuard(input);
        break;
      case 'parry':
        this.stepParry(input);
        break;
      case 'dodge':
        this.stepDodge();
        break;
      case 'hurt':
        this.stepHurt();
        break;
    }
    // el empujón de un bloqueo (o de un golpe recibido) se aplica en cualquier estado menos aturdido (ahí ya lo aplica stepHurt)
    if (this.mode !== 'hurt') this.applyKnockback();
    this.ageBuffer();
  }

  private recordBuffer(input: StepInput): void {
    const p = input.pressed;
    // si aún falta mucho para que esté listo, la pulsación no se recuerda: se avisa y listo
    if (p.dodge && this.dodgeCooldown > PLAYER.inputBuffer) this.events.push({ type: 'cooldown-denied', action: 'dodge', remaining: this.dodgeCooldown });
    if (p.heavy && !p.dodge && this.heavyCooldown > PLAYER.inputBuffer) this.events.push({ type: 'cooldown-denied', action: 'heavy', remaining: this.heavyCooldown });
    const next: BufferedAction | null = p.dodge ? 'dodge' : p.heavy ? 'heavy' : p.light ? 'light' : null;
    if (next) {
      this.buffered = next;
      this.bufferAge = 0;
    }
  }

  private ageBuffer(): void {
    if (!this.buffered) return;
    this.bufferAge++;
    if (this.bufferAge > PLAYER.inputBuffer) this.buffered = null;
  }

  private tickTimers(): void {
    if (this.counterTimer > 0) this.counterTimer--;
    if (this.guardCooldown > 0) this.guardCooldown--;
    if (this.hurtInvuln > 0) this.hurtInvuln--;
    if (this.dodgeCooldown > 0) this.dodgeCooldown--;
    if (this.heavyCooldown > 0) this.heavyCooldown--;
    if (this.mode === 'free' && this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.comboIndex = 0;
    }
    if (this.hitComboTimer > 0) {
      this.hitComboTimer--;
      if (this.hitComboTimer === 0) this.hitCombo = 0;
    }
  }

  // ---------------------------------------------------------------- libre

  private stepFree(input: StepInput): void {
    const buf = this.buffered;
    if (buf === 'dodge' && this.dodgeCooldown === 0) return this.startDodge(input);
    if (buf === 'heavy' && this.heavyReady) return this.startAttack('heavy', input);
    if (buf === 'light') {
      if (this.counterTimer > 0) return this.startAttack('light1', input, true);
      const next = this.comboTimer > 0 && this.comboIndex === 1 ? 'light2' : this.comboTimer > 0 && this.comboIndex === 2 ? 'light3' : 'light1';
      return this.startAttack(next, input);
    }
    if (input.held.guard && this.guardCooldown === 0) return this.startGuard(input.pressed.guard);
    this.locomote(input, input.held.run ? PLAYER.runSpeed : PLAYER.walkSpeed);
  }

  /** Andar o correr: velocidad, choque con paredes, hacia dónde mira y fase de los pasos. */
  private locomote(input: StepInput, maxSpeed: number): void {
    const move = input.move;
    if (length(move) > 0.15) this.facing = dirWithHysteresis(this.facing, move);
    const v = approachVelocity({ x: this.vx, y: this.vy }, move, maxSpeed, STEP_S);
    this.vx = v.x;
    this.vy = v.y;
    const moved = moveCircle(this.grid, { x: this.x, y: this.y, r: PLAYER.radius }, v.x * STEP_S, v.y * STEP_S);
    this.x += moved.x;
    this.y += moved.y;
    this.actualSpeed = Math.hypot(moved.x, moved.y) / STEP_S;
    if (this.actualSpeed < PLAYER.idleBelow) {
      this.idleTime += STEP_S;
    } else {
      this.idleTime = 0;
      const stride = this.actualSpeed > PLAYER.runAbove ? PLAYER.strideRun : PLAYER.strideWalk;
      this.stridePhase = (this.stridePhase + (this.actualSpeed * STEP_S) / stride) % 1;
    }
  }

  /** Frena el resbalón que traía mientras hace otra cosa (golpear, esquivar). */
  private bleedVelocity(factor: number): void {
    this.vx *= factor;
    this.vy *= factor;
    if (Math.abs(this.vx) < 1) this.vx = 0;
    if (Math.abs(this.vy) < 1) this.vy = 0;
  }

  // ---------------------------------------------------------------- ataques

  private startAttack(id: AttackId, input: StepInput, counter = false): void {
    this.mode = 'attack';
    this.attack = id;
    this.attackFrame = -1;
    this.isCounter = counter;
    this.hitIds.clear();
    this.buffered = null;
    if (id === 'heavy') this.heavyCooldown = PLAYER.heavy.cooldown;
    this.comboIndex = id === 'light1' ? 1 : id === 'light2' ? 2 : id === 'light3' ? 3 : 0;
    if (id === 'heavy') this.comboIndex = 0;
    if (counter) this.counterTimer = 0;
    // al empezar un golpe se mira hacia donde se empuja el mando (así se puede apuntar el golpe sin moverse)
    if (length(input.move) > 0.4) this.facing = dirWithHysteresis(this.facing, input.move, 0);
    this.events.push({ type: 'attack-start', attack: id, counter });
    this.stepAttack(input);
  }

  private stepAttack(input: StepInput): void {
    if (!this.attack) {
      this.mode = 'free';
      return;
    }
    const a = ATTACKS[this.attack];
    this.attackFrame++;
    const f = this.attackFrame;
    this.bleedVelocity(0.8);

    // avance del golpe (el cuerpo "entra" con el puño)
    if (f < a.startup + a.active) {
      const per = a.lunge / (a.startup + a.active);
      const dir = this.facingVec;
      const moved = moveCircle(this.grid, { x: this.x, y: this.y, r: PLAYER.radius }, dir.x * per, dir.y * per);
      this.x += moved.x;
      this.y += moved.y;
    }
    this.actualSpeed = 0;

    if (this.buffered === 'dodge' && f >= a.dodgeCancelAt && this.dodgeCooldown === 0) return this.startDodge(input);
    if (f >= a.cancelAt) {
      if (this.buffered === 'light' && a.next) return this.startAttack(a.next, input);
      if (this.buffered === 'heavy' && a.heavyFollow && this.heavyReady) return this.startAttack('heavy', input);
    }
    if (f >= totalFrames(a) - 1) {
      this.mode = 'free';
      this.comboTimer = a.next ? PLAYER.comboGrace : 0;
      if (!a.next) this.comboIndex = 0;
      this.attack = null;
    }
  }

  // ---------------------------------------------------------------- guardia y parry

  private startGuard(fresh: boolean): void {
    this.mode = 'guard';
    this.guardFresh = fresh;
    // si ya la traía mantenida, protege al instante pero sin ventana de parry
    this.guardFrame = fresh ? -1 : PLAYER.guard.raise + PLAYER.guard.parryWindow - 1;
    this.events.push({ type: 'guard-start' });
    this.stepGuardFrame();
  }

  private stepGuard(input: StepInput): void {
    if (this.buffered === 'dodge' && this.dodgeCooldown === 0) return this.startDodge(input);
    if (this.buffered === 'light' || (this.buffered === 'heavy' && this.heavyReady)) {
      // atacar suelta la guardia (un golpe fuerte en espera no la suelta)
      this.endGuard(false);
      const b = this.buffered;
      return this.startAttack(b === 'heavy' ? 'heavy' : 'light1', input);
    }
    if (!input.held.guard) {
      this.endGuard(true);
      this.locomote(input, PLAYER.walkSpeed);
      return;
    }
    this.stepGuardFrame();
    if (length(input.move) > 0.15) this.facing = dirWithHysteresis(this.facing, input.move);
    this.locomote(input, PLAYER.walkSpeed * PLAYER.guardMoveMult);
  }

  private stepGuardFrame(): void {
    this.guardFrame++;
  }

  private endGuard(withCooldown: boolean): void {
    this.mode = 'free';
    if (withCooldown) this.guardCooldown = PLAYER.guard.cooldown;
    this.events.push({ type: 'guard-end' });
  }

  private stepParry(input: StepInput): void {
    this.parryFrame++;
    this.bleedVelocity(0.7);
    this.actualSpeed = 0;
    if (this.buffered === 'dodge' && this.dodgeCooldown === 0) return this.startDodge(input);
    if (this.buffered === 'light' && this.counterTimer > 0) return this.startAttack('light1', input, true);
    if (this.buffered === 'heavy' && this.heavyReady) return this.startAttack('heavy', input);
    if (this.parryFrame >= PLAYER.guard.parryAnim) {
      if (input.held.guard) {
        this.mode = 'guard';
        this.guardFresh = false;
        this.guardFrame = PLAYER.guard.raise + PLAYER.guard.parryWindow;
      } else {
        this.endGuard(false);
      }
    }
  }

  // ---------------------------------------------------------------- esquiva

  private startDodge(input: StepInput): void {
    const wish = length(input.move) > 0.3 ? normalize(input.move) : { x: -this.facingVec.x, y: -this.facingVec.y };
    this.mode = 'dodge';
    this.dodgeDir = wish;
    this.dodgeFrame = -1;
    this.attack = null;
    this.buffered = null;
    this.comboTimer = 0;
    this.comboIndex = 0;
    this.vx = this.vy = 0;
    this.dodgeCooldown = PLAYER.dodge.cooldown;
    this.events.push({ type: 'dodge-start', dir: wish });
    this.stepDodge();
  }

  private stepDodge(): void {
    this.dodgeFrame++;
    const d = this.dodgeSteps[this.dodgeFrame] ?? 0;
    const moved = moveCircle(this.grid, { x: this.x, y: this.y, r: PLAYER.radius }, this.dodgeDir.x * d, this.dodgeDir.y * d);
    this.x += moved.x;
    this.y += moved.y;
    this.actualSpeed = Math.hypot(moved.x, moved.y) / STEP_S;
    if (this.dodgeFrame >= PLAYER.dodge.frames - 1) this.mode = 'free';
  }

  // ---------------------------------------------------------------- recibir golpes

  /**
   * Un ataque llega al jugador. Devuelve qué pasó: esquivado (invulnerable), parado (parry perfecto), bloqueado,
   * o le dio. Ignorado = acaba de recibir un golpe y aún es invulnerable.
   */
  receiveAttack(atk: IncomingAttack): IncomingOutcome {
    const pos = { x: this.x, y: this.y };
    const result = this.resolveIncoming(atk);
    this.events.push({ type: 'incoming', outcome: result, attackerId: atk.attackerId, damage: atk.damage, pos });
    return result;
  }

  private resolveIncoming(atk: IncomingAttack): IncomingOutcome {
    if (this.mode === 'dodge' && this.invulnerable) {
      this.stats.dodges++;
      return 'dodged';
    }
    if (this.hurtInvuln > 0) return 'ignored';
    const covered = withinArc({ x: this.x, y: this.y }, atk.origin, this.facingAngle, PLAYER.guard.arc);
    if (covered && this.mode === 'parry') {
      this.perfectParry();
      return 'parried';
    }
    if (covered && this.mode === 'guard' && this.guardFrame >= PLAYER.guard.raise) {
      if (this.inParryWindow) {
        this.perfectParry();
        return 'parried';
      }
      this.stats.blocks++;
      const away = normalize({ x: this.x - atk.origin.x, y: this.y - atk.origin.y });
      this.kvx = away.x * PLAYER.guard.blockKnockback;
      this.kvy = away.y * PLAYER.guard.blockKnockback;
      return 'blocked';
    }
    this.takeHit(atk);
    return 'hit';
  }

  private perfectParry(): void {
    this.stats.parries++;
    this.mode = 'parry';
    this.parryFrame = 0;
    this.counterTimer = PLAYER.guard.counterWindow;
    this.hitstop = 8;
  }

  private takeHit(atk: IncomingAttack): void {
    this.stats.hurts++;
    this.stats.damageTaken += atk.damage;
    this.mode = 'hurt';
    this.hurtFrame = 0;
    this.hurtInvuln = PLAYER.hurt.invulnerable;
    this.attack = null;
    this.buffered = null;
    this.comboTimer = 0;
    this.comboIndex = 0;
    this.hitCombo = 0;
    const away = normalize({ x: this.x - atk.origin.x, y: this.y - atk.origin.y });
    this.kvx = away.x * atk.knockback;
    this.kvy = away.y * atk.knockback;
    this.vx = this.vy = 0;
    this.hitstop = 5;
  }

  private stepHurt(): void {
    this.hurtFrame++;
    this.applyKnockback();
    if (this.hurtFrame >= PLAYER.hurt.frames) this.mode = 'free';
  }

  /** Empujón de los golpes recibidos o bloqueados: se mueve y se va apagando. */
  applyKnockback(): void {
    if (Math.abs(this.kvx) < 1 && Math.abs(this.kvy) < 1) {
      this.kvx = this.kvy = 0;
      return;
    }
    const moved = moveCircle(this.grid, { x: this.x, y: this.y, r: PLAYER.radius }, this.kvx * STEP_S, this.kvy * STEP_S);
    this.x += moved.x;
    this.y += moved.y;
    this.kvx *= 0.84;
    this.kvy *= 0.84;
  }

  /** Coloca al jugador (al reiniciar la sala). */
  teleport(x: number, y: number, facing = 0): void {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = this.vy = this.kvx = this.kvy = 0;
    this.facing = facing;
    this.mode = 'free';
    this.attack = null;
    this.buffered = null;
    this.comboIndex = 0;
    this.comboTimer = 0;
    this.hitCombo = 0;
    this.counterTimer = 0;
    this.hurtInvuln = 0;
    this.dodgeCooldown = 0;
    this.heavyCooldown = 0;
    this.hitstop = 0;
    this.events.length = 0;
  }

  /** Mira hacia un punto (8 direcciones). */
  faceToward(p: Vec2): void {
    this.facing = dirWithHysteresis(this.facing, { x: p.x - this.x, y: p.y - this.y }, 0);
  }

  /** Ángulo (radianes) hacia el que mira. */
  static angleToDir(angle: number): Vec2 {
    return fromAngle(angle);
  }

  static angleOfVec(v: Vec2): number {
    return angleOf(v);
  }
}
