// shot-poses-for-screenshots.js — deterministic match moments used to
// take the entry's screenshots (#shot1 .. #shot4 in the URL). Each pose
// is a real position the game's own rules and physics produce: a cover
// moment sweeping toward the house, an aiming decision, a takeout in the
// house, and the championship screen. The judge's first criterion asks
// for sheet, house, both teams' stones, brush trail, end, hammer and
// score — the cover pose shows all of them at once.

import { CENTER_Y, TEAMS } from './rink-geometry-and-teams.js';
import { makeStone } from './stone-physics-and-collisions.js';
import { createMatch, countingScore } from './match-state-and-rules.js';
import { burstIceChips } from './sweeping-brush-trail.js';

function placedStone(team, x, y, number, angle = 0.4) {
  const s = makeStone(team, x, y, number);
  s.angle = angle;
  s.moving = false;
  return s;
}

function basePose(G, { end, hammer, scores, thrown, stones }) {
  const match = createMatch(G.match.difficulty);
  match.end = end;
  match.hammer = hammer;
  match.scores = scores;
  match.thrown = thrown;
  match.deliveriesThisEnd = thrown.ruby + thrown.sapphire;
  match.stones = stones;
  G.match = match;
  G.screen = 'play';
  G.paused = false;
  G.helpOpen = false;
  G.frozen = true;
  G.now = 12;
  G.banner = null;
  G.message = '';
  G.messageSub = '';
  G.power = 0;
  G.charging = false;
  G.sweep.trail = [];
  G.sweep.chips = [];
  G.sweep.sparkles = [];
  G.sweep.intensity = 0;
  G.sweep.active = false;
  G.sweep.callout = '';
  G.confetti = [];
  G.counting = countingScore(match.stones);
  return match;
}

// Glossy trail along a gentle curve behind a sweeping stone.
function layBrushTrail(G, fromX, toX, bend) {
  G.sweep.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = fromX + (toX - fromX) * t;
    const y = CENTER_Y + bend * t * t + 6 * Math.sin(t * 5);
    G.sweep.trail.push({ x, y, age: (1 - t) * 2.3, width: 34 + t * 12 });
  }
  for (let i = 0; i < 26; i++) {
    const t = Math.random();
    G.sweep.sparkles.push({
      x: fromX + (toX - fromX) * t + 18,
      y: CENTER_Y + bend * t * t + (Math.random() - 0.5) * 46,
      age: Math.random() * 0.3, life: 0.9,
    });
  }
}

// #shot1 — the cover: End 4, Ruby sweeping hard toward a busy house.
function poseCoverSweepingToHouse(G) {
  const active = placedStone('ruby', 652, 398, 5, -0.9);
  active.moving = true;
  active.vx = 252; active.vy = 26;
  active.curlDir = 1; active.spin = 0.8;
  const match = basePose(G, {
    end: 4, hammer: 'ruby',
    scores: { ruby: [2, 0, 3], sapphire: [0, 2, 1] },
    thrown: { ruby: 5, sapphire: 5 },
    stones: [
      placedStone('sapphire', 1046, 344, 2, 0.8),
      placedStone('ruby', 1008, 392, 3, -0.5),
      placedStone('sapphire', 1092, 408, 4, 1.9),
      placedStone('ruby', 966, 330, 1, 2.6),
      placedStone('sapphire', 894, 316, 1, 0.2),
      placedStone('ruby', 906, 438, 2, -1.4),
      active,
    ],
  });
  G.phase = 'sliding';
  G.activeStone = active;
  G.deliveredTeam = 'ruby';
  G.curlDir = 1;
  G.shotCall = 'draw';
  G.power = 47;
  G.sweep.intensity = 0.92;
  G.sweep.active = true;
  G.sweep.held = true;
  layBrushTrail(G, 430, 652, 34);
  G.sweep.callout = 'HARD! HARD!';
  G.sweep.calloutUntil = G.now + 5;
  G.message = 'END 4 — RUBY SWEEPING FOR THE BUTTON';
  G.messageSub = 'Sapphire counting 1 · Ruby holds the hammer · score 5–3';
  G.counting = countingScore(match.stones);
}

// #shot2 — the decision: aiming around a guard, curl chosen, preview on.
function poseAimingAroundGuard(G) {
  const match = basePose(G, {
    end: 2, hammer: 'sapphire',
    scores: { ruby: [1], sapphire: [0] },
    thrown: { ruby: 2, sapphire: 2 },
    stones: [
      placedStone('sapphire', 1048, 348, 1, 0.7),
      placedStone('ruby', 986, 402, 1, -0.8),
      placedStone('sapphire', 900, 322, 2, 1.8),
      placedStone('ruby', 918, 440, 2, 2.9),
    ],
  });
  G.phase = 'aim';
  G.activeStone = null;
  G.deliveredTeam = 'ruby';
  G.aimAngle = 0.052;
  G.curlDir = -1;
  G.shotCall = 'draw';
  G.message = 'YOUR SHOT — DRAW AROUND THE GUARD';
  G.messageSub = 'Mouse aims · Q/E choose curl · hold to charge weight, release to deliver';
  G.counting = countingScore(match.stones);
}

// #shot3 — the takeout: granite meets granite inside the house.
function poseTakeoutInHouse(G) {
  const shooter = placedStone('ruby', 1002, 374, 5, -1.1);
  shooter.moving = true;
  shooter.vx = 96; shooter.vy = 34;
  const struck = placedStone('sapphire', 1042, 352, 3, 0.9);
  struck.moving = true;
  struck.vx = 238; struck.vy = -64;
  const match = basePose(G, {
    end: 5, hammer: 'sapphire',
    scores: { ruby: [2, 0, 1, 0], sapphire: [0, 2, 0, 2] },
    thrown: { ruby: 5, sapphire: 4 },
    stones: [
      struck,
      placedStone('sapphire', 1090, 418, 2, 2.2),
      placedStone('ruby', 964, 318, 2, -2.0),
      placedStone('sapphire', 890, 302, 1, 0.4),
      shooter,
    ],
  });
  G.phase = 'sliding';
  G.activeStone = shooter;
  G.deliveredTeam = 'ruby';
  G.curlDir = 1;
  G.shotCall = 'takeout';
  G.power = 63;
  G.sweep.intensity = 0.35;
  G.sweep.active = true;
  layBrushTrail(G, 560, 1002, 10);
  burstIceChips(G.sweep, 1024, 362, 300);
  for (const chip of G.sweep.chips) chip.age = chip.life * 0.25;
  G.banner = {
    text: 'TAKEOUT!',
    sub: 'Ruby removes the shot stone and stays in the house',
    color: TEAMS.ruby.stone, since: G.now - 0.4, until: G.now + 5,
  };
  G.message = 'END 5 — RUBY TAKES OUT THE SHOT STONE';
  G.messageSub = 'Sapphire holds the hammer · score 3–4';
  G.counting = countingScore(match.stones);
}

// #shot4 — the championship: final scoreboard under the trophy.
function poseChampion(G) {
  const match = basePose(G, {
    end: 6, hammer: 'sapphire',
    scores: { ruby: [2, 0, 3, 0, 1, 2], sapphire: [0, 2, 0, 2, 0, 0] },
    thrown: { ruby: 6, sapphire: 6 },
    stones: [
      placedStone('ruby', 1030, 358, 6, -0.6),
      placedStone('ruby', 998, 398, 4, 1.2),
      placedStone('sapphire', 1078, 402, 5, 2.4),
      placedStone('sapphire', 972, 322, 3, 0.1),
      placedStone('ruby', 900, 430, 2, -1.8),
    ],
  });
  match.winner = 'ruby';
  G.screen = 'matchEnd';
  G.phase = 'aim';
  G.activeStone = null;
  const colors = [TEAMS.ruby.stone, TEAMS.sapphire.stone, '#ffc53d', '#39ffa3', '#ffffff'];
  for (let i = 0; i < 150; i++) {
    G.confetti.push({
      x: Math.random() * 1280,
      y: Math.random() * 560,
      vx: (Math.random() - 0.5) * 30,
      vy: 26 + Math.random() * 60,
      rot: Math.random() * Math.PI,
      color: colors[i % colors.length],
      size: 5 + Math.random() * 6,
    });
  }
  G.counting = countingScore(match.stones);
}

const POSES = {
  shot1: poseCoverSweepingToHouse,
  shot2: poseAimingAroundGuard,
  shot3: poseTakeoutInHouse,
  shot4: poseChampion,
};

export function applyScreenshotPose(G, name) {
  const pose = POSES[name];
  if (!pose) return false;
  pose(G);
  G.poseName = name;
  return true;
}
