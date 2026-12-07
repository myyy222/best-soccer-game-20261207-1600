// ai.js — the brains of the nine players the human does not drive:
// pressing, support runs, shooting decisions, and picking up the ball.

import { BALL, PITCH, PLAYER, TEAMS } from './config.js';
import { distance } from './physics.js';
import { keeperUpdate, movePlayer, passBall, shoot, teamGoalX, tryTackle } from './players.js';

// Which outfield player of a team is closest to the ball.
export function closestToBall(mates, ball) {
  let best = null;
  let bestD = Infinity;
  for (const m of mates) {
    if (m.role === 'GK') continue;
    const d = distance(m.x, m.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  return best;
}

// One AI tick for a single outfield player. `ball` is the match ball,
// `carrier` the player who has it (or null), `mates`/`foes` the teams.
export function aiOutfield(p, ball, carrier, mates, foes, dt) {
  if (p.dive > 0) return;
  const attackX = teamGoalX(p.team);
  const myGoalX = attackX === PITCH.margin ? PITCH.margin + PITCH.width : PITCH.margin;
  const iHaveIt = carrier === p;
  const mateHasIt = carrier && carrier.team === p.team;
  const foeHasIt = carrier && carrier.team !== p.team;

  let tx = p.homeX;
  let ty = p.homeY;
  let sprint = false;

  if (iHaveIt) {
    // Dribble upfield, veer away from the nearest foe, shoot when close.
    const nearest = nearestFoe(p, foes);
    const distGoal = Math.abs(attackX - p.x);
    const dirToGoalX = Math.sign(attackX - p.x);
    let mx = dirToGoalX;
    let my = 0;
    if (nearest && distance(p.x, p.y, nearest.x, nearest.y) < 90) {
      const away = Math.atan2(p.y - nearest.y, p.x - nearest.x);
      mx = Math.cos(away) * 0.8 + dirToGoalX * 0.6;
      my = Math.sin(away) * 0.8;
    } else {
      // Drift toward the open lane: the half of the pitch with fewer foes.
      const foesTop = foes.filter((f) => f.y < PITCH.margin + PITCH.height / 2).length;
      my = foesTop >= 2 ? 0.7 : -0.7;
      if (Math.abs(p.y - (PITCH.margin + PITCH.height / 2)) < 60) my = 0;
    }
    const len = Math.hypot(mx, my) || 1;
    movePlayer(p, mx / len, my / len, p.stamina > 40, dt);
    if (distGoal < 260 && Math.random() < 0.05) {
      shoot(p, ball, 0.55 + Math.random() * 0.4);
      return;
    }
    if (nearest && distance(p.x, p.y, nearest.x, nearest.y) < 46 && Math.random() < 0.12) {
      passBall(p, ball, mates);
      return;
    }
    // Nudge the ball ahead while dribbling so it never stalls underfoot.
    return;
  }

  if (!carrier) {
    // Loose ball: the closest player of each team chases it.
    const closest = closestToBall(mates, ball);
    if (closest === p) {
      sprint = p.stamina > 30;
      tx = ball.x;
      ty = ball.y;
    } else {
      // Everyone else holds a goal-side shape.
      tx = p.homeX + (ball.x - p.homeX) * 0.22;
      ty = p.homeY + (ball.y - p.homeY) * 0.22;
    }
  } else if (mateHasIt) {
    // Support: push upfield into space, stay goal-side of the ball.
    const lane = p.role === 'FW' ? 0.62 : 0.38;
    tx = p.homeX + (attackX - p.homeX) * lane + (ball.x - p.homeX) * 0.18;
    ty = p.homeY + (ball.y - p.homeY) * 0.3;
    if (p.role === 'DF') tx = Math.min(tx, ball.x + (myGoalX - ball.x) * 0.25);
  } else if (foeHasIt) {
    // Press: the two closest press the carrier, the rest mark goal-side.
    const pressers = [...mates]
      .filter((m) => m.role !== 'GK')
      .sort((a, b) => distance(a.x, a.y, carrier.x, carrier.y) - distance(b.x, b.y, carrier.x, carrier.y))
      .slice(0, 2);
    if (pressers.includes(p)) {
      sprint = true;
      tx = carrier.x;
      ty = carrier.y;
      if (distance(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRange + 4) {
        tryTackle(p, ball, carrier);
      }
    } else {
      tx = p.homeX + (ball.x - p.homeX) * 0.3;
      ty = p.homeY + (ball.y - p.homeY) * 0.3;
    }
  }

  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 6) {
    movePlayer(p, dx / d, dy / d, sprint, dt);
  } else {
    movePlayer(p, 0, 0, false, dt);
  }
}

function nearestFoe(p, foes) {
  let best = null;
  let bestD = Infinity;
  for (const f of foes) {
    const d = distance(p.x, p.y, f.x, f.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

// Run the AI for a whole team: keepers dive, outfielders think.
export function aiTeam(squads, teamKey, ball, carrier, dt) {
  const mates = squads[teamKey];
  const foes = squads[teamKey === 'home' ? 'away' : 'home'];
  for (const p of mates) {
    if (p.controlled) continue;
    if (p.role === 'GK') keeperUpdate(p, ball, dt);
    else aiOutfield(p, ball, carrier, mates, foes, dt);
  }
}
