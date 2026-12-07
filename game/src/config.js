// config.js — every tuning number for Harbor Strikers lives here, so the
// rest of the game reads like rules instead of magic numbers.

export const PITCH = {
  width: 1050,
  height: 680,
  margin: 46, // grass border between the touchline and the stands
  goalWidth: 190,
  goalDepth: 34,
  centerCircleR: 92,
  penaltyW: 150,
  penaltyD: 116,
  boxW: 74,
  boxD: 52,
};

export const MATCH = {
  durationSec: 120, // a full match: two minutes, then full time
  kickoffPauseSec: 1.1, // freeze after a goal before the next kick-off
  goalBannerSec: 2.2, // how long GOAL! stays on screen
  maxGoalsForMercy: 99,
};

export const BALL = {
  radius: 9,
  friction: 0.982, // per tick at 60fps, on grass
  maxSpeed: 15.5,
  dribbleOffset: 24, // ball sits this far ahead of its carrier
  shootPower: 11.0,
  passPower: 8.5,
  softTouch: 3.2, // nudge when the carrier taps the ball forward
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 3.1,
  sprintSpeed: 4.6,
  accel: 0.55,
  friction: 0.86,
  tackleRange: 30,
  tackleCooldownSec: 0.9,
  stealChance: 0.65,
  staminaMax: 100,
  sprintDrain: 26, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  tiredBelow: 25, // under this, top speed drops
  gkReach: 62, // goalkeeper's save radius
  gkSpeed: 3.4,
};

// Cobalt (the player's team, attacks right) vs Crimson (AI, attacks left).
export const TEAMS = {
  home: {
    name: 'Cobalt Harbor',
    short: 'COB',
    kit: '#1f6feb',
    kitTrim: '#ffffff',
    socks: '#123a7a',
    attackDir: 1,
  },
  away: {
    name: 'Crimson Foxes',
    short: 'CRI',
    kit: '#e5484d',
    kitTrim: '#ffffff',
    socks: '#7a1013',
    attackDir: -1,
  },
};

// Five-a-side: one keeper, two defenders, two forwards per team.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'FW', x: 0.52, y: 0.3 },
  { role: 'FW', x: 0.52, y: 0.7 },
];

export const COLORS = {
  grassA: '#3da33d',
  grassB: '#359636',
  line: 'rgba(255,255,255,0.92)',
  stand: '#2b2f36',
  standRoof: '#23272e',
  crowdDot: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#e0e0e0'],
  hudBg: 'rgba(10,14,20,0.82)',
  hudText: '#ffffff',
  ball: '#f8f9fa',
  ballPanel: '#222222',
};
