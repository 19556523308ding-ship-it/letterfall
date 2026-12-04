// LETTERFALL: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Letters rain down in 8 columns; the player slides a word rack along the
// ground to catch them, then banks real words from the rack before it fills up.
export const FIELD = { width: 1280, height: 720, groundY: 664, columns: 8 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const TRAY = {
  width: 216,
  height: 30,
  speed: 720,
  capacity: 7,
};

export const LIVES = 3;

export const LETTER = {
  size: 46,
  /** Pixels a second at level 1; grows with LEVEL.speedPerLevel. */
  speed: 185,
  speedPerLevel: 20,
  /** Seconds between spawns at level 1; shrinks with LEVEL.intervalScale. */
  interval: 0.72,
  intervalScale: 0.92,
  minInterval: 0.32,
  /** Chance a spawn is an ink bomb (level 2 and up). */
  bombChance: 0.08,
};

/** Seconds of play per level, and the last level: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 20, max: 10 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 48;

/** Banking a word within this many seconds of the previous bank grows the streak. */
export const STREAK_WINDOW = 8;

/** Scrabble-like values: rare letters pay more, so long words with rare letters win. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** How often each letter shows up in the rain, roughly English frequency. */
export const LETTER_FREQUENCY =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

export const PALETTE = {
  backdrop: '#10141f',
  sky: '#1c2230',
  skyTop: '#27335a',
  skyBottom: '#131826',
  glowBlue: 'rgba(88,120,220,0.20)',
  glowGold: 'rgba(242,201,76,0.13)',
  ground: '#2a3040',
  groundTop: '#333c52',
  groundBottom: '#202635',
  groundLine: '#4a5878',
  tray: '#f2c94c',
  trayLight: '#ffe89a',
  trayDark: '#b8860b',
  trayEdge: '#7a5a08',
  letter: '#eef1f5',
  letterLight: '#ffffff',
  letterDark: '#b9c0cf',
  letterRare: '#ffd166',
  letterRareLight: '#ffe89a',
  letterRareDark: '#d99a16',
  bomb: '#e5534b',
  bombLight: '#ff8a80',
  bombDark: '#a52a24',
  bombText: '#ffffff',
  panel: '#252b38',
  panelTop: '#303a52',
  panelBottom: '#1e2434',
  panelEdge: '#4c5a7d',
  text: '#eef1f5',
  muted: '#9aa3b5',
  good: '#7ee787',
  bad: '#ff7b72',
  hint: '#8fc6ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letterfall.best';
