// Harbor Derby — everything drawn: pitch, stands, players, ball and HUD.
// One job: turn the match state into one readable frame, and own the view math.

import { COLORS, MATCH, PITCH, TEAMS, PLAYER } from './config.js';
import { clamp } from './random.js';
import { gameMinutes, PHASE } from './world.js';
import { drawConfetti, drawCrowd } from './crowd.js';

// The camera fits the whole pitch plus stands into the canvas.
export function createView(canvas) {
  const worldW = PITCH.width + PITCH.margin * 2 + 40;
  const worldH = PITCH.height + PITCH.margin * 2 + 110; // room for the scoreboard
  const scale = Math.min(canvas.width / worldW, canvas.height / worldH);
  const ox = (canvas.width - worldW * scale) / 2;
  const oy = (canvas.height - worldH * scale) / 2 + 46 * scale; // scoreboard strip on top
  return {
    scale, ox, oy,
    toScreen(x, y) {
      return { x: ox + (x + worldW / 2) * scale, y: oy + (y + worldH / 2) * scale };
    },
    toWorld(px, py) {
      return {
        x: (px - ox) / scale - worldW / 2,
        y: (py - oy) / scale - worldH / 2,
      };
    },
  };
}

function drawPitch(ctx, view) {
  const halfW = PITCH.width / 2;
  const halfH = PITCH.height / 2;
  const stripeW = PITCH.width / 13;
  // Mowing stripes.
  for (let i = 0; i < 13; i++) {
    const x0 = -halfW + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    const a = view.toScreen(x0, -halfH);
    const b = view.toScreen(x0 + stripeW, halfH);
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  // Surround.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2.5;
  const tl = view.toScreen(-halfW, -halfH);
  const br = view.toScreen(halfW, halfH);
  ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  // Halfway line and centre circle.
  const mid = view.toScreen(0, -halfH);
  const midB = view.toScreen(0, halfH);
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y);
  ctx.lineTo(midB.x, midB.y);
  ctx.stroke();
  const c = view.toScreen(0, 0);
  ctx.beginPath();
  ctx.arc(c.x, c.y, 78 * view.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 3 * view.scale, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.line;
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const dir of [-1, 1]) {
    const boxW = 132;
    const boxH = 300;
    const sixW = 54;
    const sixH = 176;
    const bx = dir === 1 ? halfW - boxW : -halfW;
    const a = view.toScreen(bx, -boxH / 2);
    const b = view.toScreen(bx + boxW, boxH / 2);
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    const sx = dir === 1 ? halfW - sixW : -halfW;
    const sa = view.toScreen(sx, -sixH / 2);
    const sb = view.toScreen(sx + sixW, sixH / 2);
    ctx.strokeRect(sa.x, sa.y, sb.x - sa.x, sb.y - sa.y);
    const px = view.toScreen(dir * (halfW - 96), 0);
    ctx.beginPath();
    ctx.arc(px.x, px.y, 4 * view.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const p = view.toScreen(sx * halfW, sy * halfH);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12 * view.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx, view) {
  const halfW = PITCH.width / 2;
  const gw = PITCH.goalWidth / 2;
  const depth = PITCH.goalDepth;
  for (const dir of [-1, 1]) {
    const gx = dir * halfW;
    // Net: a pale mesh box behind the line.
    const a = view.toScreen(gx, -gw);
    const b = view.toScreen(gx + dir * depth, gw);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = view.toScreen(0, -gw + (i * PITCH.goalWidth) / 5).y;
      ctx.beginPath();
      ctx.moveTo(Math.min(a.x, b.x), y);
      ctx.lineTo(Math.max(a.x, b.x), y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(a.x, b.y);
    ctx.stroke();
  }
}

function drawStands(ctx, view) {
  const halfW = PITCH.width / 2;
  const halfH = PITCH.height / 2;
  const m = PITCH.margin;
  // Four stand blocks around the pitch, leaving the pitch itself clear.
  ctx.fillStyle = COLORS.stand;
  const top = view.toScreen(-halfW - m, -halfH - m);
  const topB = view.toScreen(halfW + m, -halfH - 8);
  ctx.fillRect(top.x, top.y, topB.x - top.x, topB.y - top.y);
  const bot = view.toScreen(-halfW - m, halfH + 8);
  const botB = view.toScreen(halfW + m, halfH + m);
  ctx.fillRect(bot.x, bot.y, botB.x - bot.x, botB.y - bot.y);
  const left = view.toScreen(-halfW - m, -halfH - 8);
  const leftB = view.toScreen(-halfW - 8, halfH + 8);
  ctx.fillRect(left.x, left.y, leftB.x - left.x, leftB.y - left.y);
  const right = view.toScreen(halfW + 8, -halfH - 8);
  const rightB = view.toScreen(halfW + m, halfH + 8);
  ctx.fillRect(right.x, right.y, rightB.x - right.x, rightB.y - right.y);
  // Hoardings around the pitch.
  const p1 = view.toScreen(-halfW - 8, -halfH - 8);
  const p2 = view.toScreen(halfW + 8, halfH + 8);
  ctx.fillStyle = COLORS.standRoof;
  ctx.fillRect(p1.x, p1.y, p2.x - p1.x, 6);
  ctx.fillRect(p1.x, p2.y - 6, p2.x - p1.x, 6);
  ctx.fillRect(p1.x, p1.y, 6, p2.y - p1.y);
  ctx.fillRect(p2.x - 6, p1.y, 6, p2.y - p1.y);
}

// One advertising board across the top stand, drawn after the crowd so its
// text stays readable.
function drawBoards(ctx, view) {
  const halfH = PITCH.height / 2;
  const p = view.toScreen(0, -halfH - 42);
  const w = 620 * view.scale;
  const h = 22 * view.scale;
  ctx.fillStyle = '#0b2a3a';
  ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
  ctx.strokeStyle = 'rgba(127,227,240,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(p.x - w / 2, p.y - h / 2, w, h);
  ctx.fillStyle = '#7fe3f0';
  ctx.font = `bold ${Math.round(13 * view.scale)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOR DERBY  •  EMBER FOXES vs TIDE SHARKS', p.x, p.y + 1);
}

function drawPlayer(ctx, view, p, isControlled) {
  const team = TEAMS[p.team];
  const s = view.toScreen(p.x, p.y);
  const r = PLAYER.radius * view.scale;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(s.x + 2, s.y + r * 0.75, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle, shorts arc, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(s.x + Math.cos(p.face) * r, s.y + Math.sin(p.face) * r);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = team.kitText;
  ctx.font = `bold ${Math.round(r * 0.95)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), s.x, s.y + 0.5);
  // Stamina bar under a tired player.
  if (p.stamina < 40) {
    const w = r * 1.8;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(s.x - w / 2, s.y + r + 4, w, 4);
    ctx.fillStyle = p.stamina < 25 ? '#ff5a5a' : '#ffd23f';
    ctx.fillRect(s.x - w / 2, s.y + r + 4, w * (p.stamina / 100), 4);
  }
}

function drawBall(ctx, view, ball) {
  const s = view.toScreen(ball.x, ball.y);
  const r = BALL_RADIUS_PX * view.scale;
  // Shadow shrinks as the ball rises.
  const h = ball.z * view.scale * 0.9;
  const shadowScale = Math.max(0.4, 1 - ball.z / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 3, r * shadowScale, r * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = s.y - h;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(s.x - r * 0.25, by - r * 0.2, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.x + r * 0.45, by + r * 0.35, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

const BALL_RADIUS_PX = 8;

function drawScoreboard(ctx, canvas, match) {
  const w = Math.min(560, canvas.width * 0.62);
  const x = (canvas.width - w) / 2;
  const y = 10;
  const h = 44;
  ctx.fillStyle = COLORS.board;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  const cy = y + h / 2;
  // Team names.
  ctx.font = `bold 17px system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText('FOXES', x + w * 0.3, cy);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('SHARKS', x + w * 0.7, cy);
  // Score.
  ctx.fillStyle = COLORS.boardText;
  ctx.font = `bold 24px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, x + w / 2, cy + 1);
  // Clock + half.
  ctx.font = `bold 15px system-ui, sans-serif`;
  ctx.fillStyle = COLORS.accent;
  const mins = Math.floor(gameMinutes(match));
  const halfLabel = match.phase === PHASE.FULLTIME ? 'FT' : match.half === 1 ? '1H' : '2H';
  ctx.fillText(`${String(mins).padStart(2, '0')}'  ${halfLabel}`, x + w - 52, cy);
  // Mute state.
  if (match.muted) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('muted (M)', x + 12, cy);
  }
}

function drawBanner(ctx, canvas, text, sub, progress) {
  // A big centre banner that scales in, holds, and fades with progress 0..1.
  const scaleIn = progress < 0.15 ? progress / 0.15 : 1;
  const alpha = progress > 0.8 ? Math.max(0, 1 - (progress - 0.8) / 0.2) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(canvas.width / 2, canvas.height * 0.42);
  ctx.scale(scaleIn, scaleIn);
  ctx.font = `900 ${Math.round(canvas.width * 0.075)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = COLORS.banner;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = `bold ${Math.round(canvas.width * 0.02)}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeText(sub, 0, canvas.width * 0.055);
    ctx.fillText(sub, 0, canvas.width * 0.055);
  }
  ctx.restore();
}

function drawControlsHint(ctx, canvas) {
  ctx.fillStyle = 'rgba(5,10,14,0.92)';
  const w = 470;
  const h = 30;
  ctx.beginPath();
  ctx.roundRect((canvas.width - w) / 2, canvas.height - h - 12, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#e8eef2';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows — move   •   Click — pass toward pointer   •   Space — shoot   •   C — chip   •   Shift — sprint   •   P — pause', canvas.width / 2, canvas.height - h / 2 - 12);
}

function drawTitle(ctx, canvas, match) {
  ctx.fillStyle = 'rgba(8,14,20,0.72)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.banner;
  ctx.font = `900 ${Math.round(canvas.width * 0.072)}px system-ui, sans-serif`;
  ctx.fillText('HARBOR DERBY', canvas.width / 2, canvas.height * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(canvas.width * 0.026)}px system-ui, sans-serif`;
  ctx.fillText('Ember Foxes  vs  Tide Sharks', canvas.width / 2, canvas.height * 0.3 + canvas.width * 0.045);
  ctx.fillStyle = '#c8d4dc';
  ctx.font = `${Math.round(canvas.width * 0.017)}px system-ui, sans-serif`;
  ctx.fillText('Five-a-side under the harbor lights. Two 90-minute halves, one derby.', canvas.width / 2, canvas.height * 0.3 + canvas.width * 0.075);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(canvas.width * 0.02)}px system-ui, sans-serif`;
  const pulse = 0.65 + Math.sin(performance.now() / 350) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillText('Click or press Space to kick off', canvas.width / 2, canvas.height * 0.62);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9fb2bf';
  ctx.font = `${Math.round(canvas.width * 0.015)}px system-ui, sans-serif`;
  ctx.fillText('You play the ringed Fox. Pass with a click, shoot with Space, chip with C, sprint with Shift.', canvas.width / 2, canvas.height * 0.7);
}

function drawFullTime(ctx, canvas, match) {
  ctx.fillStyle = 'rgba(8,14,20,0.78)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [a, b] = match.score;
  const result = a > b ? 'FOXES WIN THE DERBY!' : b > a ? 'SHARKS WIN THE DERBY!' : 'A DERBY DRAW!';
  ctx.fillStyle = COLORS.banner;
  ctx.font = `900 ${Math.round(canvas.width * 0.055)}px system-ui, sans-serif`;
  ctx.fillText('FULL TIME', canvas.width / 2, canvas.height * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(canvas.width * 0.05)}px system-ui, sans-serif`;
  ctx.fillText(`Foxes ${a}  –  ${b} Sharks`, canvas.width / 2, canvas.height * 0.3 + canvas.width * 0.05);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `bold ${Math.round(canvas.width * 0.024)}px system-ui, sans-serif`;
  ctx.fillText(result, canvas.width / 2, canvas.height * 0.3 + canvas.width * 0.095);
  ctx.fillStyle = '#c8d4dc';
  ctx.font = `${Math.round(canvas.width * 0.016)}px system-ui, sans-serif`;
  ctx.fillText(`Passes ${match.stats.passes}  •  Shots ${match.stats.shots}  •  Tackles ${match.stats.tackles}     —     click or press R for a rematch`, canvas.width / 2, canvas.height * 0.62);
}

export function render(ctx, canvas, match, crowd, view, time) {
  ctx.fillStyle = '#0a1218';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  drawStands(ctx, view);
  drawPitch(ctx, view);
  drawGoals(ctx, view);
  drawCrowd(ctx, crowd, match.crowdLevel, time, view);
  drawBoards(ctx, view);
  // Players, sorted so lower ones draw over higher ones.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, view, p, p === match.controlled);
  drawBall(ctx, view, match.ball);
  drawConfetti(ctx, crowd);
  ctx.restore();

  drawScoreboard(ctx, canvas, match);

  if (match.phase === PHASE.TITLE) drawTitle(ctx, canvas, match);
  if (match.phase === PHASE.GOAL) {
    drawBanner(ctx, canvas, 'GOAL!', `${TEAMS[match.lastGoalTeam].name} — ${match.score[0]} : ${match.score[1]}`, match.phaseT / MATCH.goalCelebrateSec);
  }
  if (match.phase === PHASE.HALFTIME) drawBanner(ctx, canvas, 'HALF-TIME', `Foxes ${match.score[0]} – ${match.score[1]} Sharks`, clamp(match.phaseT / 3.5, 0, 1));
  if (match.phase === PHASE.FULLTIME) drawFullTime(ctx, canvas, match);
  if (match.phase === PHASE.PAUSED) drawBanner(ctx, canvas, 'PAUSED', 'Press P to resume', 0.5);
  if (match.messageT > 0 && match.phase !== PHASE.GOAL && match.phase !== PHASE.TITLE) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(match.message).width + 28;
    ctx.beginPath();
    ctx.roundRect((canvas.width - w) / 2, canvas.height - 92, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(match.message, canvas.width / 2, canvas.height - 78);
  }
  if (match.phase === PHASE.PLAY || match.phase === PHASE.KICKOFF) drawControlsHint(ctx, canvas);
}
