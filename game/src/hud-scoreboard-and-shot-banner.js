// hud-scoreboard-and-shot-banner.js — everything the broadcast puts on
// screen: the title plate, the end-by-end scoreboard with the hammer
// marker, the END / HAMMER / COUNTING panel, the weight meter with its
// guard-draw-takeout bands, curl and shot-call buttons, the sweeping
// indicator, big shot banners, and the title / help / pause / end-of-end
// / champion screens. Buttons register their rectangles into ui.buttons
// for the main loop's click handling.

import {
  STAGE_W, MATCH_ENDS, TEAMS, WEIGHT_BANDS, CALL_TARGET_WEIGHT, CURL,
  DIFFICULTIES, clamp,
} from './rink-geometry-and-teams.js';
import { matchTotals, endLabel } from './match-state-and-rules.js';
import { roundRect, drawStone } from './ice-sheet-and-arena-render.js';

const FONT = '"Arial Narrow", "Noto Sans SemiCondensed", Arial, sans-serif';

export function drawButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
  ui.buttons.push({ id, x, y, w, h });
  const hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  ctx.save();
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = opts.active
    ? (opts.color || '#ffc53d')
    : hover ? 'rgba(90,150,220,0.85)' : 'rgba(22,48,82,0.92)';
  ctx.fill();
  ctx.strokeStyle = opts.active ? 'rgba(255,255,255,0.9)' : 'rgba(140,210,255,0.55)';
  ctx.lineWidth = opts.active ? 2.4 : 1.6;
  ctx.stroke();
  ctx.fillStyle = opts.active ? '#14263f' : '#eaf4ff';
  ctx.font = `800 ${opts.fontSize || 16}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  return hover;
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(8,24,46,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.45)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

// A little hammer, drawn — the last-stone advantage marker.
export function drawHammerIcon(ctx, x, y, scale = 1, color = '#ffc53d') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#c98d4e';
  roundRect(ctx, -2.6, -2, 5.2, 19, 2.4);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, -11, -11, 22, 10, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(-11, -11, 22, 3);
  ctx.restore();
}

// End-by-end score table; reused small in the top bar and large on the
// end-of-end and champion screens.
export function drawScoreTable(ctx, match, x, y, cellW, rowH, opts = {}) {
  const totals = matchTotals(match);
  const nameW = opts.nameW || 118;
  const ends = Math.max(MATCH_ENDS, match.scores.ruby.length);
  const totalW = nameW + ends * cellW + cellW * 1.25;
  ctx.save();
  // Header: end numbers.
  ctx.font = `700 ${Math.round(rowH * 0.52)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(200,228,255,0.85)';
  ctx.fillText(opts.headerLabel || 'END', x + nameW / 2, y + rowH * 0.5);
  for (let e = 1; e <= ends; e++) {
    const cx = x + nameW + (e - 0.5) * cellW;
    if (e === match.end && !opts.final) {
      ctx.fillStyle = 'rgba(255,197,61,0.30)';
      roundRect(ctx, cx - cellW / 2 + 2, y + 2, cellW - 4, rowH * 3 - 4, 6);
      ctx.fill();
    }
    ctx.fillStyle = e === match.end && !opts.final ? '#ffc53d' : 'rgba(200,228,255,0.85)';
    ctx.fillText(e > MATCH_ENDS ? 'X' : String(e), cx, y + rowH * 0.5);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TOTAL', x + nameW + ends * cellW + cellW * 0.62, y + rowH * 0.5);
  // Team rows.
  ['ruby', 'sapphire'].forEach((teamId, row) => {
    const team = TEAMS[teamId];
    const ry = y + rowH * (row + 1);
    ctx.beginPath();
    ctx.arc(x + 13, ry + rowH / 2, 7, 0, Math.PI * 2);
    ctx.fillStyle = team.stone;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(rowH * 0.58)}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(team.name, x + 26, ry + rowH / 2 + 1);
    if (match.hammer === teamId && !opts.final) {
      drawHammerIcon(ctx, x + nameW - 9, ry + rowH / 2, rowH / 36);
    }
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(rowH * 0.62)}px ${FONT}`;
    for (let e = 0; e < ends; e++) {
      const v = match.scores[teamId][e];
      ctx.fillStyle = v ? '#ffffff' : 'rgba(200,228,255,0.45)';
      ctx.fillText(v === undefined ? '·' : String(v), x + nameW + (e + 0.5) * cellW, ry + rowH / 2 + 1);
    }
    ctx.fillStyle = '#ffc53d';
    ctx.font = `900 ${Math.round(rowH * 0.85)}px ${FONT}`;
    ctx.fillText(String(totals[teamId]), x + nameW + ends * cellW + cellW * 0.62, ry + rowH / 2 + 1);
  });
  // Row separators.
  ctx.strokeStyle = 'rgba(140,210,255,0.28)';
  ctx.lineWidth = 1.2;
  for (let r = 1; r <= 2; r++) {
    ctx.beginPath();
    ctx.moveTo(x + 6, y + rowH * r);
    ctx.lineTo(x + totalW - 6, y + rowH * r);
    ctx.stroke();
  }
  ctx.restore();
  return totalW;
}

// ---------- top broadcast bar ----------
export function drawTopBar(ctx, G, t) {
  // Title plate.
  panel(ctx, 14, 10, 380, 96);
  drawStone(ctx, { team: 'ruby', x: 52, y: 58, angle: -0.6, seed: 5, number: 0 }, t, { scale: 1.25, hideNumber: true });
  drawStone(ctx, { team: 'sapphire', x: 88, y: 58, angle: 0.7, seed: 9, number: 0 }, t, { scale: 1.25, hideNumber: true });
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 29px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('GLACIER HOUSE', 120, 52);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `700 12.5px ${FONT}`;
  ctx.fillText('A U R O R A  C U R L I N G  C H A M P I O N S H I P', 122, 76);
  ctx.fillStyle = 'rgba(234,244,255,0.75)';
  ctx.font = `600 13.5px ${FONT}`;
  ctx.fillText('RUBY (you)  vs  SAPPHIRE (AI skip)', 124, 95);
  ctx.restore();

  // Scoreboard.
  panel(ctx, 406, 10, 446, 96);
  drawScoreTable(ctx, G.match, 418, 16, 38, 28, { nameW: 132 });

  // End / hammer / counting panel.
  panel(ctx, 864, 10, 402, 96);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(G.match.extraEnd ? 'TIEBREAK' : `OF ${MATCH_ENDS} ENDS`, 884, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(endLabel(G.match), 882, 74);
  // Hammer box.
  const hammerTeam = TEAMS[G.match.hammer];
  roundRect(ctx, 1052, 20, 198, 40, 9);
  ctx.fillStyle = 'rgba(255,197,61,0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,197,61,0.75)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  drawHammerIcon(ctx, 1076, 40, 1.05);
  ctx.fillStyle = '#ffc53d';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('HAMMER', 1096, 36);
  ctx.fillStyle = hammerTeam.stone;
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText(`${hammerTeam.name}${G.match.hammer === 'ruby' ? ' (YOU)' : ''}`, 1096, 56);
  // Counting line.
  ctx.font = `800 17px ${FONT}`;
  if (G.counting && G.counting.team) {
    const ct = TEAMS[G.counting.team];
    ctx.fillStyle = ct.stone;
    ctx.fillText(`★ ${ct.name} COUNTS ${G.counting.points}`, 1054, 90);
  } else {
    ctx.fillStyle = 'rgba(234,244,255,0.7)';
    ctx.fillText('HOUSE EMPTY — NO SCORE YET', 1054, 90);
  }
  ctx.restore();
}

// ---------- bottom control bar ----------
export function drawBottomBar(ctx, G, ui, t) {
  panel(ctx, 14, 618, STAGE_W - 28, 94);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200,228,255,0.85)';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('CURL  (Q / E)', 28, 640);
  ctx.fillText('SHOT CALL  (1 / 2 / 3)', 318, 640);
  ctx.fillText('WEIGHT — HOLD MOUSE OR SPACE, RELEASE TO DELIVER', 580, 640);
  ctx.restore();

  // Curl selector with bend arrows.
  drawButton(ctx, ui, 'curlOut', 26, 648, 132, 46, '↺ OUT-TURN', {
    active: G.curlDir < 0, color: '#8fd8ff', fontSize: 17,
  });
  drawButton(ctx, ui, 'curlIn', 166, 648, 132, 46, 'IN-TURN ↻', {
    active: G.curlDir > 0, color: '#8fd8ff', fontSize: 17,
  });
  ctx.save();
  ctx.fillStyle = 'rgba(234,244,255,0.75)';
  ctx.font = `600 12.5px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(G.curlDir < 0 ? 'bends up ▲' : 'bends down ▼', 238, 640);
  ctx.restore();

  // Shot-call buttons.
  const calls = [['guard', 'GUARD'], ['draw', 'DRAW'], ['takeout', 'TAKEOUT']];
  calls.forEach(([call, label], i) => {
    const band = WEIGHT_BANDS.find((b) => b.call === call);
    drawButton(ctx, ui, 'call-' + call, 316 + i * 88, 648, 82, 46, label, {
      active: G.shotCall === call, color: band.color, fontSize: 15.5,
    });
  });

  drawWeightMeter(ctx, G, 578, 652, 392, 38);

  // Right cluster: sweep state, stones left, icon buttons.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200,228,255,0.85)';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('SWEEPING', 992, 640);
  ctx.fillText('STONES LEFT', 1108, 640);
  ctx.restore();
  drawSweepIndicator(ctx, G, 990, 648, 104, 20, t);
  drawStonesRemaining(ctx, G, 1106, 644);
  drawButton(ctx, ui, 'pause', 990, 674, 48, 32, '❚❚', { fontSize: 15 });
  drawButton(ctx, ui, 'help', 1044, 674, 48, 32, '?', { fontSize: 18 });
  drawButton(ctx, ui, 'mute', 1098, 674, 52, 32, G.muted ? 'MUTED' : 'SOUND', { fontSize: 12.5, active: G.muted, color: '#ff9d9d' });
  drawButton(ctx, ui, 'speed', 1156, 674, 96, 32, G.speedFactor > 1 ? 'SPEED ×2.5' : 'SPEED ×1', {
    fontSize: 13.5, active: G.speedFactor > 1, color: '#39d0a5',
  });
}

export function drawWeightMeter(ctx, G, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = 'rgba(10,28,52,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 7);
  ctx.clip();
  // Weight bands.
  for (const band of WEIGHT_BANDS) {
    const bx = x + (band.lo / 100) * w;
    const bw = ((band.hi - band.lo) / 100) * w;
    ctx.fillStyle = band.color + '55';
    ctx.fillRect(bx, y, bw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(band.label, bx + bw / 2, y + 15);
  }
  // Charge fill.
  const power = clamp(G.power, 0, 100);
  if (power > 0.5) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#39d0a5');
    grad.addColorStop(0.55, '#ffd166');
    grad.addColorStop(1, '#ff4655');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(x, y + h * 0.52, (power / 100) * w, h * 0.48);
    ctx.globalAlpha = 1;
  }
  // Target tick for the called shot.
  const target = CALL_TARGET_WEIGHT[G.shotCall];
  const tx = x + (target / 100) * w;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(tx - 6, y + h - 2);
  ctx.lineTo(tx + 6, y + h - 2);
  ctx.lineTo(tx, y + h - 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (G.charging || power > 0.5) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 21px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(power)), x + w - 10, y + h - 8);
  }
  ctx.restore();
}

function drawSweepIndicator(ctx, G, x, y, w, h, t) {
  const intensity = G.sweep ? G.sweep.intensity : 0;
  ctx.save();
  roundRect(ctx, x, y, w, h, 7);
  ctx.fillStyle = 'rgba(10,28,52,0.95)';
  ctx.fill();
  ctx.strokeStyle = intensity > 0.18 ? '#39ffa3' : 'rgba(140,210,255,0.4)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  if (intensity > 0.02) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#2dd4ff');
    grad.addColorStop(1, '#39ffa3');
    ctx.fillStyle = grad;
    roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(intensity, 0, 1), h - 4, 5);
    ctx.fill();
  }
  ctx.fillStyle = intensity > 0.18 ? '#06281a' : 'rgba(234,244,255,0.65)';
  ctx.font = `900 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = intensity > 0.18 ? (Math.sin(t * 9) > 0 ? 'SWEEP!' : 'HARD!') : 'BROOMS UP';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function drawStonesRemaining(ctx, G, x, y) {
  ctx.save();
  ['ruby', 'sapphire'].forEach((teamId, row) => {
    const left = 6 - G.match.thrown[teamId];
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(x + 8 + i * 17, y + 7 + row * 17, 6.4, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? TEAMS[teamId].stone : 'rgba(120,150,185,0.30)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  });
  ctx.restore();
}

// ---------- message pill, tutorial tip, skip callout ----------
export function drawMessagePill(ctx, text, sub) {
  if (!text) return;
  ctx.save();
  ctx.font = `800 21px ${FONT}`;
  let textW = ctx.measureText(text).width;
  if (sub) {
    ctx.font = `600 15.5px ${FONT}`;
    textW = Math.max(textW, ctx.measureText(sub).width);
    ctx.font = `800 21px ${FONT}`;
  }
  const w = Math.min(1060, textW + 64);
  const x = (STAGE_W - w) / 2;
  roundRect(ctx, x, 122, w, sub ? 62 : 42, 14);
  ctx.fillStyle = 'rgba(8,24,46,0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,197,61,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, STAGE_W / 2, 150);
  if (sub) {
    ctx.fillStyle = '#bfe3ff';
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillText(sub, STAGE_W / 2, 174);
  }
  ctx.restore();
}

// Pre-shot free-guard-zone warning: shown while aiming when the called
// (or charging) shot would knock an opponent guard out of play during
// the first five stones. Amber pill under the message pill, plus a
// pulsing ring and tag on the guard itself so the player sees exactly
// which stone is protected before releasing, not after the restore.
export function drawFreeGuardZoneWarning(ctx, guard, t) {
  if (!guard) return;
  ctx.save();
  const pulse = 0.6 + 0.4 * Math.sin(t * 6);
  ctx.beginPath();
  ctx.arc(guard.x, guard.y, 30 + pulse * 4, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255,170,0,${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 3.4;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `800 13px ${FONT}`;
  const tag = 'FGZ GUARD';
  const tagW = ctx.measureText(tag).width + 18;
  roundRect(ctx, guard.x - tagW / 2, guard.y - 56, tagW, 21, 6);
  ctx.fillStyle = 'rgba(120,72,0,0.92)';
  ctx.fill();
  ctx.fillStyle = '#ffe1a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, guard.x, guard.y - 45);
  ctx.textBaseline = 'alphabetic';

  const text = '⚠ FREE GUARD ZONE — that guard can’t be taken out in the first five stones';
  ctx.font = `800 19px ${FONT}`;
  const w = Math.min(1080, ctx.measureText(text).width + 56);
  const x = (STAGE_W - w) / 2;
  roundRect(ctx, x, 238, w, 42, 13);
  ctx.fillStyle = 'rgba(74,44,0,0.94)';
  ctx.fill();
  ctx.strokeStyle = '#ffb000';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#ffe1a8';
  ctx.textAlign = 'center';
  ctx.fillText(text, STAGE_W / 2, 266);
  ctx.restore();
}

export function drawSkipCallout(ctx, x, y, text) {
  if (!text) return;
  ctx.save();
  ctx.font = `900 24px ${FONT}`;
  const w = ctx.measureText(text).width + 34;
  roundRect(ctx, x - w / 2, y - 46, w, 38, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 9);
  ctx.lineTo(x + 10, y - 9);
  ctx.lineTo(x, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b81f35';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 26);
  ctx.restore();
}

// Big centre banner for takeouts, hogged stones, scored ends.
export function drawShotBanner(ctx, banner, t) {
  if (!banner || !banner.text) return;
  const age = t - banner.since;
  const scale = age < 0.22 ? 0.7 + (age / 0.22) * 0.3 : 1;
  const alpha = banner.until - t < 0.35 ? clamp((banner.until - t) / 0.35, 0, 1) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(STAGE_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.font = `900 62px ${FONT}`;
  let bannerW = ctx.measureText(banner.text).width;
  if (banner.sub) {
    ctx.font = `700 21px ${FONT}`;
    bannerW = Math.max(bannerW, ctx.measureText(banner.sub).width);
    ctx.font = `900 62px ${FONT}`;
  }
  const w = bannerW + 90;
  roundRect(ctx, -w / 2, -48, w, banner.sub ? 118 : 92, 18);
  ctx.fillStyle = 'rgba(8,24,46,0.92)';
  ctx.fill();
  ctx.strokeStyle = banner.color || '#ffc53d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = banner.color || '#ffc53d';
  ctx.textAlign = 'center';
  ctx.fillText(banner.text, 0, 16);
  if (banner.sub) {
    ctx.fillStyle = '#eaf4ff';
    ctx.font = `700 21px ${FONT}`;
    ctx.fillText(banner.sub, 0, 52);
  }
  ctx.restore();
}

// ---------- full screens ----------
function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4,12,26,${alpha})`;
  ctx.fillRect(0, 0, STAGE_W, 720);
}

export function drawTitleScreen(ctx, G, ui, t) {
  dimScreen(ctx, 0.45);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('T H E   A U R O R A   C U R L I N G   C H A M P I O N S H I P', STAGE_W / 2, 150);
  ctx.shadowColor = 'rgba(57,255,163,0.55)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 96px ${FONT}`;
  ctx.fillText('GLACIER HOUSE', STAGE_W / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf4ff';
  ctx.font = `600 21px ${FONT}`;
  ctx.fillText('Six ends. Six stones each. Draw, guard, freeze — or take them out.', STAGE_W / 2, 282);
  ctx.fillText('You skip Ruby. The Sapphire skip reads the house and plans every shot.', STAGE_W / 2, 310);
  ctx.restore();

  drawButton(ctx, ui, 'start', STAGE_W / 2 - 170, 344, 340, 62, '▶  START THE MATCH', {
    active: true, color: '#ffc53d', fontSize: 24,
  });
  const diff = DIFFICULTIES[G.match.difficulty];
  drawButton(ctx, ui, 'difficulty', STAGE_W / 2 - 215, 418, 430, 46,
    `AI SKIP: ${diff.label} — ${diff.blurb}  (click to change)`, { fontSize: 16 });
  // The three tiers in one line, selected one lit; CLUB is the default.
  const tiers = [
    ['rookie', 'ROOKIE — forgiving'],
    ['club', 'CLUB — steady · default'],
    ['champion', 'CHAMPION — near-perfect'],
  ];
  ctx.save();
  ctx.font = `700 14.5px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  tiers.forEach(([id, label], i) => {
    const x = STAGE_W / 2 - 302 + i * 204;
    const selected = G.match.difficulty === id;
    roundRect(ctx, x, 474, 196, 32, 9);
    ctx.fillStyle = selected ? 'rgba(255,197,61,0.92)' : 'rgba(8,24,46,0.78)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(140,210,255,0.45)';
    ctx.lineWidth = selected ? 2.2 : 1.4;
    ctx.stroke();
    ctx.fillStyle = selected ? '#14263f' : 'rgba(234,244,255,0.85)';
    ctx.fillText(label, x + 98, 491);
  });
  ctx.restore();
  drawButton(ctx, ui, 'help', STAGE_W / 2 - 170, 518, 340, 44, 'HOW TO PLAY', { fontSize: 17 });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(234,244,255,0.88)';
  ctx.font = `600 16.5px ${FONT}`;
  ctx.fillText('Mouse aims · hold mouse / SPACE to charge weight · release to deliver · hold again to sweep', STAGE_W / 2, 592);
  ctx.fillText('Q / E choose curl · 1 / 2 / 3 shot call · ← → fine aim · P pause · H help · M mute · F speed', STAGE_W / 2, 616);
  ctx.fillStyle = '#ffc53d';
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText('You win the toss — Ruby holds the hammer in End 1.', STAGE_W / 2, 640);
  ctx.restore();
  void t;
}

export function drawHelpScreen(ctx, ui) {
  dimScreen(ctx, 0.72);
  panel(ctx, 150, 66, 980, 588);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 38px ${FONT}`;
  ctx.fillText('HOW TO PLAY — GLACIER HOUSE', 196, 122);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('A complete curling match: 6 ends, 6 stones per team each end, extra end if tied.', 198, 150);

  const left = [
    ['THE SHOT', ''],
    ['Aim', 'Mouse (or ← →) sets the line. The dotted preview shows the first part of the slide at called weight — the curl at the end is yours to judge.'],
    ['Curl', 'Q = out-turn (bends up-screen), E = in-turn (bends down-screen). A stone curls more as it slows, so aim wide of the target.'],
    ['Weight', 'Hold mouse / SPACE to charge, release to deliver. GUARD stops in front, DRAW reaches the house, TAKEOUT arrives hot enough to remove a stone.'],
    ['Sweep', 'While your stone slides, hold mouse / SPACE or scrub the mouse. Sweeping melts the ice: the stone runs farther and straighter. Watch the brush trail.'],
  ];
  const right = [
    ['THE RULES', ''],
    ['Hammer', 'The hammer team throws last — a real edge. Score and the hammer passes to the other team; blank the end and it stays.'],
    ['Scoring', 'Only the team closest to the button scores: one point per stone in the house nearer than the rival’s best. Gold stars mark counting stones.'],
    ['Hog line', 'A delivered stone that touches nothing and stops short of the far hog line is hogged and removed.'],
    ['Free guard zone', 'For the first five stones, a guard between hog line and house cannot be removed by the opponent — it is restored and your stone is taken away.'],
    ['Out of play', 'Stones past the back line or across a side line leave the sheet.'],
  ];
  drawHelpColumn(ctx, left, 198, 196, 440);
  drawHelpColumn(ctx, right, 678, 196, 420);
  ctx.restore();
  drawButton(ctx, ui, 'closeHelp', STAGE_W / 2 - 130, 584, 260, 50, 'BACK TO THE ICE', {
    active: true, color: '#ffc53d', fontSize: 18,
  });
}

function drawHelpColumn(ctx, rows, x, y, w) {
  let cy = y;
  for (const [head, body] of rows) {
    if (!body) {
      ctx.fillStyle = '#ffc53d';
      ctx.font = `900 19px ${FONT}`;
      ctx.fillText(head, x, cy);
      cy += 30;
      continue;
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 16.5px ${FONT}`;
    ctx.fillText(head, x, cy);
    cy += 21;
    ctx.fillStyle = 'rgba(234,244,255,0.88)';
    ctx.font = `600 14.5px ${FONT}`;
    for (const lineText of wrapText(ctx, body, w)) {
      ctx.fillText(lineText, x, cy);
      cy += 19;
    }
    cy += 13;
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const trial = current ? current + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else current = trial;
  }
  if (current) lines.push(current);
  return lines;
}

export function drawPauseScreen(ctx, G, ui) {
  dimScreen(ctx, 0.66);
  panel(ctx, STAGE_W / 2 - 240, 170, 480, 380);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 46px ${FONT}`;
  ctx.fillText('PAUSED', STAGE_W / 2, 238);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(`${endLabel(G.match)} · hammer ${TEAMS[G.match.hammer].name} · score ${matchTotals(G.match).ruby}–${matchTotals(G.match).sapphire}`, STAGE_W / 2, 270);
  ctx.restore();
  drawButton(ctx, ui, 'resume', STAGE_W / 2 - 170, 300, 340, 54, '▶  RESUME', { active: true, color: '#ffc53d', fontSize: 20 });
  drawButton(ctx, ui, 'help', STAGE_W / 2 - 170, 366, 340, 48, 'HOW TO PLAY', { fontSize: 17 });
  drawButton(ctx, ui, 'restart', STAGE_W / 2 - 170, 426, 340, 48, 'RESTART THE MATCH', { fontSize: 17 });
  drawButton(ctx, ui, 'mute', STAGE_W / 2 - 170, 486, 340, 44, G.muted ? 'SOUND: OFF' : 'SOUND: ON', { fontSize: 16 });
}

export function drawEndOfEndScreen(ctx, G, ui) {
  dimScreen(ctx, 0.58);
  const result = G.lastEndResult;
  panel(ctx, STAGE_W / 2 - 430, 128, 860, 464);
  ctx.save();
  ctx.textAlign = 'center';
  let headline = 'BLANK END';
  let sub = 'No score — the hammer stays where it is.';
  if (result && result.scorer) {
    const team = TEAMS[result.scorer];
    headline = `${team.name} SCORES ${result.points}`;
    sub = result.points >= 3
      ? 'A crooked number! The hammer passes over.'
      : 'The hammer passes to the other team.';
  }
  if (result && result.extraEndNext) sub = 'Scores level after six ends — one extra end decides the championship.';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(result && result.end > MATCH_ENDS ? 'EXTRA END COMPLETE' : `END ${result ? result.end : ''} COMPLETE`, STAGE_W / 2, 182);
  ctx.fillStyle = result && result.scorer ? TEAMS[result.scorer].stone : '#ffffff';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText(headline, STAGE_W / 2, 240);
  ctx.fillStyle = '#eaf4ff';
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText(sub, STAGE_W / 2, 274);
  ctx.restore();
  drawScoreTable(ctx, G.match, STAGE_W / 2 - 330, 306, 56, 40, { nameW: 190 });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc53d';
  ctx.font = `800 19px ${FONT}`;
  const nextLabel = result && result.extraEndNext
    ? 'EXTRA END — winner takes the championship'
    : `Next: End ${(result ? result.end : 0) + 1} · hammer ${TEAMS[G.match.hammer].name}${G.match.hammer === 'ruby' ? ' (you)' : ''}`;
  ctx.fillText(nextLabel, STAGE_W / 2, 462);
  ctx.restore();
  drawButton(ctx, ui, 'continue', STAGE_W / 2 - 170, 492, 340, 56,
    result && result.extraEndNext ? 'PLAY THE EXTRA END' : 'NEXT END  ▶', {
      active: true, color: '#ffc53d', fontSize: 20,
    });
}

export function drawChampionScreen(ctx, G, ui, t) {
  dimScreen(ctx, 0.5);
  const winner = TEAMS[G.match.winner || 'ruby'];
  const totals = matchTotals(G.match);
  ctx.save();
  ctx.textAlign = 'center';
  drawTrophy(ctx, STAGE_W / 2, 196, t);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('A U R O R A   C H A M P I O N S', STAGE_W / 2, 322);
  ctx.shadowColor = winner.glow;
  ctx.shadowBlur = 26;
  ctx.fillStyle = winner.stone;
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText(`${winner.name} WINS ${totals.ruby}–${totals.sapphire}`, STAGE_W / 2, 396);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf4ff';
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(G.match.winner === 'ruby'
    ? 'The Glacier House crowd is on its feet — your skip calls were championship class.'
    : 'The Sapphire skip takes the trophy this time. Run it back?', STAGE_W / 2, 432);
  ctx.restore();
  panel(ctx, STAGE_W / 2 - 360, 456, 720, 138);
  drawScoreTable(ctx, G.match, STAGE_W / 2 - 330, 466, 56, 40, { nameW: 190, final: true, headerLabel: 'FINAL' });
  drawButton(ctx, ui, 'playAgain', STAGE_W / 2 - 170, 616, 340, 56, '↻  PLAY AGAIN', {
    active: true, color: '#ffc53d', fontSize: 21,
  });
}

function drawTrophy(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.6) * 4);
  const gold = ctx.createLinearGradient(-40, -60, 40, 60);
  gold.addColorStop(0, '#ffe29a');
  gold.addColorStop(0.5, '#ffc53d');
  gold.addColorStop(1, '#d98a16');
  ctx.fillStyle = gold;
  ctx.strokeStyle = 'rgba(140,90,0,0.8)';
  ctx.lineWidth = 2.5;
  // Cup.
  ctx.beginPath();
  ctx.moveTo(-42, -58);
  ctx.lineTo(42, -58);
  ctx.quadraticCurveTo(40, 6, 12, 22);
  ctx.lineTo(-12, 22);
  ctx.quadraticCurveTo(-40, 6, -42, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Handles.
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#e8a91c';
  ctx.beginPath(); ctx.arc(-52, -34, 17, Math.PI * 0.4, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(52, -34, 17, -Math.PI * 0.55, Math.PI * 0.6); ctx.stroke();
  // Stem and base.
  ctx.fillStyle = gold;
  ctx.fillRect(-7, 22, 14, 20);
  roundRect(ctx, -34, 42, 68, 13, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,90,0,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Star on the cup.
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? 8 : 19;
    const px = Math.cos(a) * rr;
    const py = -24 + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export { CURL };
