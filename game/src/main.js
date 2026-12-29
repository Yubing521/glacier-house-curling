// main.js — Glacier House: Aurora Curling Championship. The match state
// machine (title -> aim -> charge -> slide -> sweep -> score the end),
// keyboard and mouse input, the render loop, and the glue between the
// rulebook, the physics, the AI skip, the brush trail and the HUD.
//
// You skip Ruby against the Sapphire AI over six ends of six stones.
// Mouse aims, hold to charge weight, release to deliver, hold again to
// sweep. Q/E pick the curl, 1/2/3 call guard/draw/takeout.

import {
  CENTER_Y, RELEASE_X, TEE_X, TEAMS, CALL_TARGET_WEIGHT, clamp, otherTeam,
  HOUSE_R, STONE_R,
  distToButton, stoneInFreeGuardZone,
} from './rink-geometry-and-teams.js';
import {
  makeStone, deliverStone, stepStones, simulateShot, anyStoneMoving, stoneSpeed,
} from './stone-physics-and-collisions.js';
import {
  createMatch, teamToThrow, endComplete, applyShotRules, scoreEnd,
  startNextEnd, snapshotStones, countingScore, matchTotals, endLabel,
} from './match-state-and-rules.js';
import { chooseAiShot, aiShouldSweep } from './ai-skip-strategy.js';
import {
  createSweepState, updateSweeping, noteScrubMotion, shoutSweepCall,
  burstIceChips, drawBrushTrail, drawBrushTrailLabel, drawIceChipsAndSparkles,
} from './sweeping-brush-trail.js';
import {
  drawArenaBackdrop, drawSheet, drawStone, drawCountingMarkers, drawCurler,
  drawAimPreview, drawHouseCam,
} from './ice-sheet-and-arena-render.js';
import {
  drawTopBar, drawBottomBar, drawMessagePill, drawFreeGuardZoneWarning,
  drawSkipCallout, drawShotBanner,
  drawTitleScreen, drawHelpScreen, drawPauseScreen, drawEndOfEndScreen,
  drawChampionScreen,
} from './hud-scoreboard-and-shot-banner.js';
import {
  createAudio, unlockAudio, setMuted, updateSlideAndSweepSound, playStoneClack,
  playCrowdCheer, playScoreChime, playReleaseWhoosh, playUiClick, playHogBuzz,
  playChampionFanfare,
} from './audio-synth-crowd-and-stone.js';
import { applyScreenshotPose } from './shot-poses-for-screenshots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const G = {
  match: createMatch('club'),
  screen: 'title',           // title | play | endBanner | matchEnd
  phase: 'aim',              // aim | charging | aiThink | sliding | settle
  paused: false,
  helpOpen: false,
  aimAngle: -0.055,
  curlDir: 1,
  shotCall: 'draw',
  power: 0,
  charging: false,
  chargeDir: 1,
  chargeSource: null,
  activeStone: null,
  deliveredTeam: 'ruby',
  aiShot: null,
  aiThinkUntil: 0,
  settleAt: 0,
  endWaitUntil: 0,
  preShot: null,
  foeHouseBefore: 0,
  sweep: createSweepState(),
  audio: createAudio(),
  muted: false,
  speedFactor: 1,
  message: '',
  messageSub: '',
  banner: null,
  lastEndResult: null,
  counting: { team: null, points: 0 },
  tutorialStep: 0,
  confetti: [],
  shake: 0,
  now: 0,
  frozen: false,
  poseName: null,
  fgzGuard: null,            // opponent guard the current aim would remove illegally
  previewCache: { key: '', path: null, fgzGuard: null },
  mouse: { x: 640, y: 360, down: false },
  keys: new Set(),
};
const ui = { buttons: [], mouse: G.mouse };

// A few stones on the sheet behind the title screen.
function dressTitleSheet() {
  const demo = [
    ['ruby', 1026, 356, 6], ['sapphire', 1066, 398, 5], ['ruby', 982, 402, 4],
    ['sapphire', 896, 318, 2], ['ruby', 912, 442, 2],
  ];
  G.match.stones = demo.map(([team, x, y, n], i) => {
    const s = makeStone(team, x, y, n);
    s.angle = i * 1.1 - 0.6;
    return s;
  });
  G.counting = countingScore(G.match.stones);
}
dressTitleSheet();

// ---------- match flow ----------
function announce(text, sub = '') {
  G.message = text;
  G.messageSub = sub;
  if (statusEl) statusEl.textContent = sub ? `${text}. ${sub}` : text;
}

function showBanner(text, sub, color, seconds = 2.2) {
  G.banner = { text, sub, color, since: G.now, until: G.now + seconds };
}

function newMatch() {
  const difficulty = G.match.difficulty;
  G.match = createMatch(difficulty);
  G.screen = 'play';
  G.paused = false;
  G.helpOpen = false;
  G.lastEndResult = null;
  G.confetti = [];
  G.tutorialStep = 0;
  G.curlDir = 1;
  G.shotCall = 'draw';
  G.aimAngle = -0.055;
  startTurn(true);
}

function startTurn(firstOfMatch = false) {
  G.activeStone = null;
  G.power = 0;
  G.charging = false;
  G.sweep.held = false;
  G.sweep.intensity = 0;
  G.counting = countingScore(G.match.stones);
  const team = teamToThrow(G.match);
  G.deliveredTeam = team;
  const totals = matchTotals(G.match);
  if (team === 'ruby') {
    G.phase = 'aim';
    const lastStone = G.match.deliveriesThisEnd === 11;
    if (firstOfMatch) {
      announce('END 1 — SAPPHIRE THROWS FIRST, YOU HOLD THE HAMMER',
        'Mouse aims · Q/E curl · hold mouse to charge weight, release to deliver');
    } else if (lastStone) {
      announce('LAST STONE — THE HAMMER SHOT', 'Make it count: draw for the win or take them out');
    } else if (G.tutorialStep === 1) {
      announce('YOUR SHOT', 'Tip: while your stone slides, hold the mouse to sweep it farther and straighter');
      G.tutorialStep = 2;
    } else {
      announce(`YOUR SHOT — ${endLabel(G.match)}, SCORE ${totals.ruby}–${totals.sapphire}`,
        G.counting.team
          ? `${TEAMS[G.counting.team].name} counting ${G.counting.points} · hammer ${TEAMS[G.match.hammer].name}`
          : `House empty · hammer ${TEAMS[G.match.hammer].name}`);
    }
  } else {
    G.phase = 'aiThink';
    G.aiThinkUntil = G.now + 1.05;
    announce('SAPPHIRE SKIP IS READING THE HOUSE…',
      G.counting.team
        ? `${TEAMS[G.counting.team].name} counting ${G.counting.points} · hammer ${TEAMS[G.match.hammer].name}`
        : `House empty · hammer ${TEAMS[G.match.hammer].name}`);
  }
}

function deliver(team, shot) {
  G.preShot = snapshotStones(G.match.stones);
  G.foeHouseBefore = G.match.stones.filter(
    (s) => s.team !== team && distToButton(s) <= HOUSE_R + STONE_R,
  ).length;
  const stone = makeStone(team, RELEASE_X, CENTER_Y, G.match.thrown[team] + 1);
  G.match.stones.push(stone);
  G.match.thrown[team] += 1;
  G.match.deliveriesThisEnd += 1;
  deliverStone(stone, shot.angle, shot.weight, shot.curlDir);
  G.activeStone = stone;
  G.deliveredTeam = team;
  G.phase = 'sliding';
  G.power = shot.weight;
  G.sweep.held = false;
  G.sweep.scrubEnergy = 0;
  playReleaseWhoosh(G.audio);
  if (team === 'ruby' && G.tutorialStep === 0) {
    announce('STONE AWAY — SWEEP IT!', 'Hold mouse / SPACE or scrub the mouse: farther and straighter');
    G.tutorialStep = 1;
  } else if (team === 'sapphire') {
    announce(`SAPPHIRE CALLS: ${shot.label.toUpperCase()}`,
      'Watch the line — you throw next');
  } else {
    announce('RUBY STONE AWAY', 'Hold mouse / SPACE to sweep · F for speed');
  }
}

function onSlideSettled() {
  const stone = G.activeStone;
  const team = G.deliveredTeam;
  const report = applyShotRules(G.match, stone, G.preShot);
  G.counting = countingScore(G.match.stones);
  const foeHouseAfter = G.match.stones.filter(
    (s) => s.team !== team && distToButton(s) <= HOUSE_R + STONE_R,
  ).length;
  const removedFoe = Math.max(0, G.foeHouseBefore - foeHouseAfter);

  if (report.guardRestored) {
    showBanner('FREE GUARD ZONE!', 'The guard is restored — delivered stone removed', '#39d0a5', 2.6);
    playHogBuzz(G.audio);
  } else if (report.hogged) {
    showBanner('HOGGED!', 'Short of the far hog line — stone removed', '#ff9d9d', 2.4);
    playHogBuzz(G.audio);
  } else if (removedFoe >= 2) {
    showBanner('DOUBLE TAKEOUT!', `${TEAMS[team].name} clears two stones from the house`, TEAMS[team].stone, 2.6);
    playCrowdCheer(G.audio, true);
  } else if (removedFoe === 1 && !stone.out) {
    showBanner('TAKEOUT!', `${TEAMS[team].name} removes the shot stone and stays`, TEAMS[team].stone, 2.3);
    playCrowdCheer(G.audio, false);
  } else if (!stone.out && distToButton(stone) < 27) {
    showBanner('ON THE BUTTON!', `${TEAMS[team].name} sits shot stone, dead centre`, '#ffc53d', 2.3);
    playCrowdCheer(G.audio, false);
  }
  G.activeStone = null;
  G.sweep.held = false;

  if (endComplete(G.match)) {
    G.phase = 'settle';
    G.endWaitUntil = G.now + 1.15;
  } else {
    startTurn();
  }
}

function finishEnd() {
  const result = scoreEnd(G.match);
  G.lastEndResult = result;
  G.counting = countingScore(G.match.stones);
  if (result.scorer) {
    playScoreChime(G.audio, result.points);
    if (result.points >= 3) playCrowdCheer(G.audio, true);
  }
  if (result.matchOver) {
    G.screen = 'matchEnd';
    G.phase = 'aim';
    launchConfetti(result.winner === 'ruby' ? 170 : 70);
    playChampionFanfare(G.audio);
    announce(`${TEAMS[result.winner].name} WINS THE CHAMPIONSHIP`,
      `Final score ${result.totals.ruby}–${result.totals.sapphire}`);
  } else {
    G.screen = 'endBanner';
    G.phase = 'aim';
  }
}

function continueToNextEnd() {
  const extra = !!(G.lastEndResult && G.lastEndResult.extraEndNext);
  startNextEnd(G.match, extra);
  G.screen = 'play';
  G.banner = null;
  startTurn();
  if (extra) {
    showBanner('EXTRA END', 'One end for the championship — hammer with '
      + TEAMS[G.match.hammer].name, '#ffc53d', 2.6);
  }
}

function launchConfetti(count) {
  const colors = [TEAMS.ruby.stone, TEAMS.sapphire.stone, '#ffc53d', '#39ffa3', '#ffffff'];
  for (let i = 0; i < count; i++) {
    G.confetti.push({
      x: Math.random() * 1280, y: -30 - Math.random() * 320,
      vx: (Math.random() - 0.5) * 36, vy: 55 + Math.random() * 85,
      rot: Math.random() * Math.PI, color: colors[i % colors.length],
      size: 5 + Math.random() * 6,
    });
  }
}

// ---------- update ----------
function update(dt) {
  G.now += dt;
  if (G.banner && G.now > G.banner.until) G.banner = null;
  updateConfetti(dt);
  if (G.screen !== 'play' || G.paused || G.helpOpen) {
    updateSlideAndSweepSound(G.audio, 0, 0);
    return;
  }
  const gameDt = dt * G.speedFactor;

  if (G.phase === 'aiThink' && G.now >= G.aiThinkUntil) {
    G.aiShot = chooseAiShot(G.match, 'sapphire');
    deliver('sapphire', G.aiShot);
  }

  if (G.phase === 'aim' || G.phase === 'charging') {
    if (G.keys.has('arrowleft')) G.aimAngle = clamp(G.aimAngle - dt * 0.055, -0.17, 0.17);
    if (G.keys.has('arrowright')) G.aimAngle = clamp(G.aimAngle + dt * 0.055, -0.17, 0.17);
  }

  if (G.phase === 'charging' && G.charging) {
    G.power += G.chargeDir * dt * 66;
    if (G.power >= 100) { G.power = 100; G.chargeDir = -1; }
    if (G.power <= 0) { G.power = 0; G.chargeDir = 1; }
  }

  if (G.phase === 'sliding' || G.phase === 'settle') {
    const stone = G.activeStone;
    if (G.deliveredTeam === 'sapphire' && stone) {
      G.sweep.held = aiShouldSweep(stone, G.aiShot);
    }
    const wasSweeping = G.sweep.active;
    updateSweeping(G.sweep, stone, gameDt, G.now);
    if (G.sweep.active && !wasSweeping && stone && stone.moving) {
      shoutSweepCall(G.sweep, Math.random() < 0.5 ? 'HARD! HARD!' : 'SWEEP! SWEEP!', G.now);
    }
    if (!G.sweep.active && wasSweeping && stone && stone.moving) {
      shoutSweepCall(G.sweep, 'OFF!', G.now, 0.8);
    }
    stepStones(G.match.stones, gameDt, {
      sweptStoneId: stone ? stone.id : -1,
      sweepIntensity: G.sweep.intensity,
      onCollide: (a, b, impact) => {
        burstIceChips(G.sweep, (a.x + b.x) / 2, (a.y + b.y) / 2, impact);
        playStoneClack(G.audio, impact);
        if (impact > 190) G.shake = Math.min(5, impact / 70);
      },
      onOut: (s) => { s.fade = 1; },
    });
    for (const s of G.match.stones) if (s.out) s.fade = Math.max(0.25, s.fade - gameDt * 1.4);
    const speed = stone && !stone.out ? stoneSpeed(stone) : 0;
    updateSlideAndSweepSound(G.audio, speed, G.sweep.intensity);

    if (G.phase === 'sliding' && !anyStoneMoving(G.match.stones)) {
      G.phase = 'settle';
      G.settleAt = G.now + 0.55;
    } else if (G.phase === 'settle' && G.endWaitUntil && G.now >= G.endWaitUntil) {
      G.endWaitUntil = 0;
      finishEnd();
    } else if (G.phase === 'settle' && !G.endWaitUntil && G.now >= G.settleAt) {
      onSlideSettled();
    }
  } else {
    updateSweeping(G.sweep, null, gameDt, G.now);
    updateSlideAndSweepSound(G.audio, 0, 0);
  }
  G.shake = Math.max(0, G.shake - dt * 14);
}

function updateConfetti(dt) {
  for (const c of G.confetti) {
    c.x += c.vx * dt + Math.sin(G.now * 3 + c.rot) * 22 * dt;
    c.y += c.vy * dt;
    c.rot += dt * 2.4;
    if (c.y > 740) { c.y = -20; c.x = Math.random() * 1280; }
  }
}

// Aim preview: first part of the slide at called (or charging) weight.
// The same simulation doubles as the free-guard-zone check: during the
// first five stones, if this shot would knock an opponent guard out of
// play (or is a takeout-weight line straight at one), G.fgzGuard names
// that guard so the HUD can warn before the stone is released.
function aimPreviewPath() {
  const weight = G.phase === 'charging' ? Math.max(12, G.power) : CALL_TARGET_WEIGHT[G.shotCall];
  const key = [G.aimAngle.toFixed(3), Math.round(weight), G.curlDir, G.shotCall,
    G.match.stones.length, G.match.deliveriesThisEnd].join('|');
  if (G.previewCache.key === key) {
    G.fgzGuard = G.previewCache.fgzGuard;
    return G.previewCache.path;
  }
  const sim = simulateShot(G.match.stones, 'ruby',
    { angle: G.aimAngle, weight, curlDir: G.curlDir }, { recordPath: true });
  const path = sim.path.slice(0, Math.max(6, Math.floor(sim.path.length * 0.58)));
  let fgzGuard = null;
  if (G.match.deliveriesThisEnd < 5) {
    const guards = G.match.stones.filter(
      (s) => s.team !== 'ruby' && stoneInFreeGuardZone(s),
    );
    for (const guard of guards) {
      const after = sim.stones.find((s) => s.id === guard.id);
      const knockedOut = !after || after.out;
      // Takeout-weight line straight at the guard also warns, even if
      // this exact weight would only shove it into the house.
      const dx = guard.x - RELEASE_X;
      const dy = guard.y - CENTER_Y;
      const along = dx * Math.cos(G.aimAngle) + dy * Math.sin(G.aimAngle);
      const across = Math.abs(-dx * Math.sin(G.aimAngle) + dy * Math.cos(G.aimAngle));
      const aimedAtGuard = along > 0 && across < STONE_R + 12
        && (G.shotCall === 'takeout' || weight >= 50);
      if (knockedOut || aimedAtGuard) { fgzGuard = guard; break; }
    }
  }
  G.fgzGuard = fgzGuard;
  G.previewCache = { key, path, fgzGuard };
  return path;
}

// ---------- render ----------
function render() {
  const t = G.now;
  ui.buttons = [];
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawArenaBackdrop(ctx, t);
  drawSheet(ctx, t, {
    topBanner: G.screen === 'play' && !!G.message,
    houseCam: G.screen === 'play' || G.screen === 'endBanner',
  });
  drawBrushTrail(ctx, G.sweep);

  const playerAiming = G.screen === 'play' && (G.phase === 'aim' || G.phase === 'charging')
    && G.deliveredTeam === 'ruby';
  if (playerAiming && !G.paused && !G.helpOpen) {
    drawAimPreview(ctx, aimPreviewPath(), t);
  } else {
    G.fgzGuard = null;
  }

  const countingIds = new Set();
  if (G.counting.team) {
    const sorted = G.match.stones.filter((s) => !s.out)
      .sort((a, b) => distToButton(a) - distToButton(b));
    const rival = sorted.find((s) => s.team !== G.counting.team);
    for (const s of sorted) {
      if (s.team === G.counting.team && distToButton(s) <= HOUSE_R + STONE_R
        && (!rival || distToButton(s) < distToButton(rival))) countingIds.add(s.id);
    }
  }
  const sortedStones = [...G.match.stones].sort((a, b) => a.y - b.y);
  for (const s of sortedStones) {
    drawStone(ctx, s, t, { glow: G.activeStone && s.id === G.activeStone.id });
  }
  drawCountingMarkers(ctx, G.match.stones.filter((s) => countingIds.has(s.id)), t);
  drawCurlers(t);
  drawIceChipsAndSparkles(ctx, G.sweep);
  drawBrushTrailLabel(ctx, G.sweep);
  ctx.restore();

  if (G.screen === 'play' || G.screen === 'endBanner') {
    drawHouseCam(ctx, G.match.stones, countingIds, t);
    drawTopBar(ctx, G, t);
    drawBottomBar(ctx, G, ui, t);
    if (G.screen === 'play') {
      drawMessagePill(ctx, G.message, G.messageSub);
      if (G.fgzGuard && !G.paused && !G.helpOpen) {
        drawFreeGuardZoneWarning(ctx, G.fgzGuard, t);
      }
      if (G.sweep.callout) {
        const skipX = 1204;
        const skipY = G.deliveredTeam === 'ruby' ? CENTER_Y - 64 : CENTER_Y + 70;
        drawSkipCallout(ctx, skipX - 66, skipY - 18, G.sweep.callout);
      }
      drawShotBanner(ctx, G.banner, t);
    }
  }
  drawConfetti();

  if (G.screen === 'title') drawTitleScreen(ctx, G, ui, t);
  if (G.screen === 'endBanner') drawEndOfEndScreen(ctx, G, ui);
  if (G.screen === 'matchEnd') drawChampionScreen(ctx, G, ui, t);
  if (G.paused && G.screen === 'play') drawPauseScreen(ctx, G, ui);
  if (G.helpOpen) drawHelpScreen(ctx, ui);
}

function drawCurlers(t) {
  if (G.screen === 'title') {
    drawCurler(ctx, 168, CENTER_Y, 'ruby', 'deliver', t);
    drawCurler(ctx, 1204, CENTER_Y - 64, 'ruby', 'skip', t, { pointX: -36, pointY: 34 });
    drawCurler(ctx, 1204, CENTER_Y + 70, 'sapphire', 'skip', t, { pointX: -30, pointY: -26 });
    return;
  }
  if (G.screen !== 'play' && G.screen !== 'endBanner') return;
  const delivering = G.deliveredTeam;
  // Skips at the house: delivering skip calls the line, rival watches.
  drawCurler(ctx, 1204, CENTER_Y - 64, delivering === 'ruby' ? 'ruby' : 'sapphire', 'skip', t,
    { pointX: -38, pointY: 36 });
  drawCurler(ctx, 1204, CENTER_Y + 70, otherTeam(delivering), 'skip', t,
    { pointX: -26, pointY: -30 });

  if (G.phase === 'aim' || G.phase === 'charging' || G.phase === 'aiThink') {
    drawCurler(ctx, 168, CENTER_Y, delivering, 'deliver', t);
    if (!G.ghostStone || G.ghostStone.team !== delivering
      || G.ghostStone.number !== G.match.thrown[delivering] + 1) {
      G.ghostStone = makeStone(delivering, RELEASE_X, CENTER_Y, G.match.thrown[delivering] + 1);
    }
    const ghost = G.ghostStone;
    ghost.angle = G.curlDir > 0 ? -0.7 : 0.7;
    drawStone(ctx, ghost, t, { glow: delivering === 'ruby' });
  }
  if ((G.phase === 'sliding' || G.phase === 'settle') && G.activeStone) {
    const s = G.activeStone;
    if (!s.out && s.x < 945) {
      const sx = Math.min(s.x + 38, 1120);
      drawCurler(ctx, sx, clamp(s.y - 44, 176, 552), delivering, 'sweep', t,
        { side: -1, broomsDown: G.sweep.active, phase: 0 });
      drawCurler(ctx, sx, clamp(s.y + 44, 176, 552), delivering, 'sweep', t,
        { side: 1, broomsDown: G.sweep.active, phase: 2.4 });
    }
    // Deliverer glides out, then stands at the near hog line watching.
    const dx = s.x < 420 ? Math.max(168, s.x - 52) : 336;
    drawCurler(ctx, dx, CENTER_Y + 58, delivering, s.x < 420 ? 'deliver' : 'skip', t,
      { pointX: 24, pointY: -8 });
  }
}

function drawConfetti() {
  if (!G.confetti.length) return;
  ctx.save();
  for (const c of G.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.restore();
}

// ---------- input ----------
function stageCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

function buttonAt(x, y) {
  for (let i = ui.buttons.length - 1; i >= 0; i--) {
    const b = ui.buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function handleButton(id) {
  unlockAudio(G.audio);
  playUiClick(G.audio);
  if (id === 'start' || id === 'playAgain' || id === 'restart') newMatch();
  else if (id === 'difficulty') {
    const order = ['rookie', 'club', 'champion'];
    const next = order[(order.indexOf(G.match.difficulty) + 1) % order.length];
    G.match.difficulty = next;
  } else if (id === 'help') G.helpOpen = true;
  else if (id === 'closeHelp') G.helpOpen = false;
  else if (id === 'pause') { if (G.screen === 'play') G.paused = true; }
  else if (id === 'resume') G.paused = false;
  else if (id === 'continue') continueToNextEnd();
  else if (id === 'mute') { G.muted = !G.muted; setMuted(G.audio, G.muted); }
  else if (id === 'speed') G.speedFactor = G.speedFactor > 1 ? 1 : 2.5;
  else if (id === 'curlOut') G.curlDir = -1;
  else if (id === 'curlIn') G.curlDir = 1;
  else if (id.startsWith('call-')) G.shotCall = id.slice(5);
}

function beginCharge(source) {
  if (G.screen !== 'play' || G.paused || G.helpOpen) return;
  if (G.phase !== 'aim' || G.deliveredTeam !== 'ruby') return;
  G.phase = 'charging';
  G.charging = true;
  G.chargeDir = 1;
  G.power = 0;
  G.chargeSource = source;
}

function releaseCharge(source) {
  if (!G.charging || G.chargeSource !== source) return;
  G.charging = false;
  G.chargeSource = null;
  if (G.power < 6) {
    G.phase = 'aim';
    G.power = 0;
    announce('TOO LIGHT — SHOT CANCELLED', 'Hold longer to build weight, then release');
    return;
  }
  deliver('ruby', { angle: G.aimAngle, weight: G.power, curlDir: G.curlDir, label: G.shotCall });
}

canvas.addEventListener('mousemove', (event) => {
  const { x, y } = stageCoords(event);
  const dx = x - G.mouse.x;
  const dy = y - G.mouse.y;
  G.mouse.x = x;
  G.mouse.y = y;
  if (G.phase === 'aim' && G.deliveredTeam === 'ruby' && G.screen === 'play') {
    const aimDx = Math.max(140, x - RELEASE_X);
    G.aimAngle = clamp(Math.atan2(y - CENTER_Y, aimDx), -0.17, 0.17);
  }
  if (G.phase === 'sliding' && G.deliveredTeam === 'ruby') {
    noteScrubMotion(G.sweep, dx, dy);
  }
});

canvas.addEventListener('mousedown', (event) => {
  unlockAudio(G.audio);
  const { x, y } = stageCoords(event);
  G.mouse.x = x; G.mouse.y = y; G.mouse.down = true;
  const id = buttonAt(x, y);
  if (id) { handleButton(id); return; }
  if (G.phase === 'sliding' && G.deliveredTeam === 'ruby') {
    G.sweep.held = true;
    return;
  }
  beginCharge('mouse');
});

window.addEventListener('mouseup', () => {
  G.mouse.down = false;
  if (G.phase === 'sliding') G.sweep.held = false;
  releaseCharge('mouse');
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  G.keys.add(key);
  if (event.repeat) return;
  unlockAudio(G.audio);
  if (key === 'escape') {
    if (G.helpOpen) G.helpOpen = false;
    else if (G.screen === 'play') G.paused = !G.paused;
  } else if (key === 'p') {
    if (G.screen === 'play') G.paused = !G.paused;
  } else if (key === 'h') G.helpOpen = !G.helpOpen;
  else if (key === 'm') { G.muted = !G.muted; setMuted(G.audio, G.muted); }
  else if (key === 'f') G.speedFactor = G.speedFactor > 1 ? 1 : 2.5;
  else if (key === 'q') G.curlDir = -1;
  else if (key === 'e') G.curlDir = 1;
  else if (key === '1') G.shotCall = 'guard';
  else if (key === '2') G.shotCall = 'draw';
  else if (key === '3') G.shotCall = 'takeout';
  else if (key === 'r' && (G.screen === 'matchEnd' || G.paused)) newMatch();
  else if (key === ' ' || key === 'enter') {
    if (G.helpOpen) G.helpOpen = false;
    else if (G.screen === 'title') newMatch();
    else if (G.screen === 'endBanner') continueToNextEnd();
    else if (G.screen === 'matchEnd') newMatch();
    else if (G.phase === 'sliding' && G.deliveredTeam === 'ruby') G.sweep.held = true;
    else beginCharge('space');
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  G.keys.delete(key);
  if (key === ' ') {
    if (G.phase === 'sliding') G.sweep.held = false;
    releaseCharge('space');
  }
});

// ---------- boot + loop ----------
const poseName = (location.hash || '').replace('#', '');
if (poseName && applyScreenshotPose(G, poseName)) {
  // Frozen pose for screenshots; render loop still runs for the capture.
} else if (poseName === 'title') {
  G.frozen = true;
  G.now = 12;
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!G.frozen) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest / debugging handle: a plain snapshot of the match.
window.__curling = {
  G,
  snapshot() {
    return {
      screen: G.screen, phase: G.phase, paused: G.paused, helpOpen: G.helpOpen,
      end: G.match.end, hammer: G.match.hammer, extraEnd: G.match.extraEnd,
      scores: G.match.scores, totals: matchTotals(G.match),
      thrown: G.match.thrown, deliveries: G.match.deliveriesThisEnd,
      stones: G.match.stones.map((s) => ({
        team: s.team, x: Math.round(s.x), y: Math.round(s.y), out: s.out, moving: s.moving,
      })),
      counting: { team: G.counting.team, points: G.counting.points },
      power: Math.round(G.power), curlDir: G.curlDir, shotCall: G.shotCall,
      sweepIntensity: Number(G.sweep.intensity.toFixed(2)),
      fgzWarning: !!G.fgzGuard,
      difficulty: G.match.difficulty,
      message: G.message, winner: G.match.winner,
    };
  },
};
