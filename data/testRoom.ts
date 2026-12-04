// Sala de pruebas del Prototipo 0.1: una habitación normal para ir probando movimiento y combate (datos, no código).
// Un carácter = un tile de 16 px. 34 x 20 tiles (544 x 320 px): más grande que la pantalla, así se prueba también la cámara.
//
//   #  pared                  .  suelo libre              S  aparición del jugador
//   c  caja (sólida)          T  mesa de trabajo (sólida)  B  saco de boxeo      M  maniquí
//   L  taquilla (sólida)      b  barril (sólido)           A  brazo de entrenamiento (su base es sólida)
//   P  columna (sólida)       r  alfombra (decoración)     D  puerta (en la pared de arriba, decorativa)
//   n  neumáticos (sólidos)   w  zona marcada del suelo (decoración de entrenamiento)
export const TEST_ROOM: readonly string[] = [
  '################DD################',
  '#LLLL....................ccc..bb.#',
  '#................................#',
  '#...rrrrrr.......................#',
  '#...rrrrrr..........P............#',
  '#...rrrrrr.......................#',
  '#................................#',
  '#........wwwwwwwwwwwww...........#',
  '#........w...........w.....A.....#',
  '#.....B..w.....S.....w...........#',
  '#........w...........w...........#',
  '#........w..M........w...........#',
  '#........wwwwwwwwwwwww...........#',
  '#................................#',
  '#.TTTT...........................#',
  '#................P...............#',
  '#..........................n.....#',
  '#c.c...........................nn#',
  '#................................#',
  '##################################'
];

/** Caracteres que bloquean el paso. */
export const SOLID_CHARS = '#cTLbPnAD';
/** Marcas de aparición (el jugador, el saco, el maniquí y la base del brazo). */
export const SPAWN_CHARS = 'SBMA';

/** Luces del techo de la sala (en tiles): se pintan como charcos de luz sobre el suelo. */
export const ROOM_LIGHTS: ReadonlyArray<{ readonly tx: number; readonly ty: number; readonly radius: number; readonly color: number; readonly alpha: number }> = [
  { tx: 15.5, ty: 9.5, radius: 120, color: 0xffcf8a, alpha: 0.2 },
  { tx: 6.5, ty: 9.5, radius: 70, color: 0xffcf8a, alpha: 0.14 },
  { tx: 27.5, ty: 8.5, radius: 80, color: 0x19f3ff, alpha: 0.16 },
  { tx: 17, ty: 1.5, radius: 70, color: 0xffd36b, alpha: 0.22 },
  { tx: 4, ty: 15, radius: 70, color: 0xff2bd6, alpha: 0.1 }
];

/** Texto del cartel de neón de la pared norte. */
export const ROOM_SIGN = 'SALA DE PRUEBAS';
