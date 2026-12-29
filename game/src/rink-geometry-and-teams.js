// rink-geometry-and-teams.js — the sheet seen from above: every line the
// rules care about (hack, hog lines, house, tee, back line), the two teams,
// and the match format. All other modules read their numbers from here so
// physics, rendering, the AI skip and scoring can never disagree about
// where the house is.

export const STAGE_W = 1280;
export const STAGE_H = 720;

// The ice sheet, drawn top-down and left-to-right: delivery hack on the
// left, house on the right. Stylised proportions (a real sheet is far
// longer than it is wide) so stones stay readable at screenshot size.
export const SHEET = { x: 52, y: 118, w: 1176, h: 492 };
export const ICE = { x: 66, y: 132, w: 1148, h: 464 };
export const CENTER_Y = 364;          // centre line, hack to button
export const HACK_X = 148;            // delivery hack
export const RELEASE_X = 212;         // where a delivered stone leaves the hand
export const NEAR_HOG_X = 302;
export const FAR_HOG_X = 876;         // delivered stone must fully cross this
export const TEE_X = 1034;            // button / tee, centre of the house
export const TEE_LINE_X = 1034;
export const BACK_LINE_X = 1172;      // stones past this are out of play
export const HOUSE_R = 112;           // outer ring of the house
export const STONE_R = 18;

// House rings, outside in: 12-foot, 8-foot, 4-foot, button.
export const HOUSE_RINGS = [
  { r: 112, fill: '#1c5fa8' },
  { r: 80, fill: '#f4f9ff' },
  { r: 50, fill: '#cf3348' },
  { r: 21, fill: '#f4f9ff' },
];

export const TEAMS = {
  ruby: {
    id: 'ruby', name: 'RUBY', fullName: 'Ruby', who: 'YOU',
    stone: '#ff4655', stoneDark: '#a3162c', jacket: '#d92638', jacketDark: '#8f1220',
    cap: '#f2f5f9', glow: 'rgba(255,70,85,0.55)',
  },
  sapphire: {
    id: 'sapphire', name: 'SAPPHIRE', fullName: 'Sapphire', who: 'AI SKIP',
    stone: '#35a2ff', stoneDark: '#0f56a8', jacket: '#1b74d6', jacketDark: '#0d4484',
    cap: '#f2f5f9', glow: 'rgba(53,162,255,0.55)',
  },
};
export const otherTeam = (team) => (team === 'ruby' ? 'sapphire' : 'ruby');

// Match format: six ends, six stones per team per end. An extra end
// breaks a tie after the sixth.
export const MATCH_ENDS = 6;
export const STONES_PER_END = 6;

// Shot-weight bands shown on the weight meter (0..100 charge).
export const WEIGHT_BANDS = [
  { call: 'guard', label: 'GUARD', lo: 29, hi: 39, color: '#39d0a5' },
  { call: 'draw', label: 'DRAW', lo: 42, hi: 52, color: '#ffd166' },
  { call: 'takeout', label: 'TAKEOUT', lo: 54, hi: 74, color: '#ff7a59' },
];
export const CALL_TARGET_WEIGHT = { guard: 34, draw: 47, takeout: 63 };

// Curl: +1 is an in-turn (clockwise from above, bends down-screen while
// travelling right), -1 an out-turn (counter-clockwise, bends up-screen).
export const CURL = {
  IN_TURN: 1,
  OUT_TURN: -1,
  label: (dir) => (dir > 0 ? 'IN-TURN' : 'OUT-TURN'),
};

// AI skip tiers (title screen; CLUB is the default): rookie aims loosely
// and is forgiving, club is a steady league skip, champion reads the
// house and executes near-perfectly.
export const DIFFICULTIES = {
  rookie: { id: 'rookie', label: 'ROOKIE', angleSigma: 0.020, weightSigma: 7.0, blurb: 'forgiving, loose aim' },
  club: { id: 'club', label: 'CLUB', angleSigma: 0.011, weightSigma: 4.2, blurb: 'steady league skip' },
  champion: { id: 'champion', label: 'CHAMPION', angleSigma: 0.0055, weightSigma: 2.2, blurb: 'near-perfect reads' },
};

// Deterministic little RNG so screenshot poses and ice texture are stable.
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const distToButton = (stone) => dist(stone.x, stone.y, TEE_X, CENTER_Y);
export const stoneInHouse = (stone) => !stone.out && distToButton(stone) <= HOUSE_R + STONE_R;
export const stoneInFreeGuardZone = (stone) =>
  !stone.out && stone.x > FAR_HOG_X && stone.x < TEE_LINE_X && !stoneInHouse(stone);
