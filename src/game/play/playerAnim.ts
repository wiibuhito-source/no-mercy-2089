// Qué fotograma enseñar según lo que hace el jugador (la lógica manda y el dibujo la sigue). Sin Phaser: se prueba con tests.
import { PLAYER } from '../../data/player';
import type { PlayerSim } from '../../core/player/playerSim';
import { ANIMS, type AnimId } from './art/adrianAnims';

export interface AnimRef {
  readonly anim: AnimId;
  readonly index: number;
}

const clampIndex = (anim: AnimId, i: number): number => Math.max(0, Math.min(ANIMS[anim].frames - 1, Math.floor(i)));

export function animFor(p: PlayerSim): AnimRef {
  switch (p.mode) {
    case 'attack': {
      const anim = p.attack ?? 'light1';
      return { anim, index: clampIndex(anim, p.attackFrame) };
    }
    case 'guard': {
      const f = p.guardFrame;
      return { anim: 'guard', index: f < 3 ? clampIndex('guard', f) : clampIndex('guard', 3 + (Math.floor((f - 3) / 4) % 3)) };
    }
    case 'parry':
      return { anim: 'parry', index: clampIndex('parry', p.parryFrame) };
    case 'dodge':
      return { anim: 'dodge', index: clampIndex('dodge', p.dodgeFrame) };
    case 'hurt':
      return { anim: 'hurt', index: clampIndex('hurt', (p.hurtFrame * ANIMS.hurt.frames) / PLAYER.hurt.frames) };
    case 'free':
      break;
  }
  if (p.speed < PLAYER.idleBelow) return { anim: 'idle', index: Math.floor(p.idleTime * 4.5) % ANIMS.idle.frames };
  const anim: AnimId = p.speed > PLAYER.runAbove ? 'run' : 'walk';
  return { anim, index: Math.floor(p.stridePhase * ANIMS[anim].frames) % ANIMS[anim].frames };
}
