import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, mkdirSync, readdirSync, renameSync, unlinkSync } from 'fs';
import { join, extname } from 'path';

const __dirname = new URL('.', import.meta.url).pathname;
const distDir = join(__dirname, 'dist');
const proofDir = join(__dirname, 'proof');

if (!existsSync(proofDir)) mkdirSync(proofDir, { recursive: true });
// Clean proof dir
for (const f of readdirSync(proofDir)) {
  unlinkSync(join(proofDir, f));
}

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webm': 'video/webm', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serve(dir, port, subpath) {
  const server = createServer((req, res) => {
    let url = req.url || '/';
    if (url.startsWith(subpath)) url = url.slice(subpath.length) || '/';
    if (url === '/' || url === '') url = '/index.html';
    const filePath = join(dir, url);
    try {
      const data = readFileSync(filePath);
      const ext = extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  return { server, url: `http://localhost:${port}${subpath}` };
}

async function main() {
  const port = 9879;
  const { server, url } = serve(distDir, port, '/sub/path/');
  server.listen(port);
  console.log(`Serving at ${url}`);

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });

  // ===== TITLE SCREEN =====
  console.log('--- TITLE SCREEN ---');
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(proofDir, 'title.png') });
  console.log('title.png captured');

  // ===== GAMEPLAY =====
  console.log('--- GAMEPLAY ---');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);

  // Move down into the maze
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
  }
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
  }
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);

  // Sonar
  await page.keyboard.press('Space');
  await page.waitForTimeout(800);

  // Ink
  await page.keyboard.press('Shift');
  await page.waitForTimeout(800);

  // Move around
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);

  await page.screenshot({ path: join(proofDir, 'gameplay.png') });
  console.log('gameplay.png captured');

  // ===== SONAR CLIP =====
  console.log('--- SONAR CLIP ---');
  const sc = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: proofDir, size: { width: 1280, height: 720 } },
  });
  const sp = await sc.newPage();
  await sp.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
  await sp.waitForTimeout(2000);
  await sp.keyboard.press('Enter');
  await sp.waitForTimeout(2500);
  // Move into maze
  for (let i = 0; i < 4; i++) {
    await sp.keyboard.press('ArrowDown');
    await sp.waitForTimeout(300);
  }
  await sp.keyboard.press('ArrowLeft');
  await sp.waitForTimeout(300);
  // Sonar pulse
  await sp.keyboard.press('Space');
  await sp.waitForTimeout(3000);
  await sc.close();
  console.log('Sonar clip done');

  // ===== HUNT CLIP =====
  console.log('--- HUNT CLIP ---');
  const hc = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: proofDir, size: { width: 1280, height: 720 } },
  });
  const hp = await hc.newPage();
  await hp.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
  await hp.waitForTimeout(2000);
  await hp.keyboard.press('Enter');
  await hp.waitForTimeout(2500);
  // Move around to attract predators
  for (let i = 0; i < 6; i++) {
    await hp.keyboard.press('ArrowDown');
    await hp.waitForTimeout(300);
  }
  for (let i = 0; i < 4; i++) {
    await hp.keyboard.press('ArrowRight');
    await hp.waitForTimeout(300);
  }
  for (let i = 0; i < 4; i++) {
    await hp.keyboard.press('ArrowUp');
    await hp.waitForTimeout(300);
  }
  for (let i = 0; i < 4; i++) {
    await hp.keyboard.press('ArrowLeft');
    await hp.waitForTimeout(300);
  }
  for (let i = 0; i < 4; i++) {
    await hp.keyboard.press('ArrowDown');
    await hp.waitForTimeout(300);
  }
  await hc.close();
  console.log('Hunt clip done');

  // ===== GAME OVER =====
  console.log('--- GAME OVER ---');
  // Try to get caught by moving up toward the den
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(5000);
  // Eat plankton to increase brightness and attract Lure
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(3000);
  await page.screenshot({ path: join(proofDir, 'game-over.png') });
  console.log('game-over.png captured');

  await browser.close();
  server.close();

  // Rename video files
  const files = readdirSync(proofDir);
  const videoFiles = files.filter(f => f.endsWith('.webm') && f.startsWith('page@'));
  videoFiles.sort();
  console.log('Video files found:', videoFiles.length);
  if (videoFiles.length >= 1) {
    renameSync(join(proofDir, videoFiles[0]), join(proofDir, 'sonar.webm'));
    console.log('sonar.webm');
  }
  if (videoFiles.length >= 2) {
    renameSync(join(proofDir, videoFiles[1]), join(proofDir, 'hunt.webm'));
    console.log('hunt.webm');
  }

  console.log('Proof files:', readdirSync(proofDir));
}

main().catch(err => { console.error(err); process.exit(1); });