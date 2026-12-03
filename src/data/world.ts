// Medidas del mundo (datos, no código). Decisión del Prototipo 0.1: tile de 16 px (pendiente desde el 0.0).
// Con 16 px caben 30 tiles a lo ancho en la pantalla de 480x270 y Adrián ocupa más o menos un tile.
export const TILE_SIZE = 16;

/** Cámara del modo juego (suavizado por paso de lógica, 0 = no se mueve, 1 = pegada al jugador). */
export const CAMERA = {
  follow: 0.14,
  /** Cuánto se adelanta la cámara hacia donde mira (px). */
  lookAhead: 14
} as const;
