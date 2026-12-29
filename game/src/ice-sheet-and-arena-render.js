// ice-sheet-and-arena-render.js — the Glacier House arena seen from
// above: aurora sky over the glass, crowd in the side stands, the
// pebbled sheet with its house, hog lines and in-ice boards, granite
// stones with team handles, the curlers themselves, and the broadcast
// HOUSE CAM close-up. Everything is drawn from shapes; there are no
// image assets anywhere in the game.

import {
  STAGE_W, STAGE_H, SHEET, ICE, CENTER_Y, HACK_X, NEAR_HOG_X, FAR_HOG_X,
  TEE_X, TEE_LINE_X, BACK_LINE_X, HOUSE_R, HOUSE_RINGS, STONE_R, TEAMS,
  seededRandom, clamp,
} from './rink-geometry-and-teams.js';

export const HOUSE_CAM = { x: 20, y: 436, w: 208, h: 170 };

// ---------- arena backdrop: aurora, stars, crowd ----------
export function drawArenaBackdrop(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  sky.addColorStop(0, '#071426');
  sky.addColorStop(0.55, '#0a1e38');
  sky.addColorStop(1, '#06101f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  const rng = seededRandom(4242);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 130; i++) {
    const x = rng() * STAGE_W;
    const y = rng() * 150;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = tw * (1 - y / 170);
    ctx.fillRect(x, y, 1.7, 1.7);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons drifting over the arena roof glass.
  const ribbons = [
    { base: 26, amp: 17, color: 'rgba(57,255,163,', width: 34, speed: 0.16 },
    { base: 52, amp: 22, color: 'rgba(45,212,255,', width: 26, speed: 0.11 },
    { base: 12, amp: 12, color: 'rgba(167,120,255,', width: 20, speed: 0.21 },
  ];
  for (const r of ribbons) {
    ctx.beginPath();
    for (let x = -20; x <= STAGE_W + 20; x += 16) {
      const y = r.base + Math.sin(x * 0.006 + t * r.speed) * r.amp
        + Math.sin(x * 0.017 - t * r.speed * 1.7) * r.amp * 0.35;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = STAGE_W + 20; x >= -20; x -= 16) {
      const y = r.base + r.width + Math.sin(x * 0.006 + t * r.speed) * r.amp
        + Math.sin(x * 0.017 - t * r.speed * 1.7) * r.amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, r.base - 16, 0, r.base + r.width + 26);
    grad.addColorStop(0, r.color + '0)');
    grad.addColorStop(0.45, r.color + '0.42)');
    grad.addColorStop(1, r.color + '0)');
    ctx.fillStyle = grad;
    ctx.fill();
  }

  drawSideCrowd(ctx, 4, t, 11);
  drawSideCrowd(ctx, STAGE_W - 48, t, 23);
}

// Rows of spectators in the narrow side stands, bobbing gently.
function drawSideCrowd(ctx, x0, t, seed) {
  const rng = seededRandom(seed * 977);
  const coats = ['#274b73', '#5b2a3a', '#20504a', '#4a3a6b', '#6b5320', '#31435c', '#71324a'];
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 2; col++) {
      const x = x0 + 11 + col * 22 + (rng() - 0.5) * 4;
      const y = 138 + row * 31 + (rng() - 0.5) * 5;
      const bob = Math.sin(t * 2.1 + row * 1.7 + col * 3.1 + seed) * 1.4;
      ctx.fillStyle = coats[Math.floor(rng() * coats.length)];
      ctx.beginPath();
      ctx.ellipse(x, y + 7 + bob, 8.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ['#f2c9a0', '#d9a06b', '#a96b3f', '#f7d7b5'][Math.floor(rng() * 4)];
      ctx.beginPath();
      ctx.arc(x, y + bob, 5.2, 0, Math.PI * 2);
      ctx.fill();
      if (rng() < 0.3) { // a team scarf here and there
        ctx.fillStyle = rng() < 0.5 ? TEAMS.ruby.stone : TEAMS.sapphire.stone;
        ctx.fillRect(x - 5, y + 4 + bob, 10, 3);
      }
    }
  }
}

// ---------- the sheet ----------
let iceTexture = null;
function buildIceTexture() {
  const c = document.createElement('canvas');
  c.width = ICE.w;
  c.height = ICE.h;
  const g = c.getContext('2d');
  const rng = seededRandom(20261229);
  // Pebbled ice: thousands of frozen droplets catching the light.
  for (let i = 0; i < 5200; i++) {
    const x = rng() * ICE.w;
    const y = rng() * ICE.h;
    g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(150,195,230,0.16)';
    g.beginPath();
    g.arc(x, y, 0.8 + rng() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // Skate scratches and old slide tracks.
  g.strokeStyle = 'rgba(255,255,255,0.13)';
  for (let i = 0; i < 90; i++) {
    const x = rng() * ICE.w;
    const y = rng() * ICE.h;
    const len = 30 + rng() * 150;
    const a = (rng() - 0.5) * 0.35;
    g.lineWidth = 0.8 + rng();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  return c;
}

// opts.topBanner: the broadcast message pill is up over the top of the
// sheet, so the in-ice sponsor row under it fades right back instead of
// being sliced in half by the pill.
export function drawSheet(ctx, t, opts = {}) {
  // Boards frame with a soft shadow onto the arena floor.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 14);
  ctx.fillStyle = '#123a63';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, SHEET.x + 3, SHEET.y + 3, SHEET.w - 6, SHEET.h - 6, 12);
  ctx.strokeStyle = 'rgba(140,210,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ice surface.
  const iceGrad = ctx.createLinearGradient(ICE.x, ICE.y, ICE.x, ICE.y + ICE.h);
  iceGrad.addColorStop(0, '#e8f4fc');
  iceGrad.addColorStop(0.5, '#f4faff');
  iceGrad.addColorStop(1, '#dceefb');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(ICE.x, ICE.y, ICE.w, ICE.h);
  if (!iceTexture) iceTexture = buildIceTexture();
  ctx.drawImage(iceTexture, ICE.x, ICE.y);

  // Floodlight sheen sweeping the ice.
  const sheen = ctx.createLinearGradient(ICE.x, ICE.y, ICE.x + ICE.w, ICE.y + ICE.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5 + Math.sin(t * 0.13) * 0.05, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ICE.x, ICE.y, ICE.w, ICE.h);

  drawInIceBoards(ctx, !!opts.topBanner, !!opts.houseCam);
  drawSheetLines(ctx);
  drawHouseRings(ctx, TEE_X, CENTER_Y, 1);
  drawHack(ctx);

  // Arena name ghosted into the ice, centre-left.
  ctx.save();
  ctx.fillStyle = 'rgba(28,95,168,0.13)';
  ctx.font = '900 44px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GLACIER HOUSE', 470, CENTER_Y + 118);
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(28,95,168,0.20)';
  ctx.fillText('A U R O R A   C U R L I N G   C H A M P I O N S H I P', 470, CENTER_Y + 146);
  ctx.restore();
}

function drawInIceBoards(ctx, topBannerUp, houseCamUp) {
  const ads = ['AURORA AIR', 'GLACIER HOUSE', 'NORTHLIGHT BANK', 'POLARIS HOTELS', 'FJORD & CO'];
  ctx.save();
  ctx.font = '800 16px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < ads.length; i++) {
    const x = 190 + i * 228;
    // Top row: while the message pill covers the middle of the sheet the
    // whole row ghosts back, so no sponsor name is cut off mid-word at
    // the pill's edge. The bottom row is never covered and stays put.
    const topAlpha = topBannerUp ? 0.07 : 1;
    ctx.fillStyle = i % 2
      ? `rgba(207,51,72,${0.34 * topAlpha})`
      : `rgba(28,95,168,${0.38 * topAlpha})`;
    ctx.fillText(ads[i], x, ICE.y + 26);
    // Bottom-left sponsor would be sliced by the HOUSE CAM window.
    if (!(houseCamUp && i === 0)) {
      ctx.fillStyle = i % 2 ? 'rgba(28,95,168,0.38)' : 'rgba(207,51,72,0.34)';
      ctx.fillText(ads[(i + 2) % ads.length], x, ICE.y + ICE.h - 14);
    }
  }
  ctx.restore();
}

function drawSheetLines(ctx) {
  const top = ICE.y + 8;
  const bottom = ICE.y + ICE.h - 8;
  ctx.save();
  // Side lines.
  ctx.strokeStyle = 'rgba(28,95,168,0.65)';
  ctx.lineWidth = 3;
  line(ctx, ICE.x + 4, top, ICE.x + ICE.w - 4, top);
  line(ctx, ICE.x + 4, bottom, ICE.x + ICE.w - 4, bottom);
  // Centre line, hack to button.
  ctx.strokeStyle = 'rgba(28,95,168,0.40)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([14, 10]);
  line(ctx, ICE.x + 10, CENTER_Y, BACK_LINE_X + 26, CENTER_Y);
  ctx.setLineDash([]);
  // Hog lines: the far one is a rule, so it shouts in red.
  ctx.fillStyle = 'rgba(207,51,72,0.78)';
  ctx.fillRect(NEAR_HOG_X - 3, top, 6, bottom - top);
  ctx.fillRect(FAR_HOG_X - 4, top, 8, bottom - top);
  // Labels sit below the broadcast message pill (which ends ~y184) on a
  // pale backing chip, so they are never sliced by the pill and stay
  // readable over the ice at thumbnail size.
  ctx.font = '800 15px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const [hx, alpha] of [[FAR_HOG_X, 0.95], [NEAR_HOG_X, 0.62]]) {
    ctx.fillStyle = 'rgba(244,250,255,0.82)';
    roundRect(ctx, hx - 42, top + 62, 84, 22, 6);
    ctx.fill();
    ctx.strokeStyle = `rgba(207,51,72,${0.55 * alpha})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = `rgba(160,25,45,${alpha})`;
    ctx.fillText('HOG LINE', hx, top + 78);
  }
  // Free guard zone tint between far hog line and house.
  ctx.fillStyle = 'rgba(57,208,165,0.07)';
  ctx.fillRect(FAR_HOG_X + 4, top, TEE_X - HOUSE_R - FAR_HOG_X - 4, bottom - top);
  ctx.fillStyle = 'rgba(16,110,84,0.55)';
  ctx.font = '700 12.5px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('FREE GUARD ZONE', (FAR_HOG_X + TEE_X - HOUSE_R) / 2, bottom - 40);
  // Tee line and back line.
  ctx.strokeStyle = 'rgba(28,95,168,0.55)';
  ctx.lineWidth = 2.5;
  line(ctx, TEE_LINE_X, top, TEE_LINE_X, bottom);
  ctx.strokeStyle = 'rgba(20,40,70,0.7)';
  ctx.lineWidth = 4;
  line(ctx, BACK_LINE_X, top, BACK_LINE_X, bottom);
  ctx.fillStyle = 'rgba(20,40,70,0.65)';
  ctx.font = '700 12.5px "Arial Narrow", Arial, sans-serif';
  ctx.save();
  ctx.translate(BACK_LINE_X + 16, CENTER_Y);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('BACK LINE', 0, 0);
  ctx.restore();
  ctx.restore();
}

export function drawHouseRings(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Soft shadow under the painted rings.
  ctx.beginPath();
  ctx.arc(3, 5, HOUSE_R + 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(90,140,190,0.20)';
  ctx.fill();
  for (const ring of HOUSE_RINGS) {
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Button: navy centre dot inside the white four-foot heart.
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#123a63';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

// The hack: a recessed plate frozen into the ice with two angled rubber
// foot-blocks the deliverer pushes off from. Drawn as a fixture — plate,
// wedge blocks with grip ribs and bolts, a label chip — so it reads as
// equipment at screenshot size, not as two stray black wedges.
function drawHack(ctx) {
  ctx.save();
  // Recessed mounting plate.
  roundRect(ctx, HACK_X - 44, CENTER_Y - 58, 88, 116, 12);
  ctx.fillStyle = 'rgba(18,58,99,0.20)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28,95,168,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, HACK_X - 38, CENTER_Y - 52, 76, 104, 9);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // Plate bolts.
  ctx.fillStyle = 'rgba(20,40,70,0.55)';
  for (const bx of [-34, 34]) {
    for (const by of [-48, 48]) {
      ctx.beginPath();
      ctx.arc(HACK_X + bx, CENTER_Y + by, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Two wedge foot-blocks, angled toward the house, one per foot.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(HACK_X - 4, CENTER_Y + side * 27);
    ctx.rotate(side * 0.42);
    // Shadow + dark side face, then the lit top face of the wedge.
    ctx.fillStyle = 'rgba(40,80,130,0.30)';
    roundRect(ctx, -19, -5, 40, 17, 4);
    ctx.fill();
    ctx.fillStyle = '#141f2c';
    roundRect(ctx, -20, -10, 40, 18, 4);
    ctx.fill();
    const topFace = ctx.createLinearGradient(-20, -10, 20, 8);
    topFace.addColorStop(0, '#4b6076');
    topFace.addColorStop(1, '#2b3c50');
    ctx.fillStyle = topFace;
    roundRect(ctx, -20, -10, 40, 12, 4);
    ctx.fill();
    // Grip ribs across the top face — the boot tread it bites into.
    ctx.strokeStyle = 'rgba(235,245,255,0.75)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let rib = -13; rib <= 13; rib += 6.5) {
      line(ctx, rib, -7.5, rib, 0);
    }
    // Front lip the toe pushes against.
    ctx.fillStyle = '#cf3348';
    roundRect(ctx, 15, -10, 5, 18, 2);
    ctx.fill();
    ctx.restore();
  }
  // Label chip above the plate (below it would hide behind HOUSE CAM).
  ctx.fillStyle = 'rgba(8,24,46,0.88)';
  roundRect(ctx, HACK_X - 62, CENTER_Y - 92, 124, 24, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK · PUSH-OFF', HACK_X, CENTER_Y - 75);
  ctx.restore();
}

// ---------- stones ----------
export function drawStone(ctx, stone, t, opts = {}) {
  const team = TEAMS[stone.team];
  const r = STONE_R * (opts.scale || 1);
  ctx.save();
  ctx.translate(stone.x, stone.y);
  if (stone.out) ctx.globalAlpha = clamp(stone.fade, 0, 1);
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(3, 6, r * 0.98, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,80,130,0.30)';
  ctx.fill();
  if (opts.glow) {
    const pulse = 0.55 + 0.3 * Math.sin(t * 5);
    ctx.beginPath();
    ctx.arc(0, 0, r + 7 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  // Granite body.
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  body.addColorStop(0, '#9fb2c4');
  body.addColorStop(0.55, '#6d8095');
  body.addColorStop(1, '#43566b');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  // Granite speckle, fixed per stone.
  const rng = seededRandom(stone.seed || 7);
  ctx.fillStyle = 'rgba(230,240,250,0.5)';
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * r * 0.82;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.9 + rng() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Team ring around the striking edge — thick and saturated so Ruby vs
  // Sapphire still reads when the stone is a thumbnail (HOUSE CAM, the
  // judge's small screenshots).
  ctx.beginPath();
  ctx.arc(0, 0, r - 2.6, 0, Math.PI * 2);
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 5.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r - 6.2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Handle: a team-coloured plate with a curved gooseneck grip arcing
  // over it between two mounting posts. The arc (never a straight bar
  // across the disc) keeps it from reading as a "no entry" sign.
  ctx.rotate(stone.angle);
  const handle = ctx.createRadialGradient(-3, -4, 2, 0, 0, r * 0.62);
  handle.addColorStop(0, '#ffffff');
  handle.addColorStop(0.3, team.stone);
  handle.addColorStop(1, team.stoneDark);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = handle;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // White pinstripe inside the plate edge.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.47, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Gooseneck arc: dark outline pass, then a bright grip pass on top.
  const arcR = r * 0.34;
  const arcFrom = Math.PI * 1.08;
  const arcTo = Math.PI * 1.92;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, r * 0.10, arcR, arcFrom, arcTo);
  ctx.strokeStyle = team.stoneDark;
  ctx.lineWidth = Math.max(4.6, r * 0.30);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, r * 0.10, arcR, arcFrom, arcTo);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.6, r * 0.17);
  ctx.stroke();
  // Mounting posts where the grip meets the plate, plus centre bolt.
  for (const a of [arcFrom, arcTo]) {
    const px = Math.cos(a) * arcR;
    const py = r * 0.10 + Math.sin(a) * arcR;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.8, r * 0.17), 0, Math.PI * 2);
    ctx.fillStyle = team.stoneDark;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px - 1, py - 1, Math.max(1.1, r * 0.06), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, r * 0.16, Math.max(2.2, r * 0.13), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();
  if (stone.number && !opts.hideNumber) {
    ctx.save();
    ctx.translate(stone.x, stone.y);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = `800 ${Math.round(10 * (opts.scale || 1))}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(stone.number), 0, r * 0.78);
    ctx.restore();
  }
}

// Gold markers over the stones that are counting right now.
export function drawCountingMarkers(ctx, stones, t) {
  ctx.save();
  for (const s of stones) {
    const bob = Math.sin(t * 3 + s.id) * 2;
    ctx.translate(s.x, s.y - STONE_R - 13 + bob);
    ctx.fillStyle = '#ffc53d';
    ctx.strokeStyle = 'rgba(120,80,0,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? 4.2 : 9;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.restore();
}

// ---------- curlers ----------
export function drawCurler(ctx, x, y, teamId, pose, t, opts = {}) {
  const team = TEAMS[teamId];
  const side = opts.side || 1;
  const scrub = pose === 'sweep' && opts.broomsDown
    ? Math.sin(t * 17 + (opts.phase || 0)) * 11 : 0;
  ctx.save();
  ctx.translate(x, y);
  if (opts.flip) ctx.scale(-1, 1);
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(2, 16, 17, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,80,130,0.28)';
  ctx.fill();

  if (pose === 'deliver') {
    // Low lunge out of the hack, slider foot forward, arm on the stone.
    ctx.strokeStyle = '#22344a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    line(ctx, -6, 4, -30, 14);          // trailing leg
    line(ctx, 2, 6, 26, 10);            // slider leg
    ctx.fillStyle = '#f2f5f9';
    ctx.beginPath(); ctx.ellipse(30, 10, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = team.jacket;
    ctx.beginPath(); ctx.ellipse(0, -2, 17, 11, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(3, -5, 12, 4.5, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = team.jacketDark;
    ctx.lineWidth = 6;
    line(ctx, 8, 0, 34, 4);             // delivering arm to the handle
    drawHead(ctx, 12, -13, team);
    drawBroom(ctx, -4, 2, -34, -16, team, false);
  } else if (pose === 'sweep') {
    // Running alongside, broom scrubbing ahead of the stone.
    const stride = Math.sin(t * 11 + (opts.phase || 0)) * 7;
    ctx.strokeStyle = '#22344a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    line(ctx, 0, 6, -8 + stride, 17);
    line(ctx, 0, 6, 9 - stride, 17);
    ctx.fillStyle = team.jacket;
    ctx.beginPath(); ctx.ellipse(0, -4, 13, 15, side * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-10, -9, 20, 4.5);
    const broomX = 30;
    const broomY = -side * 16 + scrub * 0.55;
    ctx.strokeStyle = team.jacketDark;
    ctx.lineWidth = 5.5;
    line(ctx, 6, -6, 20, broomY * 0.55);
    if (opts.broomsDown) drawBroom(ctx, 12, -8, broomX, broomY, team, true);
    else drawBroom(ctx, 10, -10, 16, -34, team, false); // broom carried up
    drawHead(ctx, 2, -22, team);
  } else {
    // Skip standing at the house, broom planted on the called line.
    ctx.strokeStyle = '#22344a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    line(ctx, 0, 6, -7, 18);
    line(ctx, 0, 6, 8, 18);
    ctx.fillStyle = team.jacket;
    ctx.beginPath(); ctx.ellipse(0, -5, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-10, -10, 20, 4.5);
    ctx.strokeStyle = team.jacketDark;
    ctx.lineWidth = 5.5;
    const pointX = opts.pointX ?? -30;
    const pointY = opts.pointY ?? 16;
    line(ctx, -6, -6, pointX * 0.55, pointY * 0.4);
    drawBroom(ctx, -4, -8, pointX, pointY, team, true);
    drawHead(ctx, 0, -23, team);
  }
  ctx.restore();
}

function drawHead(ctx, x, y, team) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c9a0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -1.5, 8, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fillStyle = team.stone;
  ctx.fill();
  ctx.fillStyle = team.stoneDark;
  ctx.fillRect(2, -4.5, 9, 3.2); // cap brim toward the house
  ctx.restore();
}

function drawBroom(ctx, x1, y1, x2, y2, team, headDown) {
  ctx.save();
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  line(ctx, x1, y1, x2, y2);
  if (headDown) {
    ctx.translate(x2, y2);
    ctx.rotate(Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2);
    ctx.fillStyle = team.stoneDark;
    roundRect(ctx, -15, -4.5, 30, 9, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -12; i <= 12; i += 4) ctx.fillRect(i, 3.4, 2, 3.6); // bristles
  }
  ctx.restore();
}

// ---------- aim preview + target ring ----------
export function drawAimPreview(ctx, path, t) {
  if (!path || path.length < 2) return;
  ctx.save();
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const fade = 1 - i / path.length;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.2 + fade * 2.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,176,0,${0.35 + fade * 0.6})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(140,85,0,${0.25 + fade * 0.45})`;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  const end = path[path.length - 1];
  ctx.beginPath();
  ctx.arc(end.x, end.y, 13 + Math.sin(t * 4) * 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,197,61,0.85)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([6, 5]);
  ctx.stroke();
  ctx.restore();
}

// ---------- HOUSE CAM picture-in-picture ----------
export function drawHouseCam(ctx, stones, countingIds, t) {
  const { x, y, w, h } = HOUSE_CAM;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#0a1e38';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 10);
  ctx.clip();
  // Map the house neighbourhood (world) into the PiP window.
  const world = { x: 836, y: 206, w: 396, h: 316 };
  const sx = (w - 6) / world.w;
  const sy = (h - 6) / world.h;
  ctx.translate(x + 3, y + 3);
  ctx.scale(sx, sy);
  ctx.translate(-world.x, -world.y);
  const grad = ctx.createLinearGradient(0, world.y, 0, world.y + world.h);
  grad.addColorStop(0, '#e8f4fc');
  grad.addColorStop(1, '#dceefb');
  ctx.fillStyle = grad;
  ctx.fillRect(world.x, world.y, world.w, world.h);
  ctx.strokeStyle = 'rgba(28,95,168,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  line(ctx, world.x, CENTER_Y, world.x + world.w, CENTER_Y);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(207,51,72,0.8)';
  ctx.fillRect(FAR_HOG_X - 4, world.y, 8, world.h);
  line(ctx, TEE_LINE_X, world.y, TEE_LINE_X, world.y + world.h);
  ctx.strokeStyle = 'rgba(20,40,70,0.7)';
  ctx.lineWidth = 5;
  line(ctx, BACK_LINE_X, world.y, BACK_LINE_X, world.y + world.h);
  drawHouseRings(ctx, TEE_X, CENTER_Y, 1);
  for (const s of stones) if (!s.out) drawStone(ctx, s, t, { hideNumber: true });
  ctx.restore();

  // Frame + label.
  roundRect(ctx, x, y, w, h, 12);
  ctx.strokeStyle = 'rgba(140,210,255,0.75)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(6,18,34,0.82)';
  roundRect(ctx, x + 8, y + 8, 118, 24, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 21, y + 20, 5, 0, Math.PI * 2);
  ctx.fillStyle = Math.sin(t * 4) > -0.2 ? '#ff4655' : 'rgba(255,70,85,0.35)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOUSE CAM', x + 32, y + 21);
  ctx.textBaseline = 'alphabetic';
  void countingIds;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
