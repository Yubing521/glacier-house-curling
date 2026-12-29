// sweeping-brush-trail.js — the brush work: two sweepers scrubbing the
// ice ahead of a sliding stone, the glossy melted trail they leave, and
// the ice chips that fly off collisions. Sweeping is a real input with a
// real effect (see stone-physics): hold the mouse or Space, or scrub the
// mouse back and forth, and the stone runs farther and straighter.

import { clamp } from './rink-geometry-and-teams.js';

export function createSweepState() {
  return {
    active: false,          // brooms down right now
    intensity: 0,           // 0..1, smoothed
    held: false,            // mouse / Space held
    scrubEnergy: 0,         // from fast mouse wiggling
    trail: [],              // glossy brush-trail points {x, y, age, width}
    chips: [],              // ice-chip particles
    sparkles: [],           // melt-water sparkles along the trail
    callout: '',            // skip's shout: "HARD!" / "OFF!"
    calloutUntil: 0,
  };
}

// Feed mouse movement while a stone slides: fast scrubbing counts.
export function noteScrubMotion(sweep, dx, dy) {
  sweep.scrubEnergy = clamp(sweep.scrubEnergy + Math.hypot(dx, dy) / 900, 0, 1);
}

// Advance intensity toward held/scrubbed input; lay trail while active.
export function updateSweeping(sweep, stone, dt, now) {
  sweep.scrubEnergy = Math.max(0, sweep.scrubEnergy - dt * 1.7);
  const wanted = stone && stone.moving
    ? clamp((sweep.held ? 1 : 0) + sweep.scrubEnergy, 0, 1)
    : 0;
  const rate = wanted > sweep.intensity ? 7 : 4.5;
  sweep.intensity += clamp(wanted - sweep.intensity, -rate * dt, rate * dt);
  sweep.active = sweep.intensity > 0.18;

  if (sweep.active && stone && stone.moving) {
    const last = sweep.trail[sweep.trail.length - 1];
    if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 9) {
      sweep.trail.push({ x: stone.x, y: stone.y, age: 0, width: 36 + sweep.intensity * 18 });
      if (sweep.trail.length > 220) sweep.trail.shift();
    }
    if (Math.random() < 0.75) {
      sweep.sparkles.push({
        x: stone.x + 14 + Math.random() * 26,
        y: stone.y + (Math.random() - 0.5) * 44,
        age: 0, life: 0.5 + Math.random() * 0.5,
      });
    }
  }
  for (const p of sweep.trail) p.age += dt;
  sweep.trail = sweep.trail.filter((p) => p.age < 3.2);
  for (const p of sweep.sparkles) p.age += dt;
  sweep.sparkles = sweep.sparkles.filter((p) => p.age < p.life);
  updateChips(sweep, dt);
  if (now > sweep.calloutUntil) sweep.callout = '';
}

// The skip shouts the sweeping call; shown as a speech bubble.
export function shoutSweepCall(sweep, text, now, seconds = 1.1) {
  sweep.callout = text;
  sweep.calloutUntil = now + seconds;
}

// Ice chips burst where granite meets granite.
export function burstIceChips(sweep, x, y, impact) {
  const count = Math.min(26, 6 + Math.floor(impact / 9));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 26 + Math.random() * Math.min(190, impact * 0.85);
    sweep.chips.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
      age: 0, life: 0.35 + Math.random() * 0.5, size: 1.4 + Math.random() * 2.6,
    });
  }
}

export function updateChips(sweep, dt) {
  for (const c of sweep.chips) {
    c.age += dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 1 - dt * 3.2;
    c.vy = c.vy * (1 - dt * 3.2) + 130 * dt;
  }
  sweep.chips = sweep.chips.filter((c) => c.age < c.life);
}

// Draw the melted brush trail: a deep, saturated streak with dark edge
// rails and pale scrub ticks across it, fading as the film refreezes.
// The brief names the brush trail, so it is built to survive being
// shrunk: dark rails + bright core + bristle texture read at thumbnail
// size where a pale-blue wash on pale ice would vanish.
export function drawBrushTrail(ctx, sweep) {
  if (sweep.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < sweep.trail.length; i++) {
    const a = sweep.trail[i - 1];
    const b = sweep.trail[i];
    const fade = clamp(1 - b.age / 3.2, 0, 1);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;   // unit normal: across the trail
    const ny = dx / len;
    const half = b.width / 2;
    // Deep melt-water body with a darker under-edge for contrast.
    ctx.strokeStyle = `rgba(13,84,150,${0.50 * fade})`;
    ctx.lineWidth = b.width + 9;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(32,150,225,${0.68 * fade})`;
    ctx.lineWidth = b.width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Scrub ticks: short pale strokes across the trail, like bristle
    // marks left by the broom heads.
    ctx.strokeStyle = `rgba(235,248,255,${0.42 * fade})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - nx * half * 0.82, b.y - ny * half * 0.82);
    ctx.lineTo(b.x + nx * half * 0.82, b.y + ny * half * 0.82);
    ctx.stroke();
    // Dark edge rails define the trail's boundary on the pale ice.
    ctx.strokeStyle = `rgba(10,64,120,${0.78 * fade})`;
    ctx.lineWidth = 3.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(a.x + nx * half * s, a.y + ny * half * s);
      ctx.lineTo(b.x + nx * half * s, b.y + ny * half * s);
      ctx.stroke();
    }
    // Glossy melted core down the middle.
    ctx.strokeStyle = `rgba(255,255,255,${0.92 * fade})`;
    ctx.lineWidth = b.width * 0.36;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Small label pinned under the trail while the brooms are down, so the
// streak is named as well as shown: "BRUSH TRAIL — SWEEPING".
export function drawBrushTrailLabel(ctx, sweep) {
  if (!sweep.active || sweep.trail.length < 8) return;
  const p = sweep.trail[Math.floor(sweep.trail.length * 0.45)];
  const label = 'BRUSH TRAIL — SWEEPING';
  ctx.save();
  ctx.font = '800 14.5px "Arial Narrow", Arial, sans-serif';
  const w = ctx.measureText(label).width + 30;
  const x = clamp(p.x - w / 2, 84, 1280 - 84 - w);
  const y = clamp(p.y + 40, 210, 548);
  // Pointer from the chip up to the trail itself.
  ctx.fillStyle = 'rgba(6,52,84,0.92)';
  ctx.beginPath();
  ctx.moveTo(p.x - 8, y + 2);
  ctx.lineTo(p.x + 8, y + 2);
  ctx.lineTo(p.x, Math.min(y - 2, p.y + 24));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  const r = 8;
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + 28, r);
  ctx.arcTo(x + w, y + 28, x, y + 28, r);
  ctx.arcTo(x, y + 28, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(57,255,163,0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 15);
  ctx.restore();
}

export function drawIceChipsAndSparkles(ctx, sweep) {
  ctx.save();
  for (const c of sweep.chips) {
    const fade = 1 - c.age / c.life;
    ctx.fillStyle = `rgba(240,250,255,${0.9 * fade})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of sweep.sparkles) {
    const fade = 1 - p.age / p.life;
    ctx.fillStyle = `rgba(255,255,255,${0.85 * fade})`;
    const r = 2.6 * fade + 0.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r * 1.9);
    ctx.lineTo(p.x + r * 0.55, p.y);
    ctx.lineTo(p.x, p.y + r * 1.9);
    ctx.lineTo(p.x - r * 0.55, p.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
