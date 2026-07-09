import { STAGE_W, STAGE_H } from './constants';
import { Input } from './input';
import { AssetManager } from './assets';
import { Game } from './game';
import { Renderer } from './renderer';

async function main() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  if (!canvas) throw new Error('Canvas not found');

  const assets = new AssetManager();
  await assets.loadAll();

  const input = new Input();
  const game = new Game(input, assets);
  const renderer = new Renderer(canvas, assets);

  let lastTime = 0;
  let accumulator = 0;
  const fixedDt = 1 / 120;

  function resize() {
    const ww = window.innerWidth;
    const wh = window.innerHeight;
    const scale = Math.min(ww / STAGE_W, wh / STAGE_H);
    const cw = Math.floor(STAGE_W * scale);
    const ch = Math.floor(STAGE_H * scale);
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    canvas.style.position = 'absolute';
    canvas.style.left = `${(ww - cw) / 2}px`;
    canvas.style.top = `${(wh - ch) / 2}px`;
  }

  resize();
  addEventListener('resize', resize);

  function loop(time: number) {
    const dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    game.update(dt);
    renderer.render(game, dt);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame((time) => {
    lastTime = time;
    requestAnimationFrame(loop);
  });
}

main().catch(console.error);