import * as Maze from './maze';
import { Forager } from './forager';
import { Predator, createLure, createListener, createFlarefish, updatePred, onSonarPing, blindPred, checkContact, resetPredators, distPx, releasePredators } from './predators';
import { Input } from './input';
import { AssetManager } from './assets';
import { floodFillOpen, T_GATE, wrapCol, WRAP_ROW } from './maze';
import { TILE, COLS, ROWS, STAGE_W, STAGE_H, MAZE_X, MAZE_Y, COLORS, DIR as D, DX, DY } from './constants';

export type GameState = 'title' | 'howtoplay' | 'playing' | 'dive' | 'paused' | 'cleared' | 'gameover';

interface InkCloud {
  x: number; y: number;
  timer: number;
}

interface SonarRing {
  x: number; y: number;
  timer: number;
  duration: number;
  color: string;
  isListener: boolean;
}

interface FlareEffect {
  x: number; y: number;
  timer: number;
}

export class Game {
  input: Input;
  assets: AssetManager;
  state: GameState = 'title';
  menuIdx: number = 0;
  menuItems: string[] = [];

  grid: number[][] = [];
  tiles: number[][] = [];
  forager!: Forager;
  predators: Predator[] = [];
  depth: number = 1;
  score: number = 0;
  lives: number = 3;

  revealed: boolean[][] = [];
  remembered: boolean[][] = [];
  revealedBySonar: Map<string, number> = new Map();
  planktonEaten: boolean[][] = [];
  totalPlankton: number = 0;
  eatenPlankton: number = 0;

  sonarCooldown: number = 0;
  inkCooldown: number = 0;
  inkClouds: InkCloud[] = [];
  sonarRings: SonarRing[] = [];

  diveTimer: number = 0;
  clearedTimer: number = 0;

  drifter: { x: number; y: number; dir: number; timer: number; lifetime: number; active: boolean } | null = null;
  drifterSpawnTimer: number = 0;

  flareEffects: FlareEffect[] = [];

  constructor(input: Input, assets: AssetManager) {
    this.input = input;
    this.assets = assets;
    this.menuItems = ['DIVE', 'HOW TO PLAY'];
    this.initTrench();
  }

  initTrench() {
    this.grid = Maze.buildMaze();
    this.tiles = Maze.autotile(this.grid);
    const sr = Maze.FORAGER_SPAWN_ROW;
    const sc = Maze.FORAGER_SPAWN_COL;
    this.forager = new Forager(sr, sc);
    this.predators = [createLure(), createListener(), createFlarefish()];

    this.revealed = Array.from({length: ROWS}, () => Array(COLS).fill(false));
    this.remembered = Array.from({length: ROWS}, () => Array(COLS).fill(false));
    this.planktonEaten = Array.from({length: ROWS}, () => Array(COLS).fill(false));
    this.revealedBySonar = new Map();

    this.countPlankton();
    this.eatenPlankton = 0;
    this.sonarCooldown = 0;
    this.inkCooldown = 0;
    this.inkClouds = [];
    this.sonarRings = [];
    this.flareEffects = [];
    this.drifter = null;
    this.drifterSpawnTimer = 0;

    this.revealAroundForager();
  }

  countPlankton() {
    this.totalPlankton = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] === Maze.T_OPEN && !(r === WRAP_ROW && (c === 0 || c === COLS-1))) {
          if (!(r >= 7 && r <= 9 && c >= 15 && c <= 20)) {
            this.totalPlankton++;
          }
        }
      }
    }
  }

  revealAroundForager() {
    const fr = this.forager.tileR;
    const fc = this.forager.tileC;
    const g = this.forager.brightness;
    const visionR = 96 + 64 * g;

    for (let dr = -5; dr <= 5; dr++) {
      for (let dc = -5; dc <= 5; dc++) {
        const r = fr + dr;
        let c = fc + dc;
        c = wrapCol(c);
        if (r < 0 || r >= ROWS) continue;
        const dist = Math.sqrt(dr*dr + dc*dc) * 32;
        if (dist > visionR) continue;
        if (this.hasLos(this.forager.x, this.forager.y, r, c)) {
          this.revealed[r][c] = true;
          this.remembered[r][c] = true;
        }
      }
    }
  }

  hasLos(x1: number, y1: number, tr: number, tc: number): boolean {
    const [cx, cy] = Maze.tileCenter(tc, tr);
    const dx = cx - x1;
    const dy = cy - y1;
    const steps = Math.max(Math.abs(dx), Math.abs(dy)) / 8;
    for (let i = 0; i <= steps; i++) {
      const t = steps > 0 ? i / steps : 0;
      const x = x1 + dx * t;
      const y = y1 + dy * t;
      const r = Maze.posToTileR(y);
      const c = Maze.posToTileC(x);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
      if (this.grid[r][c] === Maze.T_WALL) return false;
    }
    return true;
  }

  update(dt: number) {
    this.input.clearFrame();

    if (this.state === 'title') { this.updateMenu(); return; }
    if (this.state === 'howtoplay') { this.updateHowToPlay(); return; }
    if (this.state === 'paused') { this.updatePaused(); return; }
    if (this.state === 'dive') { this.updateDive(dt); return; }
    if (this.state === 'cleared') { this.updateCleared(dt); return; }
    if (this.state === 'gameover') { this.updateGameOver(); return; }

    this.updatePlaying(dt);
  }

  updateMenu() {
    const nav = this.input.getMenuNav();
    this.menuIdx = Math.max(0, Math.min(this.menuItems.length - 1, this.menuIdx + nav));
    if (this.input.wasPressed('Enter') || this.input.wasPressed(' ')) {
      const sel = this.menuItems[this.menuIdx];
      if (sel === 'DIVE') {
        this.startGame();
      } else if (sel === 'HOW TO PLAY') {
        this.state = 'howtoplay';
        this.menuIdx = 0;
      }
    }
  }

  updateHowToPlay() {
    if (this.input.wasPressed('Enter') || this.input.wasPressed(' ') || this.input.wasPressed('Escape')) {
      this.state = 'title';
    }
  }

  updatePaused() {
    const nav = this.input.getMenuNav();
    this.menuIdx = Math.max(0, Math.min(2, this.menuIdx + nav));
    if (this.input.wasPressed('Enter') || this.input.wasPressed(' ')) {
      if (this.menuIdx === 0) this.state = 'playing';
      else if (this.menuIdx === 1) { this.startGame(); }
      else if (this.menuIdx === 2) { this.state = 'title'; }
    }
    if (this.input.wasPressed('Escape') || this.input.wasPressed('p') || this.input.wasPressed('P')) {
      this.state = 'playing';
    }
  }

  updateDive(dt: number) {
    this.diveTimer -= dt;
    if (this.diveTimer <= 0) {
      this.state = 'playing';
    }
  }

  updateCleared(dt: number) {
    this.clearedTimer -= dt;
    if (this.clearedTimer <= 0) {
      this.nextDepth();
    }
  }

  updateGameOver() {
    const nav = this.input.getMenuNav();
    this.menuIdx = Math.max(0, Math.min(1, this.menuIdx + nav));
    if (this.input.wasPressed('Enter') || this.input.wasPressed(' ')) {
      if (this.menuIdx === 0) this.startGame();
      else this.state = 'title';
    }
  }

  startGame() {
    this.score = 0;
    this.lives = 3;
    this.depth = 1;
    this.menuIdx = 0;
    this.initTrench();
    this.state = 'dive';
    this.diveTimer = 2;
  }

  nextDepth() {
    this.depth++;
    this.initTrench();
    this.state = 'dive';
    this.diveTimer = 2;
  }

  updatePlaying(dt: number) {
    if (dt > 0.05) dt = 0.05;

    const desiredDir = this.input.getDir();
    if (desiredDir !== null) {
      this.forager.desiredDir = desiredDir;
    }

    this.forager.update(dt, this.grid);

    this.forager.brightness *= Math.pow(0.5, dt / 0.9);

    const nfr = this.forager.tileR;
    const nfc = this.forager.tileC;

    if (nfr >= 0 && nfr < ROWS && nfc >= 0 && nfc < COLS) {
      const cell = this.grid[nfr][nfc];
      if (cell === Maze.T_OPEN) {
        if (!this.planktonEaten[nfr][nfc] && !(nfr >= 7 && nfr <= 9 && nfc >= 15 && nfc <= 20)) {
          this.planktonEaten[nfr][nfc] = true;
          this.eatenPlankton++;
          this.score += 10;
          this.forager.brightness = Math.min(1, this.forager.brightness + 0.34);
        }
      }
    }

    this.revealAroundForager();

    this.sonarCooldown = Math.max(0, this.sonarCooldown - dt);
    this.inkCooldown = Math.max(0, this.inkCooldown - dt);

    if (this.input.wasPressed(' ') && this.sonarCooldown <= 0) {
      this.emitSonar();
    }

    if (this.input.wasPressed('Shift') && this.inkCooldown <= 0) {
      this.emitInk();
    }

    if (this.input.wasPressed('Escape') || this.input.wasPressed('p') || this.input.wasPressed('P')) {
      this.state = 'paused';
      this.menuIdx = 0;
      return;
    }

    this.inkClouds = this.inkClouds.filter(c => { c.timer -= dt; return c.timer > 0; });
    this.sonarRings = this.sonarRings.filter(r => { r.timer -= dt; return r.timer > 0; });

    this.revealedBySonar.forEach((timer, key) => {
      const t = timer - dt;
      if (t <= 0) this.revealedBySonar.delete(key);
      else this.revealedBySonar.set(key, t);
    });

    const foragerR = this.forager.tileR;
    const foragerC = this.forager.tileC;

    for (const p of this.predators) {
      updatePred(p, dt, this.grid, foragerR, foragerC, this.forager.x, this.forager.y, this.forager.brightness, this.depth);

      if (p.name === 'flarefish' && p.state !== 'den') {
        if (p.timer >= 7) {
          p.timer = 0;
          const fx = p.x;
          const fy = p.y;
          this.flareEffects.push({ x: fx, y: fy, timer: 1.5 });
          const fDist = 192;
          const d = distPx(p.x, p.y, this.forager.x, this.forager.y);
          if (d < fDist) {
            if (this.hasLos(p.x, p.y, foragerR, foragerC)) {
              p.state = 'hunt';
              p.fixR = foragerR;
              p.fixC = foragerC;
              p.huntTimer = 4;
              p.vel = p.patrolSpeed;
            }
          }
          for (let dr = -6; dr <= 6; dr++) {
            for (let dc = -6; dc <= 6; dc++) {
              const r2 = Maze.posToTileR(p.y) + dr;
              let c2 = Maze.posToTileC(p.x) + dc;
              c2 = wrapCol(c2);
              if (r2 >= 0 && r2 < ROWS) {
                const d2 = Math.sqrt(dr*dr + dc*dc) * 32;
                if (d2 <= 192) {
                  this.revealed[r2][c2] = true;
                  this.remembered[r2][c2] = true;
                }
              }
            }
          }
        }
        p.timer += dt;
      }

      if (p.name === 'listener' && p.state !== 'den') {
        if (p.tellTimer >= 3) {
          p.tellTimer = 0;
          this.sonarRings.push({ x: p.x, y: p.y, timer: 0.5, duration: 0.5, color: '#c46bff', isListener: true });
          for (let dr = -3; dr <= 3; dr++) {
            for (let dc = -3; dc <= 3; dc++) {
              const r2 = Maze.posToTileR(p.y) + dr;
              let c2 = Maze.posToTileC(p.x) + dc;
              c2 = wrapCol(c2);
              if (r2 >= 0 && r2 < ROWS) {
                const d2 = Math.sqrt(dr*dr + dc*dc) * 32;
                if (d2 <= 96) {
                  this.revealed[r2][c2] = true;
                }
              }
            }
          }
        }
      }

      if (checkContact(p, this.forager.x, this.forager.y)) {
        this.onCaught();
        return;
      }
    }

    for (const ic of this.inkClouds) {
      for (const p of this.predators) {
        if (p.name !== 'listener') {
          const d = distPx(p.x, p.y, ic.x, ic.y);
          if (d < 80 + 32) {
            p.blindTimer = 2;
            if (p.state === 'hunt') {
              p.state = 'patrol';
              p.huntTimer = 0;
            }
          }
        }
      }
    }

    this.drifterSpawnTimer += dt;
    if (this.drifterSpawnTimer >= 25 && !this.drifter && this.eatenPlankton < this.totalPlankton) {
      this.spawnDrifter();
      this.drifterSpawnTimer = 0;
    }
    if (this.drifter) {
      this.updateDrifter(dt);
    }

    this.flareEffects = this.flareEffects.filter(f => { f.timer -= dt; return f.timer > 0; });

    if (this.eatenPlankton >= this.totalPlankton && this.totalPlankton > 0) {
      this.score += 500;
      this.state = 'cleared';
      this.clearedTimer = 3;
    }
  }

  emitSonar() {
    this.sonarCooldown = 3.5;
    const fr = this.forager.tileR;
    const fc = this.forager.tileC;
    const range = Math.max(5, 9 - (this.depth - 1));
    const flooded = floodFillOpen(this.grid, fr, fc, range, false);
    flooded.forEach(k => {
      const [r, c] = k.split(',').map(Number);
      this.revealed[r][c] = true;
      this.remembered[r][c] = true;
    });
    for (const p of this.predators) {
      const pr = Maze.posToTileR(p.y);
      const pc = Maze.posToTileC(p.x);
      if (flooded.has(`${pr},${pc}`)) {
        const key = `pred_${p.name}`;
        this.revealedBySonar.set(key, 1.5);
      }
    }
    onSonarPing(this.predators, fr, fc);
    this.sonarRings.push({
      x: this.forager.x, y: this.forager.y,
      timer: 0.5, duration: 0.5, color: '#5ef2ff', isListener: false
    });
  }

  emitInk() {
    this.inkCooldown = 8;
    this.inkClouds.push({ x: this.forager.x, y: this.forager.y, timer: 3 });
  }

  spawnDrifter() {
    const [gx, gy] = Maze.tileCenter(18, 7);
    this.drifter = { x: gx, y: gy, dir: D.S, timer: 0, lifetime: 12, active: true };
  }

  updateDrifter(dt: number) {
    if (!this.drifter) return;
    this.drifter.timer += dt;
    if (this.drifter.timer >= this.drifter.lifetime) {
      this.drifter = null;
      return;
    }
    const speed = 64;
    const dist = speed * dt;
    const r = Maze.posToTileR(this.drifter.y);
    const c = Maze.posToTileC(this.drifter.x);
    const [cx, cy] = Maze.tileCenter(c, r);
    if (Math.abs(this.drifter.x - cx) < 1 && Math.abs(this.drifter.y - cy) < 1) {
      const valid: number[] = [];
      for (let d = 0; d < 4; d++) {
        let nr = r + DY[d];
        let nc = c + DX[d];
        nc = wrapCol(nc);
        if (nr >= 0 && nr < ROWS && Maze.isWalkable_t(this.grid, nr, nc, false)) {
          valid.push(d);
        }
      }
      if (valid.length) this.drifter.dir = valid[Math.floor(Math.random() * valid.length)];
    }
    this.drifter.x += DX[this.drifter.dir] * dist;
    this.drifter.y += DY[this.drifter.dir] * dist;
    if (this.drifter.x < 48) this.drifter.x += COLS * 32;
    else if (this.drifter.x >= 64 + COLS * 32) this.drifter.x -= COLS * 32;

    const dr = Math.round((this.drifter.y - MAZE_Y - 16) / 32);
    const dc = Math.round((this.drifter.x - MAZE_X - 16) / 32);
    if (dr === this.forager.tileR && dc === this.forager.tileC) {
      this.score += 200;
      this.drifter = null;
    }
  }

  onCaught() {
    this.lives--;
    if (this.lives <= 0) {
      this.state = 'gameover';
      this.menuIdx = 0;
      return;
    }
    const sr = Maze.FORAGER_SPAWN_ROW;
    const sc = Maze.FORAGER_SPAWN_COL;
    this.forager.reset(sr, sc);
    resetPredators(this.predators);
    this.inkClouds = [];
    this.sonarRings = [];
    this.state = 'dive';
    this.diveTimer = 2;
  }
}