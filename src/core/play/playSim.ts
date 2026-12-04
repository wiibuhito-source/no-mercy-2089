// La simulación de la sala de pruebas: une al jugador, los maniquíes y el brazo de entrenamiento y resuelve los golpes.
// Lógica pura a 60 pasos por segundo (sin Phaser): la escena solo le da las pulsaciones y dibuja el resultado.
import { DUMMIES } from '../../data/trainer';
import { TRAINER } from '../../data/trainer';
import { ATTACKS, type AttackId } from '../../data/attacks';
import { PLAYER } from '../../data/player';
import { Dummy } from '../combat/dummy';
import { circlesOverlap, type Circle } from '../combat/shapes';
import { TrainerArm } from '../combat/trainerArm';
import type { StepInput } from '../input/inputState';
import { normalize, type Vec2 } from '../math/vec2';
import { PlayerSim, type IncomingOutcome, type PlayerEvent } from '../player/playerSim';
import type { ParsedRoom } from '../world/tilemap';

export type SimEvent =
  | PlayerEvent
  | { type: 'hit'; targetId: string; pos: Vec2; damage: number; attack: AttackId; counter: boolean; combo: number }
  | { type: 'trainer-telegraph'; label: string }
  | { type: 'trainer-strike'; label: string }
  | { type: 'trainer-stunned' };

export class PlaySim {
  readonly player: PlayerSim;
  readonly dummies: Dummy[] = [];
  readonly trainer: TrainerArm | null;
  readonly events: SimEvent[] = [];
  private readonly spawn: Vec2;
  /** Último resultado del brazo de entrenamiento (para mostrarlo en pantalla). */
  lastOutcome: { outcome: IncomingOutcome; step: number } | null = null;
  steps = 0;
  private prevTrainerState = 'dormant';

  constructor(readonly room: ParsedRoom) {
    const sp = room.spawns['S']?.[0] ?? { x: room.grid.pixelWidth / 2, y: room.grid.pixelHeight / 2 };
    this.spawn = sp;
    this.player = new PlayerSim(room.grid, sp.x, sp.y, 0);
    (room.spawns['B'] ?? []).forEach((p, i) => this.dummies.push(new Dummy(`bag${i}`, p, DUMMIES.bag)));
    (room.spawns['M'] ?? []).forEach((p, i) => this.dummies.push(new Dummy(`mannequin${i}`, p, DUMMIES.mannequin)));
    const post = room.spawns['A']?.[0];
    this.trainer = post ? new TrainerArm(post) : null;
  }

  /** Cuerpos sólidos que no se pueden atravesar (maniquíes y base del brazo). */
  private solids(): Circle[] {
    const out = this.dummies.map((d) => d.solid());
    if (this.trainer) out.push({ x: this.trainer.post.x, y: this.trainer.post.y, r: 7 });
    return out;
  }

  /** Un paso de lógica (1/60 s). */
  step(input: StepInput): void {
    this.steps++;
    const p = this.player;
    if (p.hitstop > 0) {
      p.hitstop--;
      p.bufferOnly(input);
      this.drain();
      return;
    }

    p.step(input);
    this.pushPlayerOutOfSolids();

    // golpes del jugador a los objetivos
    const hb = p.activeHitbox();
    if (hb) {
      for (const d of this.dummies) {
        if (p.alreadyHit(d.id) || !circlesOverlap(hb, d.hurtbox())) continue;
        this.landHit(d.id, d, hb);
      }
      if (this.trainer && !p.alreadyHit(this.trainer.id) && circlesOverlap(hb, this.trainer.hurtbox())) this.landHit(this.trainer.id, this.trainer, hb);
    }

    for (const d of this.dummies) d.step();

    // brazo de entrenamiento
    if (this.trainer) {
      const t = this.trainer;
      t.step({ x: p.x, y: p.y });
      if (t.state !== this.prevTrainerState) {
        if (t.state === 'telegraph') this.events.push({ type: 'trainer-telegraph', label: t.current.label });
        if (t.state === 'strike') this.events.push({ type: 'trainer-strike', label: t.current.label });
      }
      this.prevTrainerState = t.state;
      if (t.strikeHits(p.hurtbox)) {
        t.markStruck();
        const outcome = p.receiveAttack({ attackerId: t.id, damage: t.current.damage, origin: t.post, knockback: t.current.knockback });
        this.lastOutcome = { outcome, step: this.steps };
        if (outcome === 'parried') {
          t.stun();
          this.events.push({ type: 'trainer-stunned' });
        }
      }
    }
    this.drain();
  }

  private landHit(id: string, target: Dummy | TrainerArm, hb: Circle & { attack: (typeof ATTACKS)[AttackId]; counter: boolean }): void {
    const p = this.player;
    const damage = hb.attack.damage * (hb.counter ? PLAYER.guard.counterMult : 1);
    const from = { x: p.x, y: p.y };
    target.receiveHit({ damage, from, knockback: hb.attack.knockback * (hb.counter ? 1.4 : 1), counter: hb.counter });
    p.confirmHit(id, damage);
    const dir = normalize({ x: target instanceof Dummy ? target.x - p.x : target.post.x - p.x, y: target instanceof Dummy ? target.y - p.y : target.post.y - p.y });
    const pos = { x: (target instanceof Dummy ? target.x : target.post.x) - dir.x * 4, y: (target instanceof Dummy ? target.y : target.post.y) - dir.y * 4 };
    this.events.push({ type: 'hit', targetId: id, pos, damage, attack: hb.attack.id, counter: hb.counter, combo: p.hitCombo });
  }

  private pushPlayerOutOfSolids(): void {
    const p = this.player;
    for (const s of this.solids()) {
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const d = Math.hypot(dx, dy);
      const min = s.r + PLAYER.radius;
      if (d < min) {
        const nx = d > 1e-6 ? dx / d : 1;
        const ny = d > 1e-6 ? dy / d : 0;
        p.x = s.x + nx * min;
        p.y = s.y + ny * min;
      }
    }
  }

  private drain(): void {
    for (const e of this.player.events) this.events.push(e);
    this.player.events.length = 0;
  }

  /** Reinicia la sala: jugador en su sitio y todo a cero (tecla R). */
  reset(): void {
    this.player.teleport(this.spawn.x, this.spawn.y, 0);
    this.player.stats.hits = this.player.stats.parries = this.player.stats.blocks = this.player.stats.dodges = 0;
    this.player.stats.hurts = this.player.stats.damageDealt = this.player.stats.damageTaken = this.player.stats.maxCombo = 0;
    for (const d of this.dummies) d.reset();
    this.trainer?.reset();
    this.lastOutcome = null;
    this.events.length = 0;
  }

  /** Activa o desactiva el brazo de entrenamiento (tecla T). */
  toggleTrainer(): boolean {
    if (!this.trainer) return false;
    this.trainer.enabled = !this.trainer.enabled;
    if (!this.trainer.enabled) {
      this.trainer.state = 'dormant';
      this.trainer.timer = 0;
    }
    return this.trainer.enabled;
  }

  /** Radio de activación del brazo (para dibujarlo). */
  get trainerRange(): number {
    return TRAINER.activationRadius;
  }
}
