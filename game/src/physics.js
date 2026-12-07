// Harbor Derby — ball and player movement.
// One job: the physics step: friction, height, posts, bounds and trapping.

import { BALL, PITCH, PLAYER } from './config.js';
import { clamp } from './random.js';

export function createBall() {
  return {
    x: 0, y: 0, z: 0,          // z is height above the grass
    vx: 0, vy: 0, vz: 0,
    owner: null,               // the player currently dribbling it, or null
    lastTouch: null,           // team id that last touched it
    free: true,                // loose ball anyone can win
    ownedT: 0,                 // seconds the current owner has held it
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.free = true;
  ball.ownedT = 0;
}

export function kickBall(ball, angle, speed, lift = 0) {
  ball.owner = null;
  ball.free = true;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
}

export function stepBall(ball, dt, onPost) {
  if (ball.owner) {
    // Dribbled: the ball rides a step ahead of its owner.
    const o = ball.owner;
    const a = o.face;
    ball.x = o.x + Math.cos(a) * 20;
    ball.y = o.y + Math.sin(a) * 20;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const drag = ball.z > 2 ? BALL.airFriction : BALL.friction;
    const ns = Math.max(0, speed - drag * speed * dt - 60 * dt);
    ball.vx = (ball.vx / speed) * ns;
    ball.vy = (ball.vy / speed) * ns;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 120) {
        ball.vz = -ball.vz * 0.45; // a bouncing ball
        if (onPost) onPost('bounce');
      } else {
        ball.vz = 0;
      }
    }
  }

  // Goal posts: two small circles at each mouth corner; the ball bounces off.
  const halfW = PITCH.width / 2;
  const halfH = PITCH.height / 2;
  const gw = PITCH.goalWidth / 2;
  for (const gx of [-halfW, halfW]) {
    for (const gy of [-gw, gw]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      const min = BALL.radius + 4;
      if (d < min && d > 0.001 && ball.z < 26) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= BALL.bounce;
          ball.vy *= BALL.bounce;
          ball.x = gx + nx * min;
          ball.y = gy + ny * min;
          if (onPost) onPost('post');
        }
      }
    }
  }

  // Touchlines and goal lines: the ball stays in play; the match logic
  // decides restarts. Only the net's back wall stops it behind a goal.
  const depth = PITCH.goalDepth;
  const inMouth = Math.abs(ball.y) < gw;
  if (ball.x < -halfW - depth && inMouth) { ball.x = -halfW - depth; ball.vx = Math.abs(ball.vx) * BALL.bounce; }
  if (ball.x > halfW + depth && inMouth) { ball.x = halfW + depth; ball.vx = -Math.abs(ball.vx) * BALL.bounce; }
  const side = PITCH.height / 2 + 30;
  if (ball.y < -side) { ball.y = -side; ball.vy = Math.abs(ball.vy) * BALL.bounce; }
  if (ball.y > side) { ball.y = side; ball.vy = -Math.abs(ball.vy) * BALL.bounce; }
  if (!inMouth) {
    if (ball.x < -halfW - 30) { ball.x = -halfW - 30; ball.vx = Math.abs(ball.vx) * BALL.bounce; }
    if (ball.x > halfW + 30) { ball.x = halfW + 30; ball.vx = -Math.abs(ball.vx) * BALL.bounce; }
  }
}

export function stepPlayer(p, dt) {
  // p.mx, p.my are the desired move direction (-1..1); p.sprinting says how hard.
  const speed = p.sprinting && p.stamina > 0
    ? PLAYER.sprintSpeed
    : PLAYER.walkSpeed * (p.stamina < PLAYER.tiredBelow ? PLAYER.tiredSpeed : 1);
  const tx = p.mx * speed;
  const ty = p.my * speed;
  p.vx += (tx - p.vx) * Math.min(1, PLAYER.accel * dt / speed + 0.18);
  p.vy += (ty - p.vy) * Math.min(1, PLAYER.accel * dt / speed + 0.18);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const moving = Math.hypot(p.vx, p.vy) > 12;
  if (moving) p.face = Math.atan2(p.vy, p.vx);
  // Stay inside the pitch plus a small apron; keep out of the stands.
  const halfW = PITCH.width / 2 + 26;
  const halfH = PITCH.height / 2 + 26;
  p.x = clamp(p.x, -halfW, halfW);
  p.y = clamp(p.y, -halfH, halfH);

  // Stamina: sprinting drains it, everything else recovers it.
  if (p.sprinting && moving) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
  if (p.lungeT > 0) p.lungeT -= dt;
  if (p.lunging > 0) p.lunging -= dt;
}

export function separatePlayers(players) {
  // Cheap pairwise push-apart so players never stack on one spot.
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function canTrap(ball, p) {
  if (ball.owner) return false;
  if (ball.z > 30) return false;
  return Math.hypot(ball.x - p.x, ball.y - p.y) < PLAYER.controlRadius;
}
