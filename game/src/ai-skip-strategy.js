// ai-skip-strategy.js — the Sapphire skip. It reads the house the way a
// curler does (who is counting, where the guards sit, who holds the
// hammer, how many stones are left), sketches candidate shots — draws,
// guards, freezes, takeouts, hit-and-rolls — slides each one headlessly
// through the real physics, and plays the line that leaves the best
// house. Difficulty is honest aiming error on top of a good plan, never
// a different plan.

import {
  CENTER_Y, RELEASE_X, TEE_X, FAR_HOG_X, HOUSE_R, DIFFICULTIES, otherTeam,
  clamp, distToButton, stoneInHouse,
} from './rink-geometry-and-teams.js';
import {
  simulateShot, speedToWeight, speedToStopAt, expectedCurlOffset,
} from './stone-physics-and-collisions.js';
import { countingScore, stonesByDistance } from './match-state-and-rules.js';

// Value of a resting position for `team`: counting points dominate, then
// stones in the house, guards in front, and shot-stone advantage.
export function evaluateHouse(stones, team, context = {}) {
  const foe = otherTeam(team);
  const count = countingScore(stones);
  let value = 0;
  if (count.team === team) value += count.points * 100;
  if (count.team === foe) value -= count.points * 100;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    const mine = s.team === team;
    if (stoneInHouse(s)) {
      const worth = 34 - d * 0.16 + (d < 30 ? 14 : 0);
      value += mine ? worth : -worth;
    } else if (s.x > FAR_HOG_X && s.x < TEE_X) {
      // A guard in front of the house protects what is behind it.
      const centrality = 1 - Math.min(1, Math.abs(s.y - CENTER_Y) / 190);
      const worth = 7 + centrality * 9;
      value += mine ? worth : -worth * 0.8;
    } else if (s.x >= TEE_X && d < HOUSE_R + 70) {
      value += mine ? 5 : -5; // back-house stone, a spare point later
    }
  }
  // With the hammer and stones to spare, patience is worth something;
  // without it, a blank end is a small win for the team throwing first.
  if (context.lastStone && count.team === null) {
    value += context.hasHammer ? -18 : 10;
  }
  return value;
}

// Build a shot that would rest near (tx, ty) with `arrivalSpeed` left in
// it, aiming off against the curl. Both curls are offered to the search.
function shotToward(tx, ty, arrivalSpeed, curlDir, label) {
  const dx = tx - RELEASE_X;
  const dy = ty - CENTER_Y;
  const distance = Math.hypot(dx, dy);
  const releaseSpeed = Math.sqrt(
    Math.max(60, speedToStopAt(distance) ** 2 + arrivalSpeed ** 2),
  );
  const weight = speedToWeight(releaseSpeed);
  const curlOffset = expectedCurlOffset(weight) * (arrivalSpeed > 40 ? 0.62 : 1);
  const aimY = ty - curlDir * curlOffset;
  const angle = Math.atan2(aimY - CENTER_Y, dx);
  return { angle, weight, curlDir, label, targetX: tx, targetY: ty };
}

// Candidate shots a skip would call from this house.
export function candidateShots(match, team) {
  const foe = otherTeam(team);
  const shots = [];
  const add = (tx, ty, arrival, label) => {
    for (const curlDir of [1, -1]) shots.push(shotToward(tx, ty, arrival, curlDir, label));
  };
  const count = countingScore(match.stones);
  const foeStones = stonesByDistance(match.stones, foe).filter((e) => stoneInHouse(e.stone));
  const myStones = stonesByDistance(match.stones, team).filter((e) => stoneInHouse(e.stone));

  // Draws: button, front of the house, back of the house, either wing.
  add(TEE_X, CENTER_Y, 0, 'draw to the button');
  add(TEE_X - 52, CENTER_Y, 0, 'draw to the front four-foot');
  add(TEE_X + 58, CENTER_Y, 0, 'draw to the back of the house');
  add(TEE_X - 18, CENTER_Y - 74, 0, 'draw to the top wing');
  add(TEE_X - 18, CENTER_Y + 74, 0, 'draw to the bottom wing');

  // Guards: centre guard and both corner guards.
  add(FAR_HOG_X + 22, CENTER_Y, 0, 'centre guard');
  add(FAR_HOG_X + 40, CENTER_Y - 104, 0, 'corner guard');
  add(FAR_HOG_X + 40, CENTER_Y + 104, 0, 'corner guard');

  // Takeouts and hit-and-rolls on every foe stone in the house, plus a
  // freeze onto the shot stone.
  for (const { stone } of foeStones.slice(0, 3)) {
    add(stone.x, stone.y, 215, 'takeout');
    add(stone.x, stone.y - 26, 190, 'hit and roll');
    add(stone.x, stone.y + 26, 190, 'hit and roll');
    add(stone.x - 40, stone.y, 0, 'freeze');
  }
  // Raise one of our own guards into the house when we are not counting.
  if (count.team !== team) {
    const guards = stonesByDistance(match.stones, team)
      .filter((e) => !stoneInHouse(e.stone) && e.stone.x > FAR_HOG_X && e.stone.x < TEE_X);
    for (const { stone } of guards.slice(0, 2)) {
      add(stone.x, stone.y, 120, 'raise the guard');
    }
  }
  // Peel a foe guard that is shielding their counting stone.
  if (count.team === foe && myStones.length === 0) {
    const foeGuards = stonesByDistance(match.stones, foe)
      .filter((e) => !stoneInHouse(e.stone) && e.stone.x > FAR_HOG_X && e.stone.x < TEE_X);
    for (const { stone } of foeGuards.slice(0, 2)) {
      add(stone.x, stone.y, 200, 'peel the guard');
    }
  }
  return shots;
}

// Choose and play a shot: search, then add difficulty-scaled error.
// `rng` is injectable so playtests can be deterministic.
export function chooseAiShot(match, team, rng = Math.random) {
  const difficulty = DIFFICULTIES[match.difficulty] || DIFFICULTIES.club;
  const context = {
    lastStone: match.deliveriesThisEnd >= 11,
    hasHammer: match.hammer === team,
  };
  const before = evaluateHouse(match.stones, team, context);
  let best = null;
  for (const candidate of candidateShots(match, team)) {
    // A whisper of variety so equal lines are not always the same call.
    const jitter = (rng() - 0.5) * 1.6;
    const sim = simulateShot(match.stones, team, candidate);
    let value = evaluateHouse(sim.stones, team, context) + jitter;
    // A hogged or out-the-back delivery is a wasted stone.
    if (sim.thrown.out) value -= 46;
    if (!sim.thrown.contacted && sim.thrown.x < FAR_HOG_X) value -= 46;
    if (!best || value > best.value) best = { ...candidate, value };
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5; // ~N(0, 0.4)
  const played = {
    angle: clamp(best.angle + gauss() * difficulty.angleSigma * 2.2, -0.17, 0.17),
    weight: clamp(best.weight + gauss() * difficulty.weightSigma * 2.2, 8, 98),
    curlDir: best.curlDir,
    label: best.label,
    targetX: best.targetX,
    targetY: best.targetY,
    plannedValue: best.value,
    valueBefore: before,
  };
  return played;
}

// While its stone slides, the AI sweepers work when the stone looks
// light for its target or is curling off the called line.
export function aiShouldSweep(stone, shot) {
  if (!stone || !stone.moving || !shot) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 40) return false;
  const stopX = stone.x + (stone.vx * Math.abs(stone.vx)) / (2 * 88);
  const lightForTarget = stopX < (shot.targetX || TEE_X) - 26;
  const driftingOffLine = Math.abs(stone.y - (shot.targetY || CENTER_Y)) > 74 && stone.x > FAR_HOG_X - 240;
  return lightForTarget || driftingOffLine;
}
