// Harbor Derby — boot and the fixed-step game loop.
// One job: wire input, match, crowd and rendering together, and run the loop.

import { createAudio } from './audio.js';
import { createCrowd, burstConfetti, stepConfetti } from './crowd.js';
import { createInput } from './input.js';
import { createMatch, stepMatch, PHASE } from './world.js';
import { createView, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const audio = createAudio();
const input = createInput(canvas);
const match = createMatch(audio);
const crowd = createCrowd();
let view = createView(canvas);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(canvas.clientWidth * dpr);
  canvas.height = Math.floor(canvas.clientHeight * dpr);
  view = createView(canvas);
}
window.addEventListener('resize', resize);
resize();

// Screenshot scenes (?shot=start|play|goal|end&seed=N) stage a real match.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(match, shot, Number(params.get('seed') || 1));
  if (match.pendingConfetti) {
    const c = match.pendingConfetti;
    match.pendingConfetti = null;
    const p = view.toScreen(c.x, c.y);
    burstConfetti(crowd, p.x, p.y, c.count);
  }
}

// Clicks reach the match as world coordinates.
canvas.addEventListener('pointerdown', () => {
  const click = input.state.click;
  if (click) {
    const w = view.toWorld(click.x, click.y);
    match.pendingClick = w;
  }
});

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let lastPhase = match.phase;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25; // a tab that slept does not fast-forward the match
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 5) {
    acc -= STEP;
    guard++;
    // Unlock audio on the first gesture that reaches the loop.
    if (input.state.pointerDown || input.state.shootPressed) audio.unlock();
    stepMatch(match, input, STEP);
    stepConfetti(crowd, STEP);
    // A goal starts confetti over the net, once per goal.
    if (match.phase === PHASE.GOAL && lastPhase !== PHASE.GOAL) {
      const p = view.toScreen(match.ball.x, match.ball.y);
      burstConfetti(crowd, p.x, p.y, 90);
      audio.goalCheer();
    }
    lastPhase = match.phase;
  }
  render(ctx, canvas, match, crowd, view, now / 1000);
  const mins = Math.floor((match.clockSec / 75) * 90);
  statusEl.textContent = `Harbor Derby: Foxes ${match.score[0]}, Sharks ${match.score[1]}, ${mins} minutes, ${match.phase}.`;
}

requestAnimationFrame(frame);
