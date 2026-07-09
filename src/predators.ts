import { COLS, ROWS, DIR as D, DX, DY, OPPOSITE } from './constants';
import * as Maze from './maze';

export type PredState = 'den' | 'patrol' | 'hunt';

export interface Predator {
  x: number; y: number;
  dir: number; speed: number;
  state: PredState;
  name: string;
  color: string;
  denTimer: number;
  fixR: number; fixC: number;
  huntTimer: number;
  tellTimer: number;
  timer: number;
  releaseTime: number;
  vel: number;
  patrolSpeed: number;
  huntSpeed: number;
  lingerTime: number;
  blindTimer: number;
  animTimer: number;
  animFrame: number;
  prevDir: number;
}

export function createLure(): Predator {
  return basePred('lure', '#ffd166', 0, 116, 116, 2);
}
export function createListener(): Predator {
  return basePred('listener', '#c46bff', 5, 120, 184, 5);
}
export function createFlarefish(): Predator {
  return basePred('flarefish', '#ff7a59', 10, 116, 116, 4);
}

function basePred(name: string, color: string, release: number, ps: number, hs: number, linger: number): Predator {
  const [cx, cy] = Maze.tileCenter(17, 8);
  return {
    x: cx, y: cy, dir: D.S, speed: ps, state: 'den',
    name, color, denTimer: 0, fixR: 0, fixC: 0, huntTimer: 0,
    tellTimer: 0, timer: 0, releaseTime: release,
    vel: ps, patrolSpeed: ps, huntSpeed: hs, lingerTime: linger,
    blindTimer: 0, animTimer: 0, animFrame: 0, prevDir: D.S,
  };
}

export function updatePred(p: Predator, dt: number, grid: number[][], fr: number, fc: number, fx: number, fy: number, g: number, depth: number) {
  const scale = Math.min(1 + 0.08 * (depth - 1), 1.40);
  const ps = p.patrolSpeed * scale;
  const hs = p.huntSpeed * scale;

  p.animTimer += dt;
  if (p.animTimer > 0.15) { p.animTimer = 0; p.animFrame = p.animFrame ? 0 : 1; }

  if (p.state === 'den') {
    p.denTimer += dt;
    if (p.denTimer >= p.releaseTime) {
      p.state = 'patrol';
      const [gx, gy] = Maze.tileCenter(18, 7);
      p.x = gx; p.y = gy; p.dir = D.S;
    }
    return;
  }

  p.tellTimer += dt;

  if (p.blindTimer > 0) { p.blindTimer -= dt; }

  if (p.state === 'hunt') {
    p.huntTimer -= dt;
    if (p.huntTimer <= 0 || p.blindTimer > 0) {
      p.state = 'patrol';
      p.speed = ps;
      p.vel = ps;
    }
  }

  if (p.state === 'patrol') {
    p.speed = ps;
    p.vel = ps;
    wander(p, dt, grid, ps);

    if (p.name === 'lure' && p.blindTimer <= 0) {
      const detectR = (128 + 192 * g) / 32;
      const dist = distTile(fr, fc, p);
      if (dist <= detectR && los(grid, p.x, p.y, fx, fy)) {
        enterHunt(p, fr, fc);
      }
    }
  } else if (p.state === 'hunt') {
    if (p.name === 'listener') {
      if (p.vel < hs) p.vel = Math.min(p.vel + 50 * dt, hs);
      p.speed = p.vel;
      if (atCenter(p) && p.vel > 130) {
        const cr = Maze.posToTileR(p.y);
        const cc = Maze.posToTileC(p.x);
        const best = greedyDir(p, grid, fr, fc, p.dir);
        if (best !== p.dir) {
          p.vel = Math.max(80, p.vel - 150 * dt);
        }
      }
      huntMove(p, dt, grid, fr, fc, p.speed);
    } else {
      p.speed = hs;
      huntMove(p, dt, grid, fr, fc, p.speed);
    }
  }
}

function distTile(r: number, c: number, p: Predator): number {
  const pr = Maze.posToTileR(p.y);
  const pc = Maze.posToTileC(p.x);
  return Math.abs(r - pr) + Math.abs(c - pc);
}

function atCenter(p: Predator): boolean {
  const r = Maze.posToTileR(p.y);
  const c = Maze.posToTileC(p.x);
  const [cx, cy] = Maze.tileCenter(c, r);
  return Math.abs(p.x - cx) < 1 && Math.abs(p.y - cy) < 1;
}

function wander(p: Predator, dt: number, grid: number[][], speed: number) {
  const r = Maze.posToTileR(p.y);
  const c = Maze.posToTileC(p.x);
  const [cx, cy] = Maze.tileCenter(c, r);
  if (Math.abs(p.x - cx) < 1 && Math.abs(p.y - cy) < 1) {
    const rev = OPPOSITE[p.dir];
    const opts: number[] = [];
    for (let d = 0; d < 4; d++) {
      if (d === rev && false) continue;
      let nr = r + DY[d], nc = c + DX[d];
      nc = Maze.wrapCol(nc);
      if (nr >= 0 && nr < ROWS && Maze.isWalkable_t(grid, nr, nc, true)) {
        opts.push(d);
      }
    }
    if (opts.length) {
      p.dir = opts[Math.floor(Math.random() * opts.length)];
    } else {
      const nr2 = r + DY[rev]; let nc2 = c + DX[rev]; nc2 = Maze.wrapCol(nc2);
      if (nr2 >= 0 && nr2 < ROWS && Maze.isWalkable_t(grid, nr2, nc2, true)) p.dir = rev;
    }
  }
  const ndx = DX[p.dir], ndy = DY[p.dir];
  let nx = p.x + ndx * speed * dt;
  let ny = p.y + ndy * speed * dt;
  if (nx < 48) nx += COLS * 32;
  else if (nx >= 64 + COLS * 32) nx -= COLS * 32;
  p.x = nx; p.y = ny;
}

function huntMove(p: Predator, dt: number, grid: number[][], fr: number, fc: number, speed: number) {
  const r = Maze.posToTileR(p.y);
  const c = Maze.posToTileC(p.x);
  const [cx, cy] = Maze.tileCenter(c, r);
  if (Math.abs(p.x - cx) < 1 && Math.abs(p.y - cy) < 1) {
    p.dir = greedyDir(p, grid, fr, fc, p.dir);
  }
  const ndx = DX[p.dir], ndy = DY[p.dir];
  let nx = p.x + ndx * speed * dt;
  let ny = p.y + ndy * speed * dt;
  if (nx < 48) nx += COLS * 32;
  else if (nx >= 64 + COLS * 32) nx -= COLS * 32;
  p.x = nx; p.y = ny;
}

function greedyDir(p: Predator, grid: number[][], tr: number, tc: number, curDir: number): number {
  const r = Maze.posToTileR(p.y);
  const c = Maze.posToTileC(p.x);
  const rev = OPPOSITE[curDir];
  let best = curDir;
  let bestD = Infinity;
  for (let d = 0; d < 4; d++) {
    let nr = r + DY[d], nc = c + DX[d];
    nc = Maze.wrapCol(nc);
    if (nr >= 0 && nr < ROWS && Maze.isWalkable_t(grid, nr, nc, true)) {
      const dd = Maze.gridDist(nr, nc, tr, tc);
      if (dd < bestD) { bestD = dd; best = d; }
    }
  }
  return best;
}

function los(grid: number[][], x1: number, y1: number, x2: number, y2: number): boolean {
  const dx = x2 - x1, dy = y2 - y1;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) / 4;
  for (let i = 0; i <= steps; i++) {
    const t = steps > 0 ? i / steps : 0;
    const x = x1 + dx * t, y = y1 + dy * t;
    const r = Maze.posToTileR(y), c = Maze.posToTileC(x);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (grid[r][c] === Maze.T_WALL) return false;
  }
  return true;
}

export function distPx(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x2-x1)**2 + (y2-y1)**2);
}

function enterHunt(p: Predator, fr: number, fc: number) {
  p.state = 'hunt';
  p.fixR = fr; p.fixC = fc;
  p.huntTimer = p.lingerTime;
  p.vel = p.patrolSpeed;
}

export function onSonarPing(preds: Predator[], fr: number, fc: number) {
  for (const p of preds) {
    if (p.state === 'den') continue;
    const pr = Maze.posToTileR(p.y);
    const pc = Maze.posToTileC(p.x);
    const d = Maze.gridDist(pr, pc, fr, fc);
    if (p.name === 'listener') {
      if (d <= 25) {
        enterHunt(p, fr, fc);
        p.huntTimer = 5;
      }
    }
    if (d <= 9) {
      p.tellTimer = 0;
    }
  }
}

export function blindPred(p: Predator, cx: number, cy: number, inkR: number) {
  if (p.name === 'listener') return;
  const d = distPx(p.x, p.y, cx, cy);
  if (d < inkR + 32) {
    p.blindTimer = 2;
    if (p.state === 'hunt') {
      p.state = 'patrol';
      p.huntTimer = 0;
    }
  }
}

export function checkContact(p: Predator, fx: number, fy: number): boolean {
  return distPx(p.x, p.y, fx, fy) < 24;
}

export function resetPredators(preds: Predator[]) {
  const [cx, cy] = Maze.tileCenter(17, 8);
  for (const p of preds) {
    p.x = cx; p.y = cy; p.dir = D.S; p.state = 'den'; p.denTimer = 0;
    p.huntTimer = 0; p.tellTimer = 0; p.timer = 0; p.vel = p.patrolSpeed;
    p.blindTimer = 0; p.animFrame = 0; p.animTimer = 0;
  }
}

export function releasePredators(preds: Predator[]) {
  for (const p of preds) {
    p.denTimer = 0;
    p.state = 'den';
  }
}