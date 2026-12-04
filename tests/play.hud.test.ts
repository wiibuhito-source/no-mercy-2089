import { describe, expect, it } from 'vitest';
import { renderText, safeText } from '../src/core/pixelText';
import { ATTACKS } from '../src/data/attacks';
import { DEFAULT_BINDINGS } from '../src/data/controls';

describe('textos de la pantalla (HUD)', () => {
  it('un texto con símbolos que la fuente no tiene no rompe el juego: se limpia antes de pintarlo', () => {
    expect(safeText('Brazo activo (T)')).toBe('BRAZO ACTIVO T');
    expect(safeText('combo x3 - 100%')).toBe('COMBO X3 - 100');
    expect(() => renderText(safeText('¡hola! (prueba) {ok} ñandú'), { color: 0xffffff })).not.toThrow();
  });
  it('los nombres de ataques y las ayudas de controles se pueden dibujar con la fuente', () => {
    for (const a of Object.values(ATTACKS)) expect(safeText(a.label)).toBe(a.label);
    for (const k of ['WASD MOVER', 'SHIFT CORRER', 'CLIC IZQ GOLPE NORMAL', 'CLIC DER GOLPE FUERTE', 'F BLOQUEAR / PARRY', 'ESPACIO ESQUIVAR', 'ESQUIVA EN ESPERA 3.2S', 'FUERTE LISTO', 'GOLPE FUERTE EN ESPERA 1.5S', 'PULSA UNA TECLA O CLIC DEL RATON PARA GOLPE NORMAL', 'CLIC RUEDA', 'RATON ATRAS', 'CRUZ ARR', 'NO VEO NINGUN MANDO: CONECTALO Y PULSA UN BOTON', 'ESTABA EN BLOQUEAR / PARRY: INTERCAMBIADOS', 'R REINICIAR', 'T BRAZO', 'F1 DEBUG', 'MANTEN ESC PARA SALIR', 'PARADA PERFECTA', 'CONTRAATAQUE -12', 'SALA REINICIADA', 'BRAZO ACTIVADO', 'PREPARANDO LA SALA']) {
      expect(safeText(k)).toBe(k);
    }
  });
  it('todas las acciones por defecto tienen al menos una tecla (se pueden jugar solo con teclado)', () => {
    for (const b of Object.values(DEFAULT_BINDINGS)) expect(b.keys.length).toBeGreaterThan(0);
  });
});
