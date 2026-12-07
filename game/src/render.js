// render.js — everything the eye sees: the striped pitch and its
// markings, the stands and the crowd, the players and the ball, the
// scoreboard, and the title / goal / full-time screens.

import { COLORS, PITCH, PLAYER, TEAMS } from './config.js';
import { formatClock } from './match.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const crowd = makeCrowd();
  const particles = [];

  function makeCrowd() {
    const dots = [];
    // Dots all around the stands, kept out of the pitch itself.
    for (let x = 8; x < W - 8; x += 13) {
      for (const y of [10, 24, H - 24, H - 10]) {
        dots.push({ x: x + (Math.random() * 6 - 3), y: y + (Math.random() * 4 - 2), c: COLORS.crowdDot[(Math.random() * COLORS.crowdDot.length) | 0], p: Math.random() * Math.PI * 2 });
      }
    }
    for (let y = 40; y < H - 40; y += 13) {
      for (const x of [10, 24, W - 24, W - 10]) {
        dots.push({ x: x + (Math.random() * 4 - 2), y: y + (Math.random() * 6 - 3), c: COLORS.crowdDot[(Math.random() * COLORS.crowdDot.length) | 0], p: Math.random() * Math.PI * 2 });
      }
    }
    return dots;
  }

  function burst(x, y, color, n = 26) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.5 + Math.random() * 4.5;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, color });
    }
  }

  function stepParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.12;
      pt.life -= 0.025;
      if (pt.life <= 0) particles.splice(i, 1);
    }
  }

  function drawPitch(time) {
    // Stands.
    ctx.fillStyle = COLORS.stand;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COLORS.standRoof;
    ctx.fillRect(0, 0, W, 34);
    ctx.fillRect(0, H - 34, W, 34);
    // The crowd, bobbing gently — wildly after a goal.
    const excitement = 1; // scaled by caller through crowdJump
    for (const d of crowd) {
      const jump = Math.sin(time / 260 + d.p) * 1.2 * excitement + (crowd.jump || 0) * (0.5 + Math.random() * 0.5);
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y - Math.max(0, jump), 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass stripes.
    const m = PITCH.margin;
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(m + (i * PITCH.width) / 10, m, PITCH.width / 10 + 1, PITCH.height);
    }
    // Line markings.
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(m, m, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(m + PITCH.width / 2, m);
    ctx.lineTo(m + PITCH.width / 2, m + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m + PITCH.width / 2, m + PITCH.height / 2, PITCH.centerCircleR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m + PITCH.width / 2, m + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.line;
    ctx.fill();
    drawBox(m, 1); // left penalty area
    drawBox(m + PITCH.width, -1); // right penalty area
    // Corner arcs.
    ctx.lineWidth = 2;
    for (const [cx, cy, a0] of [
      [m, m, 0], [m + PITCH.width, m, Math.PI / 2],
      [m + PITCH.width, m + PITCH.height, Math.PI], [m, m + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
    drawGoals(time);
  }

  function drawBox(edgeX, dir) {
    const m = PITCH.margin;
    const cy = m + PITCH.height / 2;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(
      dir === 1 ? edgeX : edgeX - PITCH.penaltyD,
      cy - PITCH.penaltyW / 2,
      PITCH.penaltyD,
      PITCH.penaltyW,
    );
    ctx.strokeRect(
      dir === 1 ? edgeX : edgeX - PITCH.boxD,
      cy - PITCH.boxW / 2,
      PITCH.boxD,
      PITCH.boxW,
    );
    ctx.beginPath();
    ctx.arc(dir === 1 ? edgeX + PITCH.penaltyD - 58 : edgeX - PITCH.penaltyD + 58, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.line;
    ctx.fill();
  }

  function drawGoals(time) {
    const m = PITCH.margin;
    const cy = m + PITCH.height / 2;
    const gw = PITCH.goalWidth;
    const gd = PITCH.goalDepth;
    for (const [x, dir] of [[m, -1], [m + PITCH.width, 1]]) {
      // Net, with a light cross-hatch.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(dir === -1 ? x - gd : x, cy - gw / 2, gd, gw);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = -gw / 2; i <= gw / 2; i += 12) {
        ctx.beginPath();
        ctx.moveTo(dir === -1 ? x - gd : x, cy + i);
        ctx.lineTo(dir === -1 ? x : x + gd, cy + i);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, cy - gw / 2);
      ctx.lineTo(x + dir * gd, cy - gw / 2);
      ctx.moveTo(x, cy + gw / 2);
      ctx.lineTo(x + dir * gd, cy + gw / 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, cy - gw / 2 - 3, 6, 6);
      ctx.fillRect(x - 3, cy + gw / 2 - 3, 6, 6);
    }
    void time;
  }

  function drawPlayer(p, isControlled) {
    const team = TEAMS[p.team];
    const r = PLAYER.radius;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + r * 0.75, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Diving keepers lie flat.
    if (p.dive > 0) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.diveY, p.diveX));
      ctx.fillStyle = '#ffd60a';
      roundRect(-r - 4, -8, (r + 4) * 2, 16, 8);
      ctx.fill();
      ctx.restore();
      return;
    }
    // Body: kit circle with trim ring, number on the back.
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = p.role === 'GK' ? '#ffd60a' : team.kit;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = team.kitTrim;
    ctx.stroke();
    // Direction tick: where the player faces.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (r - 2), p.y + p.faceY * (r - 2));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.id % 10 === 0 ? 10 : p.id % 10), p.x, p.y + 0.5);
    // Stamina bar, only when it matters.
    if (p.stamina < 60) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 14, p.y - r - 9, 28, 4);
      ctx.fillStyle = p.stamina < PLAYER.tiredBelow ? '#ff595e' : '#ffd60a';
      ctx.fillRect(p.x - 14, p.y - r - 9, 28 * (p.stamina / 100), 4);
    }
    // Controlled-player ring, pulsing so the eye finds its player.
    if (isControlled) {
      const pulse = 3 + Math.sin(Date.now() / 180) * 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 5 + pulse * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 13);
      ctx.lineTo(p.x - 6, p.y - r - 22);
      ctx.lineTo(p.x + 6, p.y - r - 22);
      ctx.closePath();
      ctx.fill();
    }
    if (p.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.7, p.flash * 2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    const shadowScale = Math.max(0.45, 1 - lift / 90);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 7, 9 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - lift;
    ctx.save();
    ctx.translate(ball.x, by);
    ctx.rotate(ball.spin);
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.ball;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#333';
    ctx.stroke();
    ctx.fillStyle = COLORS.ballPanel;
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(match, timeLeft) {
    const w = 340;
    const h = 52;
    const x = (W - w) / 2;
    const y = 8;
    ctx.fillStyle = COLORS.hudBg;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('COB', x + 52, y + h / 2);
    ctx.fillText('CRI', x + w - 52, y + h / 2);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${match.score.home}  –  ${match.score.away}`, x + w / 2, y + h / 2 - 1);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = timeLeft <= 10 ? '#ff595e' : '#ffd60a';
    ctx.fillText(formatClock(timeLeft), x + w / 2, y + h - 12);
    // Team colour chips.
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillRect(x + 14, y + h / 2 - 7, 18, 14);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillRect(x + w - 32, y + h / 2 - 7, 18, 14);
  }

  function drawBanner(text, sub, color) {
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    ctx.fillRect(0, H / 2 - 74, W, 148);
    ctx.fillStyle = color;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H / 2 - 16);
    if (sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(sub, W / 2, H / 2 + 42);
    }
  }

  function drawTitle(match) {
    ctx.fillStyle = 'rgba(8,12,18,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('THE HARBOR CUP', W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px system-ui, sans-serif';
    ctx.fillText('HARBOR STRIKERS', W / 2, 225);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#d7dee8';
    ctx.fillText('Cobalt Harbor  vs  Crimson Foxes  ·  5-a-side  ·  2-minute match', W / 2, 275);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press ENTER or click to kick off', W / 2, 350);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#aeb8c4';
    const lines = [
      'Move — WASD / Arrow keys        Shoot — Space / K        Pass — J / left click',
      'Sprint — Shift (uses stamina)        Switch player — Tab        Pause — P',
      'You are Cobalt (blue), attacking right. Score more than the Foxes before full time.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 410 + i * 28));
    void match;
  }

  function drawFullTime(match, result) {
    ctx.fillStyle = 'rgba(8,12,18,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('FULL TIME', W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(`${TEAMS.home.short} ${match.score.home} – ${match.score.away} ${TEAMS.away.short}`, W / 2, 225);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#d7dee8';
    ctx.fillText(result, W / 2, 285);
    if (match.events.length > 0) {
      ctx.font = '18px system-ui, sans-serif';
      match.events.slice(-6).forEach((e, i) => ctx.fillText(e, W / 2, 340 + i * 26));
    } else {
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('No goals — a defensive masterclass.', W / 2, 340);
    }
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press R to play again', W / 2, 520);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,18,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume', W / 2, H / 2 + 44);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    draw(state, time) {
      const { match, squads, controlled, paused } = state;
      crowd.jump = match.goalFlash > 0 ? match.goalFlash * 7 : 0;
      ctx.clearRect(0, 0, W, H);
      drawPitch(time);
      stepParticles();
      // Players, away team first so the home team draws on top.
      for (const p of squads.away) drawPlayer(p, false);
      for (const p of squads.home) drawPlayer(p, p === controlled);
      // Shot-charge bar above the controlled player while they wind up.
      if (state.charge > 0 && controlled && controlled.hasBall) {
        const bw = 44;
        const bx = controlled.x - bw / 2;
        const by = controlled.y - PLAYER.radius - 30;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
        ctx.fillStyle = state.charge > 0.66 ? '#ff595e' : '#ffd60a';
        ctx.fillRect(bx, by, bw * state.charge, 6);
      }
      drawBall(match.ball);
      drawParticles();
      drawScoreboard(match, match.timeLeft);
      if (match.phase === 'goal') {
        const scorer = match.lastScorer === 'home' ? 'Cobalt Harbor' : 'Crimson Foxes';
        drawBanner('GOAL!', `${scorer} — ${match.score.home} : ${match.score.away}`, match.lastScorer === 'home' ? '#4cc38a' : '#ff595e');
      }
      if (match.phase === 'title') drawTitle(match);
      if (match.phase === 'fulltime') drawFullTime(match, state.resultText);
      if (paused) drawPaused();
    },
    burst,
    goalBurstAt(x, y, color) { burst(x, y, color, 40); },
  };
}
