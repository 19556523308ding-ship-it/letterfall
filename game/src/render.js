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

function isRare(letter) {
  return (LETTER_VALUES[letter] ?? 1) >= 4;
}

/** Body colours (light, mid, dark) for a tile face: gold for rare letters, red for bombs. */
function tileColours(ctx, item) {
  if (item.kind === 1) return [PALETTE.bombLight, PALETTE.bomb, PALETTE.bombDark];
  if (isRare(item.letter)) return [PALETTE.letterRareLight, PALETTE.letterRare, PALETTE.letterRareDark];
  return [PALETTE.letterLight, PALETTE.letter, PALETTE.letterDark];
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
    // Layered sky: a vertical gradient, two soft glows, and gently shaded letter lanes,
    // so the field reads as a place rather than a flat dark rectangle.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.sky);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    for (const [gx, gy, radius, colour] of [
      [300, 130, 340, PALETTE.glowBlue],
      [990, 90, 300, PALETTE.glowBlue],
      [640, 640, 380, PALETTE.glowGold],
    ]) {
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
      glow.addColorStop(0, colour);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
    }
    const columnWidth = FIELD.width / FIELD.columns;
    for (let column = 0; column < FIELD.columns; column += 1) {
      if (column % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        ctx.fillRect(column * columnWidth, 0, columnWidth, FIELD.groundY);
      }
    }
    ctx.strokeStyle = 'rgba(160,180,230,0.10)';
    ctx.lineWidth = 1;
    for (let column = 1; column < FIELD.columns; column += 1) {
      const x = column * columnWidth;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.groundY);
      ctx.stroke();
    }
    const ground = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    ground.addColorStop(0, PALETTE.groundTop);
    ground.addColorStop(1, PALETTE.groundBottom);
    ctx.fillStyle = ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.save();
    ctx.shadowColor = 'rgba(120,150,230,0.55)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
    ctx.restore();
  }

  function drawTileFace(x, y, size, radius, light, mid, dark) {
    // A physical tile: a darker slab peeking out at the bottom gives it thickness,
    // a light-to-dark gradient gives it a face, and a top highlight catches the light.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = dark;
    roundRect(ctx, x, y + 3, size, size, radius);
    ctx.fill();
    ctx.restore();
    const face = ctx.createLinearGradient(x, y, x, y + size);
    face.addColorStop(0, light);
    face.addColorStop(0.5, mid);
    face.addColorStop(1, dark);
    ctx.fillStyle = face;
    roundRect(ctx, x, y, size, size, radius);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    roundRect(ctx, x + 4, y + 3, size - 8, size * 0.32, radius - 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,18,0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, size - 1, size - 1, radius);
    ctx.stroke();
  }

  function drawTile(item) {
    const [light, mid, dark] = tileColours(ctx, item);
    drawTileFace(item.x, item.y, item.width, 9, light, mid, dark);
    ctx.fillStyle = item.kind === 1 ? PALETTE.bombText : '#141821';
    ctx.font = `bold 30px ${FONT}`;
    ctx.textBaseline = 'middle';
    centreText(ctx, item.letter, item.x + item.width / 2, item.y + item.height / 2 + 2);
    if (item.kind !== 1) {
      ctx.fillStyle = 'rgba(20,24,33,0.6)';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText(String(LETTER_VALUES[item.letter] ?? 1), item.x + item.width - 14, item.y + item.height - 8);
    }
  }

  function drawRack(state) {
    const tray = state.tray;
    // A banked word a moment ago sets the whole rack glowing gold.
    const glow = state.feedbackKind === 'good' && state.elapsed - state.feedbackAt < 0.9;
    ctx.save();
    if (glow) {
      ctx.shadowColor = 'rgba(255,209,102,0.95)';
      ctx.shadowBlur = 30;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
    }
    ctx.fillStyle = PALETTE.trayEdge;
    roundRect(ctx, tray.x - 5, tray.y - 5, tray.width + 10, tray.height + 10, 12);
    ctx.fill();
    ctx.restore();
    const metal = ctx.createLinearGradient(0, tray.y, 0, tray.y + tray.height);
    metal.addColorStop(0, PALETTE.trayLight);
    metal.addColorStop(0.45, PALETTE.tray);
    metal.addColorStop(1, PALETTE.trayDark);
    ctx.fillStyle = metal;
    roundRect(ctx, tray.x, tray.y, tray.width, tray.height, 9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    roundRect(ctx, tray.x + 5, tray.y + 3, tray.width - 10, 6, 3);
    ctx.fill();
    // The rack's letters sit on the tray as little raised tiles, in a recessed slot strip;
    // empty slots stay as dark insets so a half-full rack still reads at a glance.
    const slot = 27;
    const total = TRAY.capacity * slot + (TRAY.capacity - 1) * 3;
    let x = tray.x + (tray.width - total) / 2;
    const y = tray.y - 38;
    ctx.fillStyle = 'rgba(70,48,0,0.35)';
    roundRect(ctx, x - 5, y - 4, total + 10, slot + 8, 9);
    ctx.fill();
    for (let slotIndex = 0; slotIndex < TRAY.capacity; slotIndex += 1) {
      if (slotIndex < state.rack.length) {
        const letter = state.rack[slotIndex];
        const colours = isRare(letter)
          ? [PALETTE.letterRareLight, PALETTE.letterRare, PALETTE.letterRareDark]
          : [PALETTE.letterLight, PALETTE.letter, PALETTE.letterDark];
        drawTileFace(x, y, slot, 6, colours[0], colours[1], colours[2]);
        ctx.fillStyle = '#141821';
        ctx.font = `bold 19px ${FONT}`;
        ctx.textBaseline = 'middle';
        centreText(ctx, letter, x + slot / 2, y + slot / 2 + 1);
      } else {
        ctx.fillStyle = 'rgba(30,24,8,0.4)';
        roundRect(ctx, x, y, slot, slot, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,190,0.4)';
        ctx.lineWidth = 1.5;
        roundRect(ctx, x, y, slot, slot, 6);
        ctx.stroke();
      }
      x += slot + 3;
    }
    ctx.fillStyle = '#c9d1e0';
    ctx.font = `14px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    centreText(ctx, 'your rack — ENTER banks a word · BACKSPACE drops a letter', FIELD.width / 2, FIELD.height - 12);
  }

  function drawPill(x, y, width, height) {
    ctx.fillStyle = 'rgba(13,17,27,0.55)';
    roundRect(ctx, x, y, width, height, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,170,220,0.22)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, width, height, 10);
    ctx.stroke();
  }

  function drawHud(state, best) {
    drawPill(14, 12, 252, 62);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`SCORE ${state.score}`, 26, 46);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${best}`, 26, 68);
    drawPill(FIELD.width - 178, 12, 164, 62);
    ctx.font = `bold 21px ${FONT}`;
    const lives = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, 3 - state.lives));
    const livesWidth = ctx.measureText(lives).width;
    ctx.fillStyle = PALETTE.bad;
    ctx.fillText(lives, FIELD.width - 26 - livesWidth, 42);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`LEVEL ${state.level}`, FIELD.width - 26 - ctx.measureText(`LEVEL ${state.level}`).width, 66);
    if (state.streak > 1) {
      ctx.save();
      ctx.shadowColor = 'rgba(126,231,135,0.7)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = PALETTE.good;
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillText(`STREAK x${state.streak}`, FIELD.width / 2 - ctx.measureText(`STREAK x${state.streak}`).width / 2, 42);
      ctx.restore();
    }
  }

  function drawFeedback(state) {
    if (!state.feedback || state.elapsed - state.feedbackAt > 2.5) return;
    const alpha = Math.min(1, (2.5 - (state.elapsed - state.feedbackAt)) / 0.8);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold 33px ${FONT}`;
    const width = ctx.measureText(state.feedback).width;
    drawPill(FIELD.width / 2 - width / 2 - 20, 84, width + 40, 52);
    ctx.shadowColor = state.feedbackKind === 'good' ? 'rgba(126,231,135,0.8)' : state.feedbackKind === 'bad' ? 'rgba(255,123,114,0.8)' : 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = state.feedbackKind === 'good' ? PALETTE.good : state.feedbackKind === 'bad' ? PALETTE.bad : PALETTE.text;
    ctx.textBaseline = 'alphabetic';
    centreText(ctx, state.feedback, FIELD.width / 2, 122);
    ctx.restore();
  }

  function drawHints(state) {
    if (state.rack.length < 2) return;
    const hints = wordsFrom(state.rack, 3);
    if (hints.length === 0) return;
    ctx.font = `bold 17px ${FONT}`;
    const text = `you can spell: ${hints.join(' · ').toUpperCase()}`;
    const width = ctx.measureText(text).width;
    drawPill(FIELD.width / 2 - width / 2 - 16, FIELD.groundY - 84, width + 32, 34);
    ctx.fillStyle = PALETTE.hint;
    ctx.textBaseline = 'alphabetic';
    centreText(ctx, text, FIELD.width / 2, FIELD.groundY - 60);
  }

  function drawBanked(state) {
    if (state.banked.length === 0) return;
    const recent = state.banked.slice(-5);
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    recent.forEach((entry, index) => {
      ctx.fillStyle = index === recent.length - 1 ? PALETTE.text : PALETTE.muted;
      ctx.font = `${index === recent.length - 1 ? 'bold ' : ''}15px ${FONT}`;
      ctx.fillText(`${entry.word}  +${entry.points}`, FIELD.width - 24, 106 + index * 24);
    });
    ctx.textAlign = 'left';
  }

  function drawPanel(x, y, width, height) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 8;
    const panel = ctx.createLinearGradient(0, y, 0, y + height);
    panel.addColorStop(0, PALETTE.panelTop);
    panel.addColorStop(1, PALETTE.panelBottom);
    ctx.fillStyle = panel;
    roundRect(ctx, x, y, width, height, 16);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    roundRect(ctx, x + 6, y + 5, width - 12, 18, 9);
    ctx.fill();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(16,20,31,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(260, 88, 760, 544);
    ctx.save();
    ctx.shadowColor = 'rgba(242,201,76,0.45)';
    ctx.shadowBlur = 22;
    const title = ctx.createLinearGradient(0, 118, 0, 182);
    title.addColorStop(0, PALETTE.trayLight);
    title.addColorStop(1, PALETTE.tray);
    ctx.fillStyle = title;
    ctx.font = `bold 76px ${FONT}`;
    centreText(ctx, 'LETTERFALL', FIELD.width / 2, 180);
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    centreText(ctx, 'Letters rain. Catch them. Spell words. Bank them.', FIELD.width / 2, 222);
    ctx.fillStyle = '#d5dbe8';
    ctx.font = `20px ${FONT}`;
    const rules = [
      '← → or mouse — slide the gold rack, catch the falling letters.',
      'ENTER — bank the longest word your rack can spell (3+ letters).',
      'Score = letter values × word length. Bank fast to build a streak.',
      'A letter that hits the floor costs a life. You have three.',
      'Ink bombs (✕) wipe your rack — let them fall!',
    ];
    rules.forEach((line, index) => {
      centreText(ctx, line, FIELD.width / 2, 282 + index * 42);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    centreText(ctx, `The word book holds ${WORD_COUNT.toLocaleString('en-US')} words · BACKSPACE drops a letter`, FIELD.width / 2, 502);
    ctx.fillStyle = PALETTE.hint;
    ctx.font = `bold 20px ${FONT}`;
    centreText(ctx, 'The twist: the letters fall — you build the words.', FIELD.width / 2, 540);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 25px ${FONT}`;
    centreText(ctx, 'Press ENTER to play', FIELD.width / 2, 584);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    const footer = best > 0 ? `Best score: ${best} · P pauses · R restarts · no install, no network` : 'P pauses · R restarts · no install, no network';
    centreText(ctx, footer, FIELD.width / 2, 614);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16,20,31,0.62)';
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
    ctx.fillStyle = 'rgba(16,20,31,0.68)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(350, 108, 580, 504);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 56px ${FONT}`;
    centreText(ctx, 'GAME OVER', FIELD.width / 2, 192);
    ctx.save();
    ctx.shadowColor = 'rgba(242,201,76,0.4)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.tray;
    ctx.font = `bold 34px ${FONT}`;
    centreText(ctx, `Score ${state.score}`, FIELD.width / 2, 248);
    ctx.restore();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    centreText(ctx, `Best ${Math.max(best, state.score)}  ·  Level ${state.level}  ·  ${state.banked.length} words banked`, FIELD.width / 2, 286);
    if (state.banked.length > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 18px ${FONT}`;
      const bestWords = [...state.banked].sort((a, b) => b.points - a.points).slice(0, 5);
      centreText(ctx, 'Your best words', FIELD.width / 2, 336);
      bestWords.forEach((entry, index) => {
        ctx.fillStyle = index === 0 ? PALETTE.tray : PALETTE.muted;
        ctx.font = `${index === 0 ? 'bold ' : ''}18px ${FONT}`;
        centreText(ctx, `${entry.word}  +${entry.points}`, FIELD.width / 2, 368 + index * 30);
      });
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 23px ${FONT}`;
    centreText(ctx, 'Press ENTER to play again', FIELD.width / 2, 556);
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
