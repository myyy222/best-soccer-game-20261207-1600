// main.js — Harbor Strikers: the game loop and the wiring between input,
// match state, AI, physics and rendering. Boots from index.html.

import { BALL, MATCH, PITCH, PLAYER } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { ballSpeed, distance } from './physics.js';
import { allPlayers, buildTeams, dribbleBall, movePlayer, passBall, shoot, tryTackle } from './players.js';
import { aiTeam, closestToBall } from './ai.js';
import { PHASE, createMatch, kickoff, resultText, stepMatch, stepPhaseTimer } from './match.js';
import { createRenderer } from './render.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(location.search);
const durationSec = Math.max(15, Math.min(600, Number(params.get('match')) || MATCH.durationSec));

const match = createMatch(durationSec);
const squads = buildTeams();
let controlled = squads.home[3]; // a forward, until the whistle
let paused = false;
let charge = 0; // shot charge, 0..1, while Space/K is held
let shootHeld = false;

// The human always drives the home outfielder nearest the ball.
function pickControlled() {
  const best = closestToBall(squads.home, match.ball);
  if (best) {
    if (controlled) controlled.controlled = false;
    controlled = best;
    controlled.controlled = true;
  }
}

function cycleControlled() {
  const mates = squads.home.filter((p) => p.role !== 'GK')
    .sort((a, b) => distance(a.x, a.y, match.ball.x, match.ball.y)
      - distance(b.x, b.y, match.ball.x, match.ball.y));
  const idx = mates.indexOf(controlled);
  const next = mates[(idx + 1) % mates.length];
  if (controlled) controlled.controlled = false;
  controlled = next;
  controlled.controlled = true;
}

// Give the ball to a player who runs onto a loose, slow ball.
function tryPickup() {
  const ball = match.ball;
  if (ball.owner || ball.z > 14) return;
  for (const p of allPlayers(squads)) {
    const reach = PLAYER.radius + BALL.radius + 4;
    const limit = p.role === 'GK' ? 12 : 7;
    if (distance(p.x, p.y, ball.x, ball.y) < reach && ballSpeed(ball) < limit) {
      if (match.ball.owner) match.ball.owner.hasBall = false;
      p.hasBall = true;
      ball.owner = p;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      if (p.team === 'home' && p.role !== 'GK') {
        if (controlled) controlled.controlled = false;
        controlled = p;
        controlled.controlled = true;
      }
      return;
    }
  }
}

function startMatch() {
  audio.unlock();
  audio.click();
  kickoff(match, squads);
  match.phase = PHASE.PLAY;
  pickControlled();
  audio.whistle(false);
}

function restartAll() {
  const fresh = createMatch(durationSec);
  match.phase = fresh.phase;
  match.timeLeft = fresh.timeLeft;
  match.score = fresh.score;
  match.events = fresh.events;
  match.lastScorer = null;
  match.goalFlash = 0;
  match.ball = fresh.ball;
  const rebuilt = buildTeams();
  squads.home = rebuilt.home;
  squads.away = rebuilt.away;
  controlled = squads.home[3];
  controlled.controlled = true;
  charge = 0;
  paused = false;
}

function goalScored(teamKey) {
  audio.goalCheer();
  audio.whistle(false);
  const gx = teamKey === 'home' ? PITCH.margin + PITCH.width : PITCH.margin;
  renderer.goalBurstAt(gx, PITCH.margin + PITCH.height / 2, teamKey === 'home' ? '#4cc38a' : '#ff595e');
}

// One fixed 60Hz tick.
function step() {
  // Global keys work in every phase.
  if (input.consume('mute')) {
    const muted = audio.toggleMute();
    document.getElementById('mute-note').textContent = muted ? 'Muted (M)' : '';
  }
  if (input.consume('restart')) restartAll();
  if (input.consume('pause') && match.phase === PHASE.PLAY) paused = !paused;

  if (match.phase === PHASE.TITLE) {
    if (input.consume('start') || input.consumeClick()) startMatch();
    input.endFrame();
    return;
  }
  if (match.phase === PHASE.FULLTIME) {
    input.endFrame();
    return;
  }
  if (paused) {
    input.endFrame();
    return;
  }

  if (match.phase === PHASE.GOAL) {
    stepPhaseTimer(match, 1);
    if (match.phaseTimer <= 0) {
      kickoff(match, squads, match.lastScorer === 'home' ? 'away' : 'home');
      match.phase = PHASE.PLAY;
      pickControlled();
    }
    input.endFrame();
    return;
  }

  // ---- PLAY ----
  const ball = match.ball;

  // The human's player.
  const mv = input.moveVector();
  movePlayer(controlled, mv.x, mv.y, input.sprinting(), 1);

  // Shooting: hold to charge, release to shoot.
  if (controlled.hasBall) {
    if (input.shooting()) {
      shootHeld = true;
      charge = Math.min(1, charge + 1 / 36);
    } else if (shootHeld) {
      shoot(controlled, ball, 0.45 + charge * 0.55);
      audio.kick(0.6 + charge * 0.4);
      shootHeld = false;
      charge = 0;
    }
    if (input.consume('pass')) {
      if (passBall(controlled, ball, squads.home)) audio.pass();
    }
    const click = input.consumeClick();
    if (click) {
      // Click toward a point: pass toward it (a teammate there takes it).
      if (passBall(controlled, ball, squads.home, click.x, click.y)) audio.pass();
    }
  } else {
    shootHeld = false;
    charge = 0;
    // Auto-tackle: run into the carrier and the boot does the rest.
    if (ball.owner && ball.owner.team === 'away') {
      tryTackle(controlled, ball, ball.owner);
    }
  }
  if (input.consume('switch')) cycleControlled();

  // Teammates and opponents think.
  aiTeam(squads, 'home', ball, ball.owner, 1);
  aiTeam(squads, 'away', ball, ball.owner, 1);

  // Dribble: the carrier's ball stays at their feet.
  if (ball.owner) dribbleBall(ball, ball.owner);

  // Loose balls get picked up; tackles by AI happen in ai.js.
  tryPickup();

  // Ball physics + goals + the clock.
  const goal = stepMatch(match, 1, () => audio.bounce());
  if (goal) {
    goalScored(goal);
    if (controlled) controlled.controlled = false;
  } else if (match.timeLeft <= 0) {
    match.phase = PHASE.FULLTIME;
    match.resultText = resultText(match);
    audio.whistle(true);
  }
  input.endFrame();
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  acc += elapsed / (1000 / 60);
  let n = 0;
  while (acc >= 1 && n < 4) {
    step();
    acc -= 1;
    n++;
  }
  if (n === 4) acc = 0;
  renderer.draw(
    { match, squads, controlled, paused, charge, resultText: match.resultText || '' },
    now,
  );
  requestAnimationFrame(frame);
}

controlled.controlled = true;
kickoff(match, squads); // set the opening positions behind the title screen
match.phase = PHASE.TITLE;
if (params.get('autostart') === '1') startMatch();
requestAnimationFrame(frame);

// Test hook: automated play-tests read the match state from here.
window.__game = {
  match,
  squads,
  get controlled() { return controlled; },
  get phase() { return match.phase; },
  get charge() { return charge; },
  start: startMatch,
  restart: restartAll,
};
