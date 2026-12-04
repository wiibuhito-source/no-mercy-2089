// Mapa de tiles: sólidos (paredes, muebles) y libres. Lógica pura. Los mapas se escriben como texto en `data/` (un carácter = un tile).
import { TILE_SIZE } from '../../data/world';
import type { Vec2 } from '../math/vec2';

export class TileGrid {
  constructor(
    readonly width: number,
    readonly height: number,
    private readonly solid: readonly boolean[],
    readonly tileSize = TILE_SIZE
  ) {
    if (solid.length !== width * height) throw new Error('TileGrid: el tamaño de los datos no coincide');
  }

  get pixelWidth(): number {
    return this.width * this.tileSize;
  }

  get pixelHeight(): number {
    return this.height * this.tileSize;
  }

  /** Fuera del mapa cuenta como pared: nadie se sale. */
  isSolid(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) return true;
    return this.solid[ty * this.width + tx] ?? true;
  }

  isSolidAtPx(x: number, y: number): boolean {
    return this.isSolid(Math.floor(x / this.tileSize), Math.floor(y / this.tileSize));
  }
}

export interface ParsedRoom {
  readonly grid: TileGrid;
  /** Los caracteres tal cual, por si el dibujo del suelo/paredes los necesita. */
  readonly rows: readonly string[];
  /** Centro (en px) de cada tile marcado con una letra de aparición (jugador, saco, maniquí...). */
  readonly spawns: Readonly<Record<string, Vec2[]>>;
}

/**
 * Lee un mapa escrito en texto. `solidChars` = caracteres que bloquean el paso. `spawnChars` = marcas de aparición
 * (esos tiles son suelo libre, o sólidos si su letra también está en `solidChars`).
 */
export function parseRoom(rows: readonly string[], solidChars: string, spawnChars: string): ParsedRoom {
  if (rows.length === 0) throw new Error('parseRoom: mapa vacío');
  const width = rows[0]?.length ?? 0;
  const solid: boolean[] = [];
  const spawns: Record<string, Vec2[]> = {};
  rows.forEach((row, ty) => {
    if (row.length !== width) throw new Error(`parseRoom: la fila ${ty} mide ${row.length} y debería medir ${width}`);
    for (let tx = 0; tx < width; tx++) {
      const ch = row[tx] ?? '#';
      solid.push(solidChars.includes(ch));
      if (spawnChars.includes(ch)) (spawns[ch] ??= []).push({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE });
    }
  });
  return { grid: new TileGrid(width, rows.length, solid), rows, spawns };
}

/** ¿Se puede llegar de un tile a otro andando? (búsqueda por inundación, sin diagonales). Sirve para comprobar que ningún objeto queda encerrado. */
export function reachableTiles(grid: TileGrid, startTx: number, startTy: number): Set<number> {
  const seen = new Set<number>();
  if (grid.isSolid(startTx, startTy)) return seen;
  const stack: Array<[number, number]> = [[startTx, startTy]];
  seen.add(startTy * grid.width + startTx);
  while (stack.length > 0) {
    const [x, y] = stack.pop() as [number, number];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const key = ny * grid.width + nx;
      if (grid.isSolid(nx, ny) || seen.has(key)) continue;
      seen.add(key);
      stack.push([nx, ny]);
    }
  }
  return seen;
}
