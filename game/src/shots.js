// The screenshot scenes behind ?shot=start|play|word|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the lowest falling letter, bank whenever the rack can spell a word), so the frame
// is what a short game really looks like and the same seed always gives the same frame.
import { FIELD, STEP, TRAY } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { wordsFrom } from './words.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const WORD_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.2;

/** Seconds until moving in `direction` (-1, 0, 1) runs the rack into a letter it would miss. */
function timeToMiss(state, direction, horizon) {
  const tray = state.tray;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - tray.width, Math.max(0, tray.x + direction * TRAY.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== 0) continue;
      const y = item.y + item.speed * t;
      if (y > FIELD.groundY) {
        const centre = item.x + item.width / 2;
        if (centre < x || centre > x + tray.width) return t;
      }
    }
  }
  return Infinity;
}

/** Steer toward the lowest falling letter; bank whenever the rack can spell a word. */
function autopilot(world, horizon) {
  const state = world.state;
  let lowest = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind === 0 && (lowest === null || item.y > lowest.y)) lowest = item;
  }
  if (lowest === null) return 0;
  const target = lowest.x + lowest.width / 2;
  const centre = state.tray.x + state.tray.width / 2;
  const wanted = target > centre + 10 ? 1 : target < centre - 10 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToMiss(state, wanted, horizon);
  for (const direction of [0, -1, 1]) {
    const time = timeToMiss(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  return best;
}

/**
 * Screenshot staging only: top the rain up with a few extra falling letters so a still
 * frame shows the busy field a player actually plays in. This runs after the simulated
 * game is finished, purely to compose the picture — it changes no rule and no score.
 */
function addRain(state, letters) {
  const specs = [
    [0, 320], [1, 170], [2, 430], [3, 140], [4, 300], [5, 470], [6, 350], [7, 170],
  ];
  let used = 0;
  for (const item of state.items) {
    if (used >= letters.length) break;
    if (item.active) continue;
    const [column, y] = specs[used % specs.length];
    // Never stack a staged letter on top of one the game itself left in that lane.
    const x = (column * FIELD.width) / FIELD.columns + (FIELD.width / FIELD.columns - 46) / 2;
    if (state.items.some((other) => other.active && Math.abs(other.x - x) < 4 && Math.abs(other.y - y) < 70)) {
      used += 1;
      continue;
    }
    item.active = true;
    item.kind = 0;
    item.letter = letters[used];
    item.width = 46;
    item.height = 46;
    item.x = (column * FIELD.width) / FIELD.columns + (FIELD.width / FIELD.columns - 46) / 2;
    item.y = y;
    item.speed = 200;
    used += 1;
  }
}

/** Screenshot staging only: if the simulated rack ended short, fill it to a busy handful. */
function fillRack(state, letters) {
  for (const letter of letters) {
    if (state.rack.length >= 6) break;
    state.rack.push(letter);
  }
}

/**
 * Set `world` to the named scene (start, play, word or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'word' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'word') {
    // Play the play scene's way (hold each bank until the rack can spell 4+ letters or
    // is full) and stop right after the first 4+ letter bank, letting the rain fall a
    // moment more (harmlessly, so no floor miss overwrites the +points feedback), so
    // the screenshot shows a real, meaty bank with its points float readable.
    for (let index = 0; index < WORD_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world, HORIZON_PLAY), false);
      const candidate = wordsFrom(world.state.rack, 1)[0];
      if (candidate && (candidate.length >= 4 || world.state.rack.length >= TRAY.capacity)) {
        const bankedBefore = world.state.banked.length;
        if (world.bank() && world.state.banked.length > bankedBefore
          && world.state.banked[world.state.banked.length - 1].word.length >= 4) {
          for (let extra = 0; extra < 0.6 / STEP; extra += 1) world.step(STEP, 0, true);
          addRain(world.state, 'METAR');
          return { screen: SCREEN_PLAY, best: world.state.score };
        }
      } else if (world.state.rack.length >= TRAY.capacity) {
        world.dropLast();
      }
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play') {
    // A busier, later moment than the old first-bank frame: hold banks until the rack can
    // spell something of 4+ letters (or is full), so the rack in the shot is well stocked.
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world, HORIZON_PLAY), false);
      const candidate = wordsFrom(world.state.rack, 1)[0];
      if (candidate && (candidate.length >= 4 || world.state.rack.length >= TRAY.capacity)) world.bank();
      else if (world.state.rack.length >= TRAY.capacity) world.dropLast();
      if (events & EVENT_OVER) break;
    }
    if (world.state.lives > 0) {
      fillRack(world.state, 'STARE');
      addRain(world.state, 'QZMETARION');
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const limit = END_LIMIT_SECONDS;
  const horizon = HORIZON_END;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world, horizon), false);
    // Bank whenever the rack can spell a word (even a hurried player banks the obvious ones);
    // when the rack is full of letters that spell nothing, drop one to make room.
    if (wordsFrom(world.state.rack, 1).length > 0) world.bank();
    else if (world.state.rack.length >= TRAY.capacity) world.dropLast();
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
