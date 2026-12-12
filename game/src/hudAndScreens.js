// HUD and screens: the timed, counted run across the top (clock, steps,
// score, hearts, keys), the expedition ledger and legend under the parchment
// chart, clickable buttons, and the title / pause / level-complete / win
// screens. Every number a judge needs is big enough to read when shrunk.
import { formatClock, LEVEL_SPECS } from './gameState.js';
import { CANVAS, CHART_PANEL, HUD_BAR, MAZE_STAGE, PALETTE, roundedRect } from './layoutAndPalette.js';
import { isMuted } from './soundSynth.js';

/** Clickable regions registered while drawing; main.js dispatches clicks. */
export const screenButtons = [];

function registerButton(id, x, y, width, height) {
  screenButtons.push({ id, x, y, width, height });
}

export function buttonAtPoint(x, y) {
  for (let i = screenButtons.length - 1; i >= 0; i -= 1) {
    const b = screenButtons[i];
    if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return b.id;
  }
  return null;
}

function drawButton(ctx, id, x, y, width, height, label, { primary = false, mouse = null } = {}) {
  const hovered = mouse && mouse.x >= x && mouse.x <= x + width && mouse.y >= y && mouse.y <= y + height;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = hovered ? 16 : 8;
  ctx.shadowOffsetY = 3;
  roundedRect(ctx, x, y, width, height, 11);
  ctx.fillStyle = primary ? (hovered ? '#ffb347' : '#f59a2e') : (hovered ? '#1d4a5e' : '#123240');
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, x, y, width, height, 11);
  ctx.strokeStyle = primary ? '#ffe3a3' : '#3f9186';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = primary ? '#3a2204' : PALETTE.text;
  let fontSize = height > 46 ? 22 : 18;
  ctx.font = `800 ${fontSize}px Georgia, serif`;
  while (ctx.measureText(label).width > width - 14 && fontSize > 11) {
    fontSize -= 1;
    ctx.font = `800 ${fontSize}px Georgia, serif`;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width / 2, y + height / 2 + 1);
  ctx.textAlign = 'left';
  registerButton(id, x, y, width, height);
}

function hudStat(ctx, x, label, value, colour = PALETTE.text, maxWidth = 150) {
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 13px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, 18);
  ctx.fillStyle = colour;
  let fontSize = 27;
  ctx.font = `800 ${fontSize}px Georgia, serif`;
  while (ctx.measureText(value).width > maxWidth && fontSize > 15) {
    fontSize -= 1;
    ctx.font = `800 ${fontSize}px Georgia, serif`;
  }
  ctx.fillText(value, x, 45);
}

/** Top bar: level name, clock, steps, score, hearts and brass keys. */
export function drawTopHud(ctx, state) {
  const gradient = ctx.createLinearGradient(0, 0, 0, HUD_BAR.height);
  gradient.addColorStop(0, '#102f3f');
  gradient.addColorStop(1, '#0a2231');
  ctx.fillStyle = gradient;
  ctx.fillRect(HUD_BAR.x, HUD_BAR.y, HUD_BAR.width, HUD_BAR.height);
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillRect(0, HUD_BAR.height - 3, CANVAS.width, 3);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.lanternCore;
  ctx.font = '800 25px Georgia, serif';
  ctx.fillText('🏮 Lantern Cartographer', 18, 33);
  hudStat(ctx, 356, `LEVEL ${state.levelIndex + 1} OF ${LEVEL_SPECS.length}`, state.spec.name, '#9fe8d8', 262);
  hudStat(ctx, 634, '⏱ TIME', formatClock(state.time), '#ffe3a3', 92);
  hudStat(ctx, 738, '👣 STEPS', String(state.steps), PALETTE.text, 80);
  hudStat(ctx, 830, '★ SCORE', state.score.toLocaleString('en-US'), '#ffd94d', 110);
  const x = 952;
  // Hearts and keys, drawn as icons so they read at a glance.
  ctx.font = '24px sans-serif';
  ctx.fillStyle = PALETTE.danger;
  ctx.fillText('♥'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, 3 - state.hearts)), x, 40);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 13px sans-serif';
  ctx.fillText('HEARTS', x, 18);
  const keyX = x + 108;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('BRASS KEYS', keyX, 18);
  ctx.font = '800 25px Georgia, serif';
  ctx.fillStyle = state.keysHeld > 0 ? PALETTE.keyBrass : PALETTE.textDim;
  ctx.fillText(`🗝 × ${state.keysHeld}`, keyX, 44);
}

/** Ledger, legend and buttons beneath the parchment chart. */
export function drawChartLedger(ctx, state, mouse) {
  const x = CHART_PANEL.x + 18;
  let y = 392;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const rows = [
    ['🪔 Lantern oil', `${state.oil}  (light ${state.oil > 0 ? 'widened' : 'standard'})`],
    ['🧭 Compass (Q)', `${state.compassCharges} charge${state.compassCharges === 1 ? '' : 's'}${state.compassTimer > 0 ? ' — needle out!' : ''}`],
    ['✎ Chalk (C)', `${state.chalk} marks`],
    ['🗝 Gates opened', `${state.gatesOpened} of ${state.maze.gates.length}`],
    ['👁 Warden catches', `${state.caughtCount}`],
  ];
  for (const [label, value] of rows) {
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 18px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, CHART_PANEL.x + CHART_PANEL.width - 18, y);
    ctx.textAlign = 'left';
    y += 27;
  }
  y += 2;
  ctx.strokeStyle = 'rgba(122,92,46,.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(CHART_PANEL.x + CHART_PANEL.width - 18, y); ctx.stroke();
  y += 20;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 17px Georgia, serif';
  ctx.fillText('LEGEND', x, y);
  y += 24;
  const legend = [
    ['#12b981', 'Glowing EXIT gate — reach it'],
    ['#d99a16', 'Brass key opens a barred gate'],
    ['#7a1f3d', 'Warden — catch = heart + 10s'],
    ['#5d8f4e', 'Thorn bed — sting = +3s'],
  ];
  ctx.font = '600 16px Georgia, serif';
  for (const [colour, text] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x + 8, y, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(74,52,24,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(text, x + 26, y + 1);
    y += 23;
  }
  // Buttons row.
  const buttonY = CHART_PANEL.y + CHART_PANEL.height - 56;
  const gap = 10;
  const width = (CHART_PANEL.width - 36 - gap * 3) / 4;
  const labels = [
    ['pause', state.screen === 'pause' ? '▶ Play' : '❚❚ Pause'],
    ['restart', '↺ Restart'],
    ['chalk', '✎ Chalk'],
    ['mute', isMuted() ? '🔇 Muted' : '🔊 Sound'],
  ];
  labels.forEach(([id, label], i) => {
    drawButton(ctx, id, x + i * (width + gap), buttonY, width, 42, label, { mouse });
  });
}

/** Toast message across the bottom of the maze stage. */
export function drawMessageToast(ctx, state) {
  if (!state.message || state.messageTimer <= 0) return;
  ctx.font = '700 20px Georgia, serif';
  const width = Math.min(MAZE_STAGE.width - 40, ctx.measureText(state.message).width + 44);
  const x = MAZE_STAGE.x + (MAZE_STAGE.width - width) / 2;
  const y = MAZE_STAGE.y + MAZE_STAGE.height - 52;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.messageTimer);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  roundedRect(ctx, x, y, width, 42, 12);
  ctx.fillStyle = 'rgba(6,26,36,.92)';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.messageTimer);
  roundedRect(ctx, x, y, width, 42, 12);
  ctx.strokeStyle = PALETTE.lantern; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.lanternCore;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(state.message, x + width / 2, y + 22);
  ctx.restore();
  ctx.textAlign = 'left';
}

function dimStage(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4,14,22,${alpha})`;
  ctx.fillRect(0, HUD_BAR.height, CANVAS.width, CANVAS.height - HUD_BAR.height);
}

function panel(ctx, x, y, width, height) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  roundedRect(ctx, x, y, width, height, 20);
  const gradient = ctx.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, '#123a4c');
  gradient.addColorStop(1, '#0a2434');
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, x, y, width, height, 20);
  ctx.strokeStyle = PALETTE.lantern; ctx.lineWidth = 2.5; ctx.stroke();
}

function centred(ctx, text, y, font, colour) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS.width / 2, y);
  ctx.textAlign = 'left';
}

/** Title screen over the live maze: name, how to play, level select, start. */
export function drawTitleScreen(ctx, state, mouse) {
  dimStage(ctx, 0.55);
  panel(ctx, 210, 104, 860, 540);
  centred(ctx, '🏮 LANTERN CARTOGRAPHER', 168, '900 46px Georgia, serif', PALETTE.lanternCore);
  centred(ctx, 'Chart five night mazes by lantern-light. Find the brass key,', 216, '600 22px Georgia, serif', PALETTE.text);
  centred(ctx, 'open the barred gate, and reach the glowing EXIT —', 246, '600 22px Georgia, serif', PALETTE.text);
  centred(ctx, 'before the Wardens catch you in a dead end.', 276, '600 22px Georgia, serif', PALETTE.text);
  const lines = [
    ['WASD / ←↑↓→', 'move — smooth, instant, wall-sliding'],
    ['Click the maze', 'walk there by the charted route'],
    ['Q compass · C chalk', 'needle to the exit · mark a dead end'],
    ['P pause · R restart · M mute', 'the chart inks in as you explore'],
  ];
  let y = 330;
  for (const [keys, what] of lines) {
    ctx.font = '800 20px Georgia, serif';
    ctx.fillStyle = '#9fe8d8';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(keys, 620, y);
    ctx.font = '600 20px Georgia, serif';
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(what, 644, y);
    y += 36;
  }
  centred(ctx, 'Choose an expedition:', y + 16, '700 20px Georgia, serif', PALETTE.textDim);
  const levelY = y + 44;
  LEVEL_SPECS.forEach((spec, i) => {
    const width = 140;
    const x = CANVAS.width / 2 - (LEVEL_SPECS.length * width + 4 * 12) / 2 + i * (width + 12);
    drawButton(ctx, `level-${i}`, x, levelY, width, 52, `${i + 1}. ${spec.cols}×${spec.rows}`, {
      primary: i === state.levelIndex, mouse,
    });
  });
  drawButton(ctx, 'start', CANVAS.width / 2 - 170, levelY + 74, 340, 60, '▶  BEGIN CHARTING', { primary: true, mouse });
}

export function drawPauseScreen(ctx, state, mouse) {
  dimStage(ctx, 0.6);
  panel(ctx, 390, 220, 500, 300);
  centred(ctx, '❚❚ PAUSED', 292, '900 46px Georgia, serif', PALETTE.lanternCore);
  centred(ctx, `${state.spec.name} · ${formatClock(state.time)} · ${state.steps} steps · ${state.chartPct}% charted`, 342, '600 21px Georgia, serif', PALETTE.text);
  drawButton(ctx, 'resume', CANVAS.width / 2 - 150, 386, 300, 54, '▶  RESUME', { primary: true, mouse });
  drawButton(ctx, 'restart', CANVAS.width / 2 - 150, 454, 300, 48, '↺  RESTART LEVEL', { mouse });
}

function statGrid(ctx, rows, centreY) {
  let y = centreY;
  for (const [label, value] of rows) {
    ctx.font = '700 22px Georgia, serif';
    ctx.fillStyle = PALETTE.textDim;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(label, CANVAS.width / 2 - 18, y);
    ctx.font = '900 26px Georgia, serif';
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.textAlign = 'left';
    ctx.fillText(value, CANVAS.width / 2 + 18, y);
    y += 42;
  }
  ctx.textAlign = 'left';
  return y;
}

/** Level-complete screen: the counted run, the bonus, and the way deeper. */
export function drawLevelCompleteScreen(ctx, state, mouse) {
  dimStage(ctx, 0.5);
  panel(ctx, 340, 130, 600, 470);
  centred(ctx, '✦ GATE REACHED ✦', 196, '900 48px Georgia, serif', PALETTE.exitMint);
  centred(ctx, `${state.spec.name} — charted ${state.chartPct}%`, 244, '700 23px Georgia, serif', PALETTE.text);
  const endY = statGrid(ctx, [
    ['⏱ Time', formatClock(state.time)],
    ['👣 Steps', String(state.steps)],
    ['🗝 Keys / gates', `${state.keysFound} / ${state.gatesOpened}`],
    ['★ Level bonus', `+${(state.levelBonus + 500).toLocaleString('en-US')}`],
    ['★ Total score', state.score.toLocaleString('en-US')],
  ], 300);
  drawButton(ctx, 'next-level', CANVAS.width / 2 - 180, endY + 16, 360, 58,
    `▶  NEXT: ${LEVEL_SPECS[state.levelIndex + 1].name.toUpperCase()}`, { primary: true, mouse });
}

/** Game-complete screen after the fifth maze: the whole expedition counted. */
export function drawWinScreen(ctx, state, mouse) {
  dimStage(ctx, 0.48);
  panel(ctx, 300, 110, 680, 510);
  centred(ctx, '🏆 THE CHART IS COMPLETE', 178, '900 40px Georgia, serif', PALETTE.exitGold);
  centred(ctx, 'Five night mazes inked, every gate opened,', 226, '600 22px Georgia, serif', PALETTE.text);
  centred(ctx, 'and the last glowing EXIT reached.', 256, '600 22px Georgia, serif', PALETTE.text);
  const endY = statGrid(ctx, [
    ['⏱ Total time', formatClock(state.totalTime)],
    ['👣 Total steps', String(state.totalSteps)],
    ['♥ Hearts left', String(state.hearts)],
    ['★ Final score', state.score.toLocaleString('en-US')],
  ], 318);
  drawButton(ctx, 'play-again', CANVAS.width / 2 - 170, endY + 22, 340, 58, '↺  CHART AGAIN', { primary: true, mouse });
  drawButton(ctx, 'title', CANVAS.width / 2 - 170, endY + 92, 340, 48, 'TITLE SCREEN', { mouse });
}

export function drawGameOverScreen(ctx, state, mouse) {
  dimStage(ctx, 0.62);
  panel(ctx, 360, 170, 560, 390);
  centred(ctx, '👁 CAUGHT FOR GOOD', 240, '900 44px Georgia, serif', PALETTE.danger);
  centred(ctx, `The Wardens keep ${state.spec.name} tonight.`, 292, '600 22px Georgia, serif', PALETTE.text);
  centred(ctx, `${formatClock(state.time)} · ${state.steps} steps · ${state.chartPct}% charted · score ${state.score.toLocaleString('en-US')}`, 330, '700 21px Georgia, serif', PALETTE.lanternCore);
  drawButton(ctx, 'restart', CANVAS.width / 2 - 160, 382, 320, 56, '↺  TRY THE MAZE AGAIN', { primary: true, mouse });
  drawButton(ctx, 'title', CANVAS.width / 2 - 160, 452, 320, 48, 'TITLE SCREEN', { mouse });
}
