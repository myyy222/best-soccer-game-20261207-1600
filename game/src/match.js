// match.js — the match itself: title, kick-off, goals, the clock, and
// full time. One object owns the scoreboard so render and main never
// disagree about what the match is doing.

import { MATCH, PITCH } from './config.js';
import { createBall, resetBall, stepBall } from './physics.js';

export const PHASE = {
  TITLE: 'title',
  PLAY: 'play',
  GOAL: 'goal', // frozen celebration after a goal
  FULLTIME: 'fulltime',
};

export function createMatch(durationSec = MATCH.durationSec) {
  return {
    phase: PHASE.TITLE,
    durationSec,
    timeLeft: durationSec,
    score: { home: 0, away: 0 },
    phaseTimer: 0,
    lastScorer: null, // 'home' | 'away'
    goalFlash: 0,
    kickoffTeam: 'home',
    ball: createBall(),
    events: [], // short log for the end screen ("12' GOAL — Cobalt")
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function matchMinute(match) {
  // A 120-second match plays out like a 90-minute one: scale the clock.
  const played = match.durationSec - match.timeLeft;
  return Math.max(1, Math.min(90, Math.ceil((played / match.durationSec) * 90)));
}

// Put everyone back for a kick-off. `scoredAgainst` is the team that
// conceded, so the other team kicks off.
export function kickoff(match, squads, scoredAgainst = null) {
  const kickTeam = scoredAgainst === null
    ? 'home'
    : scoredAgainst === 'home' ? 'away' : 'home';
  match.kickoffTeam = kickTeam;
  resetBall(match.ball, PITCH.margin + PITCH.width / 2, PITCH.margin + PITCH.height / 2);
  for (const teamKey of ['home', 'away']) {
    for (const p of squads[teamKey]) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.tackleTimer = 0;
      p.dive = 0;
      p.stamina = Math.min(100, p.stamina + 25);
      p.faceX = teamKey === 'home' ? 1 : -1;
      p.faceY = 0;
    }
  }
  // The kicking team's nearest forward starts with the ball at his feet.
  const forwards = squads[kickTeam].filter((p) => p.role === 'FW');
  const taker = forwards[0];
  if (taker) {
    taker.x = PITCH.margin + PITCH.width / 2 - (kickTeam === 'home' ? 26 : -26);
    taker.y = PITCH.margin + PITCH.height / 2;
    taker.hasBall = true;
    match.ball.owner = taker;
  }
}

// Advance the clock and the ball; returns 'home' | 'away' when a goal
// was just scored, or null. Only called while phase is PLAY.
export function stepMatch(match, dt, onBounce) {
  match.timeLeft -= dt / 60;
  if (match.timeLeft <= 0) {
    match.timeLeft = 0;
    return null;
  }
  const goal = stepBall(match.ball, onBounce);
  if (goal) {
    match.score[goal] += 1;
    match.lastScorer = goal;
    match.phase = PHASE.GOAL;
    match.phaseTimer = MATCH.goalBannerSec;
    match.goalFlash = 1;
    match.events.push(`${matchMinute(match)}'  GOAL — ${goal === 'home' ? 'Cobalt Harbor' : 'Crimson Foxes'}`);
    return goal;
  }
  return null;
}

export function stepPhaseTimer(match, dt) {
  if (match.phaseTimer > 0) match.phaseTimer -= dt / 60;
  if (match.goalFlash > 0) match.goalFlash = Math.max(0, match.goalFlash - dt / 60 / 2.2);
}

export function resultText(match) {
  if (match.score.home > match.score.away) return 'Cobalt Harbor win the Harbor Cup!';
  if (match.score.away > match.score.home) return 'Crimson Foxes win the Harbor Cup!';
  return 'Dead level — the Harbor Cup is shared!';
}
