// Harbor Derby — the crowd in the stands and the goal confetti.
// One job: own the spectators' look, their jump, and the celebration particles.

import { CROWD, PITCH } from './config.js';

export function createCrowd(seed = 20261207) {
  const rng = (() => {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  const palette = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f43', '#a29bfe', '#fd79a8'];
  const fans = [];
  const halfW = PITCH.width / 2;
  const halfH = PITCH.height / 2;
  const m = PITCH.margin;
  // Four stands: long sides hold more fans than the ends.
  const stands = [
    { x0: -halfW - 10, y0: -halfH - m, x1: halfW + 10, y1: -halfH - 14, along: 'x' },
    { x0: -halfW - 10, y0: halfH + 14, x1: halfW + 10, y1: halfH + m, along: 'x' },
    { x0: -halfW - m, y0: -halfH, x1: -halfW - 14, y1: halfH, along: 'y' },
    { x0: halfW + 14, y0: -halfH, x1: halfW + m, y1: halfH, along: 'y' },
  ];
  for (const s of stands) {
    const count = s.along === 'x' ? CROWD.cols : Math.floor(CROWD.cols / 2);
    for (let r = 0; r < CROWD.rows; r++) {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const jitter = () => (rng() - 0.5) * 8;
        const x = s.along === 'x'
          ? s.x0 + (s.x1 - s.x0) * t + jitter()
          : s.x0 + ((s.x1 - s.x0) * r) / (CROWD.rows - 1) + jitter();
        const y = s.along === 'x'
          ? s.y0 + ((s.y1 - s.y0) * r) / (CROWD.rows - 1) + jitter()
          : s.y0 + (s.y1 - s.y0) * t + jitter();
        fans.push({
          x, y,
          color: palette[Math.floor(rng() * palette.length)],
          phase: rng() * Math.PI * 2,
          jump: 0.6 + rng() * 0.9,
        });
      }
    }
  }
  return { fans, confetti: [] };
}

export function burstConfetti(crowd, x, y, count = 90) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 320;
    crowd.confetti.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: 1.4 + Math.random() * 0.8,
      age: 0,
      color: ['#ffd23f', '#e8491d', '#0e7c86', '#ffffff', '#ff6b6b'][i % 5],
      size: 3 + Math.random() * 4,
    });
  }
}

export function stepConfetti(crowd, dt) {
  for (const c of crowd.confetti) {
    c.age += dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 420 * dt;
    c.vx *= 0.98;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.age < c.life);
}

export function drawCrowd(ctx, crowd, excitement, time, view) {
  // excitement 0..1: 0 is a calm sway, 1 is everyone jumping.
  for (const f of crowd.fans) {
    const wave = Math.sin(time * 2.2 + f.phase) * (1 + excitement * 2);
    const jump = excitement > 0.55
      ? Math.abs(Math.sin(time * 7 + f.phase)) * 7 * f.jump * excitement
      : 0;
    const s = view.toScreen(f.x, f.y - jump + wave * 0.6);
    ctx.fillStyle = f.color;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.4 * view.scale + 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawConfetti(ctx, crowd) {
  for (const c of crowd.confetti) {
    ctx.globalAlpha = Math.max(0, 1 - c.age / c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.7);
  }
  ctx.globalAlpha = 1;
}
