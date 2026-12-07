// Harbor Derby — staged scenes for the entry's screenshots.
// One job: put a real match into a readable state for each ?shot= scene.
// Every scene is the game's own code running, never a picture or a mock.

import { MATCH, PITCH } from './config.js';
import { PHASE, startMatch } from './world.js';

function setScore(match, a, b) {
  match.score = [a, b];
}

function movePlayer(match, team, index, x, y) {
  const p = match.players.find((q) => q.team === team && q.index === index);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.mx = 0; p.my = 0;
  p.face = team === 0 ? 0 : Math.PI;
  return p;
}

function setBall(match, x, y, owner = null) {
  const ball = match.ball;
  ball.x = x; ball.y = y; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = owner;
  ball.free = !owner;
  if (owner) ball.lastTouch = owner.team;
}

export function stageShot(match, name, seed) {
  // Always start from a real match so the clock, scoreboard and crowd are live.
  startMatch(match);
  const rng = (() => {
    let a = (seed * 2654435761) >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  const hw = PITCH.width / 2;
  const hh = PITCH.height / 2;

  if (name === 'start') {
    // Kick-off: both teams in shape, the Foxes about to start.
    match.phase = PHASE.KICKOFF;
    match.phaseT = 0.4;
    match.message = '';
    match.messageT = 0;
    return;
  }

  if (name === 'play') {
    // Mid-match: Foxes attacking, a forward dribbling at the Sharks' box.
    setScore(match, 1, 0);
    match.clockSec = MATCH.halfLengthSec * 0.38;
    match.phase = PHASE.PLAY;
    match.phaseT = 0;
    match.message = '';
    match.messageT = 0;
    movePlayer(match, 0, 0, -hw + 30, 0);
    movePlayer(match, 0, 1, -hw + 220, -hh + 120);
    movePlayer(match, 0, 2, -hw + 240, hh - 110);
    const carrier = movePlayer(match, 0, 3, hw - 300, -40);
    movePlayer(match, 0, 4, hw - 180, 130);
    movePlayer(match, 1, 0, hw - 34, 20);
    movePlayer(match, 1, 1, hw - 260, -90);
    movePlayer(match, 1, 2, hw - 200, 90);
    movePlayer(match, 1, 3, hw - 340, 60);
    movePlayer(match, 1, 4, hw - 420, -140);
    setBall(match, hw - 280, -32, carrier);
    carrier.face = 0;
    match.crowdLevel = 0.5;
    return;
  }

  if (name === 'goal') {
    // A goal just went in: the ball in the net, the crowd on its feet.
    setScore(match, 2, 0);
    match.clockSec = MATCH.halfLengthSec * 0.71;
    match.lastGoalTeam = 0;
    match.phase = PHASE.GOAL;
    match.phaseT = MATCH.goalCelebrateSec * 0.35;
    match.message = '';
    match.messageT = 0;
    match.crowdLevel = 1;
    match.crowdBurst = 1;
    setBall(match, hw + 20, 12);
    match.ball.vx = 0;
    match.ball.vy = 0;
    const scorer = movePlayer(match, 0, 3, hw - 120, 30);
    scorer.face = Math.PI;
    movePlayer(match, 0, 4, hw - 200, -60);
    movePlayer(match, 0, 1, hw - 320, 120);
    movePlayer(match, 0, 2, hw - 300, -140);
    movePlayer(match, 0, 0, -hw + 30, 0);
    movePlayer(match, 1, 0, hw - 30, -20);
    movePlayer(match, 1, 1, hw - 180, 90);
    movePlayer(match, 1, 2, hw - 220, -80);
    // Confetti over the goal.
    match.pendingConfetti = { x: hw - 60, y: 0, count: 110 };
    void rng;
    return;
  }

  if (name === 'end') {
    // Full time: the final score and the derby result on screen.
    setScore(match, 2, 1);
    match.half = 2;
    match.clockSec = MATCH.halfLengthSec;
    match.phase = PHASE.FULLTIME;
    match.phaseT = 0;
    match.message = '';
    match.messageT = 0;
    match.stats = { passes: 41, shots: 9, tackles: 12 };
    match.crowdLevel = 0.5;
    return;
  }

  // Unknown scene: leave the kick-off as it is.
}
