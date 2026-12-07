// Harbor Derby — the match itself: phases, clock, goals and restarts.
// One job: own the match state machine and the rules that move it along.

import { AI, BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist } from './random.js';
import { createBall, resetBall, kickBall, stepBall, stepPlayer, separatePlayers, canTrap } from './physics.js';
import { createPlayer, homeSpot, stepAI } from './ai.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function createMatch(audio) {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < MATCH.playersPerTeam; i++) {
      players.push(createPlayer(t, i, i + 1));
    }
  }
  const match = {
    audio,
    players,
    ball: createBall(),
    phase: PHASE.TITLE,
    phaseT: 0,
    half: 1,
    clockSec: 0,            // real seconds played in this half
    score: [0, 0],
    attackDir: [1, -1],     // team 0 attacks right in half 1
    controlled: null,       // the human's player (team 0 outfielder)
    scorer: null,
    lastGoalTeam: null,
    crowdLevel: 0.25,
    crowdBurst: 0,
    message: '',
    messageT: 0,
    muted: false,
    stats: { passes: 0, shots: 0, tackles: 0 },
    pausedFrom: null,
  };
  placeForKickoff(match, 0);
  return match;
}

export function gameMinutes(match) {
  return (match.clockSec / MATCH.halfLengthSec) * 90;
}

export function clockText(match) {
  const mins = Math.floor(gameMinutes(match));
  return `${String(mins).padStart(2, '0')}'`;
}

function placeForKickoff(match, kickingTeam) {
  const { players, ball } = match;
  for (const p of players) {
    const home = homeSpot(p, match.attackDir[p.team]);
    // Kickoff shape: the kicking team's two forwards flank the spot.
    if (p.team === kickingTeam && p.role === 'FW') {
      p.x = (p.index === 3 ? -14 : 14);
      p.y = p.index === 3 ? -10 : 10;
    } else {
      p.x = home.x;
      p.y = home.y;
    }
    p.vx = 0; p.vy = 0; p.mx = 0; p.my = 0;
    p.stamina = PLAYER.staminaMax;
    p.face = p.team === kickingTeam ? 0 : Math.PI;
  }
  resetBall(ball, 0, 0);
  match.kickoffTeam = kickingTeam;
  match.controlled = pickControlled(match);
}

export function pickControlled(match) {
  // The human plays the outfielder nearest the ball on team 0.
  const { ball, players } = match;
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (match.controlled) match.controlled.controlled = false;
  if (best) best.controlled = true;
  return best;
}

export function startMatch(match) {
  match.score = [0, 0];
  match.half = 1;
  match.clockSec = 0;
  match.attackDir = [1, -1];
  match.lastGoalTeam = null;
  match.stats = { passes: 0, shots: 0, tackles: 0 };
  placeForKickoff(match, 0);
  match.phase = PHASE.KICKOFF;
  match.phaseT = 0;
  match.message = 'Kick-off — Foxes to start';
  match.messageT = 2.5;
  match.audio.whistle(1);
  match.audio.startCrowd();
}

function startHalf(match, half) {
  match.half = half;
  match.clockSec = 0;
  match.attackDir = half === 1 ? [1, -1] : [-1, 1];
  placeForKickoff(match, half === 1 ? 0 : 1);
  match.phase = PHASE.KICKOFF;
  match.phaseT = 0;
  match.message = half === 1 ? 'First half' : 'Second half — Sharks to start';
  match.messageT = 2.5;
  match.audio.whistle(1);
}

function goalScored(match, team) {
  match.score[team]++;
  match.lastGoalTeam = team;
  match.scorer = team;
  match.phase = PHASE.GOAL;
  match.phaseT = 0;
  match.crowdBurst = 1;
  match.crowdLevel = 1;
  match.message = `GOAL! ${TEAMS[team].name} score!`;
  match.messageT = MATCH.goalCelebrateSec;
  match.audio.goalCheer();
  // The ball stays in the net while the crowd goes wild.
  match.ball.vx = 0;
  match.ball.vy = 0;
}

function checkGoal(match) {
  const { ball } = match;
  const halfW = PITCH.width / 2;
  const gw = PITCH.goalWidth / 2;
  if (ball.z > 30) return; // a ball over the bar is not a goal
  if (ball.x < -halfW && Math.abs(ball.y) < gw) goalScored(match, 1);
  else if (ball.x > halfW && Math.abs(ball.y) < gw) goalScored(match, 0);
}

function outOfBounds(match) {
  // Throw-in / kick-in: the nearest player of the team that did NOT touch
  // it last takes it from the spot, with a short pause.
  const { ball } = match;
  const halfW = PITCH.width / 2;
  const halfH = PITCH.height / 2;
  const outX = Math.abs(ball.x) > halfW + 2;
  const outY = Math.abs(ball.y) > halfH + 2;
  if (!outX && !outY) return;
  const takerTeam = ball.lastTouch === 0 ? 1 : 0;
  const bx = clamp(ball.x, -halfW + 20, halfW - 20);
  const by = clamp(ball.y, -halfH + 20, halfH - 20);
  resetBall(ball, bx, by);
  const taker = match.players
    .filter((p) => p.team === takerTeam && p.role !== 'GK')
    .reduce((best, p) => (dist(p.x, p.y, bx, by) < dist(best.x, best.y, bx, by) ? p : best));
  taker.x = bx - (takerTeam === 0 ? 24 : -24) * Math.sign(bx || 1);
  taker.x = clamp(taker.x, -halfW + 30, halfW - 30);
  taker.y = clamp(by, -halfH + 30, halfH - 30);
  ball.owner = taker;
  ball.free = false;
  ball.lastTouch = takerTeam;
  match.message = takerTeam === 0 ? 'Foxes throw-in' : 'Sharks throw-in';
  match.messageT = 1.4;
}

// --- human actions -------------------------------------------------------

function bestPassTarget(match, from, angle) {
  // The mate best aligned with the aim direction, preferring forward ones.
  let best = null;
  let bestScore = -Infinity;
  for (const m of match.players) {
    if (m.team !== from.team || m === from || m.role === 'GK') continue;
    const dx = m.x - from.x;
    const dy = m.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * Math.cos(angle) + dy * Math.sin(angle)) / d;
    const score = align * 2 - d / 400 + (m.x - from.x) * match.attackDir[from.team] / 500;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function humanShoot(match, p, chip) {
  const goalX = match.attackDir[p.team] * (PITCH.width / 2);
  const goalY = (Math.random() - 0.5) * PITCH.goalWidth * 0.7;
  const angle = Math.atan2(goalY - p.y, goalX - p.x);
  const speed = chip ? BALL.chipSpeed : BALL.shootSpeed;
  const lift = chip ? 300 : 0;
  kickBall(match.ball, angle, speed, lift);
  match.ball.lastTouch = p.team;
  p.kickCooldown = PLAYER.kickCooldownSec;
  match.stats.shots++;
  match.audio.kick(1);
}

function humanPass(match, p, angle) {
  const target = bestPassTarget(match, p, angle);
  if (!target) return false;
  const leadX = target.x + target.vx * 0.9;
  const leadY = target.y + target.vy * 0.9;
  const a = Math.atan2(leadY - p.y, leadX - p.x);
  kickBall(match.ball, a, BALL.passSpeed, 0);
  match.ball.lastTouch = p.team;
  match.ball.intended = target;
  p.kickCooldown = PLAYER.kickCooldownSec;
  match.stats.passes++;
  match.audio.pass();
  return true;
}

function humanKickoffPass(match, p) {
  // A kickoff must go forward: pass to the other forward.
  const mate = match.players.find((q) => q.team === p.team && q.role === 'FW' && q !== p);
  if (!mate) return;
  const a = Math.atan2(mate.y - p.y, mate.x - p.x);
  kickBall(match.ball, a, BALL.passSpeed * 0.7, 0);
  match.ball.lastTouch = p.team;
  match.ball.intended = mate;
  p.kickCooldown = PLAYER.kickCooldownSec;
  match.audio.pass();
}

// --- main step ------------------------------------------------------------

export function stepMatch(match, input, dt) {
  const edges = input.consumeEdges();
  const clickWorld = match.pendingClick;
  match.pendingClick = null;
  input.poll();

  // Turn this frame's presses and clicks into one queued action, applied
  // inside stepPlayersAndBall where the ball owner is known.
  if (match.phase === PHASE.PLAY && match.controlled &&
      match.ball.owner === match.controlled && match.controlled.kickCooldown <= 0) {
    const p = match.controlled;
    if (edges.shoot) match.pendingAction = { kind: 'shoot' };
    else if (edges.chip) match.pendingAction = { kind: 'chip' };
    else if (edges.pass) {
      const gx = match.attackDir[p.team] * (PITCH.width / 2);
      match.pendingAction = { kind: 'pass', angle: Math.atan2(0 - p.y, gx - p.x) };
    } else if (clickWorld) {
      const gx = match.attackDir[p.team] * (PITCH.width / 2);
      const dGoal = dist(clickWorld.x, clickWorld.y, gx, 0);
      if (dGoal < 240) match.pendingAction = { kind: 'shoot' };
      else match.pendingAction = {
        kind: 'pass',
        angle: Math.atan2(clickWorld.y - p.y, clickWorld.x - p.x),
      };
    }
  }

  if (edges.mute) {
    match.muted = match.audio.toggleMute();
  }
  if (edges.pause && (match.phase === PHASE.PLAY || match.phase === PHASE.PAUSED)) {
    if (match.phase === PHASE.PLAY) {
      match.pausedFrom = PHASE.PLAY;
      match.phase = PHASE.PAUSED;
    } else {
      match.phase = match.pausedFrom || PHASE.PLAY;
    }
  }
  if (edges.restart && match.phase !== PHASE.TITLE) {
    startMatch(match);
    return;
  }

  if (match.phase === PHASE.TITLE) {
    // Attract mode: the two teams shadow-box around a loose ball.
    if (edges.shoot || edges.pass || clickWorld) startMatch(match);
    match.phaseT += dt;
    stepBall(match.ball, dt, null);
    return;
  }
  if (match.phase === PHASE.PAUSED) return;
  if (match.phase === PHASE.FULLTIME) {
    if (edges.shoot || edges.restart || clickWorld) startMatch(match);
    match.crowdLevel += (0.35 - match.crowdLevel) * dt;
    return;
  }
  if (match.phase === PHASE.HALFTIME) {
    match.phaseT += dt;
    if (match.phaseT > 3.5) startHalf(match, 2);
    return;
  }

  match.phaseT += dt;
  if (match.messageT > 0) match.messageT -= dt;
  match.crowdBurst = Math.max(0, match.crowdBurst - dt * 0.35);
  const targetCrowd = 0.25 + match.crowdBurst * 0.75 +
    (match.ball.owner ? 0.1 : 0) +
    (Math.abs(match.ball.vx) > 500 ? 0.15 : 0);
  match.crowdLevel += (Math.min(1, targetCrowd) - match.crowdLevel) * dt * 1.5;
  match.audio.setCrowdLevel(match.crowdLevel);

  if (match.phase === PHASE.KICKOFF) {
    // The kicking team's forward taps it off; then play begins.
    if (match.phaseT > MATCH.kickoffCountdownSec) {
      const kicker = match.players.find((p) => p.team === match.kickoffTeam && p.role === 'FW' && p.index === 3);
      if (kicker && !match.ball.owner) {
        match.ball.owner = kicker;
        match.ball.free = false;
      }
      if (match.ball.owner === kicker) humanKickoffPass(match, kicker);
      match.phase = PHASE.PLAY;
    }
    stepPlayersAndBall(match, input, dt, false);
    return;
  }

  if (match.phase === PHASE.GOAL) {
    stepPlayersAndBall(match, input, dt, false);
    if (match.phaseT > MATCH.goalCelebrateSec) {
      const conceding = match.lastGoalTeam === 0 ? 1 : 0;
      placeForKickoff(match, conceding);
      match.phase = PHASE.KICKOFF;
      match.phaseT = 0;
    }
    return;
  }

  // PLAY
  match.clockSec += dt;
  // A new owner gets a short shield: tackles land only after 0.6 s, so a
  // pass receiver or a trap is not robbed on the same touch.
  if (match.ball.owner !== match._lastOwner) {
    match.ball.ownedT = 0;
    match._lastOwner = match.ball.owner;
  }
  if (match.ball.owner) match.ball.ownedT += dt;
  if (match.clockSec >= MATCH.halfLengthSec) {
    if (match.half === 1) {
      match.phase = PHASE.HALFTIME;
      match.phaseT = 0;
      match.message = 'Half-time';
      match.messageT = 3;
      match.audio.whistle(2);
    } else {
      match.phase = PHASE.FULLTIME;
      match.phaseT = 0;
      match.audio.whistle(3);
      match.audio.goalCheer();
    }
    return;
  }
  stepPlayersAndBall(match, input, dt, true);

  // A loose ball is won by whoever gets there first.
  if (!match.ball.owner) {
    for (const p of match.players) {
      if (canTrap(match.ball, p)) {
        match.ball.owner = p;
        match.ball.free = false;
        match.ball.lastTouch = p.team;
        if (p.team === 0) match.controlled = pickControlled(match);
        break;
      }
    }
  }
  // Steal: a defender touching a dribbled ball wins it (not in the shield
  // window). AI defenders steal mid-lunge; the human steals on contact.
  if (match.ball.owner && match.ball.ownedT > 0.6) {
    const owner = match.ball.owner;
    for (const p of match.players) {
      if (p.team === owner.team || p === owner) continue;
      if (p !== match.controlled && p.lunging <= 0) continue;
      if (p.tackleCooldown > 0) continue;
      if (dist(p.x, p.y, match.ball.x, match.ball.y) < AI.tackleRadius) {
        p.tackleCooldown = AI.tackleCooldownSec;
        match.ball.owner = p;
        match.ball.free = false;
        match.ball.lastTouch = p.team;
        match.stats.tackles++;
        match.audio.tackle();
        if (p.team === 0) match.controlled = pickControlled(match);
        break;
      }
    }
  }
  checkGoal(match);
  if (match.phase === PHASE.PLAY) outOfBounds(match);
}

function stepPlayersAndBall(match, input, dt, allowHuman) {
  const { players, ball } = match;
  const controlled = match.controlled;

  // Human input drives the controlled player.
  if (controlled && allowHuman) {
    const st = input.state;
    controlled.mx = st.moveX;
    controlled.my = st.moveY;
    const len = Math.hypot(controlled.mx, controlled.my);
    if (len > 1) { controlled.mx /= len; controlled.my /= len; }
    controlled.sprinting = st.sprint && controlled.stamina > 0;
    if (ball.owner === controlled && len > 0.1) {
      controlled.face = Math.atan2(controlled.my, controlled.mx);
    }
  }

  // Apply this frame's action edges (kept on the match by stepMatch).
  if (match.pendingAction) {
    const act = match.pendingAction;
    match.pendingAction = null;
    if (controlled && ball.owner === controlled && controlled.kickCooldown <= 0) {
      if (act.kind === 'shoot') humanShoot(match, controlled, false);
      else if (act.kind === 'chip') humanShoot(match, controlled, true);
      else if (act.kind === 'pass') humanPass(match, controlled, act.angle);
    }
  }

  stepAI(players, ball, match.attackDir, controlled, match.audio, dt);
  for (const p of players) stepPlayer(p, dt);
  separatePlayers(players);
  stepBall(ball, dt, (kind) => {
    if (kind === 'post') match.audio.bounce();
    if (kind === 'bounce') match.audio.bounce();
  });

  // The human's player switches to whoever is nearest the ball on team 0.
  if (ball.owner && ball.owner.team === 0 && ball.owner !== controlled) {
    match.controlled = pickControlled(match);
  } else if (!ball.owner && controlled) {
    // Chase a loose ball: switch to the nearest outfielder.
    let best = controlled;
    let bestD = dist(controlled.x, controlled.y, ball.x, ball.y);
    for (const p of players) {
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD - 8) { bestD = d; best = p; }
    }
    if (best !== controlled) match.controlled = pickControlled(match);
  }
}
