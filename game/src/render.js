// Everything the player sees, painted on one canvas: the rain, the rack, the HUD, and the
// four screens (title, play, paused, game over). The world never draws; the renderer never
// changes the world. The playfield is a fixed 1280x720 logical area scaled to the window.
import { FIELD, FONT, LETTER, LETTER_VALUES, PALETTE, TRAY } from './config.js';
import { WORD_COUNT, wordsFrom } from './words.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function centreText(ctx, text, x, y) {
  const width = ctx.measureText(text).width;
  ctx.fillText(text, x - width / 2, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth * dpr;
    const height = canvas.clientHeight * dpr;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (width - FIELD.width * scale) / 2, (height - FIELD.height * scale) / 2);
  }

  function drawBackdrop() {
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let column = 1; column < FIELD.columns; column += 1) {
      const x = (column * FIELD.width) / FIELD.columns;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.groundY);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
  }

  function drawTile(item) {
    const rare = (LETTER_VALUES[item.letter] ?? 1) >= 4;
    ctx.fillStyle = item.kind === 1 ? PALETTE.bomb : rare ? PALETTE.letterRare : PALETTE.letter;
    roundRect(ctx, item.x, item.y, item.width, item.height, 8);
    ctx.fill();
    ctx.fillStyle = item.kind === 1 ? PALETTE.bombText : '#141821';
    ctx.font = `bold 30px ${FONT}`;
    ctx.textBaseline = 'middle';
    centreText(ctx, item.letter, item.x + item.width / 2, item.y + item.height / 2 + 1);
    if (item.kind !== 1) {
      ctx.fillStyle = 'rgba(20,24,33,0.55)';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText(String(LETTER_VALUES[item.letter] ?? 1), item.x + item.width - 14, item.y + item.height - 8);
    }
  }

  function drawRack(state) {
    const tray = state.tray;
    ctx.fillStyle = PALETTE.trayEdge;
    roundRect(ctx, tray.x - 4, tray.y - 4, tray.width + 8, tray.height + 8, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.tray;
    roundRect(ctx, tray.x, tray.y, tray.width, tray.height, 8);
    ctx.fill();
    // The rack's letters sit on the tray as tiles, with empty slots outlined.
    const slot = 27;
    const total = TRAY.capacity * slot + (TRAY.capacity - 1) * 3;
    let x = tray.x + (tray.width - total) / 2;
    const y = tray.y - 36;
    for (let slotIndex = 0; slotIndex < TRAY.capacity; slotIndex += 1) {
      if (slotIndex < state.rack.length) {
        const letter = state.rack[slotIndex];
        ctx.fillStyle = (LETTER_VALUES[letter] ?? 1) >= 4 ? PALETTE.letterRare : PALETTE.letter;
        roundRect(ctx, x, y, slot, slot, 6);
        ctx.fill();
        ctx.fillStyle = '#141821';
        ctx.font = `bold 19px ${FONT}`;
        ctx.textBaseline = 'middle';
        centreText(ctx, letter, x + slot / 2, y + slot / 2 + 1);
      } else {
        ctx.strokeStyle = 'rgba(238,241,245,0.35)';
        ctx.lineWidth = 1.5;
        roundRect(ctx, x, y, slot, slot, 6);
        ctx.stroke();
      }
      x += slot + 3;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    centreText(ctx, 'your rack — ENTER banks a word · BACKSPACE drops a letter', FIELD.width / 2, FIELD.height - 12);
  }

  function drawHud(state, best) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`SCORE ${state.score}`, 24, 40);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${best}`, 24, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    const lives = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, 3 - state.lives));
    const livesWidth = ctx.measureText(lives).width;
    ctx.fillStyle = PALETTE.bad;
    ctx.fillText(lives, FIELD.width - 24 - livesWidth, 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`LEVEL ${state.level}`, FIELD.width - 24 - ctx.measureText(`LEVEL ${state.level}`).width, 64);
    if (state.streak > 1) {
      ctx.fillStyle = PALETTE.good;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(`STREAK x${state.streak}`, FIELD.width / 2 - ctx.measureText(`STREAK x${state.streak}`).width / 2, 40);
    }
  }

  function drawFeedback(state) {
    if (!state.feedback || state.elapsed - state.feedbackAt > 2.5) return;
    const alpha = Math.min(1, (2.5 - (state.elapsed - state.feedbackAt)) / 0.8);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = state.feedbackKind === 'good' ? PALETTE.good : state.feedbackKind === 'bad' ? PALETTE.bad : PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    centreText(ctx, state.feedback, FIELD.width / 2, 116);
    ctx.globalAlpha = 1;
  }

  function drawHints(state) {
    if (state.rack.length < 2) return;
    const hints = wordsFrom(state.rack, 3);
    if (hints.length === 0) return;
    ctx.fillStyle = PALETTE.hint;
    ctx.font = `15px ${FONT}`;
    centreText(ctx, `you can spell: ${hints.join(' · ').toUpperCase()}`, FIELD.width / 2, FIELD.groundY - 52);
  }

  function drawBanked(state) {
    if (state.banked.length === 0) return;
    const recent = state.banked.slice(-5);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    recent.forEach((entry, index) => {
      ctx.fillText(`${entry.word}  +${entry.points}`, FIELD.width - 24, 100 + index * 22);
    });
    ctx.textAlign = 'left';
  }

  function drawPanel(x, y, width, height) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 14);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(20,24,33,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(290, 92, 700, 536);
    ctx.fillStyle = PALETTE.tray;
    ctx.font = `bold 64px ${FONT}`;
    centreText(ctx, 'LETTERFALL', FIELD.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    centreText(ctx, 'Letters rain. Catch them. Spell words. Bank them.', FIELD.width / 2, 206);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    const rules = [
      'Move the gold rack with ← → or the mouse. Letters you catch land on it.',
      'Press ENTER to bank the longest word your rack can spell — 3 letters or more.',
      'A banked word scores its letter values × its length. Bank fast to build a streak.',
      'A letter that hits the floor costs a life. Three lives, then the rain wins.',
      'Ink bombs (✕) wipe your rack if you catch one — let them fall.',
      `The word book holds ${WORD_COUNT.toLocaleString('en-US')} words. Backspace drops a letter.`,
    ];
    rules.forEach((line, index) => {
      centreText(ctx, line, FIELD.width / 2, 252 + index * 30);
    });
    ctx.fillStyle = PALETTE.hint;
    ctx.font = `bold 17px ${FONT}`;
    centreText(ctx, 'The twist: the letters fall — you build the words.', FIELD.width / 2, 452);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    centreText(ctx, 'Press ENTER to play', FIELD.width / 2, 512);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      centreText(ctx, `Best score: ${best}`, FIELD.width / 2, 548);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    centreText(ctx, 'P pauses · R restarts · no install, no network', FIELD.width / 2, 592);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,24,33,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(440, 250, 400, 180);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 36px ${FONT}`;
    centreText(ctx, 'PAUSED', FIELD.width / 2, 318);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    centreText(ctx, 'Press P or ENTER to keep playing', FIELD.width / 2, 362);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(20,24,33,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(360, 120, 560, 480);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 52px ${FONT}`;
    centreText(ctx, 'GAME OVER', FIELD.width / 2, 196);
    ctx.fillStyle = PALETTE.tray;
    ctx.font = `bold 30px ${FONT}`;
    centreText(ctx, `Score ${state.score}`, FIELD.width / 2, 248);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    centreText(ctx, `Best ${Math.max(best, state.score)}  ·  Level ${state.level}  ·  ${state.banked.length} words banked`, FIELD.width / 2, 284);
    if (state.banked.length > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `16px ${FONT}`;
      const bestWords = [...state.banked].sort((a, b) => b.points - a.points).slice(0, 5);
      centreText(ctx, 'Your best words', FIELD.width / 2, 330);
      ctx.fillStyle = PALETTE.muted;
      bestWords.forEach((entry, index) => {
        centreText(ctx, `${entry.word}  +${entry.points}`, FIELD.width / 2, 360 + index * 26);
      });
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    centreText(ctx, 'Press ENTER to play again', FIELD.width / 2, 540);
  }

  function draw(state, screen, best) {
    fit();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawBackdrop();
    for (const item of state.items) {
      if (item.active) drawTile(item);
    }
    drawRack(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PLAY) {
      drawHints(state);
      drawBanked(state);
      drawFeedback(state);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}
