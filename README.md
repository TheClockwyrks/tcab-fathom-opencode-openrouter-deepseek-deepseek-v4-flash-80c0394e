# Fathom

**Fathom** is a bioluminescent deep-sea maze chase for the browser. You are a small glowing forager threading the flooded corridors of a pitch-dark trench, grazing drifting plankton while three very different predators hunt you. The trench is dark: you only know what your own light has touched or what a sonar pulse has revealed.

## How to install and build

```bash
npm ci          # Install dependencies (requires Node.js and npm)
npm run build   # Build the static site into dist/
```

Serve the `dist/` directory with any static file server.

## Controls

| Key | Action |
|---|---|
| Arrow keys / WASD | Move |
| Space | Sonar pulse |
| Shift | Ink cloud |
| Esc / P | Pause |

In menus: Arrow keys / WASD to navigate, Enter / Space to select, Esc to go back.

## Development

```bash
npm run dev     # Start Vite dev server with hot reload
```

## The predators

- **The Lure** (amber) — hunts by your light. Eat less to stay dim and hard to find. Use ink to blind it.
- **The Listener** (violet) — hunts by sound. Your sonar pulse draws it. Juke it at corners — it overshoots when moving fast.
- **The Flarefish** (orange) — flares periodically to find you. Hide behind walls or drop ink before the bloom.