import { COLS, ROWS, DIR as D, DX, DY, OPPOSITE } from './constants';
import * as Maze from './maze';

export class Forager {
  x: number;
  y: number;
  dir: number = D.S;
  desiredDir: number = D.S;
  moving: boolean = false;
  brightness: number = 0;
  animTimer: number = 0;
  animFrame: number = 0;

  constructor(startR: number, startC: number) {
    const [cx, cy] = Maze.tileCenter(startC, startR);
    this.x = cx;
    this.y = cy;
  }

  get tileR(): number { return Maze.posToTileR(this.y); }
  get tileC(): number { return Maze.posToTileC(this.x); }

  reset(startR: number, startC: number) {
    const [cx, cy] = Maze.tileCenter(startC, startR);
    this.x = cx;
    this.y = cy;
    this.dir = D.S;
    this.desiredDir = D.S;
    this.moving = false;
    this.brightness = 0;
    this.animTimer = 0;
    this.animFrame = 0;
  }

  update(dt: number, grid: number[][]) {
    if (this.dir < 0) this.dir = D.S;

    const speed = 128;
    const dist = speed * dt;

    const cr = this.tileR;
    const cc = Maze.wrapCol(this.tileC);
    const [cx, cy] = Maze.tileCenter(cc, cr);
    const atCenter = Math.abs(this.x - cx) < 0.5 && Math.abs(this.y - cy) < 0.5;

    if (atCenter) {
      this.x = cx;
      this.y = cy;

      const rev = OPPOSITE[this.dir];
      if (this.desiredDir === rev) {
        let nr = cr + DY[rev];
        let nc = cc + DX[rev];
        nc = Maze.wrapCol(nc);
        if (nr >= 0 && nr < ROWS && Maze.isWalkable_t(grid, nr, nc, false)) {
          this.dir = rev;
        }
      } else if (this.desiredDir !== this.dir) {
        let nr = cr + DY[this.desiredDir];
        let nc = cc + DX[this.desiredDir];
        nc = Maze.wrapCol(nc);
        if (nr >= 0 && nr < ROWS && Maze.isWalkable_t(grid, nr, nc, false)) {
          this.dir = this.desiredDir;
        }
      }

      const nextR = cr + DY[this.dir];
      const nextC = Maze.wrapCol(cc + DX[this.dir]);
      if (nextR < 0 || nextR >= ROWS || !Maze.isWalkable_t(grid, nextR, nextC, false)) {
        this.dir = -1;
        this.moving = false;
        return;
      }
    }

    if (this.dir < 0) { this.moving = false; return; }

    const ndx = DX[this.dir];
    const ndy = DY[this.dir];
    this.moving = true;

    let nx = this.x + ndx * dist;
    let ny = this.y + ndy * dist;

    if (nx < 48) nx += COLS * 32;
    else if (nx >= 64 + COLS * 32) nx -= COLS * 32;

    const nr = Maze.posToTileR(ny);
    const nc = Maze.posToTileC(nx);
    const wc = Maze.wrapCol(nc);

    if (nr >= 0 && nr < ROWS && Maze.isWalkable_t(grid, nr, wc, false)) {
      this.x = nx;
      this.y = ny;
    } else {
      const [scx, scy] = Maze.tileCenter(Maze.wrapCol(this.tileC), this.tileR);
      this.x = scx;
      this.y = scy;
      this.dir = -1;
      this.moving = false;
      return;
    }

    this.animTimer += dt;
    if (this.animTimer > 0.12) {
      this.animTimer = 0;
      this.animFrame = this.animFrame ? 0 : 1;
    }
  }
}