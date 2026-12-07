// players.js — the footballers: movement with acceleration and stamina,
// tackling, shooting, passing, and the goalkeeper's dive.

import { BALL, FORMATION, PITCH, PLAYER, TEAMS } from './config.js';
import { distance, kickBall } from './physics.js';

let NEXT_ID = 1;

export function createPlayer(teamKey, role, homeX, homeY) {
  const team = TEAMS[teamKey];
  return {
    id: NEXT_ID++,
    team: teamKey,
    role,
    x: homeX,
    y: homeY,
    homeX,
    homeY,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    tackleTimer: 0,
    controlled: false, // the human drives this one
    hasBall: false,
    dive: 0, // goalkeeper dive timer, 0 when standing
    diveX: 0,
    diveY: 0,
    flash: 0, // white flash after a tackle, for readability
  };
}

export function buildTeams() {
  // Formation spots are fractions of the pitch; the away team mirrors them.
  const spots = FORMATION;
  const squads = { home: [], away: [] };
  for (const s of spots) {
    squads.home.push(createPlayer('home', s.role,
      PITCH.margin + s.x * PITCH.width,
      PITCH.margin + s.y * PITCH.height));
    squads.away.push(createPlayer('away', s.role,
      PITCH.margin + (1 - s.x) * PITCH.width,
      PITCH.margin + s.y * PITCH.height));
  }
  return squads;
}

export function allPlayers(squads) {
  return [...squads.home, ...squads.away];
}

export function teamGoalX(teamKey) {
  // The x of the goal this team attacks.
  return teamKey === 'home'
    ? PITCH.margin + PITCH.width
    : PITCH.margin;
}

export function ownGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.margin : PITCH.margin + PITCH.width;
}

function clampToPitch(p) {
  const r = PLAYER.radius;
  p.x = Math.max(PITCH.margin + r, Math.min(PITCH.margin + PITCH.width - r, p.x));
  p.y = Math.max(PITCH.margin + r, Math.min(PITCH.margin + PITCH.height - r, p.y));
}

// Drive one player toward a move vector (from input or AI). Sprinting
// drains stamina; a tired player runs slower.
export function movePlayer(p, mx, my, sprinting, dt) {
  if (p.dive > 0) return; // mid-dive keepers do not run
  const tired = p.stamina < PLAYER.tiredBelow;
  const wantSprint = sprinting && p.stamina > 1 && (mx !== 0 || my !== 0);
  const top = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (tired ? 0.72 : 1);
  p.vx += mx * PLAYER.accel;
  p.vy += my * PLAYER.accel;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) {
    p.vx = (p.vx / speed) * top;
    p.vy = (p.vy / speed) * top;
  }
  p.vx *= PLAYER.friction;
  p.vy *= PLAYER.friction;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my) || 1;
    p.faceX = mx / len;
    p.faceY = my / len;
  }
  if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * (dt / 60));
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt / 60);
  if (p.tackleTimer > 0) p.tackleTimer -= dt / 60;
  if (p.flash > 0) p.flash -= dt / 60;
  clampToPitch(p);
}

// The carrier dribbles: the ball stays a step ahead of their feet.
export function dribbleBall(ball, carrier) {
  ball.x = carrier.x + carrier.faceX * BALL.dribbleOffset;
  ball.y = carrier.y + carrier.faceY * BALL.dribbleOffset;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = carrier;
}

// A defender's tackle: close to the carrier, on cooldown, a coin flip
// decides whether the ball pops loose.
export function tryTackle(defender, ball, carrier) {
  if (defender.tackleTimer > 0 || !carrier || carrier.team === defender.team) return false;
  if (distance(defender.x, defender.y, carrier.x, carrier.y) > PLAYER.tackleRange + 6) return false;
  defender.tackleTimer = PLAYER.tackleCooldownSec;
  defender.flash = 0.25;
  if (Math.random() < PLAYER.stealChance) {
    const away = Math.atan2(ball.y - defender.y, ball.x - defender.x);
    kickBall(ball, Math.cos(away), Math.sin(away), BALL.softTouch * 1.6, 0, defender);
    carrier.hasBall = false;
    return true;
  }
  return false;
}

// Shoot at the goal this player attacks. Power grows with how long the
// button was held; aim follows the player's facing.
export function shoot(p, ball, power01) {
  const gx = teamGoalX(p.team);
  const gy = PITCH.margin + PITCH.height / 2 + (Math.random() - 0.5) * PITCH.goalWidth * 0.85;
  const dx = gx - ball.x;
  const dy = gy - ball.y;
  const power = BALL.shootPower * (0.55 + 0.45 * power01);
  kickBall(ball, dx, dy, power, 2.2 + 3.4 * power01, p);
  p.hasBall = false;
}

// Pass to a teammate: prefer the one most in the direction the player
// faces (or the click point), never backwards unless nobody is ahead.
export function passBall(p, ball, mates, aimX = null, aimY = null) {
  let best = null;
  let bestScore = -Infinity;
  const ax = aimX !== null ? aimX - p.x : p.faceX;
  const ay = aimY !== null ? aimY - p.y : p.faceY;
  const aLen = Math.hypot(ax, ay) || 1;
  for (const m of mates) {
    if (m === p || m.role === 'GK') continue;
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) continue;
    const align = (dx * ax + dy * ay) / (d * aLen);
    const forward = dx * TEAMS[p.team].attackDir;
    const score = align * 2 + Math.min(forward, 200) / 200 - d / 900;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  // Lead the receiver slightly so the pass arrives at their feet.
  const lead = 0.35;
  const tx = best.x + best.vx * 14 * lead;
  const ty = best.y + best.vy * 14 * lead;
  kickBall(ball, tx - ball.x, ty - ball.y, BALL.passPower, 0.4, p);
  ball.owner = null;
  p.hasBall = false;
  return true;
}

// Keepers stay near their line and dive at fast balls heading for goal.
export function keeperUpdate(gk, ball, dt) {
  if (gk.dive > 0) {
    gk.dive -= dt / 60;
    gk.x += gk.diveX * dt;
    gk.y += gk.diveY * dt;
    clampToPitch(gk);
    return;
  }
  const gx = ownGoalX(gk.team);
  const gy = PITCH.margin + PITCH.height / 2;
  const ballComing = (gk.team === 'home' ? ball.vx < -5 : ball.vx > 5)
    && Math.abs(ball.y - gy) < PITCH.goalWidth * 0.9
    && distance(ball.x, ball.y, gx, gy) < 300;
  if (ballComing && distance(ball.x, ball.y, gk.x, gk.y) < PLAYER.gkReach + 26) {
    gk.dive = 0.45;
    const dx = ball.x - gk.x;
    const dy = ball.y - gk.y;
    const len = Math.hypot(dx, dy) || 1;
    gk.diveX = (dx / len) * 7.5;
    gk.diveY = (dy / len) * 7.5;
    if (Math.random() < 0.85) {
      // A parry: the ball spills away from goal.
      kickBall(ball, -Math.sign(ball.vx) * 0.7, (Math.random() - 0.5) * 1.4, 6, 1.2, gk);
    }
    return;
  }
  // Shuffle along the line, tracking the ball's height on the pitch.
  const targetX = gx + (gk.team === 'home' ? 26 : -26);
  const targetY = gy + (ball.y - gy) * 0.28;
  const dx = targetX - gk.x;
  const dy = targetY - gk.y;
  gk.vx += dx * 0.02;
  gk.vy += dy * 0.02;
  gk.vx *= 0.8;
  gk.vy *= 0.8;
  gk.x += gk.vx * dt;
  gk.y += gk.vy * dt;
  clampToPitch(gk);
}
