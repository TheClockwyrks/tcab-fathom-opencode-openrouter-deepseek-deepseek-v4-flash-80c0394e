import { TILE, COLS, ROWS, STAGE_W, STAGE_H, MAZE_X, MAZE_Y, COLORS, DIR as D } from './constants';
import { T_GATE, T_DEN, T_WALL, wrapCol } from './maze';
import { Game } from './game';
import { Forager } from './forager';
import { Predator } from './predators';
import { AssetManager, SpriteSheet } from './assets';

const MONO = '"Courier New", Courier, "Liberation Mono", monospace';

export class Renderer {
  ctx: CanvasRenderingContext2D;
  assets: AssetManager;

  constructor(canvas: HTMLCanvasElement, assets: AssetManager) {
    this.ctx = canvas.getContext('2d')!;
    this.assets = assets;
  }

  clear() {
    this.ctx.fillStyle = COLORS.trenchBg;
    this.ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  sheet(name: string): SpriteSheet {
    return this.assets.get(name)!;
  }

  drawTrench(g: Game) {
    const ctx = this.ctx;
    const ws = this.sheet('trench-walls');

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = MAZE_X + c * TILE;
        const y = MAZE_Y + r * TILE;

        if (!g.remembered[r][c]) {
          ctx.fillStyle = COLORS.trenchBg;
          ctx.fillRect(x, y, TILE, TILE);
          continue;
        }

        const isLit = g.revealed[r][c];
        const cell = g.grid[r][c];

        if (cell === T_DEN && isLit) {
          ctx.fillStyle = COLORS.floor;
          ctx.fillRect(x, y, TILE, TILE);
          if (r === 7 && (c === 17 || c === 18)) {
            ctx.fillStyle = COLORS.rim;
            ctx.globalAlpha = 0.5;
            ctx.fillRect(x, y, TILE, 4);
            ctx.globalAlpha = 1;
          }
          continue;
        }

        if (cell === T_GATE) {
          ctx.fillStyle = isLit ? COLORS.floor : '#060e1a';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = COLORS.rim;
          ctx.globalAlpha = isLit ? 0.6 : 0.3;
          ctx.fillRect(x, y, TILE, 3);
          ctx.fillRect(x, y + TILE - 3, TILE, 3);
          ctx.globalAlpha = 1;
          continue;
        }

        const tileIdx = g.tiles[r][c];

        if (cell === T_OPEN) {
          ctx.fillStyle = isLit ? COLORS.floor : '#060e1a';
          ctx.fillRect(x, y, TILE, TILE);
          continue;
        }

        const frame = ws.frames[tileIdx];
        if (frame) {
          if (!isLit) ctx.globalAlpha = 0.3;
          ctx.drawImage(frame, x, y, TILE, TILE);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  drawPlankton(g: Game) {
    const ctx = this.ctx;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (g.grid[r][c] !== T_WALL && g.grid[r][c] !== T_DEN && g.grid[r][c] !== T_GATE) {
          if (g.planktonEaten[r][c]) continue;
          if (!g.remembered[r][c]) continue;
          const x = MAZE_X + c * TILE + TILE / 2;
          const y = MAZE_Y + r * TILE + TILE / 2;
          const lit = g.revealed[r][c];
          ctx.globalAlpha = lit ? 1 : 0.25;
          ctx.fillStyle = COLORS.plankton;
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  drawForager(f: Forager, g: Game) {
    const ctx = this.ctx;
    const sheet = this.sheet('glimmerfin');

    const gVal = f.brightness;
    const visionR = 96 + 64 * gVal;

    const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, visionR);
    grad.addColorStop(0, `rgba(70, 240, 224, ${0.15 + gVal * 0.15})`);
    grad.addColorStop(0.5, `rgba(70, 240, 224, ${0.05 + gVal * 0.05})`);
    grad.addColorStop(1, 'rgba(70, 240, 224, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, visionR, 0, Math.PI * 2);
    ctx.fill();

    let frameIdx = 0;
    if (f.dir === D.N) frameIdx = 2;
    else if (f.dir === D.E) frameIdx = 6;
    else if (f.dir === D.W) frameIdx = 4;
    else frameIdx = 0;

    if (f.moving) frameIdx += f.animFrame;

    const frame = sheet.frames[frameIdx];
    if (frame) {
      ctx.drawImage(frame, f.x - 16, f.y - 16, TILE, TILE);
    }
  }

  drawPredator(p: Predator, g: Game) {
    const ctx = this.ctx;

    const pr = Math.round((p.y - MAZE_Y - 16) / 32);
    const pc = Math.round((p.x - MAZE_X - 16) / 32);
    const isVis = g.revealedBySonar.has(`pred_${p.name}`) || (g.revealed[pr]?.[pc]);

    if (!isVis) return;

    let sheetName = 'gloamfin';
    if (p.name === 'lure') sheetName = 'lanternjaw';
    else if (p.name === 'flarefish') sheetName = 'flarefish';
    const sheet = this.sheet(sheetName);

    let frameIdx = 0;
    if (p.dir === D.N) frameIdx = 2;
    else if (p.dir === D.E) frameIdx = 6;
    else if (p.dir === D.W) frameIdx = 4;
    else frameIdx = 0;

    if (p.state !== 'den') {
      frameIdx += p.animFrame;
    }

    if (p.name === 'lure' && p.state === 'patrol' && p.blindTimer <= 0) {
      frameIdx = 8 + (Math.floor(p.tellTimer * 2) % 6);
    }

    const frame = sheet.frames[frameIdx];
    if (frame) {
      ctx.drawImage(frame, p.x - 16, p.y - 16, TILE, TILE);
    }
  }

  drawEffects(g: Game, dt: number) {
    const ctx = this.ctx;
    const sonarSheet = this.sheet('sonar-pulse');
    const flareSheet = this.sheet('flare-bloom');

    for (const r of g.sonarRings) {
      const progress = 1 - r.timer / r.duration;
      const frameIdx = Math.min(7, Math.floor(progress * 8));
      if (frameIdx < 0) continue;
      const frame = sonarSheet.frames[frameIdx];
      if (!frame) continue;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const scale = 0.3 + progress * 3;
      const size = 128 * scale;
      const alpha = r.isListener ? 0.5 * (1 - progress * 0.5) : 0.7 * (1 - progress * 0.7);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.drawImage(frame, r.x - size / 2, r.y - size / 2, size, size);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }

    for (const f of g.flareEffects) {
      const elapsed = 1.5 - f.timer;
      let frameIdx = 0;
      if (elapsed < 0.5) {
        frameIdx = Math.min(2, Math.floor(elapsed / 0.5 * 3));
      } else if (elapsed < 1.5) {
        frameIdx = 3 + Math.min(2, Math.floor((elapsed - 0.5) / 1.0 * 3));
      } else {
        frameIdx = 6 + Math.min(1, Math.floor((elapsed - 1.5) / 0.5));
      }
      frameIdx = Math.min(7, Math.max(0, frameIdx));
      const frame = flareSheet.frames[frameIdx];
      if (!frame) continue;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const size = 384;
      ctx.drawImage(frame, f.x - size / 2, f.y - size / 2, size, size);
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }
  }

  drawInk(g: Game) {
    const ctx = this.ctx;
    for (const ic of g.inkClouds) {
      const progress = 1 - ic.timer / 3;
      const alpha = progress < 0.2 ? progress / 0.2 * 0.6 :
                    progress > 0.8 ? (1 - progress) / 0.2 * 0.6 : 0.6;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(ic.x, ic.y, 80, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  drawDrifter(g: Game) {
    const ctx = this.ctx;
    if (!g.drifter) return;
    const dr = Math.round((g.drifter.y - MAZE_Y - 16) / 32);
    const dc = Math.round((g.drifter.x - MAZE_X - 16) / 32);
    const vis = g.revealed[dr]?.[dc] || g.remembered[dr]?.[dc];
    if (!vis) return;

    ctx.save();
    ctx.fillStyle = COLORS.plankton;
    ctx.globalAlpha = g.revealed[dr]?.[dc] ? 1 : 0.4;
    ctx.shadowColor = COLORS.plankton;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(g.drifter.x, g.drifter.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawHUD(g: Game) {
    const ctx = this.ctx;
    const scoreText = String(g.score).padStart(8, '0');

    ctx.save();

    ctx.fillStyle = COLORS.trenchBg;
    ctx.fillRect(0, 0, STAGE_W, MAZE_Y);
    ctx.fillRect(0, MAZE_Y + ROWS * TILE, STAGE_W, STAGE_H - (MAZE_Y + ROWS * TILE));

    ctx.font = `48px ${MONO}`;
    ctx.fillStyle = COLORS.text;
    ctx.textBaseline = 'top';
    ctx.fillText(scoreText, 16, 16);

    ctx.font = `16px ${MONO}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'right';
    ctx.fillText('TRENCH', STAGE_W - 16, 16);
    ctx.textAlign = 'left';

    const bottomY = MAZE_Y + ROWS * TILE + 8;
    ctx.font = `16px ${MONO}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText('LIVES', 16, bottomY);
    for (let i = 0; i < g.lives; i++) {
      const lx = 80 + i * 28;
      ctx.fillStyle = COLORS.player;
      ctx.fillRect(lx, bottomY + 2, 20, 16);
      ctx.fillStyle = COLORS.text;
      ctx.font = `11px ${MONO}`;
      ctx.fillText('>', lx + 6, bottomY + 4);
    }

    ctx.font = `14px ${MONO}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'right';
    ctx.fillText(`DEPTH ${g.depth}`, STAGE_W - 16, bottomY);
    ctx.textAlign = 'left';

    ctx.font = `12px ${MONO}`;
    const sonarReady = g.sonarCooldown <= 0;
    const inkReady = g.inkCooldown <= 0;
    ctx.fillStyle = sonarReady ? COLORS.sonar : COLORS.textDim;
    ctx.fillText(`SONAR ${sonarReady ? 'RDY' : `${g.sonarCooldown.toFixed(1)}s`}`, 16, bottomY + 22);
    ctx.fillStyle = inkReady ? COLORS.text : COLORS.textDim;
    ctx.fillText(`INK  ${inkReady ? 'RDY' : `${g.inkCooldown.toFixed(1)}s`}`, 160, bottomY + 22);

    ctx.restore();
  }

  drawTitleScreen(g: Game) {
    const ctx = this.ctx;
    this.clear();

    ctx.save();
    ctx.fillStyle = COLORS.text;
    ctx.font = `64px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FATHOM', STAGE_W / 2, 200);

    ctx.font = `18px ${MONO}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText('HUNT IN THE DARK', STAGE_W / 2, 260);

    ctx.font = `20px ${MONO}`;
    for (let i = 0; i < g.menuItems.length; i++) {
      const y = 360 + i * 50;
      if (i === g.menuIdx) {
        ctx.fillStyle = COLORS.player;
        ctx.fillText(`> ${g.menuItems[i]}`, STAGE_W / 2, y);
      } else {
        ctx.fillStyle = COLORS.textDim;
        ctx.fillText(g.menuItems[i], STAGE_W / 2, y);
      }
    }

    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText('ARROWS/WASD move  |  SPACE sonar  |  SHIFT ink', STAGE_W / 2, 580);
    ctx.restore();
  }

  drawHowToPlay() {
    const ctx = this.ctx;
    this.clear();

    ctx.save();
    ctx.fillStyle = COLORS.text;
    ctx.font = `28px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HOW TO PLAY', STAGE_W / 2, 80);

    ctx.font = `14px ${MONO}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'left';

    const lines = [
      'You are a forager in a pitch-dark trench.',
      'Eat plankton to score, but eating makes you glow.',
      '',
      'The Lure (amber) hunts your light. Go dim or use ink to escape.',
      'The Listener (violet) hunts sound. Juke it at corners.',
      'The Flarefish (orange) flares to find you. Hide from its light.',
      '',
      'SPACE - Sonar pulse (reveals corridors, draws Listener)',
      'SHIFT - Ink cloud (blinds Lure and Flarefish)',
      'ESC/P - Pause',
      '',
      'Clear all plankton to descend deeper.',
      'Deeper trenches = faster predators, shorter sonar.',
    ];

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], 80, 150 + i * 30);
    }

    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText('Press ENTER or ESC to return', STAGE_W / 2, 660);
    ctx.restore();
  }

  drawPaused(g: Game) {
    const ctx = this.ctx;
    ctx.save();

    ctx.fillStyle = 'rgba(3, 6, 12, 0.7)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.font = `36px ${MONO}`;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', STAGE_W / 2, 260);

    const items = ['RESUME', 'RESTART', 'QUIT TO MENU'];
    ctx.font = `18px ${MONO}`;
    for (let i = 0; i < items.length; i++) {
      const y = 340 + i * 50;
      if (i === g.menuIdx) {
        ctx.fillStyle = COLORS.player;
        ctx.fillText(`> ${items[i]}`, STAGE_W / 2, y);
      } else {
        ctx.fillStyle = COLORS.textDim;
        ctx.fillText(items[i], STAGE_W / 2, y);
      }
    }
    ctx.restore();
  }

  drawDive() {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `48px ${MONO}`;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DIVE', STAGE_W / 2, STAGE_H / 2 - 40);
    ctx.restore();
  }

  drawCleared(g: Game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `36px ${MONO}`;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DEPTH ${g.depth} CLEARED`, STAGE_W / 2, STAGE_H / 2 - 40);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `18px ${MONO}`;
    ctx.fillText(`+500 BONUS`, STAGE_W / 2, STAGE_H / 2 + 10);
    ctx.restore();
  }

  drawGameOver(g: Game) {
    const ctx = this.ctx;
    this.clear();

    ctx.save();
    ctx.font = `48px ${MONO}`;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GAME OVER', STAGE_W / 2, 200);

    ctx.font = `24px ${MONO}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`SCORE: ${g.score}`, STAGE_W / 2, 290);
    ctx.fillText(`DEPTH: ${g.depth}`, STAGE_W / 2, 330);

    ctx.font = `18px ${MONO}`;
    const items = ['PLAY AGAIN', 'MENU'];
    for (let i = 0; i < items.length; i++) {
      const y = 420 + i * 50;
      if (i === g.menuIdx) {
        ctx.fillStyle = COLORS.player;
        ctx.fillText(`> ${items[i]}`, STAGE_W / 2, y);
      } else {
        ctx.fillStyle = COLORS.textDim;
        ctx.fillText(items[i], STAGE_W / 2, y);
      }
    }
    ctx.restore();
  }

  render(g: Game, dt: number) {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    if (g.state === 'title') { this.drawTitleScreen(g); return; }
    if (g.state === 'howtoplay') { this.drawHowToPlay(); return; }

    this.drawTrench(g);
    this.drawPlankton(g);
    this.drawForager(g.forager, g);
    for (const p of g.predators) this.drawPredator(p, g);
    this.drawInk(g);
    this.drawEffects(g, dt);
    this.drawDrifter(g);
    this.drawHUD(g);

    if (g.state === 'paused') {
      this.drawPaused(g);
    } else if (g.state === 'dive') {
      this.drawDive();
    } else if (g.state === 'cleared') {
      this.drawCleared(g);
    } else if (g.state === 'gameover') {
      this.drawGameOver(g);
    }
  }
}