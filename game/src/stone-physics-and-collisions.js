// stone-physics-and-collisions.js — how a granite stone slides, curls and
// collides. One pure stepper drives the live game, the player's aim preview
// and the AI skip's shot search, so what the preview hints and what the AI
// plans are what the ice actually does.
//
// Curl model: a rotating stone bends toward its rotation. The sideways
// acceleration grows as the stone slows (the late curl every curler
// plays for), and sweeping in front of it melts a film of water that
// both cuts friction and straightens the line.

import {
  ICE, CENTER_Y, RELEASE_X, BACK_LINE_X, STONE_R, clamp,
} from './rink-geometry-and-teams.js';

export const ICE_FRICTION = 88;        // px/s^2 of deceleration on clean ice
export const SWEEP_FRICTION_FACTOR = 0.85; // sweeping lets it run farther
export const SWEEP_CURL_FACTOR = 0.38;     // ...and straighter
export const STONE_RESTITUTION = 0.94;     // granite on granite, nearly elastic
export const STOP_SPEED = 7;               // below this a stone is at rest

// Charge 0..100 -> release speed. Draw weight to the button is ~47.
export function weightToSpeed(weight) {
  return 160 + clamp(weight, 0, 100) * 4.62;
}
export function speedToWeight(speed) {
  return clamp((speed - 160) / 4.62, 0, 100);
}

// Speed needed to slide `distance` px and stop there (no sweeping).
export function speedToStopAt(distance, swept = false) {
  const a = ICE_FRICTION * (swept ? SWEEP_FRICTION_FACTOR : 1);
  return Math.sqrt(Math.max(0, 2 * a * distance));
}

// Sideways curl acceleration at a given speed. `spin` is 0..1 of the
// delivered rotation still alive; knocked stones carry almost none.
export function curlAcceleration(speed, spin) {
  return spin * 4700 / (speed + 130);
}

// Roughly how far a draw-weight stone bends sideways over its whole run.
// The AI aims off by this much; the player learns it by eye.
export function expectedCurlOffset(weight) {
  const v = weightToSpeed(weight);
  return clamp(34000 / (v + 170), 30, 88);
}

let nextStoneId = 1;
export function makeStone(team, x, y, number) {
  return {
    id: nextStoneId++, team, number: number || 0,
    x, y, vx: 0, vy: 0,
    angle: 0, spinRate: 0,      // handle rotation, radians and rad/s
    curlDir: 1, spin: 0,        // curl direction and remaining rotation
    moving: false, out: false, fade: 1,
    contacted: false,           // delivered stone touched another stone
    seed: (nextStoneId * 2654435761) % 100000,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

// Deliver a stone from the hack: aim angle (radians, 0 = straight down
// the centre line), charge weight and curl direction.
export function deliverStone(stone, aimAngle, weight, curlDir) {
  const speed = weightToSpeed(weight);
  stone.x = RELEASE_X;
  stone.y = CENTER_Y;
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.curlDir = curlDir;
  stone.spin = 1;
  stone.spinRate = curlDir * 2.4;
  stone.angle = curlDir > 0 ? -0.7 : 0.7;
  stone.moving = true;
  stone.out = false;
  stone.fade = 1;
  stone.contacted = false;
  return stone;
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyStoneMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Advance every stone by dt. env: { sweptStoneId, sweepIntensity (0..1),
// onCollide(a, b, impactSpeed), onOut(stone) } — callbacks are optional
// so headless simulation stays silent and allocation-light.
export function stepStones(stones, dt, env = {}) {
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let i = 0; i < subSteps; i++) stepOnce(stones, h, env);
}

function stepOnce(stones, dt, env) {
  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const speed = stoneSpeed(s);
    if (speed <= STOP_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false; s.spin = 0;
      continue;
    }
    const swept = env.sweptStoneId === s.id ? clamp(env.sweepIntensity || 0, 0, 1) : 0;
    // Curl: bend perpendicular to travel, toward the rotation side.
    // Travelling +x, an in-turn (+1) bends +y (down-screen).
    if (s.spin > 0.01) {
      const a = curlAcceleration(speed, s.spin) * (1 - swept * (1 - SWEEP_CURL_FACTOR));
      const px = -s.vy / speed;
      const py = s.vx / speed;
      s.vx += px * a * s.curlDir * dt;
      s.vy += py * a * s.curlDir * dt;
      s.spin = Math.max(0, s.spin - dt * 0.055 * (speed / 300));
    }
    // Friction opposes travel; sweeping melts the film and cuts it.
    const decel = ICE_FRICTION * (1 - swept * (1 - SWEEP_FRICTION_FACTOR));
    const newSpeed = Math.max(0, speed - decel * dt);
    const scale = speed > 0 ? newSpeed / speed : 0;
    s.vx *= scale;
    s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spinRate * dt;
    s.spinRate *= Math.max(0, 1 - dt * 0.35);
    if (newSpeed <= STOP_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false; s.spin = 0;
    }
    // Out of play: across a side line or past the back line.
    if (s.y < ICE.y - 2 || s.y > ICE.y + ICE.h + 2 || s.x > BACK_LINE_X + 14 || s.x < ICE.x - 10) {
      s.out = true;
      s.moving = false;
      if (env.onOut) env.onOut(s);
    }
  }
  resolveCollisions(stones, env);
}

// Equal-mass elastic collisions with a whisper of energy loss, plus a
// little spin handed to the struck stone — enough for hit-and-roll.
export function resolveCollisions(stones, env = {}) {
  const minDist = STONE_R * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      // Separate overlapping granite.
      const overlap = (minDist - d) / 2 + 0.05;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      // Exchange the normal velocity components (equal mass).
      const avn = a.vx * nx + a.vy * ny;
      const bvn = b.vx * nx + b.vy * ny;
      const closing = avn - bvn;
      if (closing <= 0) continue;
      const impulse = closing * (1 + STONE_RESTITUTION) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > STOP_SPEED;
      b.moving = stoneSpeed(b) > STOP_SPEED;
      a.contacted = true;
      b.contacted = true;
      // Struck stone picks up a trace of rotation; shooter keeps its own.
      if (b.spin < 0.12) { b.curlDir = a.curlDir; b.spin = 0.12; b.spinRate = a.spinRate * 0.4; }
      if (env.onCollide) env.onCollide(a, b, closing);
    }
  }
}

// Headless slide used by the aim preview and the AI: clones the stones,
// delivers `shot` for `team`, steps until everything rests, and returns
// the final stones plus the delivered stone's path (for the preview dots).
export function simulateShot(stones, team, shot, options = {}) {
  const sim = cloneStones(stones.filter((s) => !s.out));
  const thrown = makeStone(team, RELEASE_X, CENTER_Y, 0);
  deliverStone(thrown, shot.angle, shot.weight, shot.curlDir);
  sim.push(thrown);
  const path = options.recordPath ? [{ x: thrown.x, y: thrown.y }] : null;
  const dt = 1 / 60;
  let t = 0;
  while (t < 9 && anyStoneMoving(sim)) {
    stepStones(sim, dt, {
      sweptStoneId: options.swept ? thrown.id : -1,
      sweepIntensity: options.swept ? 0.85 : 0,
    });
    t += dt;
    if (path && Math.round(t / dt) % 4 === 0) path.push({ x: thrown.x, y: thrown.y });
  }
  return { stones: sim, thrown, path, seconds: t };
}
