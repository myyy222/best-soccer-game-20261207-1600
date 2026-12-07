// physics.js — the ball: friction, wall bounces, goal mouths, and the
// little hop a hard shot gets (a rising shot reads better than a flat one).

import { BALL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    // z is the ball's height off the grass: shots rise, then fall back.
    z: 0,
    vz: 0,
    spin: 0,
    owner: null, // the player currently dribbling, or null when loose
    lastTouch: null,
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
}

// Kick the ball in a direction. `lift` gives the shot its rise.
export function kickBall(ball, dirX, dirY, power, lift = 0, kicker = null) {
  const len = Math.hypot(dirX, dirY) || 1;
  const speed = Math.min(power, BALL.maxSpeed);
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = lift;
  ball.owner = null;
  if (kicker) ball.lastTouch = kicker;
}

// Returns 'home' | 'away' | null: which goal the ball just crossed.
export function stepBall(ball, onBounce) {
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  if (Math.abs(ball.vx) < 0.05) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.05) ball.vy = 0;

  // Height: gravity pulls the ball back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz;
    ball.vz -= 0.45;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      if (onBounce) onBounce();
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * 0.06;

  const r = BALL.radius;
  const top = PITCH.margin;
  const bottom = PITCH.margin + PITCH.height;
  const left = PITCH.margin;
  const right = PITCH.margin + PITCH.width;
  const goalTop = PITCH.margin + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;

  // Goal mouths: the ball crosses the line between the posts.
  if (ball.x - r <= left && ball.y > goalTop && ball.y < goalBottom) return 'away';
  if (ball.x + r >= right && ball.y > goalTop && ball.y < goalBottom) return 'home';

  // Touchlines and goal lines: bounce, unless the ball is inside a goal
  // mouth's depth (then it is already a goal, handled above).
  if (ball.x - r < left) { ball.x = left + r; ball.vx = Math.abs(ball.vx) * 0.82; if (onBounce) onBounce(); }
  if (ball.x + r > right) { ball.x = right - r; ball.vx = -Math.abs(ball.vx) * 0.82; if (onBounce) onBounce(); }
  if (ball.y - r < top) { ball.y = top + r; ball.vy = Math.abs(ball.vy) * 0.82; if (onBounce) onBounce(); }
  if (ball.y + r > bottom) { ball.y = bottom - r; ball.vy = -Math.abs(ball.vy) * 0.82; if (onBounce) onBounce(); }
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
