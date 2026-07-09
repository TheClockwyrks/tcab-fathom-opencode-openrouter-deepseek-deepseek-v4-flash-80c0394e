export async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

export interface SpriteSheet {
  frames: HTMLImageElement[];
  frameW: number;
  frameH: number;
  name: string;
}

export class AssetManager {
  sheets: Map<string, SpriteSheet> = new Map();

  async loadAll() {
    const images = import.meta.glob<{ default: string }>('../assets/**/*.png', { eager: true, query: '?url', import: 'default' });

    const byDir = new Map<string, { name: string; index: number; url: string; }[]>();

    for (const [path, url] of Object.entries(images)) {
      if (typeof url !== 'string') continue;
      const parts = path.split('/');
      const dirName = parts[parts.length - 2];
      const fileName = parts[parts.length - 1];
      const index = parseInt(fileName.replace('.png', ''));
      if (!byDir.has(dirName)) byDir.set(dirName, []);
      byDir.get(dirName)!.push({ name: dirName, index, url });
    }

    const sheetDefs: { name: string; w: number; h: number; frames: number }[] = [
      { name: 'glimmerfin', w: 32, h: 32, frames: 8 },
      { name: 'lanternjaw', w: 32, h: 32, frames: 16 },
      { name: 'gloamfin', w: 32, h: 32, frames: 8 },
      { name: 'flarefish', w: 32, h: 32, frames: 8 },
      { name: 'sonar-pulse', w: 128, h: 128, frames: 8 },
      { name: 'flare-bloom', w: 128, h: 128, frames: 8 },
      { name: 'trench-walls', w: 32, h: 32, frames: 19 },
    ];

    for (const def of sheetDefs) {
      const entries = byDir.get(def.name) || [];
      entries.sort((a, b) => a.index - b.index);

      const frames: HTMLImageElement[] = [];
      for (let i = 0; i < def.frames; i++) {
        const entry = entries.find(e => e.index === i);
        if (entry) {
          const img = await loadImage(entry.url);
          frames.push(img);
        } else {
          const img = new Image();
          img.width = def.w;
          img.height = def.h;
          frames.push(img);
        }
      }

      const sheet: SpriteSheet = { frames, frameW: def.w, frameH: def.h, name: def.name };
      this.sheets.set(def.name, sheet);
    }
  }

  get(name: string): SpriteSheet | undefined {
    return this.sheets.get(name);
  }
}