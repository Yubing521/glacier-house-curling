// match-state-and-rules.js — the rulebook: ends, the hammer, throwing
// order, the hog line, the free guard zone, house scoring and the extra
// end. Pure functions over a match object so the AI can ask "who is
// counting?" about a simulated position with the same code that scores
// the real end.

import {
  MATCH_ENDS, STONES_PER_END, FAR_HOG_X, STONE_R, otherTeam,
  distToButton, stoneInHouse, stoneInFreeGuardZone,
} from './rink-geometry-and-teams.js';
import { cloneStones } from './stone-physics-and-collisions.js';

export function createMatch(difficulty) {
  return {
    difficulty: difficulty || 'club',
    end: 1,
    extraEnd: false,
    hammer: 'ruby',               // you win the toss: last stone, end 1
    scores: { ruby: [], sapphire: [] },
    stones: [],
    thrown: { ruby: 0, sapphire: 0 },
    deliveriesThisEnd: 0,
    winner: null,
    endHistory: [],               // {end, scorer, points, hammerNext}
  };
}

export function matchTotals(match) {
  return {
    ruby: match.scores.ruby.reduce((a, b) => a + b, 0),
    sapphire: match.scores.sapphire.reduce((a, b) => a + b, 0),
  };
}

// The team without the hammer throws first; stones then alternate.
export function firstThrower(match) {
  return otherTeam(match.hammer);
}

export function teamToThrow(match) {
  const first = firstThrower(match);
  return match.deliveriesThisEnd % 2 === 0 ? first : otherTeam(first);
}

export function stonesRemaining(match, team) {
  return STONES_PER_END - match.thrown[team];
}

export function endComplete(match) {
  return match.deliveriesThisEnd >= STONES_PER_END * 2;
}

export function isLastStoneOfEnd(match) {
  return match.deliveriesThisEnd === STONES_PER_END * 2 - 1;
}

// Who is counting right now, and for how many? Only the team with the
// stone closest to the button scores: one point for each of its stones
// in the house nearer than the opponent's best.
export function countingScore(stones) {
  const inHouse = stones
    .filter((s) => stoneInHouse(s))
    .map((s) => ({ stone: s, d: distToButton(s) }))
    .sort((a, b) => a.d - b.d);
  if (inHouse.length === 0) return { team: null, points: 0, closest: null };
  const leader = inHouse[0].stone.team;
  const rivalBest = inHouse.find((e) => e.stone.team !== leader);
  const limit = rivalBest ? rivalBest.d : Infinity;
  const points = inHouse.filter((e) => e.stone.team === leader && e.d < limit).length;
  return { team: leader, points, closest: inHouse[0].stone };
}

// Stones of `team` ranked by distance to the button (in play only).
export function stonesByDistance(stones, team) {
  return stones
    .filter((s) => !s.out && (team ? s.team === team : true))
    .map((s) => ({ stone: s, d: distToButton(s) }))
    .sort((a, b) => a.d - b.d);
}

// Snapshot before a delivery, for the free-guard-zone restore.
export function snapshotStones(stones) {
  return cloneStones(stones.filter((s) => !s.out));
}

// After a delivered stone settles, apply the removal rules. Returns a
// report { removed: [stones], hogged, guardRestored, message } and
// mutates match.stones. `before` is the pre-delivery snapshot.
export function applyShotRules(match, delivered, before) {
  const report = { removed: [], hogged: false, guardRestored: false, message: '' };

  // Free guard zone: until the sixth stone of the end is delivered, an
  // opponent guard between hog line and tee line may not be removed from
  // play. If it was knocked out, every stone goes back where it was and
  // the delivered stone is taken away.
  if (match.deliveriesThisEnd <= 5 && before) {
    const guardsBefore = before.filter(
      (s) => s.team !== delivered.team && stoneInFreeGuardZone(s),
    );
    const guardRemoved = guardsBefore.some((g) => {
      const now = match.stones.find((s) => s.id === g.id);
      return !now || now.out;
    });
    if (guardRemoved) {
      match.stones = before.map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
      report.guardRestored = true;
      report.message = 'FREE GUARD ZONE — the guard is restored, delivered stone removed.';
      return report;
    }
  }

  // Hog line: a delivered stone that never touched another stone and did
  // not fully cross the far hog line is hogged and removed.
  if (!delivered.out && !delivered.contacted && delivered.x - STONE_R < FAR_HOG_X) {
    delivered.out = true;
    report.hogged = true;
    report.removed.push(delivered);
    report.message = 'HOGGED — short of the far hog line, stone removed.';
  }

  // Anything knocked out of play leaves the sheet.
  for (const s of match.stones) {
    if (s.out && !report.removed.includes(s)) report.removed.push(s);
  }
  match.stones = match.stones.filter((s) => !s.out);
  return report;
}

// Score a finished end, hand the hammer to the team that did not score
// (a blank end leaves the hammer where it is), and decide whether the
// match is over, tied into an extra end, or plays on.
export function scoreEnd(match) {
  const { team, points } = countingScore(match.stones);
  match.scores.ruby.push(team === 'ruby' ? points : 0);
  match.scores.sapphire.push(team === 'sapphire' ? points : 0);
  const hammerBefore = match.hammer;
  if (team) match.hammer = otherTeam(team);
  const totals = matchTotals(match);
  const result = {
    end: match.end, scorer: team, points,
    blank: !team, totals, hammerBefore, hammerNext: match.hammer,
    matchOver: false, extraEndNext: false, winner: null,
  };
  match.endHistory.push(result);

  const regulationDone = match.end >= MATCH_ENDS;
  if (regulationDone && totals.ruby !== totals.sapphire) {
    result.matchOver = true;
    result.winner = totals.ruby > totals.sapphire ? 'ruby' : 'sapphire';
    match.winner = result.winner;
  } else if (regulationDone && totals.ruby === totals.sapphire) {
    result.extraEndNext = true;
  }
  return result;
}

// Clear the sheet and set up the next end (or the extra end).
export function startNextEnd(match, extraEnd) {
  match.end += 1;
  match.extraEnd = !!extraEnd;
  match.stones = [];
  match.thrown = { ruby: 0, sapphire: 0 };
  match.deliveriesThisEnd = 0;
}

export function endLabel(match) {
  return match.extraEnd ? 'EXTRA END' : `END ${match.end}`;
}

// One-line situation summary the skip (and the HUD) can quote.
export function describeSituation(match) {
  const { team, points } = countingScore(match.stones);
  const totals = matchTotals(match);
  if (!team) return `House empty. Score ${totals.ruby}–${totals.sapphire}.`;
  const name = team === 'ruby' ? 'Ruby' : 'Sapphire';
  return `${name} counting ${points}. Score ${totals.ruby}–${totals.sapphire}.`;
}
