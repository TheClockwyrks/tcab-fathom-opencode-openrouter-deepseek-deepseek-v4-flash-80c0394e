import { COLS, ROWS } from './constants';

export const T_WALL = 0;
export const T_OPEN = 1;
export const T_DEN = 2;
export const T_GATE = 3;

export const FORAGER_SPAWN_COL = 17;
export const FORAGER_SPAWN_ROW = 15;
export const WRAP_ROW = 12;

function sym(c: number): number { return COLS - 1 - c; }

export function buildMaze(): number[][] {
  const g: number[][] = Array.from({length: ROWS}, () => Array(COLS).fill(T_WALL));

  function set(r: number, c: number, v: number) {
    g[r][c] = v;
    g[r][sym(c)] = v;
  }

  // Den
  for (let r = 7; r <= 9; r++)
    for (let c = 15; c <= 20; c++)
      g[r][c] = T_DEN;
  g[7][17] = T_GATE;
  g[7][18] = T_GATE;

  // Main horizontal corridors
  for (let c = 1; c < COLS-1; c++) {
    g[1][c] = T_OPEN;
    g[3][c] = T_OPEN;
    g[5][c] = T_OPEN;
    g[11][c] = T_OPEN;
    g[13][c] = T_OPEN;
    g[15][c] = T_OPEN;
  }

  // Rows around den
  for (let c = 1; c < COLS-1; c++) {
    if (c < 15 || c > 20) {
      g[6][c] = T_OPEN;
      g[10][c] = T_OPEN;
    }
  }
  // Connect den to corridors
  for (let c = 15; c <= 20; c++) {
    g[6][c] = T_OPEN;
    g[10][c] = T_OPEN;
  }

  // Vertical corridors - left side
  for (let c = 1; c <= 15; c++) {
    for (let r = 1; r <= 5; r++) {
      g[r][c] = T_OPEN;
    }
  }
  for (let c = 1; c <= 15; c++) {
    for (let r = 11; r <= 16; r++) {
      g[r][c] = T_OPEN;
    }
  }

  // Right side - mirror symmetry
  for (let c = 20; c < COLS-1; c++) {
    for (let r = 1; r <= 5; r++) {
      g[r][c] = T_OPEN;
    }
  }
  for (let c = 20; c < COLS-1; c++) {
    for (let r = 11; r <= 16; r++) {
      g[r][c] = T_OPEN;
    }
  }

  // Extra vertical connections for loop density
  for (let r = 2; r <= 5; r++) {
    for (let c = 3; c <= 13; c += 2) {
      g[r][c] = T_OPEN;
    }
  }
  for (let r = 11; r <= 14; r++) {
    for (let c = 3; c <= 13; c += 2) {
      g[r][c] = T_OPEN;
    }
  }

  // Wrap tunnel
  g[WRAP_ROW][0] = T_OPEN;
  g[WRAP_ROW][COLS-1] = T_OPEN;
  g[WRAP_ROW][1] = T_OPEN;
  g[WRAP_ROW][COLS-2] = T_OPEN;

  // Remove dead ends
  for (let pass = 0; pass < 10; pass++) {
    let changed = false;
    for (let r = 1; r < ROWS-1; r++) {
      for (let c = 1; c < COLS-1; c++) {
        if (g[r][c] !== T_OPEN) continue;
        if (r >= 7 && r <= 9 && c >= 15 && c <= 20) continue;
        let n = 0;
        for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
          const nr = r + dr;
          let nc = c + dc;
          if (nc < 0) nc = COLS - 1;
          else if (nc >= COLS) nc = 0;
          if (nr >= 0 && nr < ROWS && g[nr][nc] !== T_WALL) n++;
        }
        if (n <= 1) {
          g[r][c] = T_WALL;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  return g;
}

export function autotile(grid: number[][]): number[][] {
  const t: number[][] = [];
  for (let r = 0; r < ROWS; r++) {
    t[r] = [];
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === T_DEN) { t[r][c] = 16; continue; }
      if (grid[r][c] === T_GATE) { t[r][c] = 18; continue; }
      if (grid[r][c] === T_OPEN) { t[r][c] = 16; continue; }
      let bits = 0;
      if (r>0 && grid[r-1][c]===T_WALL) bits |= 1;
      if (c<COLS-1 && grid[r][c+1]===T_WALL) bits |= 2;
      if (r<ROWS-1 && grid[r+1][c]===T_WALL) bits |= 4;
      if (c>0 && grid[r][c-1]===T_WALL) bits |= 8;
      t[r][c] = bits;
    }
  }
  return t;
}

export function isOpen_t(g: number[][], r: number, c: number): boolean {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  return g[r][c] !== T_WALL;
}

export function isWalkable_t(g: number[][], r: number, c: number, pred: boolean): boolean {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  const v = g[r][c];
  if (v === T_OPEN) return true;
  if (v === T_GATE) return pred;
  if (v === T_DEN) return pred;
  return false;
}

export function wrapCol(c: number): number {
  if (c < 0) return COLS - 1;
  if (c >= COLS) return 0;
  return c;
}

export function floodFillOpen(g: number[][], sr: number, sc: number, range: number, pred: boolean = false): Set<string> {
  const vis = new Set<string>();
  const q: [number,number,number][] = [[sr,sc,0]];
  while (q.length) {
    const [r,c,d] = q.shift()!;
    const k = `${r},${c}`;
    if (vis.has(k)) continue;
    vis.add(k);
    if (d >= range) continue;
    for (const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      let nc = c + dc;
      if (nc < 0) nc = COLS - 1;
      else if (nc >= COLS) nc = 0;
      const nr = r + dr;
      if (nr < 0 || nr >= ROWS) continue;
      if (isWalkable_t(g, nr, nc, pred)) {
        q.push([nr, nc, d + 1]);
      }
    }
  }
  return vis;
}

export function gridDist(r1: number, c1: number, r2: number, c2: number): number {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2);
}

export function tileCenter(c: number, r: number): [number, number] {
  return [64 + c * 32 + 16, 80 + r * 32 + 16];
}

export function posToTileC(px: number): number {
  return Math.floor((px - 64) / 32);
}

export function posToTileR(py: number): number {
  return Math.floor((py - 80) / 32);
}

export type MazeData = { grid: number[][]; tiles: number[][] };