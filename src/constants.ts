export const STAGE_W = 1280;
export const STAGE_H = 720;
export const TILE = 32;
export const COLS = 36;
export const ROWS = 18;
export const MAZE_X = 64;
export const MAZE_Y = 80;
export const MAZE_W = COLS * TILE;
export const MAZE_H = ROWS * TILE;
export const HUD_TOP = 80;
export const HUD_BOT_Y = 656;

export const COLORS = {
  trenchBg: '#03060c',
  floor: '#0a1422',
  wall: '#16293d',
  rim: '#24506b',
  player: '#46f0e0',
  plankton: '#b8f5c8',
  sonar: '#5ef2ff',
  lure: '#ffd166',
  listener: '#c46bff',
  flarefish: '#ff7a59',
  ink: '#0b0a1f',
  text: '#e6edf3',
  textDim: '#8a94a6',
};

export const PLAYER_SPEED = 128;
export const LURE_SPEED = 116;
export const LISTENER_PATROL = 120;
export const LISTENER_ACCEL = 50;
export const LISTENER_TOP = 184;
export const LISTENER_TURN_MAX = 130;
export const FLAREFISH_SPEED = 116;
export const DRIFTER_SPEED = 64;

export const VISION_BASE = 96;
export const VISION_MAX = 160;
export const BRIGHTNESS_PER_PLANKTON = 0.34;
export const BRIGHTNESS_HALF_LIFE = 0.9;

export const SONAR_COOLDOWN = 3.5;
export const SONAR_RANGE_BASE = 9;
export const SONAR_MARK_DURATION = 1.5;

export const INK_COOLDOWN = 8;
export const INK_RADIUS = 80;
export const INK_DURATION = 3;

export const LURE_DETECT_BASE = 128;
export const LURE_DETECT_PER_G = 192;
export const LURE_LINGER = 2;
export const LURE_TELL_RANGE = 96;

export const LISTENER_HEAR_RANGE = 64;
export const LISTENER_HUNT_DURATION = 5;
export const LISTENER_PING_INTERVAL = 3;

export const FLARE_INTERVAL = 7;
export const FLARE_CHARGE = 0.5;
export const FLARE_BLOOM_DURATION = 1;
export const FLARE_RADIUS = 192;
export const FLARE_HUNT_DURATION = 4;

export const DRIFTER_INTERVAL = 25;
export const DRIFTER_LIFETIME = 12;

export const INITIAL_LIVES = 3;
export const PLANKTON_SCORE = 10;
export const DRIFTER_SCORE = 200;
export const TRENCH_BONUS = 500;

export const DEPTH_SPEED_SCALE = (d: number) => Math.min(1 + 0.08 * (d - 1), 1.40);
export const DEPTH_SONAR_RANGE = (d: number) => Math.max(5, 9 - (d - 1));

export const DIR = { N: 0, E: 1, S: 2, W: 3 } as const;
export type Dir = (typeof DIR)[keyof typeof DIR];

export const DX: Record<number, number> = { 0: 0, 1: 1, 2: 0, 3: -1 };
export const DY: Record<number, number> = { 0: -1, 1: 0, 2: 1, 3: 0 };
export const OPPOSITE: Record<number, number> = { 0: 2, 1: 3, 2: 0, 3: 1 };