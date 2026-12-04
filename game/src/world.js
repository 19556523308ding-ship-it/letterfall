// The game's rules and state, with no drawing and no browser in it: the falling letters,
// the player's word rack, spawning, catching, banking, lives and levels. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns.
import { FIELD, LETTER, LETTER_FREQUENCY, LEVEL, LIVES, STREAK_WINDOW, TRAY } from './config.js';
import { scoreWord, wordsFrom } from './words.js';

export const KIND_LETTER = 0;
export const KIND_BOMB = 1;

export const EVENT_CAUGHT = 1;
export const EVENT_MISSED = 2;
export const EVENT_BOMB = 4;
export const EVENT_BANKED = 8;
export const EVENT_INVALID = 16;
export const EVENT_OVER = 32;
export const EVENT_RACK_FULL = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const tray = { x: 0, y: FIELD.groundY - TRAY.height, width: TRAY.width, height: TRAY.height };
  const items = [];
  for (let index = 0; index < 48; index += 1) {
    items.push({ active: false, kind: KIND_LETTER, letter: 'A', x: 0, y: 0, width: 0, height: 0, speed: 0 });
  }
  const state = {
    tray,
    items,
    rack: [],
    score: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    spawnTimer: 0,
    streak: 0,
    lastBankAt: -Infinity,
    banked: [],
    feedback: '',
    feedbackKind: '',
    feedbackAt: 0,
  };

  function reset() {
    tray.x = (FIELD.width - tray.width) / 2;
    for (const item of items) item.active = false;
    state.rack = [];
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.spawnTimer = LETTER.interval;
    state.streak = 0;
    state.lastBankAt = -Infinity;
    state.banked = [];
    state.feedback = '';
    state.feedbackKind = '';
    state.feedbackAt = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].active) return items[index];
    }
    return null;
  }

  function columnX(column) {
    return (column * FIELD.width) / FIELD.columns + (FIELD.width / FIELD.columns - LETTER.size) / 2;
  }

  function fallSpeed() {
    return LETTER.speed + LETTER.speedPerLevel * (state.level - 1);
  }

  function spawnInterval() {
    return Math.max(LETTER.minInterval, LETTER.interval * LETTER.intervalScale ** (state.level - 1));
  }

  function spawnLetter() {
    const item = freeItem();
    if (item === null) return;
    const bomb = state.level >= 2 && random() < LETTER.bombChance;
    item.active = true;
    item.kind = bomb ? KIND_BOMB : KIND_LETTER;
    item.letter = bomb ? '✕' : LETTER_FREQUENCY[Math.floor(random() * LETTER_FREQUENCY.length)];
    item.width = LETTER.size;
    item.height = LETTER.size;
    item.x = columnX(Math.floor(random() * FIELD.columns));
    item.y = -LETTER.size;
    item.speed = fallSpeed() * (0.9 + random() * 0.2);
  }

  function say(text, kind) {
    state.feedback = text;
    state.feedbackKind = kind;
    state.feedbackAt = state.elapsed;
  }

  /**
   * Bank the rack as a word. The rack's letters arrive in catch order, so the bank finds
   * the longest word the rack's letters can spell (each letter used once), banks it, and
   * keeps whatever letters are left over. Returns true when a word was banked.
   */
  function bank() {
    if (state.rack.length < 3) {
      say('Need at least 3 letters', 'bad');
      return false;
    }
    const found = wordsFrom(state.rack, 1);
    if (found.length === 0) {
      say('No word in the rack yet — catch more letters', 'bad');
      return false;
    }
    const word = found[0];
    const base = scoreWord(word);
    const streak = state.elapsed - state.lastBankAt <= STREAK_WINDOW ? state.streak + 1 : 1;
    const bonus = (streak - 1) * 10;
    state.score += base + bonus;
    state.streak = streak;
    state.lastBankAt = state.elapsed;
    state.banked.push({ word: word.toUpperCase(), points: base + bonus });
    say(`+${base + bonus}  ${word.toUpperCase()}${streak > 1 ? `  (streak x${streak})` : ''}`, 'good');
    for (const letter of word.toUpperCase()) {
      state.rack.splice(state.rack.indexOf(letter), 1);
    }
    return true;
  }

  /** Drop the rack's last letter back into the rain, no penalty. */
  function dropLast() {
    if (state.rack.length === 0) return;
    state.rack.pop();
    say('Letter dropped', '');
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the
   * title screen's backdrop) things fall but nothing is caught and nothing scores.
   */
  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));

    tray.x = Math.min(FIELD.width - tray.width, Math.max(0, tray.x + direction * TRAY.speed * dt));

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnLetter();
      state.spawnTimer += spawnInterval();
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (!harmless && item.kind === KIND_LETTER) {
          state.lives -= 1;
          state.streak = 0;
          say('A letter hit the floor', 'bad');
          events |= EVENT_MISSED;
          if (state.lives <= 0) events |= EVENT_OVER;
        }
        continue;
      }
      if (!harmless && overlaps(item, tray)) {
        item.active = false;
        if (item.kind === KIND_BOMB) {
          state.rack = [];
          state.streak = 0;
          say('Ink bomb! Your rack is wiped', 'bad');
          events |= EVENT_BOMB;
        } else if (state.rack.length >= TRAY.capacity) {
          say('Rack full — bank a word first', 'bad');
          events |= EVENT_RACK_FULL;
        } else {
          state.rack.push(item.letter);
          events |= EVENT_CAUGHT;
        }
      }
    }
    return events;
  }

  return { state, reset, step, bank, dropLast };
}
