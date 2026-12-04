import Phaser from 'phaser';
import { keyLabel } from '../../core/input/bindings';
import { PixelCanvas } from '../../core/pixelCanvas';
import { PlaySim, type SimEvent } from '../../core/play/playSim';
import { FixedStepper, STEP_MS } from '../../core/time/fixedStep';
import { parseRoom } from '../../core/world/tilemap';
import { BASE_HEIGHT, BASE_WIDTH } from '../../core/version';
import { ATTACKS } from '../../data/attacks';
import type { Bindings } from '../../data/controls';
import { PAL } from '../../data/menuPalette';
import { PLAYER } from '../../data/player';
import { ROOM_LIGHTS, SOLID_CHARS, SPAWN_CHARS, TEST_ROOM } from '../../data/testRoom';
import { CAMERA, TILE_SIZE } from '../../data/world';
import { TRAINER } from '../../data/trainer';
import { createFpsMeter } from '../../debug/fpsMeter';
import { buildGlowDisc } from '../menu/art/glow';
import { cached, ensureTexture } from '../menu/canvasTexture';
import { prefersReducedMotion } from '../platform';
import { loadBindings } from '../bindingsStore';
import { fadeToScene } from '../sceneTransition';
import { buildRoomCanvas } from '../play/art/roomArt';
import { ARM_CENTER, ARM_SIZE, renderBag, renderMannequin, renderTrainerArm, type ArmView } from '../play/art/propsArt';
import { SPRITE } from '../play/art/adrianTopDown';
import { adrianBuilder, adrianFrame, ATLAS_TEXTURE, ensureAtlasTexture } from '../play/atlasStore';
import { FxLayer } from '../play/fx';
import { InputReader } from '../play/inputReader';
import { animFor } from '../play/playerAnim';
import { PixelLabel, textImage, type LabelLine } from '../play/textLabel';

const HUD_DEPTH = 10000;
/** Mantener ESC este tiempo (ms) vuelve al menú: una pulsación suelta no hace nada. */
const EXIT_HOLD_MS = 700;

/**
 * Prototipo 0.1 - Sala de pruebas: una habitación normal vista desde arriba para probar a Adrián: andar, correr, golpes rápidos
 * en combo, golpe fuerte, bloqueo con parry y esquiva. Hay un saco, un maniquí y un brazo de entrenamiento (una máquina con un
 * patrón fijo, NO un enemigo) para probar los golpes y las defensas. Toda la lógica vive en src/core (PlaySim) y los valores de
 * "game feel" en src/data; esta escena solo lee los controles, avanza la simulación a 60 pasos por segundo y la dibuja.
 */
export class TestRoomScene extends Phaser.Scene {
  private sim!: PlaySim;
  private stepper = new FixedStepper();
  private reader!: InputReader;
  private fx!: FxLayer;
  private ready = false;
  private busy = false;
  private debug = false;
  private exitHeld = 0;

  private player!: Phaser.GameObjects.Image;
  private dummyImgs: Array<{ img: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; kind: 'bag' | 'mannequin' }> = [];
  private armCanvas!: PixelCanvas;
  private armTex!: Phaser.Textures.CanvasTexture;
  private armImg!: Phaser.GameObjects.Image;
  private armKey = '';
  private statsLabel!: PixelLabel;
  private debugLabel!: PixelLabel;
  private debugGfx!: Phaser.GameObjects.Graphics;
  private loadBar!: Phaser.GameObjects.Rectangle;
  private loadText!: Phaser.GameObjects.Image;
  private exitBar!: Phaser.GameObjects.Rectangle;
  private cam = { x: 0, y: 0 };
  private dustTimer = 0;
  private ghostTimer = 0;
  private slashedFor = '';
  private bindings!: Bindings;
  private lastDeniedAt = 0;

  constructor() {
    super('TestRoomScene');
  }

  init(): void {
    this.ready = false;
    this.busy = false;
    this.debug = false;
    this.exitHeld = 0;
    this.dummyImgs = [];
    this.armKey = '';
    this.slashedFor = '';
    this.lastDeniedAt = 0;
    this.stepper = new FixedStepper();
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor(0x05020d);
    cam.fadeIn(250, 0, 0, 0);
    createFpsMeter(this);

    const room = parseRoom(TEST_ROOM, SOLID_CHARS, SPAWN_CHARS);
    this.sim = new PlaySim(room);
    this.bindings = loadBindings(); // los controles que el jugador dejó en Ajustes > Controles
    this.reader = new InputReader(
      {
        onToggleDebug: () => (this.debug = !this.debug),
        onReset: () => this.resetRoom(),
        onToggleTrainer: () => this.toggleTrainer()
      },
      this.bindings
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.reader.destroy());

    // pantalla de preparación mientras se pinta a Adrián (casi siempre ya está listo: el menú lo prepara)
    this.loadText = textImage(this, 'PREPARANDO LA SALA', PAL.cyan).setPosition(BASE_WIDTH / 2, BASE_HEIGHT / 2 - 10).setDepth(HUD_DEPTH);
    this.loadBar = this.add.rectangle(BASE_WIDTH / 2 - 60, BASE_HEIGHT / 2 + 4, 0, 3, PAL.magenta).setOrigin(0, 0).setDepth(HUD_DEPTH);
    if (adrianBuilder().done) this.buildWorld();
  }

  // ---------------------------------------------------------------- montaje del mundo

  private buildWorld(): void {
    this.loadBar.destroy();
    this.loadText.destroy();
    ensureAtlasTexture(this);
    const room = this.sim.room;
    const grid = room.grid;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, grid.pixelWidth, grid.pixelHeight);

    ensureTexture(this, 'play-room', () => cached('play-room-canvas', () => buildRoomCanvas(room)));
    this.add.image(0, 0, 'play-room').setOrigin(0, 0).setDepth(0);

    // luces del techo: charcos de luz aditivos sobre el suelo
    ROOM_LIGHTS.forEach((l, i) => {
      ensureTexture(this, `play-glow-${i}`, () => buildGlowDisc(l.radius, l.color, 10, l.alpha * 0.8));
      this.add
        .image((l.tx) * TILE_SIZE, (l.ty) * TILE_SIZE, `play-glow-${i}`)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(9000);
    });

    // objetos de la sala
    ensureTexture(this, 'play-bag', renderBag);
    ensureTexture(this, 'play-mannequin', renderMannequin);
    ensureTexture(this, 'play-shadow', () => {
      const c = new PixelCanvas(24, 14);
      c.fillEllipse(12, 7, 10, 5, 0x05020d, 0.4);
      return c;
    });
    for (const d of this.sim.dummies) {
      const kind = d.id.startsWith('bag') ? 'bag' : 'mannequin';
      const shadow = this.add.image(d.home.x + 2, d.home.y + 4, 'play-shadow').setDepth(1);
      const img = this.add.image(d.x, d.y, kind === 'bag' ? 'play-bag' : 'play-mannequin');
      this.dummyImgs.push({ img, shadow, kind });
    }
    if (this.sim.trainer) {
      this.armCanvas = new PixelCanvas(ARM_SIZE, ARM_SIZE);
      this.armTex = this.textures.createCanvas('play-arm', ARM_SIZE, ARM_SIZE) as Phaser.Textures.CanvasTexture;
      this.armImg = this.add.image(this.sim.trainer.post.x, this.sim.trainer.post.y, 'play-arm').setDepth(this.sim.trainer.post.y + 6);
      this.drawArm(true);
    }

    // el jugador
    const p = this.sim.player;
    this.player = this.add.image(p.x, p.y, ATLAS_TEXTURE, adrianFrame(this, 'idle', 0, p.facing));
    this.cam.x = p.x;
    this.cam.y = p.y;

    this.fx = new FxLayer(this);
    this.buildHud();

    // viñeta fija a la pantalla: oscurece los bordes
    ensureTexture(this, 'play-vignette', () => {
      const c = new PixelCanvas(BASE_WIDTH, BASE_HEIGHT);
      for (let y = 0; y < BASE_HEIGHT; y++) {
        for (let x = 0; x < BASE_WIDTH; x++) {
          const dx = (x - BASE_WIDTH / 2) / (BASE_WIDTH / 2);
          const dy = (y - BASE_HEIGHT / 2) / (BASE_HEIGHT / 2);
          const d = Math.sqrt(dx * dx * 0.7 + dy * dy);
          const a = Math.pow(Math.max(0, d - 0.6) / 0.7, 1.6) * 0.6;
          if (a > 0.01) c.setPixel(x, y, 0x05020d, Math.min(0.6, a));
        }
      }
      return c;
    });
    this.add.image(0, 0, 'play-vignette').setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH - 10);
    this.debugGfx = this.add.graphics().setDepth(HUD_DEPTH - 5);

    this.ready = true;
  }

  private buildHud(): void {
    this.statsLabel = new PixelLabel(this, 'play-stats', 140, 84, { color: 0x05020d, alpha: 0.55 });
    this.statsLabel.image.setPosition(4, 4).setScrollFactor(0).setDepth(HUD_DEPTH);
    this.debugLabel = new PixelLabel(this, 'play-debug', 150, 66, { color: 0x05020d, alpha: 0.55 });
    this.debugLabel.image.setPosition(BASE_WIDTH - 154, 4).setScrollFactor(0).setDepth(HUD_DEPTH).setVisible(false);

    const b = this.bindings;
    // nombre de la primera tecla/botón de ratón de cada acción ('?' si la dejó sin asignar)
    const k = (a: keyof typeof b): string => keyLabel(b[a].keys[0] ?? '?');
    const hints = new PixelLabel(this, 'play-hints', BASE_WIDTH - 8, 33, { color: 0x05020d, alpha: 0.5 }, 9);
    hints.image.setPosition(4, BASE_HEIGHT - 37).setScrollFactor(0).setDepth(HUD_DEPTH);
    hints.setLines([
      { text: `${k('up')}${k('left')}${k('down')}${k('right')} MOVER   ${k('run')} CORRER   ${k('dodge')} ESQUIVAR   ${k('interact')} INTERACTUAR`, color: 0xcfc8f0 },
      { text: `${k('light')} GOLPE NORMAL   ${k('heavy')} GOLPE FUERTE   ${k('guard')} BLOQUEAR / PARRY`, color: 0xcfc8f0 },
      { text: `R REINICIAR   T BRAZO   F1 DEBUG   MANTEN ESC PARA SALIR`, color: 0x8a82c0 }
    ]);
    this.exitBar = this.add.rectangle(4, BASE_HEIGHT - 40, 0, 2, PAL.cyan).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH);
  }

  // ---------------------------------------------------------------- bucle

  update(_time: number, delta: number): void {
    if (this.busy) return;
    if (!this.ready) {
      const b = adrianBuilder();
      b.step(10);
      this.loadBar.width = Math.floor(b.progress * 120);
      if (b.done) this.buildWorld();
      return;
    }

    this.reader.poll();
    this.handleExit(delta);

    const steps = this.stepper.advance(delta);
    for (let i = 0; i < steps; i++) {
      this.sim.step(this.reader.state.consumeStep());
      this.afterStep();
    }
    this.render(delta);
  }

  private handleExit(delta: number): void {
    this.exitHeld = this.reader.escHeld ? this.exitHeld + delta : 0;
    this.exitBar.width = Math.min(1, this.exitHeld / EXIT_HOLD_MS) * 150;
    if (this.exitHeld >= EXIT_HOLD_MS) {
      this.busy = true;
      fadeToScene(this, 'MenuScene');
    }
  }

  private resetRoom(): void {
    if (!this.ready) return;
    this.sim.reset();
    this.fx.clear();
    this.fx.popup(this.sim.player.x, this.sim.player.y - 26, 'SALA REINICIADA', PAL.cyan);
  }

  private toggleTrainer(): void {
    if (!this.ready) return;
    const on = this.sim.toggleTrainer();
    const t = this.sim.trainer;
    if (t) this.fx.popup(t.post.x, t.post.y - 30, on ? 'BRAZO ACTIVADO' : 'BRAZO APAGADO', on ? 0x4fffc0 : 0x9a92e0);
  }

  // ---------------------------------------------------------------- reacciones a lo que pasa en la simulación

  private afterStep(): void {
    const p = this.sim.player;
    const events = this.sim.events.splice(0);
    for (const e of events) this.onEvent(e);

    // estela del golpe: aparece cuando empieza el momento de pegar
    const hb = p.activeHitbox();
    if (hb && p.attack && this.slashedFor !== `${p.attack}:${this.sim.steps - p.attackFrame}`) {
      this.slashedFor = `${p.attack}:${this.sim.steps - p.attackFrame}`;
      this.fx.slash(p.x + p.facingVec.x * 6, p.y + p.facingVec.y * 6, p.facingAngle, p.attack);
    }

    // polvo al correr y fantasmas al esquivar
    if (p.mode === 'free' && p.speed > PLAYER.runAbove && ++this.dustTimer % 7 === 0) this.fx.dust(p.x - p.facingVec.x * 6, p.y + 6);
    if (p.mode === 'dodge' && ++this.ghostTimer % 2 === 0) this.fx.ghost(p.x, p.y, ATLAS_TEXTURE, this.player.frame.name);
  }

  private shake(intensity: number): void {
    if (prefersReducedMotion() || intensity <= 0) return;
    this.cameras.main.shake(90, 0.0016 * intensity);
  }

  private onEvent(e: SimEvent): void {
    const p = this.sim.player;
    switch (e.type) {
      case 'hit': {
        this.fx.spark(e.pos.x, e.pos.y, e.counter ? 'counter' : 'white');
        this.fx.popup(e.pos.x, e.pos.y - 12, e.counter ? `CONTRAATAQUE -${Math.round(e.damage)}` : `-${Math.round(e.damage)}`, e.counter ? 0xffa23a : 0xffe9a8);
        if (e.combo >= 2) this.fx.popup(p.x, p.y - 28, `COMBO x${e.combo}`, PAL.cyan, 1, 700);
        this.shake(ATTACKS[e.attack].shake * (e.counter ? 1.6 : 1));
        break;
      }
      case 'incoming': {
        if (e.outcome === 'parried') {
          this.fx.parryRing(p.x + p.facingVec.x * 8, p.y + p.facingVec.y * 8);
          this.fx.popup(p.x, p.y - 26, 'PARADA PERFECTA', PAL.cyan, 1, 1000);
          if (!prefersReducedMotion()) this.cameras.main.flash(90, 160, 240, 255, false);
          this.shake(1.2);
        } else if (e.outcome === 'blocked') {
          this.fx.spark(p.x + p.facingVec.x * 9, p.y + p.facingVec.y * 9, 'block');
          this.fx.popup(p.x, p.y - 26, 'BLOQUEADO', 0x9ad0ff);
          this.shake(0.8);
        } else if (e.outcome === 'dodged') {
          this.fx.popup(p.x, p.y - 26, 'ESQUIVADO', 0x4fffc0);
        } else if (e.outcome === 'hit') {
          this.fx.spark(p.x, p.y, 'counter');
          this.fx.popup(p.x, p.y - 26, `-${Math.round(e.damage)}`, 0xff5a7a, 1, 900);
          if (!prefersReducedMotion()) this.cameras.main.flash(70, 255, 60, 90, false);
          this.shake(2.2);
        }
        break;
      }
      case 'dodge-start':
        this.fx.dust(p.x, p.y + 6);
        break;
      case 'cooldown-denied': {
        // aviso de "aún en espera" (como mucho uno cada medio segundo, para que aporrear el botón no llene la pantalla)
        const now = this.time.now;
        if (now - this.lastDeniedAt < 500) break;
        this.lastDeniedAt = now;
        const what = e.action === 'dodge' ? 'ESQUIVA' : 'GOLPE FUERTE';
        this.fx.popup(p.x, p.y - 26, `${what} EN ESPERA ${(e.remaining / 60).toFixed(1)}S`, 0xffd36b, 1, 700);
        break;
      }
      case 'trainer-telegraph': {
        const t = this.sim.trainer;
        if (t) this.fx.popup(t.post.x, t.post.y - 22, e.label, 0xffd36b, 1, 700);
        break;
      }
      case 'trainer-stunned': {
        const t = this.sim.trainer;
        if (t) this.fx.popup(t.post.x, t.post.y - 22, 'ATURDIDO', 0x4fffc0, 1, 1100);
        break;
      }
      default:
        break;
    }
  }

  // ---------------------------------------------------------------- dibujo

  private render(delta: number): void {
    const a = this.stepper.alpha;
    const p = this.sim.player;
    const px = p.prevX + (p.x - p.prevX) * a;
    const py = p.prevY + (p.y - p.prevY) * a;

    // Adrián
    const ref = animFor(p);
    this.player.setFrame(adrianFrame(this, ref.anim, ref.index, p.facing));
    this.player.setPosition(Math.round(px), Math.round(py)).setDepth(py);
    this.player.clearTint();

    // objetos
    this.sim.dummies.forEach((d, i) => {
      const v = this.dummyImgs[i];
      if (!v) return;
      v.img.setPosition(Math.round(d.x), Math.round(d.y)).setDepth(d.home.y);
      if (d.flash > 0) v.img.setTintFill(0xffffff);
      else v.img.clearTint();
    });
    if (this.sim.trainer) this.drawArm(false);

    // cámara: sigue al jugador con suavizado y se adelanta un poco hacia donde mira
    const k = 1 - Math.pow(1 - CAMERA.follow, delta / STEP_MS);
    const tx = px + p.facingVec.x * CAMERA.lookAhead;
    const ty = py + p.facingVec.y * CAMERA.lookAhead;
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
    const grid = this.sim.room.grid;
    const sx = Math.min(Math.max(this.cam.x - BASE_WIDTH / 2, 0), Math.max(0, grid.pixelWidth - BASE_WIDTH));
    const sy = Math.min(Math.max(this.cam.y - BASE_HEIGHT / 2, 0), Math.max(0, grid.pixelHeight - BASE_HEIGHT));
    this.cameras.main.setScroll(Math.round(sx), Math.round(sy));

    this.fx.update(delta);
    this.updateHud();
    this.drawDebug(px, py);
  }

  private drawArm(force: boolean): void {
    const t = this.sim.trainer;
    if (!t) return;
    const view: ArmView = { state: t.state, aim: t.aim, progress: t.telegraphProgress, timer: t.timer, flash: t.flash, enabled: t.enabled, activation: TRAINER.activationRadius };
    const key = `${t.state}|${Math.round(t.aim * 60)}|${t.state === 'dormant' ? 0 : t.timer}|${t.flash}|${t.enabled ? 1 : 0}`;
    if (!force && key === this.armKey) return;
    this.armKey = key;
    renderTrainerArm(this.armCanvas, view);
    const ctx = this.armTex.getContext();
    ctx.clearRect(0, 0, ARM_SIZE, ARM_SIZE);
    const data = ctx.createImageData(ARM_SIZE, ARM_SIZE);
    data.data.set(this.armCanvas.data);
    ctx.putImageData(data, 0, 0);
    this.armTex.refresh();
    this.armImg.setPosition(t.post.x, t.post.y).setOrigin(0.5, 0.5);
    void ARM_CENTER;
  }

  private updateHud(): void {
    const s = this.sim.player.stats;
    const p = this.sim.player;
    const t = this.sim.trainer;
    const lines: LabelLine[] = [
      { text: p.hitCombo > 1 ? `COMBO x${p.hitCombo}` : 'COMBO -', color: p.hitCombo > 1 ? PAL.cyan : 0x8a82c0 },
      { text: `GOLPES ${s.hits}  DANO ${s.damageDealt}`, color: 0xffe9a8 },
      { text: `PARADAS ${s.parries}  BLOQUEOS ${s.blocks}`, color: 0x9ad0ff },
      { text: `ESQUIVAS ${s.dodges}`, color: 0x4fffc0 },
      { text: p.dodgeCooldown > 0 ? `ESQUIVA EN ESPERA ${(p.dodgeCooldown / 60).toFixed(1)}S` : 'ESQUIVA LISTA', color: p.dodgeCooldown > 0 ? 0xffd36b : 0x4fffc0 },
      { text: p.heavyCooldown > 0 ? `FUERTE EN ESPERA ${(p.heavyCooldown / 60).toFixed(1)}S` : 'FUERTE LISTO', color: p.heavyCooldown > 0 ? 0xffd36b : 0x4fffc0 },
      { text: `RECIBIDOS ${s.hurts}  -${s.damageTaken}`, color: 0xff7a96 },
      { text: t ? `BRAZO ${t.enabled ? 'ACTIVO' : 'APAGADO'} - T` : 'SIN BRAZO', color: 0xcfc8f0 }
    ];
    this.statsLabel.setLines(lines);
    this.debugLabel.image.setVisible(this.debug);
    if (this.debug) {
      const speed = Math.round(p.speed);
      this.debugLabel.setLines([
        { text: `FPS ${Math.round(this.game.loop.actualFps)}  PASOS ${this.sim.steps}`, color: 0x4fffc0 },
        { text: `ESTADO ${p.mode.toUpperCase()}${p.attack ? ' ' + p.attack.toUpperCase() : ''}`, color: 0xffffff },
        { text: `FOTOGRAMA ${p.mode === 'attack' ? p.attackFrame : p.mode === 'guard' ? p.guardFrame : p.mode === 'dodge' ? p.dodgeFrame : 0}`, color: 0xcfc8f0 },
        { text: `VEL ${speed}  DIR ${p.facing}`, color: 0xcfc8f0 },
        { text: `POS ${Math.round(p.x)},${Math.round(p.y)}`, color: 0xcfc8f0 },
        { text: `${p.inParryWindow ? 'VENTANA PARRY ' : ''}${p.invulnerable ? 'INVULNERABLE' : ''}${p.counterTimer > 0 ? ' CONTRA ' + p.counterTimer : ''}`, color: PAL.cyan }
      ]);
    }
  }

  /** Cajas de golpe, cuerpos y alcances (F1): para ver en pantalla lo que cuenta la lógica. */
  private drawDebug(px: number, py: number): void {
    const g = this.debugGfx;
    g.clear();
    if (!this.debug) return;
    const p = this.sim.player;
    g.lineStyle(1, 0x4fffc0, 0.9).strokeCircle(px, py, PLAYER.radius);
    g.lineStyle(1, 0x4aa8ff, 0.8).strokeCircle(px, py, PLAYER.hurtRadius);
    if (p.inParryWindow) g.lineStyle(1, 0x19f3ff, 1).strokeCircle(px, py, 13);
    if (p.invulnerable) g.lineStyle(1, 0xffffff, 0.8).strokeCircle(px, py, 10);
    const hb = p.activeHitbox();
    if (hb) g.lineStyle(1, 0xff3b5c, 1).strokeCircle(hb.x, hb.y, hb.r);
    for (const d of this.sim.dummies) g.lineStyle(1, 0xffd36b, 0.8).strokeCircle(d.x, d.y, d.data.radius);
    const t = this.sim.trainer;
    if (t) {
      g.lineStyle(1, 0xffd36b, 0.5).strokeCircle(t.post.x, t.post.y, TRAINER.activationRadius);
      const s = t.strikeShape();
      if (s) g.lineStyle(1, 0xff3b5c, 1).strokeCircle(s.b.x, s.b.y, s.r).lineBetween(s.a.x, s.a.y, s.b.x, s.b.y);
    }
    void SPRITE;
  }
}
