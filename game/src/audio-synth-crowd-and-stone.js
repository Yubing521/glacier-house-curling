// audio-synth-crowd-and-stone.js — every sound is synthesised with
// WebAudio: the low rumble of a sliding stone, granite clacking on
// granite, brooms swishing, the crowd swelling for a takeout, and a
// small aurora chime when an end is scored. No audio files, no network.

export function createAudio() {
  return { ctx: null, master: null, muted: false, slideGain: null, slideFilter: null, sweepGain: null };
}

function ensureContext(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  audio.ctx = new AC();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = audio.muted ? 0 : 0.85;
  audio.master.connect(audio.ctx.destination);
  startSlideLoop(audio);
  startSweepLoop(audio);
  return true;
}

export function unlockAudio(audio) {
  ensureContext(audio);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.85;
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Continuous stone rumble: filtered noise whose gain follows stone speed.
function startSlideLoop(audio) {
  const ctx = audio.ctx;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 2);
  source.loop = true;
  audio.slideFilter = ctx.createBiquadFilter();
  audio.slideFilter.type = 'lowpass';
  audio.slideFilter.frequency.value = 320;
  audio.slideGain = ctx.createGain();
  audio.slideGain.gain.value = 0;
  source.connect(audio.slideFilter).connect(audio.slideGain).connect(audio.master);
  source.start();
}

// Continuous broom swish: band-passed noise while sweeping.
function startSweepLoop(audio) {
  const ctx = audio.ctx;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 2);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  filter.Q.value = 0.7;
  audio.sweepGain = ctx.createGain();
  audio.sweepGain.gain.value = 0;
  source.connect(filter).connect(audio.sweepGain).connect(audio.master);
  source.start();
}

export function updateSlideAndSweepSound(audio, stoneSpeed, sweepIntensity) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const slide = Math.min(0.34, stoneSpeed / 1500);
  audio.slideGain.gain.setTargetAtTime(slide, t, 0.08);
  audio.slideFilter.frequency.setTargetAtTime(240 + stoneSpeed * 1.5, t, 0.1);
  audio.sweepGain.gain.setTargetAtTime(sweepIntensity * 0.13, t, 0.06);
}

// Granite on granite: a bright clack with a short stone ring.
export function playStoneClack(audio, impact) {
  if (!ensureContext(audio)) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const level = Math.min(1, impact / 260);
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 0.12);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1400;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.5 * level + 0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  source.connect(filter).connect(gain).connect(audio.master);
  source.start(t);
  const ring = ctx.createOscillator();
  ring.type = 'sine';
  ring.frequency.value = 1180 + Math.random() * 240;
  const ringGain = ctx.createGain();
  ringGain.gain.setValueAtTime(0.14 * level, t);
  ringGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
  ring.connect(ringGain).connect(audio.master);
  ring.start(t);
  ring.stop(t + 0.36);
}

function tone(audio, freq, at, dur, level, type = 'sine') {
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.connect(gain).connect(audio.master);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

// Crowd swell for a big takeout or a scored end.
export function playCrowdCheer(audio, big = false) {
  if (!ensureContext(audio)) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, big ? 2.4 : 1.4);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(700, t);
  filter.frequency.linearRampToValueAtTime(1150, t + 0.35);
  filter.Q.value = 0.45;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(big ? 0.34 : 0.2, t + 0.28);
  gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.3 : 1.35));
  source.connect(filter).connect(gain).connect(audio.master);
  source.start(t);
}

// Aurora chime arpeggio when points go on the board.
export function playScoreChime(audio, points) {
  if (!ensureContext(audio)) return;
  const t = audio.ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(4, 1 + points); i++) {
    tone(audio, notes[i], t + i * 0.13, 0.85, 0.16, 'triangle');
  }
}

export function playReleaseWhoosh(audio) {
  if (!ensureContext(audio)) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 0.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(420, t);
  filter.frequency.exponentialRampToValueAtTime(1500, t + 0.32);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.14, t + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
  source.connect(filter).connect(gain).connect(audio.master);
  source.start(t);
}

export function playUiClick(audio) {
  if (!ensureContext(audio)) return;
  tone(audio, 880, audio.ctx.currentTime, 0.12, 0.08, 'triangle');
}

export function playHogBuzz(audio) {
  if (!ensureContext(audio)) return;
  const t = audio.ctx.currentTime;
  tone(audio, 196, t, 0.4, 0.13, 'square');
  tone(audio, 185, t + 0.16, 0.45, 0.11, 'square');
}

// Champion fanfare over the trophy screen.
export function playChampionFanfare(audio) {
  if (!ensureContext(audio)) return;
  const t = audio.ctx.currentTime;
  const line = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
  line.forEach((freq, i) => tone(audio, freq, t + i * 0.17, 1.1, 0.15, 'triangle'));
  playCrowdCheer(audio, true);
}
