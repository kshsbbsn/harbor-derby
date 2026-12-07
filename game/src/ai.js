// Harbor Derby — team AI: pressing, marking, support runs and goalkeeping.
// One job: decide where every non-controlled player runs and when they act.

import { AI, BALL, PITCH, PLAYER } from './config.js';
import { clamp, dist } from './random.js';import { kickBall } from './physics.js';

// Home spots in a 5-a-side shape: goalkeeper, two defenders, two attackers.
// x is given for the team attacking right (+1); mirrored for the other side.
const SPOTS = [
  { role: 'GK', x: -0.46, y: 0 },
  { role: 'DF', x: -0.28, y: -0.22 },
  { role: 'DF', x: -0.28, y: 0.22 },
  { role: 'FW', x: -0.05, y: -0.16 },
  { role: 'FW', x: -0.05, y: 0.16 },
];

export function homeSpot(p, attackDir) {
  const s = SPOTS[p.index];
  return {
    x: s.x * PITCH.width * attackDir,
    y: s.y * PITCH.height,
    role: s.role,
  };
}

export function createPlayer(team, index, number) {
  return {
    team,
    index,
    number,
    role: SPOTS[index].role,
    x: 0, y: 0, vx: 0, vy: 0,
    mx: 0, my: 0,
    face: 0,
    sprinting: false,
    stamina: PLAYER.staminaMax,
    kickCooldown: 0,
    tackleCooldown: 0,
    lungeT: 0,          // cooldown between tackle lunges
    lunging: 0,         // seconds left of the current lunge
    controlled: false,
  };
}

function moveToward(p, tx, ty, sprint = false) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.mx = 0; p.my = 0; p.sprinting = false; return; }
  p.mx = dx / d;
  p.my = dy / d;
  p.sprinting = sprint && p.stamina > PLAYER.tiredBelow;
}

// The goalkeeper shuffles along his line, tracking the ball, and dives at shots.
function keeperAI(p, ball, mates, attackDir, dt) {
  // Distribution: a keeper who smothers the ball punts it upfield.
  if (ball.owner === p) {
    p.distributeT = (p.distributeT ?? 0) + dt;
    if (p.distributeT > 0.9) {
      p.distributeT = 0;
      let best = null;
      let bestX = -Infinity;
      for (const m of mates) {
        if (m === p || m.role === 'GK') continue;
        const forward = m.x * attackDir;
        if (forward > bestX) { bestX = forward; best = m; }
      }
      if (best) {
        const a = Math.atan2(best.y - p.y, best.x - p.x);
        kickBall(ball, a, BALL.passSpeed * 1.25, 120);
        ball.lastTouch = p.team;
        ball.intended = best;
      }
    }
    p.mx = 0; p.my = 0;
    return;
  }
  p.distributeT = 0;
  const goalX = -attackDir * (PITCH.width / 2);
  const lineX = goalX + attackDir * AI.keeperLine;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const shotComing = ball.free && ballSpeed > 420 &&
    Math.sign(ball.vx) === -attackDir &&
    Math.abs(ball.y) < PITCH.goalWidth;
  const targetX = shotComing ? lineX + attackDir * 10 : lineX;
  let targetY = clamp(ball.y * 0.55, -PITCH.goalWidth / 2 + 8, PITCH.goalWidth / 2 - 8);
  if (shotComing) {
    // Dive at where the shot will cross the line, not where it is now.
    const distToLine = Math.abs(goalX - ball.x);
    const t = distToLine / Math.max(1, Math.abs(ball.vx));
    const predY = ball.y + ball.vy * t;
    targetY = clamp(predY, -PITCH.goalWidth / 2 + 8, PITCH.goalWidth / 2 - 8);
    moveToward(p, targetX, targetY, true);
  } else {
    moveToward(p, targetX, targetY, false);
  }
  // Smother a slow ball rolling at the keeper.
  if (!ball.owner && ball.z < 12 && dist(p.x, p.y, ball.x, ball.y) < PLAYER.controlRadius + 4) {
    ball.owner = p;
    ball.free = false;
    ball.lastTouch = p.team;
  }
}

function outfieldAI(p, ball, mates, foes, attackDir, dt) {
  const myTeamHasBall = ball.owner && ball.owner.team === p.team;
  const iHaveBall = ball.owner === p;
  if (iHaveBall) return; // the human (or the AI carrier) decides; see carrierAI

  const home = homeSpot(p, attackDir);
  const ballX = ball.x;
  const ballY = ball.y;

  if (myTeamHasBall) {
    // Support: drift to open space ahead of the ball, stay onside of it.
    const ahead = home.x + attackDir * AI.supportSpread * 0.6;
    const spreadY = home.y + (ballY > 0 ? -70 : 70) * (p.index % 2 === 0 ? 1 : -1);
    const tx = clamp(ahead, -PITCH.width / 2 + 40, PITCH.width / 2 - 40);
    const ty = clamp(spreadY + ballY * 0.25, -PITCH.height / 2 + 40, PITCH.height / 2 - 40);
    moveToward(p, tx, ty, false);
    return;
  }

  // Defending: the nearest outfielder presses the carrier, the rest mark.
  const pressers = mates.filter((f) => f.role !== 'GK');
  const d = dist(p.x, p.y, ballX, ballY);
  const nearest = pressers.reduce((best, f) =>
    dist(f.x, f.y, ballX, ballY) < dist(best.x, best.y, ballX, ballY) ? f : best, p);
  if (nearest === p && d < AI.pressRadius) {
    // Contain first: hold a spot between the ball and your own goal.
    // Lunge in only now and then, so a duel is a duel, not a mugging.
    const goalX = -attackDir * (PITCH.width / 2);
    const gx = ballX + ((goalX - ballX) / Math.max(1, d)) * 48;
    const gy = ballY + ((0 - ballY) / Math.max(1, d)) * 48;
    if (p.lunging > 0) {
      moveToward(p, ballX, ballY, true);
    } else {
      moveToward(p, gx, gy, d > 140);
      if (d < 70 && p.lungeT <= 0) {
        p.lungeT = 2.0 + Math.random() * 1.2;
        p.lunging = 0.45;
      }
    }
    // Tackle: win a loose or dribbled ball on contact, mid-lunge only.
    if (p.lunging > 0 && ball.owner && ball.ownedT > 0.6 &&
        dist(p.x, p.y, ball.x, ball.y) < AI.tackleRadius && p.tackleCooldown <= 0) {
      p.tackleCooldown = AI.tackleCooldownSec;
      ball.owner = p;
      ball.free = false;
      ball.lastTouch = p.team;
    }
    return;
  }
  // Mark the nearest foe, goal-side.
  let mark = null;
  let bestD = Infinity;
  for (const f of foes) {
    if (f.role === 'GK') continue;
    const dd = dist(p.x, p.y, f.x, f.y);
    if (dd < bestD) { bestD = dd; mark = f; }
  }
  if (mark) {
    const goalX = -attackDir * (PITCH.width / 2);
    const gx = mark.x + (goalX - mark.x) * 0.18;
    const gy = mark.y + (0 - mark.y) * 0.1;
    moveToward(p, gx, gy, false);
  } else {
    moveToward(p, home.x, home.y, false);
  }
}

// What an AI-controlled ball carrier does: dribble upfield, pass or shoot.
export function carrierAI(p, ball, mates, attackDir, audio) {
  const goalX = attackDir * (PITCH.width / 2);
  const goalY = 0;
  const dGoal = dist(p.x, p.y, goalX, goalY);
  const toGoal = Math.atan2(goalY - p.y, goalX - p.x);
  // Shoot when close and roughly central.
  if (dGoal < AI.shotRange && Math.abs(p.y) < 200 && p.kickCooldown <= 0) {
    const lift = Math.random() < 0.35 ? 260 : 0;
    kickBall(ball, toGoal + (Math.random() - 0.5) * 0.12, BALL.shootSpeed, lift);
    ball.lastTouch = p.team;
    p.kickCooldown = PLAYER.kickCooldownSec;
    audio.kick(1);
    return;
  }
  // Pass when a mate is clearly better placed, or under pressure.
  const pressured = p.pressured === true;
  if (pressured || Math.random() < 0.004) {
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      if (m === p || m.role === 'GK') continue;
      const forward = (m.x - p.x) * attackDir;
      const openness = 120 - Math.min(120, Math.hypot(m.x - p.x, m.y - p.y) * 0.2);
      const score = forward * 1.2 + openness + Math.random() * 40;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best && p.kickCooldown <= 0) {
      const leadX = best.x + best.vx * AI.passLead;
      const leadY = best.y + best.vy * AI.passLead;
      const a = Math.atan2(leadY - p.y, leadX - p.x);
      kickBall(ball, a, BALL.passSpeed, 0);
      ball.lastTouch = p.team;
      ball.intended = best;
      p.kickCooldown = PLAYER.kickCooldownSec;
      audio.pass();
      return;
    }
  }
  // Otherwise dribble toward goal, veering away from the nearest defender.
  let mx = Math.cos(toGoal);
  let my = Math.sin(toGoal) * 0.6;
  const foe = p.nearestFoe;
  if (foe) {
    const away = Math.atan2(p.y - foe.y, p.x - foe.x);
    mx += Math.cos(away) * 0.5;
    my += Math.sin(away) * 0.5;
  }
  const len = Math.hypot(mx, my) || 1;
  p.mx = mx / len;
  p.my = my / len;
  p.sprinting = p.stamina > PLAYER.tiredBelow && dGoal > 220;
}

// Run one AI tick for every player that is not human-controlled.
export function stepAI(players, ball, attackDirs, controlled, audio, dt) {
  for (const p of players) {
    if (p === controlled) continue;
    const attackDir = attackDirs[p.team];
    const mates = players.filter((q) => q.team === p.team);
    const foes = players.filter((q) => q.team !== p.team);
    if (p.role === 'GK') {
      keeperAI(p, ball, mates, attackDir, dt);
      continue;
    }
    if (ball.owner === p) {
      // Mark pressure + nearest foe for the carrier's decisions.
      let nearest = null;
      let nd = Infinity;
      for (const f of foes) {
        const dd = dist(p.x, p.y, f.x, f.y);
        if (dd < nd) { nd = dd; nearest = f; }
      }
      p.nearestFoe = nearest;
      p.pressured = nd < 70;
      carrierAI(p, ball, mates, attackDir, audio);
      continue;
    }
    outfieldAI(p, ball, mates, foes, attackDir, dt);
  }
}
