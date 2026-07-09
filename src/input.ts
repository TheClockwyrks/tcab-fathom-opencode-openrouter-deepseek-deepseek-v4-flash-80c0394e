export class Input {
  keys: Set<string> = new Set();
  justPressed: Set<string> = new Set();

  constructor() {
    addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Shift','Escape','p','P','w','W','a','A','s','S','d','D','Enter','Tab'].includes(e.key)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.key)) {
        this.justPressed.add(e.key);
      }
      this.keys.add(e.key);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.key);
    });
  }

  clearFrame() {
    this.justPressed.clear();
  }

  isDown(key: string): boolean {
    return this.keys.has(key);
  }

  wasPressed(key: string): boolean {
    return this.justPressed.has(key);
  }

  getDir(): number | null {
    const up = this.isDown('ArrowUp') || this.isDown('w') || this.isDown('W');
    const down = this.isDown('ArrowDown') || this.isDown('s') || this.isDown('S');
    const left = this.isDown('ArrowLeft') || this.isDown('a') || this.isDown('A');
    const right = this.isDown('ArrowRight') || this.isDown('d') || this.isDown('D');
    if (up) return 0;
    if (down) return 2;
    if (left) return 3;
    if (right) return 1;
    return null;
  }

  getMenuNav(): number {
    const up = this.wasPressed('ArrowUp') || this.wasPressed('w') || this.wasPressed('W');
    const down = this.wasPressed('ArrowDown') || this.wasPressed('s') || this.wasPressed('S');
    if (up) return -1;
    if (down) return 1;
    return 0;
  }
}